import type { Rotation } from '../../core/types';

export interface Arrangeable {
  id: string;
  name: string;
  size: number;
  lastModified: number;
  rotation: Rotation;
}

export type SortKey = 'name' | 'date' | 'size';

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Moves one item to a new position. Out-of-range positions are clamped. Returns a new list. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length) return [...list];
  const target = Math.max(0, Math.min(list.length - 1, to));
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(target, 0, item);
  return copy;
}

/** Sorts a copy. Names sort the way people expect: "scan 2" before "scan 10". */
export function sortItems<T extends Arrangeable>(list: readonly T[], key: SortKey, descending = false): T[] {
  const dir = descending ? -1 : 1;
  const compare = (a: T, b: T) => {
    if (key === 'date') return a.lastModified - b.lastModified || collator.compare(a.name, b.name);
    if (key === 'size') return a.size - b.size || collator.compare(a.name, b.name);
    return collator.compare(a.name, b.name);
  };
  return [...list].sort((a, b) => dir * compare(a, b));
}

/** Turns an item 90 degrees, clockwise by default. */
export function rotateItem<T extends Arrangeable>(item: T, clockwise = true): T {
  const next = (item.rotation + (clockwise ? 90 : 270)) % 360;
  return { ...item, rotation: next as Rotation };
}

export function removeItem<T extends { id: string }>(list: readonly T[], id: string): { list: T[]; removed: T | null; index: number } {
  const index = list.findIndex((i) => i.id === id);
  if (index < 0) return { list: [...list], removed: null, index: -1 };
  return { list: [...list.slice(0, index), ...list.slice(index + 1)], removed: list[index], index };
}

export function insertAt<T>(list: readonly T[], item: T, index: number): T[] {
  const i = Math.max(0, Math.min(list.length, index));
  return [...list.slice(0, i), item, ...list.slice(i)];
}
