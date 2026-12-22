// Light, dark or automatic theme switch for the guide. Shares the app's saved setting
// (localStorage "settings.v1", field "theme"), so both always match.
const KEY = 'settings.v1';
const root = document.documentElement;
const buttons = [...document.querySelectorAll('[data-theme-value]')];

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

function apply(theme) {
  if (theme === 'light' || theme === 'dark') root.setAttribute('data-theme', theme);
  else root.removeAttribute('data-theme');
  buttons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.themeValue === (theme || 'auto'))));
}

buttons.forEach((b) =>
  b.addEventListener('click', () => {
    const theme = b.dataset.themeValue;
    const settings = read();
    settings.theme = ['light', 'dark'].includes(theme) ? theme : 'auto';
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* No storage: the choice lasts for this page only. */
    }
    apply(settings.theme);
  }),
);

apply(read().theme);
