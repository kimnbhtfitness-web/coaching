import type { PhotoAdjustments } from './types';

export const DEFAULT_PHOTO_ADJUSTMENTS: PhotoAdjustments = {
  zoom: 100,
  panX: 0,
  panY: 0,
  rotateDeg: 0,
  flipX: false,
  brightness: 100,
  contrast: 100,
  saturate: 100,
};

export function normalizePhotoAdjust(raw?: Partial<PhotoAdjustments> | null): PhotoAdjustments {
  const num = (v: unknown, def: number, min: number, max: number) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return def;
    return Math.max(min, Math.min(max, n));
  };
  return {
    zoom: num(raw?.zoom, 100, 100, 220),
    panX: num(raw?.panX, 0, -45, 45),
    panY: num(raw?.panY, 0, -45, 45),
    rotateDeg: num(raw?.rotateDeg, 0, -15, 15),
    flipX: Boolean(raw?.flipX),
    brightness: num(raw?.brightness, 100, 70, 140),
    contrast: num(raw?.contrast, 100, 80, 135),
    saturate: num(raw?.saturate, 100, 70, 130),
  };
}

export function buildPhotoTransformCss(adj?: Partial<PhotoAdjustments> | null): string {
  const a = normalizePhotoAdjust(adj);
  const scale = (a.zoom / 100).toFixed(3);
  const scaleX = a.flipX ? -1 : 1;
  return `translate(${a.panX}%, ${a.panY}%) scale(${scale}) rotate(${a.rotateDeg}deg) scaleX(${scaleX})`;
}

export function buildPhotoFilterCss(adj?: Partial<PhotoAdjustments> | null): string {
  const a = normalizePhotoAdjust(adj);
  return `brightness(${a.brightness}%) contrast(${a.contrast}%) saturate(${a.saturate}%)`;
}

export function buildPhotoInlineStyle(adj?: Partial<PhotoAdjustments> | null): string {
  return `transform: ${buildPhotoTransformCss(adj)}; filter: ${buildPhotoFilterCss(adj)}; transform-origin: center center;`;
}

export function renderAnatomicalGridHtml(): string {
  const guides = [
    { top: 14, label: 'Đỉnh đầu' },
    { top: 27, label: 'Vai' },
    { top: 47, label: 'Eo' },
    { top: 58, label: 'Hông' },
    { top: 78, label: 'Gối' },
  ];
  return `
    <div class="absolute inset-0 pointer-events-none z-10 overflow-hidden">
      <!-- Vertical center plumb line -->
      <div class="absolute top-0 bottom-0 left-1/2 -translate-x-px w-px border-l border-dashed border-emerald-400/75"></div>
      <!-- Horizontal anatomical reference lines -->
      ${guides
        .map(
          (g) => `
          <div class="absolute left-0 right-0 border-t border-dashed border-cyan-300/65" style="top: ${g.top}%;">
            <span class="absolute right-1.5 -top-3.5 px-1 rounded bg-black/55 text-[9px] font-mono text-cyan-200 tracking-tight">${g.label}</span>
          </div>
        `
        )
        .join('')}
    </div>
  `;
}

export interface CompositePhotoInput {
  dataUrl: string;
  caption: string;
  subCaption?: string;
  adjust?: Partial<PhotoAdjustments> | null;
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không tải được dữ liệu ảnh để xuất ghép.'));
    img.src = src;
  });
}

function drawAlignedPhotoInBox(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  adj: PhotoAdjustments
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(boxX, boxY, boxW, boxH);
  ctx.clip();

  ctx.fillStyle = '#09090b';
  ctx.fillRect(boxX, boxY, boxW, boxH);

  // Match CSS object-contain base fit
  const imgRatio = img.width / Math.max(1, img.height);
  const boxRatio = boxW / Math.max(1, boxH);
  let drawW = boxW;
  let drawH = boxH;
  if (imgRatio > boxRatio) {
    drawW = boxW;
    drawH = boxW / imgRatio;
  } else {
    drawH = boxH;
    drawW = boxH * imgRatio;
  }

  const cx = boxX + boxW / 2 + (adj.panX / 100) * boxW;
  const cy = boxY + boxH / 2 + (adj.panY / 100) * boxH;
  const scale = adj.zoom / 100;

  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.rotate((adj.rotateDeg * Math.PI) / 180);
  if (adj.flipX) {
    ctx.scale(-1, 1);
  }
  ctx.filter = buildPhotoFilterCss(adj);
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

export async function exportBeforeAfterCompositePng(opts: {
  left: CompositePhotoInput;
  right: CompositePhotoInput;
  clientName: string;
  brandName?: string;
}): Promise<void> {
  const [imgL, imgR] = await Promise.all([loadImg(opts.left.dataUrl), loadImg(opts.right.dataUrl)]);

  const W = 1200;
  const H = 880;
  const headerH = 82;
  const footerH = 44;
  const pad = 24;
  const gap = 16;
  const panelW = Math.floor((W - pad * 2 - gap) / 2);
  const panelH = H - headerH - footerH - pad;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ Canvas 2D.');

  // Background
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, W, H);

  // Top Header
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, W, headerH);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(0, headerH - 3, W, 3);

  ctx.fillStyle = '#10b981';
  ctx.font = '700 13px Inter, system-ui, sans-serif';
  ctx.fillText((opts.brandName || 'KN SMART COACHING').toUpperCase(), pad, 30);

  ctx.fillStyle = '#fafafa';
  ctx.font = '800 22px Inter, system-ui, sans-serif';
  ctx.fillText(`SO SÁNH TIẾN ĐỘ HÌNH THỂ · ${opts.clientName}`, pad, 60);

  // Draw Left & Right Aligned Photos
  const adjL = normalizePhotoAdjust(opts.left.adjust);
  const adjR = normalizePhotoAdjust(opts.right.adjust);

  const leftX = pad;
  const rightX = pad + panelW + gap;
  const topY = headerH + 14;

  drawAlignedPhotoInBox(ctx, imgL, leftX, topY, panelW, panelH, adjL);
  drawAlignedPhotoInBox(ctx, imgR, rightX, topY, panelW, panelH, adjR);

  // Borders
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 2;
  ctx.strokeRect(leftX, topY, panelW, panelH);
  ctx.strokeStyle = '#10b981';
  ctx.strokeRect(rightX, topY, panelW, panelH);

  // Captions
  const drawBadge = (x: number, y: number, text: string, bg: string, fg: string) => {
    ctx.font = '700 14px ui-monospace, monospace';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = bg;
    ctx.fillRect(x + 12, y + 12, tw + 20, 30);
    ctx.fillStyle = fg;
    ctx.fillText(text, x + 22, y + 32);
  };

  drawBadge(
    leftX,
    topY,
    `TRƯỚC · ${opts.left.caption}${opts.left.subCaption ? ` · ${opts.left.subCaption}` : ''}`,
    'rgba(9, 9, 11, 0.85)',
    '#f4f4f5'
  );
  drawBadge(
    rightX,
    topY,
    `SAU · ${opts.right.caption}${opts.right.subCaption ? ` · ${opts.right.subCaption}` : ''}`,
    'rgba(16, 185, 129, 0.92)',
    '#052e16'
  );

  // Footer
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '500 12px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Đã đồng bộ tỷ lệ khung hình & ánh sáng bằng KN Smart Coaching Studio · ${new Date().toLocaleDateString('vi-VN')}`,
    pad,
    H - 16
  );

  const slug = opts.clientName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const link = document.createElement('a');
  link.download = `before-after-${slug || 'client'}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
