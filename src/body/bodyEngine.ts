import type { KNHostClient } from '../rehab/rehabView';
import type {
  BodyMeasurementLog,
  BodyProgressSummary,
  ClientBodyProgressState,
} from './types';

function pastDateISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildDefaultBodyProgressState(client: KNHostClient): ClientBodyProgressState {
  const w = Number(client.weight) || 60;
  const bf =
    client.bodyFat !== '' && client.bodyFat !== null && client.bodyFat !== undefined && !Number.isNaN(Number(client.bodyFat))
      ? Number(client.bodyFat)
      : client.gender === 'female'
      ? 26
      : 19;
  const isFemale = client.gender === 'female';

  const baseWaist = isFemale ? Math.round(w * 1.38) : Math.round(w * 1.15);
  const baseHip = isFemale ? Math.round(baseWaist + 20) : Math.round(baseWaist + 12);
  const baseChest = isFemale ? Math.round(baseWaist + 13) : Math.round(baseWaist + 15);
  const baseThigh = Math.round(w * 0.88);
  const baseArm = isFemale ? 26.5 : 33.0;

  const isKimLoan = client.id === 'client-kim-loan';
  const logs: BodyMeasurementLog[] = [
    {
      id: `${client.id}_bm_1`,
      date: pastDateISO(42),
      weightKg: Number((w + 1.3).toFixed(1)),
      bodyFatPct: Number((bf + 1.4).toFixed(1)),
      waistCm: Number((baseWaist + 2.5).toFixed(1)),
      hipCm: Number((baseHip + 1.2).toFixed(1)),
      chestCm: baseChest,
      thighCm: Number((baseThigh + 0.5).toFixed(1)),
      armCm: baseArm,
      note: isKimLoan ? 'Đo đầu vào trước khi bắt đầu lộ trình phục hồi gối & Gym 3 buổi/tuần.' : 'Số đo đầu vào chu kỳ huấn luyện.',
    },
    {
      id: `${client.id}_bm_2`,
      date: pastDateISO(28),
      weightKg: Number((w + 0.8).toFixed(1)),
      bodyFatPct: Number((bf + 0.9).toFixed(1)),
      waistCm: Number((baseWaist + 1.5).toFixed(1)),
      hipCm: Number((baseHip + 0.8).toFixed(1)),
      chestCm: baseChest,
      thighCm: Number((baseThigh + 0.2).toFixed(1)),
      armCm: baseArm,
      note: 'Sau 2 tuần ổn định dinh dưỡng & nhịp tập chậm.',
    },
    {
      id: `${client.id}_bm_3`,
      date: pastDateISO(14),
      weightKg: Number((w + 0.3).toFixed(1)),
      bodyFatPct: Number((bf + 0.4).toFixed(1)),
      waistCm: Number((baseWaist + 0.6).toFixed(1)),
      hipCm: Number((baseHip + 0.3).toFixed(1)),
      chestCm: baseChest,
      thighCm: baseThigh,
      armCm: Number((baseArm + 0.2).toFixed(1)),
      note: 'Vòng eo gọn dần, giữ vững sức mạnh cơ nạc.',
    },
    {
      id: `${client.id}_bm_4`,
      date: pastDateISO(0),
      weightKg: Number(w.toFixed(1)),
      bodyFatPct: Number(bf.toFixed(1)),
      waistCm: baseWaist,
      hipCm: baseHip,
      chestCm: baseChest,
      thighCm: baseThigh,
      armCm: Number((baseArm + 0.3).toFixed(1)),
      note: isKimLoan ? 'Cân nặng ổn định, giảm mỡ bụng và đùi chắc khỏe hơn.' : 'Cập nhật mới nhất.',
    },
  ];

  return {
    targetWeightKg: isKimLoan ? 50.0 : Number(Math.max(45, w - 2.0).toFixed(1)),
    targetBodyFatPct: isKimLoan ? 25.5 : Number(Math.max(12, bf - 2.5).toFixed(1)),
    targetWaistCm: Number((baseWaist - 3.5).toFixed(1)),
    logs,
    photos: [],
    compareLeftId: null,
    compareRightId: null,
    compareSliderPct: 50,
  };
}

export function ensureClientBodyProgressState(client: KNHostClient): ClientBodyProgressState {
  if (!client.bodyProgress || !Array.isArray(client.bodyProgress.logs)) {
    client.bodyProgress = buildDefaultBodyProgressState(client);
  }
  if (!Array.isArray(client.bodyProgress.photos)) {
    client.bodyProgress.photos = [];
  }
  if (typeof client.bodyProgress.compareSliderPct !== 'number') {
    client.bodyProgress.compareSliderPct = 50;
  }
  return client.bodyProgress;
}

export function getSortedLogs(logs: BodyMeasurementLog[]): BodyMeasurementLog[] {
  return [...logs].sort((a, b) => a.date.localeCompare(b.date));
}

export function computeLeanMass(weightKg: number, bodyFatPct: number | null): number | null {
  if (bodyFatPct === null || bodyFatPct <= 2 || bodyFatPct >= 65) return null;
  return Number((weightKg * (1 - bodyFatPct / 100)).toFixed(1));
}

export function summarizeBodyProgress(
  state: ClientBodyProgressState,
  heightCm: number
): BodyProgressSummary {
  const sorted = getSortedLogs(state.logs);
  if (sorted.length === 0) {
    return {
      latest: null,
      first: null,
      weightDelta: null,
      bodyFatDelta: null,
      latestLeanMassKg: null,
      leanMassDelta: null,
      waistDelta: null,
      bmi: null,
      whr: null,
      goalWeightProgressPct: null,
    };
  }

  const first = sorted[0];
  const latest = sorted[sorted.length - 1];

  const weightDelta =
    sorted.length > 1 ? Number((latest.weightKg - first.weightKg).toFixed(1)) : 0;
  const bodyFatDelta =
    sorted.length > 1 && latest.bodyFatPct !== null && first.bodyFatPct !== null
      ? Number((latest.bodyFatPct - first.bodyFatPct).toFixed(1))
      : null;

  const firstLbm = computeLeanMass(first.weightKg, first.bodyFatPct);
  const latestLeanMassKg = computeLeanMass(latest.weightKg, latest.bodyFatPct);
  const leanMassDelta =
    sorted.length > 1 && firstLbm !== null && latestLeanMassKg !== null
      ? Number((latestLeanMassKg - firstLbm).toFixed(1))
      : null;

  const waistDelta =
    sorted.length > 1 && latest.waistCm !== null && first.waistCm !== null
      ? Number((latest.waistCm - first.waistCm).toFixed(1))
      : null;

  const hMeters = heightCm > 80 ? heightCm / 100 : 1.65;
  const bmi = Number((latest.weightKg / (hMeters * hMeters)).toFixed(1));

  const whr =
    latest.waistCm && latest.hipCm && latest.hipCm > 0
      ? Number((latest.waistCm / latest.hipCm).toFixed(2))
      : null;

  let goalWeightProgressPct: number | null = null;
  if (state.targetWeightKg !== null && first.weightKg !== state.targetWeightKg) {
    const totalNeeded = state.targetWeightKg - first.weightKg;
    const achieved = latest.weightKg - first.weightKg;
    goalWeightProgressPct = Math.max(0, Math.min(100, Math.round((achieved / totalNeeded) * 100)));
  }

  return {
    latest,
    first,
    weightDelta,
    bodyFatDelta,
    latestLeanMassKg,
    leanMassDelta,
    waistDelta,
    bmi,
    whr,
    goalWeightProgressPct,
  };
}

export interface TrendSeries {
  label: string;
  color: string;
  unit: string;
  values: Array<number | null>;
}

export function buildTrendChartSvg(
  dates: string[],
  series: TrendSeries[]
): string {
  const numericPoints: number[] = [];
  for (const s of series) {
    for (const v of s.values) {
      if (typeof v === 'number' && Number.isFinite(v)) numericPoints.push(v);
    }
  }
  if (dates.length === 0 || numericPoints.length === 0) {
    return `<div class="py-10 text-center text-xs text-zinc-500">Chưa đủ dữ liệu số đo để vẽ biểu đồ xu hướng.</div>`;
  }

  const width = 680;
  const height = 220;
  const padL = 44;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const rawMin = Math.min(...numericPoints);
  const rawMax = Math.max(...numericPoints);
  const span = Math.max(2, rawMax - rawMin);
  const minY = Math.floor((rawMin - span * 0.18) * 10) / 10;
  const maxY = Math.ceil((rawMax + span * 0.18) * 10) / 10;

  const xAt = (i: number) =>
    dates.length === 1 ? padL + plotW / 2 : padL + (i / (dates.length - 1)) * plotW;
  const yAt = (v: number) => padT + plotH - ((v - minY) / Math.max(0.1, maxY - minY)) * plotH;

  // 4 horizontal gridlines
  const gridLines = [0, 0.33, 0.66, 1].map((t) => {
    const val = minY + (maxY - minY) * (1 - t);
    const y = padT + plotH * t;
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="0.12" stroke-dasharray="3 3" />
      <text x="${padL - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="currentColor" fill-opacity="0.55" font-size="10" font-family="JetBrains Mono, monospace">${val.toFixed(1)}</text>
    `;
  });

  const xLabels = dates.map((d, i) => {
    const shortDate = d.length >= 10 ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : d;
    return `<text x="${xAt(i).toFixed(1)}" y="${height - 10}" text-anchor="middle" fill="currentColor" fill-opacity="0.55" font-size="10" font-family="JetBrains Mono, monospace">${shortDate}</text>`;
  });

  const paths = series.map((s) => {
    const pts: Array<{ x: number; y: number; val: number }> = [];
    s.values.forEach((v, idx) => {
      if (typeof v === 'number' && Number.isFinite(v)) {
        pts.push({ x: xAt(idx), y: yAt(v), val: v });
      }
    });
    if (pts.length === 0) return '';
    const dAttr = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const circles = pts
      .map(
        (p) => `
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="${s.color}" stroke="#ffffff" stroke-width="1.5" />
        <text x="${p.x.toFixed(1)}" y="${(p.y - 8).toFixed(1)}" text-anchor="middle" fill="${s.color}" font-size="10" font-weight="600" font-family="JetBrains Mono, monospace">${p.val.toFixed(1)}</text>
      `
      )
      .join('');
    return `
      <path d="${dAttr}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      ${circles}
    `;
  });

  return `
    <div class="w-full overflow-x-auto text-zinc-700 dark:text-zinc-300">
      <svg viewBox="0 0 ${width} ${height}" class="w-full min-w-[460px] h-auto" role="img" aria-label="Biểu đồ xu hướng chỉ số hình thể">
        ${gridLines.join('')}
        ${xLabels.join('')}
        ${paths.join('')}
      </svg>
    </div>
  `;
}
