import { describe, expect, it } from 'vitest';
import { detectType, MAX_FILE_BYTES, sortOutFiles } from './accept';

describe('accept', () => {
  it('detects types from MIME and from the file ending', () => {
    expect(detectType('a.jpg', 'image/jpeg')).toBe('image/jpeg');
    expect(detectType('a.jpg', 'image/jpg')).toBe('image/jpeg');
    expect(detectType('PHOTO.JPEG', '')).toBe('image/jpeg');
    expect(detectType('x.webp', 'application/octet-stream')).toBe('image/webp');
    expect(detectType('x.svg', 'image/svg+xml')).toBeNull();
    expect(detectType('x.pdf', 'application/pdf')).toBeNull();
    expect(detectType('x.heic', '')).toBeNull();
  });
  it('refuses wrong types, empty files and very large files', () => {
    const { accepted, rejected } = sortOutFiles([
      { name: 'ok.png', type: 'image/png', size: 10 },
      { name: 'doc.txt', type: 'text/plain', size: 10 },
      { name: 'empty.jpg', type: 'image/jpeg', size: 0 },
      { name: 'huge.jpg', type: 'image/jpeg', size: MAX_FILE_BYTES + 1 },
    ]);
    expect(accepted.map((a) => a.file.name)).toEqual(['ok.png']);
    expect(rejected).toEqual([
      { name: 'doc.txt', reason: 'type' },
      { name: 'empty.jpg', reason: 'empty' },
      { name: 'huge.jpg', reason: 'size' },
    ]);
  });
});
