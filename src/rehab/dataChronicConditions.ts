import type { ChronicCategory, ChronicConditionItem, RehabExercise } from './types';

export const CHRONIC_CATEGORY_META: Record<
  ChronicCategory,
  { id: ChronicCategory; title: string; eng: string; summary: string }
> = {
  cardiovascular: {
    id: 'cardiovascular',
    title: 'Tim mạch & Huyết áp',
    eng: 'Cardiovascular & Hypertension',
    summary: 'Kiểm soát trần RPE/Talk Test, cấm nhịn thở Valsalva, hạn chế gồng tĩnh lâu và bắt buộc khởi động–hạ nhiệt đủ thời gian.',
  },
  metabolic: {
    id: 'metabolic',
    title: 'Chuyển hóa & Cân nặng',
    eng: 'Metabolic & Obesity',
    summary: 'Quản lý đường huyết trước–sau tập, bảo vệ khớp chịu tải cao, tối ưu độ nhạy Insulin và tăng tổng thời lượng vận động hiếu khí.',
  },
  respiratory: {
    id: 'respiratory',
    title: 'Hô hấp & Phổi',
    eng: 'Pulmonary & Asthma',
    summary: 'Khởi động tăng tiến 10–15 phút chống co thắt phế quản, kết hợp thở chúm môi/cơ hoành và kiểm soát thang khó thở.',
  },
};

export const CHRONIC_SUPPORT_EXERCISES: RehabExercise[] = [
  {
    id: 'rx_chr_pursed_lip_breath',
    name: 'Thở chúm môi & Cơ hoành nhịp chậm (Pursed-Lip Breathing)',
    engName: 'Diaphragmatic & Pursed-Lip Breathing',
    phase: 'inhibit',
    regions: ['neck_shoulder', 'low_back'],
    level: 1,
    equipment: 'none',
    targetMuscles: 'Cơ hoành, cơ liên sườn & hệ thần kinh phó giao cảm',
    dosage: {
      acute: { sets: 2, reps: '6–8 nhịp (hít 2s · thở ra 4s)', tempo: '2-0-4', rest: 30 },
      subacute: { sets: 2, reps: '8–10 nhịp (hít 2s · thở ra 4s)', tempo: '2-0-4', rest: 30 },
      chronic: { sets: 3, reps: '10 nhịp (hít 3s · thở ra 6s)', tempo: '3-0-6', rest: 30 },
    },
    cues: [
      'Ngồi tựa lưng thoải mái, thả lỏng vai; hít nhẹ qua mũi 2–3 giây để bụng dưới phồng êm.',
      'Chúm nhẹ môi như thổi sáo và thở ra chậm gấp đôi thời gian hít vào (4–6 giây) để mở đường thở và hạ nhịp tim.',
    ],
    faults: ['Nhún vai khi hít vào hoặc cố nín thở gây tăng áp lực lồng ngực (Valsalva).'],
    regression: 'Nằm ngửa kê gối dưới kheo chân, đặt 1 tay lên bụng để cảm nhận nhịp thở.',
    progression: 'Áp dụng kỹ thuật thở ra chúm môi ngay trong lúc đi bộ hoặc bước cầu thang.',
  },
  {
    id: 'rx_chr_low_impact_warmup',
    name: 'Khởi động tuần hoàn tăng tiến 10–15 phút (Low-Impact Ramp)',
    engName: 'Progressive Cardiopulmonary Warm-Up',
    phase: 'lengthen',
    regions: ['hip', 'knee', 'ankle'],
    level: 1,
    equipment: 'none',
    targetMuscles: 'Hệ tim mạch – Hô hấp & Dịch khớp toàn thân',
    dosage: {
      acute: { sets: 1, reps: '10 phút (RPE 2–3)', tempo: 'Chậm tăng dần', rest: 60 },
      subacute: { sets: 1, reps: '12 phút (RPE 3–4)', tempo: 'Chậm tăng dần', rest: 60 },
      chronic: { sets: 1, reps: '12–15 phút (RPE 3–4)', tempo: 'Chậm tăng dần', rest: 60 },
    },
    cues: [
      'Bắt đầu bằng đi bộ chậm hoặc đạp xe nhẹ 5 phút đầu ở mức rất thoải mái (nói chuyện trọn câu dễ dàng).',
      'Tăng tốc độ nhẹ nhàng trong 5–10 phút kế tiếp kèm xoay khớp cổ chân, hông, vai êm ái — không tăng cường độ đột ngột.',
    ],
    faults: ['Vào bài cường độ cao ngay 2 phút đầu gây tăng vọt huyết áp hoặc co thắt phế quản.'],
    regression: 'Đạp xe tựa lưng (Recumbent Bike) hoặc bước nhịp nhẹ có tay vịn 8–10 phút.',
    progression: 'Đi bộ tăng nhẹ độ dốc 2–3% trong 3 phút cuối khởi động.',
  },
  {
    id: 'rx_chr_seated_marching_arm',
    name: 'Vận động hiếu khí không tác động theo Talk Test (Aerobic Bout)',
    engName: 'Low-Impact Talk-Test Aerobic Conditioning',
    phase: 'integrate',
    regions: ['hip', 'knee', 'ankle'],
    level: 1,
    equipment: 'none',
    targetMuscles: 'Tim mạch – Hô hấp, mông đùi & sức bền chuyển hóa',
    dosage: {
      acute: { sets: 2, reps: '5–8 phút (RPE 3–4)', tempo: 'Nhịp đều', rest: 120 },
      subacute: { sets: 2, reps: '10 phút (RPE 4–5)', tempo: 'Nhịp đều', rest: 90 },
      chronic: { sets: 1, reps: '20–30 phút (RPE 4–6)', tempo: 'Nhịp đều', rest: 60 },
    },
    cues: [
      'Chọn hình thức êm khớp: đi bộ phẳng/dốc nhẹ, đạp xe hoặc bước nâng gối ngồi ghế kết hợp vung tay nhịp nhàng.',
      'Duy trì quy tắc Talk Test: có thể nói câu ngắn 4–6 từ mà không thở dốc hay tức ngực.',
    ],
    faults: ['Cố đẩy nhịp tim lên ngưỡng hụt hơi hoặc dừng đột ngột không hạ nhiệt.'],
    regression: 'Ngồi ghế bước chân nâng gối kết hợp đẩy tay nhẹ thành từng hiệp 2–3 phút, nghỉ 1–2 phút.',
    progression: 'Tăng tổng thời lượng mỗi buổi thêm 3–5 phút/tuần hướng tới mốc 150–300 phút/tuần.',
  },
  {
    id: 'rx_chr_gradual_cooldown',
    name: 'Hạ nhiệt tuần hoàn 10 phút chống tụt huyết áp (Gradual Cool-Down)',
    engName: 'Cardiovascular Gradual Cool-Down & Venous Return',
    phase: 'lengthen',
    regions: ['low_back', 'hip', 'ankle'],
    level: 1,
    equipment: 'none',
    targetMuscles: 'Hồi lưu tĩnh mạch chi dưới, điều hòa huyết áp & nhịp tim',
    dosage: {
      acute: { sets: 1, reps: '10 phút (RPE 2)', tempo: 'Giảm dần đều', rest: 30 },
      subacute: { sets: 1, reps: '10 phút (RPE 2)', tempo: 'Giảm dần đều', rest: 30 },
      chronic: { sets: 1, reps: '8–10 phút (RPE 2)', tempo: 'Giảm dần đều', rest: 30 },
    },
    cues: [
      'Giảm tốc độ đi bộ/đạp xe thật chậm trong 5–7 phút để bơm máu từ chân về tim, ngăn tụt huyết áp tư thế và chóng mặt.',
      'Kết thúc bằng 3 phút giãn cơ nhẹ ở tư thế đứng tựa hoặc ngồi (tránh cúi gập đầu thấp dưới tim) kèm thở ra chậm.',
    ],
    faults: ['Ngồi phịch xuống ghế hoặc nằm ngay lập tức sau hiệp tập cuối.'],
    regression: 'Ngồi ghế nhấp cổ chân (Ankle Pumps) chậm 2 phút kết hợp thở cơ hoành sâu.',
    progression: 'Kết hợp theo dõi nhịp tim hồi phục 1 phút (HRR) và đo lại huyết áp nếu cần.',
  },
];

export const CHRONIC_CONDITIONS_CATALOG: ChronicConditionItem[] = [
  // === 1. NHÓM TIM MẠCH & HUYẾT ÁP ===
  {
    id: 'chr_hypertension',
    category: 'cardiovascular',
    name: 'Tăng huyết áp (Độ 1–2 đã kiểm soát)',
    engName: 'Controlled Hypertension (Stage 1–2)',
    shortSummary:
      'Huyết áp nền tăng cao đòi hỏi kiểm soát áp lực mạch máu trong tập: tuyệt đối tránh nhịn thở Valsalva, hạn chế gồng tĩnh kéo dài và hạ nhiệt tối thiểu 10 phút.',
    requiresMedicalClearance: false,
    medicalClearanceNote:
      'Nếu huyết áp chưa ổn định, mới đổi thuốc hoặc có bệnh tim/thận đi kèm → cần giấy xác nhận của Bác sĩ trước khi tập.',
    blockedTags: ['valsalva_heavy', 'long_isometric', 'heavy_overhead', 'head_below_heart', 'high_impact'],
    avoidMovements: [
      'Tuyệt đối KHÔNG nhịn thở nén bụng (Valsalva Maneuver) khi nâng tạ',
      'Tránh gồng tĩnh đẳng trường kéo dài (Plank nặng, Wall Sit lâu) làm tăng vọt huyết áp tâm trương',
      'Hạn chế đẩy tạ nặng quá đầu và các tư thế đầu thấp hơn tim (Decline Bench, gập người chúc đầu lâu)',
      'Không dừng tập đột ngột sau bài cardio/chân nặng (nguy cơ tụt huyết áp tư thế)',
    ],
    fittVp: {
      warmupMinutes: 10,
      cooldownMinutes: 10,
      maxTargetRpe: 6,
      minRestSeconds: 90,
      repRangeGuide: '1–3 hiệp × 12–15 reps (~50–65% 1RM), luôn thở ra khi đẩy/kéo lực',
      cardioWeeklyTarget: '150–210 phút/tuần nhịp vừa (30–45 phút/buổi, RPE 4–6)',
      sessionFrequency: 'Cardio 5–7 ngày/tuần · Kháng lực 2–3 ngày/tuần',
    },
    breathingAndPostureRules: [
      'Luôn đếm nhịp thành tiếng hoặc thở ra đều ở pha gắng sức để loại trừ hoàn toàn phản xạ Valsalva.',
      'Chuyển đổi tư thế từ nằm sang ngồi rồi mới đứng dậy thật chậm (giữ 15–20 giây ở tư thế ngồi).',
    ],
    stopExerciseCriteria: [
      'Huyết áp nghỉ trước tập ≥ 180/110 mmHg → Hoãn buổi tập và khuyến nghị khám bác sĩ',
      'Đau đầu dữ dội vùng gáy, hoa mắt, nhìn mờ hoặc ù tai đột ngột trong buổi tập',
      'Tức ngực, khó thở bất thường, tim đập loạn nhịp hoặc choáng váng',
    ],
    lifestyleTips: [
      'Uống thuốc huyết áp đúng giờ trước buổi tập theo toa bác sĩ; không tự ý bỏ thuốc ngày đi tập.',
      'Đo huyết áp nghỉ 5 phút trước tập và ghi nhận vào nhật ký; giảm muối (<5g/ngày) & ngủ đủ giấc.',
    ],
    recommendedSupportExercises: [
      'rx_chr_low_impact_warmup',
      'rx_chr_pursed_lip_breath',
      'rx_chr_seated_marching_arm',
      'rx_chr_gradual_cooldown',
    ],
    checksRequired: ['bp', 'beta_blocker'],
  },
  {
    id: 'chr_ischemic_cad',
    category: 'cardiovascular',
    name: 'Thiếu máu cơ tim cục bộ / Bệnh mạch vành ổn định (CAD)',
    engName: 'Stable Ischemic Heart Disease / CAD',
    shortSummary:
      'Lưu lượng máu nuôi cơ tim bị hạn chế khi gắng sức đột ngột — bắt buộc có chỉ định bác sĩ, khởi động chậm 10–15 phút và giữ cường độ dưới ngưỡng đau thắt ngực.',
    requiresMedicalClearance: true,
    medicalClearanceNote:
      'BẮT BUỘC có giấy cho phép vận động (Medical Clearance) từ bác sĩ Tim mạch kèm ngưỡng nhịp tim/RPE an toàn trước khi bắt đầu tập luyện.',
    blockedTags: [
      'valsalva_heavy',
      'long_isometric',
      'heavy_overhead',
      'head_below_heart',
      'high_impact',
      'hiit_sudden',
    ],
    avoidMovements: [
      'CẤM HIIT, bứt tốc đột ngột, nâng tạ nặng >70% 1RM và tập đến ngưỡng kiệt sức (RPE ≥ 7)',
      'Tránh gồng tĩnh đẳng trường nặng và các động tác tay đưa quá đầu tải cao gây tăng tải cơ tim đột ngột',
      'Không tập trong môi trường quá nóng/quá lạnh hoặc ngay sau bữa ăn no (<2 giờ)',
    ],
    fittVp: {
      warmupMinutes: 15,
      cooldownMinutes: 10,
      maxTargetRpe: 5,
      minRestSeconds: 120,
      repRangeGuide: '1–2 hiệp × 12–15 reps tải nhẹ (40–55% 1RM), kiểm soát nhịp thở liên tục',
      cardioWeeklyTarget: '150 phút/tuần chia đợt 10–15 phút cường độ nhẹ–vừa (RPE 3–5 · Talk Test)',
      sessionFrequency: 'Cardio 3–5 ngày/tuần · Kháng lực nhẹ 2 ngày/tuần (cách nhau ≥48h)',
    },
    breathingAndPostureRules: [
      'Duy trì Talk Test suốt buổi: luôn nói chuyện được câu ngắn 4–6 từ mà không hụt hơi.',
      'Nếu khách dùng Beta-blocker, tuyệt đối dùng thang RPE 3–5 thay vì tính %HRmax thông thường.',
    ],
    stopExerciseCriteria: [
      'Đau thắt, đè nặng hoặc nóng rát sau xương ức (có thể lan vai trái, cánh tay, cổ hoặc hàm) → DỪNG NGAY LẬP TỨC',
      'Khó thở tăng nhanh không tương xứng mức vận động, vã mồ hôi lạnh, buồn nôn',
      'Chóng mặt, choáng váng, mạch đập bỏ nhịp hoặc huyết áp tụt bất thường',
    ],
    lifestyleTips: [
      'Luôn mang theo thuốc ngậm giãn mạch (Nitroglycerin nếu được bác sĩ kê) bên người khi đi tập.',
      'Ưu tiên tập trong phòng mát, thông thoáng; tránh tập khi đang mệt mỏi, thiếu ngủ hoặc sốt.',
    ],
    recommendedSupportExercises: [
      'rx_chr_low_impact_warmup',
      'rx_chr_pursed_lip_breath',
      'rx_chr_seated_marching_arm',
      'rx_chr_gradual_cooldown',
    ],
    checksRequired: ['bp', 'beta_blocker'],
  },
  {
    id: 'chr_post_mi',
    category: 'cardiovascular',
    name: 'Hậu Nhồi máu cơ tim (Phục hồi Tim mạch Pha III–IV)',
    engName: 'Post-Myocardial Infarction (Phase III–IV Maintenance)',
    shortSummary:
      'Chỉ áp dụng cho khách đã hoàn tất phục hồi tim mạch tại bệnh viện (Pha I–II) và có giấy bác sĩ cho phép tập duy trì tại cộng đồng với tải kiểm soát chặt.',
    requiresMedicalClearance: true,
    medicalClearanceNote:
      'BẮT BUỘC có giấy xác nhận hoàn tất Pha II và cho phép tập duy trì Pha III–IV từ bác sĩ Tim mạch. HLV KHÔNG tiếp nhận ca mới xuất viện chưa phục hồi y khoa.',
    blockedTags: [
      'valsalva_heavy',
      'long_isometric',
      'heavy_overhead',
      'head_below_heart',
      'high_impact',
      'hiit_sudden',
      'deep_knee_flexion',
    ],
    avoidMovements: [
      'CẤM tuyệt đối tập ngắt quãng cường độ cao (HIIT), bật nhảy, Burpee, nâng tạ nặng và Valsalva',
      'Tránh chuyển đổi tư thế nằm–đứng nhanh; ưu tiên bài ngồi ghế hoặc đứng tựa vững chắc',
      'Không tập bài gồng tĩnh giữ lâu >10 giây',
    ],
    fittVp: {
      warmupMinutes: 15,
      cooldownMinutes: 10,
      maxTargetRpe: 4.5,
      minRestSeconds: 120,
      repRangeGuide: '1–2 hiệp × 12–15 reps tải rất nhẹ (30–50% 1RM), ưu tiên chuyển động nhịp nhàng',
      cardioWeeklyTarget: '120–150 phút/tuần chia đợt ngắn 10–15 phút đi bộ/đạp xe chậm (RPE 3–4.5)',
      sessionFrequency: 'Đi bộ nhẹ 4–5 ngày/tuần · Kháng lực nhẹ 2 ngày/tuần',
    },
    breathingAndPostureRules: [
      'Khởi động cực kỳ từ tốn 15 phút để mạch vành giãn thích nghi dần trước khi vào bài chính.',
      'Hạ nhiệt bắt buộc 10 phút đi bộ chậm rãi + nhấp cổ chân để ngăn rối loạn nhịp sau gắng sức.',
    ],
    stopExerciseCriteria: [
      'Bất kỳ cảm giác tức ngực, đau ép ngực, đau lan tay/cổ/lưng trên → Dừng tập và gọi cấp cứu nếu không đỡ sau 5 phút nghỉ',
      'Khó thở tăng đột ngột, chóng mặt, tím tái môi/đầu ngón tay, vã mồ hôi lạnh',
      'RPE vượt quá 6/10 hoặc mệt lả kéo dài bất thường sau buổi tập',
    ],
    lifestyleTips: [
      'Theo dõi nhịp tim nghỉ & huyết áp mỗi sáng; báo ngay bác sĩ nếu tăng cân nhanh bất thường (>2kg/3 ngày) hoặc phù cổ chân.',
      'Tuân thủ tuyệt đối phác đồ thuốc tim mạch và chế độ ăn Địa Trung Hải ít natri, ít chất béo bão hòa.',
    ],
    recommendedSupportExercises: [
      'rx_chr_low_impact_warmup',
      'rx_chr_pursed_lip_breath',
      'rx_chr_seated_marching_arm',
      'rx_chr_gradual_cooldown',
    ],
    checksRequired: ['bp', 'beta_blocker'],
  },
  {
    id: 'chr_heart_failure_arrhythmia',
    category: 'cardiovascular',
    name: 'Suy tim ổn định / Rối loạn nhịp nhẹ (NYHA I–II)',
    engName: 'Stable Heart Failure / Mild Arrhythmia',
    shortSummary:
      'Cung lượng tim giảm đòi hỏi bài tập ngắt quãng nhẹ (tập 2–5 phút nghỉ 1–2 phút), ưu tiên bài ngồi/đứng ổn định và theo dõi sát khó thở – phù chân.',
    requiresMedicalClearance: true,
    medicalClearanceNote:
      'BẮT BUỘC có giấy cho phép tập của bác sĩ Tim mạch; không tập khi đang phù chân tăng, khó thở khi nằm hoặc cân nặng tăng đột ngột.',
    blockedTags: [
      'valsalva_heavy',
      'long_isometric',
      'heavy_overhead',
      'head_below_heart',
      'high_impact',
      'hiit_sudden',
    ],
    avoidMovements: [
      'Cấm nâng tạ nặng, nhịn thở rặn, gồng tĩnh kéo dài và các bài nằm ngửa/nằm đầu thấp nếu dễ khó thở',
      'Tránh tập liền mạch kéo dài gây quá tải hồi lưu tim; chia nhỏ hiệp ngắn có nghỉ dài',
    ],
    fittVp: {
      warmupMinutes: 15,
      cooldownMinutes: 10,
      maxTargetRpe: 4.5,
      minRestSeconds: 120,
      repRangeGuide: '1–2 hiệp × 10–12 reps tải nhẹ từng nhóm cơ nhỏ (40% 1RM), ngồi tựa lưng vững',
      cardioWeeklyTarget: '90–150 phút/tuần theo nhịp ngắt quãng êm (3–5 phút đi bộ · nghỉ 1–2 phút)',
      sessionFrequency: '3–5 ngày/tuần tùy mức độ hồi phục',
    },
    breathingAndPostureRules: [
      'Luôn giữ đầu và thân trên cao hơn tim; ưu tiên bài tập trên ghế tựa hoặc máy ngồi.',
      'Kết hợp thở ra chậm đều, dừng ngay nếu thang khó thở tăng nhanh hoặc trống ngực dồn dập.',
    ],
    stopExerciseCriteria: [
      'Hồi hộp đánh trống ngực kéo dài, mạch không đều đột ngột hoặc choáng váng sắp ngất',
      'Khó thở tăng rõ rệt, ho khan từng cơn hoặc nặng tức vùng ngực',
      'Phù rõ cổ chân/bàn chân hoặc tăng >2kg trong 2–3 ngày trước buổi tập → Hoãn tập, khám bác sĩ',
    ],
    lifestyleTips: [
      'Cân nặng vào mỗi buổi sáng sau khi đi vệ sinh để phát hiện sớm tình trạng giữ nước.',
      'Giữ lượng nước & muối đúng theo khuyến cáo của bác sĩ tim mạch.',
    ],
    recommendedSupportExercises: [
      'rx_chr_pursed_lip_breath',
      'rx_chr_low_impact_warmup',
      'rx_chr_seated_marching_arm',
      'rx_chr_gradual_cooldown',
    ],
    checksRequired: ['bp', 'beta_blocker'],
  },

  // === 2. NHÓM CHUYỂN HÓA & CÂN NẶNG ===
  {
    id: 'chr_obesity',
    category: 'metabolic',
    name: 'Thừa cân – Béo phì (BMI ≥ 25 / ≥ 30)',
    engName: 'Overweight & Obesity (ACSM Weight Management)',
    shortSummary:
      'Áp lực cơ học lên gối–cổ chân–thắt lưng tăng gấp 3–4 lần khi vận động mạnh; ưu tiên bài tập không tác động (Low-Impact), giữ khối cơ và tăng dần tổng thời lượng vận động.',
    requiresMedicalClearance: false,
    medicalClearanceNote:
      'Khuyến nghị tầm soát huyết áp, đường huyết & khớp gối trước khi tăng cường độ nếu BMI ≥ 35 hoặc ít vận động lâu năm.',
    blockedTags: ['high_impact', 'prone_compression', 'deep_knee_flexion'],
    avoidMovements: [
      'Loại bỏ hoàn toàn bật nhảy (Jump Squat, Box Jump, Burpee, chạy bứt tốc) gây quá tải sụn khớp gối & cổ chân',
      'Tránh các bài nằm sấp lâu gây chèn ép lồng ngực khó thở hoặc đứng lên nằm xuống sàn liên tục gây quá tải khớp',
      'Tránh ngồi xổm sâu không điểm tựa khi chưa đủ sức mạnh đùi–mông',
    ],
    fittVp: {
      warmupMinutes: 10,
      cooldownMinutes: 8,
      maxTargetRpe: 6,
      minRestSeconds: 60,
      repRangeGuide: '2–3 hiệp × 10–15 reps bài đa khớp thân thiện khớp (Box Squat, máy đẩy/kéo, đạp xe)',
      cardioWeeklyTarget: '200–300 phút/tuần không tác động (đi bộ dốc nhẹ, đạp xe, bơi, elliptical · RPE 4–6)',
      sessionFrequency: 'Cardio 5–7 ngày/tuần · Kháng lực toàn thân 2–3 ngày/tuần',
    },
    breathingAndPostureRules: [
      'Ưu tiên tư thế đứng tựa, ngồi ghế/máy dẫn hướng hoặc kê cao thân trên (Incline) để thở thoải mái.',
      'Tập trung kiểm soát trục gối không đổ trong (Valgus) và vòm bàn chân khi đứng chịu lực.',
    ],
    stopExerciseCriteria: [
      'Đau nhói đột ngột ở khớp gối, cổ chân hoặc thắt lưng (>3/10)',
      'Chóng mặt, buồn nôn, quá nóng thân nhiệt (Heat Exhaustion) hoặc hụt hơi không hồi phục sau 2 phút nghỉ',
    ],
    lifestyleTips: [
      'Kết hợp tăng vận động đời thường (NEAT: mục tiêu tiến dần 7.000–10.000 bước/ngày) và thâm hụt calo bền vững 300–500 kcal/ngày.',
      'Đảm bảo đủ đạm (1.4–1.6g/kg cân nặng mục tiêu) để bảo vệ khối cơ nạc khi giảm mỡ.',
    ],
    recommendedSupportExercises: [
      'rx_chr_low_impact_warmup',
      'rx_chr_seated_marching_arm',
      'rx_chr_gradual_cooldown',
    ],
    checksRequired: ['bp', 'glucose'],
  },
  {
    id: 'chr_diabetes_t2',
    category: 'metabolic',
    name: 'Đái tháo đường Type 2 (và lưu ý Type 1)',
    engName: 'Type 2 Diabetes Mellitus (Glycemic Exercise Protocol)',
    shortSummary:
      'Tập kháng lực đa khớp kết hợp Cardio giúp tăng vận chuyển Glucose vào cơ (GLUT4) không phụ thuộc Insulin trong 24–48 giờ — bắt buộc quản lý ngưỡng đường huyết trước tập.',
    requiresMedicalClearance: false,
    medicalClearanceNote:
      'Cần xác nhận y khoa nếu có biến chứng võng mạc (tránh Valsalva/đầu thấp), bệnh thận hoặc bệnh lý thần kinh bàn chân nặng.',
    blockedTags: ['valsalva_heavy', 'head_below_heart'],
    avoidMovements: [
      'Nếu có tê bì / biến chứng thần kinh bàn chân: CẤM đi chân trần, bật nhảy hoặc chạy bộ dài (nguy cơ loét bàn chân không đau)',
      'Nếu có biến chứng võng mạc mắt: Tránh hoàn toàn nâng tạ nặng Valsalva và tư thế chúc đầu thấp',
      'Không bỏ bữa trước tập khi đang dùng Insulin hoặc thuốc Sulfonylurea (nguy cơ hạ đường huyết)',
    ],
    fittVp: {
      warmupMinutes: 10,
      cooldownMinutes: 8,
      maxTargetRpe: 6,
      minRestSeconds: 60,
      repRangeGuide: '2–3 hiệp × 10–15 reps nhóm cơ lớn (8–10 bài toàn thân) giúp tăng tối đa độ nhạy Insulin',
      cardioWeeklyTarget: '≥ 150 phút/tuần nhịp vừa (30 phút/buổi), KHÔNG nghỉ quá 2 ngày liên tiếp (>48h)',
      sessionFrequency: 'Cardio 5 ngày/tuần · Kháng lực 2–3 ngày/tuần (cách đều trong tuần)',
    },
    breathingAndPostureRules: [
      'Kiểm tra đường huyết trước tập: <100 mg/dL → nạp ngay 15g tinh bột nhanh; ≥250 mg/dL kèm mệt/xeton → hoãn tập.',
      'Kiểm tra lòng bàn chân, mang giày êm kín mũi và vớ thấm hút ẩm không đường may cộm trước & sau mỗi buổi tập.',
    ],
    stopExerciseCriteria: [
      'Dấu hiệu hạ đường huyết: Run tay, vã mồ hôi lạnh, đói cồn cào, chóng mặt, lú lẫn → Dừng ngay, nạp 15g đường nhanh (nước đường/kẹo glucose) và đo lại sau 15 phút',
      'Đường huyết trước tập < 70 mg/dL hoặc ≥ 250–300 mg/dL kèm buồn nôn/khát nhiều → Hoãn buổi tập',
      'Xuất hiện vết phồng rộp, trầy xước hoặc sưng đỏ ở bàn chân',
    ],
    lifestyleTips: [
      'Đi bộ nhẹ 10–15 phút ngay sau bữa ăn chính giúp hạ đỉnh đường huyết sau ăn cực kỳ hiệu quả.',
      'Tránh tiêm Insulin vào đúng vùng cơ chuẩn bị tập cường độ cao ngay trước buổi tập; luôn mang sẵn 15g carb nhanh trong túi tập.',
    ],
    recommendedSupportExercises: [
      'rx_chr_low_impact_warmup',
      'rx_chr_seated_marching_arm',
      'rx_chr_gradual_cooldown',
    ],
    checksRequired: ['glucose', 'neuropathy', 'bp'],
  },
  {
    id: 'chr_metabolic_syndrome',
    category: 'metabolic',
    name: 'Rối loạn mỡ máu / Hội chứng chuyển hóa',
    engName: 'Dyslipidemia & Metabolic Syndrome',
    shortSummary:
      'Tập trung tối ưu tỷ lệ HDL/LDL, hạ Triglyceride và giảm mỡ nội tạng thông qua sự phối hợp bền bỉ giữa Kháng lực toàn thân + Cardio hiếu khí đều đặn.',
    requiresMedicalClearance: false,
    medicalClearanceNote:
      'Nếu đi kèm đau ngực, tăng huyết áp cao hoặc nhiều yếu tố nguy cơ tim mạch → nên kiểm tra điện tâm đồ gắng sức trước khi tập cường độ cao.',
    blockedTags: ['valsalva_heavy'],
    avoidMovements: [
      'Tránh tăng đột ngột tải nặng nếu đang dùng thuốc Statin có biểu hiện đau mỏi cơ lan tỏa bất thường',
      'Tránh nhịn thở nén bụng kéo dài khi đẩy/kéo tạ',
    ],
    fittVp: {
      warmupMinutes: 10,
      cooldownMinutes: 8,
      maxTargetRpe: 6.5,
      minRestSeconds: 60,
      repRangeGuide: '2–3 hiệp × 10–15 reps đa khớp (nhịp kiểm soát, thở đều)',
      cardioWeeklyTarget: '150–300 phút/tuần mức trung bình (RPE 4–6) để cải thiện HDL & hạ Triglyceride',
      sessionFrequency: 'Cardio 5 ngày/tuần · Kháng lực 2–3 ngày/tuần',
    },
    breathingAndPostureRules: [
      'Ưu tiên vận động liên hoàn nhóm cơ lớn (chân, lưng, ngực) kết hợp đi bộ nhanh hoặc đạp xe sau tập tạ.',
      'Theo dõi cảm giác đau cơ bất thường nếu khách đang sử dụng thuốc hạ mỡ máu nhóm Statin.',
    ],
    stopExerciseCriteria: [
      'Đau tức ngực, khó thở bất thường hoặc choáng váng trong buổi tập',
      'Đau cơ toàn thân dữ dội, yếu cơ bất thường hoặc nước tiểu sẫm màu (nghi tác dụng phụ thuốc Statin — báo bác sĩ)',
    ],
    lifestyleTips: [
      'Tăng cường chất xơ hòa tan (yến mạch, rau xanh, đậu), chất béo tốt (Omega-3) và cắt giảm đường tinh luyện – rượu bia.',
      'Duy trì tối thiểu 8.000 bước/ngày để hỗ trợ chuyển hóa lipid máu liên tục.',
    ],
    recommendedSupportExercises: [
      'rx_chr_low_impact_warmup',
      'rx_chr_seated_marching_arm',
      'rx_chr_gradual_cooldown',
    ],
    checksRequired: ['bp', 'glucose'],
  },

  // === 3. NHÓM HÔ HẤP & PHỔI ===
  {
    id: 'chr_asthma',
    category: 'respiratory',
    name: 'Hen suyễn / Hen do gắng sức (EIA)',
    engName: 'Asthma & Exercise-Induced Bronchoconstriction',
    shortSummary:
      'Đường thở dễ co thắt khi tăng cường độ đột ngột hoặc hít khí lạnh khô — chìa khóa là khởi động tăng tiến 10–15 phút, thở mũi/chúm môi và luôn mang ống xịt cắt cơn.',
    requiresMedicalClearance: false,
    medicalClearanceNote:
      'Cần khám bác sĩ Hô hấp điều chỉnh thuốc nền nếu khách lên cơn hen >2 lần/tuần hoặc thường xuyên thức giấc vì khó thở.',
    blockedTags: ['hiit_sudden'],
    avoidMovements: [
      'Tránh vào cường độ cao đột ngột ngay 5 phút đầu (tác nhân hàng đầu kích hoạt co thắt phế quản)',
      'Tránh tập chạy liên tục cường độ cao trong phòng máy lạnh quá lạnh/khô hoặc ngoài trời bụi mịn – phấn hoa cao',
      'Không tập nếu đang lên cơn hen cấp hoặc vừa phải dùng thuốc xịt cắt cơn liên tục',
    ],
    fittVp: {
      warmupMinutes: 15,
      cooldownMinutes: 10,
      maxTargetRpe: 6,
      minRestSeconds: 90,
      repRangeGuide: '2–3 hiệp × 10–15 reps kèm thở ra chúm môi rõ nhịp ở pha gắng sức',
      cardioWeeklyTarget: '150 phút/tuần chia đợt ngắn (tập 2–5 phút · nghỉ 1–2 phút) ở môi trường ấm ẩm',
      sessionFrequency: '3–5 ngày/tuần (ưu tiên tập ngắt quãng ngắn hoặc bơi ấm)',
    },
    breathingAndPostureRules: [
      'Khởi động tăng tiến 10–15 phút (tạo giai đoạn trơ sinh lý giúp giảm mạnh nguy cơ co thắt phế quản trong buổi tập).',
      'Hít vào bằng mũi để làm ấm – làm ẩm không khí, thở ra chậm bằng miệng chúm môi.',
    ],
    stopExerciseCriteria: [
      'Xuất hiện tiếng thở khò khè (Wheezing), ho khan liên tục, nặng ngực hoặc khó thở tăng dần → DỪNG NGAY, ngồi thẳng hơi cúi trước, dùng ống xịt cắt cơn theo chỉ định bác sĩ',
      'Không cải thiện sau 10–15 phút nghỉ và dùng thuốc cắt cơn → Chuyển hỗ trợ y tế ngay',
      'Quên mang theo ống xịt cắt cơn trước buổi tập → Chỉ tập vận động rất nhẹ hoặc dời buổi',
    ],
    lifestyleTips: [
      'Luôn để ống xịt cắt cơn (SABA) trong tầm tay ngay khu vực tập; hỏi bác sĩ về việc xịt dự phòng 15 phút trước tập nếu cần.',
      'Đảm bảo phòng tập sạch bụi, thông gió tốt và nhiệt độ không quá lạnh (<22°C).',
    ],
    recommendedSupportExercises: [
      'rx_chr_pursed_lip_breath',
      'rx_chr_low_impact_warmup',
      'rx_chr_seated_marching_arm',
      'rx_chr_gradual_cooldown',
    ],
    checksRequired: ['inhaler'],
  },
  {
    id: 'chr_copd',
    category: 'respiratory',
    name: 'Bệnh phổi tắc nghẽn mạn tính (COPD nhẹ–trung bình)',
    engName: 'Chronic Obstructive Pulmonary Disease (Mild–Moderate)',
    shortSummary:
      'Khí bị ứ đọng trong phổi gây hụt hơi nhanh — phác đồ tập trung thở chúm môi đẩy khí cặn, tập ngắt quãng ngắn và tăng sức bền cơ chi dưới & vai lưng.',
    requiresMedicalClearance: true,
    medicalClearanceNote:
      'BẮT BUỘC có đánh giá từ bác sĩ Hô hấp (và chỉ số SpO2 an toàn ≥ 90% khi vận động) trước khi lập giáo án.',
    blockedTags: ['hiit_sudden', 'valsalva_heavy', 'heavy_overhead', 'high_impact', 'prone_compression'],
    avoidMovements: [
      'Tránh bài nâng tay quá đầu kéo dài không tựa (làm cơ hô hấp phụ vùng vai gáy sớm kiệt sức và tăng khó thở)',
      'Cấm chạy/nhảy mạnh, HIIT liên tục hoặc nằm sấp ép lồng ngực',
    ],
    fittVp: {
      warmupMinutes: 12,
      cooldownMinutes: 10,
      maxTargetRpe: 5,
      minRestSeconds: 120,
      repRangeGuide: '1–2 hiệp × 8–12 reps, nghỉ 2 phút giữa hiệp; đồng bộ thở chúm môi mọi nhịp',
      cardioWeeklyTarget: 'Đi bộ / Đạp xe ngắt quãng 15–30 phút/buổi (tập 2–3 phút · nghỉ thở 1–2 phút)',
      sessionFrequency: '3–5 ngày/tuần · Luyện thở chúm môi hằng ngày',
    },
    breathingAndPostureRules: [
      'Duy trì tỷ lệ Hít mũi 2 giây : Thở chúm môi 4–6 giây trong mọi động tác để chống xẹp tiểu phế quản.',
      'Theo dõi thang khó thở (Borg Dyspnea 0–10): giữ trong vùng 3–4 (khó thở vừa phải, còn kiểm soát được).',
    ],
    stopExerciseCriteria: [
      'Khó thở nặng (Dyspnea ≥ 6/10), phải co kéo cơ cổ dữ dội hoặc nói không tròn 2–3 từ',
      'Môi/đầu ngón tay tái xanh, SpO2 tụt < 88% (nếu có máy đo kẹp ngón), chóng mặt hoặc tức ngực',
    ],
    lifestyleTips: [
      'Tuyệt đối tránh khói thuốc lá và không khí ô nhiễm; dùng thuốc giãn phế quản đúng lịch bác sĩ kê.',
      'Giữ tư thế ngồi hơi nghiêng trước chống khuỷu lên đùi (Tripod Position) khi cần hồi phục nhịp thở nhanh.',
    ],
    recommendedSupportExercises: [
      'rx_chr_pursed_lip_breath',
      'rx_chr_low_impact_warmup',
      'rx_chr_seated_marching_arm',
      'rx_chr_gradual_cooldown',
    ],
    checksRequired: ['inhaler', 'bp'],
  },
  {
    id: 'chr_post_pneumonia',
    category: 'respiratory',
    name: 'Giảm dung tích hô hấp / Phục hồi hậu viêm phổi',
    engName: 'Post-Pneumonia & Reduced Pulmonary Capacity',
    shortSummary:
      'Phục hồi độ giãn nở lồng ngực, cơ hoành và sức bền hiếu khí từ từ sau đợt viêm phổi hoặc nằm nghỉ dài ngày — tăng tải không quá 10%/tuần.',
    requiresMedicalClearance: false,
    medicalClearanceNote:
      'Chỉ bắt đầu tập khi đã hết sốt hoàn toàn tối thiểu 7 ngày và bác sĩ xác nhận phổi đã ổn định.',
    blockedTags: ['hiit_sudden', 'high_impact'],
    avoidMovements: [
      'Tránh tập nặng đến ngưỡng hụt hơi kiệt sức trong 4–6 tuần đầu phục hồi',
      'Không tập khi còn sốt, đau tức ngực khi hít sâu hoặc ho khạc đờm bất thường',
    ],
    fittVp: {
      warmupMinutes: 10,
      cooldownMinutes: 10,
      maxTargetRpe: 5.5,
      minRestSeconds: 90,
      repRangeGuide: '2 hiệp × 10–12 reps tải nhẹ kết hợp mở rộng lồng ngực (Thoracic Expansion)',
      cardioWeeklyTarget: 'Bắt đầu 10–15 phút/buổi đi bộ chậm, tăng dần 2–3 phút mỗi tuần (RPE 3–5)',
      sessionFrequency: '3–5 ngày/tuần · Tập thở cơ hoành mỗi ngày',
    },
    breathingAndPostureRules: [
      'Kết hợp mở lồng ngực ngang (Thoracic Mobility) và thở cơ hoành sâu để tăng thông khí đáy phổi.',
      'Lắng nghe nhịp hồi phục: sau buổi tập phải thấy khoan khoái, không mệt kiệt sức ngày hôm sau.',
    ],
    stopExerciseCriteria: [
      'Đau nhói ngực khi hít sâu, sốt trở lại hoặc khó thở bất thường',
      'Nhịp tim tăng vọt bất thường ở mức vận động nhẹ hoặc choáng váng',
    ],
    lifestyleTips: [
      'Uống đủ nước ấm, ngủ đủ 7–8 giờ và bổ sung đủ protein để cơ hô hấp và cơ tứ chi tái tạo nhanh.',
    ],
    recommendedSupportExercises: [
      'rx_chr_pursed_lip_breath',
      'rx_chr_low_impact_warmup',
      'rx_chr_seated_marching_arm',
      'rx_chr_gradual_cooldown',
    ],
    checksRequired: ['inhaler'],
  },
];

export const CHRONIC_CONDITION_MAP: Record<string, ChronicConditionItem> =
  CHRONIC_CONDITIONS_CATALOG.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<string, ChronicConditionItem>
  );
