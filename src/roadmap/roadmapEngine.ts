import { SPORT_PROFILE_MAP } from '../conditioning/dataSportsAndDrills';
import { evaluateChronicModifiers } from '../rehab/rehabEngine';
import type { KNHostClient } from '../rehab/rehabView';
import type {
  ClientRoadmapState,
  RoadmapDurationMonths,
  RoadmapPhaseItem,
  RoadmapSummaryMetrics,
  RoadmapTemplateId,
} from './types';

export const ROADMAP_TEMPLATE_META: Record<
  RoadmapTemplateId,
  { id: RoadmapTemplateId; label: string; desc: string }
> = {
  rehab_to_run: {
    id: 'rehab_to_run',
    label: 'Phục hồi Khớp → Sức mạnh → Chạy bộ / Thể thao',
    desc: 'Giảm đau mô–khớp, sửa sai lệch OHSA, xây sức mạnh 1 chân và quay lại chạy bộ/thi đấu an toàn.',
  },
  fat_loss_recomp: {
    id: 'fat_loss_recomp',
    label: 'Giảm mỡ Bền vững & Tái cấu trúc Cơ thể',
    desc: 'Ổn định vận động & thói quen NEAT → Tăng khối cơ giữ chuyển hóa → Siết mỡ an toàn & duy trì.',
  },
  strength_hypertrophy: {
    id: 'strength_hypertrophy',
    label: 'Phát triển Cơ bắp & Sức mạnh Đỉnh (NASM OPT)',
    desc: 'Phân kỳ tuyến tính–sóng từ Ổn định (P1) → Sức bền cơ (P2) → Phì đại (P3) → Sức mạnh tối đa (P4).',
  },
  sport_season: {
    id: 'sport_season',
    label: 'Phân kỳ Mùa giải Thể thao Đặc thù (S&C)',
    desc: 'Off-Season xây nền → Pre-Season phát lực SAQ → In-Season duy trì → Taper đỉnh điểm giải đấu.',
  },
};

function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function inferDefaultTemplateForClient(client: KNHostClient): RoadmapTemplateId {
  const hasRehab = Boolean(client.rehab?.selectedPathologyIds?.length);
  const sportId = client.conditioning?.sportId;
  if (client.id === 'client-kim-loan' || (hasRehab && sportId === 'sport_running')) {
    return 'rehab_to_run';
  }
  if (sportId) return 'sport_season';
  if (client.goal === 'fat_loss' || client.goal === 'cut' || client.goal === 'recomp') {
    return 'fat_loss_recomp';
  }
  return 'strength_hypertrophy';
}

function splitWeeks(totalWeeks: number, count: number): Array<[number, number]> {
  const base = Math.floor(totalWeeks / count);
  const rem = totalWeeks % count;
  const ranges: Array<[number, number]> = [];
  let cursor = 1;
  for (let i = 0; i < count; i++) {
    const len = base + (i < rem ? 1 : 0);
    ranges.push([cursor, cursor + len - 1]);
    cursor += len;
  }
  return ranges;
}

export function buildRoadmapTemplate(
  client: KNHostClient,
  durationMonths: RoadmapDurationMonths,
  templateId: RoadmapTemplateId
): ClientRoadmapState {
  const totalWeeks = durationMonths * 4;
  const age = Number(client.age) || 30;
  const chronic = client.rehab?.chronic ? evaluateChronicModifiers(client.rehab.chronic) : null;
  const maxRpe = chronic ? chronic.fittVp.maxTargetRpe : age >= 60 ? 7.5 : 8.5;
  const capRpeRange = (low: number, high: number) =>
    `${Math.min(low, maxRpe).toFixed(1)}–${Math.min(high, maxRpe).toFixed(1)}`;

  const sportName = client.conditioning?.sportId
    ? SPORT_PROFILE_MAP[client.conditioning.sportId]?.name || 'Chạy bộ'
    : 'Chạy bộ / Thể thao';

  const maxHr = Math.max(120, Math.round(220 - age));
  const z2Low = Math.round(maxHr * 0.6);
  const z2High = Math.round(maxHr * 0.7);

  let overallGoal = '';
  let phases: RoadmapPhaseItem[] = [];

  if (templateId === 'rehab_to_run') {
    const w = splitWeeks(totalWeeks, 3);
    overallGoal = `Lộ trình ${durationMonths} tháng (${totalWeeks} tuần): Giảm đau & ổn định khớp → Xây sức mạnh 1 chân → Trở lại ${sportName} êm ái, bền bỉ không tái phát đau.`;
    phases = [
      {
        id: 'ph_1',
        order: 1,
        title: 'Giai đoạn 1 · Giải áp Khớp & Ổn định Nền tảng',
        subtitle: `Tuần ${w[0][0]}–${w[0][1]} · NASM OPT Giai đoạn 1 (Stabilization)`,
        startWeek: w[0][0],
        endWeek: w[0][1],
        nasmPhase: 1,
        seasonPhase: 'off_season',
        weeklyGymTarget: 3,
        weeklySportOrCardioTarget: 2,
        rpeRange: capRpeRange(5.5, 6.5),
        focusSummary:
          'Hạ kích thích mô đau (VAS ≤ 3/10), sửa đổ gối trong (Knee Valgus) bằng kích hoạt mông nhỡ–đùi trước nhịp chậm 4-2-1 và duy trì tim mạch Zone 2 không sốc khớp.',
        keyMilestones: [
          'Hoàn thành chuỗi Prehab 10 phút đầu mỗi buổi Gym (giải tỏa mô căng + kích hoạt mông nhỡ/đẳng trường)',
          `Thay thế tạm chạy tác động mạnh bằng Đạp xe / Đi bộ dốc nhẹ Zone 2 (${z2Low}–${z2High} bpm)`,
          'Kiểm soát chuẩn Box Squat nửa biên độ & Hip Hinge tạ đơn không đau mặt trong gối',
        ],
        nutritionCue:
          'Ưu tiên Đạm 1.8–1.9 g/kg chia đều 3 bữa + Collagen 10–15g kèm Vitamin C trước tập 45–60p + Omega-3 2–3g/ngày.',
        gates: [
          {
            id: 'g1_vas',
            label: 'Đau khi đi cầu thang / sinh hoạt giảm về VAS ≤ 2/10',
            metricHint: 'Không đau tăng kéo dài > 24h sau tập',
            passed: client.id === 'client-kim-loan',
          },
          {
            id: 'g1_stepdown',
            label: 'Step-Down Test kiểm soát trục gối thẳng (không đổ gối trong)',
            metricHint: '10 lần/bên êm mượt nhịp 3-1-1',
            passed: false,
          },
          {
            id: 'g1_adherence',
            label: 'Duy trì đều tối thiểu 85% số buổi Gym tuần & Zone 2',
            metricHint: '3 buổi Gym + 2 buổi tim mạch êm/tuần',
            passed: client.id === 'client-kim-loan',
          },
        ],
        status: 'active',
      },
      {
        id: 'ph_2',
        order: 2,
        title: 'Giai đoạn 2 · Sức mạnh 1 Chân & Tái làm quen Walk–Run',
        subtitle: `Tuần ${w[1][0]}–${w[1][1]} · NASM OPT Giai đoạn 2 (Strength Endurance)`,
        startWeek: w[1][0],
        endWeek: w[1][1],
        nasmPhase: 2,
        seasonPhase: 'pre_season',
        weeklyGymTarget: 3,
        weeklySportOrCardioTarget: 2,
        rpeRange: capRpeRange(6.5, 7.5),
        focusSummary:
          'Nâng tải chịu lực 1 chân (Split Squat, Step-Up, Single-Leg RDL, cơ dép Soleus) để hấp thụ phản lực tiếp đất gấp 2.5× cân nặng và bắt đầu chu kỳ Đi bộ – Chạy chậm xen kẽ.',
        keyMilestones: [
          'Tăng dần Step-Up 20–25 cm & Split Squat kiểm soát biên độ sâu hơn mà không đau',
          'Đạt ≥ 20–25 nhịp nhón gót 1 chân & giữ vững cơ dép bảo vệ gân Achilles',
          'Chạy xen kẽ Walk–Run: 3p đi bộ / 1p chạy → tiến lên 1p đi bộ / 4p chạy êm chân',
        ],
        nutritionCue:
          'Tăng thêm 1 vốc tay tinh bột dễ tiêu (khoai lang/yến mạch/chuối) 60–90p trước buổi Walk–Run; bổ sung Vitamin D3+K2 & Canxi.',
        gates: [
          {
            id: 'g2_calf',
            label: 'Nhón gót 1 chân đạt ≥ 20 nhịp đối xứng 2 bên',
            metricHint: 'Không căng đau mặt trong gối hay Achilles',
            passed: false,
          },
          {
            id: 'g2_walkrun',
            label: 'Hoàn thành 20 phút chạy êm liên tục (hoặc 4×5p) với VAS ≤ 1/10',
            metricHint: `Nhịp tim Polar H10 giữ ổn định Zone 2–3 (${z2Low}–${Math.round(maxHr * 0.8)} bpm)`,
            passed: false,
          },
          {
            id: 'g2_squat',
            label: 'Tăng tải sức mạnh thân dưới +15–20% so với Giai đoạn 1',
            metricHint: 'RPE ổn định 7/10, kỹ thuật trục gối sạch',
            passed: false,
          },
        ],
        status: 'upcoming',
      },
      {
        id: 'ph_3',
        order: 3,
        title: `Giai đoạn 3 · Bền bỉ ${sportName} 3–5 km & Sức mạnh Chống lão hóa`,
        subtitle: `Tuần ${w[2][0]}–${w[2][1]} · NASM OPT Giai đoạn 2–3 + S&C Bền bỉ`,
        startWeek: w[2][0],
        endWeek: w[2][1],
        nasmPhase: 3,
        seasonPhase: 'in_season',
        weeklyGymTarget: 3,
        weeklySportOrCardioTarget: 2,
        rpeRange: capRpeRange(7.0, 7.5),
        focusSummary:
          'Củng cố cự ly chạy liên tục 3–5 km theo quy tắc tăng tối đa 10% quãng đường/tuần, song song 3 buổi Gym duy trì sức mạnh xương–cơ và bảo vệ khớp lâu dài.',
        keyMilestones: [
          `Chạy liên tục 3–5 km đúng Zone 2–3 (${z2Low}–${Math.round(maxHr * 0.8)} bpm) với nhịp bước gọn êm`,
          'Duy trì 2 buổi Gym thân dưới–Core + 1 buổi thân trên/linh hoạt tách cách ngày chạy dài ≥ 48h',
          'Đánh giá lại OHSA, số đo cơ thể và lập kế hoạch duy trì chu kỳ 6 tháng tiếp theo',
        ],
        nutritionCue:
          'Áp dụng Carb Cycling linh hoạt theo ngày chạy vs ngày nghỉ; bù nước điện giải đầy đủ ngoài trời nóng ẩm.',
        gates: [
          {
            id: 'g3_run5k',
            label: 'Hoàn thành mục tiêu chạy êm 3–5 km không tái phát đau mặt trong gối',
            metricHint: 'Sáng hôm sau không cứng khớp, VAS = 0–1/10',
            passed: false,
          },
          {
            id: 'g3_lbm',
            label: 'Duy trì hoặc tăng khối lượng cơ nạc & ổn định tỷ lệ mỡ mục tiêu',
            metricHint: 'Đối chiếu biểu đồ Hình thể & Số đo',
            passed: false,
          },
        ],
        status: 'upcoming',
      },
    ];
  } else if (templateId === 'fat_loss_recomp') {
    const w = splitWeeks(totalWeeks, 3);
    overallGoal = `Lộ trình ${durationMonths} tháng (${totalWeeks} tuần): Giảm mỡ bền vững, bảo toàn khối cơ nạc, cải thiện vòng eo và xây thói quen NEAT lâu dài.`;
    phases = [
      {
        id: 'ph_1',
        order: 1,
        title: 'Giai đoạn 1 · Xây nền Vận động, NEAT & Thói quen Ăn uống',
        subtitle: `Tuần ${w[0][0]}–${w[0][1]} · NASM OPT Giai đoạn 1 (Stabilization)`,
        startWeek: w[0][0],
        endWeek: w[0][1],
        nasmPhase: 1,
        seasonPhase: 'off_season',
        weeklyGymTarget: 3,
        weeklySportOrCardioTarget: 2,
        rpeRange: capRpeRange(6.0, 7.0),
        focusSummary:
          'Chuẩn hóa kỹ thuật các bài nền tảng, tạo thâm hụt nhẹ 10–15% kết hợp mục tiêu 7.500–8.500 bước NEAT/ngày không gây mệt mỏi quá sức.',
        keyMilestones: [
          'Thuần thục kỹ thuật Squat, Hinge, Push, Pull nhịp 4-2-1',
          'Ổn định khẩu phần bàn tay và đủ 1.7–1.9 g Protein/kg cân nặng',
          'Ngủ tối thiểu 7 giờ/đêm & uống đủ 35–40 ml nước/kg',
        ],
        nutritionCue: 'Thâm hụt nhẹ 300–400 kcal/ngày, tăng chất xơ hòa tan ≥ 30g/ngày tạo cảm giác no tự nhiên.',
        gates: [
          { id: 'gf1_neat', label: 'Đạt trung bình ≥ 7.500 bước NEAT/ngày trong 3 tuần liên tiếp', metricHint: 'Theo dõi tại mục Thói quen & NEAT', passed: false },
          { id: 'gf1_waist', label: 'Giảm vòng eo ≥ 2–3 cm & không mất sức tạ cơ bản', metricHint: 'Đối chiếu mục Hình thể & Số đo', passed: false },
        ],
        status: 'active',
      },
      {
        id: 'ph_2',
        order: 2,
        title: 'Giai đoạn 2 · Tăng cơ Giữ Chuyển hóa & Đốt mỡ Chính',
        subtitle: `Tuần ${w[1][0]}–${w[1][1]} · NASM OPT Giai đoạn 2–3 (Strength & Hypertrophy)`,
        startWeek: w[1][0],
        endWeek: w[1][1],
        nasmPhase: 3,
        seasonPhase: 'pre_season',
        weeklyGymTarget: 4,
        weeklySportOrCardioTarget: 2,
        rpeRange: capRpeRange(7.0, 8.0),
        focusSummary:
          'Nâng tổng khối lượng kháng lực (Progressive Overload) để bảo toàn cơ nạc, kết hợp 2 buổi tim mạch Zone 2 tăng tổng tiêu hao năng lượng.',
        keyMilestones: [
          'Tăng mức tạ các bài đa khớp thêm 10–15% so với giai đoạn đầu',
          'Chèn 1 tuần Diet Break (ăn về mức TDEE) giữa giai đoạn để cân bằng hormone đói–no',
          'Hoàn thành 150–200 phút tim mạch Zone 2/tuần',
        ],
        nutritionCue: 'Giữ vững Protein cao, linh hoạt Carb Cycling (cao ngày tập chân/lưng, thấp ngày nghỉ).',
        gates: [
          { id: 'gf2_bf', label: 'Giảm tỷ lệ mỡ ≥ 2–3% trong khi khối cơ nạc ổn định/tăng', metricHint: 'Kiểm tra biểu đồ Cơ nạc (LBM)', passed: false },
          { id: 'gf2_str', label: '1RM ước tính tăng tối thiểu 10% ở bài tập nền tảng', metricHint: 'Đối chiếu mục 1RM & Kỷ lục PR', passed: false },
        ],
        status: 'upcoming',
      },
      {
        id: 'ph_3',
        order: 3,
        title: 'Giai đoạn 3 · Hoàn thiện Vóc dáng & Cố định TDEE Mới',
        subtitle: `Tuần ${w[2][0]}–${w[2][1]} · Reverse Diet & Duy trì Dài hạn`,
        startWeek: w[2][0],
        endWeek: w[2][1],
        nasmPhase: 2,
        seasonPhase: 'in_season',
        weeklyGymTarget: 3,
        weeklySportOrCardioTarget: 2,
        rpeRange: capRpeRange(6.5, 7.5),
        focusSummary:
          'Tăng dần năng lượng về mức duy trì (Reverse Dieting) để tránh tăng cân ngược (Yo-yo) và thiết lập lối sống tự chủ.',
        keyMilestones: [
          'Nâng calo dần +100 kcal/tuần về mức TDEE duy trì mà cân nặng ổn định',
          'Chụp bộ ảnh So sánh Trước–Sau & tổng kết hành trình',
        ],
        nutritionCue: 'Quy tắc 80/20 linh hoạt — giữ vững 4–5 lòng bàn tay đạm & 6 nắm đấm rau mỗi ngày.',
        gates: [
          { id: 'gf3_hold', label: 'Giữ ổn định cân nặng mục tiêu trong 4 tuần ở mức ăn duy trì', metricHint: 'Dao động < ±0.8 kg', passed: false },
        ],
        status: 'upcoming',
      },
    ];
  } else if (templateId === 'sport_season') {
    const w = splitWeeks(totalWeeks, 4);
    overallGoal = `Lộ trình Mùa giải ${sportName} (${durationMonths} tháng · ${totalWeeks} tuần): Off-Season → Pre-Season → In-Season → Tapering đỉnh cao phong độ.`;
    phases = [
      {
        id: 'ph_1',
        order: 1,
        title: 'Off-Season · Sửa lệch OHSA & Xây Sức mạnh Nền',
        subtitle: `Tuần ${w[0][0]}–${w[0][1]} · NASM OPT Giai đoạn 1–2`,
        startWeek: w[0][0],
        endWeek: w[0][1],
        nasmPhase: 2,
        seasonPhase: 'off_season',
        weeklyGymTarget: 3,
        weeklySportOrCardioTarget: 2,
        rpeRange: capRpeRange(6.5, 7.5),
        focusSummary: 'Xây sức mạnh đơn chân, chống xoay Core, gia cố gân vùng rủi ro cao và phát triển nền Aerobic Zone 2.',
        keyMilestones: [
          'Hoàn thiện độ đối xứng 2 bên hông–vai–cổ chân',
          'Tăng nền sức mạnh Squat/Hinge lên mục tiêu thể lực bộ môn',
        ],
        nutritionCue: 'Đủ năng lượng cân bằng/dư nhẹ, chú trọng đạm 1.8 g/kg & vi chất bảo vệ gân khớp.',
        gates: [
          { id: 'gs1_prehab', label: 'Không còn điểm đau gân–khớp khi chịu tải cơ bản', metricHint: 'VAS ≤ 1/10', passed: false },
          { id: 'gs1_str', label: 'Đạt chuẩn sức mạnh nền Squat/RDL theo cấp độ VĐV', metricHint: 'Ghi nhận tại Thể thao S&C', passed: false },
        ],
        status: 'active',
      },
      {
        id: 'ph_2',
        order: 2,
        title: 'Pre-Season · Chuyển hóa Phát lực, SAQ & Sức bền RSA',
        subtitle: `Tuần ${w[1][0]}–${w[1][1]} · NASM OPT Giai đoạn 4–5`,
        startWeek: w[1][0],
        endWeek: w[1][1],
        nasmPhase: 5,
        seasonPhase: 'pre_season',
        weeklyGymTarget: 3,
        weeklySportOrCardioTarget: 3,
        rpeRange: capRpeRange(7.5, 8.5),
        focusSummary: 'Tối ưu tốc độ phát lực (Plyo/Med-Ball), phanh đổi hướng (5-10-5) và ngưỡng Lactate Polar H10 Zone 4.',
        keyMilestones: [
          'Cải thiện thành tích Bật xa / 5-10-5 Pro Agility',
          'Đạt nhịp hồi phục tim mạch 60s (HRR-60s ≥ 30 bpm)',
        ],
        nutritionCue: 'Tăng Carb ngày tập nặng (5–6 g/kg), bổ sung Creatine 3–5g/ngày & điện giải đúng tỷ lệ mồ hôi.',
        gates: [
          { id: 'gs2_test', label: 'Cải thiện ≥ 5–8% chỉ số test đầu vào (Bật xa / 5-10-5 / FTP)', metricHint: 'Test lại cuối tuần Pre-Season', passed: false },
        ],
        status: 'upcoming',
      },
      {
        id: 'ph_3',
        order: 3,
        title: 'In-Season · Duy trì Sức mạnh & Phòng Chấn thương',
        subtitle: `Tuần ${w[2][0]}–${w[2][1]} · S&C Vi liều (Micro-dosing)`,
        startWeek: w[2][0],
        endWeek: w[2][1],
        nasmPhase: 2,
        seasonPhase: 'in_season',
        weeklyGymTarget: 2,
        weeklySportOrCardioTarget: 4,
        rpeRange: capRpeRange(6.5, 7.5),
        focusSummary: 'Giảm 35% khối lượng Gym, giữ 2 buổi S&C sắc nét 35–45 phút cách ngày thi đấu ≥ 48h để chân luôn tươi.',
        keyMilestones: [
          'Giữ vững sức mạnh & không chấn thương suốt lịch thi đấu',
          'Theo dõi chỉ số Readiness ≥ 70% trước mỗi trận chính',
        ],
        nutritionCue: 'Bù Carb & Điện giải chuẩn 3 mốc Trước – Trong – Sau trận.',
        gates: [
          { id: 'gs3_ready', label: 'Readiness & HRV ổn định, không có dấu hiệu quá tải gân', metricHint: 'Theo dõi tại Thiết bị đeo & Phục hồi', passed: false },
        ],
        status: 'upcoming',
      },
      {
        id: 'ph_4',
        order: 4,
        title: 'Tapering · Đỉnh cao Phong độ Trước Giải đấu',
        subtitle: `Tuần ${w[3][0]}–${w[3][1]} · Cắt 55% Volume · Giữ Độ nhạy Thần kinh`,
        startWeek: w[3][0],
        endWeek: w[3][1],
        nasmPhase: 5,
        seasonPhase: 'taper',
        weeklyGymTarget: 2,
        weeklySportOrCardioTarget: 2,
        rpeRange: capRpeRange(5.5, 6.5),
        focusSummary: 'Cắt giảm mạnh tổng khối lượng, giữ các tổ phát lực ngắn sắc nét để xóa sạch mỏi cơ trước ngày thi đấu.',
        keyMilestones: [
          'Áp dụng nạp Glycogen (Carb-Load) 24–48h trước giờ xuất phát',
          'Ngủ đủ 8–8.5 giờ/đêm & giữ tinh thần thư thái',
        ],
        nutritionCue: 'Bật chế độ Carb-Load trong Dinh dưỡng Linh hoạt 48h trước giải, giảm xơ thô & chất béo.',
        gates: [
          { id: 'gs4_peak', label: 'Cảm giác cơ thể tươi tỉnh, Readiness ≥ 80% sáng ngày thi đấu', metricHint: 'Sẵn sàng đạt kỷ lục cá nhân (PR)', passed: false },
        ],
        status: 'upcoming',
      },
    ];
  } else {
    // strength_hypertrophy
    const w = splitWeeks(totalWeeks, 4);
    overallGoal = `Lộ trình ${durationMonths} tháng (${totalWeeks} tuần): Phân kỳ chuẩn NASM OPT từ Ổn định → Sức bền cơ → Phát triển cơ bắp → Sức mạnh Đỉnh.`;
    phases = [
      {
        id: 'ph_1',
        order: 1,
        title: 'Giai đoạn 1 · Ổn định Khớp & Kỹ thuật Chuẩn (OPT P1)',
        subtitle: `Tuần ${w[0][0]}–${w[0][1]} · Tempo 4-2-1 · 12–15 reps`,
        startWeek: w[0][0],
        endWeek: w[0][1],
        nasmPhase: 1,
        seasonPhase: 'off_season',
        weeklyGymTarget: 3,
        weeklySportOrCardioTarget: 1,
        rpeRange: capRpeRange(6.0, 7.0),
        focusSummary: 'Củng cố sức bền mô liên kết, chỉnh lệch tư thế OHSA và chuẩn hóa kỹ thuật hít thở Core.',
        keyMilestones: ['Sạch kỹ thuật Squat, Hinge, Push, Pull', 'Tăng khả năng ổn định 1 chân & bả vai'],
        nutritionCue: 'Đủ đạm 1.7–1.9 g/kg, ăn đều 3–4 bữa giàu vi chất.',
        gates: [
          { id: 'gh1_form', label: 'Đạt chuẩn kỹ thuật OHSA & giữ nhịp 4-2-1 không mất trục', metricHint: 'Đánh giá bởi HLV', passed: false },
        ],
        status: 'active',
      },
      {
        id: 'ph_2',
        order: 2,
        title: 'Giai đoạn 2 · Sức bền Sức mạnh & Superset (OPT P2)',
        subtitle: `Tuần ${w[1][0]}–${w[1][1]} · 8–12 reps · Kết hợp Ổn định`,
        startWeek: w[1][0],
        endWeek: w[1][1],
        nasmPhase: 2,
        seasonPhase: 'off_season',
        weeklyGymTarget: 4,
        weeklySportOrCardioTarget: 1,
        rpeRange: capRpeRange(7.0, 7.5),
        focusSummary: 'Cầu nối nâng tải tạ đồng thời giữ độ vững khớp cho giai đoạn tăng cơ nặng.',
        keyMilestones: ['Nâng tổng Volume tuần thêm 15%', 'Tăng sức bền chịu tải Core & vai–lưng'],
        nutritionCue: 'Bổ sung Carb quanh buổi tập & Creatine 3–5g/ngày (nếu không hạn chế thận).',
        gates: [
          { id: 'gh2_vol', label: 'Tăng 1RM ước tính các bài chính ≥ 10%', metricHint: 'Kiểm tra tại 1RM & PR', passed: false },
        ],
        status: 'upcoming',
      },
      {
        id: 'ph_3',
        order: 3,
        title: 'Giai đoạn 3 · Phát triển Cơ bắp Chuyên sâu (OPT P3)',
        subtitle: `Tuần ${w[2][0]}–${w[2][1]} · 6–12 reps · Volume Tối ưu`,
        startWeek: w[2][0],
        endWeek: w[2][1],
        nasmPhase: 3,
        seasonPhase: 'pre_season',
        weeklyGymTarget: 4,
        weeklySportOrCardioTarget: 1,
        rpeRange: capRpeRange(7.5, 8.5),
        focusSummary: 'Tối đa hóa kích thích cơ học & chuyển hóa (12–18 hiệp/nhóm cơ/tuần) kết hợp Deload giữa chu kỳ.',
        keyMilestones: ['Chèn tuần Deload (-40% volume) sau mỗi 4–5 tuần nặng', 'Tăng số đo vòng cơ & khối cơ nạc LBM'],
        nutritionCue: 'Dư nhẹ +150–250 kcal/ngày với Đạm 1.8–2.0 g/kg & giấc ngủ ≥ 7.5h.',
        gates: [
          { id: 'gh3_lbm', label: 'Khối cơ nạc (LBM) tăng rõ rệt & số đo cơ cải thiện', metricHint: 'Kiểm tra tại Hình thể & Số đo', passed: false },
        ],
        status: 'upcoming',
      },
      {
        id: 'ph_4',
        order: 4,
        title: 'Giai đoạn 4 · Sức mạnh Tối đa & Phá Kỷ lục PR (OPT P4)',
        subtitle: `Tuần ${w[3][0]}–${w[3][1]} · 3–5 reps · Nghỉ sâu 2–3 phút`,
        startWeek: w[3][0],
        endWeek: w[3][1],
        nasmPhase: 4,
        seasonPhase: 'in_season',
        weeklyGymTarget: 4,
        weeklySportOrCardioTarget: 1,
        rpeRange: capRpeRange(8.0, 9.0),
        focusSummary: 'Tối ưu huy động đơn vị vận động thần kinh cơ, chinh phục kỷ lục PR mới an toàn.',
        keyMilestones: ['Test lại 1RM các bài Squat / Deadlift / Bench Press / Row'],
        nutritionCue: 'Nạp đủ Carb trước buổi tạ nặng + Magie tối ưu hồi phục thần kinh trung ương.',
        gates: [
          { id: 'gh4_pr', label: 'Thiết lập kỷ lục PR mới an toàn, không chấn thương', metricHint: 'Lưu lịch sử tại mục 1RM & PR', passed: false },
        ],
        status: 'upcoming',
      },
    ];
  }

  return {
    durationMonths,
    templateId,
    startDate: todayISO(),
    currentWeek: client.id === 'client-kim-loan' ? 3 : 2,
    overallGoal,
    phases,
  };
}

export function ensureClientRoadmapState(client: KNHostClient): ClientRoadmapState {
  if (!client.roadmap || !Array.isArray(client.roadmap.phases) || client.roadmap.phases.length === 0) {
    const defaultDuration: RoadmapDurationMonths = 6;
    const defaultTpl = inferDefaultTemplateForClient(client);
    client.roadmap = buildRoadmapTemplate(client, defaultDuration, defaultTpl);
  }
  return client.roadmap;
}

export function computeRoadmapMetrics(state: ClientRoadmapState): RoadmapSummaryMetrics {
  const totalWeeks = state.durationMonths * 4;
  const clampedWeek = Math.max(1, Math.min(totalWeeks, state.currentWeek));
  const progressPct = Math.round((clampedWeek / totalWeeks) * 100);

  let activeIdx = state.phases.findIndex((p) => p.status === 'active');
  if (activeIdx < 0) {
    activeIdx = state.phases.findIndex((p) => clampedWeek >= p.startWeek && clampedWeek <= p.endWeek);
  }
  if (activeIdx < 0) activeIdx = 0;

  const activePhase = state.phases[activeIdx];
  const passedGatesCount = activePhase.gates.filter((g) => g.passed).length;
  const totalGatesCount = activePhase.gates.length;
  const nextPhase = activeIdx + 1 < state.phases.length ? state.phases[activeIdx + 1] : null;
  const canAdvancePhase = Boolean(nextPhase) && (totalGatesCount === 0 || passedGatesCount === totalGatesCount);

  const totalGatesAll = state.phases.reduce((sum, p) => sum + p.gates.length, 0);
  const totalGatesPassedAll = state.phases.reduce(
    (sum, p) => sum + p.gates.filter((g) => g.passed).length,
    0
  );

  return {
    totalWeeks,
    progressPct,
    activePhase,
    activePhaseIndex: activeIdx,
    passedGatesCount,
    totalGatesCount,
    canAdvancePhase,
    nextPhase,
    totalGatesPassedAll,
    totalGatesAll,
  };
}
