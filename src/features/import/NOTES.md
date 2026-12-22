# import

Version stamp: 2.0.0 (2026-12-22)

Turns files from the picker, a drop, a paste or "Open with" into `ImageItem`s.

| File | What it holds |
|---|---|
| `accept.ts` | `ACCEPTED` types and endings, `ACCEPT_ATTR`, limits (`MAX_FILE_BYTES` 60 MB, `MAX_PIXELS` 120 MP), `detectType`, `sortOutFiles` (pure, tested) |
| `load.ts` | `loadImage(file, type)` (browser only): EXIF orientation, shown size, 360 px thumbnail as an `ImageBitmap`; `namePasted` |

## Interfaces
- `sortOutFiles(files)` → `{ accepted: {file, type}[], rejected: {name, reason}[] }`; reasons are `type`, `size`, `empty`.
- `loadImage` throws `ImageTooLargeError` over the pixel limit, or the browser's own error when it can't decode.

## Gotchas
- Windows sometimes gives an empty MIME type: `detectType` falls back to the file ending.
- SVG is refused on purpose (scripts and external references inside SVG files).
- HEIC is not listed: only Safari decodes it.
- `createImageBitmap(..., { imageOrientation: 'from-image' })` gives the size as shown, so `ImageItem.width/height` already include the EXIF turn.
