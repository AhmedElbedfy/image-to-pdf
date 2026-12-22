import type { FitMode, Orientation, PageSizeKey, Rotation } from '../../core/types';

/** Page sizes in PDF points (1 pt = 1/72 inch), portrait. */
export const PAGE_SIZES_PT: Record<Exclude<PageSizeKey, 'fit'>, readonly [number, number]> = {
  A4: [595.28, 841.89],
  A3: [841.89, 1190.55],
  A5: [419.53, 595.28],
  Letter: [612, 792],
  Legal: [612, 1008],
};

/** Pixels to points at 96 pixels per inch, used when the page takes the image's own size. */
export const PX_TO_PT = 0.75;
/** PDF viewers handle pages up to 200 inches on a side. */
export const MAX_PAGE_PT = 14400;

export const mmToPt = (mm: number) => (mm * 72) / 25.4;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PerPage = 1 | 2 | 4;

export interface LayoutOptions {
  pageSize: PageSizeKey;
  orientation: Orientation;
  marginMm: number;
  fit: FitMode;
  perPage: PerPage;
}

/** Space between images when a page holds more than one, in millimetres. */
export const GAP_MM = 5;

export interface Slot {
  /** The cell this image owns. The image is clipped to it, so "fill" never spills over. */
  cell: Box;
  /** Where the image goes. With "fill" it can be larger than the cell. */
  image: Box;
}

export interface SheetLayout {
  pageW: number;
  pageH: number;
  /** The area inside the margins. */
  content: Box;
  slots: Slot[];
}

/** Columns and rows for a number of images per page. */
export function gridFor(perPage: PerPage, landscape: boolean): [cols: number, rows: number] {
  if (perPage === 4) return [2, 2];
  if (perPage === 2) return landscape ? [2, 1] : [1, 2];
  return [1, 1];
}

/**
 * Works out one page: its size and where each image sits on it.
 * sizes are the images' sizes as shown (after rotation), one per image on this page.
 * Coordinates use the PDF convention: the origin is the bottom-left corner of the page,
 * and cells are filled left to right, top to bottom (right to left is not used: PDFs read the same in any UI language).
 */
export function layoutSheet(sizes: readonly (readonly [number, number])[], o: LayoutOptions): SheetLayout {
  if (sizes.length === 0) throw new Error('A page needs at least one image');
  for (const [w, h] of sizes) if (!(w > 0 && h > 0)) throw new Error('Image size must be positive');
  const perPage = o.perPage;
  let margin = mmToPt(Math.max(0, o.marginMm));
  const [firstW, firstH] = sizes[0];

  if (o.pageSize === 'fit' && perPage === 1) {
    let w = firstW * PX_TO_PT;
    let h = firstH * PX_TO_PT;
    const shrink = Math.min(1, (MAX_PAGE_PT - 2 * margin) / Math.max(w, h));
    w *= shrink;
    h *= shrink;
    const content: Box = { x: margin, y: margin, w, h };
    return { pageW: w + 2 * margin, pageH: h + 2 * margin, content, slots: [{ cell: content, image: { ...content } }] };
  }

  // "Same as image" makes no sense for several images on one page: use A4 then.
  const [pw, ph] = PAGE_SIZES_PT[o.pageSize === 'fit' ? 'A4' : o.pageSize];
  const firstWide = firstW > firstH;
  const firstTall = firstH > firstW;
  // Auto: one image follows its own shape. Two images: two tall ones sit side by side on a wide
  // page, two wide ones (an ID card's two sides) stack on a tall page. Four follow the first image.
  const landscape =
    o.orientation === 'landscape' ||
    (o.orientation === 'auto' && (perPage === 2 ? firstTall : firstWide));
  const [pageW, pageH] = landscape ? [ph, pw] : [pw, ph];
  // Keep most of the page for images, whatever margin was asked for.
  margin = Math.min(margin, Math.min(pageW, pageH) * 0.4);
  const content: Box = { x: margin, y: margin, w: pageW - 2 * margin, h: pageH - 2 * margin };

  const [cols, rows] = gridFor(perPage, landscape);
  const gap = perPage > 1 ? mmToPt(GAP_MM) : 0;
  const cellW = (content.w - (cols - 1) * gap) / cols;
  const cellH = (content.h - (rows - 1) * gap) / rows;

  const slots = sizes.slice(0, perPage).map(([iw, ih], i): Slot => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cell: Box = {
      x: content.x + col * (cellW + gap),
      y: content.y + content.h - (row + 1) * cellH - row * gap,
      w: cellW,
      h: cellH,
    };
    const scale = o.fit === 'cover' ? Math.max(cellW / iw, cellH / ih) : Math.min(cellW / iw, cellH / ih);
    const w = iw * scale;
    const h = ih * scale;
    return { cell, image: { x: cell.x + (cellW - w) / 2, y: cell.y + (cellH - h) / 2, w, h } };
  });
  return { pageW, pageH, content, slots };
}

export function rotatedSize(w: number, h: number, rotationCw: number): [number, number] {
  return rotationCw % 180 === 0 ? [w, h] : [h, w];
}

export function normalizeRotation(deg: number): Rotation {
  return ((((Math.round(deg / 90) * 90) % 360) + 360) % 360) as Rotation;
}

/** Groups a list into pages of perPage items. */
export function chunk<T>(list: readonly T[], perPage: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += perPage) out.push(list.slice(i, i + perPage));
  return out;
}

export interface DrawArgs {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Counter-clockwise degrees, as pdf-lib's drawImage expects. */
  rotateCcw: Rotation;
}

/**
 * Turns "show this image in this box, turned clockwise by rotationCw" into pdf-lib drawImage
 * arguments. pdf-lib turns the image counter-clockwise around its bottom-left corner, so the
 * corner moves to keep the result inside the box.
 */
export function drawArgs(box: Box, rotationCw: Rotation): DrawArgs {
  const { x, y, w, h } = box;
  switch (rotationCw) {
    case 0:
      return { x, y, width: w, height: h, rotateCcw: 0 };
    case 90:
      return { x, y: y + h, width: h, height: w, rotateCcw: 270 };
    case 180:
      return { x: x + w, y: y + h, width: w, height: h, rotateCcw: 180 };
    case 270:
      return { x: x + w, y, width: h, height: w, rotateCcw: 90 };
  }
}

/** A box as fractions of the page, top-left origin, for the on-screen preview. */
export function toFractions(b: Box, pageW: number, pageH: number) {
  return { left: b.x / pageW, top: (pageH - b.y - b.h) / pageH, width: b.w / pageW, height: b.h / pageH };
}
