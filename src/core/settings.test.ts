import { describe, expect, it } from 'vitest';
import { cleanFileName, DEFAULT_SETTINGS, langFromQuery, loadSettings, sanitizeSettings, saveSettings } from './settings';

describe('settings', () => {
  it('falls back to defaults for bad or hostile input', () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    const s = sanitizeSettings({ pageSize: '<script>', marginMm: 9999, perPage: 3, theme: 'pink', grayscale: 'yes' });
    expect(s.pageSize).toBe('A4');
    expect(s.marginMm).toBe(50);
    expect(s.perPage).toBe(1);
    expect(s.theme).toBe('auto');
    expect(s.grayscale).toBe(false);
  });
  it('cleans file names for every operating system', () => {
    expect(cleanFileName('my:scan?.pdf')).toBe('myscan');
    expect(cleanFileName('  ..  ')).toBe('images');
    expect(cleanFileName('a/b\\c')).toBe('abc');
    expect(cleanFileName('عقد الإيجار')).toBe('عقد الإيجار');
  });
  it('keeps only lasting settings, never the title or file name', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    saveSettings(storage, { ...DEFAULT_SETTINGS, title: 'Private', fileName: 'contract', perPage: 2, lang: 'ar' });
    expect(store.values().next().value).not.toContain('Private');
    const back = loadSettings(storage);
    expect(back.perPage).toBe(2);
    expect(back.lang).toBe('ar');
    expect(back.title).toBe('');
    expect(back.fileName).toBe('images');
  });
  it('accepts only known languages from a link', () => {
    expect(langFromQuery('?lang=ar')).toBe('ar');
    expect(langFromQuery('?x=1&lang=en')).toBe('en');
    expect(langFromQuery('?lang=<script>')).toBeNull();
    expect(langFromQuery('')).toBeNull();
  });
  it('survives broken storage', () => {
    expect(loadSettings({ getItem: () => '{not json' })).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS);
  });
});
