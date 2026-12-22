import { describe, expect, it } from 'vitest';
import { chunk, drawArgs, gridFor, layoutSheet, mmToPt, normalizeRotation, PAGE_SIZES_PT, rotatedSize, toFractions, type LayoutOptions } from './layout';

const base: LayoutOptions = { pageSize: 'A4', orientation: 'auto', marginMm: 10, fit: 'contain', perPage: 1 };
const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);

describe('layoutSheet, one image per page', () => {
  it('uses a portrait A4 page for a tall image and centres it inside the margins', () => {
    const l = layoutSheet([[1000, 2000]], base);
    expect([l.pageW, l.pageH]).toEqual([...PAGE_SIZES_PT.A4]);
    const m = mmToPt(10);
    const img = l.slots[0].image;
    close(img.y, m); // height-bound, so it touches top and bottom margins
    close(img.h, l.pageH - 2 * m);
    close(img.x + img.w / 2, l.pageW / 2);
  });

  it('turns the page for a wide image in auto mode', () => {
    const l = layoutSheet([[3000, 2000]], base);
    expect(l.pageW).toBeGreaterThan(l.pageH);
  });

  it('keeps the asked orientation', () => {
    expect(layoutSheet([[3000, 2000]], { ...base, orientation: 'portrait' }).pageW).toBeLessThan(841);
    expect(layoutSheet([[100, 2000]], { ...base, orientation: 'landscape' }).pageW).toBeGreaterThan(841);
  });

  it('fills the content area with cover and lets the image overflow the cell', () => {
    const l = layoutSheet([[1000, 1000]], { ...base, fit: 'cover', marginMm: 0 });
    const { cell, image } = l.slots[0];
    close(image.h, l.pageH);
    expect(image.w).toBeGreaterThan(cell.w);
    close(image.x + image.w / 2, l.pageW / 2);
  });

  it('makes the page the image size for "same as image", at 96 dpi', () => {
    const l = layoutSheet([[800, 600]], { ...base, pageSize: 'fit', marginMm: 0 });
    expect([l.pageW, l.pageH]).toEqual([600, 450]);
  });

  it('caps a huge "same as image" page at 200 inches', () => {
    const l = layoutSheet([[60000, 30000]], { ...base, pageSize: 'fit', marginMm: 0 });
    expect(Math.max(l.pageW, l.pageH)).toBeLessThanOrEqual(14400 + 1e-6);
  });

  it('limits a margin that would leave no room for the image', () => {
    const l = layoutSheet([[100, 100]], { ...base, pageSize: 'A5', marginMm: 500 });
    expect(l.content.w).toBeGreaterThan(0);
    expect(l.content.h).toBeGreaterThan(0);
  });

  it('refuses images without a size', () => {
    expect(() => layoutSheet([[0, 10]], base)).toThrow();
    expect(() => layoutSheet([], base)).toThrow();
  });
});

describe('layoutSheet, several images per page', () => {
  it('stacks two wide images on a portrait page, first on top (ID card front and back)', () => {
    const l = layoutSheet([[856, 540], [856, 540]], { ...base, perPage: 2 });
    expect(l.pageH).toBeGreaterThan(l.pageW);
    const [a, b] = l.slots;
    expect(a.cell.y).toBeGreaterThan(b.cell.y);
    close(a.cell.x, b.cell.x);
    close(a.cell.y - (b.cell.y + b.cell.h), mmToPt(5));
  });

  it('puts two tall images side by side on a landscape page', () => {
    const l = layoutSheet([[500, 1000], [500, 1000]], { ...base, perPage: 2 });
    expect(l.pageW).toBeGreaterThan(l.pageH);
    expect(l.slots[0].cell.x).toBeLessThan(l.slots[1].cell.x);
  });

  it('uses a 2 by 2 grid for four, filled left to right then top to bottom', () => {
    const l = layoutSheet([[10, 10], [10, 10], [10, 10], [10, 10]], { ...base, perPage: 4 });
    const [a, b, c, d] = l.slots.map((s) => s.cell);
    expect(a.x).toBeLessThan(b.x);
    close(a.y, b.y);
    expect(c.y).toBeLessThan(a.y);
    close(c.x, a.x);
    close(d.x, b.x);
  });

  it('keeps every image inside its cell with contain', () => {
    const l = layoutSheet([[300, 100], [100, 300], [50, 50]], { ...base, perPage: 4 });
    for (const { cell, image } of l.slots) {
      expect(image.x).toBeGreaterThanOrEqual(cell.x - 1e-6);
      expect(image.y).toBeGreaterThanOrEqual(cell.y - 1e-6);
      expect(image.x + image.w).toBeLessThanOrEqual(cell.x + cell.w + 1e-6);
      expect(image.y + image.h).toBeLessThanOrEqual(cell.y + cell.h + 1e-6);
    }
  });

  it('falls back to A4 for "same as image" with several per page', () => {
    const l = layoutSheet([[10, 20], [10, 20]], { ...base, perPage: 2, pageSize: 'fit' });
    expect([l.pageW, l.pageH].sort()).toEqual([...PAGE_SIZES_PT.A4].sort());
  });

  it('has the right grid shapes', () => {
    expect(gridFor(1, false)).toEqual([1, 1]);
    expect(gridFor(2, false)).toEqual([1, 2]);
    expect(gridFor(2, true)).toEqual([2, 1]);
    expect(gridFor(4, true)).toEqual([2, 2]);
  });
});

describe('drawArgs', () => {
  const box = { x: 10, y: 20, w: 300, h: 200 };
  // Corners of the drawn image after pdf-lib turns it counter-clockwise around (x, y).
  function bounds(a: ReturnType<typeof drawArgs>) {
    const r = (a.rotateCcw * Math.PI) / 180;
    const pts = [[0, 0], [a.width, 0], [0, a.height], [a.width, a.height]].map(([px, py]) => [
      a.x + px * Math.cos(r) - py * Math.sin(r),
      a.y + px * Math.sin(r) + py * Math.cos(r),
    ]);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  }

  for (const rot of [0, 90, 180, 270] as const) {
    it(`fills exactly the box when turned ${rot} degrees`, () => {
      const b = bounds(drawArgs(box, rot));
      close(b.x, box.x);
      close(b.y, box.y);
      close(b.w, box.w);
      close(b.h, box.h);
    });
  }

  it('turns clockwise: the picture\u2019s top edge ends on the right for 90 degrees', () => {
    const a = drawArgs(box, 90);
    expect(a.rotateCcw).toBe(270);
    // The image's top-left corner (0, height) must land at the top-right of the box.
    const r = (270 * Math.PI) / 180;
    const tx = a.x - a.height * Math.sin(r);
    const ty = a.y + a.height * Math.cos(r);
    close(tx, box.x + box.w);
    close(ty, box.y + box.h);
  });
});

describe('helpers', () => {
  it('rotatedSize swaps for quarter turns', () => {
    expect(rotatedSize(4, 3, 90)).toEqual([3, 4]);
    expect(rotatedSize(4, 3, 180)).toEqual([4, 3]);
  });
  it('normalizeRotation keeps 0, 90, 180, 270', () => {
    expect(normalizeRotation(-90)).toBe(270);
    expect(normalizeRotation(450)).toBe(90);
    expect(normalizeRotation(360)).toBe(0);
  });
  it('chunk splits into pages', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
  it('toFractions flips to a top-left origin', () => {
    expect(toFractions({ x: 0, y: 0, w: 50, h: 25 }, 100, 100)).toEqual({ left: 0, top: 0.75, width: 0.5, height: 0.25 });
  });
});
