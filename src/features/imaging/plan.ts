import type { Quality } from '../../core/types';
import { orientationInfo } from './exif';

export interface QualityPreset {
  /** Longest side in pixels. 2480 px is A4 at 300 dpi. */
  maxSide: number;
  jpegQuality: number;
}

export const QUALITY_PRESETS: Record<Quality, QualityPreset> = {
  original: { maxSide: Number.POSITIVE_INFINITY, jpegQuality: 0.92 },
  balanced: { maxSide: 2480, jpegQuality: 0.82 },
  small: { maxSide: 1600, jpegQuality: 0.7 },
};

/** PNG files above this size are turned into JPEG when a smaller PDF was asked for. */
export const PNG_KEEP_LIMIT = 2 * 1024 * 1024;

export interface PlanInput {
  type: string;
  size: number;
  width: number;
  height: number;
  exifOrientation: number;
}

export type EncodePlan =
  | { action: 'keep'; format: 'jpeg' | 'png' }
  | { action: 'encode'; format: 'jpeg' | 'png'; quality: number; maxSide: number; grayscale: boolean };

/**
 * Decides whether an image can go into the PDF byte for byte (fast, no quality loss)
 * or has to be redrawn first (other formats, mirrored photos, resizing, grayscale).
 */
export function planEncoding(img: PlanInput, quality: Quality, grayscale: boolean): EncodePlan {
  const preset = QUALITY_PRESETS[quality];
  const isJpeg = img.type === 'image/jpeg';
  const isPng = img.type === 'image/png';
  const mirrored = isJpeg && orientationInfo(img.exifOrientation).mirrored;
  const fits = Math.max(img.width, img.height) <= preset.maxSide;

  if (!grayscale && !mirrored && fits) {
    if (isJpeg) return { action: 'keep', format: 'jpeg' };
    if (isPng && (quality === 'original' || img.size <= PNG_KEEP_LIMIT)) return { action: 'keep', format: 'png' };
  }
  const format = quality === 'original' && !isJpeg ? 'png' : 'jpeg';
  return { action: 'encode', format, quality: preset.jpegQuality, maxSide: preset.maxSide, grayscale };
}

/** Size after shrinking so the longest side is at most maxSide. Never enlarges. */
export function fitWithin(width: number, height: number, maxSide: number): [number, number] {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

/** Turns RGBA pixels to gray in place, using the Rec. 709 luma weights. */
export function toGrayscale(data: Uint8ClampedArray): void {
  for (let i = 0; i < data.length; i += 4) {
    const y = Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
    data[i] = data[i + 1] = data[i + 2] = y;
  }
}
