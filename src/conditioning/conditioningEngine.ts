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
  ConditioningSessionPlan,
  DrillFocusDomain,
  GeneratedConditioningPlan,
  HrZoneBand,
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
  long_isometric: 'giữ tĩnh kéo dài tăng áp lực mạch',
  barefoot_impact: 'bật nhảy liên tiếp dội gót/bàn chân',
  wrist_load: 'tải nén cổ tay mạnh',
};

const UPPER_ROTATIONAL_IDS = new Set([
  'sc_pow_medball_rot_throw',
  'sc_pow_band_rot_chop',
  'sc_pow_medball_chest_pass',
  'sc_pow_medball_overhead_slam',
  'sc_str_landmine_press_split',
  'sc_str_cable_row_staggered',
  'sc_str_pallof_press_rot',
  'sc_str_lat_pulldown_swimmer',
  'sc_str_db_floor_press',
  'sc_str_suitcase_carry',
]);

const SAQ_IDS = new Set([
  'sc_pow_skater_hop',
  'sc_saq_lateral_shuffle',
  'sc_saq_5105_pro_agility',
  'sc_saq_a_skip_sprint',
  'sc_saq_a_march_low',
  'sc_saq_decel_split_drop',
  'sc_pow_cns_pogo_primer',
  'sc_pow_pogo_stiffness',
]);

function inferDrillDomain(drill: SportDrill): DrillFocusDomain {
  if (drill.domain) return drill.domain;
  if (drill.block === 'esd') return 'esd';
  if (UPPER_ROTATIONAL_IDS.has(drill.id)) return 'upper_rotational';
  if (SAQ_IDS.has(drill.id)) return 'full_saq';
  return 'lower';
}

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

function estimateSessionMinutes(
  blocks: Record<ConditioningBlockKey, ConditioningExerciseEntry[]>,
  isTaper: boolean
): number {
  const prehabMin = blocks.ramp_prehab.length * (isTaper ? 2.5 : 3.5);
  const powerMin = blocks.power_saq.length * (isTaper ? 5.5 : 6.5);
  const strengthMin = blocks.strength.length * (isTaper ? 6 : 7.5);
  const esdMin = blocks.esd.length * (isTaper ? 8 : 13);
  return Math.max(20, Math.min(60, Math.round(prehabMin + powerMin + strengthMin + esdMin)));
}

function cloneWithPairing(
  entry: ConditioningExerciseEntry,
  pairingLabel?: string
): ConditioningExerciseEntry {
  return {
    ...entry,
    pairingLabel,
  };
}

function assignPairings(
  sessionCode: 'A' | 'B' | 'C' | 'D',
  ramp: ConditioningExerciseEntry[],
  power: ConditioningExerciseEntry[],
  strength: ConditioningExerciseEntry[],
  esd: ConditioningExerciseEntry[]
): Record<ConditioningBlockKey, ConditioningExerciseEntry[]> {
  const taggedRamp = ramp.map((e, i) =>
    cloneWithPairing(e, `RAMP ${i + 1}`)
  );
  const taggedPower = power.map((e, i) =>
    cloneWithPairing(e, power.length > 1 ? `Phát lực ${i + 1}` : 'Kích hoạt CNS')
  );
  const taggedStrength = strength.map((e, i) => {
    if (strength.length >= 2 && i < 2) {
      return cloneWithPairing(e, `Superset ${sessionCode}1${i === 0 ? 'a' : 'b'}`);
    }
    if (strength.length >= 4 && i < 4) {
      return cloneWithPairing(e, `Superset ${sessionCode}2${i === 2 ? 'a' : 'b'}`);
    }
    return cloneWithPairing(e, `Sức mạnh ${sessionCode}${i + 1}`);
  });
  const taggedEsd = esd.map((e) => cloneWithPairing(e, 'ESD Polar H10'));

  return {
    ramp_prehab: taggedRamp,
    power_saq: taggedPower,
    strength: taggedStrength,
    esd: taggedEsd,
  };
}

function pickUnique(
  pool: ConditioningExerciseEntry[],
  count: number,
  preferredIds?: Set<string>,
  excludeIds?: Set<string>
): ConditioningExerciseEntry[] {
  const result: ConditioningExerciseEntry[] = [];
  const used = new Set<string>(excludeIds ? Array.from(excludeIds) : []);

  const tryPick = (list: ConditioningExerciseEntry[]) => {
    for (const item of list) {
      if (result.length >= count) break;
      if (used.has(item.id)) continue;
      result.push(item);
      used.add(item.id);
    }
  };

  if (preferredIds && preferredIds.size > 0) {
    tryPick(pool.filter((p) => preferredIds.has(p.id)));
  }
  tryPick(pool);
  // If still short due to exclusions, allow reusing distinct items from pool so session stays balanced
  if (result.length < count) {
    for (const item of pool) {
      if (result.length >= count) break;
      if (result.some((r) => r.id === item.id)) continue;
      result.push(item);
    }
  }
  return result;
}

function buildSplitSessions(
  sport: SportProfile,
  state: ClientConditioningState,
  pool: Record<ConditioningBlockKey, ConditioningExerciseEntry[]>,
  zone2FlushEntry: ConditioningExerciseEntry | null,
  safetyStatus: 'clear' | 'caution' | 'stop_hold'
): ConditioningSessionPlan[] {
  const phase = state.seasonPhase;
  const phaseMeta = SEASON_PHASE_META[phase];
  const isTaper = phase === 'taper';
  const requestedDays = Math.max(1, Math.min(4, Math.round(state.scDaysPerWeek)));
  const effectiveSessions = isTaper ? Math.min(2, requestedDays) : requestedDays;

  const prehabAll = pool.ramp_prehab;
  const powerAll = pool.power_saq;
  const strAll = pool.strength;
  const esdAll = pool.esd;

  const lowerStr = strAll.filter((e) => e.domain === 'lower');
  const upperRotStr = strAll.filter((e) => e.domain === 'upper_rotational');
  const lowerPow = powerAll.filter((e) => e.domain === 'lower' || e.domain === 'full_saq');
  const upperPow = powerAll.filter((e) => e.domain === 'upper_rotational');
  const saqPow = powerAll.filter((e) => e.domain === 'full_saq' || e.domain === 'lower');

  const prehabGroup1 = prehabAll.slice(0, 2);
  const prehabGroup2 =
    prehabAll.length >= 4
      ? prehabAll.slice(2, 4)
      : prehabAll.length === 3
      ? [prehabAll[2], prehabAll[0]]
      : prehabGroup1;

  const makeSession = (
    code: 'A' | 'B' | 'C' | 'D',
    shortTitle: string,
    subtitle: string,
    recommendedDay: string,
    focusTag: string,
    ramp: ConditioningExerciseEntry[],
    power: ConditioningExerciseEntry[],
    strength: ConditioningExerciseEntry[],
    esd: ConditioningExerciseEntry[],
    sessionNote: string
  ): ConditioningSessionPlan => {
    const blocks = assignPairings(code, ramp, power, strength, esd);
    const exercises = [
      ...blocks.ramp_prehab,
      ...blocks.power_saq,
      ...blocks.strength,
      ...blocks.esd,
    ];
    return {
      id: `sc_session_${sport.id}_${phase}_${code}`,
      code,
      title: `Buổi S&C ${code} — ${shortTitle}`,
      shortTitle,
      subtitle,
      recommendedDay,
      focusTag,
      blocks,
      exercises,
      exerciseCount: exercises.length,
      estimatedMinutes: estimateSessionMinutes(blocks, isTaper),
      sessionNote,
    };
  };

  // ==================== CASE 0: TAPERING (1–2 ULTRA-CRISP 25-MIN PRIMER SESSIONS) ====================
  if (isTaper) {
    const sessions: ConditioningSessionPlan[] = [];
    const sAPow = pickUnique(powerAll, 1);
    const sAStr = pickUnique(strAll, 1);
    const sAEsd = esdAll.slice(0, 1);
    sessions.push(
      makeSession(
        'A',
        'Kích hoạt Thần kinh (CNS Primer)',
        'Ngắn gọn, sắc nét, 0% đau nhức cơ — giữ độ tươi tỉnh đỉnh cao trước giải',
        'Thứ 2',
        'Taper Primer · 0% DOMS',
        prehabGroup1.slice(0, 2),
        sAPow,
        sAStr,
        sAEsd,
        'Tuần Tapering: Cắt 55% khối lượng, nghỉ đủ 90–120s giữa các hiệp bùng nổ để làm đầy Glycogen và nâng độ nhạy hệ thần kinh.'
      )
    );

    if (effectiveSessions >= 2) {
      const usedPow = new Set(sAPow.map((e) => e.id));
      const usedStr = new Set(sAStr.map((e) => e.id));
      sessions.push(
        makeSession(
          'B',
          'Chạm nhịp Tiền thi đấu (Pre-Match Flush)',
          'Di động khớp + 1 bài kích hoạt gọn 48 giờ trước ngày thi đấu',
          'Thứ 4',
          'Pre-Race Mobility',
          prehabGroup2.slice(0, 2),
          pickUnique(powerAll, 1, undefined, usedPow),
          pickUnique(strAll, 1, undefined, usedStr),
          [],
          'Hoàn thành buổi cực gọn trong 20–25 phút, kết thúc khi cơ thể vẫn cảm thấy nhẹ bẫng và sung sức nhất.'
        )
      );
    }
    return sessions;
  }

  // ==================== CASE 1: 1 S&C SESSION / WEEK (COMPACT 5–6 DRILLS) ====================
  if (effectiveSessions === 1) {
    const sPow = pickUnique(powerAll, 1);
    const sStr = [
      ...pickUnique(lowerStr.length > 0 ? lowerStr : strAll, 1),
      ...pickUnique(
        upperRotStr.length > 0 ? upperRotStr : strAll,
        1,
        undefined,
        new Set((lowerStr.length > 0 ? lowerStr : strAll).slice(0, 1).map((e) => e.id))
      ),
    ];
    const sEsd = esdAll.slice(0, 1);
    return [
      makeSession(
        'A',
        'S&C Toàn thân Cô đọng',
        `Gói gọn 4 khối chuẩn NSCA trong 1 buổi/tuần (${phaseMeta.short})`,
        'Thứ 2',
        'Full-Body S&C',
        prehabGroup1,
        sPow,
        sStr,
        sEsd,
        'Với tần suất 1 buổi/tuần, buổi tập ghép cặp Superset thân dưới – Core/thân trên để giữ trọn hiệu quả trong ~45 phút.'
      ),
    ];
  }

  // ==================== CASE 2: 2 S&C SESSIONS / WEEK (OPTIMAL A / B SPLIT, 5–6 DRILLS EACH) ====================
  if (effectiveSessions === 2) {
    // Session A: Force & Joint Shield (2 Prehab + 1 CNS Primer + 3 Strength Superset · NO heavy ESD interference)
    const aPow = pickUnique(lowerPow.length > 0 ? lowerPow : powerAll, 1);
    const aStrPrimary = pickUnique(lowerStr.length > 0 ? lowerStr : strAll, 2);
    const usedAStrIds = new Set(aStrPrimary.map((e) => e.id));
    const aStrSupport = pickUnique(upperRotStr.length > 0 ? upperRotStr : strAll, 1, undefined, usedAStrIds);
    const aStr = [...aStrPrimary, ...aStrSupport].slice(0, phase === 'in_season' ? 2 : 3);

    const usedPowA = new Set(aPow.map((e) => e.id));
    const usedStrA = new Set(aStr.map((e) => e.id));

    // Session B: Power/SAQ + Support Strength + ESD Polar H10 (2 Prehab + 2 Power/SAQ + 1–2 Strength + 1 ESD)
    const bPow = pickUnique(powerAll, phase === 'in_season' ? 1 : 2, undefined, usedPowA);
    const bStr = pickUnique(strAll, esdAll.length > 0 ? 1 : 2, undefined, usedStrA);
    const bEsd = esdAll.slice(0, 1);

    return [
      makeSession(
        'A',
        phase === 'in_season' ? 'Sức mạnh Ít mỏi cơ (Low-DOMS)' : 'Sức mạnh & Bảo vệ Khớp',
        'Tách riêng khỏi HIIT/ESD nặng để tối đa hóa sức mạnh cơ–gân và không gây nhiễu thích nghi',
        'Thứ 2',
        phase === 'in_season' ? 'Low-DOMS Force' : 'Force & Joint Shield',
        prehabGroup1,
        aPow,
        aStr,
        [],
        'Ghép cặp Superset A1a–A1b (thân dưới + chống xoay/thân trên) giúp hoàn thành trọn buổi trong 40–45 phút mà vẫn nghỉ đủ giữa các hiệp.'
      ),
      makeSession(
        'B',
        'Phát lực, SAQ & Hệ năng lượng (ESD)',
        'Đặt bài Phát lực/Đổi hướng ngay đầu buổi lúc hệ thần kinh tươi nhất, kết thúc bằng ESD Polar H10',
        'Thứ 5 / Thứ 6',
        'Power · SAQ · ESD',
        prehabGroup2,
        bPow,
        bStr,
        bEsd,
        'Khối Phát lực/SAQ thực hiện ở tốc độ sắc nét trước khi vào khối điều hòa nhịp tim Polar H10 để tránh mệt mỏi làm hỏng kỹ thuật.'
      ),
    ];
  }

  // ==================== CASE 3 & 4: 3–4 S&C SESSIONS / WEEK (A: LOWER · B: UPPER/ROT · C: SAQ+ESD · [D: FLUSH]) ====================
  // Session A: Lower Body Force & Braking (2 Prehab + 1 Lower Power + 2–3 Lower Strength)
  const aPow = pickUnique(lowerPow.length > 0 ? lowerPow : powerAll, 1);
  const aStr = pickUnique(lowerStr.length > 0 ? lowerStr : strAll, phase === 'in_season' ? 2 : 3);
  const usedStrAll = new Set(aStr.map((e) => e.id));
  const usedPowAll = new Set(aPow.map((e) => e.id));

  // Session B: Upper, Rotational & Core Armor (2 Prehab + 1 Upper/Rot Power + 2–3 Upper/Core Strength)
  const bPow = pickUnique(upperPow.length > 0 ? upperPow : powerAll, 1, undefined, usedPowAll);
  bPow.forEach((e) => usedPowAll.add(e.id));
  const bStr = pickUnique(upperRotStr.length > 0 ? upperRotStr : strAll, phase === 'in_season' ? 2 : 3, undefined, usedStrAll);
  bStr.forEach((e) => usedStrAll.add(e.id));

  // Session C: Speed/Agility (SAQ) & Energy System Development (2 Prehab + 1–2 SAQ/Power + 1 Support + 1 ESD)
  const cPow = pickUnique(saqPow.length > 0 ? saqPow : powerAll, 2, undefined, usedPowAll);
  const cStr = pickUnique(strAll, 1, undefined, usedStrAll);
  const cEsd = esdAll.slice(0, state.primaryGoal === 'rsa_endurance' ? 2 : 1);

  const sessions: ConditioningSessionPlan[] = [
    makeSession(
      'A',
      'Thân dưới & Phanh giảm tốc',
      'Xây lực đạp 1 chân/2 chân, bảo vệ gối–cổ chân–đùi sau ở trạng thái tươi nhất đầu tuần',
      'Thứ 2',
      'Lower Force',
      prehabGroup1,
      aPow,
      aStr,
      [],
      'Ưu tiên chất lượng kỹ thuật trục gối–hông và nhịp Tempo chuẩn. Không chèn ESD nặng sau buổi chân để gân cơ phục hồi trọn vẹn.'
    ),
    makeSession(
      'B',
      'Xoay trục, Thân trên & Core',
      'Phát lực xoay hông–ngực, bảo vệ khớp vai–khuỷu tay và gia cố Core chống xoay',
      'Thứ 4',
      'Upper & Rotational',
      prehabGroup2,
      bPow,
      bStr,
      [],
      'Giảm tải cho đôi chân giữa tuần trong khi nâng sức mạnh thân trên, bả vai và trục truyền lực xoay đặc thù bộ môn.'
    ),
    makeSession(
      'C',
      'Tốc độ SAQ & Điều hòa Tim mạch (ESD)',
      'Đổi hướng, độ đàn hồi cổ chân và rèn hệ năng lượng thi đấu theo vùng nhịp tim Polar H10',
      'Thứ 6',
      'SAQ & Polar ESD',
      prehabGroup1,
      cPow,
      cStr,
      cEsd,
      'Thực hiện khối SAQ/Phát lực sắc nét trước rồi chuyển sang khối ESD Polar H10. Giữ khoảng cách ≥ 24–48 giờ trước trận đấu chính.'
    ),
  ];

  if (effectiveSessions >= 4) {
    const flushEsd =
      safetyStatus === 'stop_hold'
        ? []
        : zone2FlushEntry
        ? [zone2FlushEntry]
        : esdAll.slice(0, 1);
    const flushStr = pickUnique(
      strAll.filter((e) => e.domain === 'upper_rotational' || e.id.includes('soleus') || e.id.includes('iso')),
      1
    );
    sessions.push(
      makeSession(
        'D',
        'Hồi phục Chủ động & Gia cố Gân',
        'Buổi thứ 4 cường độ thấp: mở biên độ khớp, gia cố gân yếu & thả lỏng hiếu khí Zone 2',
        'Thứ 5',
        'Zone 2 Flush & Prehab',
        prehabGroup2,
        [],
        flushStr,
        flushEsd,
        'Với lịch 4 buổi S&C/tuần, buổi D đóng vai trò nạp máu hồi phục (Aerobic Flush) và củng cố gân–Core mà không làm tích lũy mệt mỏi hệ thần kinh.'
      )
    );
  }

  return sessions;
}

function buildWeeklySchedule(
  sport: SportProfile,
  state: ClientConditioningState,
  sessions: ConditioningSessionPlan[],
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
      'Đang ở pha Taper (1–2 tuần trước giải): hệ thống đã tự rút gọn còn tối đa 2 buổi Primer cực ngắn (20–25 phút, 3–4 bài) để tránh tích lũy mỏi cơ.';
  } else if (totalLoad >= 7 || (sportDays >= 4 && scDays >= 3)) {
    warning = `Tổng tải tuần đang cao (${sportDays} buổi ${sport.name} + ${scDays} buổi S&C = ${totalLoad} buổi/tuần). Khuyến nghị chọn 2 buổi S&C (chia A/B gọn 40–45 phút) và luôn giữ ít nhất 1 ngày nghỉ hồi phục hoàn toàn.`;
  } else if (state.seasonPhase === 'in_season' && scDays >= 3) {
    warning =
      'Trong mùa giải (In-Season): ưu tiên 2 buổi S&C (A/B ít đau cơ Low-DOMS) cách ngày thi đấu chính ít nhất 48 giờ.';
  }

  const days = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

  type SlotEntry = {
    role: WeeklyScheduleDay['role'];
    sessionCode?: 'A' | 'B' | 'C' | 'D';
  };

  const slots: SlotEntry[] = [
    { role: 'recovery' },
    { role: 'recovery' },
    { role: 'recovery' },
    { role: 'recovery' },
    { role: 'recovery' },
    { role: 'recovery' },
    { role: 'recovery' },
  ];

  // Place S&C split sessions optimally across the week (never back-to-back with Saturday peak match when possible)
  if (sessions.length === 1) {
    slots[0] = { role: 'sc_primary', sessionCode: 'A' };
  } else if (sessions.length === 2) {
    slots[0] = { role: 'sc_primary', sessionCode: 'A' };
    slots[state.seasonPhase === 'taper' ? 2 : 3] = { role: 'sc_power', sessionCode: 'B' };
  } else if (sessions.length === 3) {
    slots[0] = { role: 'sc_primary', sessionCode: 'A' };
    slots[2] = { role: 'sc_primary', sessionCode: 'B' };
    slots[4] = { role: 'sc_power', sessionCode: 'C' };
  } else if (sessions.length >= 4) {
    slots[0] = { role: 'sc_primary', sessionCode: 'A' };
    slots[2] = { role: 'sc_primary', sessionCode: 'B' };
    slots[3] = { role: 'sc_power', sessionCode: 'D' };
    slots[4] = { role: 'sc_power', sessionCode: 'C' };
  }

  // Place Sport days into remaining open slots (Saturday = Match / Long Session first)
  const sportPriorityIndices = [5, 1, 3, 4, 2, 6];
  let placedSport = 0;
  for (const dayIdx of sportPriorityIndices) {
    if (placedSport >= sportDays) break;
    if (slots[dayIdx].sessionCode) continue;
    slots[dayIdx] = { role: dayIdx === 5 ? 'match_or_long' : 'sport' };
    placedSport++;
  }
  // If high frequency (e.g. 5–6 sport days + 3–4 S&C), allow combined light sport note on non-match open days
  if (placedSport < sportDays && slots[6].role === 'recovery' && state.seasonPhase !== 'taper') {
    slots[6] = { role: 'sport' };
  }

  const sessionMap = new Map(sessions.map((s) => [s.code, s]));

  // Sync each session's recommendedDay with actual assigned weekday
  slots.forEach((slot, idx) => {
    if (slot.sessionCode) {
      const s = sessionMap.get(slot.sessionCode);
      if (s) s.recommendedDay = days[idx];
    }
  });

  const schedule: WeeklyScheduleDay[] = days.map((dayLabel, idx) => {
    const slot = slots[idx];
    if (slot.sessionCode) {
      const s = sessionMap.get(slot.sessionCode)!;
      return {
        dayLabel,
        role: slot.role,
        sessionCode: s.code,
        title: `S&C Buổi ${s.code} · ${s.shortTitle}`,
        detail:
          safetyStatus === 'stop_hold'
            ? 'Chỉ giữ Prehab nhẹ + thở kiểm soát (chờ qua ngưỡng an toàn)'
            : `${s.exerciseCount} bài tập (~${s.estimatedMinutes}p) · ${s.focusTag}`,
      };
    }
    if (slot.role === 'match_or_long') {
      return {
        dayLabel,
        role: 'match_or_long',
        title: `${sport.name} · Trận chính / Buổi dài`,
        detail: 'Khởi động Prehab 10 phút trước khi vào sân + Hạ nhiệt Zone 1 & giãn cơ sau buổi',
      };
    }
    if (slot.role === 'sport') {
      return {
        dayLabel,
        role: 'sport',
        title: `Tập kỹ chiến thuật ${sport.name}`,
        detail: 'Chèn 2 bài RAMP Prehab đặc thù trước giờ chơi; bù nước & điện giải đầy đủ',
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
  const phaseBlueprint = sport.phaseBlueprints?.[state.seasonPhase] || {
    powerSaqDrillIds: sport.powerSaqDrillIds,
    strengthDrillIds: sport.strengthDrillIds,
    esdDrillIds: sport.esdDrillIds,
    phaseNote: SEASON_PHASE_META[state.seasonPhase].focus,
  };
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
    ? 6.5
    : state.seasonPhase === 'in_season'
    ? 7.5
    : state.level === 'recreational'
    ? 8
    : 9;

  const minRestFloor = chronicSummary ? chronicSummary.fittVp.minRestSeconds : 30;

  const phaseMeta = SEASON_PHASE_META[state.seasonPhase];

  // Individualization summary reasons
  const individualizationReasons: string[] = [
    `Phân kỳ ${phaseMeta.label}: ${phaseBlueprint.phaseNote}`,
    `Cơ chế co cơ ưu tiên: ${phaseMeta.contractionBias}`,
    `Mục tiêu & cấp độ (${ATHLETE_LEVEL_META[state.level].label}): ${GOAL_META[state.primaryGoal].label} — ${GOAL_META[state.primaryGoal].desc}`,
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

  // Helper to resolve a single drill safely (safety swap + equipment check + dosage scaling)
  const resolveSingleDrill = (
    rawId: string,
    blockKey: 'power_saq' | 'strength' | 'esd',
    logSwaps: boolean
  ): ConditioningExerciseEntry | null => {
    let drill: SportDrill | undefined = SPORT_DRILL_MAP[rawId];
    if (!drill) return null;

    let adaptationNote: string | undefined;

    if (safetyStatus === 'stop_hold' && (blockKey === 'power_saq' || blockKey === 'esd')) {
      if (logSwaps) {
        swappedOrFilteredNotes.push(
          `Tạm khóa "${drill.name}" do Cổng Sinh tồn / Y tế đang ở trạng thái TẠM DỪNG (HOLD).`
        );
      }
      return null;
    }

    const conflictingTags = (drill.avoidIfTags || []).filter((t) => blockedTags.has(t));
    if (conflictingTags.length > 0) {
      const tagDesc = conflictingTags.map((t) => TAG_LABELS_VI[t] || t).join(', ');
      if (drill.safeAlternativeId && SPORT_DRILL_MAP[drill.safeAlternativeId]) {
        const alt = SPORT_DRILL_MAP[drill.safeAlternativeId];
        const altConflict = (alt.avoidIfTags || []).filter((t) => blockedTags.has(t));
        if (altConflict.length === 0) {
          if (logSwaps) {
            swappedOrFilteredNotes.push(`Đã đổi "${drill.name}" → "${alt.name}" để tránh ${tagDesc}.`);
          }
          adaptationNote = `Thay thế an toàn cho "${drill.name}" (tránh ${tagDesc}).`;
          drill = alt;
        } else {
          if (logSwaps) {
            swappedOrFilteredNotes.push(`Đã loại bỏ "${drill.name}" vì trùng chống chỉ định (${tagDesc}).`);
          }
          return null;
        }
      } else {
        if (logSwaps) {
          swappedOrFilteredNotes.push(`Đã loại bỏ "${drill.name}" vì trùng chống chỉ định (${tagDesc}).`);
        }
        return null;
      }
    }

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

    let effectiveZone = drill.hrZoneTarget;
    if (chronicSummary && (effectiveZone === 'Z4' || effectiveZone === 'Z5')) {
      effectiveZone = 'Z2';
      adaptationNote = `${
        adaptationNote ? adaptationNote + ' ' : ''
      }Hạ vùng nhịp tim về Zone 2 hiếu khí êm theo ngưỡng an toàn Bệnh mạn tính ACSM.`;
    }

    const hrZoneLabel = formatZoneTarget(effectiveZone, hrZones, useRpeOverHr, cappedRpe);

    return {
      id: drill.id,
      name: drill.name,
      engName: drill.engName,
      block: blockKey,
      domain: inferDrillDomain(drill),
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
          ? `Chọn lọc giai đoạn ${phaseMeta.short} · Phát lực & SAQ môn ${sport.name}`
          : blockKey === 'strength'
          ? `Chọn lọc giai đoạn ${phaseMeta.short} · ${drill.lowDoms ? 'Ít đau cơ (Low-DOMS)' : `Sức mạnh ${drill.planes}`}`
          : `Chọn lọc giai đoạn ${phaseMeta.short} · Hệ năng lượng (${sport.energySystems.atpPcPct}% ATP / ${sport.energySystems.glycolyticPct}% Gly / ${sport.energySystems.aerobicPct}% Aer)`,
    };
  };

  // Resolve a phase-specific drill pool (with optional sport fallback if safety filtering clears everything)
  const resolvePhasePool = (
    phaseIds: string[],
    fallbackIds: string[],
    blockKey: 'power_saq' | 'strength' | 'esd',
    maxPoolSize: number,
    allowEmptyInTaper = false
  ) => {
    if (allowEmptyInTaper && state.seasonPhase === 'taper' && phaseIds.length === 0) {
      return;
    }

    const sortByGoal = (ids: string[]) => {
      if (state.primaryGoal === 'balanced') return [...ids];
      return [...ids].sort((a, b) => {
        const da = SPORT_DRILL_MAP[a];
        const db = SPORT_DRILL_MAP[b];
        const aBoost = da?.boostForGoals?.includes(state.primaryGoal) ? 1 : 0;
        const bBoost = db?.boostForGoals?.includes(state.primaryGoal) ? 1 : 0;
        return bBoost - aBoost;
      });
    };

    const addedIds = new Set<string>();
    const addFromList = (ids: string[], logSwaps: boolean) => {
      for (const rawId of sortByGoal(ids)) {
        if (blocks[blockKey].length >= maxPoolSize) break;
        const entry = resolveSingleDrill(rawId, blockKey, logSwaps);
        if (!entry || addedIds.has(entry.id)) continue;
        addedIds.add(entry.id);
        blocks[blockKey].push(entry);
      }
    };

    addFromList(phaseIds, true);
    // Only pull from fallback if safety filtering left fewer than 2 drills (except ESD which only needs 1)
    const minNeeded = blockKey === 'esd' ? 1 : 2;
    if (blocks[blockKey].length < minNeeded && safetyStatus !== 'stop_hold') {
      addFromList(fallbackIds, false);
    }
  };

  // Build rich phase-distinct pools (sized to feed 2–3 distinct split sessions without crowding any single session)
  resolvePhasePool(phaseBlueprint.powerSaqDrillIds, sport.powerSaqDrillIds, 'power_saq', 4);
  resolvePhasePool(phaseBlueprint.strengthDrillIds, sport.strengthDrillIds, 'strength', 5);
  resolvePhasePool(
    phaseBlueprint.esdDrillIds,
    sport.esdDrillIds,
    'esd',
    state.primaryGoal === 'rsa_endurance' && state.seasonPhase !== 'taper' ? 2 : 1,
    true
  );

  // Optional Zone 2 flush entry for 4-day split
  const zone2FlushEntry = resolveSingleDrill('sc_esd_aerobic_zone2', 'esd', false);

  // 2. Build practical split S&C sessions (4–6 drills/session, 25–50 min)
  const sessions = buildSplitSessions(sport, state, blocks, zone2FlushEntry, safetyStatus);

  // 3. Build synced 7-day weekly schedule linking directly to Session A/B/C/D
  const { schedule: weeklySchedule, warning: loadBalanceWarning } = buildWeeklySchedule(
    sport,
    state,
    sessions,
    safetyStatus
  );

  const avgSessionMinutes =
    sessions.length > 0
      ? Math.round(sessions.reduce((sum, s) => sum + s.estimatedMinutes, 0) / sessions.length)
      : 35;

  const avgExercisesPerSession =
    sessions.length > 0
      ? Math.round(sessions.reduce((sum, s) => sum + s.exerciseCount, 0) / sessions.length)
      : blocks.ramp_prehab.length + blocks.power_saq.length + blocks.strength.length + blocks.esd.length;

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
    phaseStrategyNote: phaseBlueprint.phaseNote,
    loadBalanceWarning,
    blocks,
    sessions,
    weeklySchedule,
    totalExercises: avgExercisesPerSession,
    estimatedMinutes: avgSessionMinutes,
  };
}
