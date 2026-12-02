import { REGION_MAP } from '../rehab/dataRegionsAndTests';
import type { EquipmentLevel } from '../rehab/types';
import type { KNHostBridge, KNHostClient } from '../rehab/rehabView';
import {
  createDefaultConditioningState,
  generateConditioningPlan,
} from './conditioningEngine';
import {
  ATHLETE_LEVEL_META,
  GOAL_META,
  SEASON_PHASE_META,
  SPORT_CATEGORY_META,
  SPORT_PROFILES,
} from './dataSportsAndDrills';
import type {
  AthleteLevel,
  ClientConditioningState,
  ConditioningBlockKey,
  ConditioningExerciseEntry,
  ConditioningGoal,
  ConditioningSessionPlan,
  GeneratedConditioningPlan,
  SeasonPhase,
  SportCategory,
} from './types';

const BLOCK_META: Record<
  ConditioningBlockKey,
  { order: string; title: string; eng: string; purpose: string }
> = {
  ramp_prehab: {
    order: '01',
    title: 'Khởi động RAMP & Prehab đặc thù',
    eng: 'Raise · Activate · Mobilize · Potentiate',
    purpose: 'Làm nóng tuần hoàn và gia cố các nhóm gân–khớp có tỷ lệ chấn thương cao nhất của bộ môn.',
  },
  power_saq: {
    order: '02',
    title: 'Phát lực · Plyometrics · Chuyển hướng (SAQ)',
    eng: 'Speed · Agility · Quickness · Power',
    purpose: 'Tối ưu tốc độ phát lực (RFD), phản xạ bước đầu và khả năng phanh–đổi hướng sắc nét khi hệ thần kinh còn tươi.',
  },
  strength: {
    order: '03',
    title: 'Sức mạnh Chuyên biệt theo Mặt phẳng',
    eng: 'Sport-Specific & Unilateral Strength',
    purpose: 'Xây nền sức mạnh đơn chân, chống xoay cột sống và chịu lực tương ứng cơ sinh học bộ môn & giai đoạn mùa giải.',
  },
  esd: {
    order: '04',
    title: 'Điều hòa Hệ năng lượng (ESD & Polar H10)',
    eng: 'Energy System Development',
    purpose: 'Tái lập tỷ lệ làm việc : nghỉ và vùng nhịp tim thi đấu thực tế (ATP-PC, Glycolytic, Aerobic).',
  },
};

const EQUIPMENT_LABELS: Record<EquipmentLevel, string> = {
  none: 'Trọng lượng cơ thể',
  band_ball: 'Dây kháng lực / Bóng',
  gym: 'Đầy đủ phòng Gym / Tạ',
};

const uiState = {
  categoryFilter: 'all' as 'all' | SportCategory,
  activeSessionCode: 'A' as 'A' | 'B' | 'C' | 'D',
  expandedDrills: {} as Record<string, boolean>,
  clientCheckedDrills: {} as Record<string, boolean>,
};

function esc(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function ensureClientConditioningState(client: KNHostClient): ClientConditioningState {
  if (!client.conditioning) {
    client.conditioning = createDefaultConditioningState(client.wearables?.restingHr ?? null);
  }
  if (!client.conditioning.benchmarks) {
    client.conditioning.benchmarks = {
      broadJumpCm: null,
      shuttle5105Sec: null,
      squatRatioBw: null,
      enduranceNote: '',
    };
  }
  return client.conditioning;
}

function getActiveSession(plan: GeneratedConditioningPlan): ConditioningSessionPlan {
  const found = plan.sessions.find((s) => s.code === uiState.activeSessionCode);
  if (found) return found;
  uiState.activeSessionCode = plan.sessions[0]?.code || 'A';
  return plan.sessions[0];
}

function renderDrillRow(
  entry: ConditioningExerciseEntry,
  sessionCode: string,
  isClientRole: boolean
): string {
  const rowKey = `${sessionCode}_${entry.id}`;
  const isExpanded = Boolean(uiState.expandedDrills[rowKey]);
  const isChecked = Boolean(uiState.clientCheckedDrills[rowKey]);

  return `
    <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 transition-colors">
      <div class="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div class="flex items-start gap-3 min-w-0 flex-1">
          ${
            isClientRole
              ? `
            <button
              type="button"
              onclick="window.KNConditioning.toggleClientCheck('${esc(rowKey)}')"
              aria-label="Đánh dấu hoàn thành ${esc(entry.name)}"
              class="mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                isChecked
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950'
              }"
            >
              ${isChecked ? '✓' : ''}
            </button>
          `
              : ''
          }
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              ${
                entry.pairingLabel
                  ? `<span class="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0">${esc(
                      entry.pairingLabel
                    )}</span>`
                  : ''
              }
              <h5 class="text-sm font-semibold ${
                isClientRole && isChecked
                  ? 'line-through text-zinc-400 dark:text-zinc-500'
                  : 'text-zinc-900 dark:text-zinc-100'
              }">${esc(entry.name)}</h5>
              <span class="text-xs text-zinc-500 dark:text-zinc-400">${esc(entry.engName)}</span>
            </div>
            <p class="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              ${esc(entry.targetQuality)} · ${esc(EQUIPMENT_LABELS[entry.equipment])} · Cấp độ ${entry.level}/3
            </p>
            ${
              entry.hrZoneLabel
                ? `<p class="mt-1 text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">Mục tiêu tim mạch: ${esc(entry.hrZoneLabel)}${
                    entry.workRestRatio ? ` · Tỷ lệ Làm:Nghỉ ${esc(entry.workRestRatio)}` : ''
                  }</p>`
                : ''
            }
            ${
              entry.adaptationNote
                ? `<p class="mt-1.5 text-xs text-amber-700 dark:text-amber-400 font-medium">Điều chỉnh an toàn/dụng cụ: ${esc(entry.adaptationNote)}</p>`
                : ''
            }
          </div>
        </div>

        <div class="flex items-center justify-between sm:justify-end gap-4 shrink-0 border-t sm:border-t-0 border-zinc-100 dark:border-zinc-800/80 pt-2.5 sm:pt-0">
          <div class="grid grid-cols-4 gap-3 text-right font-mono tabular-nums">
            <div>
              <div class="text-[10px] uppercase tracking-wider text-zinc-400">Hiệp</div>
              <div class="text-xs font-semibold text-zinc-900 dark:text-zinc-100">${entry.sets}</div>
            </div>
            <div>
              <div class="text-[10px] uppercase tracking-wider text-zinc-400">Lần/Thời lượng</div>
              <div class="text-xs font-semibold text-zinc-900 dark:text-zinc-100">${esc(entry.reps)}</div>
            </div>
            <div>
              <div class="text-[10px] uppercase tracking-wider text-zinc-400">Nghỉ</div>
              <div class="text-xs font-semibold text-zinc-900 dark:text-zinc-100">${entry.rest}s</div>
            </div>
            <div>
              <div class="text-[10px] uppercase tracking-wider text-zinc-400">RPE</div>
              <div class="text-xs font-semibold text-emerald-600 dark:text-emerald-400">${entry.targetRpe}</div>
            </div>
          </div>

          <button
            type="button"
            onclick="window.KNConditioning.toggleDrillExpand('${esc(rowKey)}')"
            class="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            ${isExpanded ? 'Thu gọn' : 'Kỹ thuật'}
          </button>
        </div>
      </div>

      ${
        isExpanded
          ? `
        <div class="px-4 pb-4 pt-3 border-t border-zinc-100 dark:border-zinc-800/80 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div class="space-y-2">
            <div>
              <div class="font-semibold text-zinc-800 dark:text-zinc-200 mb-1">Điểm kỹ thuật chuẩn (Coaching Cues)</div>
              <ul class="space-y-1 text-zinc-600 dark:text-zinc-400 list-disc pl-4">
                ${entry.cues.map((c) => `<li>${esc(c)}</li>`).join('')}
              </ul>
            </div>
            <div>
              <div class="font-semibold text-rose-700 dark:text-rose-400 mb-1">Lỗi sai thường gặp cần tránh</div>
              <ul class="space-y-1 text-zinc-600 dark:text-zinc-400 list-disc pl-4">
                ${entry.faults.map((f) => `<li>${esc(f)}</li>`).join('')}
              </ul>
            </div>
          </div>
          <div class="space-y-2 bg-zinc-50 dark:bg-zinc-950/60 rounded-lg p-3 border border-zinc-200/70 dark:border-zinc-800/70">
            <div>
              <span class="font-semibold text-zinc-800 dark:text-zinc-200">Nhịp độ (Tempo): </span>
              <span class="font-mono tabular-nums text-zinc-600 dark:text-zinc-400">${esc(entry.tempo)}</span>
            </div>
            <div>
              <span class="font-semibold text-zinc-800 dark:text-zinc-200">Hạ cấp dễ hơn (Regression): </span>
              <span class="text-zinc-600 dark:text-zinc-400">${esc(entry.regression)}</span>
            </div>
            <div>
              <span class="font-semibold text-zinc-800 dark:text-zinc-200">Nâng cấp khó hơn (Progression): </span>
              <span class="text-zinc-600 dark:text-zinc-400">${esc(entry.progression)}</span>
            </div>
            <div class="pt-1 border-t border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500 dark:text-zinc-400">
              Cơ sở chỉ định: ${esc(entry.sourceReason)}
            </div>
          </div>
        </div>
      `
          : ''
      }
    </div>
  `;
}

function renderSessionTabsAndContent(
  plan: GeneratedConditioningPlan,
  isClientRole: boolean
): string {
  const activeSession = getActiveSession(plan);
  if (!activeSession) return '';

  const tabsHtml = plan.sessions
    .map((session) => {
      const isActive = session.code === activeSession.code;
      return `
        <button
          type="button"
          onclick="window.KNConditioning.selectSession('${session.code}')"
          class="text-left rounded-xl px-3.5 py-2.5 border transition-colors flex-1 min-w-[180px] ${
            isActive
              ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/35 ring-1 ring-emerald-500/30'
              : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/50 hover:border-zinc-300 dark:hover:border-zinc-700'
          }"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="font-display text-xs font-bold ${
              isActive ? 'text-emerald-800 dark:text-emerald-300' : 'text-zinc-900 dark:text-zinc-100'
            }">
              Buổi ${session.code} · ${esc(session.shortTitle)}
            </span>
            <span class="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 shrink-0">${esc(session.recommendedDay)}</span>
          </div>
          <div class="mt-1 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
            <span>${session.exerciseCount} bài · ~${session.estimatedMinutes} phút</span>
            <span class="truncate">${esc(session.focusTag)}</span>
          </div>
        </button>
      `;
    })
    .join('');

  const sessionBlocksHtml = (['ramp_prehab', 'power_saq', 'strength', 'esd'] as ConditioningBlockKey[])
    .map((key) => {
      const meta = BLOCK_META[key];
      const entries = activeSession.blocks[key];
      if (entries.length === 0) {
        if (key === 'esd') {
          const reason =
            plan.state.seasonPhase === 'taper'
              ? 'Tuần Tapering: Khối ESD gây tích mỏi đã được tắt chủ động để nạp đầy Glycogen và giúp hệ thần kinh tươi tỉnh nhất cho ngày thi đấu.'
              : plan.sessions.length > 1
              ? 'Khối ESD đã được tách riêng sang buổi khác trong tuần để tránh hiệu ứng nhiễu (Interference Effect) với buổi tập Sức mạnh.'
              : 'Khối ESD đang tạm giữ theo Hàng rào An toàn Chéo hiện tại.';
          return `
            <div class="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-950/30 px-4 py-3 text-xs text-zinc-500 dark:text-zinc-400">
              <strong class="text-zinc-700 dark:text-zinc-300">${meta.order}. ${meta.title}:</strong> ${esc(reason)}
            </div>
          `;
        }
        return '';
      }

      return `
        <div class="space-y-2.5">
          <div class="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 border-b border-zinc-200 dark:border-zinc-800 pb-2">
            <div class="flex items-baseline gap-2.5">
              <span class="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">${meta.order}</span>
              <h4 class="font-display text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">${meta.title}</h4>
              <span class="text-xs text-zinc-500 dark:text-zinc-400 hidden sm:inline">${meta.eng}</span>
            </div>
            <span class="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">${entries.length} bài tập</span>
          </div>
          <div class="space-y-2.5">
            ${entries.map((e) => renderDrillRow(e, activeSession.code, isClientRole)).join('')}
          </div>
        </div>
      `;
    })
    .filter(Boolean)
    .join('');

  return `
    <!-- Session Tabs -->
    <div class="flex flex-wrap gap-2.5">
      ${tabsHtml}
    </div>

    <!-- Active Session Summary Strip -->
    <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="space-y-1">
        <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h4 class="font-display text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-50">
            ${esc(activeSession.title)}
          </h4>
          <span class="font-mono text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
            ${esc(activeSession.recommendedDay)} · ${activeSession.exerciseCount} bài · ~${activeSession.estimatedMinutes} phút
          </span>
        </div>
        <p class="text-xs text-zinc-600 dark:text-zinc-400">${esc(activeSession.subtitle)}</p>
        <p class="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
          <strong class="text-zinc-700 dark:text-zinc-300">Chiến thuật thực hiện:</strong> ${esc(activeSession.sessionNote)}
        </p>
      </div>
      ${
        !isClientRole
          ? `
        <button
          type="button"
          onclick="window.KNConditioning.pushToProgram('${activeSession.code}')"
          class="px-3 py-2 rounded-xl border border-emerald-500/50 bg-white dark:bg-zinc-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          Đẩy riêng Buổi ${activeSession.code}
        </button>
      `
          : ''
      }
    </div>

    <!-- Focused 4-6 Exercise Blocks -->
    <div class="space-y-5">
      ${sessionBlocksHtml}
    </div>
  `;
}

function renderHrZoneMap(plan: GeneratedConditioningPlan): string {
  const zoneBarColors: Record<string, string> = {
    Z1: 'bg-zinc-400 dark:bg-zinc-500',
    Z2: 'bg-emerald-500',
    Z3: 'bg-teal-500',
    Z4: 'bg-amber-500',
    Z5: 'bg-rose-500',
  };

  return `
    <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-zinc-100 dark:border-zinc-800">
        <div>
          <h3 class="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
            Bản đồ Vùng Nhịp tim Polar H10 & Kiểm soát Hệ năng lượng
          </h3>
          <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            ${
              plan.useRpeOverHr
                ? 'Học viên đang dùng thuốc chẹn Beta (Beta-blocker) — Tự động ưu tiên thang RPE & Talk Test thay vì nhịp tim tuyệt đối.'
                : `Ước tính từ HRmax = ${plan.maxHr} bpm${
                    plan.state.restingHr ? ` · Nhịp tim nghỉ ${plan.state.restingHr} bpm` : ''
                  } · Ngưỡng RPE an toàn tối đa ${plan.rpeCap}/10.`
            }
          </p>
        </div>
        <div class="text-xs font-mono tabular-nums text-zinc-600 dark:text-zinc-300 shrink-0">
          ATP-PC ${plan.sport.energySystems.atpPcPct}% · Glycolytic ${plan.sport.energySystems.glycolyticPct}% · Aerobic ${plan.sport.energySystems.aerobicPct}%
        </div>
      </div>

      ${
        plan.useRpeOverHr
          ? `
        <div class="mt-3 p-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
          <strong>Lưu ý thuốc chẹn Beta:</strong> Thuốc làm giảm nhịp tim đỉnh khiến vùng BPM chuẩn không còn chính xác. Hãy bám sát ngưỡng <strong>RPE ≤ ${plan.rpeCap}/10</strong> và bài kiểm tra nói chuyện (Talk Test: nói được câu ngắn mượt mà, không hụt hơi).
        </div>
      `
          : ''
      }

      <div class="mt-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
        ${plan.hrZones
          .map(
            (z) => `
          <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100">${z.zone}</span>
                <span class="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">${esc(z.pctRange)}</span>
              </div>
              <div class="mt-1.5 h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <div class="h-full ${zoneBarColors[z.zone]} w-full"></div>
              </div>
              <div class="mt-2 font-mono tabular-nums text-sm font-bold text-zinc-900 dark:text-zinc-50">
                ${plan.useRpeOverHr ? `RPE ${z.zone === 'Z1' ? '2–3' : z.zone === 'Z2' ? '3–4' : z.zone === 'Z3' ? '5–6' : 'Giới hạn'}` : `${z.minBpm}–${z.maxBpm} bpm`}
              </div>
            </div>
            <p class="mt-1.5 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
              ${esc(z.purpose)}
            </p>
          </div>
        `
          )
          .join('')}
      </div>
    </section>
  `;
}

function renderWeeklySplit(plan: GeneratedConditioningPlan): string {
  const activeSession = getActiveSession(plan);
  const roleHeaderStyle: Record<string, string> = {
    sc_primary: 'text-emerald-700 dark:text-emerald-400',
    sc_power: 'text-amber-700 dark:text-amber-400',
    sport: 'text-zinc-800 dark:text-zinc-200',
    match_or_long: 'text-sky-700 dark:text-sky-400',
    recovery: 'text-zinc-500 dark:text-zinc-400',
  };

  return `
    <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-zinc-100 dark:border-zinc-800">
        <div>
          <h3 class="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
            Lịch Phân bổ Tải 7 Ngày (Smart Weekly Split)
          </h3>
          <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Bấm trực tiếp vào ngày S&C (Buổi A/B/C) để mở giáo án tương ứng · ${plan.state.sportDaysPerWeek} buổi ${esc(plan.sport.name)} + ${plan.sessions.length} buổi S&C / tuần.
          </p>
        </div>
        <div class="text-xs font-mono tabular-nums text-zinc-600 dark:text-zinc-300 shrink-0">
          ${esc(SEASON_PHASE_META[plan.state.seasonPhase].label)}
        </div>
      </div>

      ${
        plan.loadBalanceWarning
          ? `
        <div class="mt-4 p-3.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
          <strong>Cảnh báo Cân bằng Tải tuần:</strong> ${esc(plan.loadBalanceWarning)}
        </div>
      `
          : ''
      }

      <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
        ${plan.weeklySchedule
          .map((day) => {
            const isSelectedSc = day.sessionCode && day.sessionCode === activeSession?.code;
            if (day.sessionCode) {
              return `
                <button
                  type="button"
                  onclick="window.KNConditioning.selectSession('${day.sessionCode}')"
                  class="text-left rounded-xl border p-3 flex flex-col justify-between transition-colors ${
                    isSelectedSc
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-1 ring-emerald-500/30'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/50 hover:border-emerald-400 dark:hover:border-emerald-600'
                  }"
                >
                  <div>
                    <div class="flex items-center justify-between gap-1">
                      <span class="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">${esc(day.dayLabel)}</span>
                      <span class="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400">Buổi ${day.sessionCode}</span>
                    </div>
                    <div class="mt-1 text-xs font-bold ${roleHeaderStyle[day.role] || 'text-zinc-900 dark:text-zinc-100'}">${esc(day.title)}</div>
                  </div>
                  <p class="mt-2 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">${esc(day.detail)}</p>
                </button>
              `;
            }
            return `
              <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/50 p-3 flex flex-col justify-between">
                <div>
                  <div class="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">${esc(day.dayLabel)}</div>
                  <div class="mt-1 text-xs font-bold ${roleHeaderStyle[day.role] || 'text-zinc-900 dark:text-zinc-100'}">${esc(day.title)}</div>
                </div>
                <p class="mt-2 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">${esc(day.detail)}</p>
              </div>
            `;
          })
          .join('')}
      </div>
    </section>
  `;
}

export function renderConditioningView(bridge: KNHostBridge): string {
  const client = bridge.getActiveClient();
  const role = bridge.getRole();

  if (!client) {
    return `
      <div class="max-w-3xl mx-auto rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center">
        <h2 class="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">Chưa chọn học viên</h2>
        <p class="mt-2 text-sm text-zinc-500 dark:text-zinc-400">Hãy chọn một học viên ở thanh điều hướng trên cùng để thiết kế phác đồ Thể thao Đặc thù (S&C).</p>
      </div>
    `;
  }

  const state = ensureClientConditioningState(client);
  const plan = generateConditioningPlan(state, client.age ?? 30, client.rehab);
  const sport = plan.sport;
  const phaseMeta = SEASON_PHASE_META[state.seasonPhase];
  const filteredSports =
    uiState.categoryFilter === 'all'
      ? SPORT_PROFILES
      : SPORT_PROFILES.filter((s) => s.category === uiState.categoryFilter);

  const highRiskRegionsText = sport.highRiskRegions
    .map((r) => REGION_MAP[r]?.shortName || r)
    .join(' · ');

  const safetyBannerHtml =
    plan.crossSafetyNotes.length > 0 || plan.swappedOrFilteredNotes.length > 0
      ? `
    <section class="rounded-2xl border ${
      plan.safetyStatus === 'stop_hold'
        ? 'border-rose-300 dark:border-rose-800 bg-rose-50/90 dark:bg-rose-950/30'
        : 'border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/25'
    } p-4 sm:p-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-sm font-bold ${
            plan.safetyStatus === 'stop_hold'
              ? 'text-rose-900 dark:text-rose-200'
              : 'text-amber-900 dark:text-amber-200'
          }">
            ${
              plan.safetyStatus === 'stop_hold'
                ? 'Hàng rào An toàn Chéo — TẠM DỪNG TẢI CAO (STOP / HOLD)'
                : 'Hàng rào An toàn Chéo đang kích hoạt (Liên kết Hồ sơ Xương khớp & Bệnh mạn tính)'
            }
          </h3>
          <p class="text-xs ${
            plan.safetyStatus === 'stop_hold'
              ? 'text-rose-800 dark:text-rose-300'
              : 'text-amber-800 dark:text-amber-300'
          } mt-0.5">
            Phác đồ S&C tự động đồng bộ từ phân hệ Sàng lọc Bệnh lý · Trần cường độ RPE ≤ ${plan.rpeCap}/10 · Nghỉ tối thiểu ${plan.minRestFloor}s.
          </p>
        </div>
        ${
          role === 'coach'
            ? `
          <button
            type="button"
            onclick="setView('rehab')"
            class="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            Xem Hồ sơ Bệnh lý
          </button>
        `
            : ''
        }
      </div>

      ${
        plan.crossSafetyNotes.length > 0
          ? `
        <ul class="mt-3 space-y-1 text-xs ${
          plan.safetyStatus === 'stop_hold'
            ? 'text-rose-900 dark:text-rose-200'
            : 'text-amber-900 dark:text-amber-200'
        } list-disc pl-4">
          ${plan.crossSafetyNotes.map((n) => `<li>${esc(n)}</li>`).join('')}
        </ul>
      `
          : ''
      }

      ${
        plan.swappedOrFilteredNotes.length > 0
          ? `
        <div class="mt-3 pt-3 border-t ${
          plan.safetyStatus === 'stop_hold'
            ? 'border-rose-200 dark:border-rose-800/70'
            : 'border-amber-200 dark:border-amber-800/70'
        }">
          <div class="text-[11px] font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1">
            Bài tập đã tự động đổi / lọc an toàn (${plan.swappedOrFilteredNotes.length})
          </div>
          <ul class="space-y-1 text-xs text-zinc-700 dark:text-zinc-300 list-disc pl-4">
            ${plan.swappedOrFilteredNotes.map((n) => `<li>${esc(n)}</li>`).join('')}
          </ul>
        </div>
      `
          : ''
      }
    </section>
  `
      : '';

  // Client Read-Only View
  if (role === 'client') {
    return `
      <div class="view-enter space-y-6 pb-8">
        <div class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div class="text-xs font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Individualized Conditioning · ${esc(phaseMeta.short)}
            </div>
            <h2 class="mt-1 font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-50">
              Phác đồ Thể thao Đặc thù: ${esc(sport.name)}
            </h2>
            <p class="mt-1 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
              ${plan.sessions.length} buổi S&C/tuần · ~${plan.totalExercises} bài/buổi (~${plan.estimatedMinutes} phút) · Trần RPE ≤ ${plan.rpeCap}/10 · Bảo vệ khớp: ${esc(highRiskRegionsText)}
            </p>
          </div>
          <button
            type="button"
            onclick="window.KNConditioning.printReport()"
            class="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-700 whitespace-nowrap shrink-0"
          >
            In / Xuất PDF A4
          </button>
        </div>

        ${safetyBannerHtml}
        ${renderHrZoneMap(plan)}

        <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
          <div>
            <h3 class="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
              Chọn Buổi tập S&C Hôm nay (${plan.sessions.length} buổi chia tách khoa học)
            </h3>
            <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Mỗi buổi chỉ gồm 4–6 bài trọng tâm để giữ kỹ thuật sắc nét. Đánh dấu hoàn thành và bấm "Kỹ thuật" khi cần.
            </p>
          </div>
          ${renderSessionTabsAndContent(plan, true)}
        </section>

        ${renderWeeklySplit(plan)}
      </div>
    `;
  }

  // Coach Full Workspace View
  return `
    <div class="view-enter space-y-6 pb-10">
      <!-- Header bar -->
      <div class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div class="text-xs font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            NSCA · NASM PES · Periodized Split Conditioning
          </div>
          <h2 class="mt-1 font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            Thể thao Đặc thù (S&C) — ${esc(client.name)}
          </h2>
          <p class="mt-1 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
            Đổi bài tập theo 4 mùa giải · Tự động chia buổi 4–6 bài (~${plan.estimatedMinutes}p/buổi) tránh quá tải · Khóa an toàn Bệnh lý & Polar H10.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onclick="window.KNConditioning.printReport()"
            class="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-700 whitespace-nowrap shrink-0"
          >
            In / Xuất PDF A4
          </button>
          <button
            type="button"
            onclick="window.KNConditioning.pushToProgram()"
            class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            Đẩy ${plan.sessions.length} buổi vào Giáo án NASM OPT
          </button>
        </div>
      </div>

      ${safetyBannerHtml}

      <!-- SECTION 1: 10 SPORT PROFILES -->
      <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-zinc-800">
          <div>
            <h3 class="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
              1. Chọn Bộ môn Thể thao Đặc thù (10 môn)
            </h3>
            <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Phân tích sẵn Hệ năng lượng, Mặt phẳng chuyển động ưu thế và Nhóm khớp rủi ro cao cần Prehab.
            </p>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              onclick="window.KNConditioning.setCategoryFilter('all')"
              class="px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                uiState.categoryFilter === 'all'
                  ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-emerald-600 dark:border-emerald-600'
                  : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }"
            >
              Tất cả (10)
            </button>
            ${(Object.keys(SPORT_CATEGORY_META) as SportCategory[])
              .map(
                (cat) => `
              <button
                type="button"
                onclick="window.KNConditioning.setCategoryFilter('${cat}')"
                class="px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                  uiState.categoryFilter === cat
                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-emerald-600 dark:border-emerald-600'
                    : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }"
              >
                ${esc(SPORT_CATEGORY_META[cat].label)}
              </button>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
          ${filteredSports
            .map((sp) => {
              const active = sp.id === state.sportId;
              return `
                <button
                  type="button"
                  onclick="window.KNConditioning.selectSport('${esc(sp.id)}')"
                  class="text-left rounded-xl p-3.5 border transition-colors flex flex-col justify-between ${
                    active
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-1 ring-emerald-500/40'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }"
                >
                  <div>
                    <div class="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      ${esc(SPORT_CATEGORY_META[sp.category].label)}
                    </div>
                    <div class="mt-0.5 font-display text-sm font-bold text-zinc-900 dark:text-zinc-50">
                      ${esc(sp.name)}
                    </div>
                    <div class="mt-1 text-[11px] leading-snug text-zinc-600 dark:text-zinc-400 line-clamp-2">
                      ${esc(sp.summary)}
                    </div>
                  </div>
                  <div class="mt-3 pt-2 border-t border-zinc-200/70 dark:border-zinc-800/70">
                    <div class="flex h-1.5 w-full rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800">
                      <div style="width:${sp.energySystems.atpPcPct}%" class="bg-rose-500"></div>
                      <div style="width:${sp.energySystems.glycolyticPct}%" class="bg-amber-500"></div>
                      <div style="width:${sp.energySystems.aerobicPct}%" class="bg-emerald-500"></div>
                    </div>
                    <div class="mt-1.5 flex items-center justify-between text-[10px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      <span>ATP ${sp.energySystems.atpPcPct}%</span>
                      <span>Gly ${sp.energySystems.glycolyticPct}%</span>
                      <span>Aer ${sp.energySystems.aerobicPct}%</span>
                    </div>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>

        <!-- Selected Sport Biomechanical Summary -->
        <div class="mt-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/70 p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <div class="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Mặt phẳng & Tố chất cốt lõi
            </div>
            <div class="mt-1 font-semibold text-zinc-900 dark:text-zinc-100">${esc(sport.dominantPlanes)}</div>
            <div class="mt-1 text-zinc-600 dark:text-zinc-400">${esc(sport.keyPhysicalQualities.join(' · '))}</div>
          </div>
          <div>
            <div class="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Vùng khớp rủi ro cao (Prehab ưu tiên)
            </div>
            <div class="mt-1 font-semibold text-amber-700 dark:text-amber-400">${esc(highRiskRegionsText)}</div>
            <div class="mt-1 text-zinc-600 dark:text-zinc-400">${esc(sport.riskInjurySummary)}</div>
          </div>
          <div>
            <div class="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Bài test chuẩn tham chiếu bộ môn
            </div>
            <div class="mt-1 font-semibold text-zinc-900 dark:text-zinc-100">${esc(sport.recommendedBenchmarks.primaryTest)}</div>
            <div class="mt-1 font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
              Phong trào: ${esc(sport.recommendedBenchmarks.targetRecreational)} · Thi đấu: ${esc(sport.recommendedBenchmarks.targetCompetitive)}
            </div>
          </div>
        </div>
      </section>

      <!-- SECTION 2: ATHLETE INDIVIDUALIZATION PROFILE -->
      <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-5">
        <div class="pb-3 border-b border-zinc-100 dark:border-zinc-800">
          <h3 class="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
            2. Phân kỳ Mùa giải, Chia buổi & Thông số VĐV
          </h3>
          <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Chuyển đổi mùa giải sẽ tự động thay đổi bộ bài tập, phương thức co cơ (Ly tâm → Bùng nổ → Ít đau cơ Low-DOMS → Kích hoạt CNS) và cách chia buổi.
          </p>
        </div>

        <!-- Season Phase 4-tab bar -->
        <div class="space-y-3">
          <label class="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            Giai đoạn Mùa giải (Periodization Phase — Tự động đổi hệ thống bài tập)
          </label>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            ${(['off_season', 'pre_season', 'in_season', 'taper'] as SeasonPhase[])
              .map((ph) => {
                const m = SEASON_PHASE_META[ph];
                const active = state.seasonPhase === ph;
                return `
                  <button
                    type="button"
                    onclick="window.KNConditioning.updateField('seasonPhase', '${ph}')"
                    class="text-left rounded-xl p-3 border transition-colors ${
                      active
                        ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-1 ring-emerald-500/30'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }"
                  >
                    <div class="text-xs font-bold text-zinc-900 dark:text-zinc-100">${esc(m.label)}</div>
                    <div class="mt-1 text-[11px] leading-snug text-zinc-600 dark:text-zinc-400">${esc(m.focus)}</div>
                  </button>
                `;
              })
              .join('')}
          </div>

          <!-- Active Phase Physiology & Split Strategy Strip -->
          <div class="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <div class="text-[10px] font-mono uppercase tracking-wider text-emerald-700 dark:text-emerald-400 font-bold">
                Chiến lược chọn bài · ${esc(phaseMeta.short)}
              </div>
              <p class="mt-1 text-zinc-700 dark:text-zinc-300 leading-relaxed">${esc(plan.phaseStrategyNote)}</p>
            </div>
            <div>
              <div class="text-[10px] font-mono uppercase tracking-wider text-emerald-700 dark:text-emerald-400 font-bold">
                Kiểu co cơ & Kiểm soát DOMS
              </div>
              <p class="mt-1 text-zinc-700 dark:text-zinc-300 leading-relaxed">${esc(phaseMeta.contractionBias)}</p>
            </div>
            <div>
              <div class="text-[10px] font-mono uppercase tracking-wider text-emerald-700 dark:text-emerald-400 font-bold">
                Cấu trúc Chia buổi & ESD
              </div>
              <p class="mt-1 text-zinc-700 dark:text-zinc-300 leading-relaxed">${esc(phaseMeta.esdStrategy)}</p>
            </div>
          </div>
        </div>

        <!-- Main Controls Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label class="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Cấp độ VĐV</label>
            <select
              onchange="window.KNConditioning.updateField('level', this.value)"
              class="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            >
              ${(['recreational', 'semi_pro', 'competitive'] as AthleteLevel[])
                .map(
                  (lvl) =>
                    `<option value="${lvl}" ${state.level === lvl ? 'selected' : ''}>${esc(
                      ATHLETE_LEVEL_META[lvl].label
                    )}</option>`
                )
                .join('')}
            </select>
          </div>

          <div>
            <label class="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Mục tiêu Ưu tiên</label>
            <select
              onchange="window.KNConditioning.updateField('primaryGoal', this.value)"
              class="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            >
              ${(Object.keys(GOAL_META) as ConditioningGoal[])
                .map(
                  (g) =>
                    `<option value="${g}" ${state.primaryGoal === g ? 'selected' : ''}>${esc(
                      GOAL_META[g].label
                    )}</option>`
                )
                .join('')}
            </select>
          </div>

          <div>
            <label class="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Dụng cụ Sẵn có</label>
            <select
              onchange="window.KNConditioning.updateField('equipment', this.value)"
              class="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            >
              ${(['gym', 'band_ball', 'none'] as EquipmentLevel[])
                .map(
                  (eq) =>
                    `<option value="${eq}" ${state.equipment === eq ? 'selected' : ''}>${esc(
                      EQUIPMENT_LABELS[eq]
                    )}</option>`
                )
                .join('')}
            </select>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Buổi chơi môn/tuần</label>
              <input
                type="number"
                min="0"
                max="6"
                value="${state.sportDaysPerWeek}"
                onchange="window.KNConditioning.updateNumberField('sportDaysPerWeek', this.value)"
                class="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs font-mono tabular-nums text-zinc-900 dark:text-zinc-100"
              />
            </div>
            <div>
              <label class="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Buổi S&C/tuần</label>
              <input
                type="number"
                min="1"
                max="4"
                value="${state.scDaysPerWeek}"
                onchange="window.KNConditioning.updateNumberField('scDaysPerWeek', this.value)"
                class="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs font-mono tabular-nums text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>
        </div>

        <!-- Polar H10 & Performance Benchmarks -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-3 border-t border-zinc-100 dark:border-zinc-800">
          <div>
            <label class="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">HRmax Polar H10 (bpm)</label>
            <input
              type="number"
              min="110"
              max="220"
              placeholder="${plan.maxHr} (theo tuổi)"
              value="${state.maxHrOverride ?? ''}"
              onchange="window.KNConditioning.updateNullableNumber('maxHrOverride', this.value)"
              class="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-mono tabular-nums text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Nhịp tim nghỉ (bpm)</label>
            <input
              type="number"
              min="35"
              max="110"
              placeholder="VD: 58"
              value="${state.restingHr ?? ''}"
              onchange="window.KNConditioning.updateNullableNumber('restingHr', this.value)"
              class="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-mono tabular-nums text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Bật xa tại chỗ (cm)</label>
            <input
              type="number"
              min="80"
              max="350"
              placeholder="VD: 205"
              value="${state.benchmarks.broadJumpCm ?? ''}"
              onchange="window.KNConditioning.updateBenchmark('broadJumpCm', this.value)"
              class="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-mono tabular-nums text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Pro Agility 5-10-5 (s)</label>
            <input
              type="number"
              step="0.05"
              min="3.5"
              max="9.0"
              placeholder="VD: 4.85"
              value="${state.benchmarks.shuttle5105Sec ?? ''}"
              onchange="window.KNConditioning.updateBenchmark('shuttle5105Sec', this.value)"
              class="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-mono tabular-nums text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Squat 1RM / BW (×)</label>
            <input
              type="number"
              step="0.05"
              min="0.4"
              max="3.0"
              placeholder="VD: 1.25"
              value="${state.benchmarks.squatRatioBw ?? ''}"
              onchange="window.KNConditioning.updateBenchmark('squatRatioBw', this.value)"
              class="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-mono tabular-nums text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Ghi chú Sức bền / Giải đấu</label>
            <input
              type="text"
              placeholder="VD: Giải 21km tháng 10"
              value="${esc(state.benchmarks.enduranceNote)}"
              onchange="window.KNConditioning.updateBenchmarkText('enduranceNote', this.value)"
              class="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
          </div>
        </div>
      </section>

      <!-- SECTION 3: POLAR H10 HR ZONES -->
      ${renderHrZoneMap(plan)}

      <!-- SECTION 4: SPLIT MICROCYCLE SESSIONS (4-6 DRILLS EACH) -->
      <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-zinc-800">
          <div>
            <h3 class="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
              3. Kế hoạch Chia buổi S&C (${plan.sessions.length} buổi/tuần · 4–6 bài/buổi)
            </h3>
            <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono tabular-nums">
              Trung bình ~${plan.totalExercises} bài/buổi (~${plan.estimatedMinutes} phút) · Trần RPE ≤ ${plan.rpeCap}/10 · Nghỉ tối thiểu ${plan.minRestFloor}s
            </p>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onclick="window.KNConditioning.pushToProgram()"
              class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Đẩy toàn bộ ${plan.sessions.length} buổi vào Giáo án
            </button>
          </div>
        </div>

        ${renderSessionTabsAndContent(plan, false)}

        <!-- Sport Recovery Tips -->
        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-4 text-xs">
          <div class="font-semibold text-zinc-800 dark:text-zinc-200 mb-1.5">
            Khuyến nghị Phục hồi Chuyên biệt môn ${esc(sport.name)}
          </div>
          <ul class="space-y-1 text-zinc-600 dark:text-zinc-400 list-disc pl-4">
            ${sport.recoveryTips.map((tip) => `<li>${esc(tip)}</li>`).join('')}
          </ul>
        </div>
      </section>

      <!-- SECTION 5: SMART WEEKLY SPLIT -->
      ${renderWeeklySplit(plan)}
    </div>
  `;
}

export function buildPrintableConditioningReportHtml(
  bridge: KNHostBridge,
  client: KNHostClient,
  plan: GeneratedConditioningPlan
): string {
  const coach = bridge.getCoachProfile();
  const brand = coach.brandName || 'KN Smart Coaching OS';
  const coachName = coach.coachName || 'Huấn luyện viên S&C';
  const todayStr = new Date().toLocaleDateString('vi-VN');
  const phaseMeta = SEASON_PHASE_META[plan.state.seasonPhase];

  const sessionsHtml = plan.sessions
    .map((session) => {
      const rows = session.exercises
        .map(
          (e) => `
          <tr style="border-bottom:1px solid #e4e4e7;">
            <td style="padding:5px 7px;font-family:monospace;font-weight:700;color:#059669;white-space:nowrap;">${esc(
              e.pairingLabel || BLOCK_META[e.block].order
            )}</td>
            <td style="padding:5px 7px;font-weight:600;color:#18181b;">
              ${esc(e.name)}
              <div style="font-size:10px;font-weight:400;color:#52525b;">${esc(e.targetQuality)}${
            e.hrZoneLabel ? ` · ${esc(e.hrZoneLabel)}` : ''
          }</div>
              ${
                e.adaptationNote
                  ? `<div style="font-size:10px;color:#b45309;">* ${esc(e.adaptationNote)}</div>`
                  : ''
              }
            </td>
            <td style="padding:5px 7px;text-align:center;font-family:monospace;">${e.sets}</td>
            <td style="padding:5px 7px;text-align:center;font-family:monospace;">${esc(e.reps)}</td>
            <td style="padding:5px 7px;text-align:center;font-family:monospace;">${esc(e.tempo)}</td>
            <td style="padding:5px 7px;text-align:center;font-family:monospace;">${e.rest}s</td>
            <td style="padding:5px 7px;text-align:center;font-family:monospace;font-weight:700;">${e.targetRpe}</td>
          </tr>
        `
        )
        .join('');

      return `
        <div style="margin-top:14px;page-break-inside:avoid;">
          <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px;">
            <div style="font-size:12.5px;font-weight:800;color:#059669;">
              ${esc(session.title)} (${esc(session.recommendedDay)})
            </div>
            <div style="font-size:10.5px;font-family:monospace;color:#52525b;">
              ${session.exerciseCount} bài · ~${session.estimatedMinutes} phút · ${esc(session.focusTag)}
            </div>
          </div>
          <div style="font-size:10px;color:#52525b;margin-bottom:5px;">${esc(session.sessionNote)}</div>
          <table style="width:100%;border-collapse:collapse;font-size:10.8px;border:1px solid #d4d4d8;">
            <thead>
              <tr style="background:#f4f4f5;color:#27272a;">
                <th style="padding:5px 7px;text-align:left;width:82px;">Khối / Cặp</th>
                <th style="padding:5px 7px;text-align:left;">Bài tập & Mục tiêu</th>
                <th style="padding:5px 7px;text-align:center;width:40px;">Hiệp</th>
                <th style="padding:5px 7px;text-align:center;width:92px;">Lần / Thời lượng</th>
                <th style="padding:5px 7px;text-align:center;width:58px;">Tempo</th>
                <th style="padding:5px 7px;text-align:center;width:46px;">Nghỉ</th>
                <th style="padding:5px 7px;text-align:center;width:40px;">RPE</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
        </div>
      `;
    })
    .join('');

  return `
    <div style="font-family:'Be Vietnam Pro',sans-serif;color:#18181b;line-height:1.45;font-size:11.5px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #10b981;padding-bottom:10px;">
        <div>
          <div style="font-size:17px;font-weight:800;color:#09090b;">${esc(brand)}</div>
          <div style="font-size:11px;color:#52525b;">Phác đồ Thể thao Đặc thù Chia buổi (Periodized Split S&C · NSCA / NASM PES)</div>
        </div>
        <div style="text-align:right;font-size:11px;color:#3f3f46;">
          <div><strong>HLV:</strong> ${esc(coachName)}</div>
          <div><strong>Ngày xuất:</strong> ${esc(todayStr)}</div>
        </div>
      </div>

      <div style="margin-top:12px;display:grid;grid-template-columns:1fr 1fr;gap:10px;background:#f4f4f5;padding:10px;border-radius:8px;">
        <div>
          <div><strong>Học viên / VĐV:</strong> ${esc(client.name)} (${client.age ?? 30} tuổi)</div>
          <div><strong>Bộ môn:</strong> ${esc(plan.sport.name)} (${esc(plan.sport.engName)})</div>
          <div><strong>Giai đoạn mùa giải:</strong> ${esc(phaseMeta.label)}</div>
        </div>
        <div>
          <div><strong>Chia buổi S&C:</strong> ${plan.sessions.length} buổi/tuần (~${plan.totalExercises} bài · ~${plan.estimatedMinutes}p/buổi)</div>
          <div><strong>Polar H10 HRmax:</strong> ${plan.useRpeOverHr ? `Ưu tiên RPE ≤ ${plan.rpeCap}/10 (Beta-blocker)` : `${plan.maxHr} bpm · RPE ≤ ${plan.rpeCap}/10`}</div>
          <div><strong>Cơ chế co cơ:</strong> ${esc(phaseMeta.contractionBias)}</div>
        </div>
      </div>

      <div style="margin-top:8px;padding:7px 10px;border:1px solid #a7f3d0;background:#ecfdf5;border-radius:6px;font-size:10.5px;color:#065f46;">
        <strong>Chiến lược phân kỳ mùa giải:</strong> ${esc(plan.phaseStrategyNote)}
      </div>

      ${
        plan.crossSafetyNotes.length > 0
          ? `
        <div style="margin-top:10px;padding:8px 10px;border:1px solid #f59e0b;background:#fffbeb;border-radius:6px;font-size:10.5px;">
          <strong>Hàng rào An toàn Chéo đang áp dụng:</strong>
          <ul style="margin:4px 0 0 16px;padding:0;">
            ${plan.crossSafetyNotes.map((n) => `<li>${esc(n)}</li>`).join('')}
          </ul>
        </div>
      `
          : ''
      }

      ${sessionsHtml}

      <div style="margin-top:14px;page-break-inside:avoid;">
        <div style="font-size:12px;font-weight:700;color:#18181b;margin-bottom:4px;">Lịch phân bổ tải 7 ngày (Weekly Split)</div>
        <table style="width:100%;border-collapse:collapse;font-size:10.5px;border:1px solid #d4d4d8;">
          <tbody>
            ${plan.weeklySchedule
              .map(
                (d) => `
              <tr style="border-bottom:1px solid #e4e4e7;">
                <td style="padding:5px 8px;font-weight:700;width:72px;background:#f4f4f5;">${esc(d.dayLabel)}</td>
                <td style="padding:5px 8px;font-weight:600;width:210px;">${esc(d.title)}</td>
                <td style="padding:5px 8px;color:#3f3f46;">${esc(d.detail)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

export function createConditioningController(bridge: KNHostBridge) {
  const rerender = () => {
    bridge.saveState();
    bridge.renderMainViewport();
  };

  return {
    renderView: () => renderConditioningView(bridge),

    setCategoryFilter: (cat: 'all' | SportCategory) => {
      uiState.categoryFilter = cat;
      bridge.renderMainViewport();
    },

    selectSession: (code: 'A' | 'B' | 'C' | 'D') => {
      uiState.activeSessionCode = code;
      bridge.renderMainViewport();
    },

    selectSport: (sportId: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const state = ensureClientConditioningState(client);
      state.sportId = sportId;
      uiState.activeSessionCode = 'A';
      rerender();
    },

    updateField: (field: keyof ClientConditioningState, value: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const state = ensureClientConditioningState(client);
      (state as unknown as Record<string, unknown>)[field] = value;
      if (field === 'seasonPhase') {
        uiState.activeSessionCode = 'A';
      }
      rerender();
    },

    updateNumberField: (field: 'sportDaysPerWeek' | 'scDaysPerWeek', rawValue: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const state = ensureClientConditioningState(client);
      const parsed = Number(rawValue);
      if (!Number.isFinite(parsed)) return;
      if (field === 'sportDaysPerWeek') {
        state.sportDaysPerWeek = Math.max(0, Math.min(6, Math.round(parsed)));
      } else {
        state.scDaysPerWeek = Math.max(1, Math.min(4, Math.round(parsed)));
        uiState.activeSessionCode = 'A';
      }
      rerender();
    },

    updateNullableNumber: (field: 'maxHrOverride' | 'restingHr', rawValue: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const state = ensureClientConditioningState(client);
      const trimmed = rawValue.trim();
      if (!trimmed) {
        state[field] = null;
      } else {
        const parsed = Number(trimmed);
        if (Number.isFinite(parsed)) {
          state[field] = Math.round(parsed);
        }
      }
      rerender();
    },

    updateBenchmark: (
      field: 'broadJumpCm' | 'shuttle5105Sec' | 'squatRatioBw',
      rawValue: string
    ) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const state = ensureClientConditioningState(client);
      const trimmed = rawValue.trim();
      if (!trimmed) {
        state.benchmarks[field] = null;
      } else {
        const parsed = Number(trimmed);
        if (Number.isFinite(parsed)) {
          state.benchmarks[field] = parsed;
        }
      }
      rerender();
    },

    updateBenchmarkText: (field: 'enduranceNote', value: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const state = ensureClientConditioningState(client);
      state.benchmarks[field] = value;
      rerender();
    },

    toggleDrillExpand: (rowKey: string) => {
      uiState.expandedDrills[rowKey] = !uiState.expandedDrills[rowKey];
      bridge.renderMainViewport();
    },

    toggleClientCheck: (rowKey: string) => {
      uiState.clientCheckedDrills[rowKey] = !uiState.clientCheckedDrills[rowKey];
      bridge.renderMainViewport();
    },

    pushToProgram: (onlySessionCode?: 'A' | 'B' | 'C' | 'D') => {
      const client = bridge.getActiveClient();
      if (!client || !client.program) {
        bridge.showToast('Chưa tìm thấy giáo án của học viên.', 'error');
        return;
      }
      const state = ensureClientConditioningState(client);
      const plan = generateConditioningPlan(state, client.age ?? 30, client.rehab);

      if (plan.safetyStatus === 'stop_hold') {
        bridge.showToast(
          'Hồ sơ y tế đang ở trạng thái TẠM DỪNG (HOLD). Chỉ cho phép giữ Prehab nhẹ, chưa đẩy buổi S&C cường độ cao.',
          'warning'
        );
        return;
      }

      const sessionsToPush = onlySessionCode
        ? plan.sessions.filter((s) => s.code === onlySessionCode)
        : plan.sessions;

      const allEntries = sessionsToPush.flatMap((s) => s.exercises);
      if (allEntries.length === 0) {
        bridge.showToast('Không có bài tập phù hợp để đẩy vào giáo án.', 'warning');
        return;
      }

      // Register missing drills into host exercise library
      const hostExercises = bridge.getExercises();
      const existingIds = new Set(hostExercises.map((ex) => String(ex.id)));

      for (const entry of allEntries) {
        if (!existingIds.has(entry.id)) {
          hostExercises.push({
            id: entry.id,
            name: entry.name,
            category:
              entry.block === 'ramp_prehab'
                ? 'Khởi động & Prehab'
                : entry.block === 'power_saq'
                ? 'Phát lực & SAQ'
                : entry.block === 'esd'
                ? 'Điều hòa Tim mạch (ESD)'
                : 'Sức mạnh Chuyên biệt',
            muscleGroup: entry.targetQuality,
            equipment: EQUIPMENT_LABELS[entry.equipment],
            cues: entry.cues.join(' '),
          });
          existingIds.add(entry.id);
        }
      }

      const phaseShort = SEASON_PHASE_META[state.seasonPhase].short;

      // If pushing all split sessions, cleanly replace previous auto-pushed S&C sessions
      if (!onlySessionCode) {
        client.program.sessions = client.program.sessions.filter(
          (s) =>
            !String(s.id).startsWith('sc_session_') &&
            !String(s.name).startsWith('Buổi Thể thao S&C —') &&
            !String(s.name).startsWith('S&C Buổi ')
        );
      }

      const timestamp = Date.now();
      for (const session of sessionsToPush) {
        const sessionId = `sc_session_${plan.sport.id}_${session.code}`;
        const sessionTitle = `S&C Buổi ${session.code}: ${session.shortTitle} — ${plan.sport.name} (${phaseShort})`;
        const sessionFocus = `${session.recommendedDay} · ${session.exerciseCount} bài (~${session.estimatedMinutes}p) · ${session.focusTag} · RPE ≤ ${plan.rpeCap}`;

        const newItems = session.exercises.map((entry, idx) => ({
          uid: `sc_${timestamp}_${session.code}_${idx}_${entry.id}`,
          exerciseId: entry.id,
          sets: entry.sets,
          reps: entry.hrZoneLabel
            ? `${entry.reps} (${entry.hrZoneLabel})`
            : entry.pairingLabel
            ? `${entry.reps} · ${entry.pairingLabel}`
            : entry.reps,
          tempo: entry.tempo,
          rest: entry.rest,
          targetRpe: entry.targetRpe,
        }));

        const existingIdx = client.program.sessions.findIndex((s) => s.id === sessionId);
        if (existingIdx >= 0) {
          client.program.sessions[existingIdx] = {
            id: sessionId,
            name: sessionTitle,
            focus: sessionFocus,
            items: newItems,
          };
        } else {
          client.program.sessions.push({
            id: sessionId,
            name: sessionTitle,
            focus: sessionFocus,
            items: newItems,
          });
        }
      }

      bridge.saveState();
      bridge.showToast(
        onlySessionCode
          ? `Đã đẩy S&C Buổi ${onlySessionCode} (${allEntries.length} bài · ${phaseShort}) vào Giáo án NASM OPT.`
          : `Đã đẩy ${sessionsToPush.length} buổi S&C (${plan.sport.name} · ${phaseShort}, trung bình ${plan.totalExercises} bài/buổi) vào Giáo án NASM OPT.`,
        'success'
      );
      bridge.setView('builder');
    },

    printReport: () => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const state = ensureClientConditioningState(client);
      const plan = generateConditioningPlan(state, client.age ?? 30, client.rehab);
      const sheet = document.getElementById('print-report-sheet');
      if (!sheet) {
        bridge.showToast('Không tìm thấy khung in A4 (#print-report-sheet).', 'error');
        return;
      }
      sheet.innerHTML = buildPrintableConditioningReportHtml(bridge, client, plan);
      window.print();
    },
  };
}
