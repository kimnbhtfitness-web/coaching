import { SEASON_PHASE_META, SPORT_PROFILE_MAP } from '../conditioning/dataSportsAndDrills';
import { CHRONIC_CONDITION_MAP } from '../rehab/dataChronicConditions';
import { PATHOLOGY_MAP } from '../rehab/dataPathologies';
import type { KNHostClient } from '../rehab/rehabView';
import {
  CHRONIC_RED_FLAGS,
  DIETARY_PREF_META,
  LAB_SUGGESTION_CATALOG,
  MICRONUTRIENT_MAP,
  SPORT_NUTRITION_RULES,
  SWEAT_RATE_META,
  TRAINING_DAY_META,
} from './dataNutritionCatalog';
import type {
  AdjustedMacroPlan,
  ClientNutritionPersonalizationState,
  FoodRedFlag,
  LabCheckSuggestion,
  MicronutrientRecommendation,
  PeriWorkoutWindow,
  PersonalizedNutritionPlan,
} from './types';

export function createDefaultNutritionPersonalizationState(): ClientNutritionPersonalizationState {
  return {
    dayType: 'moderate_training',
    sweatRate: 'moderate',
    dietaryPref: 'vietnamese_home',
    takingMetformin: false,
    hasKidneyRestriction: false,
    includeSportSync: true,
    includeRehabSync: true,
    customNotes: '',
    checkedMicroIds: [],
  };
}

export function ensureClientNutritionPersonalization(
  client: KNHostClient
): ClientNutritionPersonalizationState {
  if (!client.nutritionPersonalization) {
    client.nutritionPersonalization = createDefaultNutritionPersonalizationState();
  }
  if (!Array.isArray(client.nutritionPersonalization.checkedMicroIds)) {
    client.nutritionPersonalization.checkedMicroIds = [];
  }
  return client.nutritionPersonalization;
}

function estimateBaseCalories(client: KNHostClient): number {
  const w = Number(client.weight) || 65;
  const h = Number(client.height) || 170;
  const age = Number(client.age) || 30;
  const bf =
    client.bodyFat !== '' && client.bodyFat !== null && client.bodyFat !== undefined && !Number.isNaN(Number(client.bodyFat))
      ? Number(client.bodyFat)
      : null;
  const activity = Number(client.activity) || 1.55;

  const bmrMifflin =
    client.gender === 'female'
      ? 10 * w + 6.25 * h - 5 * age - 161
      : 10 * w + 6.25 * h - 5 * age + 5;
  const bmrKatch = bf !== null && bf > 3 && bf < 60 ? 370 + 21.6 * (w * (1 - bf / 100)) : null;
  const baseBmr = bmrKatch !== null ? bmrKatch : bmrMifflin;
  const tdee = Math.round(baseBmr * activity);

  const goalDeltaMap: Record<string, number> = {
    cut: -0.15,
    fat_loss: -0.15,
    recomp: -0.05,
    maintain: 0,
    bulk: 0.1,
    hypertrophy: 0.1,
  };
  const delta = goalDeltaMap[client.goal || 'maintain'] ?? 0;
  return Math.max(1250, Math.round(tdee * (1 + delta)));
}

function classifyPathologies(pathologyIds: string[]): {
  hasTendonLigament: boolean;
  hasJointBoneSpine: boolean;
  hasNerveEntrapment: boolean;
} {
  let hasTendonLigament = false;
  let hasJointBoneSpine = false;
  let hasNerveEntrapment = false;

  const tendonKeywords = [
    'tendon',
    'achilles',
    'patellar',
    'elbow',
    'rotator',
    'plantar',
    'acl',
    'sprain',
    'bursitis',
    'de_quervain',
    'trigger',
    'hamstring',
    'groin',
    'itb',
    'peroneal',
    'biceps',
    'tfcc',
  ];
  const jointKeywords = [
    'oa',
    'disc',
    'facet',
    'spondylo',
    'shin',
    'pfps',
    'meniscus',
    'labrum',
    'impingement',
    'frozen',
    'instab',
    'fai',
    'flat_foot',
    'hallux',
  ];
  const nerveKeywords = [
    'carpal',
    'cubital',
    'sciatica',
    'radiculo',
    'tarsal',
    'thoracic_outlet',
    'nerve',
    'piriformis',
    'tos',
  ];

  for (const id of pathologyIds) {
    const low = id.toLowerCase();
    if (tendonKeywords.some((k) => low.includes(k))) hasTendonLigament = true;
    if (jointKeywords.some((k) => low.includes(k))) hasJointBoneSpine = true;
    if (nerveKeywords.some((k) => low.includes(k))) hasNerveEntrapment = true;
  }

  return { hasTendonLigament, hasJointBoneSpine, hasNerveEntrapment };
}

export function generatePersonalizedNutritionPlan(
  client: KNHostClient,
  overrideBaseCalories?: number
): PersonalizedNutritionPlan {
  const state = ensureClientNutritionPersonalization(client);
  const weight = Math.max(35, Number(client.weight) || 65);
  const age = Number(client.age) || 30;
  const isFemale = client.gender === 'female';

  // Read synced profiles
  const sport =
    state.includeSportSync && client.conditioning?.sportId
      ? SPORT_PROFILE_MAP[client.conditioning.sportId] || null
      : null;
  const sportRule = sport ? SPORT_NUTRITION_RULES[sport.id] || null : null;
  const seasonPhase = sport && client.conditioning ? client.conditioning.seasonPhase : null;

  const activePathologies =
    state.includeRehabSync && client.rehab?.selectedPathologyIds
      ? client.rehab.selectedPathologyIds
          .map((id) => PATHOLOGY_MAP[id])
          .filter((p): p is NonNullable<typeof p> => Boolean(p))
      : [];

  const activeChronics =
    state.includeRehabSync && client.rehab?.chronic?.selectedConditionIds
      ? client.rehab.chronic.selectedConditionIds
          .map((id) => CHRONIC_CONDITION_MAP[id])
          .filter((c): c is NonNullable<typeof c> => Boolean(c))
      : [];

  const chronicIds = new Set(activeChronics.map((c) => c.id));
  const hasCardio =
    chronicIds.has('chr_hypertension') ||
    chronicIds.has('chr_ischemic_cad') ||
    chronicIds.has('chr_post_mi') ||
    chronicIds.has('chr_heart_failure_arrhythmia');
  const hasDiabetes =
    chronicIds.has('chr_diabetes_t2') || chronicIds.has('chr_metabolic_syndrome');
  const hasObesity = chronicIds.has('chr_obesity');
  const hasRespiratory =
    chronicIds.has('chr_asthma') ||
    chronicIds.has('chr_copd') ||
    chronicIds.has('chr_post_pneumonia');

  const pathClusters = classifyPathologies(activePathologies.map((p) => p.id));

  // ==================== LAYER 1: DYNAMIC MACROS & HAND PORTIONS ====================
  const baseCalories =
    typeof overrideBaseCalories === 'number' && overrideBaseCalories > 900
      ? Math.round(overrideBaseCalories)
      : estimateBaseCalories(client);

  const dayMeta = TRAINING_DAY_META[state.dayType];
  const sweatMeta = SWEAT_RATE_META[state.sweatRate];
  const adjustmentReasons: string[] = [];

  // Calculate target calories adjusted by training day (capped safely if obesity/diabetes active)
  let calDeltaPct = dayMeta.calDeltaPct;
  if (hasObesity && calDeltaPct > 0.05) {
    calDeltaPct = 0.04;
    adjustmentReasons.push(
      'Kiểm soát năng lượng nhóm Béo phì: giữ mức tăng calo ngày tập nặng rất gọn (+4%) để không phá vỡ mục tiêu giảm mỡ.'
    );
  }
  const targetCalories = Math.max(1250, Math.round(baseCalories * (1 + calDeltaPct)));
  const calorieDelta = targetCalories - baseCalories;

  // Protein g/kg
  let proteinPerKg = sportRule ? sportRule.proteinPerKg : 1.6;
  if (activePathologies.length > 0) {
    proteinPerKg = Math.max(proteinPerKg, 1.9);
    adjustmentReasons.push(
      `Hồ sơ Xương khớp (${activePathologies.length} bệnh lý): nâng Đạm lên ~${proteinPerKg.toFixed(
        1
      )} g/kg để chống teo cơ bảo vệ khớp và cung cấp nguyên liệu sửa chữa gân–mô.`
    );
  }
  if (hasObesity) {
    proteinPerKg = Math.max(proteinPerKg, 1.7);
  }
  if (age >= 55) {
    proteinPerKg = Math.max(proteinPerKg, 1.7);
    adjustmentReasons.push(
      `Độ tuổi ${age} (≥ 55): duy trì đạm tối thiểu 1.7 g/kg chia đều các bữa để khắc phục kháng đồng hóa cơ theo tuổi.`
    );
  }
  if (state.hasKidneyRestriction) {
    proteinPerKg = Math.min(proteinPerKg, 1.1);
    adjustmentReasons.push(
      'Đang bật cờ Hạn chế Chức năng Thận: tự động khóa trần Đạm ≤ 1.1 g/kg và khuyến nghị xác nhận mức đạm trực tiếp với bác sĩ chuyên khoa thận.'
    );
  }

  let proteinG = Math.round(weight * proteinPerKg);
  // Prevent protein from exceeding 38% of total kcal
  proteinG = Math.min(proteinG, Math.round((targetCalories * 0.38) / 4));
  const actualProteinPerKg = Number((proteinG / weight).toFixed(2));

  // Fat g/kg
  let fatPerKg = sportRule ? sportRule.fatPerKg : 0.9;
  if (state.dayType === 'carb_load_taper') {
    fatPerKg = 0.7;
    adjustmentReasons.push(
      'Ngày Nạp Glycogen trước giải (Carb-Load): hạ chất béo xuống ~0.7 g/kg để nhường năng lượng cho tinh bột dễ tiêu.'
    );
  } else if (hasCardio) {
    fatPerKg = Math.min(fatPerKg, 0.85);
    adjustmentReasons.push(
      'Chuẩn Tim mạch / DASH: kiểm soát chất béo tổng hợp lý, chất béo bão hòa < 7–10% tổng calo và ưu tiên Omega-3 từ cá béo.'
    );
  }
  let fatG = Math.max(38, Math.round(weight * fatPerKg));
  const maxFatG = Math.round((targetCalories * 0.34) / 9);
  fatG = Math.min(fatG, maxFatG);
  const actualFatPerKg = Number((fatG / weight).toFixed(2));

  // Remaining calories go to Carbs, with clinical & sport adjustments
  const remainingKcalForCarb = Math.max(320, targetCalories - proteinG * 4 - fatG * 9);
  let carbG = Math.round(remainingKcalForCarb / 4);
  if (hasDiabetes) {
    const maxDiabetesCarbG = Math.round((targetCalories * 0.42) / 4);
    if (carbG > maxDiabetesCarbG) {
      const diffG = carbG - maxDiabetesCarbG;
      carbG = maxDiabetesCarbG;
      fatG += Math.round((diffG * 4) / 9);
    }
    adjustmentReasons.push(
      'Chuẩn Tiểu đường Type 2 / Kháng Insulin: kiểm soát Carb ≤ 42% tổng năng lượng, ưu tiên hoàn toàn tinh bột Low-GI và chia đều qua các bữa.'
    );
  } else if (sport && sportRule) {
    adjustmentReasons.push(
      `Đồng bộ môn ${sport.name}${
        seasonPhase ? ` (${SEASON_PHASE_META[seasonPhase].short})` : ''
      } · ${dayMeta.label}: tinh chỉnh tỷ lệ Carb/Đạm tương ứng hệ năng lượng (${sport.energySystems.atpPcPct}% ATP-PC / ${sport.energySystems.glycolyticPct}% Gly / ${sport.energySystems.aerobicPct}% Aer).`
    );
  }

  const actualCarbPerKg = Number((carbG / weight).toFixed(2));

  // Fiber, Sodium, Potassium, Daily Water
  let fiberG = hasDiabetes || hasObesity || hasCardio ? 34 : 28;
  if (state.dayType === 'carb_load_taper') {
    fiberG = 20;
    adjustmentReasons.push(
      'Trước ngày thi đấu (Carb-Load): giảm tạm chất xơ thô xuống ~20g/ngày để bụng nhẹ, tránh đầy hơi khi xuất phát.'
    );
  }

  let sodiumMaxMg = hasCardio ? 1500 : 2300;
  if (!hasCardio && state.sweatRate === 'heavy_hot' && (state.dayType === 'heavy_or_match' || sport)) {
    sodiumMaxMg = 3000;
    adjustmentReasons.push(
      'Tập/thi đấu trời nóng mồ hôi nhiều (không có bệnh tim mạch/huyết áp): mở rộng hạn mức Natri điện giải lên ~3.000 mg/ngày để bù lượng muối mất qua mồ hôi.'
    );
  } else if (hasCardio) {
    adjustmentReasons.push(
      'Hàng rào DASH Tim mạch & Tăng huyết áp: giới hạn Natri chặt ≤ 1.500 mg/ngày (ưu tiên gia vị tự nhiên, hạn chế nước chấm mặn).'
    );
  }

  const potassiumTargetMg = state.hasKidneyRestriction
    ? 2000
    : hasCardio
    ? 4200
    : 3500;

  const baseWaterMl = Math.round(weight * 35);
  const dayWaterBonus =
    state.dayType === 'heavy_or_match'
      ? sweatMeta.extraWaterMl + 400
      : state.dayType === 'rest_recovery'
      ? Math.round(sweatMeta.extraWaterMl * 0.35)
      : sweatMeta.extraWaterMl;
  const dailyWaterMl = Math.min(4800, Math.max(1800, Math.round((baseWaterMl + dayWaterBonus) / 100) * 100));

  const carbStrategyLabel = hasDiabetes
    ? 'Low-GI Chia đều các bữa (Tránh vọt đường huyết)'
    : state.dayType === 'carb_load_taper'
    ? 'Carb-Loading Dễ tiêu (Tích đầy Glycogen cơ)'
    : state.dayType === 'heavy_or_match'
    ? 'Carb Cycling Cao (Tập trung quanh giờ thi đấu)'
    : state.dayType === 'rest_recovery'
    ? 'Carb Cycling Nhẹ (Ưu tiên rau củ & chất béo tốt)'
    : 'Cân bằng theo hiệu suất tập luyện';

  const handPortions = {
    proteinPalms: Math.max(3, Math.round((proteinG / 27) * 2) / 2),
    veggieFists: state.dayType === 'carb_load_taper' ? 4 : hasDiabetes || hasObesity ? 7 : 6,
    carbCups: Math.max(2, Math.round((carbG / 28) * 2) / 2),
    fatThumbs: Math.max(3, Math.round((fatG / 11) * 2) / 2),
  };

  const macroPlan: AdjustedMacroPlan = {
    targetCalories,
    baseCalories,
    calorieDelta,
    proteinG,
    proteinPerKg: actualProteinPerKg,
    carbG,
    carbPerKg: actualCarbPerKg,
    fatG,
    fatPerKg: actualFatPerKg,
    fiberG,
    sodiumMaxMg,
    potassiumTargetMg,
    dailyWaterMl,
    handPortions,
    carbStrategyLabel,
    adjustmentReasons,
  };

  // ==================== LAYER 2: TARGETED MICRONUTRIENT MATRIX ====================
  const microAccumulator = new Map<
    string,
    { priorityRank: number; reasons: Set<string> }
  >();

  const addMicro = (id: string, priorityRank: 1 | 2 | 3, reason: string) => {
    if (!MICRONUTRIENT_MAP[id]) return;
    // Safety gate: never recommend Creatine if kidney restriction is active
    if (id === 'micro_creatine' && state.hasKidneyRestriction) return;
    // Safety gate: avoid aggressive DASH potassium boost if kidney restriction is active
    if (id === 'micro_potassium_dash' && state.hasKidneyRestriction) return;

    const existing = microAccumulator.get(id);
    if (!existing) {
      microAccumulator.set(id, { priorityRank, reasons: new Set([reason]) });
    } else {
      existing.priorityRank = Math.min(existing.priorityRank, priorityRank);
      existing.reasons.add(reason);
    }
  };

  // Sport triggers
  if (sport && sportRule) {
    sportRule.microIds.forEach((id, idx) => {
      addMicro(id, idx < 2 ? 1 : 2, `Thể thao Đặc thù: ${sport.name}`);
    });
    if (sport.category === 'endurance_cyclic' && isFemale) {
      addMicro('micro_iron_ferritin', 1, 'Nữ VĐV Sức bền (nguy cơ thiếu Ferritin cao)');
      addMicro('micro_vit_d3_k2', 1, 'Nữ VĐV Sức bền (bảo vệ mật độ xương)');
    }
  }

  // Musculoskeletal pathology triggers
  if (pathClusters.hasTendonLigament) {
    addMicro('micro_collagen_vitc', 1, 'Bệnh lý Gân / Dây chằng (Giao thức Collagen + Vit C trước Prehab)');
    addMicro('micro_omega3', 1, 'Kiểm soát viêm gân–mô mềm');
    addMicro('micro_zinc_leucine', 2, 'Tăng tốc độ sửa chữa mô liên kết');
  }
  if (pathClusters.hasJointBoneSpine) {
    addMicro('micro_vit_d3_k2', 1, 'Bảo vệ cấu trúc Khớp / Cột sống / Mật độ xương');
    addMicro('micro_omega3', 1, 'Giảm phản ứng viêm sụn khớp');
    addMicro('micro_collagen_vitc', 2, 'Hỗ trợ sụn khớp & mô liên kết');
  }
  if (pathClusters.hasNerveEntrapment) {
    addMicro('micro_vit_b_complex', 1, 'Hỗ trợ dẫn truyền & phục hồi chèn ép dây thần kinh');
    addMicro('micro_vit_b12', 1, 'Bảo vệ bao Myelin dây thần kinh ngoại biên');
    addMicro('micro_magnesium', 2, 'Thư giãn co thắt cơ chèn ép rễ thần kinh');
  }

  // Chronic ACSM triggers
  if (hasCardio) {
    addMicro('micro_potassium_dash', 1, 'Chuẩn DASH kiểm soát Huyết áp & Tim mạch');
    addMicro('micro_omega3', 1, 'Bảo vệ nội mạc mạch máu & giảm Triglyceride');
    addMicro('micro_magnesium', 1, 'Hỗ trợ giãn mạch & ổn định nhịp tim');
    addMicro('micro_soluble_fiber', 2, 'Giảm Cholesterol LDL');
    addMicro('micro_nitrate', 2, 'Hỗ trợ giãn mạch Nitric Oxide tự nhiên');
  }
  if (hasDiabetes) {
    addMicro('micro_soluble_fiber', 1, 'Hạ đỉnh đường huyết sau ăn (Tiểu đường Type 2)');
    addMicro('micro_magnesium', 1, 'Cải thiện độ nhạy Insulin');
    addMicro('micro_vit_b12', state.takingMetformin ? 1 : 2, state.takingMetformin ? 'Đang dùng Metformin (rất dễ thiếu B12)' : 'Bảo vệ thần kinh ngoại biên ở người tiểu đường');
  }
  if (hasObesity) {
    addMicro('micro_soluble_fiber', 1, 'Tăng độ no tự nhiên khi thâm hụt calo');
    addMicro('micro_vit_d3_k2', 2, 'Tỷ lệ thiếu hụt Vitamin D cao ở nhóm thừa cân/béo phì');
    addMicro('micro_zinc_leucine', 2, 'Bảo toàn khối cơ nạc trong quá trình giảm mỡ');
  }
  if (hasRespiratory) {
    addMicro('micro_vit_d3_k2', 1, 'Giảm tần suất cơn kích phát đường thở (Hen suyễn / COPD)');
    addMicro('micro_omega3', 1, 'Giảm viêm niêm mạc phế quản');
    addMicro('micro_antioxidants', 2, 'Bảo vệ phổi trước stress oxy hóa');
  }

  // General dietary / demographic fallbacks so the panel is always richly actionable
  if (state.dietaryPref === 'plant_forward') {
    addMicro('micro_vit_b12', 1, 'Chế độ ăn thiên thực vật');
    addMicro('micro_iron_ferritin', 2, 'Sắt Non-heme thực vật hấp thu thấp hơn (cần kèm Vitamin C)');
    addMicro('micro_zinc_leucine', 2, 'Đảm bảo đủ axit amin thiết yếu Leucine & Kẽm');
  }
  if (state.takingMetformin) {
    addMicro('micro_vit_b12', 1, 'Đang sử dụng Metformin lâu dài');
  }
  if (microAccumulator.size < 4) {
    addMicro('micro_omega3', 2, 'Nền tảng kháng viêm & tim mạch cho người tập luyện');
    addMicro('micro_magnesium', 2, 'Phục hồi thần kinh–cơ & giấc ngủ sâu (HRV)');
    addMicro('micro_vit_d3_k2', 3, 'Nền tảng xương khớp & miễn dịch');
    addMicro('micro_electrolytes', 3, 'Bù khoáng chất sau mồ hôi vận động');
  }

  const priorityMap: Record<number, 'critical' | 'high' | 'support'> = {
    1: 'critical',
    2: 'high',
    3: 'support',
  };

  const micronutrients: MicronutrientRecommendation[] = Array.from(microAccumulator.entries())
    .sort((a, b) => a[1].priorityRank - b[1].priorityRank || b[1].reasons.size - a[1].reasons.size)
    .map(([id, info]) => {
      const base = MICRONUTRIENT_MAP[id];
      return {
        ...base,
        priority: priorityMap[info.priorityRank] || 'support',
        triggerReasons: Array.from(info.reasons),
      };
    });

  // ==================== LAYER 3: PERI-WORKOUT & HYDRATION ====================
  const sodiumPerLiter = hasCardio
    ? Math.min(250, sweatMeta.sodiumPerLiterMg)
    : sweatMeta.sodiumPerLiterMg;

  const preExamples: string[] = [];
  if (sportRule) preExamples.push(sportRule.preExample);
  if (hasDiabetes || state.dietaryPref === 'low_gi_clinical') {
    preExamples.push('1 củ khoai lang vừa + 1 quả trứng luộc hoặc 1 hộp sữa chua Hy Lạp không đường (Carb chậm kèm đạm)');
  } else if (state.dietaryPref === 'plant_forward') {
    preExamples.push('Yến mạch nấu sữa đậu nành không đường + 1 quả chuối + 1 thìa bơ đậu phộng mỏng');
  } else {
    preExamples.push('1–2 lát bánh mì nguyên cám + 1 quả chuối chín hoặc 1 bát cháo thịt bằm nhẹ (ít dầu mỡ)');
  }
  if (pathClusters.hasTendonLigament) {
    preExamples.push('Mẹo gân khớp (trước 45–60p): 10–15g Collagen Peptides pha nước cam/ổi nhạt (50mg Vit C)');
  }

  const intraExamples: string[] = [];
  if (hasDiabetes) {
    intraExamples.push('Nước lọc hoặc điện giải KHÔNG ĐƯỜNG trong lúc tập nhẹ–vừa');
    intraExamples.push('Dự phòng bắt buộc: 15g Carb nhanh (3–4 viên kẹo glucose hoặc 120ml nước cam) nếu đường huyết < 70 mg/dL');
  } else if (hasCardio) {
    intraExamples.push('Nước lọc mát hoặc nước dừa tươi pha loãng (hạn chế muối Natri cao theo chuẩn DASH)');
  } else {
    intraExamples.push(
      sportRule
        ? sportRule.intraCarbsPerHour
        : 'Nếu tập >60p: 500–750ml nước có điện giải (~500mg Natri) + 1 quả chuối hoặc gói gel năng lượng'
    );
    intraExamples.push('Pha tại nhà: 500ml nước dừa tươi + 300ml nước lọc + 1/4 thìa cà phê muối biển + lát chanh');
  }

  const postExamples: string[] = [];
  if (sportRule) postExamples.push(sportRule.postExample);
  if (state.dietaryPref === 'plant_forward') {
    postExamples.push('Cơm gạo lứt + 200g đậu phụ áp chảo/tempeh + đậu lăng + rau cải bó xôi + trái cây tươi');
  } else if (state.dietaryPref === 'pescatarian') {
    postExamples.push('Cơm + 150g cá hồi/cá thu nướng (giàu Omega-3) + bông cải xanh hấp + khoai lang');
  } else {
    postExamples.push('1–1.5 lòng bàn tay ức gà/cá/thịt bò nạc + 1–2 vốc tay cơm/khoai + 2 nắm đấm rau lá xanh đậm');
  }

  const periWorkout: PeriWorkoutWindow[] = [
    {
      phase: 'pre',
      label: 'Trước tập / Trước trận (Pre-Workout)',
      timing: hasRespiratory ? '90–120 phút trước tập (tránh ép cơ hoành)' : '60–90 phút trước tập',
      macroTarget: hasDiabetes
        ? '25–35g Carb Low-GI + 15–20g Đạm (hạn chế vọt đường huyết)'
        : state.dayType === 'heavy_or_match'
        ? `${Math.round(weight * 0.8)}–${Math.round(weight * 1.0)}g Carb dễ tiêu + 15–20g Đạm · Ít béo/xơ`
        : '30–50g Carb dễ tiêu + 15–20g Đạm',
      hydrationTarget: '400–500 ml nước chia nhỏ uống từ từ (nước tiểu màu vàng rơm nhạt)',
      vietnameseExamples: preExamples,
      specialNote: hasDiabetes
        ? 'Kiểm tra đường huyết trước tập (vùng an toàn 100–250 mg/dL). Nếu < 100 mg/dL, ăn thêm 15g Carb trước khi bắt đầu.'
        : undefined,
    },
    {
      phase: 'intra',
      label: 'Trong buổi tập / Giữa hiệp (Intra-Workout)',
      timing: 'Mỗi 15–20 phút nhấp từng ngụm (đặc biệt khi > 60 phút hoặc trời nóng)',
      macroTarget:
        state.dayType === 'heavy_or_match' && !hasDiabetes
          ? '30–60g Carb nhanh/giờ thi đấu'
          : 'Tập ≤ 60p chỉ cần nước + điện giải (không cần nạp thêm đường)',
      hydrationTarget: `${
        state.sweatRate === 'heavy_hot' ? '700–900' : state.sweatRate === 'moderate' ? '500–700' : '350–500'
      } ml/giờ · ~${sodiumPerLiter} mg Natri/lít nước`,
      vietnameseExamples: intraExamples,
      specialNote: hasCardio
        ? 'Tránh dùng Pre-workout chứa Caffeine liều cao hoặc thức uống điện giải quá mặn.'
        : undefined,
    },
    {
      phase: 'post',
      label: 'Phục hồi sau tập (Post-Workout)',
      timing: 'Trong vòng 30–60 phút sau khi kết thúc buổi tập',
      macroTarget: `${Math.min(40, Math.max(25, Math.round(weight * 0.4)))}g Đạm hoàn chỉnh (≥2.5g Leucine) + ${
        hasDiabetes
          ? '30–40g Carb chậm + nhiều rau xanh'
          : state.dayType === 'heavy_or_match'
          ? `${Math.round(weight * 1.0)}g Carb tái nạp Glycogen`
          : `${Math.round(weight * 0.6)}g Carb cân bằng`
      }`,
      hydrationTarget: 'Bù 125–150% lượng cân nặng giảm sau buổi tập (VD: sụt 0.5 kg → uống ~650–750 ml trong 2 giờ sau)',
      vietnameseExamples: postExamples,
    },
  ];

  // ==================== LAYER 4: RED FLAGS, LAB CHECKS & SCOPE ====================
  const redFlags: FoodRedFlag[] = [];
  if (hasCardio) redFlags.push(CHRONIC_RED_FLAGS.hypertension_cardio);
  if (hasDiabetes) redFlags.push(CHRONIC_RED_FLAGS.diabetes_metabolic);
  if (hasObesity) redFlags.push(CHRONIC_RED_FLAGS.obesity_weight);
  if (hasRespiratory) redFlags.push(CHRONIC_RED_FLAGS.respiratory_asthma);
  if (activePathologies.length > 0) redFlags.push(CHRONIC_RED_FLAGS.musculoskeletal_inflam);

  if (redFlags.length === 0) {
    redFlags.push({
      id: 'rf_general_sport',
      title: 'Tránh yếu tố làm suy giảm hiệu suất & phục hồi thể thao',
      sourceLabel: `Dinh dưỡng Thể thao (${DIETARY_PREF_META[state.dietaryPref].label})`,
      avoidList: [
        'Rượu bia trong vòng 24 giờ sau tập nặng (giảm 20–30% tốc độ tổng hợp protein cơ & phá giấc ngủ REM)',
        'Đồ ăn nhiều dầu mỡ/chất xơ quá cao trong vòng 90 phút trước giờ tập cường độ cao (gây xóc hông, đầy bụng)',
        'Cắt bỏ hoàn toàn tinh bột (Zero-Carb) vào giai đoạn thi đấu hoặc tập S&C phát lực cao',
      ],
      reason:
        'Thiếu Glycogen và giấc ngủ kém làm tăng nguy cơ chấn thương gân cơ và tụt chỉ số phục hồi HRV.',
      swapWith:
        'Phân bổ Carb tập trung quanh buổi tập, duy trì đạm đều 3–4 bữa và ngủ đủ 7.5–8.5 giờ.',
    });
  }

  const labMap = new Map<string, LabCheckSuggestion>();
  labMap.set('vit_d', LAB_SUGGESTION_CATALOG.vit_d);
  if (sport?.category === 'endurance_cyclic' || isFemale || state.dietaryPref === 'plant_forward') {
    labMap.set('ferritin_cbc', LAB_SUGGESTION_CATALOG.ferritin_cbc);
  }
  if (hasDiabetes || hasObesity) {
    labMap.set('hba1c_glucose', LAB_SUGGESTION_CATALOG.hba1c_glucose);
    labMap.set('lipid_panel', LAB_SUGGESTION_CATALOG.lipid_panel);
  }
  if (hasCardio) {
    labMap.set('lipid_panel', LAB_SUGGESTION_CATALOG.lipid_panel);
    labMap.set('renal_electrolytes', LAB_SUGGESTION_CATALOG.renal_electrolytes);
  }
  if (state.takingMetformin || pathClusters.hasNerveEntrapment || state.dietaryPref === 'plant_forward') {
    labMap.set('vit_b12', LAB_SUGGESTION_CATALOG.vit_b12);
  }
  if (state.hasKidneyRestriction || hasDiabetes) {
    labMap.set('renal_electrolytes', LAB_SUGGESTION_CATALOG.renal_electrolytes);
  }

  return {
    createdAt: new Date().toISOString(),
    state,
    activeSportName: sport ? sport.name : null,
    activeSeasonLabel: seasonPhase ? SEASON_PHASE_META[seasonPhase].label : null,
    activePathologyNames: activePathologies.map((p) => p.name),
    activeChronicNames: activeChronics.map((c) => c.name),
    macroPlan,
    micronutrients,
    periWorkout,
    redFlags,
    labSuggestions: Array.from(labMap.values()),
    scopeDisclaimer:
      'Ranh giới hành nghề HLV (ISSN / ACSM Scope of Practice): Phác đồ này cung cấp định hướng dinh dưỡng thể thao, lựa chọn thực phẩm tự nhiên và thói quen ăn uống hỗ trợ tập luyện — KHÔNG thay thế chỉ định điều trị hay thực đơn bệnh viện của Bác sĩ / Chuyên gia Dinh dưỡng Lâm sàng (RD). Với ca suy thận, bệnh tim mạch cấp, tiểu đường dùng Insulin hoặc thiếu máu nặng, vui lòng phối hợp trực tiếp với bác sĩ điều trị.',
  };
}
