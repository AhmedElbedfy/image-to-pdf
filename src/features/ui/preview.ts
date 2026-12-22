import type { ImageItem, Settings } from '../../core/types';
import { chunk, layoutSheet, rotatedSize } from '../layout/layout';
import { drawTurned, sharpCanvas } from './dom';

const PAGE_CSS_HEIGHT = 84;
const MAX_PAGES_SHOWN = 24;

/**
 * Draws small copies of the pages the PDF will have, using the same layout code as the PDF,
 * so what you see here is where things land.
 */
export function renderPreview(host: HTMLElement, items: readonly ImageItem[], s: Settings): void {
  const pages = chunk(items, s.perPage);
  host.replaceChildren();
  host.hidden = pages.length === 0;
  host.classList.toggle('grayscale', s.grayscale);
  pages.slice(0, MAX_PAGES_SHOWN).forEach((group, pageIndex) => {
    const sizes = group.map((it) => rotatedSize(it.width, it.height, it.rotation));
    const sheet = layoutSheet(sizes, s);
    const scale = PAGE_CSS_HEIGHT / Math.max(sheet.pageH, sheet.pageW * 0.75);
    const cssW = sheet.pageW * scale;
    const cssH = sheet.pageH * scale;
    const canvas = document.createElement('canvas');
    canvas.className = 'page';
    const ctx = sharpCanvas(canvas, cssW, cssH);
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cssW, cssH);
    sheet.slots.forEach((slot, i) => {
      const item = group[i];
      if (!item.thumb) return;
      const toCss = (b: { x: number; y: number; w: number; h: number }) => ({
        x: b.x * scale,
        y: (sheet.pageH - b.y - b.h) * scale,
        w: b.w * scale,
        h: b.h * scale,
      });
      const cell = toCss(slot.cell);
      ctx.save();
      ctx.beginPath();
      ctx.rect(cell.x, cell.y, cell.w, cell.h);
      ctx.clip();
      drawTurned(ctx, item.thumb, toCss(slot.image), item.rotation);
      ctx.restore();
    });
    if (s.pageNumbers) {
      ctx.fillStyle = '#555';
      ctx.font = '7px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${pageIndex + 1}`, cssW / 2, cssH - 3);
    }
    host.append(canvas);
  });
  if (pages.length > MAX_PAGES_SHOWN) {
    const more = document.createElement('span');
    more.className = 'more-pages';
    more.textContent = `+${pages.length - MAX_PAGES_SHOWN}`;
    host.append(more);
  }
}
