import type { ImageItem } from '../../core/types';
import { formatBytes, t } from '../i18n/i18n';
import { rotatedSize } from '../layout/layout';
import { drawTurned, iconButton, ICONS, sharpCanvas } from './dom';

const THUMB_BOX = 150;

export interface CardHandlers {
  onAction(id: string, action: 'earlier' | 'later' | 'rotate' | 'remove'): void;
  onDrop(fromId: string, toIndex: number): void;
}

/** Draws the image cards, reusing existing ones so thumbnails are not redrawn needlessly. */
export function renderCards(grid: HTMLOListElement, items: readonly ImageItem[], grayscale: boolean): void {
  const existing = new Map<string, HTMLLIElement>();
  grid.querySelectorAll<HTMLLIElement>(':scope > li').forEach((li) => existing.set(li.dataset.id!, li));
  items.forEach((item, index) => {
    const li = existing.get(item.id) ?? createCard(item);
    existing.delete(item.id);
    updateCard(li, item, index, items.length);
    if (grid.children[index] !== li) grid.insertBefore(li, grid.children[index] ?? null);
  });
  existing.forEach((li) => li.remove());
  grid.classList.toggle('grayscale', grayscale);
}

function createCard(item: ImageItem): HTMLLIElement {
  const li = document.createElement('li');
  li.className = 'card';
  li.dataset.id = item.id;
  li.draggable = true;

  const figure = document.createElement('div');
  figure.className = 'thumb';
  const canvas = document.createElement('canvas');
  figure.append(canvas);
  const badge = document.createElement('span');
  badge.className = 'badge';
  const grip = document.createElement('span');
  grip.className = 'grip';
  grip.innerHTML = ICONS.grip;
  figure.append(badge, grip);

  const meta = document.createElement('div');
  meta.className = 'meta';
  const name = document.createElement('span');
  name.className = 'name';
  name.dir = 'auto';
  const info = document.createElement('small');
  meta.append(name, info);

  const actions = document.createElement('div');
  actions.className = 'card-actions';
  li.append(figure, meta, actions);
  return li;
}

function updateCard(li: HTMLLIElement, item: ImageItem, index: number, total: number): void {
  const canvas = li.querySelector('canvas')!;
  const key = `${item.rotation}`;
  if (canvas.dataset.drawn !== key && item.thumb) {
    const [w, h] = rotatedSize(item.width, item.height, item.rotation);
    const scale = THUMB_BOX / Math.max(w, h);
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));
    const ctx = sharpCanvas(canvas, cw, ch);
    if (ctx) drawTurned(ctx, item.thumb, { x: 0, y: 0, w: cw, h: ch }, item.rotation);
    canvas.dataset.drawn = key;
  }
  li.querySelector('.badge')!.textContent = String(index + 1);
  const name = li.querySelector('.name')!;
  name.textContent = item.name;
  (name as HTMLElement).title = item.name;
  li.querySelector('small')!.textContent = `${item.width} × ${item.height} · ${formatBytes(item.size)}`;
  li.setAttribute('aria-label', `${t('item.page', { n: index + 1 })}: ${item.name}`);
  li.title = t('item.drag');

  // Rebuild the buttons each time so their labels follow the language and their state follows the position.
  const actions = li.querySelector('.card-actions')!;
  const earlier = iconButton('earlier', t('item.earlier'), 'earlier');
  const later = iconButton('later', t('item.later'), 'later');
  earlier.disabled = index === 0;
  later.disabled = index === total - 1;
  actions.replaceChildren(earlier, later, iconButton('rotate', t('item.rotate'), 'rotate'), iconButton('remove', t('item.remove'), 'remove'));
}

/** Wires clicks and drag-and-drop reordering once, on the list itself. */
export function wireCards(grid: HTMLOListElement, h: CardHandlers): void {
  grid.addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>('button[data-action]');
    const li = button?.closest<HTMLLIElement>('li.card');
    if (!button || !li) return;
    h.onAction(li.dataset.id!, button.dataset.action as 'earlier' | 'later' | 'rotate' | 'remove');
  });

  let dragId: string | null = null;
  grid.addEventListener('dragstart', (e) => {
    const li = (e.target as Element).closest<HTMLLIElement>('li.card');
    if (!li) return;
    dragId = li.dataset.id!;
    li.classList.add('dragging');
    e.dataTransfer?.setData('application/x-sahifa-item', dragId);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  });
  grid.addEventListener('dragend', () => {
    dragId = null;
    grid.querySelectorAll('.dragging, .drop-before, .drop-after').forEach((el) => el.classList.remove('dragging', 'drop-before', 'drop-after'));
  });
  grid.addEventListener('dragover', (e) => {
    if (!dragId) return;
    e.preventDefault();
    e.stopPropagation();
    const li = (e.target as Element).closest<HTMLLIElement>('li.card');
    grid.querySelectorAll('.drop-before, .drop-after').forEach((el) => el.classList.remove('drop-before', 'drop-after'));
    if (li && li.dataset.id !== dragId) li.classList.add(isAfter(li, e) ? 'drop-after' : 'drop-before');
  });
  grid.addEventListener('drop', (e) => {
    if (!dragId) return;
    e.preventDefault();
    e.stopPropagation();
    const li = (e.target as Element).closest<HTMLLIElement>('li.card');
    const cards = [...grid.querySelectorAll<HTMLLIElement>(':scope > li.card')];
    const from = cards.findIndex((c) => c.dataset.id === dragId);
    let to = li ? cards.indexOf(li) + (isAfter(li, e) ? 1 : 0) : cards.length;
    if (to > from) to -= 1;
    h.onDrop(dragId, to);
  });
}

/** True when the pointer is on the half of the card that comes later in reading order. */
function isAfter(li: HTMLElement, e: DragEvent): boolean {
  const r = li.getBoundingClientRect();
  const rtl = document.documentElement.dir === 'rtl';
  const past = rtl ? e.clientX < r.left + r.width / 2 : e.clientX > r.left + r.width / 2;
  return past;
}
