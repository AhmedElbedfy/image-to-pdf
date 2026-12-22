import { describe, expect, it } from 'vitest';
import { formatBytes } from './i18n';
import { ar, en } from './strings';

describe('i18n', () => {
  it('has every English key in Arabic and no extras', () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  });
  it('uses the same placeholders in both languages', () => {
    const names = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const key of Object.keys(en) as (keyof typeof en)[]) expect(names(ar[key]), key).toBe(names(en[key]));
  });
  it('formats sizes', () => {
    expect(formatBytes(512, 'en')).toBe('512 byte');
    expect(formatBytes(3.25 * 1024 * 1024, 'en')).toBe('3.3 MB');
  });
});
