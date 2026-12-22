import { t } from '../i18n/i18n';

const MAX_TOASTS = 4;

/** Shows a short message. With onUndo, the message gets an Undo button. */
export function toast(message: string, opts: { onUndo?: () => void; action?: { label: string; run: () => void }; error?: boolean; ms?: number } = {}): void {
  const host = document.getElementById('toasts');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast${opts.error ? ' error' : ''}`;
  const text = document.createElement('span');
  text.textContent = message;
  el.append(text);
  const action = opts.onUndo ? { label: t('toast.undo'), run: opts.onUndo } : opts.action;
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'link';
    b.textContent = action.label;
    b.addEventListener('click', () => {
      action.run();
      el.remove();
    });
    el.append(b);
  }
  host.append(el);
  while (host.children.length > MAX_TOASTS) host.firstElementChild?.remove();
  window.setTimeout(() => el.remove(), opts.ms ?? (action ? 7000 : 4000));
}
