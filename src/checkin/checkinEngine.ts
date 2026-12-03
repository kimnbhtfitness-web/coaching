import type { KNHostClient } from '../rehab/rehabView';
import type {
  CheckinSummary,
  ClientCheckinState,
  FormReviewRating,
  WeeklyCheckinEntry,
} from './types';

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export function sanitizeVideoUrl(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function detectVideoPlatform(url: string): string {
  if (!url) return 'Không có video';
  const lower = url.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'YouTube';
  if (lower.includes('drive.google.com')) return 'Google Drive';
  if (lower.includes('loom.com')) return 'Loom';
  if (lower.includes('vimeo.com')) return 'Vimeo';
  if (lower.includes('zalo') || lower.includes('zdn.vn')) return 'Zalo Video';
  return 'Link Video';
}

export function getVasMeta(vas: number): {
  label: string;
  shortLabel: string;
  guidance: string;
  hex: string;
  badgeClass: string;
  textClass: string;
} {
  const v = Math.max(0, Math.min(10, Math.round(vas)));
  if (v === 0) {
    return {
      label: '0/10 — Không đau',
      shortLabel: 'Không đau',
      guidance: 'Khớp ổn định hoàn toàn, đủ điều kiện tăng tiến tải trọng theo kế hoạch.',
      hex: '#10b981',
      badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      textClass: 'text-emerald-600 dark:text-emerald-400',
    };
  }
  if (v <= 3) {
    return {
      label: `${v}/10 — Đau nhẹ kiểm soát được`,
      shortLabel: 'Đau nhẹ',
      guidance: 'Nằm trong vùng an toàn phục hồi (≤ 3/10). Tập đúng biên độ, không vượt ngưỡng đau.',
      hex: '#14b8a6',
      badgeClass: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30',
      textClass: 'text-teal-600 dark:text-teal-400',
    };
  }
  if (v <= 6) {
    return {
      label: `${v}/10 — Đau trung bình`,
      shortLabel: 'Đau vừa',
      guidance: 'Giảm tải 15–25% hoặc thu hẹp ROM bài gây áp lực khớp; ưu tiên Isometric & kiểm soát trục.',
      hex: '#f59e0b',
      badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
      textClass: 'text-amber-600 dark:text-amber-400',
    };
  }
  return {
    label: `${v}/10 — Đau nặng / Cảnh báo đỏ`,
    shortLabel: 'Đau nặng',
    guidance: 'Ngưng bài gây đau trực tiếp, chuyển sang phục hồi thụ động / giải tỏa và đánh giá lại nguyên nhân.',
    hex: '#f43f5e',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    textClass: 'text-rose-600 dark:text-rose-400',
  };
}

export function getFormRatingMeta(rating: FormReviewRating | null): {
  label: string;
  className: string;
} {
  switch (rating) {
    case 'excellent':
      return {
        label: 'Kỹ thuật đạt chuẩn',
        className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      };
    case 'minor_fix':
      return {
        label: 'Tinh chỉnh nhẹ',
        className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
      };
    case 'needs_correction':
      return {
        label: 'Cần sửa form ngay',
        className: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
      };
    default:
      return {
        label: 'Chưa xếp loại',
        className: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30',
      };
  }
}

function buildDemoCheckins(client: KNHostClient): WeeklyCheckinEntry[] {
  const nameLower = String(client.name || '').toLowerCase();
  const baseWeight = Number(client.weight || 65);

  if (nameLower.includes('loan') || nameLower.includes('hoa') || client.id === 'c-2') {
    return [
      {
        id: 'chk-demo-loan-1',
        date: daysAgoIso(28),
        weekLabel: 'Tuần 1',
        painVas: 6,
        painRegion: 'Khớp gối phải (mặt trước)',
        painTrigger: 'Bước xuống cầu thang & đứng lên từ ghế thấp',
        sleepHours: 6.2,
        sleepQuality: 6,
        fatigueScore: 7,
        trainingAdherencePct: 80,
        nutritionAdherencePct: 75,
        weightKg: Number((baseWeight + 1.4).toFixed(1)),
        videoExercise: 'Box Squat kiểm soát trục gối',
        videoUrl: 'https://www.youtube.com/watch?v=ultWZbUMPL8',
        clientNotes: 'Xuống sâu hơn 60 độ hơi căng mặt trước gối phải, sau tập giãn cơ thấy dễ chịu hơn.',
        reviewStatus: 'reviewed',
        formRating: 'needs_correction',
        coachStrengths: 'Nhịp hạ chậm 3 giây rất tốt, giữ được cột sống trung lập.',
        coachCues: 'Gối phải hơi chụm nhẹ vào trong ở 1/3 cuối. Tuần tới đặt dây miniband quanh gối để nhắc lực đẩy gối mở theo mũi chân.',
        coachLoadAdjustment: 'Nâng ghế cao thêm 5cm (góc gối ≤ 60°), giữ 3x10 rep không đau.',
        reviewedAt: daysAgoIso(27),
      },
      {
        id: 'chk-demo-loan-2',
        date: daysAgoIso(21),
        weekLabel: 'Tuần 2',
        painVas: 5,
        painRegion: 'Khớp gối phải (mặt trước)',
        painTrigger: 'Đi bộ nhanh > 25 phút',
        sleepHours: 6.8,
        sleepQuality: 7,
        fatigueScore: 6,
        trainingAdherencePct: 88,
        nutritionAdherencePct: 82,
        weightKg: Number((baseWeight + 0.9).toFixed(1)),
        videoExercise: 'Glute Bridge 2 chân + Isometric Wall Sit',
        videoUrl: 'https://www.youtube.com/watch?v=wPM8icPu6H8',
        clientNotes: 'Sáng ngủ dậy đỡ cứng khớp hơn tuần đầu rõ rệt, xuống cầu thang còn hơi nhói nhẹ.',
        reviewStatus: 'reviewed',
        formRating: 'minor_fix',
        coachStrengths: 'Cảm nhận cơ mông tốt, không còn hiện tượng chụm gối khi đứng lên.',
        coachCues: 'Khi đẩy hông Glute Bridge nhớ thở ra và siết nhẹ bụng dưới để không ưỡn thắt lưng.',
        coachLoadAdjustment: 'Tăng Wall Sit từ 25s lên 35s x 3 hiệp, giữ biên độ không đau.',
        reviewedAt: daysAgoIso(20),
      },
      {
        id: 'chk-demo-loan-3',
        date: daysAgoIso(14),
        weekLabel: 'Tuần 3',
        painVas: 3,
        painRegion: 'Khớp gối phải',
        painTrigger: 'Chỉ hơi mỏi nhẹ khi đứng lâu buổi chiều',
        sleepHours: 7.2,
        sleepQuality: 8,
        fatigueScore: 4,
        trainingAdherencePct: 92,
        nutritionAdherencePct: 85,
        weightKg: Number((baseWeight + 0.4).toFixed(1)),
        videoExercise: 'Step-Down bục thấp 10cm',
        videoUrl: 'https://www.youtube.com/watch?v=6tLfn99dO8o',
        clientNotes: 'Đi bộ công viên 30 phút êm, không bị nhói gối như trước.',
        reviewStatus: 'reviewed',
        formRating: 'excellent',
        coachStrengths: 'Trục hông – gối – mũi chân thẳng hàng rất ổn định, hạ gót cực êm.',
        coachCues: 'Giữ tốc độ hạ 3 giây đều nhau cả 2 chân, chân phải đã cân bằng gần như chân trái.',
        coachLoadAdjustment: 'Tiến lên bục 15cm ở tuần 4, bổ sung Split Squat giữ điểm tựa nhẹ.',
        reviewedAt: daysAgoIso(13),
      },
      {
        id: 'chk-demo-loan-4',
        date: daysAgoIso(2),
        weekLabel: 'Tuần 4',
        painVas: 2,
        painRegion: 'Khớp gối phải (rất nhẹ)',
        painTrigger: 'Hầu như không đau sinh hoạt, chỉ mỏi cơ đùi sau tập',
        sleepHours: 7.5,
        sleepQuality: 8,
        fatigueScore: 4,
        trainingAdherencePct: 95,
        nutritionAdherencePct: 90,
        weightKg: Number(baseWeight.toFixed(1)),
        videoExercise: 'Split Squat có điểm tựa + Step-Down 15cm',
        videoUrl: 'https://www.youtube.com/watch?v=2C-uNgKwPLE',
        clientNotes: 'Cô đã lên xuống 2 tầng cầu thang rất nhẹ nhàng! Gửi PT xem giúp góc hạ gối bài Split Squat.',
        reviewStatus: 'pending',
        formRating: null,
        coachStrengths: '',
        coachCues: '',
        coachLoadAdjustment: '',
        reviewedAt: null,
      },
    ];
  }

  if (nameLower.includes('quân') || nameLower.includes('quan') || client.id === 'c-1') {
    return [
      {
        id: 'chk-demo-quan-1',
        date: daysAgoIso(21),
        weekLabel: 'Tuần 1',
        painVas: 4,
        painRegion: 'Cổ vai gáy phải & lưng trên',
        painTrigger: 'Ngồi laptop > 3 giờ liên tục và đẩy vai qua đầu',
        sleepHours: 6.4,
        sleepQuality: 6,
        fatigueScore: 6,
        trainingAdherencePct: 85,
        nutritionAdherencePct: 80,
        weightKg: Number((baseWeight - 0.8).toFixed(1)),
        videoExercise: 'Goblet Squat & Wall Slides',
        videoUrl: 'https://www.youtube.com/watch?v=MeIiIdhvXT4',
        clientNotes: 'Tập xong lưng trên thoáng hơn, nhưng khi giơ tay cao vẫn hơi căng cơ thang trên.',
        reviewStatus: 'reviewed',
        formRating: 'minor_fix',
        coachStrengths: 'Độ sâu Squat đạt song song, kiểm soát nhịp thở bracing ổn.',
        coachCues: 'Khi thực hiện Wall Slides hạ vai xa tai, không nhún cầu vai; thêm 2 phút lăn giãn ngực trước khi đẩy.',
        coachLoadAdjustment: 'Ưu tiên Landmine Press thay Overhead Press thẳng trục trong 2 tuần.',
        reviewedAt: daysAgoIso(20),
      },
      {
        id: 'chk-demo-quan-2',
        date: daysAgoIso(14),
        weekLabel: 'Tuần 2',
        painVas: 3,
        painRegion: 'Vai gáy phải',
        painTrigger: 'Cuối ngày làm việc căng thẳng',
        sleepHours: 7.0,
        sleepQuality: 7,
        fatigueScore: 5,
        trainingAdherencePct: 90,
        nutritionAdherencePct: 86,
        weightKg: Number((baseWeight - 0.4).toFixed(1)),
        videoExercise: 'Landmine Press 1 tay + Face Pull',
        videoUrl: 'https://www.youtube.com/watch?v=rep-qVOkqgk',
        clientNotes: 'Bài Landmine Press vai hoàn toàn êm, tăng được 2.5kg tạ nhẹ nhàng.',
        reviewStatus: 'reviewed',
        formRating: 'excellent',
        coachStrengths: 'Chuyển động xoay xương bả vai mượt, không ưỡn lưng bù trừ.',
        coachCues: 'Giữ nhịp dừng 1 giây ở điểm kéo cuối bài Face Pull để kích hoạt cơ xoay ngoài tối đa.',
        coachLoadAdjustment: 'Giữ nguyên khối lượng, tăng nhẹ 2.5kg Back Squat ở buổi thân dưới.',
        reviewedAt: daysAgoIso(13),
      },
      {
        id: 'chk-demo-quan-3',
        date: daysAgoIso(2),
        weekLabel: 'Tuần 3',
        painVas: 1,
        painRegion: 'Vai gáy (hầu như hết đau)',
        painTrigger: 'Chỉ hơi mỏi nhẹ khi thức khuya làm việc',
        sleepHours: 7.4,
        sleepQuality: 8,
        fatigueScore: 4,
        trainingAdherencePct: 95,
        nutritionAdherencePct: 88,
        weightKg: Number(baseWeight.toFixed(1)),
        videoExercise: 'Barbell Back Squat 80kg x 6 reps',
        videoUrl: 'https://www.youtube.com/watch?v=bEv6CCg2BC8',
        clientNotes: 'Vai gáy tuần này gần như hết đau hoàn toàn. PT chấm giúp độ sâu và trục lưng set 80kg cuối buổi.',
        reviewStatus: 'pending',
        formRating: null,
        coachStrengths: '',
        coachCues: '',
        coachLoadAdjustment: '',
        reviewedAt: null,
      },
    ];
  }

  return [];
}

export function ensureClientCheckinState(client: KNHostClient): ClientCheckinState {
  if (!client.checkins || typeof client.checkins !== 'object') {
    client.checkins = {
      entries: buildDemoCheckins(client),
      targetPainVas: 1,
    };
  }
  if (!Array.isArray(client.checkins.entries)) {
    client.checkins.entries = [];
  }
  if (typeof client.checkins.targetPainVas !== 'number') {
    client.checkins.targetPainVas = 1;
  }
  client.checkins.entries.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return client.checkins;
}

export function summarizeCheckins(state: ClientCheckinState): CheckinSummary {
  const entries = [...state.entries].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const totalCount = entries.length;
  const pendingCount = entries.filter((e) => e.reviewStatus === 'pending').length;
  const reviewedCount = totalCount - pendingCount;

  if (totalCount === 0) {
    return {
      totalCount: 0,
      pendingCount: 0,
      reviewedCount: 0,
      latestVas: null,
      firstVas: null,
      vasDelta: null,
      painSpikeAlert: { active: false, severity: 'none', message: '' },
      avgSleepHours: null,
      avgFatigue: null,
      avgTrainingAdherence: null,
      avgNutritionAdherence: null,
    };
  }

  const first = entries[0];
  const latest = entries[entries.length - 1];
  const prev = entries.length >= 2 ? entries[entries.length - 2] : null;
  const vasDelta = latest.painVas - first.painVas;

  let painSpikeAlert: CheckinSummary['painSpikeAlert'] = {
    active: false,
    severity: 'none',
    message: '',
  };

  if (latest.painVas >= 7) {
    painSpikeAlert = {
      active: true,
      severity: 'danger',
      message: `Cảnh báo đau cấp: VAS tuần gần nhất đạt ${latest.painVas}/10 (${latest.painRegion || 'khớp đang theo dõi'}). Cần giảm tải ngay và kiểm tra lại biên độ bài tập.`,
    };
  } else if (prev && latest.painVas - prev.painVas >= 2) {
    painSpikeAlert = {
      active: true,
      severity: 'warning',
      message: `Điểm đau tăng đột ngột +${latest.painVas - prev.painVas} điểm (từ ${prev.painVas} lên ${latest.painVas}/10). Rà soát khối lượng tập và video kỹ thuật tuần này.`,
    };
  }

  const avg = (vals: number[]) =>
    vals.length ? Number((vals.reduce((s, n) => s + n, 0) / vals.length).toFixed(1)) : null;

  return {
    totalCount,
    pendingCount,
    reviewedCount,
    latestVas: latest.painVas,
    firstVas: first.painVas,
    vasDelta,
    painSpikeAlert,
    avgSleepHours: avg(entries.map((e) => e.sleepHours)),
    avgFatigue: avg(entries.map((e) => e.fatigueScore)),
    avgTrainingAdherence: Math.round(
      entries.reduce((s, e) => s + e.trainingAdherencePct, 0) / totalCount
    ),
    avgNutritionAdherence: Math.round(
      entries.reduce((s, e) => s + e.nutritionAdherencePct, 0) / totalCount
    ),
  };
}

export function buildVasTrendSvg(entries: WeeklyCheckinEntry[]): string {
  const sorted = [...entries].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (sorted.length === 0) {
    return `
      <div class="h-56 flex flex-col items-center justify-center text-center text-xs text-zinc-500 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl p-6">
        <p class="font-semibold text-zinc-700 dark:text-zinc-300">Chưa có dữ liệu điểm đau VAS theo tuần</p>
        <p class="mt-1">Gửi check-in tuần đầu tiên để vẽ đường cong giảm đau khớp 0–10 và đối chiếu độ mỏi.</p>
      </div>
    `;
  }

  const width = 680;
  const height = 240;
  const padL = 42;
  const padR = 26;
  const padT = 22;
  const padB = 42;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;

  const yFor = (val: number) => padT + chartH - (Math.max(0, Math.min(10, val)) / 10) * chartH;
  const xFor = (idx: number) =>
    sorted.length === 1 ? padL + chartW / 2 : padL + (idx / (sorted.length - 1)) * chartW;

  const vasPts = sorted.map((e, i) => ({ x: xFor(i), y: yFor(e.painVas), entry: e }));
  const fatPts = sorted.map((e, i) => ({ x: xFor(i), y: yFor(e.fatigueScore), entry: e }));

  const vasPath = vasPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const vasArea = `${vasPath} L ${vasPts[vasPts.length - 1].x.toFixed(1)} ${(padT + chartH).toFixed(1)} L ${vasPts[0].x.toFixed(1)} ${(padT + chartH).toFixed(1)} Z`;
  const fatPath = fatPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  const y7 = yFor(7);
  const y4 = yFor(4);
  const y0 = yFor(0);

  return `
    <svg viewBox="0 0 ${width} ${height}" class="w-full h-auto select-none" role="img" aria-label="Biểu đồ điểm đau khớp VAS 0-10 theo tuần">
      <defs>
        <linearGradient id="kn-vas-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.26" />
          <stop offset="55%" stop-color="#f59e0b" stop-opacity="0.12" />
          <stop offset="100%" stop-color="#10b981" stop-opacity="0.02" />
        </linearGradient>
      </defs>

      <!-- Clinical VAS Zones -->
      <rect x="${padL}" y="${padT}" width="${chartW}" height="${(y7 - padT).toFixed(1)}" fill="#f43f5e" fill-opacity="0.06" />
      <rect x="${padL}" y="${y7.toFixed(1)}" width="${chartW}" height="${(y4 - y7).toFixed(1)}" fill="#f59e0b" fill-opacity="0.06" />
      <rect x="${padL}" y="${y4.toFixed(1)}" width="${chartW}" height="${(y0 - y4).toFixed(1)}" fill="#10b981" fill-opacity="0.06" />

      <!-- Horizontal gridlines -->
      ${[0, 2, 4, 6, 8, 10]
        .map((tick) => {
          const y = yFor(tick).toFixed(1);
          return `
            <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.12" stroke-dasharray="${tick === 0 ? '' : '3 4'}" />
            <text x="${padL - 8}" y="${(Number(y) + 3.5).toFixed(1)}" text-anchor="end" fill="currentColor" fill-opacity="0.55" font-size="10" font-family="ui-monospace, monospace">${tick}</text>
          `;
        })
        .join('')}

      <!-- Zone Labels on right edge -->
      <text x="${width - padR - 4}" y="${(padT + 12).toFixed(1)}" text-anchor="end" fill="#f43f5e" fill-opacity="0.75" font-size="9" font-weight="600">Đau nặng (7–10)</text>
      <text x="${width - padR - 4}" y="${(y7 + 12).toFixed(1)}" text-anchor="end" fill="#f59e0b" fill-opacity="0.8" font-size="9" font-weight="600">Đau vừa (4–6)</text>
      <text x="${width - padR - 4}" y="${(y0 - 6).toFixed(1)}" text-anchor="end" fill="#10b981" fill-opacity="0.85" font-size="9" font-weight="600">An toàn (0–3)</text>

      <!-- Fatigue secondary line -->
      ${
        fatPts.length >= 2
          ? `<path d="${fatPath}" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="5 4" stroke-opacity="0.8" />`
          : ''
      }

      <!-- VAS area + main curve -->
      ${vasPts.length >= 2 ? `<path d="${vasArea}" fill="url(#kn-vas-fill)" />` : ''}
      ${vasPts.length >= 2 ? `<path d="${vasPath}" fill="none" stroke="#f59e0b" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />` : ''}

      <!-- Fatigue dots -->
      ${fatPts
        .map(
          (p) =>
            `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="#38bdf8" stroke="#09090b" stroke-width="1" />`
        )
        .join('')}

      <!-- VAS nodes & labels -->
      ${vasPts
        .map((p) => {
          const meta = getVasMeta(p.entry.painVas);
          const dateShort = String(p.entry.date || '').slice(5);
          return `
            <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5.5" fill="${meta.hex}" stroke="#ffffff" stroke-width="2" />
            <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" fill="${meta.hex}" font-size="11" font-weight="700" font-family="ui-monospace, monospace">${p.entry.painVas}</text>
            <text x="${p.x.toFixed(1)}" y="${(height - 20).toFixed(1)}" text-anchor="middle" fill="currentColor" fill-opacity="0.8" font-size="10" font-weight="600">${p.entry.weekLabel}</text>
            <text x="${p.x.toFixed(1)}" y="${(height - 7).toFixed(1)}" text-anchor="middle" fill="currentColor" fill-opacity="0.45" font-size="9" font-family="ui-monospace, monospace">${dateShort}</text>
          `;
        })
        .join('')}
    </svg>
  `;
}

export function buildZaloFeedbackText(
  client: KNHostClient,
  entry: WeeklyCheckinEntry,
  coachName: string
): string {
  const vasMeta = getVasMeta(entry.painVas);
  const formMeta = getFormRatingMeta(entry.formRating);
  const lines = [
    `[PHẢN HỒI CHECK-IN TUẦN · ${entry.weekLabel.toUpperCase()} (${entry.date})]`,
    `Học viên: ${client.name}`,
    `• Điểm đau khớp (VAS): ${vasMeta.label}${entry.painRegion ? ` — Vùng: ${entry.painRegion}` : ''}`,
    `• Giấc ngủ: ${entry.sleepHours}h/đêm (${entry.sleepQuality}/10) · Độ mỏi: ${entry.fatigueScore}/10`,
    `• Tỷ lệ tuân thủ: Tập ${entry.trainingAdherencePct}% | Dinh dưỡng ${entry.nutritionAdherencePct}%`,
  ];

  if (entry.videoExercise) {
    lines.push(`• Chấm kỹ thuật (${entry.videoExercise}): ${formMeta.label}`);
  }
  if (entry.coachStrengths) {
    lines.push(`✔ Điểm làm tốt: ${entry.coachStrengths}`);
  }
  if (entry.coachCues) {
    lines.push(`✎ Điểm cần chỉnh form: ${entry.coachCues}`);
  }
  if (entry.coachLoadAdjustment) {
    lines.push(`⚡ Điều chỉnh tuần tới: ${entry.coachLoadAdjustment}`);
  }
  lines.push(`— ${coachName || 'HLV KN Smart Coaching'}`);
  return lines.join('\n');
}
