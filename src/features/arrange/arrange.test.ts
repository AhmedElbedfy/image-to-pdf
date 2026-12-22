import { describe, expect, it } from 'vitest';
import { insertAt, moveItem, removeItem, rotateItem, sortItems, type Arrangeable } from './arrange';

const item = (name: string, size = 1, lastModified = 1): Arrangeable => ({ id: name, name, size, lastModified, rotation: 0 });

describe('arrange', () => {
  it('moves an item and shifts the rest (not a swap)', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveItem(['a', 'b'], 0, 99)).toEqual(['b', 'a']);
    expect(moveItem(['a', 'b'], 5, 0)).toEqual(['a', 'b']);
  });
  it('sorts names the way people count', () => {
    const list = ['scan 10.jpg', 'scan 2.jpg', 'Scan 1.jpg'].map((n) => item(n));
    expect(sortItems(list, 'name').map((i) => i.name)).toEqual(['Scan 1.jpg', 'scan 2.jpg', 'scan 10.jpg']);
    expect(sortItems(list, 'name', true).map((i) => i.name)[0]).toBe('scan 10.jpg');
  });
  it('sorts by date and size', () => {
    const list = [item('a', 3, 20), item('b', 1, 10), item('c', 2, 30)];
    expect(sortItems(list, 'date').map((i) => i.id)).toEqual(['b', 'a', 'c']);
    expect(sortItems(list, 'size').map((i) => i.id)).toEqual(['b', 'c', 'a']);
  });
  it('rotates in quarter turns both ways', () => {
    expect(rotateItem(item('a')).rotation).toBe(90);
    expect(rotateItem(item('a'), false).rotation).toBe(270);
    expect(rotateItem({ ...item('a'), rotation: 270 }).rotation).toBe(0);
  });
  it('removes and puts back an item', () => {
    const list = [item('a'), item('b'), item('c')];
    const r = removeItem(list, 'b');
    expect(r.list.map((i) => i.id)).toEqual(['a', 'c']);
    expect(insertAt(r.list, r.removed!, r.index).map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(removeItem(list, 'zz').removed).toBeNull();
  });
});
