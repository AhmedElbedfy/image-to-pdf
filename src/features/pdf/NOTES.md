# pdf

Version stamp: 2.0.0 (2026-12-22)

Builds the PDF with pdf-lib (the only runtime dependency).

| File | What it holds |
|---|---|
| `build.ts` | `buildPdf(images, options, onImage)`: one page per `perPage` images, clipping each image to its cell, page numbers, metadata. Runs under Node (tests) and in the browser |
| `prepare.ts` | `prepareImage(item, settings)` (browser only): applies `planEncoding`, strips JPEG metadata, or redraws |

## Interfaces
- `PreparedImage = { bytes, format: 'jpeg' | 'png', rotationCw }`.
- `images` may be an async iterable, so only one page of images is in memory at a time.
- Creator and Producer are both set to "Sahifa x.y.z" (pdf-lib would otherwise write its own name).

## Gotchas
- `main.ts` imports this folder with `import()` so pdf-lib (about 430 KB) loads only when a PDF is made.
- `PDFDocument.load` rewrites Producer unless `{ updateMetadata: false }` is passed: tests use that.
