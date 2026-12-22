import type { Theme } from '../../core/types';

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
  document.querySelectorAll<HTMLButtonElement>('[data-theme-value]').forEach((b) => {
    b.setAttribute('aria-checked', String(b.dataset.themeValue === theme));
  });
}
