import type { ImageItem, Settings } from '../../core/types';
import { encodeImage } from '../imaging/encode';
import { orientationInfo } from '../imaging/exif';
import { stripJpegMetadata } from '../imaging/metadata';
import { planEncoding } from '../imaging/plan';
import { normalizeRotation } from '../layout/layout';
import type { PreparedImage } from './build';

/**
 * Gets one image ready for the PDF (browser only). JPEG and PNG files that already fit go in
 * byte for byte, minus their metadata. Everything else is redrawn by encodeImage.
 */
export async function prepareImage(item: ImageItem, settings: Pick<Settings, 'quality' | 'grayscale'>): Promise<PreparedImage> {
  const plan = planEncoding(item, settings.quality, settings.grayscale);
  if (plan.action === 'keep') {
    const bytes = new Uint8Array(await item.file.arrayBuffer());
    if (plan.format === 'png') return { bytes, format: 'png', rotationCw: item.rotation };
    const clean = stripJpegMetadata(bytes);
    if (clean) {
      // The stored pixels are not turned yet: add the photo's own EXIF turn to the user's.
      const exifTurn = orientationInfo(item.exifOrientation).rotationCw;
      return { bytes: clean, format: 'jpeg', rotationCw: normalizeRotation(exifTurn + item.rotation) };
    }
  }
  const encoded = await encodeImage(
    item.file,
    plan.action === 'encode'
      ? plan
      : { action: 'encode', format: 'jpeg', quality: 0.92, maxSide: Number.POSITIVE_INFINITY, grayscale: settings.grayscale },
  );
  // The browser already turned the pixels the right way up while redrawing.
  return { ...encoded, rotationCw: item.rotation };
}
