import { REHAB_EXERCISE_MAP } from '../rehab/dataExercises';
import { PATHOLOGY_MAP } from '../rehab/dataPathologies';
import { REGION_MAP } from '../rehab/dataRegionsAndTests';
import { evaluateChronicModifiers } from '../rehab/rehabEngine';
import type { ClientRehabState, EquipmentLevel } from '../rehab/types';
import {
  ATHLETE_LEVEL_META,
  GOAL_META,
  SEASON_PHASE_META,
  SPORT_DRILL_MAP,
  SPORT_PROFILE_MAP,
  SPORT_PROFILES,
} from './dataSportsAndDrills';
import type {
  ClientConditioningState,
  ConditioningBlockKey,
  ConditioningExerciseEntry,
  GeneratedConditioningPlan,
  HrZoneBand,
  SeasonPhase,
  SportDrill,
  SportProfile,
  WeeklyScheduleDay,
} from './types';

const EQUIPMENT_RANK: Record<EquipmentLevel, number> = {
  none: 0,
  band_ball: 1,
  gym: 2,
};

const TAG_LABELS_VI: Record<string, string> = {
  high_impact: 'bật nhảy/tác động mạnh lên khớp',
  overhead_load: 'tải nặng qua đầu',
  heavy_overhead: 'tải nặng qua đầu',
  valsalva_heavy: 'nín thở gồng ép huyết áp (Valsalva)',
  hiit_sudden: 'HIIT bứt tốc đột ngột',
  lumbar_flexion: 'gập tải thắt lưng',
  lumbar_extension: 'ưỡn tải thắt lưng',
  deep_knee_flexion: 'gập gối sâu chịu tải lớn',
  end_range_hip_flexion: 'gập hông quá sâu chèn ép ổ cối',
  wrist_extension_load: 'tải gấp duỗi cổ tay nặng',
};

export function createDefaultConditioningState(restingHr?: number | null): ClientConditioningState {
  return {
    sportId: 'sport_pickleball',
    seasonPhase: 'pre_season',
    level: 'recreational',
    sportDaysPerWeek: 3,
    scDaysPerWeek: 2,
    primaryGoal: 'balanced',
    equipment: 'gym',
    maxHrOverride: null,
    restingHr: restingHr ?? null,
    benchmarks: {
      broadJumpCm: null,
      shuttle5105Sec: null,
      squatRatioBw: null,
      enduranceNote: '',
    },
    notes: '',
  };
}

export function computeHrZones(age: number, maxHrOverride?: number | null): {
  maxHr: number;
  zones: HrZoneBand[];
} {
  const safeAge = Number.isFinite(age) && age >= 14 && age <= 95 ? Math.round(age) : 30;
  const maxHr =
    typeof maxHrOverride === 'number' && maxHrOverride >= 110 && maxHrOverride <= 220
      ? Math.round(maxHrOverride)
      : Math.max(120, Math.round(220 - safeAge));

  const pct = (ratio: number) => Math.round(maxHr * ratio);

  const zones: HrZoneBand[] = [
    {
      zone: 'Z1',
      name: 'Zone 1 · Hồi phục chủ động',
      minBpm: pct(0.5),
      maxBpm: pct(0.6),
      pctRange: '50–60% HRmax',
      purpose: 'Khởi động RAMP, hạ nhiệt sau trận và đào thải mỏi cơ ngày nghỉ.',
    },
    {
      zone: 'Z2',
      name: 'Zone 2 · Nền tảng Hiếu khí',
      minBpm: pct(0.6),
      maxBpm: pct(0.7),
      pctRange: '60–70% HRmax',
      purpose: 'Xây mật độ ty thể, tăng hồi phục giữa các pha bóng và sức bền nền.',
    },
    {
      zone: 'Z3',
      name: 'Zone 3 · Nhịp độ (Tempo)',
      minBpm: pct(0.7),
      maxBpm: pct(0.8),
      pctRange: '70–80% HRmax',
      purpose: 'Duy trì nhịp độ thi đấu trung bình–cao, cải thiện hiệu suất tim phổi.',
    },
    {
      zone: 'Z4',
      name: 'Zone 4 · Ngưỡng Lactate (LT)',
      minBpm: pct(0.8),
      maxBpm: pct(0.9),
      pctRange: '80–90% HRmax',
      purpose: 'Nâng sức bền tốc độ (RSA), chịu được chuỗi pha bóng căng thẳng liên tiếp.',
    },
    {
      zone: 'Z5',
      name: 'Zone 5 · Đỉnh VO2max & Bứt tốc',
      minBpm: pct(0.9),
      maxBpm: maxHr,
      pctRange: '90–100% HRmax',
      purpose: 'Bứt tốc tối đa thời gian ngắn (10–30 giây) với tỷ lệ nghỉ sâu.',
    },
  ];

  return { maxHr, zones };
}

function formatZoneTarget(
  zoneKey: SportDrill['hrZoneTarget'],
  zones: HrZoneBand[],
  useRpeOverHr: boolean,
  cappedRpe: number
): string | undefined {
  if (!zoneKey) return undefined;
  if (useRpeOverHr) {
    return `RPE ≤ ${cappedRpe}/10 · Talk Test (Đang dùng thuốc chẹn Beta)`;
  }
  const band = zones.find((z) => z.zone === zoneKey);
  if (!band) return zoneKey;
  return `${band.zone} (${band.minBpm}–${band.maxBpm} bpm · ${band.pctRange})`;
}

function buildWeeklySchedule(
  sport: SportProfile,
  state: ClientConditioningState,
  safetyStatus: 'clear' | 'caution' | 'stop_hold'
): { schedule: WeeklyScheduleDay[]; warning?: string } {
  const sportDays = Math.max(0, Math.min(6, Math.round(state.sportDaysPerWeek)));
  const scDays = Math.max(1, Math.min(4, Math.round(state.scDaysPerWeek)));
  const totalLoad = sportDays + scDays;

  let warning: string | undefined;
  if (safetyStatus === 'stop_hold') {
    warning =
      'Cảnh báo an toàn y tế đang tạm giữ (HOLD): tạm ngưng toàn bộ buổi S&C cường độ cao & HIIT cho đến khi chỉ số sinh tồn / xác nhận bác sĩ đạt chuẩn.';
  } else if (state.seasonPhase === 'taper' && scDays > 2) {
    warning =
      'Đang ở pha Taper (1–2 tuần trước giải): nên giảm xuống tối đa 1–2 buổi S&C ngắn giữ độ nhạy thần kinh, tránh tích lũy mỏi cơ.';
  } else if (totalLoad >= 7 || (sportDays >= 4 && scDays >= 3)) {
    warning = `Tổng tải tuần đang cao (${sportDays} buổi ${sport.name} + ${scDays} buổi S&C = ${totalLoad} buổi/tuần). Khuyến nghị giữ tối đa 2 buổi S&C ngắn (35–45 phút) và luôn giữ ít nhất 1 ngày nghỉ hồi phục hoàn toàn để tránh quá tải gân cơ.`;
  } else if (state.seasonPhase === 'in_season' && scDays >= 3) {
    warning =
      'Trong mùa giải (In-Season): ưu tiên 2 buổi S&C duy trì sức mạnh–phát lực cách ngày thi đấu chính ít nhất 48 giờ.';
  }

  const days = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

  // Distribute roles intelligently to separate heavy S&C from primary weekend match/long session
  const slots: Array<WeeklyScheduleDay['role']> = [
    'sc_primary', // Mon
    'sport', // Tue
    'recovery', // Wed
    'sport', // Thu
    'sc_power', // Fri
    'match_or_long', // Sat
    'recovery', // Sun
  ];

  // Adjust S&C slots based on scDays
  if (scDays === 1) {
    slots[4] = sportDays >= 3 ? 'sport' : 'recovery';
  } else if (scDays === 3) {
    slots[2] = 'sc_power';
    slots[4] = 'sc_primary';
  } else if (scDays >= 4) {
    slots[2] = 'sc_power';
    slots[3] = 'sc_primary';
    slots[4] = 'sc_power';
  }

  // Adjust Sport slots based on sportDays
  if (sportDays === 0) {
    for (let i = 0; i < slots.length; i++) {
      if (slots[i] === 'sport' || slots[i] === 'match_or_long') {
        slots[i] = i === 5 ? 'recovery' : 'recovery';
      }
    }
  } else if (sportDays === 1) {
    slots[1] = 'recovery';
    slots[3] = 'recovery';
    slots[5] = 'match_or_long';
  } else if (sportDays === 2) {
    slots[1] = 'sport';
    slots[3] = 'recovery';
    slots[5] = 'match_or_long';
  } else if (sportDays >= 4) {
    if (slots[2] === 'recovery') slots[2] = 'sport';
    if (sportDays >= 5 && slots[6] === 'recovery') slots[6] = 'sport';
  }

  // Ensure Sunday recovery if Taper or High caution
  if (state.seasonPhase === 'taper') {
    slots[4] = 'recovery';
    slots[6] = 'recovery';
  }

  const phaseMeta = SEASON_PHASE_META[state.seasonPhase];

  const schedule: WeeklyScheduleDay[] = days.map((dayLabel, idx) => {
    const role = slots[idx];
    if (role === 'sc_primary') {
      return {
        dayLabel,
        role,
        title: `S&C Chính · ${phaseMeta.short}`,
        detail:
          safetyStatus === 'stop_hold'
            ? 'Chỉ giữ Prehab nhẹ + thở kiểm soát (chờ qua ngưỡng an toàn)'
            : 'RAMP Prehab + Sức mạnh đơn chân/xoay trục + ESD kiểm soát Polar H10',
      };
    }
    if (role === 'sc_power') {
      return {
        dayLabel,
        role,
        title: state.seasonPhase === 'in_season' || state.seasonPhase === 'taper'
          ? 'S&C Kích hoạt Nhanh (Primer)'
          : 'S&C Phát lực & SAQ',
        detail:
          safetyStatus === 'stop_hold'
            ? 'Di động khớp nhẹ nhàng & phục hồi chủ động'
            : 'RAMP Prehab + Plyo/SAQ gọn sắc + 2 bài Sức mạnh bảo vệ khớp (35–45p)',
      };
    }
    if (role === 'match_or_long') {
      return {
        dayLabel,
        role,
        title: `${sport.name} · Trận chính / Buổi dài`,
        detail: 'Khởi động Prehab 10 phút trước khi vào sân + Hạ nhiệt Zone 1 & giãn cơ sau buổi',
      };
    }
    if (role === 'sport') {
      return {
        dayLabel,
        role,
        title: `Tập kỹ chiến thuật ${sport.name}`,
        detail: 'Chèn 2–3 bài RAMP Prehab đặc thù trước giờ chơi; bù nước & điện giải đầy đủ',
      };
    }
    return {
      dayLabel,
      role: 'recovery',
      title: 'Phục hồi chủ động / Nghỉ hoàn toàn',
      detail: 'Đi bộ nhẹ Zone 1 (20–30p), thả lỏng foam roller vùng rủi ro cao & ngủ đủ 7.5–8.5h',
    };
  });

  return { schedule, warning };
}

export function generateConditioningPlan(
  state: ClientConditioningState,
  clientAge: number,
  rehabState?: ClientRehabState
): GeneratedConditioningPlan {
  const sport = SPORT_PROFILE_MAP[state.sportId] || SPORT_PROFILES[0];
  const { maxHr, zones: hrZones } = computeHrZones(clientAge, state.maxHrOverride);

  // 1. Evaluate Cross-Safety from Musculoskeletal Rehab & ACSM Chronic Conditions
  const activePathologies = (rehabState?.selectedPathologyIds || [])
    .map((id) => PATHOLOGY_MAP[id])
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const chronicSummary = rehabState?.chronic
    ? evaluateChronicModifiers(rehabState.chronic)
    : null;

  const useRpeOverHr = Boolean(rehabState?.chronic?.takingBetaBlocker);

  let safetyStatus: 'clear' | 'caution' | 'stop_hold' = 'clear';
  const crossSafetyNotes: string[] = [];
  const swappedOrFilteredNotes: string[] = [];
  const blockedTags = new Set<string>();

  if (chronicSummary) {
    if (chronicSummary.gateStatus === 'stop_hold') {
      safetyStatus = 'stop_hold';
    } else if (chronicSummary.gateStatus === 'caution' && safetyStatus === 'clear') {
      safetyStatus = 'caution';
    }
    for (const tag of chronicSummary.blockedTags) {
      blockedTags.add(tag);
      if (tag === 'heavy_overhead') blockedTags.add('overhead_load');
    }
    const chronicNames = chronicSummary.conditions.map((c) => c.name).join(', ');
    crossSafetyNotes.push(
      `Khóa an toàn Bệnh lý Mạn tính ACSM (${chronicNames}): giới hạn cường độ RPE ≤ ${chronicSummary.fittVp.maxTargetRpe}/10, nghỉ tối thiểu ${chronicSummary.fittVp.minRestSeconds}s và tự động loại bỏ bài tập kích hoạt biến cố tim mạch/hô hấp.`
    );
    for (const alert of chronicSummary.gateAlerts) {
      crossSafetyNotes.push(alert);
    }
  }

  if (activePathologies.length > 0) {
    if (safetyStatus === 'clear') safetyStatus = 'caution';
    const pathNames = activePathologies.map((p) => p.name).join(', ');
    crossSafetyNotes.push(
      `Liên kết Hồ sơ Xương khớp (${activePathologies.length} bệnh lý: ${pathNames}): hệ thống tự động lọc bỏ và thay thế các bài bật nhảy/xoay ép khớp gây tái kích thích mô đau.`
    );
    for (const p of activePathologies) {
      for (const tag of p.contraindicatedTags) {
        blockedTags.add(tag);
        if (tag === 'heavy_overhead') blockedTags.add('overhead_load');
      }
    }
  }

  if (clientAge >= 60) {
    blockedTags.add('high_impact');
    crossSafetyNotes.push(
      `Học viên ${clientAge} tuổi (≥ 60): tự động thay thế Plyometrics tác động mạnh bằng biến thể kiểm soát tải khớp êm.`
    );
  }

  const rpeCap = chronicSummary
    ? Math.min(9, chronicSummary.fittVp.maxTargetRpe)
    : state.seasonPhase === 'taper'
    ? 7
    : state.level === 'recreational'
    ? 8
    : 9;

  const minRestFloor = chronicSummary ? chronicSummary.fittVp.minRestSeconds : 30;

  // Individualization summary reasons
  const individualizationReasons: string[] = [
    `Mùa giải ${SEASON_PHASE_META[state.seasonPhase].label}: ${SEASON_PHASE_META[state.seasonPhase].focus}`,
    `Cấp độ ${ATHLETE_LEVEL_META[state.level].label}: điều chỉnh độ phức tạp bài tập và tổng khối lượng phù hợp nền tảng vận động.`,
    `Mục tiêu ưu tiên: ${GOAL_META[state.primaryGoal].label} — ${GOAL_META[state.primaryGoal].desc}`,
  ];

  if (state.benchmarks.broadJumpCm && state.benchmarks.broadJumpCm < 180) {
    individualizationReasons.push(
      `Test Bật xa (${state.benchmarks.broadJumpCm} cm) còn dư địa cải thiện → Ưu tiên xây nền sức mạnh đơn chân và kỹ thuật phát lực ngang–dọc.`
    );
  }
  if (state.benchmarks.squatRatioBw && state.benchmarks.squatRatioBw < 1.1) {
    individualizationReasons.push(
      `Sức mạnh nền Squat (${state.benchmarks.squatRatioBw}× BW) dưới mức 1.1× BW → Ưu tiên khối Sức mạnh Chuyên biệt trước khi tăng Plyometrics cường độ cao.`
    );
  }
  if (state.equipment !== 'gym') {
    individualizationReasons.push(
      `Thích ứng dụng cụ (${state.equipment === 'none' ? 'Chỉ trọng lượng cơ thể' : 'Dây kháng lực / Bóng'}): giữ lại và chuyển đổi các bài không cần tạ máy phòng gym.`
    );
  }

  const blocks: Record<ConditioningBlockKey, ConditioningExerciseEntry[]> = {
    ramp_prehab: [],
    power_saq: [],
    strength: [],
    esd: [],
  };

  // ==================== BLOCK 1: RAMP WARM-UP & SPORT PREHAB ====================
  const prehabIds = new Set<string>();
  if (chronicSummary) {
    for (const supId of chronicSummary.supportExerciseIds.slice(0, 2)) {
      prehabIds.add(supId);
    }
  }
  for (const id of sport.prehabExerciseIds) {
    prehabIds.add(id);
  }

  const highRiskRegionNames = sport.highRiskRegions
    .map((r) => REGION_MAP[r]?.shortName || r)
    .join(', ');

  for (const exId of prehabIds) {
    const rx = REHAB_EXERCISE_MAP[exId];
    if (!rx) continue;
    const hitTags = (rx.avoidIfTags || []).filter((t) => blockedTags.has(t));
    if (hitTags.length > 0) {
      swappedOrFilteredNotes.push(
        `Đã bỏ qua bài Prehab "${rx.name}" vì trùng chống chỉ định (${hitTags
          .map((t) => TAG_LABELS_VI[t] || t)
          .join(', ')}).`
      );
      continue;
    }
    const rxDose = safetyStatus === 'clear' ? rx.dosage.chronic : rx.dosage.subacute;
    const baseSets = state.seasonPhase === 'taper' ? Math.max(1, rxDose.sets - 1) : Math.min(2, rxDose.sets);
    blocks.ramp_prehab.push({
      id: rx.id,
      name: rx.name,
      engName: rx.engName,
      block: 'ramp_prehab',
      targetQuality: `Prehab bảo vệ vùng rủi ro cao (${highRiskRegionNames})`,
      sets: baseSets,
      reps: rxDose.reps,
      tempo: rxDose.tempo,
      rest: Math.max(minRestFloor, Math.min(60, rxDose.rest)),
      targetRpe: Math.min(rpeCap, 5.5),
      cues: rx.cues,
      faults: rx.faults,
      regression: rx.regression,
      progression: rx.progression,
      equipment: rx.equipment,
      level: rx.level,
      sourceReason: chronicSummary?.supportExerciseIds.includes(rx.id)
        ? 'Bổ sung khởi động / điều nhịp thở theo Hồ sơ Bệnh mạn tính ACSM'
        : `Bảo vệ khớp trọng yếu môn ${sport.name}`,
    });
    if (blocks.ramp_prehab.length >= 4) break;
  }

  // Helper to resolve, safety-swap, equipment-check and scale a drill list
  const resolveBlockDrills = (
    drillIds: string[],
    blockKey: 'power_saq' | 'strength' | 'esd',
    maxCount: number
  ) => {
    // Sort so drills boosting primaryGoal come first
    const ordered = [...drillIds].sort((a, b) => {
      const da = SPORT_DRILL_MAP[a];
      const db = SPORT_DRILL_MAP[b];
      const aBoost = da?.boostForGoals?.includes(state.primaryGoal) ? 1 : 0;
      const bBoost = db?.boostForGoals?.includes(state.primaryGoal) ? 1 : 0;
      return bBoost - aBoost;
    });

    const addedIds = new Set<string>();

    for (const rawId of ordered) {
      if (blocks[blockKey].length >= maxCount) break;
      let drill: SportDrill | undefined = SPORT_DRILL_MAP[rawId];
      if (!drill) continue;

      let adaptationNote: string | undefined;

      // Stop-hold guard: block intense plyo & high-zone ESD completely
      if (safetyStatus === 'stop_hold' && (blockKey === 'power_saq' || blockKey === 'esd')) {
        swappedOrFilteredNotes.push(
          `Tạm khóa "${drill.name}" do Cổng Sinh tồn / Y tế đang ở trạng thái TẠM DỪNG (HOLD).`
        );
        continue;
      }

      // Check contraindication tags & attempt safeAlternativeId swap
      const conflictingTags = (drill.avoidIfTags || []).filter((t) => blockedTags.has(t));
      if (conflictingTags.length > 0) {
        const tagDesc = conflictingTags.map((t) => TAG_LABELS_VI[t] || t).join(', ');
        if (drill.safeAlternativeId && SPORT_DRILL_MAP[drill.safeAlternativeId]) {
          const alt = SPORT_DRILL_MAP[drill.safeAlternativeId];
          const altConflict = (alt.avoidIfTags || []).filter((t) => blockedTags.has(t));
          if (altConflict.length === 0) {
            swappedOrFilteredNotes.push(
              `Đã đổi "${drill.name}" → "${alt.name}" để tránh ${tagDesc}.`
            );
            adaptationNote = `Thay thế an toàn cho "${drill.name}" (tránh ${tagDesc}).`;
            drill = alt;
          } else {
            swappedOrFilteredNotes.push(
              `Đã loại bỏ "${drill.name}" vì trùng chống chỉ định (${tagDesc}).`
            );
            continue;
          }
        } else {
          swappedOrFilteredNotes.push(
            `Đã loại bỏ "${drill.name}" vì trùng chống chỉ định (${tagDesc}).`
          );
          continue;
        }
      }

      // Equipment check: swap to safeAlternative if available & lighter equipment, else add adaptation note
      if (EQUIPMENT_RANK[drill.equipment] > EQUIPMENT_RANK[state.equipment]) {
        const alt = drill.safeAlternativeId ? SPORT_DRILL_MAP[drill.safeAlternativeId] : undefined;
        if (alt && EQUIPMENT_RANK[alt.equipment] <= EQUIPMENT_RANK[state.equipment]) {
          const altConflict = (alt.avoidIfTags || []).filter((t) => blockedTags.has(t));
          if (altConflict.length === 0) {
            adaptationNote = `${adaptationNote ? adaptationNote + ' ' : ''}Chuyển sang biến thể phù hợp dụng cụ (${
              state.equipment === 'none' ? 'Không dụng cụ' : 'Dây/Bóng'
            }).`;
            drill = alt;
          }
        } else {
          adaptationNote = `${adaptationNote ? adaptationNote + ' ' : ''}Áp dụng biến thể hạ cấp dụng cụ: ${drill.regression}`;
        }
      }

      if (addedIds.has(drill.id)) continue;
      addedIds.add(drill.id);

      const phaseDose = drill.dosage[state.seasonPhase];
      let sets = phaseDose.sets;
      if (state.level === 'recreational' && sets >= 4 && state.seasonPhase !== 'off_season') {
        sets = sets - 1;
      } else if (state.level === 'competitive' && state.seasonPhase === 'off_season' && blockKey === 'strength') {
        sets = Math.min(5, sets + 1);
      }
      if (state.primaryGoal === 'injury_prevention' && blockKey === 'power_saq') {
        sets = Math.max(2, sets - 1);
      }

      const cappedRpe = Number(Math.min(phaseDose.rpe, rpeCap).toFixed(1));
      const safeRest = Math.max(phaseDose.rest, minRestFloor);

      // Cap HR Zone target if chronic condition restricts intensity
      let effectiveZone = drill.hrZoneTarget;
      if (chronicSummary && (effectiveZone === 'Z4' || effectiveZone === 'Z5')) {
        effectiveZone = 'Z2';
        adaptationNote = `${
          adaptationNote ? adaptationNote + ' ' : ''
        }Hạ vùng nhịp tim về Zone 2 hiếu khí êm theo ngưỡng an toàn Bệnh mạn tính ACSM.`;
      }

      const hrZoneLabel = formatZoneTarget(effectiveZone, hrZones, useRpeOverHr, cappedRpe);

      blocks[blockKey].push({
        id: drill.id,
        name: drill.name,
        engName: drill.engName,
        block: blockKey,
        targetQuality: drill.targetQuality,
        sets,
        reps: phaseDose.reps,
        tempo: phaseDose.tempo,
        rest: safeRest,
        targetRpe: cappedRpe,
        hrZoneLabel,
        workRestRatio: drill.workRestRatio,
        cues: drill.cues,
        faults: drill.faults,
        regression: drill.regression,
        progression: drill.progression,
        equipment: drill.equipment,
        level: drill.level,
        adaptationNote,
        sourceReason:
          blockKey === 'power_saq'
            ? `Phát lực & chuyển hướng đặc thù ${sport.name} (${SEASON_PHASE_META[state.seasonPhase].short})`
            : blockKey === 'strength'
            ? `Sức mạnh chuyên biệt mặt phẳng ${drill.planes}`
            : `Điều hòa hệ năng lượng (${sport.energySystems.atpPcPct}% ATP-PC / ${sport.energySystems.glycolyticPct}% Glycolytic / ${sport.energySystems.aerobicPct}% Aerobic)`,
      });
    }
  };

  // Determine drill counts per block depending on phase & primaryGoal
  const powerMax =
    state.seasonPhase === 'in_season' || state.seasonPhase === 'taper'
      ? 2
      : state.primaryGoal === 'explosive_power' || state.primaryGoal === 'agility_cod'
      ? 3
      : 2;
  const strengthMax =
    state.seasonPhase === 'taper'
      ? 2
      : state.primaryGoal === 'strength_foundation'
      ? 4
      : 3;
  const esdMax = state.seasonPhase === 'taper' ? 1 : state.primaryGoal === 'rsa_endurance' ? 2 : 1;

  resolveBlockDrills(sport.powerSaqDrillIds, 'power_saq', powerMax);
  resolveBlockDrills(sport.strengthDrillIds, 'strength', strengthMax);
  resolveBlockDrills(sport.esdDrillIds, 'esd', esdMax);

  const { schedule: weeklySchedule, warning: loadBalanceWarning } = buildWeeklySchedule(
    sport,
    state,
    safetyStatus
  );

  const allEntries = [
    ...blocks.ramp_prehab,
    ...blocks.power_saq,
    ...blocks.strength,
    ...blocks.esd,
  ];

  const estimatedMinutes = Math.max(
    25,
    Math.min(
      85,
      Math.round(
        blocks.ramp_prehab.length * 3.5 +
          blocks.power_saq.length * 7 +
          blocks.strength.length * 9 +
          blocks.esd.length * 14
      )
    )
  );

  return {
    createdAt: new Date().toISOString(),
    sport,
    state,
    maxHr,
    hrZones,
    useRpeOverHr,
    rpeCap,
    minRestFloor,
    safetyStatus,
    crossSafetyNotes,
    swappedOrFilteredNotes,
    individualizationReasons,
    loadBalanceWarning,
    blocks,
    weeklySchedule,
    totalExercises: allEntries.length,
    estimatedMinutes,
  };
}
