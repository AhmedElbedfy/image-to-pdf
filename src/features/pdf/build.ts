import { PDFDocument, StandardFonts, clip, degrees, endPath, popGraphicsState, pushGraphicsState, rectangle, rgb } from 'pdf-lib';
import type { Rotation } from '../../core/types';
import { drawArgs, layoutSheet, normalizeRotation, rotatedSize, type LayoutOptions } from '../layout/layout';

/** An image ready for the PDF: JPEG or PNG bytes plus how far to turn it clockwise. */
export interface PreparedImage {
  bytes: Uint8Array;
  format: 'jpeg' | 'png';
  rotationCw: Rotation;
}

export interface BuildOptions extends LayoutOptions {
  pageNumbers: boolean;
  title: string;
  author: string;
  /** Shown as the PDF's creator and producer, for example "Sahifa 2.0.0". */
  creator: string;
}

/**
 * Builds the PDF, filling each page with perPage images in order. Pure apart from pdf-lib, so it
 * runs in tests under Node as well as in the browser. Images can arrive one at a time (an async
 * iterable), so only one page's worth of images is held at once. onImage reports progress.
 */
export async function buildPdf(
  images: Iterable<PreparedImage> | AsyncIterable<PreparedImage>,
  opts: BuildOptions,
  onImage?: (index: number) => void | Promise<void>,
): Promise<{ bytes: Uint8Array; pages: number }> {
  const doc = await PDFDocument.create();
  const now = new Date();
  doc.setCreator(opts.creator);
  doc.setProducer(opts.creator);
  doc.setCreationDate(now);
  doc.setModificationDate(now);
  if (opts.title.trim()) doc.setTitle(opts.title.trim(), { showInWindowTitleBar: true });
  if (opts.author.trim()) doc.setAuthor(opts.author.trim());

  let pending: PreparedImage[] = [];
  let count = 0;

  const flush = async () => {
    if (pending.length === 0) return;
    const embedded = await Promise.all(
      pending.map((img) => (img.format === 'jpeg' ? doc.embedJpg(img.bytes) : doc.embedPng(img.bytes))),
    );
    const rotations = pending.map((img) => normalizeRotation(img.rotationCw));
    const sizes = embedded.map((e, i) => rotatedSize(e.width, e.height, rotations[i]));
    const sheet = layoutSheet(sizes, opts);
    const page = doc.addPage([sheet.pageW, sheet.pageH]);
    sheet.slots.forEach((slot, i) => {
      const { cell } = slot;
      // Clip to the image's cell, so "fill" never spills into the margins or the next image.
      page.pushOperators(pushGraphicsState(), rectangle(cell.x, cell.y, cell.w, cell.h), clip(), endPath());
      const a = drawArgs(slot.image, rotations[i]);
      page.drawImage(embedded[i], { x: a.x, y: a.y, width: a.width, height: a.height, rotate: degrees(a.rotateCcw) });
      page.pushOperators(popGraphicsState());
    });
    pending = [];
  };

  for await (const img of images) {
    pending.push(img);
    await onImage?.(count);
    count += 1;
    if (pending.length === opts.perPage) await flush();
  }
  await flush();
  if (count === 0) throw new Error('No images to put in the PDF');

  const pages = doc.getPages();
  if (opts.pageNumbers) {
    const font = await doc.embedFont(StandardFonts.Helvetica);
    pages.forEach((page, i) => {
      const label = `${i + 1} / ${pages.length}`;
      const size = 9;
      const width = font.widthOfTextAtSize(label, size);
      const x = (page.getWidth() - width) / 2;
      // A light backing keeps the number readable when it sits over an image.
      page.drawRectangle({ x: x - 4, y: 8, width: width + 8, height: size + 6, color: rgb(1, 1, 1), opacity: 0.8 });
      page.drawText(label, { x, y: 12, size, font, color: rgb(0.3, 0.3, 0.3) });
    });
  }

  const bytes = await doc.save({ useObjectStreams: true });
  return { bytes, pages: pages.length };
}
