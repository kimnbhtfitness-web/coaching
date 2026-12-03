import type { KNHostBridge, KNHostClient } from '../rehab/rehabView';
import {
  buildTrendChartSvg,
  computeLeanMass,
  ensureClientBodyProgressState,
  getSortedLogs,
  summarizeBodyProgress,
} from './bodyEngine';
import {
  buildPhotoInlineStyle,
  DEFAULT_PHOTO_ADJUSTMENTS,
  exportBeforeAfterCompositePng,
  normalizePhotoAdjust,
  renderAnatomicalGridHtml,
} from './photoSync';
import type {
  BodyMeasurementLog,
  ClientBodyProgressState,
  PhotoAdjustments,
  PhotoAngle,
} from './types';

type ChartTab = 'weight_lbm' | 'body_fat' | 'circumferences';
type CompareMode = 'slider' | 'side_by_side' | 'ghost';

const uiState = {
  chartTab: 'weight_lbm' as ChartTab,
  compareMode: 'slider' as CompareMode,
  showGrid: true,
  ghostOpacity: 50,
  editSide: 'right' as 'left' | 'right',
};

const ANGLE_LABELS: Record<PhotoAngle, string> = {
  front: 'Chính diện (Front)',
  side: 'Nghiêng (Side)',
  back: 'Mặt sau (Back)',
};

function esc(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatDelta(val: number | null, unit: string, lowerIsBetter = true): string {
  if (val === null) return 'Chưa đủ dữ liệu so sánh';
  if (val === 0) return `Ổn định (0 ${unit})`;
  const sign = val > 0 ? '+' : '';
  const good = lowerIsBetter ? val < 0 : val > 0;
  const cls = good
    ? 'text-emerald-600 dark:text-emerald-400'
    : 'text-amber-600 dark:text-amber-400';
  return `<span class="${cls} font-semibold">${sign}${val} ${unit}</span> so với đầu vào`;
}

function compressImageFile(file: File, maxDim = 720, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được tệp ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Ảnh không hợp lệ.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function renderBeforeAfterSection(
  state: ClientBodyProgressState,
  role: 'coach' | 'client'
): string {
  const photos = state.photos;
  const leftPhoto =
    photos.find((p) => p.id === state.compareLeftId) || photos[0] || null;
  const rightPhoto =
    photos.find((p) => p.id === state.compareRightId) ||
    (photos.length >= 2 ? photos[photos.length - 1] : null);

  const sliderPct = Math.max(5, Math.min(95, state.compareSliderPct ?? 50));
  const leftAdj = normalizePhotoAdjust(leftPhoto?.adjust);
  const rightAdj = normalizePhotoAdjust(rightPhoto?.adjust);
  const activePhoto = uiState.editSide === 'left' ? leftPhoto : rightPhoto;
  const activeAdj = uiState.editSide === 'left' ? leftAdj : rightAdj;
  const gridOverlay = uiState.showGrid ? renderAnatomicalGridHtml() : '';

  return `
    <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-5">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-zinc-100 dark:border-zinc-800">
        <div>
          <h3 class="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
            So sánh & Căn chỉnh Ảnh Hình thể Trước – Sau (Before / After Sync Studio)
          </h3>
          <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Căn khớp tỷ lệ cơ thể bằng lưới gióng trục, chế độ chồng mờ, zoom/xoay/chỉnh sáng và xuất ảnh ghép PNG sắc nét.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onclick="window.KNBody.setCompareMode('slider')"
            class="px-2.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap ${
              uiState.compareMode === 'slider'
                ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-emerald-600 dark:border-emerald-600'
                : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
            }"
          >
            Thanh kéo
          </button>
          <button
            type="button"
            onclick="window.KNBody.setCompareMode('side_by_side')"
            class="px-2.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap ${
              uiState.compareMode === 'side_by_side'
                ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-emerald-600 dark:border-emerald-600'
                : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
            }"
          >
            Song song
          </button>
          <button
            type="button"
            onclick="window.KNBody.setCompareMode('ghost')"
            class="px-2.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap ${
              uiState.compareMode === 'ghost'
                ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-emerald-600 dark:border-emerald-600'
                : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
            }"
          >
            Chồng mờ căn khớp
          </button>
          <button
            type="button"
            onclick="window.KNBody.toggleGrid()"
            class="px-2.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap ${
              uiState.showGrid
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800'
            }"
          >
            Lưới gióng trục
          </button>
          ${
            leftPhoto && rightPhoto
              ? `
                <button
                  type="button"
                  onclick="window.KNBody.exportComposite()"
                  class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white whitespace-nowrap"
                >
                  Tải ảnh ghép PNG
                </button>
              `
              : ''
          }
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- Comparator Stage + Photo Sync Editor -->
        <div class="lg:col-span-7 space-y-4">
          ${
            leftPhoto && rightPhoto
              ? uiState.compareMode === 'slider'
                ? `
                <div class="relative w-full aspect-[4/3] rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-950 select-none">
                  <!-- Right (After) full background -->
                  <img
                    data-kn-ba-img="right"
                    src="${rightPhoto.imageDataUrl}"
                    alt="${esc(rightPhoto.label)}"
                    class="absolute inset-0 w-full h-full object-contain bg-zinc-950"
                    style="${buildPhotoInlineStyle(rightAdj)}"
                  />
                  <!-- Left (Before) clipped by sliderPct -->
                  <div
                    id="kn-ba-left-clip"
                    class="absolute inset-0 overflow-hidden"
                    style="clip-path: inset(0 ${100 - sliderPct}% 0 0);"
                  >
                    <img
                      data-kn-ba-img="left"
                      src="${leftPhoto.imageDataUrl}"
                      alt="${esc(leftPhoto.label)}"
                      class="w-full h-full object-contain bg-zinc-950"
                      style="${buildPhotoInlineStyle(leftAdj)}"
                    />
                  </div>
                  ${gridOverlay}
                  <!-- Divider Line -->
                  <div
                    id="kn-ba-divider"
                    class="absolute top-0 bottom-0 w-0.5 bg-emerald-400 pointer-events-none z-20"
                    style="left: ${sliderPct}%;"
                  ></div>
                  <!-- Captions -->
                  <div class="absolute top-2.5 left-2.5 z-20 px-2.5 py-1 rounded bg-zinc-950/80 text-[11px] font-mono text-white">
                    TRƯỚC · ${esc(leftPhoto.date)}${leftPhoto.weightKg ? ` · ${leftPhoto.weightKg}kg` : ''}
                  </div>
                  <div class="absolute top-2.5 right-2.5 z-20 px-2.5 py-1 rounded bg-emerald-600/90 text-[11px] font-mono text-white">
                    SAU · ${esc(rightPhoto.date)}${rightPhoto.weightKg ? ` · ${rightPhoto.weightKg}kg` : ''}
                  </div>
                </div>
                <div class="flex items-center gap-3">
                  <span class="text-[11px] font-mono text-zinc-500 shrink-0">Trước</span>
                  <input
                    type="range"
                    min="5"
                    max="95"
                    value="${sliderPct}"
                    oninput="window.KNBody.liveSlide(Number(this.value))"
                    onchange="window.KNBody.commitSlide(Number(this.value))"
                    class="flex-1 accent-emerald-500 cursor-pointer"
                  />
                  <span class="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 shrink-0">Sau</span>
                </div>
              `
                : uiState.compareMode === 'ghost'
                  ? `
                  <div class="relative w-full aspect-[4/3] rounded-xl overflow-hidden border border-cyan-500/40 bg-zinc-950 select-none">
                    <img
                      data-kn-ba-img="left"
                      src="${leftPhoto.imageDataUrl}"
                      alt="${esc(leftPhoto.label)}"
                      class="absolute inset-0 w-full h-full object-contain bg-zinc-950"
                      style="${buildPhotoInlineStyle(leftAdj)}"
                    />
                    <img
                      id="kn-ba-ghost-after"
                      data-kn-ba-img="right"
                      src="${rightPhoto.imageDataUrl}"
                      alt="${esc(rightPhoto.label)}"
                      class="absolute inset-0 w-full h-full object-contain"
                      style="${buildPhotoInlineStyle(rightAdj)} opacity: ${(uiState.ghostOpacity / 100).toFixed(2)};"
                    />
                    ${gridOverlay}
                    <div class="absolute top-2.5 left-2.5 z-20 px-2.5 py-1 rounded bg-cyan-950/85 border border-cyan-400/40 text-[11px] font-mono text-cyan-200">
                      CHỒNG MỜ CĂN KHỚP · Ảnh Sau ${uiState.ghostOpacity}%
                    </div>
                  </div>
                  <div class="flex items-center gap-3">
                    <span class="text-[11px] font-mono text-zinc-500 shrink-0">Ảnh Trước (0%)</span>
                    <input
                      type="range"
                      min="15"
                      max="85"
                      value="${uiState.ghostOpacity}"
                      oninput="window.KNBody.liveGhostOpacity(Number(this.value))"
                      class="flex-1 accent-cyan-500 cursor-pointer"
                    />
                    <span class="text-[11px] font-mono text-cyan-500 shrink-0">Ảnh Sau (100%)</span>
                  </div>
                `
                  : `
                  <div class="grid grid-cols-2 gap-3">
                    <div class="rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-950">
                      <div class="px-3 py-1.5 bg-zinc-900 text-[11px] font-mono text-zinc-200 flex justify-between">
                        <span>TRƯỚC · ${esc(leftPhoto.label)}</span>
                        <span>${esc(leftPhoto.date)}${leftPhoto.weightKg ? ` · ${leftPhoto.weightKg}kg` : ''}</span>
                      </div>
                      <div class="relative aspect-[3/4] w-full overflow-hidden bg-zinc-950">
                        <img data-kn-ba-img="left" src="${leftPhoto.imageDataUrl}" alt="${esc(leftPhoto.label)}" class="w-full h-full object-contain" style="${buildPhotoInlineStyle(leftAdj)}" />
                        ${gridOverlay}
                      </div>
                    </div>
                    <div class="rounded-xl overflow-hidden border border-emerald-500/60 bg-zinc-950">
                      <div class="px-3 py-1.5 bg-emerald-700 text-[11px] font-mono text-white flex justify-between">
                        <span>SAU · ${esc(rightPhoto.label)}</span>
                        <span>${esc(rightPhoto.date)}${rightPhoto.weightKg ? ` · ${rightPhoto.weightKg}kg` : ''}</span>
                      </div>
                      <div class="relative aspect-[3/4] w-full overflow-hidden bg-zinc-950">
                        <img data-kn-ba-img="right" src="${rightPhoto.imageDataUrl}" alt="${esc(rightPhoto.label)}" class="w-full h-full object-contain" style="${buildPhotoInlineStyle(rightAdj)}" />
                        ${gridOverlay}
                      </div>
                    </div>
                  </div>
                `
              : `
              <div class="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-950/50 p-8 text-center space-y-2">
                <div class="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  ${
                    photos.length === 0
                      ? 'Chưa có ảnh hình thể nào được tải lên'
                      : 'Cần tối thiểu 2 ảnh (Trước & Sau) để mở bộ so sánh tương tác'
                  }
                </div>
                <p class="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
                  Hãy tải lên ảnh đầu vào (Tuần 1) và ảnh định kỳ mỗi 4 tuần cùng góc chụp (Chính diện / Nghiêng) — sau đó dùng công cụ căn chỉnh khung hình & ánh sáng bên dưới để đồng bộ 2 bức ảnh.
                </p>
              </div>
            `
          }

          ${
            leftPhoto && rightPhoto && activePhoto
              ? `
                <!-- Photo Alignment & Lighting Sync Panel -->
                <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60 p-4 space-y-3.5 text-xs">
                  <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-zinc-200/80 dark:border-zinc-800">
                    <div class="inline-flex p-0.5 rounded-lg bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-300/60 dark:border-zinc-800">
                      <button
                        type="button"
                        onclick="window.KNBody.setEditSide('left')"
                        class="px-2.5 py-1 rounded-md text-[11px] font-semibold ${uiState.editSide === 'left' ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm' : 'text-zinc-500'}"
                      >
                        Chỉnh Ảnh Trước
                      </button>
                      <button
                        type="button"
                        onclick="window.KNBody.setEditSide('right')"
                        class="px-2.5 py-1 rounded-md text-[11px] font-semibold ${uiState.editSide === 'right' ? 'bg-emerald-600 text-white shadow-sm' : 'text-zinc-500'}"
                      >
                        Chỉnh Ảnh Sau
                      </button>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onclick="window.KNBody.toggleFlipActive()"
                        class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${activeAdj.flipX ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'}"
                      >
                        Lật gương
                      </button>
                      <button
                        type="button"
                        onclick="window.KNBody.copyLightingToActive()"
                        class="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
                      >
                        Khớp sáng từ ảnh kia
                      </button>
                      <button
                        type="button"
                        onclick="window.KNBody.resetActiveAdjust()"
                        class="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                      >
                        Đặt lại gốc
                      </button>
                    </div>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5">
                    <div>
                      <div class="flex justify-between text-[11px] mb-1">
                        <span class="text-zinc-500 font-medium">Phóng to / Khớp tỷ lệ (Zoom)</span>
                        <span id="kn-adj-val-zoom" class="font-mono font-bold">${activeAdj.zoom}%</span>
                      </div>
                      <input type="range" min="100" max="220" step="1" value="${activeAdj.zoom}" oninput="window.KNBody.liveAdjust('zoom', Number(this.value))" onchange="window.KNBody.commitAdjust()" class="w-full accent-emerald-500" />
                    </div>

                    <div>
                      <div class="flex justify-between text-[11px] mb-1">
                        <span class="text-zinc-500 font-medium">Xoay thẳng trục đứng (Rotate)</span>
                        <span id="kn-adj-val-rotateDeg" class="font-mono font-bold">${activeAdj.rotateDeg}°</span>
                      </div>
                      <input type="range" min="-15" max="15" step="0.5" value="${activeAdj.rotateDeg}" oninput="window.KNBody.liveAdjust('rotateDeg', Number(this.value))" onchange="window.KNBody.commitAdjust()" class="w-full accent-emerald-500" />
                    </div>

                    <div>
                      <div class="flex justify-between text-[11px] mb-1">
                        <span class="text-zinc-500 font-medium">Dịch trái / phải (Pan X)</span>
                        <span id="kn-adj-val-panX" class="font-mono font-bold">${activeAdj.panX}%</span>
                      </div>
                      <input type="range" min="-40" max="40" step="1" value="${activeAdj.panX}" oninput="window.KNBody.liveAdjust('panX', Number(this.value))" onchange="window.KNBody.commitAdjust()" class="w-full accent-emerald-500" />
                    </div>

                    <div>
                      <div class="flex justify-between text-[11px] mb-1">
                        <span class="text-zinc-500 font-medium">Dịch lên / xuống (Pan Y)</span>
                        <span id="kn-adj-val-panY" class="font-mono font-bold">${activeAdj.panY}%</span>
                      </div>
                      <input type="range" min="-40" max="40" step="1" value="${activeAdj.panY}" oninput="window.KNBody.liveAdjust('panY', Number(this.value))" onchange="window.KNBody.commitAdjust()" class="w-full accent-emerald-500" />
                    </div>

                    <div>
                      <div class="flex justify-between text-[11px] mb-1">
                        <span class="text-zinc-500 font-medium">Độ sáng (Brightness)</span>
                        <span id="kn-adj-val-brightness" class="font-mono font-bold">${activeAdj.brightness}%</span>
                      </div>
                      <input type="range" min="70" max="140" step="1" value="${activeAdj.brightness}" oninput="window.KNBody.liveAdjust('brightness', Number(this.value))" onchange="window.KNBody.commitAdjust()" class="w-full accent-amber-500" />
                    </div>

                    <div>
                      <div class="flex justify-between text-[11px] mb-1">
                        <span class="text-zinc-500 font-medium">Tương phản (Contrast)</span>
                        <span id="kn-adj-val-contrast" class="font-mono font-bold">${activeAdj.contrast}%</span>
                      </div>
                      <input type="range" min="80" max="135" step="1" value="${activeAdj.contrast}" oninput="window.KNBody.liveAdjust('contrast', Number(this.value))" onchange="window.KNBody.commitAdjust()" class="w-full accent-amber-500" />
                    </div>

                    <div class="sm:col-span-2">
                      <div class="flex justify-between text-[11px] mb-1">
                        <span class="text-zinc-500 font-medium">Độ bão hòa màu da / ánh sáng (Saturate)</span>
                        <span id="kn-adj-val-saturate" class="font-mono font-bold">${activeAdj.saturate}%</span>
                      </div>
                      <input type="range" min="70" max="130" step="1" value="${activeAdj.saturate}" oninput="window.KNBody.liveAdjust('saturate', Number(this.value))" onchange="window.KNBody.commitAdjust()" class="w-full accent-amber-500" />
                    </div>
                  </div>
                </div>
              `
              : ''
          }
        </div>

        <!-- Upload New Progress Photo Form -->
        <div class="lg:col-span-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-4 space-y-3">
          <div class="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            Tải ảnh Tiến bộ mới (Tự nén nhẹ Base64)
          </div>
          <form onsubmit="window.KNBody.handlePhotoUpload(event)" class="space-y-3">
            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="block text-[11px] text-zinc-500 mb-1">Ngày chụp</label>
                <input
                  id="bp-photo-date"
                  type="date"
                  required
                  value="${todayISO()}"
                  class="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono"
                />
              </div>
              <div>
                <label class="block text-[11px] text-zinc-500 mb-1">Góc chụp</label>
                <select
                  id="bp-photo-angle"
                  class="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                >
                  <option value="front">Chính diện (Front)</option>
                  <option value="side">Nghiêng (Side)</option>
                  <option value="back">Mặt sau (Back)</option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-2.5">
              <div class="col-span-2">
                <label class="block text-[11px] text-zinc-500 mb-1">Nhãn mốc thời gian</label>
                <input
                  id="bp-photo-label"
                  type="text"
                  required
                  placeholder="VD: Tuần 1 — Ảnh gốc"
                  class="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                />
              </div>
              <div>
                <label class="block text-[11px] text-zinc-500 mb-1">Cân nặng (kg)</label>
                <input
                  id="bp-photo-weight"
                  type="number"
                  step="0.1"
                  placeholder="52.0"
                  class="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono tabular-nums"
                />
              </div>
            </div>

            <div>
              <label class="block text-[11px] text-zinc-500 mb-1">Chọn tệp ảnh (JPG / PNG / WebP)</label>
              <input
                id="bp-photo-file"
                type="file"
                accept="image/*"
                required
                class="w-full text-xs text-zinc-600 dark:text-zinc-300 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-zinc-200 dark:file:bg-zinc-800 file:text-zinc-800 dark:file:text-zinc-100"
              />
            </div>

            <button
              type="submit"
              class="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
            >
              Lưu Ảnh vào Kho So sánh
            </button>
          </form>
        </div>
      </div>

      ${
        photos.length > 0
          ? `
        <div class="pt-3 border-t border-zinc-100 dark:border-zinc-800">
          <div class="text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2.5">
            Kho Ảnh đã lưu (${photos.length}) — Chọn làm Ảnh Trước / Sau
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            ${photos
              .map((ph) => {
                const isLeft = leftPhoto?.id === ph.id;
                const isRight = rightPhoto?.id === ph.id;
                return `
                  <div class="rounded-xl border ${
                    isLeft || isRight
                      ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/50'
                  } overflow-hidden flex flex-col justify-between">
                    <img src="${ph.imageDataUrl}" alt="${esc(ph.label)}" class="w-full h-28 object-cover bg-zinc-950" />
                    <div class="p-2.5 space-y-1.5">
                      <div class="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">${esc(ph.label)}</div>
                      <div class="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                        ${esc(ph.date)} · ${esc(ANGLE_LABELS[ph.angle].split(' ')[0])}${ph.weightKg ? ` · ${ph.weightKg}kg` : ''}
                      </div>
                      <div class="flex items-center gap-1 pt-1">
                        <button
                          type="button"
                          onclick="window.KNBody.setComparePhoto('left', '${esc(ph.id)}')"
                          class="flex-1 py-1 rounded text-[10px] font-semibold border ${
                            isLeft
                              ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900'
                              : 'border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                          }"
                        >
                          Trước
                        </button>
                        <button
                          type="button"
                          onclick="window.KNBody.setComparePhoto('right', '${esc(ph.id)}')"
                          class="flex-1 py-1 rounded text-[10px] font-semibold border ${
                            isRight
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                          }"
                        >
                          Sau
                        </button>
                        ${
                          role === 'coach'
                            ? `
                          <button
                            type="button"
                            onclick="window.KNBody.deletePhoto('${esc(ph.id)}')"
                            class="px-1.5 py-1 rounded text-[10px] text-zinc-400 hover:text-rose-500"
                            title="Xóa ảnh"
                          >×</button>
                        `
                            : ''
                        }
                      </div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      `
          : ''
      }
    </section>
  `;
}

export function renderBodyProgressView(bridge: KNHostBridge): string {
  const client = bridge.getActiveClient();
  const role = bridge.getRole();

  if (!client) {
    return `
      <div class="max-w-3xl mx-auto rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center">
        <h2 class="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">Chưa chọn học viên</h2>
        <p class="mt-2 text-sm text-zinc-500 dark:text-zinc-400">Hãy chọn một học viên ở thanh điều hướng trên cùng để theo dõi Hình thể & Số đo.</p>
      </div>
    `;
  }

  const state = ensureClientBodyProgressState(client);
  const sortedLogs = getSortedLogs(state.logs);
  const summary = summarizeBodyProgress(state, Number(client.height) || 165);

  const dates = sortedLogs.map((l) => l.date);
  let chartSvg = '';
  let chartLegend = '';
  if (uiState.chartTab === 'weight_lbm') {
    chartSvg = buildTrendChartSvg(dates, [
      { label: 'Cân nặng', color: '#10b981', unit: 'kg', values: sortedLogs.map((l) => l.weightKg) },
      {
        label: 'Khối cơ nạc (LBM)',
        color: '#0ea5e9',
        unit: 'kg',
        values: sortedLogs.map((l) => computeLeanMass(l.weightKg, l.bodyFatPct)),
      },
    ]);
    chartLegend = 'Xanh lá: Cân nặng (kg) · Xanh dương: Khối cơ nạc LBM (kg)';
  } else if (uiState.chartTab === 'body_fat') {
    chartSvg = buildTrendChartSvg(dates, [
      { label: 'Tỷ lệ mỡ', color: '#f59e0b', unit: '%', values: sortedLogs.map((l) => l.bodyFatPct) },
    ]);
    chartLegend = 'Vàng hổ phách: Tỷ lệ mỡ cơ thể (%)';
  } else {
    chartSvg = buildTrendChartSvg(dates, [
      { label: 'Vòng Eo', color: '#10b981', unit: 'cm', values: sortedLogs.map((l) => l.waistCm) },
      { label: 'Vòng Hông', color: '#0ea5e9', unit: 'cm', values: sortedLogs.map((l) => l.hipCm) },
      { label: 'Vòng Đùi', color: '#f59e0b', unit: 'cm', values: sortedLogs.map((l) => l.thighCm) },
    ]);
    chartLegend = 'Xanh lá: Vòng Eo (cm) · Xanh dương: Vòng Hông (cm) · Vàng: Vòng Đùi (cm)';
  }

  return `
    <div class="view-enter space-y-6 pb-10">
      <!-- Header -->
      <div class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div class="text-xs font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Body Transformation Tracker · Số đo & Ảnh Trước–Sau
          </div>
          <h2 class="mt-1 font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            Theo dõi Hình thể & Tiến bộ — ${esc(client.name)}
          </h2>
          <p class="mt-1 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
            Biểu đồ cân nặng, % mỡ, khối cơ nạc (LBM), số đo 5 vòng cơ thể và bộ so sánh ảnh Trước–Sau trực quan.
          </p>
        </div>

        <button
          type="button"
          onclick="window.KNBody.printReport()"
          class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          In / Xuất PDF Hình thể A4
        </button>
      </div>

      <!-- 4 KPI Cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div class="text-xs text-zinc-500 dark:text-zinc-400">Cân nặng Hiện tại</div>
          <div class="mt-1 font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            ${summary.latest ? `${summary.latest.weightKg} <span class="text-xs font-normal text-zinc-500">kg</span>` : '—'}
          </div>
          <div class="mt-1 text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
            ${formatDelta(summary.weightDelta, 'kg', true)}
          </div>
        </div>

        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div class="text-xs text-zinc-500 dark:text-zinc-400">Tỷ lệ Mỡ & Khối cơ nạc (LBM)</div>
          <div class="mt-1 font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400">
            ${summary.latest?.bodyFatPct !== null && summary.latest?.bodyFatPct !== undefined ? `${summary.latest.bodyFatPct}%` : '—'}
            ${
              summary.latestLeanMassKg
                ? `<span class="text-xs font-normal text-sky-600 dark:text-sky-400 ml-1">LBM ${summary.latestLeanMassKg}kg</span>`
                : ''
            }
          </div>
          <div class="mt-1 text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
            ${formatDelta(summary.bodyFatDelta, '%', true)}
          </div>
        </div>

        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div class="text-xs text-zinc-500 dark:text-zinc-400">Vòng Eo & Tỷ lệ Eo/Hông (WHR)</div>
          <div class="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            ${summary.latest?.waistCm ? `${summary.latest.waistCm} <span class="text-xs font-normal text-zinc-500">cm</span>` : '—'}
            ${summary.whr ? `<span class="text-xs font-normal text-zinc-500 ml-1">WHR ${summary.whr}</span>` : ''}
          </div>
          <div class="mt-1 text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
            ${formatDelta(summary.waistDelta, 'cm', true)}
          </div>
        </div>

        <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div class="text-xs text-zinc-500 dark:text-zinc-400">BMI & Tiến độ Mục tiêu</div>
          <div class="mt-1 font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            ${summary.bmi ?? '—'}
            ${
              summary.goalWeightProgressPct !== null
                ? `<span class="text-xs font-semibold text-emerald-600 dark:text-emerald-400 ml-1">${summary.goalWeightProgressPct}% mục tiêu</span>`
                : ''
            }
          </div>
          <div class="mt-1 text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
            Mục tiêu: ${state.targetWeightKg ?? '—'} kg · ${state.targetBodyFatPct ?? '—'}% mỡ
          </div>
        </div>
      </div>

      <!-- Trend Chart + New Measurement Form -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- SVG Trend Chart -->
        <section class="lg:col-span-7 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <div>
              <h3 class="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
                Biểu đồ Diễn biến Chỉ số Cơ thể
              </h3>
              <p class="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">${esc(chartLegend)}</p>
            </div>
            <div class="flex flex-wrap gap-1.5 shrink-0">
              ${(
                [
                  { id: 'weight_lbm', label: 'Cân nặng & Cơ nạc' },
                  { id: 'body_fat', label: '% Mỡ' },
                  { id: 'circumferences', label: 'Vòng Eo / Hông / Đùi' },
                ] as Array<{ id: ChartTab; label: string }>
              )
                .map(
                  (t) => `
                <button
                  type="button"
                  onclick="window.KNBody.setChartTab('${t.id}')"
                  class="px-2.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 ${
                    uiState.chartTab === t.id
                      ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-emerald-600 dark:border-emerald-600'
                      : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
                  }"
                >
                  ${esc(t.label)}
                </button>
              `
                )
                .join('')}
            </div>
          </div>

          ${chartSvg}

          <!-- Target Goals Inline Edit -->
          <div class="pt-3 border-t border-zinc-100 dark:border-zinc-800 grid grid-cols-3 gap-2.5 text-xs">
            <div>
              <label class="block text-[11px] text-zinc-500 mb-1">Mục tiêu Cân nặng (kg)</label>
              <input
                type="number"
                step="0.1"
                value="${state.targetWeightKg ?? ''}"
                onchange="window.KNBody.updateTarget('targetWeightKg', this.value)"
                class="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono tabular-nums"
              />
            </div>
            <div>
              <label class="block text-[11px] text-zinc-500 mb-1">Mục tiêu % Mỡ</label>
              <input
                type="number"
                step="0.5"
                value="${state.targetBodyFatPct ?? ''}"
                onchange="window.KNBody.updateTarget('targetBodyFatPct', this.value)"
                class="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono tabular-nums"
              />
            </div>
            <div>
              <label class="block text-[11px] text-zinc-500 mb-1">Mục tiêu Vòng Eo (cm)</label>
              <input
                type="number"
                step="0.5"
                value="${state.targetWaistCm ?? ''}"
                onchange="window.KNBody.updateTarget('targetWaistCm', this.value)"
                class="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono tabular-nums"
              />
            </div>
          </div>
        </section>

        <!-- Add Measurement Form -->
        <section class="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
          <div class="pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <h3 class="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
              Ghi nhận Lần đo Hình thể Mới
            </h3>
            <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Tự động đồng bộ Cân nặng & % Mỡ mới nhất sang máy tính BMR/TDEE và Dinh dưỡng.
            </p>
          </div>

          <form onsubmit="window.KNBody.addMeasurement(event)" class="space-y-3">
            <div class="grid grid-cols-3 gap-2.5">
              <div>
                <label class="block text-[11px] text-zinc-500 mb-1">Ngày đo</label>
                <input
                  id="bm-date"
                  type="date"
                  required
                  value="${todayISO()}"
                  class="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono"
                />
              </div>
              <div>
                <label class="block text-[11px] text-zinc-500 mb-1">Cân nặng (kg)*</label>
                <input
                  id="bm-weight"
                  type="number"
                  step="0.1"
                  required
                  placeholder="${summary.latest?.weightKg ?? 55}"
                  class="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label class="block text-[11px] text-zinc-500 mb-1">Tỷ lệ mỡ (%)</label>
                <input
                  id="bm-bf"
                  type="number"
                  step="0.1"
                  placeholder="${summary.latest?.bodyFatPct ?? 24}"
                  class="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono tabular-nums"
                />
              </div>
            </div>

            <div class="grid grid-cols-5 gap-2">
              <div>
                <label class="block text-[10px] text-zinc-500 mb-1">Eo (cm)</label>
                <input id="bm-waist" type="number" step="0.5" placeholder="72" class="w-full h-9 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono tabular-nums" />
              </div>
              <div>
                <label class="block text-[10px] text-zinc-500 mb-1">Hông (cm)</label>
                <input id="bm-hip" type="number" step="0.5" placeholder="92" class="w-full h-9 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono tabular-nums" />
              </div>
              <div>
                <label class="block text-[10px] text-zinc-500 mb-1">Ngực (cm)</label>
                <input id="bm-chest" type="number" step="0.5" placeholder="85" class="w-full h-9 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono tabular-nums" />
              </div>
              <div>
                <label class="block text-[10px] text-zinc-500 mb-1">Đùi (cm)</label>
                <input id="bm-thigh" type="number" step="0.5" placeholder="48" class="w-full h-9 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono tabular-nums" />
              </div>
              <div>
                <label class="block text-[10px] text-zinc-500 mb-1">Tay (cm)</label>
                <input id="bm-arm" type="number" step="0.5" placeholder="26" class="w-full h-9 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono tabular-nums" />
              </div>
            </div>

            <div>
              <label class="block text-[11px] text-zinc-500 mb-1">Ghi chú đo đạc</label>
              <input
                id="bm-note"
                type="text"
                placeholder="VD: Đo sáng sớm sau khi thức dậy, InBody / thước dây chuẩn..."
                class="w-full h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs"
              />
            </div>

            <button
              type="submit"
              class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
            >
              Lưu Số đo & Cập nhật Hồ sơ
            </button>
          </form>
        </section>
      </div>

      <!-- Before / After Photo Studio -->
      ${renderBeforeAfterSection(state, role)}

      <!-- Detailed Measurement History Table -->
      <section class="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
            Lịch sử Số đo Cơ thể (${sortedLogs.length} lần đo)
          </h3>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left border-collapse">
            <thead>
              <tr class="border-b border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500 dark:text-zinc-400">
                <th class="py-2 pr-3">Ngày</th>
                <th class="py-2 px-2 text-right">Cân (kg)</th>
                <th class="py-2 px-2 text-right">% Mỡ</th>
                <th class="py-2 px-2 text-right">Cơ nạc (kg)</th>
                <th class="py-2 px-2 text-right">Eo (cm)</th>
                <th class="py-2 px-2 text-right">Hông (cm)</th>
                <th class="py-2 px-2 text-right">Đùi (cm)</th>
                <th class="py-2 px-2">Ghi chú</th>
                ${role === 'coach' ? '<th class="py-2 pl-2 text-right">Xóa</th>' : ''}
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80 font-mono tabular-nums">
              ${sortedLogs
                .slice()
                .reverse()
                .map((log) => {
                  const lbm = computeLeanMass(log.weightKg, log.bodyFatPct);
                  return `
                    <tr>
                      <td class="py-2.5 pr-3 font-medium text-zinc-800 dark:text-zinc-200">${esc(log.date)}</td>
                      <td class="py-2.5 px-2 text-right font-bold text-zinc-900 dark:text-zinc-50">${log.weightKg}</td>
                      <td class="py-2.5 px-2 text-right text-amber-600 dark:text-amber-400">${log.bodyFatPct ?? '—'}</td>
                      <td class="py-2.5 px-2 text-right text-sky-600 dark:text-sky-400">${lbm ?? '—'}</td>
                      <td class="py-2.5 px-2 text-right text-emerald-600 dark:text-emerald-400">${log.waistCm ?? '—'}</td>
                      <td class="py-2.5 px-2 text-right">${log.hipCm ?? '—'}</td>
                      <td class="py-2.5 px-2 text-right">${log.thighCm ?? '—'}</td>
                      <td class="py-2.5 px-2 font-sans text-zinc-600 dark:text-zinc-400 max-w-[220px] truncate">${esc(log.note)}</td>
                      ${
                        role === 'coach'
                          ? `
                        <td class="py-2.5 pl-2 text-right font-sans">
                          <button type="button" onclick="window.KNBody.deleteLog('${esc(log.id)}')" class="text-zinc-400 hover:text-rose-500">×</button>
                        </td>
                      `
                          : ''
                      }
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

function buildPrintableBodyReportHtml(
  bridge: KNHostBridge,
  client: KNHostClient,
  state: ClientBodyProgressState
): string {
  const coach = bridge.getCoachProfile();
  const brand = coach.brandName || 'KN Smart Coaching OS';
  const coachName = coach.coachName || 'Huấn luyện viên Cá nhân';
  const todayStr = new Date().toLocaleDateString('vi-VN');
  const sorted = getSortedLogs(state.logs);
  const summary = summarizeBodyProgress(state, Number(client.height) || 165);

  const leftPhoto =
    state.photos.find((p) => p.id === state.compareLeftId) || state.photos[0] || null;
  const rightPhoto =
    state.photos.find((p) => p.id === state.compareRightId) ||
    (state.photos.length >= 2 ? state.photos[state.photos.length - 1] : null);

  return `
    <div style="font-family:'Be Vietnam Pro',sans-serif;color:#18181b;line-height:1.45;font-size:11px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #10b981;padding-bottom:8px;">
        <div>
          <div style="font-size:17px;font-weight:800;color:#09090b;">${esc(brand)}</div>
          <div style="font-size:11px;color:#52525b;">Báo cáo Tiến bộ Hình thể, Số đo & So sánh Trước–Sau</div>
        </div>
        <div style="text-align:right;font-size:10.5px;color:#3f3f46;">
          <div><strong>HLV:</strong> ${esc(coachName)}</div>
          <div><strong>Ngày xuất:</strong> ${esc(todayStr)}</div>
        </div>
      </div>

      <div style="margin-top:10px;display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#f4f4f5;padding:10px;border-radius:8px;">
        <div>
          <div><strong>Học viên:</strong> ${esc(client.name)} (${client.age ?? 30} tuổi · ${client.height ?? 165} cm)</div>
          <div><strong>Cân nặng hiện tại:</strong> ${summary.latest?.weightKg ?? '—'} kg (Δ ${summary.weightDelta ?? 0} kg)</div>
          <div><strong>Tỷ lệ mỡ & Cơ nạc:</strong> ${summary.latest?.bodyFatPct ?? '—'}% · LBM ${summary.latestLeanMassKg ?? '—'} kg</div>
        </div>
        <div>
          <div><strong>Vòng Eo / WHR:</strong> ${summary.latest?.waistCm ?? '—'} cm (Δ ${summary.waistDelta ?? 0} cm) · WHR ${summary.whr ?? '—'}</div>
          <div><strong>BMI:</strong> ${summary.bmi ?? '—'} · <strong>Mục tiêu:</strong> ${state.targetWeightKg ?? '—'} kg / ${state.targetBodyFatPct ?? '—'}% mỡ</div>
        </div>
      </div>

      ${
        leftPhoto && rightPhoto
          ? `
        <div style="margin-top:12px;">
          <div style="font-size:12px;font-weight:700;color:#059669;margin-bottom:6px;">So sánh Hình ảnh Trước – Sau</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div style="border:1px solid #d4d4d8;border-radius:6px;overflow:hidden;">
              <div style="background:#f4f4f5;padding:4px 8px;font-size:10px;font-weight:700;">TRƯỚC · ${esc(leftPhoto.label)} (${esc(leftPhoto.date)})</div>
              <div style="width:100%;height:240px;overflow:hidden;background:#09090b;display:flex;align-items:center;justify-content:center;">
                <img src="${leftPhoto.imageDataUrl}" style="width:100%;height:100%;object-fit:contain;${buildPhotoInlineStyle(leftPhoto.adjust)}" />
              </div>
            </div>
            <div style="border:1px solid #10b981;border-radius:6px;overflow:hidden;">
              <div style="background:#ecfdf5;padding:4px 8px;font-size:10px;font-weight:700;color:#065f46;">SAU · ${esc(rightPhoto.label)} (${esc(rightPhoto.date)})</div>
              <div style="width:100%;height:240px;overflow:hidden;background:#09090b;display:flex;align-items:center;justify-content:center;">
                <img src="${rightPhoto.imageDataUrl}" style="width:100%;height:100%;object-fit:contain;${buildPhotoInlineStyle(rightPhoto.adjust)}" />
              </div>
            </div>
          </div>
        </div>
      `
          : ''
      }

      <div style="margin-top:12px;">
        <div style="font-size:12px;font-weight:700;color:#059669;margin-bottom:4px;">Lịch sử Số đo Chi tiết</div>
        <table style="width:100%;border-collapse:collapse;font-size:10.5px;border:1px solid #d4d4d8;">
          <thead>
            <tr style="background:#f4f4f5;">
              <th style="padding:5px 7px;text-align:left;">Ngày</th>
              <th style="padding:5px 7px;text-align:right;">Cân (kg)</th>
              <th style="padding:5px 7px;text-align:right;">% Mỡ</th>
              <th style="padding:5px 7px;text-align:right;">Cơ nạc</th>
              <th style="padding:5px 7px;text-align:right;">Eo (cm)</th>
              <th style="padding:5px 7px;text-align:right;">Hông (cm)</th>
              <th style="padding:5px 7px;text-align:right;">Đùi (cm)</th>
              <th style="padding:5px 7px;text-align:left;">Ghi chú</th>
            </tr>
          </thead>
          <tbody>
            ${sorted
              .map(
                (l) => `
              <tr style="border-bottom:1px solid #e4e4e7;">
                <td style="padding:5px 7px;font-family:monospace;">${esc(l.date)}</td>
                <td style="padding:5px 7px;text-align:right;font-family:monospace;font-weight:700;">${l.weightKg}</td>
                <td style="padding:5px 7px;text-align:right;font-family:monospace;">${l.bodyFatPct ?? '—'}</td>
                <td style="padding:5px 7px;text-align:right;font-family:monospace;">${computeLeanMass(l.weightKg, l.bodyFatPct) ?? '—'}</td>
                <td style="padding:5px 7px;text-align:right;font-family:monospace;">${l.waistCm ?? '—'}</td>
                <td style="padding:5px 7px;text-align:right;font-family:monospace;">${l.hipCm ?? '—'}</td>
                <td style="padding:5px 7px;text-align:right;font-family:monospace;">${l.thighCm ?? '—'}</td>
                <td style="padding:5px 7px;">${esc(l.note)}</td>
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

export function createBodyProgressController(bridge: KNHostBridge) {
  const rerender = () => {
    bridge.saveState();
    bridge.renderMainViewport();
  };

  const parseOptNum = (id: string): number | null => {
    const el = document.getElementById(id) as HTMLInputElement | null;
    if (!el || !el.value.trim()) return null;
    const n = Number(el.value);
    return Number.isFinite(n) ? Number(n.toFixed(1)) : null;
  };

  return {
    renderView: () => renderBodyProgressView(bridge),

    setChartTab: (tab: ChartTab) => {
      uiState.chartTab = tab;
      bridge.renderMainViewport();
    },

    setCompareMode: (mode: CompareMode) => {
      uiState.compareMode = mode;
      bridge.renderMainViewport();
    },

    toggleGrid: () => {
      uiState.showGrid = !uiState.showGrid;
      bridge.renderMainViewport();
    },

    setEditSide: (side: 'left' | 'right') => {
      uiState.editSide = side;
      bridge.renderMainViewport();
    },

    liveGhostOpacity: (pct: number) => {
      const clamped = Math.max(15, Math.min(85, Math.round(pct)));
      uiState.ghostOpacity = clamped;
      const el = document.getElementById('kn-ba-ghost-after');
      if (el) el.style.opacity = (clamped / 100).toFixed(2);
    },

    liveAdjust: (
      field: keyof Omit<PhotoAdjustments, 'flipX'>,
      val: number
    ) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientBodyProgressState(client);
      const targetId =
        uiState.editSide === 'left'
          ? st.compareLeftId || st.photos[0]?.id
          : st.compareRightId || st.photos[st.photos.length - 1]?.id;
      const photo = st.photos.find((p) => p.id === targetId);
      if (!photo) return;
      photo.adjust = normalizePhotoAdjust({ ...photo.adjust, [field]: val });

      const suffix = field === 'rotateDeg' ? '°' : '%';
      const valEl = document.getElementById(`kn-adj-val-${field}`);
      if (valEl) valEl.textContent = `${photo.adjust[field]}${suffix}`;

      const imgs = document.querySelectorAll<HTMLImageElement>(
        `img[data-kn-ba-img="${uiState.editSide}"]`
      );
      imgs.forEach((img) => {
        img.style.cssText =
          buildPhotoInlineStyle(photo.adjust) +
          (img.id === 'kn-ba-ghost-after'
            ? ` opacity: ${(uiState.ghostOpacity / 100).toFixed(2)};`
            : '');
      });
    },

    commitAdjust: () => {
      bridge.saveState();
    },

    toggleFlipActive: () => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientBodyProgressState(client);
      const targetId =
        uiState.editSide === 'left'
          ? st.compareLeftId || st.photos[0]?.id
          : st.compareRightId || st.photos[st.photos.length - 1]?.id;
      const photo = st.photos.find((p) => p.id === targetId);
      if (!photo) return;
      const curr = normalizePhotoAdjust(photo.adjust);
      photo.adjust = { ...curr, flipX: !curr.flipX };
      rerender();
    },

    copyLightingToActive: () => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientBodyProgressState(client);
      const left = st.photos.find((p) => p.id === st.compareLeftId) || st.photos[0];
      const right =
        st.photos.find((p) => p.id === st.compareRightId) ||
        (st.photos.length >= 2 ? st.photos[st.photos.length - 1] : null);
      if (!left || !right) return;
      const src = uiState.editSide === 'left' ? right : left;
      const dst = uiState.editSide === 'left' ? left : right;
      const srcAdj = normalizePhotoAdjust(src.adjust);
      const dstAdj = normalizePhotoAdjust(dst.adjust);
      dst.adjust = {
        ...dstAdj,
        brightness: srcAdj.brightness,
        contrast: srcAdj.contrast,
        saturate: srcAdj.saturate,
      };
      bridge.showToast('Đã đồng bộ thông số ánh sáng giữa 2 bức hình.');
      rerender();
    },

    resetActiveAdjust: () => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientBodyProgressState(client);
      const targetId =
        uiState.editSide === 'left'
          ? st.compareLeftId || st.photos[0]?.id
          : st.compareRightId || st.photos[st.photos.length - 1]?.id;
      const photo = st.photos.find((p) => p.id === targetId);
      if (!photo) return;
      photo.adjust = { ...DEFAULT_PHOTO_ADJUSTMENTS };
      bridge.showToast('Đã đặt lại ảnh về khung gốc.');
      rerender();
    },

    exportComposite: async () => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientBodyProgressState(client);
      const left = st.photos.find((p) => p.id === st.compareLeftId) || st.photos[0];
      const right =
        st.photos.find((p) => p.id === st.compareRightId) ||
        (st.photos.length >= 2 ? st.photos[st.photos.length - 1] : null);
      if (!left || !right) {
        bridge.showToast('Cần đủ 2 ảnh Trước và Sau để xuất ảnh ghép.', 'warning');
        return;
      }
      try {
        const coach = bridge.getCoachProfile();
        await exportBeforeAfterCompositePng({
          left: {
            dataUrl: left.imageDataUrl,
            caption: left.date,
            subCaption: left.weightKg ? `${left.weightKg}kg` : left.label,
            adjust: left.adjust,
          },
          right: {
            dataUrl: right.imageDataUrl,
            caption: right.date,
            subCaption: right.weightKg ? `${right.weightKg}kg` : right.label,
            adjust: right.adjust,
          },
          clientName: client.name,
          brandName: coach.brandName,
        });
        bridge.showToast('Đã xuất ảnh ghép Trước–Sau (PNG) đã đồng bộ khung hình & ánh sáng!');
      } catch (err) {
        bridge.showToast(
          err instanceof Error ? err.message : 'Không thể xuất ảnh ghép PNG.',
          'error'
        );
      }
    },

    exportRawComposite: async (opts: {
      left: { dataUrl: string; caption: string; subCaption?: string; adjust?: Partial<PhotoAdjustments> | null };
      right: { dataUrl: string; caption: string; subCaption?: string; adjust?: Partial<PhotoAdjustments> | null };
      clientName: string;
    }) => {
      try {
        const coach = bridge.getCoachProfile();
        await exportBeforeAfterCompositePng({
          ...opts,
          brandName: coach.brandName,
        });
        bridge.showToast('Đã xuất ảnh ghép Trước–Sau (PNG) sắc nét sẵn sàng gửi Zalo!');
      } catch (err) {
        bridge.showToast(
          err instanceof Error ? err.message : 'Không thể xuất ảnh ghép PNG.',
          'error'
        );
      }
    },

    liveSlide: (pct: number) => {
      const clamped = Math.max(5, Math.min(95, pct));
      const clip = document.getElementById('kn-ba-left-clip');
      const div = document.getElementById('kn-ba-divider');
      if (clip) clip.style.clipPath = `inset(0 ${100 - clamped}% 0 0)`;
      if (div) div.style.left = `${clamped}%`;
    },

    commitSlide: (pct: number) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientBodyProgressState(client);
      st.compareSliderPct = Math.max(5, Math.min(95, Math.round(pct)));
      bridge.saveState();
    },

    updateTarget: (
      field: 'targetWeightKg' | 'targetBodyFatPct' | 'targetWaistCm',
      rawVal: string
    ) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientBodyProgressState(client);
      const trimmed = rawVal.trim();
      st[field] = trimmed && Number.isFinite(Number(trimmed)) ? Number(trimmed) : null;
      rerender();
    },

    addMeasurement: (event: Event) => {
      event.preventDefault();
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientBodyProgressState(client);

      const dateEl = document.getElementById('bm-date') as HTMLInputElement | null;
      const noteEl = document.getElementById('bm-note') as HTMLInputElement | null;
      const weightKg = parseOptNum('bm-weight');
      if (weightKg === null || weightKg < 25 || weightKg > 250) {
        bridge.showToast('Vui lòng nhập cân nặng hợp lệ (25–250 kg).', 'warning');
        return;
      }

      const entry: BodyMeasurementLog = {
        id: `bm_${Date.now()}`,
        date: dateEl?.value || todayISO(),
        weightKg,
        bodyFatPct: parseOptNum('bm-bf'),
        waistCm: parseOptNum('bm-waist'),
        hipCm: parseOptNum('bm-hip'),
        chestCm: parseOptNum('bm-chest'),
        thighCm: parseOptNum('bm-thigh'),
        armCm: parseOptNum('bm-arm'),
        note: noteEl?.value.trim() || 'Cập nhật định kỳ',
      };

      st.logs.push(entry);

      // Keep client's top-level weight & bodyFat synced with the newest log
      const newest = getSortedLogs(st.logs).slice(-1)[0];
      if (newest) {
        client.weight = newest.weightKg;
        if (newest.bodyFatPct !== null) {
          client.bodyFat = newest.bodyFatPct;
        }
      }

      bridge.showToast(`Đã lưu số đo ngày ${entry.date} (${entry.weightKg} kg) và đồng bộ hồ sơ.`, 'success');
      rerender();
    },

    deleteLog: (logId: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientBodyProgressState(client);
      st.logs = st.logs.filter((l) => l.id !== logId);
      rerender();
    },

    handlePhotoUpload: async (event: Event) => {
      event.preventDefault();
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientBodyProgressState(client);

      const fileEl = document.getElementById('bp-photo-file') as HTMLInputElement | null;
      const dateEl = document.getElementById('bp-photo-date') as HTMLInputElement | null;
      const angleEl = document.getElementById('bp-photo-angle') as HTMLSelectElement | null;
      const labelEl = document.getElementById('bp-photo-label') as HTMLInputElement | null;
      const file = fileEl?.files?.[0];
      if (!file) {
        bridge.showToast('Vui lòng chọn tệp ảnh hình thể.', 'warning');
        return;
      }

      try {
        const dataUrl = await compressImageFile(file, 720, 0.78);
        const photoId = `bp_${Date.now()}`;
        st.photos.push({
          id: photoId,
          date: dateEl?.value || todayISO(),
          label: labelEl?.value.trim() || `Ảnh mốc ${st.photos.length + 1}`,
          angle: (angleEl?.value as PhotoAngle) || 'front',
          weightKg: parseOptNum('bp-photo-weight'),
          imageDataUrl: dataUrl,
          note: '',
        });

        if (st.photos.length === 1) {
          st.compareLeftId = photoId;
        } else {
          if (!st.compareLeftId) st.compareLeftId = st.photos[0].id;
          st.compareRightId = photoId;
        }

        bridge.showToast('Đã nén & lưu ảnh vào bộ so sánh Trước–Sau.', 'success');
        rerender();
      } catch (err) {
        bridge.showToast(
          err instanceof Error ? err.message : 'Không thể xử lý tệp ảnh.',
          'error'
        );
      }
    },

    setComparePhoto: (side: 'left' | 'right', photoId: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientBodyProgressState(client);
      if (side === 'left') st.compareLeftId = photoId;
      else st.compareRightId = photoId;
      rerender();
    },

    deletePhoto: (photoId: string) => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientBodyProgressState(client);
      st.photos = st.photos.filter((p) => p.id !== photoId);
      if (st.compareLeftId === photoId) st.compareLeftId = st.photos[0]?.id || null;
      if (st.compareRightId === photoId)
        st.compareRightId = st.photos.length >= 2 ? st.photos[st.photos.length - 1].id : null;
      rerender();
    },

    printReport: () => {
      const client = bridge.getActiveClient();
      if (!client) return;
      const st = ensureClientBodyProgressState(client);
      const sheet = document.getElementById('print-report-sheet');
      if (!sheet) {
        bridge.showToast('Không tìm thấy khung in A4 (#print-report-sheet).', 'error');
        return;
      }
      sheet.innerHTML = buildPrintableBodyReportHtml(bridge, client, st);
      window.print();
    },
  };
}
