import './styles.css';
import { cleanFileName, langFromQuery, loadSettings, saveSettings } from './core/settings';
import { createStore } from './core/store';
import type { ImageItem, Settings } from './core/types';
import { insertAt, moveItem, removeItem, rotateItem, sortItems, type SortKey } from './features/arrange/arrange';
import { formatBytes, setLang, t, translateAll } from './features/i18n/i18n';
import { ACCEPT_ATTR, sortOutFiles } from './features/import/accept';
import { ImageTooLargeError, loadImage, namePasted } from './features/import/load';
import type { PreparedImage } from './features/pdf/build';
import { registerServiceWorker } from './features/pwa/register';
import { renderCards, wireCards } from './features/ui/cards';
import { $ } from './features/ui/dom';
import { renderPreview } from './features/ui/preview';
import { applyTheme } from './features/ui/theme';
import { toast } from './features/ui/toast';

const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
})();

const store = createStore({ items: [], settings: loadSettings(storage), busy: false, progress: null, result: null });

// A link such as "?lang=ar" (used by the Arabic page) sets the language once; then the address is tidied.
const askedLang = langFromQuery(location.search);
if (askedLang) {
  store.set({ settings: { ...store.get().settings, lang: askedLang } });
  saveSettings(storage, store.get().settings);
  history.replaceState(null, '', location.pathname + location.hash);
}

/* ---------- undo and redo of the image list ---------- */
const past: ImageItem[][] = [];
const future: ImageItem[][] = [];
const HISTORY_LIMIT = 100;

function commit(items: ImageItem[]): void {
  past.push(store.get().items);
  if (past.length > HISTORY_LIMIT) past.shift();
  future.length = 0;
  store.set({ items, result: null });
}
function undo(): void {
  const prev = past.pop();
  if (!prev) return;
  future.push(store.get().items);
  store.set({ items: prev, result: null });
}
function redo(): void {
  const next = future.pop();
  if (!next) return;
  past.push(store.get().items);
  store.set({ items: next, result: null });
}

/* ---------- adding images ---------- */
let fileNameTouched = false;

async function addFiles(files: Iterable<File>): Promise<void> {
  const { accepted, rejected } = sortOutFiles(files);
  for (const r of rejected) toast(t(r.reason === 'type' ? 'toast.type' : r.reason === 'size' ? 'toast.size' : 'toast.empty', { name: r.name }), { error: true });
  if (accepted.length === 0) return;
  const loaded: ImageItem[] = [];
  for (const { file, type } of accepted) {
    try {
      loaded.push(await loadImage(file, type));
    } catch (err) {
      toast(t(err instanceof ImageTooLargeError ? 'toast.pixels' : 'toast.decode', { name: file.name }), { error: true });
    }
  }
  if (loaded.length === 0) return;
  const items = [...store.get().items, ...loaded];
  commit(items);
  if (!fileNameTouched) suggestFileName(items);
  if (loaded.length > 1 || store.get().items.length > loaded.length) toast(t('toast.added', { n: loaded.length }));
}

function suggestFileName(items: readonly ImageItem[]): void {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const name = items.length === 1
    ? items[0].name.replace(/\.[^.]+$/, '')
    : `images-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  updateSettings({ fileName: cleanFileName(name) });
}

/* ---------- settings ---------- */
function updateSettings(patch: Partial<Settings>): void {
  const settings = { ...store.get().settings, ...patch };
  store.set({ settings, result: null });
  saveSettings(storage, settings);
}

const form = $<HTMLFormElement>('settings');

function fillForm(s: Settings): void {
  for (const el of Array.from(form.elements)) {
    const input = el as HTMLInputElement | HTMLSelectElement;
    const key = input.name as keyof Settings;
    if (!key || !(key in s) || document.activeElement === input) continue;
    if (input instanceof HTMLInputElement && input.type === 'checkbox') input.checked = Boolean(s[key]);
    else if (input instanceof HTMLInputElement && input.type === 'radio') input.checked = input.value === String(s[key]);
    else input.value = String(s[key]);
  }
}

form.addEventListener('input', (e) => {
  const input = e.target as HTMLInputElement | HTMLSelectElement;
  const key = input.name as keyof Settings;
  if (!key) return;
  let value: unknown = input.value;
  if (input instanceof HTMLInputElement && input.type === 'checkbox') value = input.checked;
  else if (key === 'marginMm' || key === 'perPage') value = Number(input.value);
  if (key === 'fileName') fileNameTouched = true;
  updateSettings({ [key]: value } as Partial<Settings>);
});
form.addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement;
  if (input.name === 'fileName') {
    input.value = cleanFileName(input.value);
    updateSettings({ fileName: input.value });
  }
});
form.addEventListener('submit', (e) => e.preventDefault());

/* ---------- making the PDF ---------- */
let resultUrl: string | null = null;

async function makePdf(): Promise<void> {
  const { items, settings, busy } = store.get();
  if (busy || items.length === 0) return;
  store.set({ busy: true, progress: { done: 0, total: items.length }, result: null });
  try {
    // pdf-lib is large, so it loads only when the first PDF is made (the offline cache already holds it).
    const [{ buildPdf }, { prepareImage }] = await Promise.all([import('./features/pdf/build'), import('./features/pdf/prepare')]);
    async function* prepared(): AsyncGenerator<PreparedImage> {
      for (const item of items) yield await prepareImage(item, settings);
    }
    const { bytes, pages } = await buildPdf(prepared(), { ...settings, creator: `${__APP_NAME__} ${__APP_VERSION__}` }, async (i) => {
      store.set({ progress: { done: i + 1, total: items.length } });
      await new Promise((r) => setTimeout(r)); // let the page draw the progress
    });
    store.set({ result: { bytes, pages, fileName: `${cleanFileName(settings.fileName)}.pdf`, createdAt: Date.now() } });
    showResult();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    toast(t('toast.failed', { error: message }), { error: true, ms: 10000 });
  } finally {
    store.set({ busy: false, progress: null });
  }
}

function resultFile(): File | null {
  const r = store.get().result;
  return r ? new File([r.bytes as BlobPart], r.fileName, { type: 'application/pdf' }) : null;
}

function showResult(): void {
  const r = store.get().result;
  if (!r) return;
  if (resultUrl) URL.revokeObjectURL(resultUrl);
  resultUrl = URL.createObjectURL(new Blob([r.bytes as BlobPart], { type: 'application/pdf' }));
  $('result-summary').textContent = `${r.fileName}: ${t('result.summary', { pages: r.pages, size: formatBytes(r.bytes.length) })}`;
  const file = resultFile();
  $('result-share').hidden = !(file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] }));
  $<HTMLDialogElement>('result').showModal();
}

$('result-download').addEventListener('click', () => {
  const r = store.get().result;
  if (!r || !resultUrl) return;
  const a = document.createElement('a');
  a.href = resultUrl;
  a.download = r.fileName;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  toast(t('toast.saved', { name: r.fileName }));
});
$('result-share').addEventListener('click', async () => {
  const file = resultFile();
  if (!file) return;
  try {
    await navigator.share({ files: [file], title: file.name });
  } catch {
    /* The person closed the share sheet. */
  }
});
$('result-open').addEventListener('click', () => {
  if (resultUrl) window.open(resultUrl, '_blank', 'noopener');
});

/* ---------- image list actions ---------- */
function act(id: string, action: 'earlier' | 'later' | 'rotate' | 'remove'): void {
  const items = store.get().items;
  const index = items.findIndex((i) => i.id === id);
  if (index < 0) return;
  if (action === 'earlier') commit(moveItem(items, index, index - 1));
  else if (action === 'later') commit(moveItem(items, index, index + 1));
  else if (action === 'rotate') commit(items.map((i) => (i.id === id ? rotateItem(i) : i)));
  else {
    const { list, removed, index: at } = removeItem(items, id);
    commit(list);
    if (removed) toast(t('toast.removed'), { onUndo: () => commit(insertAt(store.get().items, removed, at)) });
  }
  // Keep keyboard focus on the same card after it moves.
  requestAnimationFrame(() => {
    const card = document.querySelector<HTMLElement>(`li.card[data-id="${CSS.escape(id)}"] button[data-action="${action}"]`);
    if (card && !card.hasAttribute('disabled')) card.focus();
  });
}

wireCards($<HTMLOListElement>('grid'), {
  onAction: act,
  onDrop: (fromId, to) => {
    const items = store.get().items;
    const from = items.findIndex((i) => i.id === fromId);
    if (from >= 0 && from !== to) commit(moveItem(items, from, to));
  },
});

const sortSelect = $<HTMLSelectElement>('sort');
sortSelect.addEventListener('change', () => {
  if (sortSelect.value) commit(sortItems(store.get().items, sortSelect.value as SortKey));
  sortSelect.value = '';
});
$('reverse').addEventListener('click', () => commit([...store.get().items].reverse()));
$('undo').addEventListener('click', undo);
$('redo').addEventListener('click', redo);
$('clear').addEventListener('click', () => {
  if (store.get().items.length === 0) return;
  commit([]);
  toast(t('toast.cleared'), { onUndo: undo });
});
$('make').addEventListener('click', makePdf);

/* ---------- getting files in: picker, drop, paste, "Open with" ---------- */
for (const id of ['file-input', 'file-input-more']) {
  const input = $<HTMLInputElement>(id);
  input.accept = ACCEPT_ATTR;
  input.addEventListener('change', () => {
    if (input.files) void addFiles(Array.from(input.files));
    input.value = '';
  });
}

const overlay = $('drop-overlay');
let dragDepth = 0;
const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
window.addEventListener('dragenter', (e) => {
  if (!hasFiles(e)) return;
  dragDepth += 1;
  overlay.hidden = false;
});
window.addEventListener('dragleave', (e) => {
  if (!hasFiles(e)) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) overlay.hidden = true;
});
window.addEventListener('dragover', (e) => {
  if (hasFiles(e)) e.preventDefault();
});
window.addEventListener('drop', (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  dragDepth = 0;
  overlay.hidden = true;
  void addFiles(Array.from(e.dataTransfer?.files ?? []));
});

window.addEventListener('paste', (e) => {
  const target = e.target as HTMLElement;
  if (target.closest('input, textarea')) return;
  const files = Array.from(e.clipboardData?.files ?? []).map((f) => namePasted(f));
  if (files.length) {
    e.preventDefault();
    void addFiles(files);
  }
});

window.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (!mod || (e.target as HTMLElement).closest('input, textarea, select')) return;
  const key = e.key.toLowerCase();
  if (key === 'z' && !e.shiftKey) {
    e.preventDefault();
    undo();
  } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
    e.preventDefault();
    redo();
  } else if (key === 'enter') {
    e.preventDefault();
    void makePdf();
  } else if (key === 'o') {
    e.preventDefault();
    $('file-input').click();
  }
});

// When the installed app is used with "Open with" on image files (Windows, ChromeOS).
type LaunchParams = { files: readonly FileSystemFileHandle[] };
const launchQueue = (window as unknown as { launchQueue?: { setConsumer(cb: (p: LaunchParams) => void): void } }).launchQueue;
launchQueue?.setConsumer(async (params) => {
  if (params.files.length) void addFiles(await Promise.all(params.files.map((h) => h.getFile())));
});

/* ---------- top bar ---------- */
$('lang-toggle').addEventListener('click', () => updateSettings({ lang: store.get().settings.lang === 'ar' ? 'en' : 'ar' }));
document.querySelectorAll<HTMLButtonElement>('[data-theme-value]').forEach((b) =>
  b.addEventListener('click', () => updateSettings({ theme: b.dataset.themeValue as Settings['theme'] })),
);
$('how-open').addEventListener('click', () => $<HTMLDialogElement>('how').showModal());
for (const id of ['how', 'result']) {
  const dialog = $<HTMLDialogElement>(id);
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close(); // a click on the backdrop closes it
  });
}

/* ---------- drawing ---------- */
function render(): void {
  const { items, settings, busy, progress } = store.get();
  const has = items.length > 0;
  $('empty').hidden = has;
  $('toolbar').hidden = !has;
  document.body.classList.toggle('has-items', has);
  $('count').textContent = t('list.count', { n: items.length });
  renderCards($<HTMLOListElement>('grid'), items, settings.grayscale);
  renderPreview($('preview'), items, settings);
  const pages = Math.ceil(items.length / settings.perPage);
  const total = items.reduce((n, i) => n + i.size, 0);
  $('summary').textContent = has ? t('summary.pages', { pages, size: formatBytes(total) }) : '';
  ($('undo') as HTMLButtonElement).disabled = past.length === 0 || busy;
  ($('redo') as HTMLButtonElement).disabled = future.length === 0 || busy;
  ($('make') as HTMLButtonElement).disabled = !has || busy;
  $('make-label').textContent = progress ? t('action.making', { done: progress.done, total: progress.total }) : t('action.make');
  const bar = $<HTMLProgressElement>('progress');
  bar.hidden = !progress;
  if (progress) bar.value = progress.done / Math.max(1, progress.total);
  form.inert = busy;
  // "Same as image" with one image per page takes the image's own shape, so orientation does not apply.
  (form.elements.namedItem('orientation') as HTMLSelectElement).disabled = settings.pageSize === 'fit' && settings.perPage === 1;
  fillForm(settings);
}

let lastLang = '';
store.subscribe((s, prev) => {
  if (s.settings.lang !== lastLang) {
    lastLang = s.settings.lang;
    setLang(s.settings.lang);
  }
  if (s.settings.theme !== prev.settings.theme) applyTheme(s.settings.theme);
  render();
});

setLang(store.get().settings.lang);
lastLang = store.get().settings.lang;
applyTheme(store.get().settings.theme);
translateAll(document);
render();

registerServiceWorker(
  (apply) => toast(t('toast.update'), { action: { label: t('toast.reload'), run: apply }, ms: 60000 }),
  () => toast(t('toast.offline')),
);
