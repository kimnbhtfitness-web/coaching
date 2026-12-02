import { SEASON_PHASE_META } from '../conditioning/dataSportsAndDrills';
import type { KNHostBridge, KNHostClient } from '../rehab/rehabView';
import {
  ROADMAP_TEMPLATE_META,
  buildRoadmapTemplate,
  computeRoadmapMetrics,
  ensureClientRoadmapState,
} from './roadmapEngine';
import type {
  ClientRoadmapState,
  RoadmapDurationMonths,
  RoadmapPhaseItem,
  RoadmapTemplateId,
} from './types';

const uiState = {
  selectedPhaseId: '' as string,
  newGateText: '',
  newGateHint: '',
};

function esc(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function statusMeta(status: RoadmapPhaseItem['status']): {
  label: string;
  textClass: string;
  frameClass: string;
} {
  if (status === 'completed') {
    return {
      label: 'Đã hoàn thành',
      textClass: 'text-emerald-600 dark:text-emerald-400',
      frameClass: 'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/40 dark:bg-emerald-950/20',
    };
  }
  if (status === 'active') {
    return {
      label: 'Đang thực hiện',
      textClass: 'text-amber-600 dark:text-amber-400',
      frameClass: 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/35 ring-1 ring-emerald-500/30',
    };
  }
  return {
    label: 'Sắp tới',
    textClass: 'text-zinc-500 dark:text-zinc-400',
    frameClass: 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/50',
  };
}

export function renderRoadmapView(bridge: KNHostBridge): string {
  const client = bridge.getActiveClient();
  const role = bridge.getRole();

  if (!client) {
    return `
      <div class="max-w-3xl mx-auto rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center">
        <h2 class="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">Chưa chọn học viên</h2>
        <p class="mt-2 text-sm text-zinc-500 dark:text-zinc-400">Hãy chọn một học viên ở thanh điều hướng trên cùng để xem Lộ trình Dài hạn 3–6–12 tháng.</p>
      </div>
    `;
  }

  const state = ensureClientRoadmapState(client);
  const metrics = computeRoadmapMetrics(state);

  const selectedPhase =
    state.phases.find((p) => p.id === uiState.selectedPhaseId) || metrics.activePhase;

  const selectedPassed = selectedPhase.gates.filter((g) => g.passed).length;
  const selectedTotal = selectedPhase.gates.length;
  const isViewingActive = selectedPhase.id === metrics.activePhase.id;

  return `
    <div class="view-enter space-y-6 pb-10">
      <!-- Header -->
      <div class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div class="text-xs font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Macrocycle Periodization · Cổng Chuyển pha (Phase Gates)
          </div>
          <h2 class="mt-1 font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            Lộ trình Dài hạn ${state.durationMonths} Tháng — ${esc(client.name)}
          </h2>
          <p class="mt-1 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-3xl">
            ${esc(state.overallGoal)}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onclick="window.KNRoadmap.printReport()"
            class="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-700 whitespace-nowrap shrink-0"
          >
            In / Xuất PDF Lộ trình A4
          </button>
          ${
            role === 'coach'
              ? `
            <button
              type="button"
              onclick="window.KNRoadmap.syncPhaseToApp('${esc(selectedPhase.id)}')"
              class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Đồng bộ Pha này sang NASM OPT & S&C
            </button>
          `
              : ''
          }
        </div>
      </div>

      <!-- Summary KPI Strip -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div class="text-xs text-zinc-500 dark:text-zinc-400">Tiến độ Thời gian</div>
          <div class="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            Tuần ${state.currentWeek}<span class="text-sm font-normal text-zinc-500">/${metrics.totalWeeks}</span>
          </div>
          <div class="mt-1.5 h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
            <div class="h-full bg-emerald-500" style="width:${metrics.progressPct}%"></div>
          </div>
        </div>

        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div class="text-xs text-zinc-500 dark:text-zinc-400">Giai đoạn Hiện tại</div>
          <div class="mt-1 font-display text-base font-bold text-zinc-900 dark:text-zinc-100 truncate">
            Pha ${metrics.activePhase.order} · OPT P${metrics.activePhase.nasmPhase}
          </div>
          <div class="mt-1 text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
            Tuần ${metrics.activePhase.startWeek}–${metrics.activePhase.endWeek} · RPE ${esc(metrics.activePhase.rpeRange)}
          </div>
        </div>

        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div class="text-xs text-zinc-500 dark:text-zinc-400">Cổng Qua pha Đang mở</div>
          <div class="mt-1 font-mono tabular-nums text-2xl font-bold ${
            metrics.canAdvancePhase ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
          }">
            ${metrics.passedGatesCount}/${metrics.totalGatesCount}
          </div>
          <div class="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            ${
              metrics.canAdvancePhase
                ? 'Đã đủ điều kiện lên giai đoạn mới'
                : 'Hoàn thiện tiêu chí để mở khóa pha tiếp'
            }
          </div>
        </div>

        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div class="text-xs text-zinc-500 dark:text-zinc-400">Tổng Cột mốc Toàn Lộ trình</div>
          <div class="mt-1 font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            ${metrics.totalGatesPassedAll}<span class="text-sm font-normal text-zinc-500">/${metrics.totalGatesAll}</span>
          </div>
          <div class="mt-1 text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
            Bắt đầu: ${esc(state.startDate)}
          </div>
        </div>
      </div>

      ${
        role === 'coach'
          ? `
        <!-- Coach Controls: Duration, Template & Current Week Slider -->
        <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <div>
              <h3 class="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Thiết lập Khung Lộ trình & Tuần Hiện tại
              </h3>
              <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Đổi khung 3–6–12 tháng hoặc mẫu phân kỳ chuẩn — tự động áp ngưỡng RPE an toàn từ hồ sơ học viên.
              </p>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${([3, 6, 12] as RoadmapDurationMonths[])
                .map(
                  (m) => `
                <button
                  type="button"
                  onclick="window.KNRoadmap.rebuild(${m}, '${esc(state.templateId)}')"
                  class="px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                    state.durationMonths === m
                      ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-emerald-600 dark:border-emerald-600'
                      : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }"
                >
                  ${m} Tháng (${m * 4} tuần)
                </button>
              `
                )
                .join('')}
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div class="lg:col-span-5">
              <label class="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Mẫu Phân kỳ Chuyên môn</label>
              <select
                onchange="window.KNRoadmap.rebuild(${state.durationMonths}, this.value)"
                class="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100"
              >
                ${(Object.keys(ROADMAP_TEMPLATE_META) as RoadmapTemplateId[])
                  .map(
                    (id) =>
                      `<option value="${id}" ${state.templateId === id ? 'selected' : ''}>${esc(
                        ROADMAP_TEMPLATE_META[id].label
                      )}</option>`
                  )
                  .join('')}
              </select>
            </div>

            <div class="lg:col-span-3">
              <label class="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Ngày bắt đầu chu kỳ</label>
              <input
                type="date"
                value="${esc(state.startDate)}"
                onchange="window.KNRoadmap.updateStartDate(this.value)"
                class="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div class="lg:col-span-4">
              <div class="flex items-center justify-between text-xs mb-1.5">
                <label class="font-semibold text-zinc-700 dark:text-zinc-300">Kéo cập nhật Tuần hiện tại</label>
                <span class="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">Tuần ${state.currentWeek} / ${metrics.totalWeeks}</span>
              </div>
              <input
                type="range"
                min="1"
                max="${metrics.totalWeeks}"
                value="${state.currentWeek}"
                onchange="window.KNRoadmap.setCurrentWeek(Number(this.value))"
                class="w-full accent-emerald-500 cursor-pointer"
              />
            </div>
          </div>
        </section>
      `
          : ''
      }

      <!-- Visual Macrocycle Timeline -->
      <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
              Bản đồ Tiến trình các Giai đoạn (Mesocycles)
            </h3>
            <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Chọn từng giai đoạn để xem trọng tâm huấn luyện, gợi ý dinh dưỡng và Cổng tiêu chí chuyển pha.
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-${state.phases.length === 4 ? '4' : '3'} gap-3">
          ${state.phases
            .map((ph) => {
              const st = statusMeta(ph.status);
              const isSelected = ph.id === selectedPhase.id;
              const passed = ph.gates.filter((g) => g.passed).length;
              return `
                <button
                  type="button"
                  onclick="window.KNRoadmap.selectPhase('${esc(ph.id)}')"
                  class="text-left rounded-xl p-4 border transition-all flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/35 ring-1 ring-emerald-500/40'
                      : st.frameClass + ' hover:border-zinc-400 dark:hover:border-zinc-600'
                  }"
                >
                  <div>
                    <div class="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                      <span class="font-bold text-zinc-700 dark:text-zinc-300">Tuần ${ph.startWeek}–${ph.endWeek}</span>
                      <span class="font-sans font-semibold ${st.textClass}">${st.label}</span>
                    </div>
                    <h4 class="mt-1.5 font-display text-sm font-bold text-zinc-900 dark:text-zinc-50">
                      ${esc(ph.title)}
                    </h4>
                    <p class="mt-1 text-[11px] text-zinc-600 dark:text-zinc-400">
                      OPT Giai đoạn ${ph.nasmPhase} · ${esc(SEASON_PHASE_META[ph.seasonPhase].short)} · RPE ${esc(ph.rpeRange)}
                    </p>
                  </div>
                  <div class="pt-2 border-t border-zinc-200/70 dark:border-zinc-800/80 flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span class="text-zinc-500 dark:text-zinc-400">${ph.weeklyGymTarget} Gym + ${ph.weeklySportOrCardioTarget} Môn/Cardio</span>
                    <span class="font-semibold ${
                      passed === ph.gates.length && ph.gates.length > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-zinc-700 dark:text-zinc-300'
                    }">Cổng ${passed}/${ph.gates.length}</span>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      </section>

      <!-- Selected Phase Details + Phase Gate Checklist -->
      <section class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- Left: Phase Blueprint -->
        <div class="lg:col-span-7 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <div>
              <div class="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                ${esc(selectedPhase.subtitle)}
              </div>
              <h3 class="mt-0.5 font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
                ${esc(selectedPhase.title)}
              </h3>
            </div>
            <span class="text-xs font-mono tabular-nums text-zinc-600 dark:text-zinc-300 shrink-0">
              RPE ${esc(selectedPhase.rpeRange)} · ${selectedPhase.weeklyGymTarget} Gym + ${selectedPhase.weeklySportOrCardioTarget} Cardio/Môn
            </span>
          </div>

          <p class="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
            ${esc(selectedPhase.focusSummary)}
          </p>

          <div>
            <h4 class="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-2">
              Trọng tâm Thực thi trong Giai đoạn
            </h4>
            <ul class="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300 list-disc pl-4">
              ${selectedPhase.keyMilestones.map((m) => `<li>${esc(m)}</li>`).join('')}
            </ul>
          </div>

          <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3.5 text-xs">
            <div class="font-semibold text-emerald-700 dark:text-emerald-400 mb-1">Chiến lược Dinh dưỡng & Vi chất đồng bộ</div>
            <p class="text-zinc-700 dark:text-zinc-300 leading-relaxed">${esc(selectedPhase.nutritionCue)}</p>
          </div>
        </div>

        <!-- Right: Phase Gate Checklist & Unlock Button -->
        <div class="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
          <div class="flex items-center justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <div>
              <h3 class="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
                Cổng Tiêu chí Qua pha (Phase Gate)
              </h3>
              <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Đạt đủ tiêu chí giúp đảm bảo an toàn mô–khớp trước khi nâng tải giai đoạn tiếp theo.
              </p>
            </div>
            <span class="font-mono tabular-nums text-sm font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
              ${selectedPassed}/${selectedTotal}
            </span>
          </div>

          <div class="space-y-2.5">
            ${selectedPhase.gates
              .map(
                (gate) => `
              <div class="rounded-xl border ${
                gate.passed
                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/50'
              } p-3 flex items-start justify-between gap-2.5">
                <div class="flex items-start gap-2.5 min-w-0 flex-1">
                  <button
                    type="button"
                    ${role === 'coach' ? `onclick="window.KNRoadmap.toggleGate('${esc(selectedPhase.id)}', '${esc(gate.id)}')"` : 'disabled'}
                    class="mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 text-xs transition-colors ${
                      gate.passed
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900'
                    }"
                  >
                    ${gate.passed ? '✓' : ''}
                  </button>
                  <div class="min-w-0">
                    <div class="text-xs font-semibold ${
                      gate.passed ? 'text-emerald-800 dark:text-emerald-300' : 'text-zinc-900 dark:text-zinc-100'
                    }">${esc(gate.label)}</div>
                    <div class="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">${esc(gate.metricHint)}</div>
                  </div>
                </div>
                ${
                  role === 'coach'
                    ? `
                  <button
                    type="button"
                    onclick="window.KNRoadmap.removeGate('${esc(selectedPhase.id)}', '${esc(gate.id)}')"
                    class="text-xs text-zinc-400 hover:text-rose-500 px-1 shrink-0"
                    title="Xóa tiêu chí"
                  >×</button>
                `
                    : ''
                }
              </div>
            `
              )
              .join('')}
          </div>

          ${
            role === 'coach'
              ? `
            <!-- Add Custom Gate Criterion -->
            <form onsubmit="window.KNRoadmap.addGate(event, '${esc(selectedPhase.id)}')" class="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
              <input
                id="rm-new-gate-label"
                type="text"
                required
                placeholder="Thêm tiêu chí qua pha mới (VD: Chạy 3km không đau gối)..."
                class="w-full h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100"
              />
              <div class="flex gap-2">
                <input
                  id="rm-new-gate-hint"
                  type="text"
                  placeholder="Gợi ý đo lường (tùy chọn)..."
                  class="flex-1 h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100"
                />
                <button
                  type="submit"
                  class="px-3 h-9 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-200 whitespace-nowrap shrink-0"
                >
                  + Tiêu chí
                </button>
              </div>
            </form>

            ${
              isViewingActive && metrics.nextPhase
                ? `
              <div class="pt-2">
                <button
                  type="button"
                  onclick="window.KNRoadmap.advanceToNextPhase()"
                  class="w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors ${
                    metrics.canAdvancePhase
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'border border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/50'
                  }"
                >
                  ${
                    metrics.canAdvancePhase
                      ? `Mở khóa & Chuyển sang Pha ${metrics.nextPhase.order} (${esc(metrics.nextPhase.title.split('·')[1] || metrics.nextPhase.title)})`
                      : `Chưa đủ cổng (${metrics.passedGatesCount}/${metrics.totalGatesCount}) — Bấm nếu HLV chủ động lên Pha ${metrics.nextPhase.order}`
                  }
                </button>
              </div>
            `
                : ''
            }
          `
              : ''
          }
        </div>
      </section>
    </div>
  `;
}

function buildPrintableRoadmapHtml(
  bridge: KNHostBridge,
  client: KNHostClient,
  state: ClientRoadmapState
): string {
  const coach = bridge.getCoachProfile();
  const brand = coach.brandName || 'KN Smart Coaching OS';
  const coachName = coach.coachName || 'Huấn luyện viên Cá nhân';
  const todayStr = new Date().toLocaleDateString('vi-VN');

  return `
    <div style="font-family:'Be Vietnam Pro',sans-serif;color:#18181b;line-height:1.45;font-size:11px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #10b981;padding-bottom:8px;">
        <div>
          <div style="font-size:17px;font-weight:800;color:#09090b;">${esc(brand)}</div>
          <div style="font-size:11px;color:#52525b;">Lộ trình Huấn luyện Dài hạn ${state.durationMonths} Tháng & Cổng Chuyển pha</div>
        </div>
        <div style="text-align:right;font-size:10.5px;color:#3f3f46;">
          <div><strong>HLV:</strong> ${esc(coachName)}</div>
          <div><strong>Ngày xuất:</strong> ${esc(todayStr)}</div>
        </div>
      </div>

      <div style="margin-top:10px;background:#f4f4f5;padding:10px;border-radius:8px;">
        <div><strong>Học viên:</strong> ${esc(client.name)} (${client.age ?? 30} tuổi · ${client.height ?? 165} cm · ${client.weight ?? 60} kg)</div>
        <div><strong>Tiến độ:</strong> Tuần ${state.currentWeek} / ${state.durationMonths * 4} · Bắt đầu ${esc(state.startDate)}</div>
        <div><strong>Mục tiêu tổng thể:</strong> ${esc(state.overallGoal)}</div>
      </div>

      ${state.phases
        .map(
          (ph) => `
        <div style="margin-top:12px;border:1px solid #d4d4d8;border-radius:8px;padding:10px;">
          <div style="display:flex;justify-content:space-between;align-items:baseline;">
            <strong style="font-size:12.5px;color:#059669;">${esc(ph.title)}</strong>
            <span style="font-family:monospace;font-size:10.5px;">Tuần ${ph.startWeek}–${ph.endWeek} · OPT P${ph.nasmPhase} · RPE ${esc(ph.rpeRange)}</span>
          </div>
          <p style="margin:4px 0 6px;color:#27272a;">${esc(ph.focusSummary)}</p>
          <div style="font-size:10.5px;"><strong>Trọng tâm thực thi:</strong></div>
          <ul style="margin:2px 0 6px 16px;padding:0;">
            ${ph.keyMilestones.map((m) => `<li>${esc(m)}</li>`).join('')}
          </ul>
          <div style="font-size:10.5px;margin-bottom:6px;"><strong>Dinh dưỡng đồng bộ:</strong> ${esc(ph.nutritionCue)}</div>
          <div style="font-size:10.5px;"><strong>Cổng Tiêu chí Qua pha:</strong></div>
          <ul style="margin:2px 0 0 16px;padding:0;">
            ${ph.gates.map((g) => `<li>[${g.passed ? 'ĐẠT' : 'CHƯA'}] ${esc(g.label)} (${esc(g.metricHint)})</li>`).join('')}
          </ul>
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

export function createRoadmapController(bridge: KNHostBridge) {
  const rerender = () => {
    bridge.saveState();
    bridge.renderMainViewport();
  };

  return {
    renderView: () => renderRoadmapView(bridge),

    selectPhase: (phaseId: string) => {
      uiState.selectedPhaseId = phaseId;
      bridge.renderMainViewport();
    },

    rebuild: (durationMonths: RoadmapDurationMonths, templateId: RoadmapTemplateId) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      client.roadmap = buildRoadmapTemplate(client, durationMonths, templateId);
      uiState.selectedPhaseId = client.roadmap.phases[0]?.id || '';
      bridge.showToast(`Đã tạo lộ trình ${durationMonths} tháng theo mẫu "${ROADMAP_TEMPLATE_META[templateId].label}".`, 'success');
      rerender();
    },

    updateStartDate: (dateStr: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientRoadmapState(client);
      st.startDate = dateStr;
      rerender();
    },

    setCurrentWeek: (week: number) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientRoadmapState(client);
      const total = st.durationMonths * 4;
      st.currentWeek = Math.max(1, Math.min(total, Math.round(week)));
      st.phases.forEach((p) => {
        if (st.currentWeek > p.endWeek) p.status = 'completed';
        else if (st.currentWeek >= p.startWeek && st.currentWeek <= p.endWeek) p.status = 'active';
        else p.status = 'upcoming';
      });
      rerender();
    },

    toggleGate: (phaseId: string, gateId: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientRoadmapState(client);
      const phase = st.phases.find((p) => p.id === phaseId);
      const gate = phase?.gates.find((g) => g.id === gateId);
      if (!gate) return;
      gate.passed = !gate.passed;
      rerender();
    },

    addGate: (event: Event, phaseId: string) => {
      event.preventDefault();
      const client = bridge.getActiveClient();
      if (!client) return;
      const labelEl = document.getElementById('rm-new-gate-label') as HTMLInputElement | null;
      const hintEl = document.getElementById('rm-new-gate-hint') as HTMLInputElement | null;
      const label = labelEl?.value.trim() || '';
      if (!label) return;
      const st = ensureClientRoadmapState(client);
      const phase = st.phases.find((p) => p.id === phaseId);
      if (!phase) return;
      phase.gates.push({
        id: `g_custom_${Date.now()}`,
        label,
        metricHint: hintEl?.value.trim() || 'Đánh giá kiểm tra bởi HLV',
        passed: false,
      });
      rerender();
    },

    removeGate: (phaseId: string, gateId: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientRoadmapState(client);
      const phase = st.phases.find((p) => p.id === phaseId);
      if (!phase) return;
      phase.gates = phase.gates.filter((g) => g.id !== gateId);
      rerender();
    },

    advanceToNextPhase: () => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientRoadmapState(client);
      const metrics = computeRoadmapMetrics(st);
      if (!metrics.nextPhase) return;

      metrics.activePhase.status = 'completed';
      metrics.nextPhase.status = 'active';
      st.currentWeek = metrics.nextPhase.startWeek;
      uiState.selectedPhaseId = metrics.nextPhase.id;

      // Also sync NASM OPT & S&C season automatically
      client.nasmPhase = metrics.nextPhase.nasmPhase;
      if (client.program) client.program.phase = metrics.nextPhase.nasmPhase;
      if (client.conditioning) {
        client.conditioning.seasonPhase = metrics.nextPhase.seasonPhase;
        client.conditioning.scDaysPerWeek = Math.max(1, Math.min(4, metrics.nextPhase.weeklyGymTarget));
      }

      bridge.showToast(
        `Đã chuyển sang "${metrics.nextPhase.title}" và đồng bộ NASM OPT Giai đoạn ${metrics.nextPhase.nasmPhase}.`,
        'success'
      );
      rerender();
    },

    syncPhaseToApp: (phaseId: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientRoadmapState(client);
      const phase = st.phases.find((p) => p.id === phaseId);
      if (!phase) return;

      client.nasmPhase = phase.nasmPhase;
      if (client.program) client.program.phase = phase.nasmPhase;
      if (client.conditioning) {
        client.conditioning.seasonPhase = phase.seasonPhase;
        client.conditioning.scDaysPerWeek = Math.max(1, Math.min(4, phase.weeklyGymTarget));
      }
      bridge.saveState();
      bridge.showToast(
        `Đã đồng bộ NASM OPT Giai đoạn ${phase.nasmPhase} & Pha S&C (${SEASON_PHASE_META[phase.seasonPhase].short}) cho ${client.name}.`,
        'success'
      );
      bridge.renderMainViewport();
    },

    printReport: () => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientRoadmapState(client);
      const sheet = document.getElementById('print-report-sheet');
      if (!sheet) {
        bridge.showToast('Không tìm thấy khung in A4 (#print-report-sheet).', 'error');
        return;
      }
      sheet.innerHTML = buildPrintableRoadmapHtml(bridge, client, st);
      window.print();
    },
  };
}
