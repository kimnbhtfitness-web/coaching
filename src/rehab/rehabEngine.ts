import {
  ANATOMICAL_REGIONS,
  CLINICAL_SPECIAL_TESTS,
  LIFESTYLE_HABIT_OPTIONS,
  REGION_MAP,
  SKELETAL_STRUCTURE_OPTIONS,
} from './dataRegionsAndTests';
import { PATHOLOGY_CATALOG, PATHOLOGY_MAP } from './dataPathologies';
import { REHAB_EXERCISE_MAP, REHAB_EXERCISES } from './dataExercises';
import { CHRONIC_CONDITION_MAP, CHRONIC_CONDITIONS_CATALOG } from './dataChronicConditions';
import type {
  ChronicConditionItem,
  ChronicModifierSummary,
  ChronicVitalsGate,
  ClinicalScreeningState,
  CyriaxState,
  EquipmentLevel,
  GeneratedRehabProtocol,
  InjuryStage,
  PathologyItem,
  PersonalizationProfile,
  ProtocolExerciseEntry,
  RehabPhase,
  SuspectedPathologyMatch,
} from './types';

export interface CyriaxInterpretation {
  tissueType: 'contractile' | 'inert' | 'mixed' | 'neutral';
  title: string;
  explanation: string;
}

export function interpretCyriax(cyriax: {
  arom: CyriaxState;
  prom: CyriaxState;
  resisted: CyriaxState;
}): CyriaxInterpretation {
  const { arom, prom, resisted } = cyriax;
  const activeAbnormal = arom !== 'none';
  const passiveAbnormal = prom !== 'none';
  const resistedAbnormal = resisted !== 'none';

  if (!activeAbnormal && !passiveAbnormal && !resistedAbnormal) {
    return {
      tissueType: 'neutral',
      title: 'Biên độ cơ bản ổn định — Tiếp tục cụm test đặc hiệu',
      explanation:
        'Chưa ghi nhận hạn chế rõ ở bước kiểm tra sơ bộ; hãy thực hiện cụm test lâm sàng đặc hiệu bên dưới để tìm điểm kích đau chính xác.',
    };
  }

  if ((activeAbnormal || resistedAbnormal) && !passiveAbnormal) {
    return {
      tissueType: 'contractile',
      title: 'Nghiêng về tổn thương Mô co rút (Cơ / Gân)',
      explanation:
        'Đau/yếu xuất hiện khi cơ tự co chủ động hoặc chống kháng lực nhưng khớp thụ động vẫn linh hoạt → Định hướng viêm gân, quá tải cơ hoặc yếu cơ ổn định. Phác đồ ưu tiên Đẳng trường (Isometric) → Ly tâm chậm (Eccentric).',
    };
  }

  if (passiveAbnormal && !resistedAbnormal) {
    return {
      tissueType: 'inert',
      title: 'Nghiêng về tổn thương Mô không co rút (Khớp / Bao khớp / Dây chằng / Sụn)',
      explanation:
        'Hạn chế hoặc đau cả khi HLV di chuyển thụ động → Định hướng cứng bao khớp, chèn ép khớp, thoái hóa sớm hoặc kích thích sụn/dây chằng. Phác đồ ưu tiên giải áp biên độ êm và tránh ép khớp.',
    };
  }

  return {
    tissueType: 'mixed',
    title: 'Tổn thương phối hợp (Khớp & Gân cơ / Kích thích cấp)',
    explanation:
      'Cả vận động chủ động, thụ động và kháng lực đều gây đau/hạn chế → Mô đang nhạy cảm cao hoặc phối hợp nhiều cấu trúc. Ưu tiên giảm đau đẳng trường nhẹ, giữ biên độ không đau và kiểm tra kỹ Cờ đỏ.',
  };
}

export function evaluateScreeningSafety(screening: ClinicalScreeningState): {
  status: 'clear' | 'caution' | 'stop_refer';
  messages: string[];
} {
  const region = REGION_MAP[screening.regionId];
  const messages: string[] = [];
  let status: 'clear' | 'caution' | 'stop_refer' = 'clear';

  if (region) {
    for (const rfId of screening.redFlagsChecked) {
      const rf = region.redFlags.find((r) => r.id === rfId);
      if (!rf) continue;
      messages.push(rf.advice);
      if (rf.severity === 'stop') {
        status = 'stop_refer';
      } else if (status === 'clear') {
        status = 'caution';
      }
    }
  }

  for (const test of CLINICAL_SPECIAL_TESTS) {
    if (test.regionId !== screening.regionId) continue;
    const outcome = screening.testResults[test.id];
    if (test.isRedFlagTest && outcome === 'positive') {
      if (test.redFlagWarning) {
        messages.push(test.redFlagWarning);
      }
      if (status !== 'stop_refer') {
        status = 'caution';
      }
    }
  }

  return { status, messages };
}

export function evaluateClinicalScreening(
  screening: ClinicalScreeningState,
  profile: PersonalizationProfile,
  ohsaFlags: string[] = []
): SuspectedPathologyMatch[] {
  const region = REGION_MAP[screening.regionId];
  const regionPathologies = PATHOLOGY_CATALOG.filter((p) => p.regionId === screening.regionId);
  const regionTests = CLINICAL_SPECIAL_TESTS.filter((t) => t.regionId === screening.regionId);

  const rawMatches: SuspectedPathologyMatch[] = regionPathologies.map((pathology) => {
    let score = 0;
    const evidence: string[] = [];

    // 1. Subjective symptoms
    if (region) {
      for (const symId of screening.symptomsChecked) {
        const sym = region.symptoms.find((s) => s.id === symId);
        if (!sym) continue;
        const w = sym.pathologyWeights[pathology.id];
        if (w) {
          score += w;
          evidence.push(`Triệu chứng khớp: "${sym.label}"`);
        }
      }
    }

    // 2. Orthopedic special test cluster
    let positiveTestCount = 0;
    let referralAlert = Boolean(pathology.requiresMedicalClearance);
    for (const test of regionTests) {
      const outcome = screening.testResults[test.id];
      const w = test.pathologyWeights[pathology.id];
      if (!w || !outcome || outcome === 'untested') continue;

      if (outcome === 'positive') {
        score += w;
        positiveTestCount += 1;
        evidence.push(`Test ${test.name}: Dương tính (+)`);
        if (test.isRedFlagTest) referralAlert = true;
      } else if (outcome === 'painful') {
        score += Math.round(w * 0.55);
        evidence.push(`Test ${test.name}: Có kích đau khi thực hiện`);
      } else if (outcome === 'negative') {
        score -= Math.round(w * 0.18);
      }
    }

    // Cluster bonus when >= 2 tests confirm the same pathology
    if (positiveTestCount >= 2) {
      score += 18;
      evidence.push(`Cụm ${positiveTestCount} test lâm sàng cùng đồng thuận`);
    }

    // 3. Cyriax alignment bonus
    const cyriaxInfo = interpretCyriax(screening.cyriax);
    if (cyriaxInfo.tissueType === 'inert') {
      if (
        [
          'sh_frozen',
          'sh_ac_joint',
          'sh_slap_labrum',
          'neck_spondylosis',
          'neck_facet_arthropathy',
          'wr_thumb_cmc_oa',
          'wr_ganglion_dorsal',
          'wr_tfcc',
          'lb_spinal_stenosis',
          'lb_spondylolisthesis',
          'lb_facet_syndrome',
          'hip_fai',
          'hip_oa_early',
          'kn_oa_early',
          'kn_meniscus_screen',
          'kn_mcl_lcl',
          'an_dorsiflexion',
          'an_anterior_impingement',
          'ft_high_arch',
          'ft_hallux_valgus',
        ].includes(pathology.id)
      ) {
        score += 12;
        evidence.push('Phù hợp mẫu mô khớp / bao khớp / dây chằng (Cyriax)');
      }
    } else if (cyriaxInfo.tissueType === 'contractile') {
      if (
        [
          'sh_rotator_cuff',
          'sh_biceps_tendon',
          'sh_subacromial_bursitis',
          'el_tennis_elbow',
          'el_golfer_elbow',
          'el_biceps_triceps',
          'el_ucl_valgus',
          'wr_trigger_finger',
          'wr_de_quervain',
          'hip_gtps',
          'hip_flexor_tendon',
          'hip_adductor_strain',
          'hip_prox_hamstring',
          'kn_patellar_tendon',
          'kn_pes_anserinus',
          'kn_quad_tendon',
          'an_achilles',
          'an_peroneal_tendon',
          'an_shin_splints',
          'neck_levator_trap',
        ].includes(pathology.id)
      ) {
        score += 12;
        evidence.push('Phù hợp mẫu mô cơ / gân co rút (Cyriax)');
      }
    }

    // 4. OHSA & skeletal structure correlation
    const matchedOhsa = (pathology.linkedOhsaFlags || []).filter((f) => ohsaFlags.includes(f));
    if (matchedOhsa.length > 0) {
      score += 12;
      evidence.push('Tương quan với lệch bù trừ OHSA của học viên');
    }
    const matchedStructures = (pathology.linkedStructures || []).filter((s) =>
      profile.skeletalStructures.includes(s)
    );
    if (matchedStructures.length > 0) {
      score += 12;
      const labels = matchedStructures
        .map((id) => SKELETAL_STRUCTURE_OPTIONS.find((o) => o.id === id)?.label || id)
        .join(', ');
      evidence.push(`Cấu trúc xương liên quan: ${labels}`);
    }

    // 5. Epidemiological & lifestyle correlation (gentle weighting)
    if (
      (pathology.id === 'kn_oa_early' ||
        pathology.id === 'hip_oa_early' ||
        pathology.id === 'wr_thumb_cmc_oa') &&
      profile.age >= 45
    ) {
      score += 10;
      evidence.push(`Độ tuổi ${profile.age} tăng nguy cơ thoái hóa khớp`);
    }
    if (pathology.id === 'lb_spinal_stenosis' && profile.age >= 55) {
      score += 12;
      evidence.push(`Độ tuổi ${profile.age} phổ biến hẹp ống sống thắt lưng`);
    }
    if (pathology.id === 'sh_frozen' && profile.age >= 40 && profile.age <= 65) {
      score += 8;
    }
    if (
      (pathology.id === 'wr_de_quervain' || pathology.id === 'lb_postpartum_pelvic') &&
      profile.lifestyleHabits.includes('postpartum_care')
    ) {
      score += 14;
      evidence.push('Thói quen sau sinh / bế trẻ nhỏ');
    }
    if (pathology.id === 'hip_gtps' && profile.gender === 'female' && profile.age >= 35) {
      score += 8;
    }
    if (
      (pathology.id === 'neck_upper_crossed' ||
        pathology.id === 'neck_thoracic_kyphosis' ||
        pathology.id === 'lb_mechanical_apt') &&
      profile.lifestyleHabits.includes('desk_worker')
    ) {
      score += 8;
    }
    if (
      (pathology.id === 'an_shin_splints' ||
        pathology.id === 'kn_itb' ||
        pathology.id === 'ft_metatarsalgia') &&
      profile.lifestyleHabits.includes('running_impact')
    ) {
      score += 10;
      evidence.push('Thói quen chạy bộ / tác động lặp lại');
    }
    if (
      (pathology.id === 'el_ucl_valgus' ||
        pathology.id === 'sh_slap_labrum' ||
        pathology.id === 'el_tennis_elbow') &&
      profile.lifestyleHabits.includes('racket_overhead')
    ) {
      score += 10;
      evidence.push('Thể thao vợt / vung tay quá đầu');
    }
    if (
      (pathology.id === 'kn_hoffa_fatpad' || pathology.id === 'sh_instability') &&
      profile.skeletalStructures.includes('hypermobility')
    ) {
      score += 10;
      evidence.push('Khớp lỏng lẻo / duỗi quá mức');
    }

    const clampedScore = Math.max(0, score);
    const confidencePct = clampedScore === 0 ? 0 : Math.min(96, Math.round((clampedScore / 105) * 100));

    return {
      pathology,
      score: clampedScore,
      confidencePct,
      matchedEvidence: evidence,
      referralAlert,
    };
  });

  return rawMatches.sort((a, b) => b.score - a.score);
}

function equipmentRank(eq: EquipmentLevel): number {
  if (eq === 'none') return 0;
  if (eq === 'band_ball') return 1;
  return 2;
}

function resolveEffectiveStage(profile: PersonalizationProfile): InjuryStage {
  if (profile.vasPain >= 7) return 'acute';
  if (profile.vasPain >= 4 && profile.stage === 'chronic') return 'subacute';
  return profile.stage;
}

export function evaluateChronicModifiers(
  chronic?: ChronicVitalsGate
): ChronicModifierSummary | null {
  if (!chronic || !chronic.selectedConditionIds || chronic.selectedConditionIds.length === 0) {
    return null;
  }

  const conditions = chronic.selectedConditionIds
    .map((id) => CHRONIC_CONDITION_MAP[id])
    .filter((c): c is ChronicConditionItem => Boolean(c));

  if (conditions.length === 0) return null;

  let gateStatus: 'clear' | 'caution' | 'stop_hold' = 'clear';
  const gateAlerts: string[] = [];
  const blockedTags = new Set<string>();
  const avoidMovements = new Set<string>();
  const breathingRules = new Set<string>();
  const stopCriteria = new Set<string>();
  const lifestyleTips = new Set<string>();
  const supportExerciseIds = new Set<string>();

  let warmupMinutes = 10;
  let cooldownMinutes = 8;
  let maxTargetRpe = 7;
  let minRestSeconds = 60;

  let requiresClearanceAny = false;
  let needsInhalerCheck = false;
  let needsGlucoseCheck = false;

  for (const c of conditions) {
    if (c.requiresMedicalClearance) requiresClearanceAny = true;
    if (c.checksRequired.includes('inhaler')) needsInhalerCheck = true;
    if (c.checksRequired.includes('glucose')) needsGlucoseCheck = true;

    c.blockedTags.forEach((t) => blockedTags.add(t));
    c.avoidMovements.forEach((m) => avoidMovements.add(m));
    c.breathingAndPostureRules.forEach((r) => breathingRules.add(r));
    c.stopExerciseCriteria.forEach((s) => stopCriteria.add(s));
    c.lifestyleTips.forEach((l) => lifestyleTips.add(l));
    c.recommendedSupportExercises.forEach((id) => supportExerciseIds.add(id));

    warmupMinutes = Math.max(warmupMinutes, c.fittVp.warmupMinutes);
    cooldownMinutes = Math.max(cooldownMinutes, c.fittVp.cooldownMinutes);
    maxTargetRpe = Math.min(maxTargetRpe, c.fittVp.maxTargetRpe);
    minRestSeconds = Math.max(minRestSeconds, c.fittVp.minRestSeconds);
  }

  // 1. Medical clearance gate
  if (requiresClearanceAny && !chronic.medicalClearanceConfirmed) {
    gateStatus = 'stop_hold';
    const names = conditions
      .filter((c) => c.requiresMedicalClearance)
      .map((c) => c.name)
      .join(', ');
    gateAlerts.push(
      `CHƯA CÓ GIẤY XÁC NHẬN Y KHOA (${names}): Tạm khóa các bài tập chịu tải & cardio gắng sức cho đến khi có chỉ định cho phép vận động của Bác sĩ chuyên khoa.`
    );
  }

  // 2. Blood Pressure pre-session gate (ACSM)
  const sys = chronic.preBpSystolic;
  const dia = chronic.preBpDiastolic;
  if ((sys !== null && sys >= 180) || (dia !== null && dia >= 110)) {
    gateStatus = 'stop_hold';
    gateAlerts.push(
      `HUYẾT ÁP TRƯỚC TẬP QUÁ NGƯỠNG AN TOÀN (${sys ?? '--'}/${dia ?? '--'} mmHg ≥ 180/110): TẠM HOÃN buổi tập ngay lập tức và khuyến nghị khách nghỉ ngơi / thăm khám bác sĩ.`
    );
  } else if ((sys !== null && sys >= 160) || (dia !== null && dia >= 100)) {
    if (gateStatus === 'clear') gateStatus = 'caution';
    maxTargetRpe = Math.min(maxTargetRpe, 5);
    gateAlerts.push(
      `Huyết áp nghỉ trước tập đang ở mức cao (${sys ?? '--'}/${dia ?? '--'} mmHg): Hạ trần cường độ về RPE ≤ 5, tuyệt đối tránh gồng tĩnh/Valsalva và đo kiểm tra lại sau 5 phút nghỉ.`
    );
  } else if (sys !== null && sys < 90) {
    if (gateStatus === 'clear') gateStatus = 'caution';
    gateAlerts.push(
      `Huyết áp tâm thu trước tập thấp (${sys} mmHg): Lưu ý nguy cơ chóng mặt tư thế, đổi tư thế nằm–đứng thật chậm và uống đủ nước.`
    );
  }

  // 3. Blood Glucose pre-session gate (ADA / ACSM)
  const bg = chronic.preBloodGlucose;
  if (bg !== null) {
    if (bg < 70) {
      gateStatus = 'stop_hold';
      gateAlerts.push(
        `HẠ ĐƯỜNG HUYẾT TRƯỚC TẬP (${bg} mg/dL < 70): DỪNG TẬP NGAY, nạp 15g đường nhanh (nước đường/kẹo glucose) và đo lại sau 15 phút cho tới khi >100 mg/dL.`
      );
    } else if (bg < 100) {
      if (gateStatus === 'clear') gateStatus = 'caution';
      gateAlerts.push(
        `Đường huyết trước tập < 100 mg/dL (${bg} mg/dL): Nạp thêm 15g tinh bột hấp thu nhanh trước khi vận động nếu khách đang dùng Insulin hoặc thuốc hạ đường huyết.`
      );
    } else if (bg >= 250) {
      gateStatus = 'stop_hold';
      gateAlerts.push(
        `ĐƯỜNG HUYẾT TRƯỚC TẬP QUÁ CAO (${bg} mg/dL ≥ 250): TẠM HOÃN buổi tập để kiểm tra xeton niệu/máu và bù nước theo hướng dẫn y khoa.`
      );
    }
  } else if (needsGlucoseCheck) {
    if (gateStatus === 'clear') gateStatus = 'caution';
    gateAlerts.push(
      'Chưa nhập chỉ số đường huyết đầu buổi — khuyến nghị đo nhanh trước tập (ngưỡng an toàn 100–250 mg/dL) và chuẩn bị sẵn 15g carb nhanh.'
    );
  }

  // 4. Inhaler check for Asthma / COPD
  if (needsInhalerCheck && !chronic.hasInhalerReady) {
    if (gateStatus === 'clear') gateStatus = 'caution';
    gateAlerts.push(
      'Khách có bệnh lý Hô hấp / Hen suyễn nhưng chưa xác nhận mang sẵn ống xịt cắt cơn (Inhaler) — yêu cầu kiểm tra trước khi vào bài.'
    );
  }

  // 5. Diabetic Peripheral Neuropathy check
  if (chronic.hasDiabeticNeuropathy) {
    blockedTags.add('high_impact');
    blockedTags.add('barefoot_impact');
    avoidMovements.add(
      'Biến chứng thần kinh bàn chân tiểu đường: CẤM đi chân trần, chạy nhảy mạnh; ưu tiên bài ngồi ghế / đạp xe và kiểm tra bàn chân trước–sau tập.'
    );
    if (gateStatus === 'clear') gateStatus = 'caution';
    gateAlerts.push(
      'Đã kích hoạt chế độ bảo vệ bàn chân Tiểu đường (chặn bài nhảy/chân trần, bắt buộc mang giày êm kín mũi).'
    );
  }

  // 6. Beta-blocker intensity tracking switch
  const intensityMethod = chronic.takingBetaBlocker
    ? `RPE ≤ ${maxTargetRpe}/10 & Talk Test (Bỏ qua công thức %HRmax do khách đang dùng thuốc chẹn Beta)`
    : `RPE ≤ ${maxTargetRpe}/10 kết hợp Talk Test & Vùng nhịp tim an toàn`;

  if (chronic.takingBetaBlocker) {
    breathingRules.add(
      'Thuốc chẹn Beta làm nhịp tim tăng chậm giả tạo — KHÔNG dùng %HRmax để ép tải; luôn điều khiển bằng thang RPE & khả năng nói chuyện (Talk Test).'
    );
  }

  // Strictest representative guidance strings
  const strictestCond = [...conditions].sort(
    (a, b) => a.fittVp.maxTargetRpe - b.fittVp.maxTargetRpe
  )[0];

  const cardioTargets = Array.from(new Set(conditions.map((c) => c.fittVp.cardioWeeklyTarget)));

  return {
    conditions,
    gateStatus,
    gateAlerts,
    blockedTags: Array.from(blockedTags),
    avoidMovements: Array.from(avoidMovements),
    fittVp: {
      warmupMinutes,
      cooldownMinutes,
      maxTargetRpe,
      minRestSeconds,
      repRangeGuide: strictestCond.fittVp.repRangeGuide,
      intensityMethod,
      cardioWeeklyTarget: cardioTargets[0],
      sessionFrequency: strictestCond.fittVp.sessionFrequency,
    },
    breathingRules: Array.from(breathingRules),
    stopCriteria: Array.from(stopCriteria),
    lifestyleTips: Array.from(lifestyleTips),
    supportExerciseIds: Array.from(supportExerciseIds),
  };
}

export function generatePersonalizedProtocol(
  pathologyIds: string[],
  profile: PersonalizationProfile,
  screening?: ClinicalScreeningState,
  chronic?: ChronicVitalsGate
): GeneratedRehabProtocol {
  const pathologies = pathologyIds
    .map((id) => PATHOLOGY_MAP[id])
    .filter((p): p is PathologyItem => Boolean(p));

  const chronicSummary = evaluateChronicModifiers(chronic);
  const effectiveStage = resolveEffectiveStage(profile);
  const personalizationReasons: string[] = [];
  const excludedNotes: string[] = [];
  const safetyMessages: string[] = [];
  let safetyStatus: 'clear' | 'caution' | 'stop_refer' = 'clear';

  // Evaluate screening red flags if available
  if (screening) {
    const scSafety = evaluateScreeningSafety(screening);
    safetyStatus = scSafety.status;
    safetyMessages.push(...scSafety.messages);
  }

  for (const p of pathologies) {
    if (p.requiresMedicalClearance && p.medicalReferralNote) {
      if (!safetyMessages.includes(p.medicalReferralNote)) {
        safetyMessages.push(`${p.name}: ${p.medicalReferralNote}`);
      }
      if (safetyStatus === 'clear') safetyStatus = 'caution';
    }
  }

  // Merge chronic systemic gate into overall safety status
  if (chronicSummary) {
    for (const alert of chronicSummary.gateAlerts) {
      if (!safetyMessages.includes(alert)) safetyMessages.push(alert);
    }
    if (chronicSummary.gateStatus === 'stop_hold') {
      safetyStatus = 'stop_refer';
    } else if (chronicSummary.gateStatus === 'caution' && safetyStatus === 'clear') {
      safetyStatus = 'caution';
    }
    personalizationReasons.push(
      `Bệnh lý mạn tính toàn thân (${chronicSummary.conditions.map((c) => c.name).join(' + ')}): Tự động khóa trần RPE ≤ ${chronicSummary.fittVp.maxTargetRpe}/10, nghỉ tối thiểu ≥ ${chronicSummary.fittVp.minRestSeconds}s, khởi động ${chronicSummary.fittVp.warmupMinutes} phút & hạ nhiệt ${chronicSummary.fittVp.cooldownMinutes} phút.`
    );
  }

  // Collect all contraindication tags across ALL selected pathologies + chronic conditions + client factors
  const activeContraindications = new Set<string>();
  for (const p of pathologies) {
    p.contraindicatedTags.forEach((tag) => activeContraindications.add(tag));
  }
  if (chronicSummary) {
    chronicSummary.blockedTags.forEach((tag) => {
      activeContraindications.add(tag);
      if (tag === 'heavy_overhead') activeContraindications.add('overhead_load');
    });
  }

  // Age-based personalization
  if (profile.age >= 60) {
    activeContraindications.add('high_impact');
    activeContraindications.add('osteoporosis_flexion');
    personalizationReasons.push(
      `Độ tuổi ${profile.age}: Tự động loại bỏ bài bật nhảy/gập cột sống chịu tải cao, ưu tiên biên độ an toàn & tăng thời gian nghỉ (+15s) bảo vệ mật độ xương và khớp.`
    );
  } else if (profile.age >= 45) {
    personalizationReasons.push(
      `Độ tuổi ${profile.age}: Kiểm soát nhịp ly tâm chậm và tăng thời gian khởi động dịch khớp trước khi tải.`
    );
  } else if (profile.age <= 25) {
    personalizationReasons.push(
      `Độ tuổi ${profile.age}: Khả năng phục hồi mô nhanh — chú trọng kiểm soát kỹ thuật và ngăn tái phát khi quay lại thể thao.`
    );
  }

  // Gender & physiological considerations
  if (profile.gender === 'female') {
    if (
      pathologies.some((p) => p.regionId === 'knee' || p.regionId === 'hip') ||
      profile.skeletalStructures.includes('knee_valgus')
    ) {
      personalizationReasons.push(
        'Nữ giới (đặc điểm góc Q khớp gối rộng hơn): Tăng ưu tiên kích hoạt cơ mông nhỡ & kiểm soát trục gối thẳng mũi chân.'
      );
    }
    if (profile.lifestyleHabits.includes('postpartum_care')) {
      activeContraindications.add('lumbar_flexion');
      personalizationReasons.push(
        'Sau sinh / Chăm trẻ nhỏ: Ưu tiên ổn định thành bụng sâu (TVA/Dead Bug), sàn chậu và giảm tải cổ tay ngón cái.'
      );
    }
  }

  // Pain (VAS) & stage adjustments
  if (profile.vasPain >= 7 || effectiveStage === 'acute') {
    personalizationReasons.push(
      `Mức đau VAS ${profile.vasPain}/10 (Giai đoạn Cấp / Nhạy cảm): Hạ volume nhẹ, ưu tiên giữ tĩnh Đẳng trường (Isometric) giảm đau và biên độ êm không gây kích ứng.`
    );
  } else if (effectiveStage === 'subacute') {
    personalizationReasons.push(
      `Giai đoạn Bán cấp (VAS ${profile.vasPain}/10): Kết hợp khôi phục biên độ vận động với bài kích hoạt–ly tâm tăng tiến vừa phải.`
    );
  } else {
    personalizationReasons.push(
      `Giai đoạn Mạn tính / Tái lập chức năng (VAS ${profile.vasPain}/10): Tăng sức bền mô gân–cơ và tích hợp mẫu vận động đa khớp chống tái phát.`
    );
  }

  // Skeletal structure notes
  if (profile.skeletalStructures.includes('hypermobility')) {
    personalizationReasons.push(
      'Cấu trúc khớp dẻo quá mức (Hypermobility): Cắt giảm kéo giãn thụ động sâu, tập trung cao vào kiểm soát ổn định và đẳng trường.'
    );
  }
  if (profile.skeletalStructures.includes('flat_feet')) {
    personalizationReasons.push(
      'Cấu trúc bàn chân bẹt / sụp vòm: Tự động tích hợp bài nâng vòm Short Foot để xử lý gốc rễ dây chuyền lên cổ chân–gối–hông.'
    );
  }
  if (profile.skeletalStructures.includes('forward_head_kyphosis')) {
    personalizationReasons.push(
      'Cấu trúc cổ rùa / gù lưng trên: Ưu tiên mở duỗi cột sống ngực (Thoracic Mobility) kết hợp thu cằm kích hoạt cơ cổ sâu.'
    );
  }
  if (profile.skeletalStructures.includes('anterior_pelvic_tilt')) {
    personalizationReasons.push(
      'Cấu trúc võng thắt lưng (APT): Ưu tiên giãn cơ gập hông + kích hoạt cơ bụng sâu và mông lớn để đưa khung chậu về trung lập.'
    );
  }

  // Multi-region conflict note
  const uniqueRegions = Array.from(new Set(pathologies.map((p) => p.regionId)));
  if (uniqueRegions.length > 1) {
    personalizationReasons.push(
      `Phối hợp đa vùng (${uniqueRegions.map((r) => REGION_MAP[r]?.shortName || r).join(' + ')}): Hệ thống tự động loại trừ các bài tập gây xung đột tải giữa các vùng đang đau.`
    );
  }

  // Candidate exercise collection with source reason
  const phaseBuckets: Record<RehabPhase, ProtocolExerciseEntry[]> = {
    inhibit: [],
    lengthen: [],
    activate: [],
    integrate: [],
  };
  const addedIds = new Set<string>();

  const multiRegionBonus = uniqueRegions.length > 1 ? 1 : 0;
  const maxPerPhase: Record<RehabPhase, number> =
    safetyStatus === 'stop_refer'
      ? { inhibit: 1, lengthen: 1, activate: 2, integrate: 0 }
      : profile.skeletalStructures.includes('hypermobility')
      ? { inhibit: 2 + multiRegionBonus, lengthen: 1, activate: 4 + multiRegionBonus, integrate: 3 }
      : effectiveStage === 'acute'
      ? { inhibit: 2 + multiRegionBonus, lengthen: 2, activate: 3 + multiRegionBonus, integrate: 1 }
      : { inhibit: 2 + multiRegionBonus, lengthen: 3 + multiRegionBonus, activate: 4 + multiRegionBonus, integrate: 3 + multiRegionBonus };

  const tryAddExercise = (exId: string, sourceReason: string) => {
    if (addedIds.has(exId)) return;
    const ex = REHAB_EXERCISE_MAP[exId];
    if (!ex) return;

    // 1. Check contraindication conflicts
    const conflictTags = (ex.avoidIfTags || []).filter((t) => activeContraindications.has(t));
    if (conflictTags.length > 0) {
      excludedNotes.push(
        `Đã tự động loại "${ex.name}" vì xung đột chống chỉ định với bệnh lý/hồ sơ hiện tại (${conflictTags.join(', ')}).`
      );
      return;
    }

    // 2. If stop_refer, only allow gentle level-1 non-loading or isometric exercises
    if (safetyStatus === 'stop_refer' && (ex.level > 1 || ex.phase === 'integrate')) {
      return;
    }

    // 3. Respect phase capacity
    if (phaseBuckets[ex.phase].length >= maxPerPhase[ex.phase]) return;

    // 4. Stage dosage + client tuning
    const baseDose = ex.dosage[effectiveStage];
    let sets = baseDose.sets;
    let rest = baseDose.rest;
    let reps = baseDose.reps;
    let tempo = baseDose.tempo;
    const notes: string[] = [];

    if (profile.age >= 60) {
      rest += 15;
      if (sets >= 4) sets = 3;
      notes.push('Nghỉ thêm +15s và giữ biên độ êm (tối ưu cho tuổi 60+).');
    }
    if (chronicSummary) {
      if (
        (ex.phase === 'activate' || ex.phase === 'integrate') &&
        rest < chronicSummary.fittVp.minRestSeconds
      ) {
        rest = chronicSummary.fittVp.minRestSeconds;
      }
      if (chronicSummary.blockedTags.includes('long_isometric') && ex.isIsometric) {
        reps = '6–8s/nhịp (thở đều, KHÔNG nín thở)';
        notes.push(
          'Huyết áp / Tim mạch: Rút ngắn giữ tĩnh ≤ 8s, đếm nhịp thành tiếng để tránh Valsalva.'
        );
      }
      if (chronicSummary.blockedTags.includes('valsalva_heavy') && ex.phase === 'integrate') {
        notes.push(`Khóa trần cường độ RPE ≤ ${chronicSummary.fittVp.maxTargetRpe}/10 · thở ra khi dùng lực.`);
      }
    }
    if (profile.vasPain >= 6 && ex.level >= 2) {
      notes.push(`Đau VAS ${profile.vasPain}/10 → Áp dụng biến thể giảm độ khó: ${ex.regression}`);
    }
    if (equipmentRank(ex.equipment) > equipmentRank(profile.equipment)) {
      notes.push(`Tập không đủ dụng cụ → Dùng cách thay thế tại nhà: ${ex.regression}`);
    }
    if (profile.skeletalStructures.includes('hypermobility') && ex.phase === 'lengthen') {
      reps = '20s/bên (nhẹ, không ép quá khớp)';
      notes.push('Khớp dẻo: Chỉ giãn nhẹ cảm nhận cơ, không kéo hết tầm khớp.');
    }

    phaseBuckets[ex.phase].push({
      exercise: ex,
      phase: ex.phase,
      sets,
      reps,
      tempo,
      rest,
      personalizationNote: notes.length > 0 ? notes.join(' ') : undefined,
      sourceReason,
    });
    addedIds.add(exId);
  };

  // Inject chronic cardiopulmonary warm-up / breathing support exercises first when chronic conditions are active
  if (chronicSummary) {
    const chrNames = chronicSummary.conditions.map((c) => c.name).slice(0, 2).join(' + ');
    for (const supId of chronicSummary.supportExerciseIds) {
      tryAddExercise(supId, `Hỗ trợ bệnh lý mạn tính (${chrNames})`);
    }
  }

  // Prioritize isometric exercises first in acute pain (unless long_isometric is restricted by cardiovascular conditions)
  const phasesOrder: RehabPhase[] = ['inhibit', 'lengthen', 'activate', 'integrate'];
  const restrictLongIso = Boolean(chronicSummary?.blockedTags.includes('long_isometric'));
  for (const p of pathologies) {
    for (const phase of phasesOrder) {
      const ids = [...p.recommendedExercises[phase]];
      if (effectiveStage === 'acute' && !restrictLongIso) {
        ids.sort((a, b) => {
          const isoA = REHAB_EXERCISE_MAP[a]?.isIsometric ? 1 : 0;
          const isoB = REHAB_EXERCISE_MAP[b]?.isIsometric ? 1 : 0;
          return isoB - isoA;
        });
      }
      for (const exId of ids) {
        tryAddExercise(exId, `Phác đồ cho ${p.name}`);
      }
    }
  }

  // Add targeted structural / lifestyle bonus exercises if slots remain
  const structuralBonusRules: Array<{
    structureId?: string;
    lifestyleId?: string;
    exId: string;
    reason: string;
  }> = [
    {
      structureId: 'flat_feet',
      exId: 'rx_act_short_foot',
      reason: 'Bổ sung theo cấu trúc: Bàn chân bẹt / Sụp vòm',
    },
    {
      structureId: 'forward_head_kyphosis',
      exId: 'rx_str_thoracic_open_book',
      reason: 'Bổ sung theo cấu trúc: Cổ rùa / Gù lưng trên',
    },
    {
      structureId: 'knee_valgus',
      exId: 'rx_act_clamshell',
      reason: 'Bổ sung theo cấu trúc: Chân chữ X / Đổ gối trong',
    },
    {
      structureId: 'anterior_pelvic_tilt',
      exId: 'rx_act_dead_bug',
      reason: 'Bổ sung theo cấu trúc: Võng thắt lưng (APT)',
    },
    {
      lifestyleId: 'desk_worker',
      exId: 'rx_act_chin_tuck',
      reason: 'Bổ sung theo thói quen: Ngồi máy tính > 8h/ngày',
    },
    {
      lifestyleId: 'standing_heels',
      exId: 'rx_str_calf_wall',
      reason: 'Bổ sung theo thói quen: Đứng lâu / Giày cao gót',
    },
  ];

  for (const rule of structuralBonusRules) {
    const matchStructure =
      rule.structureId && profile.skeletalStructures.includes(rule.structureId);
    const matchLifestyle =
      rule.lifestyleId && profile.lifestyleHabits.includes(rule.lifestyleId);
    if (matchStructure || matchLifestyle) {
      tryAddExercise(rule.exId, rule.reason);
    }
  }

  // If wrist_load removed bird-dog/cat-camel and activate bucket is empty for low_back, ensure supine safe fallback
  if (phaseBuckets.activate.length === 0 && pathologies.some((p) => p.regionId === 'low_back')) {
    tryAddExercise('rx_act_mcgill_curlup', 'Thay thế an toàn không tải cổ tay');
    tryAddExercise('rx_act_dead_bug', 'Thay thế an toàn không tải cổ tay');
  }

  // Consolidate Avoid Movements & Lifestyle Checklist (musculoskeletal + chronic systemic)
  const avoidSet = new Set<string>();
  const lifestyleSet = new Set<string>();

  if (chronicSummary) {
    chronicSummary.avoidMovements.forEach((m) => avoidSet.add(m));
    chronicSummary.lifestyleTips.forEach((t) => lifestyleSet.add(t));
  }

  for (const p of pathologies) {
    p.avoidMovements.forEach((m) => avoidSet.add(m));
    p.lifestyleTips.forEach((t) => lifestyleSet.add(t));
  }

  // Add lifestyle-specific ergonomic habits
  for (const habitId of profile.lifestyleHabits) {
    const opt = LIFESTYLE_HABIT_OPTIONS.find((o) => o.id === habitId);
    if (!opt) continue;
    if (habitId === 'desk_worker') {
      lifestyleSet.add('Công thái học văn phòng: Chỉnh màn hình ngang tầm mắt, ghế có tựa thắt lưng và đứng dậy vận động nhẹ 2 phút mỗi 45–60 phút.');
    } else if (habitId === 'smartphone_neck') {
      lifestyleSet.add('Giảm Tech Neck: Nâng điện thoại lên gần ngang tầm mắt khi đọc tin nhắn, tránh cúi cổ góc 45°–60° kéo dài.');
    } else if (habitId === 'standing_heels') {
      lifestyleSet.add('Giảm tải chân–lưng: Đan xen giày đế thấp nâng vòm trong tuần; đặt 1 chân lên bậc thấp 10cm luân phiên khi phải đứng lâu.');
    } else if (habitId === 'heavy_lifting') {
      lifestyleSet.add('Kỹ thuật bưng bê an toàn: Luôn áp dụng gập hông (Hip Hinge), giữ vật sát trọng tâm thân người và tránh vừa cúi vừa xoay vặn lưng.');
    } else if (habitId === 'running_impact') {
      lifestyleSet.add('Quản lý tải chạy bộ: Không tăng tổng km quá 10%/tuần, tăng tần suất bước (Cadence +5%) và khởi động kích hoạt mông–cổ chân trước khi chạy.');
    } else if (habitId === 'racket_overhead') {
      lifestyleSet.add('Thể thao vợt/vung tay: Khởi động xoay ngoài vai và cổ tay 5 phút trước trận; kiểm tra kích thước cán vợt và độ căng cước phù hợp.');
    } else if (habitId === 'driving_long') {
      lifestyleSet.add('Lái xe đường dài: Kê đệm tựa hõm thắt lưng, lấy ví khỏi túi quần sau và dừng nghỉ vươn người mỗi 90 phút.');
    } else if (habitId === 'postpartum_care') {
      lifestyleSet.add('Chăm sóc sau sinh: Đỡ em bé bằng toàn bộ cẳng tay thay vì xòe ngón cái gánh lực; thở kết hợp nâng sàn chậu khi bế bé đứng dậy.');
    }
  }

  const totalExercises =
    phaseBuckets.inhibit.length +
    phaseBuckets.lengthen.length +
    phaseBuckets.activate.length +
    phaseBuckets.integrate.length;

  const baseMinutes = Math.max(10, Math.round(totalExercises * 2.6));
  const estimatedMinutes = chronicSummary
    ? Math.max(
        baseMinutes,
        chronicSummary.fittVp.warmupMinutes + chronicSummary.fittVp.cooldownMinutes + Math.round(totalExercises * 2)
      )
    : baseMinutes;

  return {
    createdAt: new Date().toISOString().slice(0, 10),
    pathologies,
    chronicSummary,
    profile: { ...profile },
    safetyStatus,
    safetyMessages,
    personalizationReasons,
    phases: phaseBuckets,
    excludedNotes,
    avoidMovements: Array.from(avoidSet),
    lifestyleChecklist: Array.from(lifestyleSet),
    estimatedMinutes,
    totalExercises,
  };
}

export function getAllChronicConditionsCount(): number {
  return CHRONIC_CONDITIONS_CATALOG.length;
}

export function getRegionStats(): Array<{
  regionId: string;
  regionName: string;
  pathologyCount: number;
  testCount: number;
}> {
  return ANATOMICAL_REGIONS.map((r) => ({
    regionId: r.id,
    regionName: r.name,
    pathologyCount: PATHOLOGY_CATALOG.filter((p) => p.regionId === r.id).length,
    testCount: CLINICAL_SPECIAL_TESTS.filter((t) => t.regionId === r.id).length,
  }));
}

export function getAllExercisesCount(): number {
  return REHAB_EXERCISES.length;
}
