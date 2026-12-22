import type { FitMode, Lang, Orientation, PageSizeKey, Quality, Settings, Theme } from './types';

export const DEFAULT_SETTINGS: Settings = {
  pageSize: 'A4',
  orientation: 'auto',
  marginMm: 10,
  fit: 'contain',
  perPage: 1,
  quality: 'balanced',
  grayscale: false,
  pageNumbers: false,
  fileName: 'images',
  title: '',
  author: '',
  theme: 'auto',
  lang: 'en',
};

/** Settings kept between visits. File name and title are per document, so they are not kept. */
const PERSISTED: (keyof Settings)[] = [
  'pageSize', 'orientation', 'marginMm', 'fit', 'perPage', 'quality', 'grayscale', 'pageNumbers', 'author', 'theme', 'lang',
];

const STORAGE_KEY = 'settings.v1';

const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/** Checks every field of untrusted input and falls back to the default when a value is not allowed. */
export function sanitizeSettings(input: unknown): Settings {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  const margin = Number(raw.marginMm);
  return {
    pageSize: oneOf<PageSizeKey>(raw.pageSize, ['A4', 'A3', 'A5', 'Letter', 'Legal', 'fit'], d.pageSize),
    orientation: oneOf<Orientation>(raw.orientation, ['auto', 'portrait', 'landscape'], d.orientation),
    marginMm: Number.isFinite(margin) ? Math.min(50, Math.max(0, Math.round(margin))) : d.marginMm,
    fit: oneOf<FitMode>(raw.fit, ['contain', 'cover'], d.fit),
    perPage: raw.perPage === 2 || raw.perPage === 4 ? raw.perPage : 1,
    quality: oneOf<Quality>(raw.quality, ['original', 'balanced', 'small'], d.quality),
    grayscale: typeof raw.grayscale === 'boolean' ? raw.grayscale : d.grayscale,
    pageNumbers: typeof raw.pageNumbers === 'boolean' ? raw.pageNumbers : d.pageNumbers,
    fileName: cleanFileName(typeof raw.fileName === 'string' ? raw.fileName : d.fileName),
    title: typeof raw.title === 'string' ? raw.title.slice(0, 200) : d.title,
    author: typeof raw.author === 'string' ? raw.author.slice(0, 120) : d.author,
    theme: oneOf<Theme>(raw.theme, ['auto', 'light', 'dark'], d.theme),
    lang: oneOf<Lang>(raw.lang, ['en', 'ar'], d.lang),
  };
}

/** Removes characters that are not allowed in file names on Windows, macOS or Linux, and the .pdf ending. */
export function cleanFileName(name: string): string {
  const cleaned = name
    .replace(/\.pdf$/i, '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/^[\s.]+|[\s.]+$/g, '')
    .slice(0, 120);
  return cleaned || DEFAULT_SETTINGS.fileName;
}

/** Language asked for by a link such as "?lang=ar", or null. Only known languages are accepted. */
export function langFromQuery(search: string): Lang | null {
  const asked = new URLSearchParams(search).get('lang');
  return asked === 'en' || asked === 'ar' ? asked : null;
}

export function loadSettings(storage: Pick<Storage, 'getItem'> | null): Settings {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    const base = sanitizeSettings(raw ? JSON.parse(raw) : {});
    return { ...base, fileName: DEFAULT_SETTINGS.fileName, title: '' };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(storage: Pick<Storage, 'setItem'> | null, settings: Settings): void {
  const kept = Object.fromEntries(PERSISTED.map((k) => [k, settings[k]]));
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(kept));
  } catch {
    /* Private mode or a full disk: settings simply are not kept. */
  }
}
