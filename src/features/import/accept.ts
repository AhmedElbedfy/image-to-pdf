/** Image types the app accepts, by MIME type, with their usual file endings. */
export const ACCEPTED: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg', '.jfif'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/gif': ['.gif'],
  'image/bmp': ['.bmp'],
  'image/avif': ['.avif'],
};

export const ACCEPT_ATTR = [...Object.keys(ACCEPTED), ...Object.values(ACCEPTED).flat()].join(',');

/** One image above this size is refused, to keep the browser from running out of memory. */
export const MAX_FILE_BYTES = 60 * 1024 * 1024;
/** 120 megapixels: larger images are refused for the same reason. */
export const MAX_PIXELS = 120_000_000;

export type RejectReason = 'type' | 'size' | 'empty';

/** The file's image type, from its MIME type, or from its name when the system gave none. */
export function detectType(name: string, mime: string): string | null {
  const m = mime.toLowerCase();
  if (m === 'image/jpg' || m === 'image/pjpeg') return 'image/jpeg';
  if (m in ACCEPTED) return m;
  if (m && m !== 'application/octet-stream') return null;
  const lower = name.toLowerCase();
  for (const [type, exts] of Object.entries(ACCEPTED)) {
    if (exts.some((e) => lower.endsWith(e))) return type;
  }
  return null;
}

export interface FileLike {
  name: string;
  type: string;
  size: number;
}

/** Splits picked files into ones to load and ones to refuse, with the reason. */
export function sortOutFiles<T extends FileLike>(files: Iterable<T>) {
  const accepted: { file: T; type: string }[] = [];
  const rejected: { name: string; reason: RejectReason }[] = [];
  for (const file of files) {
    const type = detectType(file.name, file.type);
    if (!type) rejected.push({ name: file.name, reason: 'type' });
    else if (file.size === 0) rejected.push({ name: file.name, reason: 'empty' });
    else if (file.size > MAX_FILE_BYTES) rejected.push({ name: file.name, reason: 'size' });
    else accepted.push({ file, type });
  }
  return { accepted, rejected };
}
