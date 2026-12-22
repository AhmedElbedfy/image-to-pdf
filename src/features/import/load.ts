import type { ImageItem } from '../../core/types';
import { readJpegOrientation } from '../imaging/exif';
import { MAX_PIXELS } from './accept';

const THUMB_SIDE = 360;
let counter = 0;

export class ImageTooLargeError extends Error {}

/** Decodes one image (browser only): its shown size, its EXIF orientation and a small preview. */
export async function loadImage(file: File, type: string): Promise<ImageItem> {
  const exifOrientation =
    type === 'image/jpeg' ? readJpegOrientation(new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer())) : 1;
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const { width, height } = bitmap;
    if (width * height > MAX_PIXELS) throw new ImageTooLargeError(file.name);
    return {
      id: `img-${Date.now().toString(36)}-${(counter++).toString(36)}`,
      file,
      name: file.name || 'pasted-image',
      type,
      size: file.size,
      lastModified: file.lastModified || Date.now(),
      width,
      height,
      exifOrientation,
      rotation: 0,
      thumb: await makeThumb(bitmap),
    };
  } finally {
    bitmap.close();
  }
}

async function makeThumb(bitmap: ImageBitmap): Promise<ImageBitmap | null> {
  const scale = Math.min(1, THUMB_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, w, h);
  return createImageBitmap(canvas);
}

/** Gives a pasted screenshot a readable name with the time, such as pasted-2026-12-22-1130.png. */
export function namePasted(file: File, now = new Date()): File {
  if (file.name && file.name !== 'image.png') return file;
  const pad = (n: number) => String(n).padStart(2, '0');
  const ext = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1] || 'png';
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return new File([file], `pasted-${stamp}.${ext}`, { type: file.type, lastModified: now.getTime() });
}
