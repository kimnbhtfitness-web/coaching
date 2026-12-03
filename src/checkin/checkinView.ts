import type { KNHostBridge, KNHostClient } from '../rehab/rehabView';
import {
  buildVasTrendSvg,
  buildZaloFeedbackText,
  detectVideoPlatform,
  ensureClientCheckinState,
  getFormRatingMeta,
  getVasMeta,
  sanitizeVideoUrl,
  summarizeCheckins,
} from './checkinEngine';
import type { FormReviewRating, WeeklyCheckinEntry } from './types';

function esc(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

interface CheckinUiState {
  filter: 'all' | 'pending' | 'reviewed';
  selectedEntryId: string | null;
  showNewForm: boolean;
  draftVas: number;
  draftFormRating: FormReviewRating;
}

const uiState: CheckinUiState = {
  filter: 'all',
  selectedEntryId: null,
  showNewForm: false,
  draftVas: 2,
  draftFormRating: 'minor_fix',
};

function renderVasButtonRow(activeVas: number): string {
  const buttons: string[] = [];
  for (let i = 0; i <= 10; i++) {
    const isActive = activeVas === i;
    const baseColor =
      i <= 3
        ? isActive
          ? 'bg-emerald-500 text-zinc-950 border-emerald-500 font-bold'
          : 'border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15'
        : i <= 6
          ? isActive
            ? 'bg-amber-500 text-zinc-950 border-amber-500 font-bold'
            : 'border-amber-500/30 text-amber-700 dark:text-amber-300 hover:bg-amber-500/15'
          : isActive
            ? 'bg-rose-500 text-white border-rose-500 font-bold'
            : 'border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-500/15';
    buttons.push(`
      <button
        type="button"
        onclick="window.KNCheckin?.setDraftVas(${i})"
        class="h-9 rounded-lg border font-mono text-xs transition-colors ${baseColor}"
      >${i}</button>
    `);
  }
  const meta = getVasMeta(activeVas);
  return `
    <div class="space-y-2">
      <div class="grid grid-cols-11 gap-1">${buttons.join('')}</div>
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] px-2.5 py-2 rounded-lg border ${meta.badgeClass}">
        <span class="font-bold">${esc(meta.label)}</span>
        <span class="opacity-90">${esc(meta.guidance)}</span>
      </div>
    </div>
  `;
}

function renderCheckinSubmissionForm(client: KNHostClient, nextWeekNum: number, isClientRole: boolean): string {
  return `
    <div class="rounded-xl border border-emerald-500/35 bg-white dark:bg-zinc-900 p-5 space-y-4">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h3 class="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            ${isClientRole ? 'Check-in Tuần Online (Điền nhanh 1 phút)' : 'Nhập Check-in Tuần mới cho học viên'}
          </h3>
          <p class="text-xs text-zinc-500 mt-0.5">
            Cập nhật điểm đau khớp VAS (0–10), giấc ngủ, độ mỏi, tỷ lệ ăn/tập và link video động tác để HLV chấm kỹ thuật.
          </p>
        </div>
        ${
          !isClientRole
            ? `<button type="button" onclick="window.KNCheckin?.toggleNewForm(false)" class="h-8 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">Đóng</button>`
            : ''
        }
      </div>

      <form onsubmit="window.KNCheckin?.submitCheckin(event)" class="space-y-4 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label class="block font-semibold text-zinc-500 mb-1">Nhãn tuần</label>
            <input id="chk-week-label" type="text" value="Tuần ${nextWeekNum}" required class="w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3" />
          </div>
          <div>
            <label class="block font-semibold text-zinc-500 mb-1">Ngày check-in</label>
            <input id="chk-date" type="date" value="${todayIso()}" required class="w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 font-mono" />
          </div>
          <div>
            <label class="block font-semibold text-zinc-500 mb-1">Cân nặng sáng (kg)</label>
            <input id="chk-weight" type="number" step="0.1" min="25" max="250" value="${client.weight ?? ''}" placeholder="62.5" class="w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 font-mono" />
          </div>
        </div>

        <div>
          <label class="block font-semibold text-zinc-600 dark:text-zinc-300 mb-1.5">
            Điểm đau khớp tuần này (Thang VAS 0–10) *
          </label>
          <input id="chk-pain-vas" type="hidden" value="${uiState.draftVas}" />
          ${renderVasButtonRow(uiState.draftVas)}
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-semibold text-zinc-500 mb-1">Vùng khớp / vị trí đau (nếu có)</label>
            <input id="chk-pain-region" type="text" placeholder="VD: Khớp gối phải mặt trước, Vai phải, Thắt lưng..." class="w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3" />
          </div>
          <div>
            <label class="block font-semibold text-zinc-500 mb-1">Tư thế / động tác kích phát đau</label>
            <input id="chk-pain-trigger" type="text" placeholder="VD: Xuống cầu thang, Squat sâu, Đẩy qua đầu..." class="w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3" />
          </div>
        </div>

        <div class="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label class="block font-semibold text-zinc-500 mb-1">Giấc ngủ (giờ/đêm)</label>
            <input id="chk-sleep-hrs" type="number" step="0.1" min="3" max="12" value="7.0" class="w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 font-mono" />
          </div>
          <div>
            <label class="block font-semibold text-zinc-500 mb-1">Chất lượng ngủ (1–10)</label>
            <input id="chk-sleep-q" type="number" min="1" max="10" value="7" class="w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 font-mono" />
          </div>
          <div>
            <label class="block font-semibold text-zinc-500 mb-1">Độ mỏi cơ / mệt (1–10)</label>
            <input id="chk-fatigue" type="number" min="1" max="10" value="5" class="w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 font-mono" />
          </div>
          <div>
            <label class="block font-semibold text-zinc-500 mb-1">Tuân thủ Tập (%)</label>
            <input id="chk-adhere-train" type="number" min="0" max="100" step="5" value="90" class="w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 font-mono" />
          </div>
          <div>
            <label class="block font-semibold text-zinc-500 mb-1">Tuân thủ Ăn (%)</label>
            <input id="chk-adhere-nutri" type="number" min="0" max="100" step="5" value="85" class="w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 font-mono" />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
          <div>
            <label class="block font-semibold text-zinc-500 mb-1">Bài tập gửi quay chấm kỹ thuật (Form Review)</label>
            <input id="chk-video-ex" type="text" placeholder="VD: Step-Down 1 chân, Back Squat, RDL..." class="w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3" />
          </div>
          <div>
            <label class="block font-semibold text-zinc-500 mb-1">Link video (YouTube Unlisted / Google Drive / Loom)</label>
            <input id="chk-video-url" type="url" placeholder="https://drive.google.com/... hoặc https://youtu.be/..." class="w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 font-mono" />
          </div>
        </div>

        <div>
          <label class="block font-semibold text-zinc-500 mb-1">Cảm nhận tuần qua / Câu hỏi gửi PT</label>
          <textarea id="chk-notes" rows="2" placeholder="VD: Cảm thấy khớp đỡ cứng buổi sáng, muốn PT kiểm tra góc lưng dưới ở hiệp cuối..." class="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2"></textarea>
        </div>

        <div class="flex justify-end">
          <button type="submit" class="h-10 px-5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold text-xs flex items-center gap-2">
            <i data-lucide="send" class="w-4 h-4"></i>
            <span>${isClientRole ? 'Gửi Check-in Tuần cho PT' : 'Lưu Check-in Tuần'}</span>
          </button>
        </div>
      </form>
    </div>
  `;
}

function buildPrintableCheckinReportHtml(
  bridge: KNHostBridge,
  client: KNHostClient,
  entries: WeeklyCheckinEntry[]
): string {
  const coach = bridge.getCoachProfile();
  const brand = coach.brandName || 'KN Smart Coaching';
  const sorted = [...entries].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const first = sorted[0];
  const latest = sorted[sorted.length - 1];
  const vasDelta = first && latest ? latest.painVas - first.painVas : null;

  return `
    <div style="font-family: Inter, system-ui, sans-serif; color: #09090b; padding: 24px; max-width: 820px; margin: 0 auto;">
      <div style="display:flex; justify-content:space-between; align-items:flex-end; border-bottom:2px solid #10b981; padding-bottom:12px; margin-bottom:18px;">
        <div>
          <div style="font-size:11px; text-transform:uppercase; letter-spacing:1.2px; color:#059669; font-weight:700;">${esc(brand)} · Báo cáo Check-in & Đau khớp VAS</div>
          <h1 style="font-size:20px; font-weight:800; margin:4px 0 0;">${esc(client.name)}</h1>
        </div>
        <div style="text-align:right; font-size:11px; color:#52525b;">
          <div>Ngày xuất: ${todayIso()}</div>
          <div>Số tuần theo dõi: ${sorted.length} tuần</div>
        </div>
      </div>

      <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px; margin-bottom:16px;">
        <div style="border:1px solid #e4e4e7; border-radius:8px; padding:10px;">
          <div style="font-size:10px; color:#71717a; text-transform:uppercase;">VAS Tuần đầu → Hiện tại</div>
          <div style="font-size:18px; font-weight:800; margin-top:4px;">${first ? first.painVas : '--'}/10 → ${latest ? latest.painVas : '--'}/10</div>
        </div>
        <div style="border:1px solid #e4e4e7; border-radius:8px; padding:10px;">
          <div style="font-size:10px; color:#71717a; text-transform:uppercase;">Biến thiên điểm đau</div>
          <div style="font-size:18px; font-weight:800; margin-top:4px; color:${vasDelta !== null && vasDelta <= 0 ? '#059669' : '#e11d48'};">
            ${vasDelta !== null ? `${vasDelta > 0 ? '+' : ''}${vasDelta} điểm` : '--'}
          </div>
        </div>
        <div style="border:1px solid #e4e4e7; border-radius:8px; padding:10px;">
          <div style="font-size:10px; color:#71717a; text-transform:uppercase;">Tuân thủ Tập / Ăn gần nhất</div>
          <div style="font-size:18px; font-weight:800; margin-top:4px;">${latest ? `${latest.trainingAdherencePct}% / ${latest.nutritionAdherencePct}%` : '--'}</div>
        </div>
      </div>

      <div style="border:1px solid #e4e4e7; border-radius:8px; padding:12px; margin-bottom:16px;">
        <div style="font-size:12px; font-weight:700; margin-bottom:8px;">Biểu đồ diễn tiến Điểm đau khớp VAS (0–10) & Độ mỏi</div>
        ${buildVasTrendSvg(sorted)}
      </div>

      <table style="width:100%; border-collapse:collapse; font-size:11px;">
        <thead>
          <tr style="background:#f4f4f5; text-align:left;">
            <th style="padding:7px; border:1px solid #e4e4e7;">Tuần / Ngày</th>
            <th style="padding:7px; border:1px solid #e4e4e7;">VAS</th>
            <th style="padding:7px; border:1px solid #e4e4e7;">Ngủ / Mỏi</th>
            <th style="padding:7px; border:1px solid #e4e4e7;">Tập / Ăn</th>
            <th style="padding:7px; border:1px solid #e4e4e7;">Chấm kỹ thuật & Điều chỉnh của HLV</th>
          </tr>
        </thead>
        <tbody>
          ${sorted
            .map(
              (e) => `
              <tr>
                <td style="padding:7px; border:1px solid #e4e4e7;"><strong>${esc(e.weekLabel)}</strong><br/>${esc(e.date)}</td>
                <td style="padding:7px; border:1px solid #e4e4e7; font-weight:700;">${e.painVas}/10<br/><span style="font-weight:400; color:#52525b;">${esc(e.painRegion)}</span></td>
                <td style="padding:7px; border:1px solid #e4e4e7;">${e.sleepHours}h (${e.sleepQuality}/10)<br/>Mỏi: ${e.fatigueScore}/10</td>
                <td style="padding:7px; border:1px solid #e4e4e7;">${e.trainingAdherencePct}% / ${e.nutritionAdherencePct}%</td>
                <td style="padding:7px; border:1px solid #e4e4e7;">
                  ${e.videoExercise ? `<strong>${esc(e.videoExercise)}</strong> (${esc(getFormRatingMeta(e.formRating).label)})<br/>` : ''}
                  ${e.coachCues ? `Sửa form: ${esc(e.coachCues)}<br/>` : ''}
                  ${e.coachLoadAdjustment ? `Điều chỉnh: ${esc(e.coachLoadAdjustment)}` : 'Chờ PT phản hồi'}
                </td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

export function createCheckinController(bridge: KNHostBridge) {
  function rerender() {
    bridge.saveState();
    bridge.renderMainViewport();
  }

  function renderView(): string {
    const client = bridge.getActiveClient();
    if (!client) {
      return '<div class="p-8 text-center text-sm text-zinc-500">Chưa có học viên nào được chọn.</div>';
    }

    const role = bridge.getRole();
    const isClientRole = role === 'client';
    const state = ensureClientCheckinState(client);
    const summary = summarizeCheckins(state);
    const entriesDesc = [...state.entries].sort((a, b) => String(b.date).localeCompare(String(a.date)));

    const filteredEntries = entriesDesc.filter((e) => {
      if (uiState.filter === 'pending') return e.reviewStatus === 'pending';
      if (uiState.filter === 'reviewed') return e.reviewStatus === 'reviewed';
      return true;
    });

    if (
      !uiState.selectedEntryId ||
      !state.entries.some((e) => e.id === uiState.selectedEntryId)
    ) {
      const pendingFirst = entriesDesc.find((e) => e.reviewStatus === 'pending');
      uiState.selectedEntryId = pendingFirst?.id || entriesDesc[0]?.id || null;
    }

    const selectedEntry =
      state.entries.find((e) => e.id === uiState.selectedEntryId) || entriesDesc[0] || null;
    const nextWeekNum = state.entries.length + 1;

    const vasDeltaDisplay =
      summary.vasDelta === null
        ? 'Chưa có mốc so sánh'
        : summary.vasDelta < 0
          ? `Giảm ${Math.abs(summary.vasDelta)} điểm so với ${state.entries[0]?.weekLabel || 'Tuần 1'}`
          : summary.vasDelta === 0
            ? 'Giữ nguyên so với tuần đầu'
            : `Tăng +${summary.vasDelta} điểm so với tuần đầu`;

    const safeSelectedVideo = selectedEntry ? sanitizeVideoUrl(selectedEntry.videoUrl) : '';
    const activeRating: FormReviewRating = selectedEntry?.formRating || uiState.draftFormRating;

    return `
      <div class="space-y-6 view-enter">
        <!-- Header -->
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 class="text-2xl font-bold tracking-tight">
              ${isClientRole ? 'Check-in Tuần Online & Phản hồi Kỹ thuật' : 'Check-in Tuần Online · Đau khớp VAS & Form Review'}
            </h2>
            <p class="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Theo dõi điểm đau khớp VAS (0–10), phục hồi giấc ngủ và chấm sửa kỹ thuật qua video của <strong>${esc(client.name)}</strong>.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            ${
              !isClientRole
                ? `
                  <button type="button" onclick="window.KNCheckin?.toggleNewForm()" class="h-9 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold text-xs flex items-center gap-1.5">
                    <i data-lucide="plus" class="w-4 h-4"></i>
                    <span>${uiState.showNewForm ? 'Đóng form Check-in' : 'Nhập Check-in mới'}</span>
                  </button>
                  <button type="button" onclick="window.KNCheckin?.printReport()" class="h-9 px-3.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold flex items-center gap-1.5">
                    <i data-lucide="printer" class="w-3.5 h-3.5"></i>
                    <span>In Báo cáo VAS A4</span>
                  </button>
                `
                : ''
            }
          </div>
        </div>

        <!-- Pain Spike Red-Flag Alert -->
        ${
          summary.painSpikeAlert.active
            ? `
              <div class="rounded-xl border px-4 py-3.5 flex items-start gap-3 ${
                summary.painSpikeAlert.severity === 'danger'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
              }">
                <i data-lucide="alert-triangle" class="w-5 h-5 shrink-0 mt-0.5"></i>
                <div class="text-xs leading-relaxed">
                  <div class="font-bold uppercase tracking-wider text-[11px]">Cảnh báo Lâm sàng Điểm đau VAS</div>
                  <p class="mt-0.5">${esc(summary.painSpikeAlert.message)}</p>
                </div>
              </div>
            `
            : ''
        }

        <!-- Client 1-minute Check-in Form (always visible in Client Mode; toggleable in Coach Mode) -->
        ${isClientRole || uiState.showNewForm ? renderCheckinSubmissionForm(client, nextWeekNum, isClientRole) : ''}

        <!-- 4 KPI Summary Cards -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
            <div class="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Điểm đau VAS hiện tại</div>
            <div class="mt-1.5 flex items-baseline gap-2">
              <span class="text-2xl font-bold font-mono tabular-nums ${summary.latestVas !== null ? getVasMeta(summary.latestVas).textClass : ''}">
                ${summary.latestVas !== null ? `${summary.latestVas}/10` : '--'}
              </span>
              ${
                summary.firstVas !== null && summary.totalCount >= 2
                  ? `<span class="text-xs font-mono text-zinc-400">(Đầu vào: ${summary.firstVas})</span>`
                  : ''
              }
            </div>
            <div class="mt-1 text-[11px] font-medium ${summary.vasDelta !== null && summary.vasDelta < 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500'}">
              ${esc(vasDeltaDisplay)}
            </div>
          </div>

          <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
            <div class="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Chấm kỹ thuật (Form)</div>
            <div class="mt-1.5 flex items-baseline gap-2">
              <span class="text-2xl font-bold font-mono tabular-nums ${summary.pendingCount > 0 ? 'text-amber-500' : 'text-emerald-500'}">
                ${summary.pendingCount}
              </span>
              <span class="text-xs text-zinc-500">chờ PT chấm</span>
            </div>
            <div class="mt-1 text-[11px] text-zinc-500">Đã phản hồi ${summary.reviewedCount}/${summary.totalCount} tuần</div>
          </div>

          <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
            <div class="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Tuân thủ Tập / Ăn TB</div>
            <div class="mt-1.5 text-2xl font-bold font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
              ${summary.avgTrainingAdherence !== null ? `${summary.avgTrainingAdherence}%` : '--'}
              <span class="text-sm font-normal text-zinc-400">/ ${summary.avgNutritionAdherence !== null ? `${summary.avgNutritionAdherence}%` : '--'}</span>
            </div>
            <div class="mt-1 text-[11px] text-zinc-500">Trung bình ${summary.totalCount} tuần check-in</div>
          </div>

          <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
            <div class="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Giấc ngủ & Độ mỏi TB</div>
            <div class="mt-1.5 text-2xl font-bold font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
              ${summary.avgSleepHours !== null ? `${summary.avgSleepHours}h` : '--'}
              <span class="text-sm font-normal text-zinc-400">· Mỏi ${summary.avgFatigue ?? '--'}/10</span>
            </div>
            <div class="mt-1 text-[11px] text-zinc-500">Tương quan phục hồi hệ thần kinh</div>
          </div>
        </div>

        <!-- VAS 0-10 Weekly Trend Chart -->
        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold">Biểu đồ Diễn tiến Điểm đau khớp (VAS 0–10) & Độ mỏi theo tuần</h3>
              <p class="text-xs text-zinc-500 mt-0.5">Đường liền cam/xanh thể hiện điểm đau khớp VAS (thấp hơn = hồi phục tốt); đường nét đứt xanh dương là độ mỏi cơ thể.</p>
            </div>
            <div class="flex items-center gap-4 text-[11px] font-semibold shrink-0">
              <span class="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <span class="w-3 h-0.5 bg-amber-500 inline-block"></span> Đau khớp VAS
              </span>
              <span class="inline-flex items-center gap-1.5 text-sky-600 dark:text-sky-400">
                <span class="w-3 h-0.5 border-t-2 border-dashed border-sky-400 inline-block"></span> Độ mỏi (1–10)
              </span>
            </div>
          </div>
          <div class="w-full overflow-x-auto">
            ${buildVasTrendSvg(state.entries)}
          </div>
        </div>

        <!-- Check-in History & Coach Form Review Workspace -->
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <!-- Left: Timeline List -->
          <div class="xl:col-span-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-bold">Lịch sử Check-in (${state.entries.length})</h3>
              <div class="inline-flex p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold">
                <button type="button" onclick="window.KNCheckin?.setFilter('all')" class="px-2 py-1 rounded ${uiState.filter === 'all' ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm' : 'text-zinc-500'}">Tất cả</button>
                <button type="button" onclick="window.KNCheckin?.setFilter('pending')" class="px-2 py-1 rounded ${uiState.filter === 'pending' ? 'bg-amber-500 text-zinc-950 font-bold' : 'text-zinc-500'}">Chờ chấm (${summary.pendingCount})</button>
                <button type="button" onclick="window.KNCheckin?.setFilter('reviewed')" class="px-2 py-1 rounded ${uiState.filter === 'reviewed' ? 'bg-emerald-500 text-zinc-950 font-bold' : 'text-zinc-500'}">Đã chấm</button>
              </div>
            </div>

            ${
              filteredEntries.length === 0
                ? `<div class="p-6 text-center text-xs text-zinc-500 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-lg">Không có bản ghi nào trong mục lọc này.</div>`
                : `
                  <div class="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                    ${filteredEntries
                      .map((e) => {
                        const isSelected = selectedEntry && selectedEntry.id === e.id;
                        const vasMeta = getVasMeta(e.painVas);
                        const hasVideo = Boolean(sanitizeVideoUrl(e.videoUrl));
                        return `
                          <button
                            type="button"
                            onclick="window.KNCheckin?.selectEntry('${esc(e.id)}')"
                            class="w-full text-left p-3.5 rounded-xl border transition-colors ${
                              isSelected
                                ? 'border-emerald-500 bg-emerald-500/10'
                                : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-950/50'
                            }"
                          >
                            <div class="flex items-center justify-between gap-2">
                              <div class="flex items-center gap-2 min-w-0">
                                <span class="font-bold text-xs text-zinc-900 dark:text-zinc-100">${esc(e.weekLabel)}</span>
                                <span class="text-[11px] font-mono text-zinc-500">${esc(e.date)}</span>
                              </div>
                              <span class="px-2 py-0.5 rounded border text-[10px] font-mono font-bold ${vasMeta.badgeClass}">
                                VAS ${e.painVas}/10
                              </span>
                            </div>
                            <div class="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400 truncate">
                              ${esc(e.painRegion || 'Không ghi nhận vùng đau')}
                            </div>
                            <div class="mt-2 flex items-center justify-between gap-2 text-[11px]">
                              <span class="text-zinc-500 truncate">
                                ${hasVideo ? `Video: ${esc(e.videoExercise || detectVideoPlatform(e.videoUrl))}` : 'Không kèm video'}
                              </span>
                              <span class="font-semibold shrink-0 ${e.reviewStatus === 'reviewed' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}">
                                ${e.reviewStatus === 'reviewed' ? 'Đã phản hồi' : 'Chờ PT chấm'}
                              </span>
                            </div>
                          </button>
                        `;
                      })
                      .join('')}
                  </div>
                `
            }
          </div>

          <!-- Right: Detail & Form Review Panel -->
          <div class="xl:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-5">
            ${
              !selectedEntry
                ? `<div class="h-full min-h-[260px] flex flex-col items-center justify-center text-center text-xs text-zinc-500">Chọn một tuần check-in bên trái để xem chi tiết & chấm sửa kỹ thuật.</div>`
                : `
                  <div class="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-4">
                    <div>
                      <div class="flex items-center gap-2">
                        <h3 class="text-base font-bold">${esc(selectedEntry.weekLabel)} · ${esc(selectedEntry.date)}</h3>
                        <span class="px-2 py-0.5 rounded border text-[11px] font-mono font-bold ${getVasMeta(selectedEntry.painVas).badgeClass}">
                          VAS ${selectedEntry.painVas}/10
                        </span>
                      </div>
                      <p class="text-xs text-zinc-500 mt-1">
                        Vùng khớp: <strong class="text-zinc-800 dark:text-zinc-200">${esc(selectedEntry.painRegion || 'Không đau')}</strong>
                        ${selectedEntry.painTrigger ? ` · Kích phát: ${esc(selectedEntry.painTrigger)}` : ''}
                      </p>
                    </div>
                    <div class="flex items-center gap-2">
                      ${
                        !isClientRole
                          ? `
                            <button type="button" onclick="window.KNCheckin?.copyZaloFeedback('${esc(selectedEntry.id)}')" class="h-8 px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-500/25 flex items-center gap-1.5">
                              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                              <span>Sao chép gửi Zalo</span>
                            </button>
                            <button type="button" onclick="window.KNCheckin?.deleteEntry('${esc(selectedEntry.id)}')" class="h-8 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs text-rose-500 hover:bg-rose-500/10">
                              Xóa
                            </button>
                          `
                          : ''
                      }
                    </div>
                  </div>

                  <!-- Check-in metrics strip -->
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div class="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800">
                      <div class="text-[10px] uppercase text-zinc-500 font-semibold">Giấc ngủ</div>
                      <div class="font-mono font-bold mt-1">${selectedEntry.sleepHours}h · ${selectedEntry.sleepQuality}/10</div>
                    </div>
                    <div class="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800">
                      <div class="text-[10px] uppercase text-zinc-500 font-semibold">Độ mỏi cơ</div>
                      <div class="font-mono font-bold mt-1">${selectedEntry.fatigueScore}/10</div>
                    </div>
                    <div class="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800">
                      <div class="text-[10px] uppercase text-zinc-500 font-semibold">Tuân thủ Tập / Ăn</div>
                      <div class="font-mono font-bold mt-1">${selectedEntry.trainingAdherencePct}% / ${selectedEntry.nutritionAdherencePct}%</div>
                    </div>
                    <div class="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800">
                      <div class="text-[10px] uppercase text-zinc-500 font-semibold">Cân nặng sáng</div>
                      <div class="font-mono font-bold mt-1">${selectedEntry.weightKg !== null ? `${selectedEntry.weightKg} kg` : '--'}</div>
                    </div>
                  </div>

                  <!-- Client note & Video Form Link -->
                  <div class="space-y-3">
                    ${
                      selectedEntry.clientNotes
                        ? `
                          <div class="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 text-xs">
                            <div class="text-[10px] uppercase font-bold tracking-wider text-zinc-400 mb-1">Ghi chú từ học viên</div>
                            <p class="text-zinc-700 dark:text-zinc-300 leading-relaxed">${esc(selectedEntry.clientNotes)}</p>
                          </div>
                        `
                        : ''
                    }

                    <div class="p-3.5 rounded-xl border border-sky-500/30 bg-sky-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div class="min-w-0">
                        <div class="text-[10px] uppercase font-bold tracking-wider text-sky-600 dark:text-sky-400">Video quay động tác (Form Review)</div>
                        <div class="text-xs font-bold text-zinc-900 dark:text-zinc-100 mt-0.5 truncate">
                          ${esc(selectedEntry.videoExercise || 'Chưa ghi tên bài tập')}
                        </div>
                        <div class="text-[11px] text-zinc-500 truncate mt-0.5">
                          ${safeSelectedVideo ? `${detectVideoPlatform(safeSelectedVideo)} · ${esc(safeSelectedVideo)}` : 'Học viên chưa đính kèm link video tuần này'}
                        </div>
                      </div>
                      ${
                        safeSelectedVideo
                          ? `
                            <a
                              href="${esc(safeSelectedVideo)}"
                              target="_blank"
                              rel="noopener noreferrer"
                              class="h-9 px-3.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs inline-flex items-center gap-1.5 shrink-0"
                            >
                              <i data-lucide="play-circle" class="w-4 h-4"></i>
                              <span>Mở Video chấm Form</span>
                            </a>
                          `
                          : ''
                      }
                    </div>
                  </div>

                  <!-- Coach Form Review Grading Section -->
                  ${
                    isClientRole
                      ? `
                        <div class="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3 text-xs">
                          <div class="flex items-center justify-between gap-2">
                            <h4 class="font-bold text-emerald-700 dark:text-emerald-300">Phản hồi Chấm kỹ thuật từ HLV</h4>
                            <span class="px-2 py-0.5 rounded border text-[11px] font-semibold ${getFormRatingMeta(selectedEntry.formRating).className}">
                              ${esc(getFormRatingMeta(selectedEntry.formRating).label)}
                            </span>
                          </div>
                          ${
                            selectedEntry.reviewStatus === 'reviewed'
                              ? `
                                <div class="space-y-2 leading-relaxed">
                                  ${selectedEntry.coachStrengths ? `<p><strong class="text-emerald-600 dark:text-emerald-400">Điểm làm tốt:</strong> ${esc(selectedEntry.coachStrengths)}</p>` : ''}
                                  ${selectedEntry.coachCues ? `<p><strong class="text-amber-600 dark:text-amber-400">Sửa kỹ thuật (Form Cues):</strong> ${esc(selectedEntry.coachCues)}</p>` : ''}
                                  ${selectedEntry.coachLoadAdjustment ? `<p><strong class="text-sky-600 dark:text-sky-400">Điều chỉnh tuần tới:</strong> ${esc(selectedEntry.coachLoadAdjustment)}</p>` : ''}
                                </div>
                              `
                              : `<p class="text-zinc-500">HLV đang xem video và sẽ phản hồi sửa form trong thời gian sớm nhất.</p>`
                          }
                        </div>
                      `
                      : `
                        <form onsubmit="window.KNCheckin?.saveCoachReview(event, '${esc(selectedEntry.id)}')" class="space-y-3.5 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-xs">
                          <div class="flex items-center justify-between gap-2">
                            <h4 class="text-sm font-bold">Chấm kỹ thuật & Ghi chú sửa Form của PT</h4>
                            ${
                              selectedEntry.reviewedAt
                                ? `<span class="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">Đã chấm ngày ${esc(selectedEntry.reviewedAt)}</span>`
                                : `<span class="text-[11px] font-semibold text-amber-600 dark:text-amber-400">Chưa chấm</span>`
                            }
                          </div>

                          <div>
                            <label class="block font-semibold text-zinc-500 mb-1.5">Xếp loại kỹ thuật động tác</label>
                            <input id="fr-rating" type="hidden" value="${activeRating}" />
                            <div class="grid grid-cols-3 gap-2">
                              ${(
                                [
                                  { id: 'excellent', label: 'Đạt chuẩn' },
                                  { id: 'minor_fix', label: 'Tinh chỉnh nhẹ' },
                                  { id: 'needs_correction', label: 'Cần sửa ngay' },
                                ] as Array<{ id: FormReviewRating; label: string }>
                              )
                                .map((opt) => {
                                  const isOn = activeRating === opt.id;
                                  const cls = isOn
                                    ? opt.id === 'excellent'
                                      ? 'border-emerald-500 bg-emerald-500 text-zinc-950 font-bold'
                                      : opt.id === 'minor_fix'
                                        ? 'border-amber-500 bg-amber-500 text-zinc-950 font-bold'
                                        : 'border-rose-500 bg-rose-500 text-white font-bold'
                                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800';
                                  return `
                                    <button type="button" onclick="window.KNCheckin?.setDraftFormRating('${opt.id}', '${esc(selectedEntry.id)}')" class="h-9 rounded-lg border text-xs transition-colors ${cls}">
                                      ${opt.label}
                                    </button>
                                  `;
                                })
                                .join('')}
                            </div>
                          </div>

                          <div>
                            <label class="block font-semibold text-zinc-500 mb-1">Điểm học viên làm tốt (Củng cố tự tin)</label>
                            <textarea id="fr-strengths" rows="2" placeholder="VD: Trục lưng giữ ổn định, tốc độ hạ tạ 3 giây kiểm soát rất tốt..." class="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2">${esc(selectedEntry.coachStrengths)}</textarea>
                          </div>

                          <div>
                            <label class="block font-semibold text-zinc-500 mb-1">Ghi chú sửa kỹ thuật cụ thể (Coaching Cues)</label>
                            <textarea id="fr-cues" rows="2" placeholder="VD: Giây 0:12 gối phải hơi đổ vào trong — tuần tới tập thêm miniband quanh gối & mở mũi chân 15°..." class="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2">${esc(selectedEntry.coachCues)}</textarea>
                          </div>

                          <div>
                            <label class="block font-semibold text-zinc-500 mb-1">Điều chỉnh tải trọng / biên độ tuần tới</label>
                            <input id="fr-load" type="text" value="${esc(selectedEntry.coachLoadAdjustment)}" placeholder="VD: Giữ nguyên mức tạ, thu gọn góc gập gối ≤ 70° hoặc tăng 2.5kg nếu VAS ≤ 2..." class="w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3" />
                          </div>

                          <div class="flex flex-wrap items-center justify-end gap-2 pt-1">
                            <button type="submit" class="h-10 px-5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold text-xs flex items-center gap-2">
                              <i data-lucide="check-circle-2" class="w-4 h-4"></i>
                              <span>Lưu chấm Form & Đánh dấu Đã phản hồi</span>
                            </button>
                          </div>
                        </form>
                      `
                  }
                `
            }
          </div>
        </div>
      </div>
    `;
  }

  return {
    renderView,

    setFilter: (filter: 'all' | 'pending' | 'reviewed') => {
      uiState.filter = filter;
      bridge.renderMainViewport();
    },

    selectEntry: (entryId: string) => {
      uiState.selectedEntryId = entryId;
      const client = bridge.getActiveClient();
      if (client) {
        const st = ensureClientCheckinState(client);
        const found = st.entries.find((e) => e.id === entryId);
        if (found?.formRating) uiState.draftFormRating = found.formRating;
      }
      bridge.renderMainViewport();
    },

    toggleNewForm: (force?: boolean) => {
      uiState.showNewForm = typeof force === 'boolean' ? force : !uiState.showNewForm;
      bridge.renderMainViewport();
    },

    setDraftVas: (vas: number) => {
      uiState.draftVas = Math.max(0, Math.min(10, Math.round(vas)));
      bridge.renderMainViewport();
    },

    setDraftFormRating: (rating: FormReviewRating, entryId: string) => {
      uiState.draftFormRating = rating;
      const client = bridge.getActiveClient();
      if (client) {
        const st = ensureClientCheckinState(client);
        const entry = st.entries.find((e) => e.id === entryId);
        if (entry) entry.formRating = rating;
      }
      bridge.renderMainViewport();
    },

    submitCheckin: (e: Event) => {
      e.preventDefault();
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientCheckinState(client);

      const readVal = (id: string) =>
        (document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | null)?.value ?? '';

      const rawUrl = readVal('chk-video-url').trim();
      const safeUrl = sanitizeVideoUrl(rawUrl);
      if (rawUrl && !safeUrl) {
        bridge.showToast('Link video không hợp lệ. Vui lòng nhập link bắt đầu bằng https:// hoặc http://.', 'warning');
        return;
      }

      const weightRaw = parseFloat(readVal('chk-weight'));
      const newEntry: WeeklyCheckinEntry = {
        id: `chk-${Date.now()}`,
        date: readVal('chk-date') || todayIso(),
        weekLabel: readVal('chk-week-label').trim() || `Tuần ${st.entries.length + 1}`,
        painVas: Math.max(0, Math.min(10, Number(readVal('chk-pain-vas') || uiState.draftVas))),
        painRegion: readVal('chk-pain-region').trim() || (uiState.draftVas === 0 ? 'Không đau' : 'Khớp đang theo dõi'),
        painTrigger: readVal('chk-pain-trigger').trim(),
        sleepHours: Math.max(2, Math.min(14, parseFloat(readVal('chk-sleep-hrs')) || 7)),
        sleepQuality: Math.max(1, Math.min(10, parseInt(readVal('chk-sleep-q'), 10) || 7)),
        fatigueScore: Math.max(1, Math.min(10, parseInt(readVal('chk-fatigue'), 10) || 5)),
        trainingAdherencePct: Math.max(0, Math.min(100, parseInt(readVal('chk-adhere-train'), 10) || 85)),
        nutritionAdherencePct: Math.max(0, Math.min(100, parseInt(readVal('chk-adhere-nutri'), 10) || 80)),
        weightKg: Number.isFinite(weightRaw) && weightRaw > 20 ? Number(weightRaw.toFixed(1)) : null,
        videoExercise: readVal('chk-video-ex').trim(),
        videoUrl: safeUrl,
        clientNotes: readVal('chk-notes').trim(),
        reviewStatus: 'pending',
        formRating: null,
        coachStrengths: '',
        coachCues: '',
        coachLoadAdjustment: '',
        reviewedAt: null,
      };

      st.entries.push(newEntry);
      st.entries.sort((a, b) => String(a.date).localeCompare(String(b.date)));
      if (newEntry.weightKg !== null) {
        client.weight = newEntry.weightKg;
      }
      uiState.selectedEntryId = newEntry.id;
      uiState.showNewForm = false;
      bridge.showToast(`Đã gửi ${newEntry.weekLabel} (VAS ${newEntry.painVas}/10) vào hồ sơ học viên.`);
      rerender();
    },

    saveCoachReview: (e: Event, entryId: string) => {
      e.preventDefault();
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientCheckinState(client);
      const entry = st.entries.find((item) => item.id === entryId);
      if (!entry) return;

      const readVal = (id: string) =>
        (document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | null)?.value ?? '';

      const ratingVal = readVal('fr-rating') as FormReviewRating;
      entry.formRating =
        ratingVal === 'excellent' || ratingVal === 'minor_fix' || ratingVal === 'needs_correction'
          ? ratingVal
          : uiState.draftFormRating;
      entry.coachStrengths = readVal('fr-strengths').trim();
      entry.coachCues = readVal('fr-cues').trim();
      entry.coachLoadAdjustment = readVal('fr-load').trim();
      entry.reviewStatus = 'reviewed';
      entry.reviewedAt = todayIso();

      bridge.showToast(`Đã lưu phản hồi chấm kỹ thuật ${entry.weekLabel}.`);
      rerender();
    },

    copyZaloFeedback: (entryId: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientCheckinState(client);
      const entry = st.entries.find((item) => item.id === entryId);
      if (!entry) return;
      const coach = bridge.getCoachProfile();
      const text = buildZaloFeedbackText(client, entry, coach.coachName || coach.brandName || 'HLV');

      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard
          .writeText(text)
          .then(() => bridge.showToast('Đã sao chép phản hồi Check-in & Form — dán trực tiếp vào Zalo!'))
          .catch(() => bridge.showToast('Không thể truy cập clipboard tự động.', 'warning'));
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        bridge.showToast('Đã sao chép phản hồi gửi Zalo!');
      }
    },

    deleteEntry: (entryId: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientCheckinState(client);
      st.entries = st.entries.filter((e) => e.id !== entryId);
      if (uiState.selectedEntryId === entryId) {
        uiState.selectedEntryId = st.entries[st.entries.length - 1]?.id || null;
      }
      bridge.showToast('Đã xóa bản ghi check-in tuần.');
      rerender();
    },

    printReport: () => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientCheckinState(client);
      const sheet = document.getElementById('print-report-sheet');
      if (!sheet) {
        bridge.showToast('Không tìm thấy khung in A4 (#print-report-sheet).', 'error');
        return;
      }
      sheet.innerHTML = buildPrintableCheckinReportHtml(bridge, client, st.entries);
      window.print();
    },
  };
}
