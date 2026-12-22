/**
 * Removes personal data from a JPEG without touching the picture: EXIF (camera, date, GPS
 * location), XMP, IPTC/Photoshop blocks and comments. Keeps what decoding needs: JFIF (APP0),
 * colour profile (APP2 ICC_PROFILE), Adobe colour info (APP14) and every non-APP segment.
 * Returns null when the file is not a JPEG it can read safely, so the caller redraws it instead.
 */
export function stripJpegMetadata(b: Uint8Array): Uint8Array | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const keep: Uint8Array[] = [b.subarray(0, 2)];
  let o = 2;
  while (o + 4 <= b.length) {
    if (b[o] !== 0xff) return null;
    const marker = b[o + 1];
    if (marker === 0xff) {
      o += 1; // fill byte
      continue;
    }
    if (marker === 0xda) {
      // Start of scan: the rest is picture data, copied as is.
      keep.push(b.subarray(o));
      return concat(keep);
    }
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) return null;
    const len = (b[o + 2] << 8) | b[o + 3];
    const end = o + 2 + len;
    if (len < 2 || end > b.length) return null;
    if (keepSegment(b, marker, o + 4, end)) keep.push(b.subarray(o, end));
    o = end;
  }
  return null;
}

function keepSegment(b: Uint8Array, marker: number, data: number, end: number): boolean {
  if (marker === 0xfe) return false; // comment
  if (marker < 0xe0 || marker > 0xef) return true; // not an APP segment: needed to decode
  if (marker === 0xe0 || marker === 0xee) return true; // JFIF, Adobe
  if (marker === 0xe2) return startsWith(b, data, end, 'ICC_PROFILE\0');
  return false;
}

function startsWith(b: Uint8Array, at: number, end: number, text: string): boolean {
  if (at + text.length > end) return false;
  for (let i = 0; i < text.length; i++) if (b[at + i] !== text.charCodeAt(i)) return false;
  return true;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
