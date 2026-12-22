# layout

Version stamp: 2.0.0 (2026-12-22)

Page geometry, shared by the on-screen preview and the PDF. Change it once and both follow.

| Export | What it does |
|---|---|
| `PAGE_SIZES_PT` | A4, A3, A5, Letter, Legal in points (1/72 inch), portrait |
| `layoutSheet(sizes, options)` | Page size, content area and one `{cell, image}` slot per image. PDF coordinates: origin bottom-left |
| `drawArgs(box, rotationCw)` | Converts "show turned clockwise in this box" into pdf-lib `drawImage` arguments (pdf-lib turns counter-clockwise around the bottom-left corner) |
| `chunk`, `rotatedSize`, `normalizeRotation`, `toFractions` | Helpers |

## Rules
- Auto orientation: 1 per page follows the image; 2 per page puts two wide images on a tall page (stacked) and two tall ones on a wide page (side by side); 4 per page follows the first image.
- "Same as image" with 1 per page: page = image at 96 dpi (0.75 pt per px) plus margins, capped at 14400 pt. With 2 or 4 per page it falls back to A4.
- Margins are capped at 40% of the short side. Gap between images: 5 mm.
- Cells fill left to right, top to bottom, in every UI language.

## Gotchas
- `drawArgs` is easy to get wrong. `layout.test.ts` checks all four turns by rotating the corners and comparing with the box. Run it after any change.
