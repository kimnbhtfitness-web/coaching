import type { KNHostBridge, KNHostClient } from '../rehab/rehabView';
import {
  DIETARY_PREF_META,
  SWEAT_RATE_META,
  TRAINING_DAY_META,
} from './dataNutritionCatalog';
import {
  ensureClientNutritionPersonalization,
  generatePersonalizedNutritionPlan,
} from './nutritionEngine';
import type {
  DietaryPreference,
  MicronutrientRecommendation,
  PersonalizedNutritionPlan,
  SweatRateLevel,
  TrainingDayType,
} from './types';

type NutritionLayerTab = 'macros' | 'micronutrients' | 'peri_workout' | 'safety_labs';

const uiState = {
  activeTab: 'micronutrients' as NutritionLayerTab,
};

function esc(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function priorityLabel(p: MicronutrientRecommendation['priority']): {
  text: string;
  className: string;
} {
  if (p === 'critical') {
    return { text: 'Ưu tiên thiết yếu', className: 'text-rose-600 dark:text-rose-400' };
  }
  if (p === 'high') {
    return { text: 'Ưu tiên cao', className: 'text-amber-600 dark:text-amber-400' };
  }
  return { text: 'Hỗ trợ nền tảng', className: 'text-emerald-600 dark:text-emerald-400' };
}

function renderLayer1Macros(plan: PersonalizedNutritionPlan): string {
  const m = plan.macroPlan;
  const deltaText =
    m.calorieDelta === 0
      ? 'Bằng mức cơ bản'
      : m.calorieDelta > 0
      ? `+${m.calorieDelta} kcal so với mức nền`
      : `${m.calorieDelta} kcal so với mức nền`;

  return `
    <div class="space-y-4">
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3.5">
          <div class="text-[11px] text-zinc-500 dark:text-zinc-400">Năng lượng mục tiêu hôm nay</div>
          <div class="mt-1 font-mono tabular-nums text-xl font-bold text-emerald-600 dark:text-emerald-400">
            ${m.targetCalories.toLocaleString('vi-VN')} <span class="text-xs font-normal text-zinc-500">kcal</span>
          </div>
          <div class="mt-0.5 text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">${esc(deltaText)}</div>
        </div>

        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3.5">
          <div class="text-[11px] text-zinc-500 dark:text-zinc-400">Đạm (Protein phục hồi)</div>
          <div class="mt-1 font-mono tabular-nums text-xl font-bold text-zinc-900 dark:text-zinc-50">
            ${m.proteinG} <span class="text-xs font-normal text-zinc-500">g</span>
          </div>
          <div class="mt-0.5 text-[11px] font-mono tabular-nums text-emerald-600 dark:text-emerald-400">${m.proteinPerKg} g/kg cân nặng</div>
        </div>

        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3.5">
          <div class="text-[11px] text-zinc-500 dark:text-zinc-400">Tinh bột (Carb theo ngày)</div>
          <div class="mt-1 font-mono tabular-nums text-xl font-bold text-zinc-900 dark:text-zinc-50">
            ${m.carbG} <span class="text-xs font-normal text-zinc-500">g</span>
          </div>
          <div class="mt-0.5 text-[11px] font-mono tabular-nums text-amber-600 dark:text-amber-400">${m.carbPerKg} g/kg cân nặng</div>
        </div>

        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3.5">
          <div class="text-[11px] text-zinc-500 dark:text-zinc-400">Chất béo tốt (Fat)</div>
          <div class="mt-1 font-mono tabular-nums text-xl font-bold text-zinc-900 dark:text-zinc-50">
            ${m.fatG} <span class="text-xs font-normal text-zinc-500">g</span>
          </div>
          <div class="mt-0.5 text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">${m.fatPerKg} g/kg cân nặng</div>
        </div>
      </div>

      <!-- Clinical thresholds & Hand Portion Targets -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h4 class="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
              Quy đổi Khẩu phần Bàn tay Mục tiêu / Ngày
            </h4>
            <span class="text-[11px] text-zinc-500 dark:text-zinc-400">Áp dụng trực tiếp bảng đếm bên dưới</span>
          </div>
          <div class="grid grid-cols-4 gap-2 text-center font-mono tabular-nums">
            <div class="rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/70 dark:border-zinc-800 p-2.5">
              <div class="text-[10px] font-sans text-zinc-500">Lòng bàn tay Đạm</div>
              <div class="mt-1 text-base font-bold text-emerald-600 dark:text-emerald-400">${m.handPortions.proteinPalms}</div>
            </div>
            <div class="rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/70 dark:border-zinc-800 p-2.5">
              <div class="text-[10px] font-sans text-zinc-500">Nắm đấm Rau</div>
              <div class="mt-1 text-base font-bold text-emerald-500">${m.handPortions.veggieFists}</div>
            </div>
            <div class="rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/70 dark:border-zinc-800 p-2.5">
              <div class="text-[10px] font-sans text-zinc-500">Vốc tay Carb</div>
              <div class="mt-1 text-base font-bold text-amber-600 dark:text-amber-400">${m.handPortions.carbCups}</div>
            </div>
            <div class="rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/70 dark:border-zinc-800 p-2.5">
              <div class="text-[10px] font-sans text-zinc-500">Ngón cái Fat</div>
              <div class="mt-1 text-base font-bold text-zinc-700 dark:text-zinc-200">${m.handPortions.fatThumbs}</div>
            </div>
          </div>
          <p class="text-xs text-zinc-600 dark:text-zinc-400">
            <strong>Chiến lược Tinh bột:</strong> ${esc(m.carbStrategyLabel)}
          </p>
        </div>

        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 space-y-3">
          <h4 class="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            Ngưỡng Lâm sàng & Bù dịch Hằng ngày
          </h4>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono tabular-nums">
            <div class="rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/70 dark:border-zinc-800 p-2.5">
              <div class="text-[10px] font-sans text-zinc-500">Chất xơ</div>
              <div class="mt-1 text-sm font-bold text-zinc-900 dark:text-zinc-100">${m.fiberG} g</div>
            </div>
            <div class="rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/70 dark:border-zinc-800 p-2.5">
              <div class="text-[10px] font-sans text-zinc-500">Trần Natri</div>
              <div class="mt-1 text-sm font-bold ${
                m.sodiumMaxMg <= 1500 ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-900 dark:text-zinc-100'
              }">≤ ${m.sodiumMaxMg} mg</div>
            </div>
            <div class="rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/70 dark:border-zinc-800 p-2.5">
              <div class="text-[10px] font-sans text-zinc-500">Mục tiêu Kali</div>
              <div class="mt-1 text-sm font-bold text-zinc-900 dark:text-zinc-100">${m.potassiumTargetMg} mg</div>
            </div>
            <div class="rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/70 dark:border-zinc-800 p-2.5">
              <div class="text-[10px] font-sans text-zinc-500">Nước tổng</div>
              <div class="mt-1 text-sm font-bold text-sky-600 dark:text-sky-400">${(m.dailyWaterMl / 1000).toFixed(1)} L</div>
            </div>
          </div>
          <p class="text-[11px] text-zinc-500 dark:text-zinc-400">
            Tính từ cân nặng cơ bản (35 ml/kg) cộng lượng bù mồ hôi theo thời tiết & loại ngày tập.
          </p>
        </div>
      </div>

      ${
        m.adjustmentReasons.length > 0
          ? `
        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50 p-3.5 text-xs">
          <div class="font-semibold text-zinc-800 dark:text-zinc-200 mb-1">Cơ sở tự động hiệu chỉnh Macro</div>
          <ul class="space-y-1 text-zinc-600 dark:text-zinc-400 list-disc pl-4">
            ${m.adjustmentReasons.map((r) => `<li>${esc(r)}</li>`).join('')}
          </ul>
        </div>
      `
          : ''
      }
    </div>
  `;
}

function renderLayer2Micronutrients(plan: PersonalizedNutritionPlan): string {
  const checkedSet = new Set(plan.state.checkedMicroIds);
  const doneCount = plan.micronutrients.filter((m) => checkedSet.has(m.id)).length;

  return `
    <div class="space-y-3">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <p class="text-zinc-600 dark:text-zinc-400">
          Ưu tiên nạp từ <strong>thực phẩm tự nhiên Việt Nam</strong> trước; chỉ dùng thực phẩm bổ sung khi chế độ ăn không đủ hoặc có kết quả xét nghiệm máu.
        </p>
        <span class="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">
          Đã hoàn thành hôm nay: ${doneCount}/${plan.micronutrients.length}
        </span>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${plan.micronutrients
          .map((item) => {
            const pMeta = priorityLabel(item.priority);
            const checked = checkedSet.has(item.id);
            return `
              <article class="rounded-xl border ${
                checked
                  ? 'border-emerald-400/60 dark:border-emerald-700/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950/60'
              } p-4 flex flex-col justify-between gap-3 transition-colors">
                <div class="space-y-2">
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onclick="window.KNNutrition.toggleMicroCheck('${esc(item.id)}')"
                        aria-label="Đánh dấu đã nạp ${esc(item.name)}"
                        class="mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 text-xs transition-colors ${
                          checked
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900'
                        }"
                      >
                        ${checked ? '✓' : ''}
                      </button>
                      <div class="min-w-0">
                        <h4 class="text-sm font-bold ${
                          checked ? 'line-through text-zinc-400 dark:text-zinc-500' : 'text-zinc-900 dark:text-zinc-100'
                        }">${esc(item.name)}</h4>
                        <div class="text-[11px] font-medium ${pMeta.className}">
                          ${pMeta.text} · <span class="font-mono tabular-nums text-zinc-700 dark:text-zinc-300">${esc(item.targetDose)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <p class="text-[11px] text-zinc-500 dark:text-zinc-400">
                    <strong>Chỉ định từ:</strong> ${esc(item.triggerReasons.join(' · '))}
                  </p>

                  <p class="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    ${esc(item.baseRationale)}
                  </p>

                  <div class="rounded-lg bg-zinc-50 dark:bg-zinc-900/90 border border-zinc-200/70 dark:border-zinc-800 p-2.5 space-y-1.5 text-[11px]">
                    <div>
                      <span class="font-semibold text-zinc-800 dark:text-zinc-200">Thực phẩm Việt Nam tự nhiên: </span>
                      <span class="text-zinc-600 dark:text-zinc-400">${esc(item.vietnameseFoodSources.join(' · '))}</span>
                    </div>
                    <div>
                      <span class="font-semibold text-zinc-800 dark:text-zinc-200">Thời điểm tối ưu: </span>
                      <span class="text-zinc-600 dark:text-zinc-400">${esc(item.timing)}</span>
                    </div>
                    <div>
                      <span class="font-semibold text-zinc-800 dark:text-zinc-200">Nếu cần bổ sung: </span>
                      <span class="text-zinc-600 dark:text-zinc-400">${esc(item.supplementNote)}</span>
                    </div>
                  </div>
                </div>

                ${
                  item.cautionNote
                    ? `<p class="text-[11px] text-amber-700 dark:text-amber-400 font-medium pt-1 border-t border-zinc-100 dark:border-zinc-800">Lưu ý an toàn: ${esc(item.cautionNote)}</p>`
                    : ''
                }
              </article>
            `;
          })
          .join('')}
      </div>
    </div>
  `;
}

function renderLayer3PeriWorkout(plan: PersonalizedNutritionPlan): string {
  const phaseOrderLabel: Record<string, string> = {
    pre: '01 · TRƯỚC TẬP',
    intra: '02 · TRONG TẬP',
    post: '03 · SAU TẬP',
  };

  return `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      ${plan.periWorkout
        .map(
          (w) => `
        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950/60 p-4 flex flex-col justify-between gap-3">
          <div class="space-y-2.5">
            <div>
              <div class="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                ${phaseOrderLabel[w.phase]} · ${esc(w.timing)}
              </div>
              <h4 class="mt-0.5 font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">${esc(w.label)}</h4>
            </div>

            <div class="rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 p-2.5 space-y-1.5 text-xs">
              <div>
                <span class="font-semibold text-zinc-800 dark:text-zinc-200">Mục tiêu Dinh dưỡng: </span>
                <span class="text-zinc-600 dark:text-zinc-300 font-mono tabular-nums">${esc(w.macroTarget)}</span>
              </div>
              <div>
                <span class="font-semibold text-zinc-800 dark:text-zinc-200">Bù nước & Điện giải: </span>
                <span class="text-sky-700 dark:text-sky-400 font-mono tabular-nums">${esc(w.hydrationTarget)}</span>
              </div>
            </div>

            <div class="text-xs">
              <div class="font-semibold text-zinc-800 dark:text-zinc-200 mb-1">Gợi ý món ăn Việt Nam thực tế</div>
              <ul class="space-y-1 text-zinc-600 dark:text-zinc-400 list-disc pl-4">
                ${w.vietnameseExamples.map((ex) => `<li>${esc(ex)}</li>`).join('')}
              </ul>
            </div>
          </div>

          ${
            w.specialNote
              ? `
            <div class="p-2.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-[11px] text-amber-900 dark:text-amber-200">
              <strong>Lưu ý lâm sàng:</strong> ${esc(w.specialNote)}
            </div>
          `
              : ''
          }
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

function renderLayer4SafetyAndLabs(plan: PersonalizedNutritionPlan): string {
  return `
    <div class="space-y-4">
      <!-- Food Red Flags -->
      <div class="space-y-3">
        <h4 class="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
          Hàng rào Thực phẩm cần Hạn chế / Tránh theo Hồ sơ học viên (${plan.redFlags.length})
        </h4>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${plan.redFlags
            .map(
              (rf) => `
            <div class="rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/40 dark:bg-rose-950/20 p-4 space-y-2 text-xs">
              <div>
                <div class="text-[11px] font-medium text-rose-700 dark:text-rose-400">${esc(rf.sourceLabel)}</div>
                <h5 class="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">${esc(rf.title)}</h5>
              </div>
              <ul class="space-y-1 text-zinc-700 dark:text-zinc-300 list-disc pl-4">
                ${rf.avoidList.map((a) => `<li>${esc(a)}</li>`).join('')}
              </ul>
              <p class="text-[11px] text-zinc-600 dark:text-zinc-400"><strong>Lý do sinh lý:</strong> ${esc(rf.reason)}</p>
              <p class="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium pt-1 border-t border-rose-200/60 dark:border-rose-900/60">
                <strong>Giải pháp thay thế:</strong> ${esc(rf.swapWith)}
              </p>
            </div>
          `
            )
            .join('')}
        </div>
      </div>

      <!-- Periodic Lab Check Suggestions -->
      <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950/60 p-4 space-y-3">
        <div>
          <h4 class="text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
            Gợi ý Chỉ số Xét nghiệm Máu nên Kiểm tra định kỳ với Bác sĩ
          </h4>
          <p class="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            Giúp xác định chính xác tình trạng thiếu hụt vi chất trước khi dùng thực phẩm bổ sung liều cao.
          </p>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          ${plan.labSuggestions
            .map(
              (lab) => `
            <div class="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900 p-3 text-xs space-y-1">
              <div class="font-bold text-zinc-900 dark:text-zinc-100">${esc(lab.marker)}</div>
              <p class="text-[11px] text-zinc-600 dark:text-zinc-400">${esc(lab.why)}</p>
              <p class="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">${esc(lab.referenceHint)}</p>
            </div>
          `
            )
            .join('')}
        </div>
      </div>

      <!-- Scope of Practice -->
      <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3.5 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
        ${esc(plan.scopeDisclaimer)}
      </div>
    </div>
  `;
}

export function renderPersonalizedNutritionSection(
  bridge: KNHostBridge,
  baseTargetCalories?: number
): string {
  const client = bridge.getActiveClient();
  if (!client) return '';

  const role = bridge.getRole();
  const plan = generatePersonalizedNutritionPlan(client, baseTargetCalories);
  const st = plan.state;

  const syncedItems: string[] = [];
  if (plan.activeSportName) {
    syncedItems.push(
      `Thể thao: ${plan.activeSportName}${plan.activeSeasonLabel ? ` (${plan.activeSeasonLabel})` : ''}`
    );
  }
  if (plan.activePathologyNames.length > 0) {
    syncedItems.push(`Xương khớp: ${plan.activePathologyNames.slice(0, 2).join(', ')}${plan.activePathologyNames.length > 2 ? ` +${plan.activePathologyNames.length - 2}` : ''}`);
  }
  if (plan.activeChronicNames.length > 0) {
    syncedItems.push(`Mạn tính ACSM: ${plan.activeChronicNames.join(', ')}`);
  }

  const tabs: Array<{ id: NutritionLayerTab; label: string }> = [
    { id: 'macros', label: '1. Macro & Bàn tay' },
    { id: 'micronutrients', label: `2. Vi chất Đặc thù (${plan.micronutrients.length})` },
    { id: 'peri_workout', label: '3. Quanh buổi tập & Nước' },
    { id: 'safety_labs', label: `4. Cần tránh & Xét nghiệm (${plan.redFlags.length})` },
  ];

  let activeContent = '';
  if (uiState.activeTab === 'macros') activeContent = renderLayer1Macros(plan);
  else if (uiState.activeTab === 'micronutrients') activeContent = renderLayer2Micronutrients(plan);
  else if (uiState.activeTab === 'peri_workout') activeContent = renderLayer3PeriWorkout(plan);
  else activeContent = renderLayer4SafetyAndLabs(plan);

  return `
    <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
      <!-- Top Header -->
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-zinc-800">
        <div>
          <div class="text-[11px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            ISSN · ACSM · DASH · Cá nhân hóa 4 Lớp theo Bộ môn & Bệnh lý
          </div>
          <h2 class="mt-0.5 font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
            Phác đồ Dinh dưỡng & Vi chất Chuyên biệt — ${esc(client.name)}
          </h2>
          <p class="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            ${
              syncedItems.length > 0
                ? `Đang tự động đồng bộ từ: ${esc(syncedItems.join(' · '))}`
                : 'Chưa gắn bộ môn hoặc bệnh lý cụ thể — hiển thị nền tảng dinh dưỡng thể thao tiêu chuẩn.'
            }
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2 shrink-0">
          ${
            role === 'coach'
              ? `
            <button
              type="button"
              onclick="setView('conditioning')"
              class="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              Chọn Bộ môn S&C
            </button>
            <button
              type="button"
              onclick="setView('rehab')"
              class="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              Cập nhật Bệnh lý
            </button>
          `
              : ''
          }
          <button
            type="button"
            onclick="window.KNNutrition.printReport(${plan.macroPlan.baseCalories})"
            class="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            In / Xuất PDF A4
          </button>
        </div>
      </div>

      <!-- Interactive Personalization Controls -->
      <div class="space-y-3">
        <!-- Day Type 4 buttons -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
          ${(['rest_recovery', 'moderate_training', 'heavy_or_match', 'carb_load_taper'] as TrainingDayType[])
            .map((dt) => {
              const meta = TRAINING_DAY_META[dt];
              const active = st.dayType === dt;
              return `
                <button
                  type="button"
                  onclick="window.KNNutrition.updateField('dayType', '${dt}')"
                  class="text-left rounded-xl p-2.5 border transition-colors ${
                    active
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }"
                >
                  <div class="text-xs font-bold text-zinc-900 dark:text-zinc-100">${esc(meta.short)}</div>
                  <div class="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">${esc(meta.desc)}</div>
                </button>
              `;
            })
            .join('')}
        </div>

        <!-- Dropdowns & Clinical Safety Flags -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label class="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Mức độ ra mồ hôi & Thời tiết</label>
            <select
              onchange="window.KNNutrition.updateField('sweatRate', this.value)"
              class="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100"
            >
              ${(['low', 'moderate', 'heavy_hot'] as SweatRateLevel[])
                .map(
                  (sw) =>
                    `<option value="${sw}" ${st.sweatRate === sw ? 'selected' : ''}>${esc(
                      SWEAT_RATE_META[sw].label
                    )}</option>`
                )
                .join('')}
            </select>
          </div>

          <div>
            <label class="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Phong cách bữa ăn</label>
            <select
              onchange="window.KNNutrition.updateField('dietaryPref', this.value)"
              class="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100"
            >
              ${(['vietnamese_home', 'low_gi_clinical', 'pescatarian', 'plant_forward'] as DietaryPreference[])
                .map(
                  (dp) =>
                    `<option value="${dp}" ${st.dietaryPref === dp ? 'selected' : ''}>${esc(
                      DIETARY_PREF_META[dp].label
                    )}</option>`
                )
                .join('')}
            </select>
          </div>

          <label class="flex items-center gap-2 h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 cursor-pointer text-xs text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              ${st.takingMetformin ? 'checked' : ''}
              onchange="window.KNNutrition.toggleFlag('takingMetformin')"
              class="rounded border-zinc-300 dark:border-zinc-700 text-emerald-600"
            />
            <span class="truncate">Đang dùng Metformin (lưu ý B12)</span>
          </label>

          <label class="flex items-center gap-2 h-9 px-3 rounded-lg border ${
            st.hasKidneyRestriction
              ? 'border-amber-400 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
              : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 text-zinc-700 dark:text-zinc-300'
          } cursor-pointer text-xs">
            <input
              type="checkbox"
              ${st.hasKidneyRestriction ? 'checked' : ''}
              onchange="window.KNNutrition.toggleFlag('hasKidneyRestriction')"
              class="rounded border-zinc-300 dark:border-zinc-700 text-amber-600"
            />
            <span class="truncate">Hạn chế Thận (Khóa Đạm & bỏ Creatine)</span>
          </label>
        </div>
      </div>

      <!-- 4-Layer Tab Switcher -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
        ${tabs
          .map(
            (t) => `
          <button
            type="button"
            onclick="window.KNNutrition.setTab('${t.id}')"
            class="min-h-[38px] px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              uiState.activeTab === t.id
                ? 'bg-emerald-600 text-white'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }"
          >
            ${esc(t.label)}
          </button>
        `
          )
          .join('')}
      </div>

      <!-- Active Layer Panel -->
      <div>
        ${activeContent}
      </div>
    </section>
  `;
}

export function buildPrintableNutritionReportHtml(
  bridge: KNHostBridge,
  client: KNHostClient,
  plan: PersonalizedNutritionPlan
): string {
  const coach = bridge.getCoachProfile();
  const brand = coach.brandName || 'KN Smart Coaching OS';
  const coachName = coach.coachName || 'Huấn luyện viên Cá nhân';
  const todayStr = new Date().toLocaleDateString('vi-VN');
  const m = plan.macroPlan;

  return `
    <div style="font-family:'Be Vietnam Pro',sans-serif;color:#18181b;line-height:1.45;font-size:11px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #10b981;padding-bottom:8px;">
        <div>
          <div style="font-size:17px;font-weight:800;color:#09090b;">${esc(brand)}</div>
          <div style="font-size:11px;color:#52525b;">Phác đồ Dinh dưỡng & Vi chất Cá nhân hóa 4 Lớp (ISSN / ACSM / DASH)</div>
        </div>
        <div style="text-align:right;font-size:10.5px;color:#3f3f46;">
          <div><strong>HLV:</strong> ${esc(coachName)}</div>
          <div><strong>Ngày xuất:</strong> ${esc(todayStr)}</div>
        </div>
      </div>

      <div style="margin-top:10px;display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#f4f4f5;padding:10px;border-radius:8px;">
        <div>
          <div><strong>Học viên:</strong> ${esc(client.name)} (${client.age ?? 30} tuổi · ${client.weight ?? 65} kg)</div>
          <div><strong>Loại ngày & Mồ hôi:</strong> ${esc(TRAINING_DAY_META[plan.state.dayType].label)} · ${esc(SWEAT_RATE_META[plan.state.sweatRate].label)}</div>
          <div><strong>Thể thao đồng bộ:</strong> ${esc(plan.activeSportName || 'Chưa chọn bộ môn')}</div>
        </div>
        <div>
          <div><strong>Mục tiêu năng lượng:</strong> ${m.targetCalories.toLocaleString('vi-VN')} kcal (P ${m.proteinG}g · C ${m.carbG}g · F ${m.fatG}g)</div>
          <div><strong>Khẩu phần Bàn tay/ngày:</strong> ${m.handPortions.proteinPalms} Đạm · ${m.handPortions.veggieFists} Rau · ${m.handPortions.carbCups} Carb · ${m.handPortions.fatThumbs} Fat</div>
          <div><strong>Nước & Khoáng:</strong> ${(m.dailyWaterMl / 1000).toFixed(1)} L/ngày · Xơ ${m.fiberG}g · Natri ≤ ${m.sodiumMaxMg} mg</div>
        </div>
      </div>

      <div style="margin-top:12px;">
        <div style="font-size:12px;font-weight:700;color:#059669;margin-bottom:4px;">1. Bản đồ Vi chất & Dưỡng chất Ưu tiên</div>
        <table style="width:100%;border-collapse:collapse;font-size:10.5px;border:1px solid #d4d4d8;">
          <thead>
            <tr style="background:#f4f4f5;">
              <th style="padding:5px 7px;text-align:left;width:150px;">Vi chất & Liều tham khảo</th>
              <th style="padding:5px 7px;text-align:left;">Nguồn thực phẩm Việt Nam tự nhiên</th>
              <th style="padding:5px 7px;text-align:left;width:150px;">Thời điểm & Lưu ý</th>
            </tr>
          </thead>
          <tbody>
            ${plan.micronutrients
              .map(
                (item) => `
              <tr style="border-bottom:1px solid #e4e4e7;">
                <td style="padding:5px 7px;">
                  <strong>${esc(item.name)}</strong>
                  <div style="font-family:monospace;font-size:10px;color:#059669;">${esc(item.targetDose)}</div>
                </td>
                <td style="padding:5px 7px;">${esc(item.vietnameseFoodSources.join('; '))}</td>
                <td style="padding:5px 7px;">${esc(item.timing)}${
                  item.cautionNote ? `<div style="color:#b45309;font-size:9.5px;">* ${esc(item.cautionNote)}</div>` : ''
                }</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>

      <div style="margin-top:12px;">
        <div style="font-size:12px;font-weight:700;color:#059669;margin-bottom:4px;">2. Chiến lược Quanh buổi tập & Bù nước (Peri-Workout)</div>
        <table style="width:100%;border-collapse:collapse;font-size:10.5px;border:1px solid #d4d4d8;">
          <tbody>
            ${plan.periWorkout
              .map(
                (w) => `
              <tr style="border-bottom:1px solid #e4e4e7;">
                <td style="padding:5px 7px;width:140px;background:#f4f4f5;">
                  <strong>${esc(w.label)}</strong>
                  <div style="font-size:9.5px;color:#52525b;">${esc(w.timing)}</div>
                </td>
                <td style="padding:5px 7px;">
                  <div><strong>Macro:</strong> ${esc(w.macroTarget)} · <strong>Nước:</strong> ${esc(w.hydrationTarget)}</div>
                  <div><strong>Gợi ý món:</strong> ${esc(w.vietnameseExamples.join(' / '))}</div>
                </td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>

      <div style="margin-top:12px;">
        <div style="font-size:12px;font-weight:700;color:#be123c;margin-bottom:4px;">3. Thực phẩm cần Hạn chế & Xét nghiệm Định kỳ</div>
        ${plan.redFlags
          .map(
            (rf) => `
          <div style="margin-bottom:6px;padding:6px 8px;border:1px solid #fecdd3;background:#fff1f2;border-radius:6px;">
            <strong>${esc(rf.title)} (${esc(rf.sourceLabel)}):</strong> Tránh ${esc(rf.avoidList.join('; '))}.
            <div><strong>Thay thế:</strong> ${esc(rf.swapWith)}</div>
          </div>
        `
          )
          .join('')}
        <div style="margin-top:6px;font-size:10px;color:#3f3f46;">
          <strong>Xét nghiệm máu tham khảo với bác sĩ:</strong> ${esc(
            plan.labSuggestions.map((l) => l.marker).join(' · ')
          )}
        </div>
      </div>

      <div style="margin-top:10px;padding-top:6px;border-top:1px solid #d4d4d8;font-size:9.5px;color:#52525b;">
        ${esc(plan.scopeDisclaimer)}
      </div>
    </div>
  `;
}

export function createNutritionController(bridge: KNHostBridge) {
  const rerender = () => {
    bridge.saveState();
    bridge.renderMainViewport();
  };

  return {
    renderPersonalizedSection: (baseTargetCalories?: number) =>
      renderPersonalizedNutritionSection(bridge, baseTargetCalories),

    setTab: (tab: NutritionLayerTab) => {
      uiState.activeTab = tab;
      bridge.renderMainViewport();
    },

    updateField: (
      field: 'dayType' | 'sweatRate' | 'dietaryPref',
      value: string
    ) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientNutritionPersonalization(client);
      (st as unknown as Record<string, unknown>)[field] = value;
      rerender();
    },

    toggleFlag: (field: 'takingMetformin' | 'hasKidneyRestriction') => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientNutritionPersonalization(client);
      st[field] = !st[field];
      rerender();
    },

    toggleMicroCheck: (microId: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientNutritionPersonalization(client);
      const idx = st.checkedMicroIds.indexOf(microId);
      if (idx >= 0) {
        st.checkedMicroIds.splice(idx, 1);
      } else {
        st.checkedMicroIds.push(microId);
      }
      rerender();
    },

    printReport: (baseTargetCalories?: number) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const plan = generatePersonalizedNutritionPlan(client, baseTargetCalories);
      const sheet = document.getElementById('print-report-sheet');
      if (!sheet) {
        bridge.showToast('Không tìm thấy khung in A4 (#print-report-sheet).', 'error');
        return;
      }
      sheet.innerHTML = buildPrintableNutritionReportHtml(bridge, client, plan);
      window.print();
    },
  };
}
