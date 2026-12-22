import type { Lang } from '../../core/types';
import { ar, en, type StringKey } from './strings';

const tables: Record<Lang, Record<StringKey, string>> = { en, ar };
let current: Lang = 'en';

export function setLang(lang: Lang, doc: Document = document): void {
  current = lang;
  doc.documentElement.lang = lang;
  doc.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  translateAll(doc);
}

export const getLang = () => current;

/** Looks up a string and fills in {placeholders}. Values are plain text, never HTML. */
export function t(key: StringKey, vars: Record<string, string | number> = {}): string {
  const template = tables[current][key] ?? en[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in vars ? formatValue(vars[name]) : whole,
  );
}

function formatValue(v: string | number): string {
  return typeof v === 'number' ? new Intl.NumberFormat(current).format(v) : v;
}

/** Fills elements marked with data-i18n (text), data-i18n-aria (aria-label) and data-i18n-title. */
export function translateAll(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n as StringKey);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria as StringKey));
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => {
    el.title = t(el.dataset.i18nTitle as StringKey);
  });
}

/** "3.2 MB", in the current language. */
export function formatBytes(bytes: number, lang: Lang = current): string {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return new Intl.NumberFormat(lang, {
    style: 'unit',
    unit: units[unit],
    unitDisplay: 'short',
    maximumFractionDigits: unit === 0 ? 0 : 1,
  }).format(value);
}
