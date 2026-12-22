import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { orientationInfo, readJpegOrientation } from './exif';
import { stripJpegMetadata } from './metadata';
import { fitWithin, planEncoding, toGrayscale } from './plan';

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`../../../tests/fixtures/${name}`, import.meta.url)));
const contains = (hay: Uint8Array, text: string) => Buffer.from(hay).includes(Buffer.from(text, 'latin1'));

describe('readJpegOrientation', () => {
  it('reads orientation 6 from a phone-style photo', () => {
    expect(readJpegOrientation(fixture('rotated-gps.jpg'))).toBe(6);
  });
  it('returns 1 without EXIF, for non-JPEG data and for cut-off files', () => {
    expect(readJpegOrientation(fixture('wide.jpg'))).toBe(1);
    expect(readJpegOrientation(fixture('tall.png'))).toBe(1);
    expect(readJpegOrientation(fixture('rotated-gps.jpg').subarray(0, 30))).toBe(1);
    expect(readJpegOrientation(new Uint8Array())).toBe(1);
  });
  it('never throws on random bytes', () => {
    for (let n = 0; n < 200; n++) {
      const junk = new Uint8Array(64).map(() => Math.floor(Math.random() * 256));
      junk[0] = 0xff;
      junk[1] = 0xd8;
      expect(() => readJpegOrientation(junk)).not.toThrow();
    }
  });
  it('maps orientations to turns and mirrors', () => {
    expect(orientationInfo(6)).toEqual({ rotationCw: 90, mirrored: false });
    expect(orientationInfo(8)).toEqual({ rotationCw: 270, mirrored: false });
    expect(orientationInfo(3)).toEqual({ rotationCw: 180, mirrored: false });
    expect(orientationInfo(5).mirrored).toBe(true);
    expect(orientationInfo(99)).toEqual({ rotationCw: 0, mirrored: false });
  });
});

describe('stripJpegMetadata', () => {
  it('removes EXIF, GPS and comments but keeps the picture data', () => {
    const src = fixture('rotated-gps.jpg');
    expect(contains(src, 'Exif')).toBe(true);
    expect(contains(src, 'secret comment')).toBe(true);
    const out = stripJpegMetadata(src)!;
    expect(out).not.toBeNull();
    expect(contains(out, 'Exif')).toBe(false);
    expect(contains(out, 'TestCam')).toBe(false);
    expect(contains(out, 'secret comment')).toBe(false);
    expect(out.length).toBeLessThan(src.length);
    // Picture data from the start of scan onwards is identical.
    const sos = (b: Uint8Array) => Buffer.from(b).indexOf(Buffer.from([0xff, 0xda]));
    expect(Buffer.from(out.subarray(sos(out))).equals(Buffer.from(src.subarray(sos(src))))).toBe(true);
  });
  it('leaves a clean JPEG the same', () => {
    const src = fixture('wide.jpg');
    expect(Buffer.from(stripJpegMetadata(src)!).equals(Buffer.from(src))).toBe(true);
  });
  it('returns null for data it cannot read', () => {
    expect(stripJpegMetadata(fixture('tall.png'))).toBeNull();
    expect(stripJpegMetadata(fixture('wide.jpg').subarray(0, 40))).toBeNull();
  });
});

describe('planEncoding', () => {
  const jpeg = { type: 'image/jpeg', size: 500_000, width: 2000, height: 1500, exifOrientation: 1 };
  it('keeps a JPEG that already fits', () => {
    expect(planEncoding(jpeg, 'balanced', false)).toEqual({ action: 'keep', format: 'jpeg' });
    expect(planEncoding({ ...jpeg, exifOrientation: 6 }, 'original', false).action).toBe('keep');
  });
  it('redraws a JPEG that is too big for the preset, or mirrored, or for black and white', () => {
    expect(planEncoding({ ...jpeg, width: 4000 }, 'balanced', false)).toMatchObject({ action: 'encode', format: 'jpeg', maxSide: 2480 });
    expect(planEncoding({ ...jpeg, exifOrientation: 2 }, 'original', false)).toMatchObject({ action: 'encode', format: 'jpeg' });
    expect(planEncoding(jpeg, 'original', true)).toMatchObject({ action: 'encode', grayscale: true });
  });
  it('keeps PNG at original quality and small PNGs otherwise', () => {
    const png = { type: 'image/png', size: 5_000_000, width: 1000, height: 1000, exifOrientation: 1 };
    expect(planEncoding(png, 'original', false).action).toBe('keep');
    expect(planEncoding(png, 'small', false)).toMatchObject({ action: 'encode', format: 'jpeg' });
    expect(planEncoding({ ...png, size: 100_000 }, 'small', false).action).toBe('keep');
  });
  it('redraws other formats, losslessly at original quality', () => {
    const webp = { type: 'image/webp', size: 1000, width: 10, height: 10, exifOrientation: 1 };
    expect(planEncoding(webp, 'original', false)).toMatchObject({ action: 'encode', format: 'png' });
    expect(planEncoding(webp, 'balanced', false)).toMatchObject({ action: 'encode', format: 'jpeg' });
  });
});

describe('pixels', () => {
  it('fitWithin shrinks but never enlarges', () => {
    expect(fitWithin(4000, 2000, 2000)).toEqual([2000, 1000]);
    expect(fitWithin(100, 50, 2000)).toEqual([100, 50]);
  });
  it('toGrayscale makes channels equal and keeps alpha', () => {
    const d = new Uint8ClampedArray([255, 0, 0, 7, 0, 255, 0, 255]);
    toGrayscale(d);
    expect([d[0], d[1], d[2], d[3]]).toEqual([54, 54, 54, 7]);
    expect(d[4]).toBe(182);
  });
});
