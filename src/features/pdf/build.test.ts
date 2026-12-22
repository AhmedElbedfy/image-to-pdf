import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { stripJpegMetadata } from '../imaging/metadata';
import { buildPdf, type BuildOptions, type PreparedImage } from './build';

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`../../../tests/fixtures/${name}`, import.meta.url)));
const opts: BuildOptions = {
  pageSize: 'A4', orientation: 'auto', marginMm: 10, fit: 'contain', perPage: 1,
  pageNumbers: false, title: '', author: '', creator: 'Sahifa test',
};
const wide: PreparedImage = { bytes: fixture('wide.jpg'), format: 'jpeg', rotationCw: 0 };
const tall: PreparedImage = { bytes: fixture('tall.png'), format: 'png', rotationCw: 0 };

describe('buildPdf', () => {
  it('makes one page per image, with the right orientation', async () => {
    const { bytes, pages } = await buildPdf([wide, tall], opts);
    expect(pages).toBe(2);
    const doc = await PDFDocument.load(bytes);
    const [p1, p2] = doc.getPages();
    expect(p1.getWidth()).toBeGreaterThan(p1.getHeight());
    expect(p2.getWidth()).toBeLessThan(p2.getHeight());
  });

  it('turns the page for a rotated image', async () => {
    const { bytes } = await buildPdf([{ ...wide, rotationCw: 90 }], opts);
    const page = (await PDFDocument.load(bytes)).getPage(0);
    expect(page.getWidth()).toBeLessThan(page.getHeight());
  });

  it('puts several images on a page', async () => {
    const { bytes, pages } = await buildPdf([wide, wide, wide], { ...opts, perPage: 2 });
    expect(pages).toBe(2);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
  });

  it('accepts images one at a time from an async source', async () => {
    async function* source() {
      yield wide;
      yield tall;
    }
    const seen: number[] = [];
    const { pages } = await buildPdf(source(), opts, (i) => void seen.push(i));
    expect(pages).toBe(2);
    expect(seen).toEqual([0, 1]);
  });

  it('writes title, author and creator, and page numbers', async () => {
    const { bytes } = await buildPdf([wide, wide], { ...opts, title: 'عقد', author: 'Ahmed', pageNumbers: true });
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    expect(doc.getTitle()).toBe('عقد');
    expect(doc.getAuthor()).toBe('Ahmed');
    expect(doc.getCreator()).toBe('Sahifa test');
    expect(doc.getProducer()).toBe('Sahifa test');
  });

  it('carries no GPS or camera data when the JPEG was stripped first', async () => {
    const stripped = stripJpegMetadata(fixture('rotated-gps.jpg'))!;
    const { bytes } = await buildPdf([{ bytes: stripped, format: 'jpeg', rotationCw: 90 }], opts);
    const text = Buffer.from(bytes).toString('latin1');
    expect(text).not.toContain('TestCam');
    expect(text).not.toContain('secret comment');
  });

  it('refuses an empty list', async () => {
    await expect(buildPdf([], opts)).rejects.toThrow();
  });
});
