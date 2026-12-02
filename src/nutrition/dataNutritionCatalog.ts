import type {
  DietaryPreference,
  FoodRedFlag,
  LabCheckSuggestion,
  MicronutrientCatalogItem,
  SweatRateLevel,
  TrainingDayType,
} from './types';

export const TRAINING_DAY_META: Record<
  TrainingDayType,
  { id: TrainingDayType; label: string; short: string; carbMultiplier: number; calDeltaPct: number; desc: string }
> = {
  rest_recovery: {
    id: 'rest_recovery',
    label: 'Ngày nghỉ / Phục hồi chủ động',
    short: 'Ngày nghỉ',
    carbMultiplier: 0.85,
    calDeltaPct: -0.06,
    desc: 'Giảm nhẹ tinh bột, giữ nguyên đạm và tăng rau giàu chất chống oxy hóa.',
  },
  moderate_training: {
    id: 'moderate_training',
    label: 'Ngày tập S&C / Kỹ thuật vừa (60p)',
    short: 'Tập vừa',
    carbMultiplier: 1.0,
    calDeltaPct: 0,
    desc: 'Cân bằng năng lượng duy trì hiệu suất tập luyện và phục hồi mô.',
  },
  heavy_or_match: {
    id: 'heavy_or_match',
    label: 'Ngày thi đấu / Buổi dài (>90p)',
    short: 'Thi đấu / Dài',
    carbMultiplier: 1.22,
    calDeltaPct: 0.1,
    desc: 'Tăng Carb quanh buổi tập và tăng bù điện giải chống hụt sức cuối trận.',
  },
  carb_load_taper: {
    id: 'carb_load_taper',
    label: 'Nạp Glycogen trước giải (24–48h)',
    short: 'Carb-Load',
    carbMultiplier: 1.38,
    calDeltaPct: 0.12,
    desc: 'Nạp tinh bột dễ tiêu, hạ nhẹ chất béo & chất xơ thô 24h trước giờ xuất phát.',
  },
};

export const SWEAT_RATE_META: Record<
  SweatRateLevel,
  { id: SweatRateLevel; label: string; extraWaterMl: number; sodiumPerLiterMg: number }
> = {
  low: {
    id: 'low',
    label: 'Ít mồ hôi / Phòng máy lạnh',
    extraWaterMl: 400,
    sodiumPerLiterMg: 350,
  },
  moderate: {
    id: 'moderate',
    label: 'Ra mồ hôi vừa (Sân trong nhà)',
    extraWaterMl: 750,
    sodiumPerLiterMg: 550,
  },
  heavy_hot: {
    id: 'heavy_hot',
    label: 'Mồ hôi nhiều / Ngoài trời nắng nóng',
    extraWaterMl: 1200,
    sodiumPerLiterMg: 800,
  },
};

export const DIETARY_PREF_META: Record<
  DietaryPreference,
  { id: DietaryPreference; label: string; desc: string }
> = {
  vietnamese_home: {
    id: 'vietnamese_home',
    label: 'Cơm nhà Việt Nam linh hoạt',
    desc: 'Cơm gạo trắng/lứt, cá, thịt nạc, trứng, đậu phụ, canh rau xanh.',
  },
  low_gi_clinical: {
    id: 'low_gi_clinical',
    label: 'Đường huyết thấp (Low-GI / DASH)',
    desc: 'Gạo lứt, khoai lang, yến mạch nguyên cám, cá béo, ít muối & đường tự do.',
  },
  pescatarian: {
    id: 'pescatarian',
    label: 'Ưu tiên Cá & Hải sản (Pescatarian)',
    desc: 'Cá thu, cá hồi, tôm, mực, trứng, đậu nành giàu Omega-3.',
  },
  plant_forward: {
    id: 'plant_forward',
    label: 'Thiên thực vật / Chay linh hoạt',
    desc: 'Đậu phụ, tempeh, đậu lăng, hạt, yến mạch, bổ sung chú ý B12 & Sắt.',
  },
};

export const MICRONUTRIENT_CATALOG: MicronutrientCatalogItem[] = [
  {
    id: 'micro_collagen_vitc',
    name: 'Collagen Peptides + Vitamin C',
    engName: 'Hydrolyzed Collagen + Vitamin C (Tendon Protocol)',
    category: 'tendon_joint',
    targetDose: '10–15 g Collagen + 50 mg Vitamin C',
    timing: 'Uống trước buổi tập Prehab / Phục hồi 45–60 phút',
    baseRationale:
      'Cung cấp Glycine & Proline kết hợp Vitamin C làm đồng yếu tố tổng hợp sợi collagen mới cho gân, dây chằng và sụn khớp khi kết hợp tải cơ học đúng.',
    vietnameseFoodSources: [
      'Nước hầm xương/gân bò lọc béo + ổi, cam, ớt chuông hoặc sơ ri giàu Vitamin C',
      'Da cá hồi/cá basa áp chảo ăn kèm bông cải xanh',
    ],
    supplementNote: 'Collagen Thủy phân (Type I/III) pha với nước cam nhạt hoặc 50mg Vitamin C trước tập 45–60p.',
  },
  {
    id: 'micro_omega3',
    name: 'Omega-3 (EPA + DHA)',
    engName: 'Marine Omega-3 Fatty Acids',
    category: 'tendon_joint',
    targetDose: '2.000–3.000 mg EPA+DHA / ngày',
    timing: 'Uống ngay sau bữa chính có chất béo tốt',
    baseRationale:
      'Điều hòa phản ứng viêm mạn tính ở khớp–gân, hỗ trợ độ đàn hồi thành mạch, giảm Triglyceride và giảm co thắt viêm đường thở.',
    vietnameseFoodSources: [
      'Cá thu, cá hồi, cá trích, cá nục, cá basa (tối thiểu 3–4 bữa/tuần)',
      'Hạt chia, hạt lanh xay, quả óc chó (nguồn ALA bổ trợ)',
    ],
    supplementNote: 'Dầu cá tinh khiết chuẩn IFOS đạt tổng EPA + DHA ≥ 2g/ngày; hỏi ý kiến bác sĩ nếu đang dùng thuốc chống đông máu.',
    cautionNote: 'Thận trọng hỏi bác sĩ nếu đang dùng thuốc chống đông (Warfarin/Aspirin liều cao).',
  },
  {
    id: 'micro_vit_d3_k2',
    name: 'Vitamin D3 + K2 & Canxi',
    engName: 'Vitamin D3 + MK-7 + Calcium',
    category: 'tendon_joint',
    targetDose: 'D3 1.000–2.000 IU · Canxi 1.000–1.200 mg / ngày',
    timing: 'Sáng hoặc trưa ngay sau bữa ăn có chất béo',
    baseRationale:
      'Tối ưu hấp thu Canxi bảo vệ mật độ xương–khớp, giảm nguy cơ gãy xương do mỏi (Stress Fracture) ở người chạy bộ và hỗ trợ chức năng cơ–miễn dịch đường hô hấp.',
    vietnameseFoodSources: [
      'Cá mòi/cá cơm ăn cả xương, tôm tép nhỏ, trứng gà (lòng đỏ)',
      'Sữa chua Hy Lạp không đường, đậu phụ ép canxi, cải thìa/cải bó xôi',
      'Phơi nắng nhẹ sáng sớm 10–15 phút',
    ],
    supplementNote: 'Xét nghiệm 25(OH)D trước khi bổ sung liều cao (>2.000 IU/ngày); phối hợp K2 MK-7 để dẫn Canxi vào xương.',
  },
  {
    id: 'micro_magnesium',
    name: 'Magie (Magnesium)',
    engName: 'Magnesium Glycinate / Citrate',
    category: 'recovery_nerve',
    targetDose: '320–420 mg / ngày (tổng ăn + bổ sung)',
    timing: 'Bữa tối hoặc trước ngủ 45 phút (dạng Glycinate)',
    baseRationale:
      'Tham gia >300 phản ứng tạo năng lượng ATP, thư giãn sợi cơ ngăn chuột rút, hỗ trợ cải thiện độ nhạy Insulin, hạ huyết áp nhẹ và tăng chất lượng giấc ngủ sâu (HRV).',
    vietnameseFoodSources: [
      'Hạt bí rang không muối, hạnh nhân, hạt điều, đậu đen/đậu xanh',
      'Rau cải bó xôi, rau dền, bơ, chuối, gạo lứt, ca cao nguyên chất',
    ],
    supplementNote: 'Ưu tiên Magnesium Glycinate (êm dạ dày, ngủ sâu) 200–300mg buổi tối; tránh Oxide vì hấp thu kém.',
    cautionNote: 'Không tự ý dùng viên Magie liều cao nếu có suy thận.',
  },
  {
    id: 'micro_iron_ferritin',
    name: 'Sắt & Dự trữ Ferritin',
    engName: 'Iron / Ferritin Status',
    category: 'energy_sport',
    targetDose: 'Nam ~8–10 mg · Nữ ~18 mg / ngày (từ thực phẩm)',
    timing: 'Ăn kèm Vitamin C (cam/ớt chuông); tránh trà/cà phê trong vòng 60p',
    baseRationale:
      'Vận chuyển oxy (Hemoglobin) quyết định trực tiếp VO2max và sức bền. VĐV chạy bộ & nữ VĐV rất dễ cạn Ferritin do tán huyết cơ học khi tiếp đất (foot-strike hemolysis) và ra mồ hôi.',
    vietnameseFoodSources: [
      'Thịt bò nạc, nghêu/sò/hàu, cá ngừ, lòng đỏ trứng (Sắt Heme dễ hấp thu)',
      'Đậu lăng, đậu phụ, rau muống, cải bó xôi ăn kèm nước chanh/ổi (tăng hấp thu Sắt Non-heme)',
    ],
    supplementNote: 'CHỈ bổ sung viên Sắt sau khi xét nghiệm máu xác nhận Ferritin thấp (<30–50 ng/mL) theo tư vấn bác sĩ.',
    cautionNote: 'Không tự ý uống viên Sắt khi chưa xét nghiệm Ferritin để tránh quá tải Sắt.',
  },
  {
    id: 'micro_electrolytes',
    name: 'Điện giải (Natri · Kali · Magie)',
    engName: 'Sweat Electrolytes Replacement',
    category: 'energy_sport',
    targetDose: '500–800 mg Natri + 150–300 mg Kali / mỗi lít nước tập',
    timing: 'Uống từng ngụm nhỏ xuyên suốt buổi tập >60p hoặc trời nóng ẩm',
    baseRationale:
      'Duy trì thể tích huyết tương, dẫn truyền thần kinh–cơ ổn định và phòng ngừa chuột rút, tụt hiệu suất tập trung ở hiệp cuối.',
    vietnameseFoodSources: [
      'Nước dừa tươi (giàu Kali) + 1/4 thìa cà phê muối biển (hoặc gói điện giải thể thao ít đường)',
      'Chuối chín, cam, nước chanh muối loãng tự pha',
    ],
    supplementNote: 'Chọn viên sủi/gói điện giải chuẩn thể thao ít đường khi tập dưới 60p, hoặc loại có 30–60g Carb khi thi đấu >75p.',
    cautionNote: 'Nếu có Tăng huyết áp hoặc Bệnh tim mạch: giảm muối Natri xuống mức tối thiểu theo hướng dẫn bác sĩ.',
  },
  {
    id: 'micro_creatine',
    name: 'Creatine Monohydrate',
    engName: 'Creatine Monohydrate (ATP-PC Fuel)',
    category: 'energy_sport',
    targetDose: '3–5 g / ngày (uống đều hằng ngày)',
    timing: 'Bất kỳ thời điểm nào, tốt nhất ngay sau tập cùng bữa có Carb/Đạm',
    baseRationale:
      'Tăng dự trữ Phosphocreatine trong cơ bắp giúp tái tạo năng lượng tức thì (ATP-PC) cho các pha bứt tốc, bật nhảy, đập cầu, vung vợt và bảo toàn khối cơ nạc.',
    vietnameseFoodSources: [
      'Thịt bò nạc, cá trích, cá hồi, thịt heo nạc (1 kg thịt chỉ cung cấp ~4–5g Creatine nên khó đủ nếu tập cường độ cao)',
    ],
    supplementNote: 'Creatine Monohydrate tinh khiết 3–5g/ngày, không cần pha nạp liều cao (Loading), uống đủ nước trong ngày.',
    cautionNote: 'Tránh dùng nếu có bệnh lý thận mạn tính hoặc đang hạn chế lọc cầu thận.',
  },
  {
    id: 'micro_potassium_dash',
    name: 'Kali tự nhiên (Chuẩn DASH)',
    engName: 'Dietary Potassium (Blood Pressure Balance)',
    category: 'cardio_metabolic',
    targetDose: '3.500–4.700 mg / ngày (ưu tiên từ thực phẩm tươi)',
    timing: 'Phân bổ đều trong 3 bữa chính & bữa phụ',
    baseRationale:
      'Cân bằng áp suất thẩm thấu đối kháng với Natri, giúp thành mạch thư giãn và hỗ trợ kiểm soát huyết áp sinh lý theo chuẩn DASH.',
    vietnameseFoodSources: [
      'Khoai lang, bí đỏ, đậu trắng/đậu đen, rau cải bó xôi, rau ngót',
      'Chuối, quả bơ, thanh long, cam, nước dừa tươi, cá hồi',
    ],
    supplementNote: 'Ưu tiên hoàn toàn từ rau củ quả tự nhiên; không tự ý uống viên Kali liều cao.',
    cautionNote: 'Hỏi bác sĩ nếu đang dùng thuốc huyết áp giữ Kali (ACEi/ARB/Spironolactone) hoặc có bệnh thận.',
  },
  {
    id: 'micro_soluble_fiber',
    name: 'Chất xơ hòa tan & Prebiotic',
    engName: 'Soluble Fiber (Beta-Glucan / Psyllium)',
    category: 'cardio_metabolic',
    targetDose: '30–38 g tổng xơ/ngày (≥ 10 g xơ hòa tan)',
    timing: 'Ăn rau/xơ trước tinh bột trong bữa ăn (Food Ordering)',
    baseRationale:
      'Làm chậm tốc độ hấp thu đường vào máu (hạ đỉnh đường huyết sau ăn), kéo giảm Cholesterol LDL và tăng cảm giác no lâu kiểm soát cân nặng.',
    vietnameseFoodSources: [
      'Yến mạch cán dẹt, hạt chia, đậu bắp, mồng tơi, rau đay, táo nguyên vỏ, ổi',
      'Các loại đậu (đậu gà, đậu lăng, đậu đen), gạo lứt',
    ],
    supplementNote: 'Tăng dần lượng xơ trong 1–2 tuần kèm uống đủ nước để tránh đầy hơi; tránh nạp quá nhiều xơ ngay trước giờ thi đấu (<2h).',
  },
  {
    id: 'micro_vit_b12',
    name: 'Vitamin B12',
    engName: 'Vitamin B12 (Methylcobalamin)',
    category: 'recovery_nerve',
    targetDose: '2.4–10 mcg/ngày (hoặc theo xét nghiệm máu)',
    timing: 'Buổi sáng cùng bữa ăn',
    baseRationale:
      'Thiết yếu cho tạo hồng cầu và bảo vệ bao Myelin dây thần kinh. Rất dễ thiếu hụt ở bệnh nhân tiểu đường dùng Metformin lâu ngày, người ăn thiên thực vật và người cao tuổi.',
    vietnameseFoodSources: [
      'Nghêu, sò, cá hồi, cá thu, cá mòi, trứng, sữa chua, thịt nạc',
    ],
    supplementNote: 'Nên kiểm tra Vitamin B12 định kỳ 6–12 tháng nếu đang dùng Metformin hoặc ăn chay trường.',
  },
  {
    id: 'micro_nitrate',
    name: 'Nitrat tự nhiên (Giãn mạch)',
    engName: 'Dietary Nitrates (Beetroot / Leafy Greens)',
    category: 'energy_sport',
    targetDose: '300–500 mg Nitrat tự nhiên',
    timing: 'Dùng trước buổi tập sức bền / thi đấu 2–3 giờ',
    baseRationale:
      'Chuyển hóa thành Nitric Oxide (NO) giúp giãn mạch máu, giảm tiêu hao oxy ở cùng tốc độ chạy/đạp và hỗ trợ hạ huyết áp tâm thu tự nhiên.',
    vietnameseFoodSources: [
      'Củ dền luộc hoặc nước ép củ dền tươi (150–250 ml)',
      'Rau bina (cải bó xôi), cải cầu vồng, rau xà lách rocket, cần tây',
    ],
    supplementNote: 'Không súc miệng nước sát khuẩn mạnh ngay sau khi uống nước củ dền vì làm giảm vi khuẩn khoang miệng chuyển hóa NO.',
  },
  {
    id: 'micro_vit_b_complex',
    name: 'Vitamin nhóm B (B1 · B6 · B9)',
    engName: 'B-Complex (Metabolic & Nerve Support)',
    category: 'recovery_nerve',
    targetDose: 'Đủ nhu cầu hằng ngày qua đa dạng ngũ cốc nguyên cám & đạm',
    timing: 'Buổi sáng hoặc trưa cùng bữa ăn chính',
    baseRationale:
      'Đóng vai trò đồng yếu tố chuyển hóa tinh bột thành ATP và hỗ trợ dẫn truyền thần kinh ngoại biên ở các ca chèn ép ống cổ tay, cổ vai gáy hoặc thần kinh tọa.',
    vietnameseFoodSources: [
      'Gạo lứt, yến mạch, thịt heo nạc, ức gà, trứng, bơ, các loại đậu và rau lá xanh đậm',
    ],
    supplementNote: 'Không dùng Vitamin B6 liều quá cao kéo dài (>50–100 mg/ngày) để tránh tác dụng ngược lên dây thần kinh.',
  },
  {
    id: 'micro_antioxidants',
    name: 'Chất chống Oxy hóa (Vitamin C · E · Polyphenol)',
    engName: 'Whole-Food Antioxidants & Polyphenols',
    category: 'cardio_metabolic',
    targetDose: '5–7 phần rau củ quả nhiều màu sắc mỗi ngày',
    timing: 'Rải đều trong các bữa ăn (tránh liều viên cực cao ngay sát giờ tập sức mạnh)',
    baseRationale:
      'Bảo vệ niêm mạc đường thở ở người hen suyễn/COPD, giảm stress oxy hóa sau chuỗi trận thi đấu dày và hỗ trợ phục hồi miễn dịch.',
    vietnameseFoodSources: [
      'Ổi, cam, bưởi, thanh long đỏ, quả mọng, trà xanh nhạt, nghệ tươi/gừng',
      'Bông cải xanh, ớt chuông đỏ, cà chua chín, hạt hướng dương/hạnh nhân (Vitamin E)',
    ],
    supplementNote: 'Ưu tiên 100% từ rau quả tươi tự nhiên; không lạm dụng viên Vitamin C/E liều 1.000mg ngay sau tập tạ vì có thể làm giảm tín hiệu thích nghi cơ.',
  },
  {
    id: 'micro_zinc_leucine',
    name: 'Kẽm (Zinc) & Đạm giàu Leucine',
    engName: 'Zinc & Leucine-Rich Protein',
    category: 'tendon_joint',
    targetDose: 'Kẽm 10–15 mg/ngày · 2.5–3 g Leucine / bữa chính',
    timing: 'Chia đều 3–4 bữa đạm cách nhau 3–4 giờ trong ngày',
    baseRationale:
      'Kích hoạt trục mTOR tổng hợp protein cơ chống teo cơ trong giai đoạn chấn thương/phục hồi và tăng tốc độ sửa chữa vi tổn thương mô.',
    vietnameseFoodSources: [
      'Hàu, tôm, thịt bò nạc, ức gà, cá, trứng gà, sữa chua Hy Lạp, hạt bí',
    ],
    supplementNote: 'Mỗi bữa chính đạt ~25–35g đạm hoàn chỉnh là đủ ngưỡng Leucine kích hoạt phục hồi mô.',
  },
];

export const MICRONUTRIENT_MAP: Record<string, MicronutrientCatalogItem> =
  MICRONUTRIENT_CATALOG.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {} as Record<string, MicronutrientCatalogItem>);

export interface SportNutritionRule {
  proteinPerKg: number;
  carbBasePerKg: number;
  fatPerKg: number;
  microIds: string[];
  intraCarbsPerHour: string;
  preExample: string;
  postExample: string;
  note: string;
}

export const SPORT_NUTRITION_RULES: Record<string, SportNutritionRule> = {
  sport_pickleball: {
    proteinPerKg: 1.7,
    carbBasePerKg: 4.0,
    fatPerKg: 0.9,
    microIds: ['micro_electrolytes', 'micro_collagen_vitc', 'micro_creatine', 'micro_magnesium'],
    intraCarbsPerHour: '20–35g Carb nhanh + 500–700mg Natri nếu đánh >75 phút ngoài trời',
    preExample: '1 củ khoai lang nhỏ hoặc 1 quả chuối + 1 hộp sữa chua Hy Lạp (60–75p trước sân)',
    postExample: 'Cơm gạo lứt/trắng + ức gà hoặc cá hồi áp chảo + canh rau cải + 500ml nước',
    note: 'Môn đánh nhiều set liên tục ngoài trời dễ mất muối & mỏi gân khuỷu tay/bánh chè.',
  },
  sport_badminton: {
    proteinPerKg: 1.8,
    carbBasePerKg: 4.5,
    fatPerKg: 0.9,
    microIds: ['micro_electrolytes', 'micro_creatine', 'micro_collagen_vitc', 'micro_magnesium'],
    intraCarbsPerHour: '30–45g Carb lỏng + điện giải giữa các set đấu căng',
    preExample: 'Yến mạch nấu chuối hoặc 2 lát bánh mì nguyên cám + 2 quả trứng luộc (75–90p trước trận)',
    postExample: 'Phở gà/bò ít béo hoặc cơm + thịt nạc/cá + rau xanh + nước dừa pha chút muối',
    note: 'Nhịp cầu cường độ cao đốt Glycogen nhanh và đòi hỏi bảo vệ gân bánh chè – Achilles.',
  },
  sport_tennis: {
    proteinPerKg: 1.8,
    carbBasePerKg: 4.8,
    fatPerKg: 0.9,
    microIds: ['micro_electrolytes', 'micro_creatine', 'micro_collagen_vitc', 'micro_magnesium'],
    intraCarbsPerHour: '30–60g Carb/giờ (chuối, chà là, nước điện giải) khi trận kéo dài >90p',
    preExample: 'Cơm trắng/bún nhẹ + ức gà hoặc cá nạc + 1 quả chuối (90p trước sân)',
    postExample: 'Cơm + cá thu/thịt bò nạc + rau cải bó xôi + bù 150% lượng mồ hôi mất',
    note: 'Trận đấu kéo dài 2–3 giờ dưới nắng dễ gây tụt Natri và chuột rút cẳng chân.',
  },
  sport_golf: {
    proteinPerKg: 1.6,
    carbBasePerKg: 3.5,
    fatPerKg: 0.95,
    microIds: ['micro_electrolytes', 'micro_magnesium', 'micro_omega3', 'micro_vit_d3_k2'],
    intraCarbsPerHour: 'Nạp đều 15–25g Carb chậm mỗi 4–5 hố (hạt + trái cây ít ngọt) giữ tỉnh táo 18 hố',
    preExample: 'Trứng ốp la + bánh mì nguyên cám + quả bơ + nước lọc (60–90p trước tee-off)',
    postExample: 'Cá hồi/thịt nạc + khoai lang/cơm lứt + salad rau xanh dầu ô liu',
    note: 'Ổn định đường huyết 4–5 giờ trên sân giúp giữ độ chính xác cú Swing ở 5 hố cuối.',
  },
  sport_running: {
    proteinPerKg: 1.7,
    carbBasePerKg: 5.5,
    fatPerKg: 0.9,
    microIds: ['micro_iron_ferritin', 'micro_electrolytes', 'micro_vit_d3_k2', 'micro_collagen_vitc', 'micro_nitrate'],
    intraCarbsPerHour: '30–60g Carb/giờ (Gel / nước điện giải) với bài chạy >60–75 phút',
    preExample: '1–2 lát bánh mì + chuối hoặc cháo yến mạch mật ong nhẹ (60–90p trước chạy, ít xơ/béo)',
    postExample: 'Cơm + thịt bò nạc/cá hồi + rau xanh + ổi/cam (tăng hấp thu Sắt & nạp lại Glycogen)',
    note: 'Chú ý dự trữ Sắt (Ferritin), Canxi–D3 chống gãy xương mỏi và Collagen bảo vệ Achilles.',
  },
  sport_football: {
    proteinPerKg: 1.85,
    carbBasePerKg: 5.2,
    fatPerKg: 0.9,
    microIds: ['micro_electrolytes', 'micro_creatine', 'micro_collagen_vitc', 'micro_magnesium'],
    intraCarbsPerHour: '30g Carb lỏng + 500mg Natri vào giờ nghỉ giữa hiệp',
    preExample: 'Cơm hoặc nui/phở + ức gà/thịt bò nạc (2 giờ trước trận) + 1 quả chuối (30p trước)',
    postExample: 'Cơm + cá/thịt nạc + rau lá xanh + sữa chua/trái cây trong vòng 45–60p sau trận',
    note: 'Nạp đủ Carb và Điện giải giảm rõ rệt nguy cơ rách cơ đùi sau ở 20 phút cuối trận.',
  },
  sport_swimming: {
    proteinPerKg: 1.8,
    carbBasePerKg: 5.0,
    fatPerKg: 0.95,
    microIds: ['micro_iron_ferritin', 'micro_vit_d3_k2', 'micro_omega3', 'micro_electrolytes'],
    intraCarbsPerHour: 'Bình nước điện giải đặt đầu làn bơi; uống đều dù không thấy rõ mồ hôi',
    preExample: 'Chuối + sữa chua hoặc bánh mì mật ong nhẹ (60p trước khi xuống hồ, tránh ăn quá no)',
    postExample: 'Cơm + cá béo/trứng/thịt nạc + bông cải xanh + khoai lang',
    note: 'VĐV bơi dễ quên bù nước dưới hồ và cần đủ năng lượng + Omega-3 bảo vệ chóp xoay vai.',
  },
  sport_basketball_volleyball: {
    proteinPerKg: 1.85,
    carbBasePerKg: 4.8,
    fatPerKg: 0.9,
    microIds: ['micro_creatine', 'micro_collagen_vitc', 'micro_electrolytes', 'micro_vit_d3_k2'],
    intraCarbsPerHour: '25–40g Carb lỏng + điện giải giữa các hiệp đấu',
    preExample: 'Cơm/khoai lang + ức gà hoặc trứng (90p trước trận)',
    postExample: 'Cơm + thịt nạc/cá hồi + rau xanh + sữa chua Hy Lạp trái cây',
    note: 'Ưu tiên Creatine cho sức bật và Collagen + Vitamin C bảo vệ gân bánh chè (Jumper’s Knee).',
  },
  sport_combat: {
    proteinPerKg: 2.0,
    carbBasePerKg: 4.5,
    fatPerKg: 0.85,
    microIds: ['micro_creatine', 'micro_electrolytes', 'micro_magnesium', 'micro_omega3', 'micro_zinc_leucine'],
    intraCarbsPerHour: 'Nước điện giải nhấp từng ngụm giữa các hiệp sparring 3–5 phút',
    preExample: 'Yến mạch hoặc khoai lang + ức gà/lòng trắng trứng (90p trước tập, dễ tiêu)',
    postExample: 'Cơm + cá thu/thịt bò nạc + rau cải bó xôi + nước điện giải',
    note: 'Đạm cao bảo toàn cơ nạc (đặc biệt khi siết hạng cân) và Omega-3 hỗ trợ phục hồi va chạm.',
  },
  sport_cycling_tri: {
    proteinPerKg: 1.75,
    carbBasePerKg: 6.0,
    fatPerKg: 0.95,
    microIds: ['micro_iron_ferritin', 'micro_electrolytes', 'micro_nitrate', 'micro_magnesium', 'micro_vit_b_complex'],
    intraCarbsPerHour: '45–75g Carb/giờ + 600–800mg Natri/lít nước cho chuyến đạp >90 phút',
    preExample: 'Yến mạch + chuối + ít hạt chia hoặc cơm trắng + trứng (90–120p trước xuất phát)',
    postExample: 'Cơm + cá hồi/thịt bò nạc + rau củ + nước ép củ dền hoặc trái cây tươi',
    note: 'Đạp đường dài tiêu hao Glycogen & Natri cực lớn — ăn đều trên yên xe giúp tránh "hết pin" (bonking).',
  },
};

export const CHRONIC_RED_FLAGS: Record<string, FoodRedFlag> = {
  hypertension_cardio: {
    id: 'rf_sodium_cardio',
    title: 'Kiểm soát Natri (Muối) & Chất béo bão hòa (Chuẩn DASH / Tim mạch)',
    sourceLabel: 'Bệnh lý Tim mạch & Tăng huyết áp (ACSM)',
    avoidList: [
      'Đồ kho quá mặn, mắm ruốc/nước mắm chấm đậm, dưa muối, cà pháo, mì gói, thịt nguội/xúc xích',
      'Nước tăng lực, Pre-workout liều Caffeine cao (>200mg) gây vọt huyết áp tức thời',
      'Mỡ động vật, da gà chiên giòn, bánh ngọt chứa chất béo chuyển hóa (Trans Fat)',
    ],
    reason:
      'Thừa Natri (>2.000 mg/ngày) giữ nước làm tăng áp lực thành mạch; Caffeine liều cao kích thích giao cảm tăng nhịp tim & huyết áp đột ngột.',
    swapWith:
      'Nêm nhạt bằng gia vị tự nhiên (gừng, tỏi, tiêu, chanh, rau thơm), tăng cá béo giàu Omega-3 và rau xanh giàu Kali.',
  },
  diabetes_metabolic: {
    id: 'rf_diabetes_gi',
    title: 'Kiểm soát Đường tự do & Chỉ số Đường huyết (Low-GI)',
    sourceLabel: 'Tiểu đường Type 2 / Kháng Insulin',
    avoidList: [
      'Trà sữa, nước ngọt, nước ép trái cây lọc bỏ xác, bánh kẹo ngọt lúc không vận động cường độ cao',
      'Ăn cơm trắng/bún/phở lượng lớn một mình mà thiếu rau xơ & đạm đi kèm',
      'Nhịn ăn bỏ bữa kéo dài rồi tập nặng khi đang dùng thuốc hạ đường huyết (dễ tụt đường huyết)',
    ],
    reason:
      'Đường đơn hấp thu nhanh làm đỉnh đường huyết tăng vọt; ngược lại bỏ bữa trước tập gây nguy cơ hạ đường huyết (<70 mg/dL).',
    swapWith:
      'Áp dụng thứ tự ăn "Rau xơ → Đạm/Béo tốt → Tinh bột chậm (gạo lứt, khoai lang, yến mạch)"; luôn mang sẵn 15g Carb nhanh phòng tụt đường khi tập.',
  },
  obesity_weight: {
    id: 'rf_obesity_liquid_cal',
    title: 'Tránh Calo rỗng dạng lỏng & Thực phẩm siêu chế biến',
    sourceLabel: 'Quản lý Cân nặng / Béo phì',
    avoidList: [
      'Đồ uống có đường, cà phê sữa đặc nhiều đường, trà trái cây đóng chai, rượu bia',
      'Đồ chiên ngập dầu, snack đóng gói năng lượng cao nhưng rất nhanh đói',
    ],
    reason:
      'Calo dạng lỏng không kích hoạt tín hiệu no của dạ dày, dễ làm phá vỡ thâm hụt năng lượng dù khẩu phần ăn chính không nhiều.',
    swapWith:
      'Ưu tiên đạm nạc + 2 nắm đấm rau xanh mỗi bữa chính để đạt độ no tự nhiên (80% no) mà vẫn giữ thâm hụt bền vững.',
  },
  respiratory_asthma: {
    id: 'rf_respiratory_inflam',
    title: 'Hạn chế chất gây kích ứng & thực phẩm tăng viêm đường thở',
    sourceLabel: 'Hen suyễn / COPD (Hô hấp)',
    avoidList: [
      'Rượu vang/bia, trái cây sấy hoặc đồ hộp chứa nhiều chất bảo quản Sulfite (dễ kích phát cơn co thắt phế quản ở người nhạy cảm)',
      'Ăn quá no sát giờ tập (<90 phút) gây đầy bụng đẩy cơ hoành làm khó thở hơn',
    ],
    reason:
      'Dạ dày căng đầy cản trở biên độ hạ cơ hoành khi hít sâu; Sulfite và thức ăn chiên rán có thể làm tăng phản ứng viêm đường hô hấp.',
    swapWith:
      'Chia bữa vừa phải, ăn trước tập ≥ 90 phút; tăng cá béo Omega-3, gừng/nghệ và rau quả giàu Vitamin C, D.',
  },
  musculoskeletal_inflam: {
    id: 'rf_msk_inflam',
    title: 'Tránh yếu tố làm chậm lành gân – tăng viêm khớp',
    sourceLabel: 'Hồ sơ Bệnh lý Xương khớp & Gân',
    avoidList: [
      'Rượu bia trong giai đoạn đang đau/viêm gân (ức chế tổng hợp protein cơ & làm chậm liền mô)',
      'Đường tinh luyện, đồ chiên rán dầu chiên đi chiên lại (tăng phản ứng viêm hệ thống)',
      'Ăn thiếu đạm (<1.4 g/kg) trong lúc giảm cường độ tập khiến cơ bảo vệ khớp bị teo nhanh',
    ],
    reason:
      'Gân và sụn có lưu lượng máu thấp nên rất nhạy cảm với rượu bia, thiếu đạm và thiếu giấc ngủ.',
    swapWith:
      'Đảm bảo đạm đều 3–4 bữa/ngày, bổ sung cá béo Omega-3 và Collagen + Vitamin C trước buổi Prehab.',
  },
};

export const LAB_SUGGESTION_CATALOG: Record<string, LabCheckSuggestion> = {
  ferritin_cbc: {
    id: 'lab_ferritin',
    marker: 'Ferritin & Công thức máu (CBC)',
    why: 'Phát hiện sớm thiếu dự trữ Sắt ở VĐV chạy bộ/sức bền hoặc nữ giới hay hụt hơi, nhịp tim cao bất thường.',
    referenceHint: 'VĐV sức bền thường tối ưu khi Ferritin > 40–50 ng/mL (theo đánh giá bác sĩ).',
  },
  vit_d: {
    id: 'lab_vit_d',
    marker: 'Vitamin D 25(OH)D',
    why: 'Đánh giá nền tảng sức khỏe xương khớp, phòng gãy xương mỏi, hỗ trợ miễn dịch và đường thở.',
    referenceHint: 'Mục tiêu tham khảo thường 30–50 ng/mL.',
  },
  hba1c_glucose: {
    id: 'lab_hba1c',
    marker: 'HbA1c & Đường huyết lúc đói',
    why: 'Theo dõi hiệu quả kiểm soát đường huyết dài hạn 3 tháng khi kết hợp tập luyện và ăn Low-GI.',
    referenceHint: 'Theo mục tiêu cá thể hóa của bác sĩ nội tiết.',
  },
  vit_b12: {
    id: 'lab_b12',
    marker: 'Vitamin B12 huyết thanh',
    why: 'Rất cần kiểm tra định kỳ nếu dùng Metformin, ăn thiên thực vật hoặc có triệu chứng tê bì thần kinh.',
    referenceHint: 'Kiểm tra mỗi 6–12 tháng.',
  },
  lipid_panel: {
    id: 'lab_lipid',
    marker: 'Bộ Mỡ máu (LDL, HDL, Triglyceride)',
    why: 'Đánh giá nguy cơ tim mạch và hiệu quả chế độ ăn giàu Omega-3 + Chất xơ hòa tan.',
    referenceHint: 'Kiểm tra mỗi 6 tháng với nhóm tim mạch/chuyển hóa.',
  },
  renal_electrolytes: {
    id: 'lab_renal',
    marker: 'Chức năng thận (Creatinine, eGFR) & Điện giải đồ',
    why: 'Đảm bảo an toàn khi tăng đạm phục hồi, dùng điện giải hoặc cân nhắc thực phẩm bổ sung.',
    referenceHint: 'Bắt buộc kiểm tra nếu có Tăng huyết áp lâu năm, Tiểu đường hoặc bệnh thận.',
  },
};
