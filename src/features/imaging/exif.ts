import type { Rotation } from '../../core/types';

/**
 * Reads the EXIF orientation tag (1 to 8) from the start of a JPEG file.
 * Returns 1 ("as stored") when the file has no tag or is not a JPEG. Never throws.
 * Only the first 256 KB of the file are needed.
 */
export function readJpegOrientation(b: Uint8Array): number {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return 1;
  let o = 2;
  while (o + 4 <= b.length) {
    if (b[o] !== 0xff) return 1;
    const marker = b[o + 1];
    if (marker === 0xd9 || marker === 0xda) return 1; // end of image or start of scan: no more headers
    const len = (b[o + 2] << 8) | b[o + 3];
    if (len < 2) return 1;
    const end = o + 2 + len;
    if (marker === 0xe1 && end <= b.length) {
      const found = orientationFromApp1(b, o + 4, end);
      if (found !== null) return found;
    }
    o = end;
  }
  return 1;
}

function orientationFromApp1(b: Uint8Array, s: number, end: number): number | null {
  // "Exif\0\0"
  if (!(b[s] === 0x45 && b[s + 1] === 0x78 && b[s + 2] === 0x69 && b[s + 3] === 0x66 && b[s + 4] === 0 && b[s + 5] === 0)) {
    return null;
  }
  const t = s + 6;
  const le = b[t] === 0x49 && b[t + 1] === 0x49;
  const be = b[t] === 0x4d && b[t + 1] === 0x4d;
  if (!le && !be) return 1;
  const u16 = (p: number) => (p + 2 > end ? -1 : le ? b[p] | (b[p + 1] << 8) : (b[p] << 8) | b[p + 1]);
  const u32 = (p: number) =>
    p + 4 > end
      ? -1
      : le
        ? (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0
        : ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0;
  if (u16(t + 2) !== 42) return 1;
  const offset = u32(t + 4);
  if (offset < 0) return 1;
  const ifd = t + offset;
  const count = u16(ifd);
  if (count < 0) return 1;
  for (let i = 0; i < count; i++) {
    const e = ifd + 2 + i * 12;
    if (e + 12 > end) return 1;
    if (u16(e) === 0x0112) {
      const v = u16(e + 8);
      return v >= 1 && v <= 8 ? v : 1;
    }
  }
  return 1;
}

/** What an EXIF orientation means: a clockwise turn, and whether the image is also mirrored. */
export function orientationInfo(orientation: number): { rotationCw: Rotation; mirrored: boolean } {
  switch (orientation) {
    case 2: return { rotationCw: 0, mirrored: true };
    case 3: return { rotationCw: 180, mirrored: false };
    case 4: return { rotationCw: 180, mirrored: true };
    case 5: return { rotationCw: 90, mirrored: true };
    case 6: return { rotationCw: 90, mirrored: false };
    case 7: return { rotationCw: 270, mirrored: true };
    case 8: return { rotationCw: 270, mirrored: false };
    default: return { rotationCw: 0, mirrored: false };
  }
}
