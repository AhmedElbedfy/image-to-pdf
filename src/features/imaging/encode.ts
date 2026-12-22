import { fitWithin, toGrayscale, type EncodePlan } from './plan';

export interface EncodedImage {
  bytes: Uint8Array;
  format: 'jpeg' | 'png';
}

/**
 * Redraws an image on a canvas (EXIF orientation applied by the browser), shrinks it,
 * optionally turns it gray, and saves it as JPEG or PNG. Browser only.
 */
export async function encodeImage(file: Blob, plan: Extract<EncodePlan, { action: 'encode' }>): Promise<EncodedImage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const [w, h] = fitWithin(bitmap.width, bitmap.height, plan.maxSide);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { alpha: plan.format === 'png', willReadFrequently: plan.grayscale });
    if (!ctx) throw new Error('Canvas is not available');
    if (plan.format === 'jpeg') {
      // JPEG has no transparency: put see-through parts on white, not black.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, w, h);
    if (plan.grayscale) {
      const pixels = ctx.getImageData(0, 0, w, h);
      toGrayscale(pixels.data);
      ctx.putImageData(pixels, 0, 0);
    }
    const type = plan.format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode image'))), type, plan.quality),
    );
    canvas.width = canvas.height = 0; // free the canvas memory now, not at garbage collection
    return { bytes: new Uint8Array(await blob.arrayBuffer()), format: plan.format };
  } finally {
    bitmap.close();
  }
}
