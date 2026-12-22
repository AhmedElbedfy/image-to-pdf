# ui

Version stamp: 2.0.0 (2026-12-22)

Drawing the page. No framework: plain DOM, with keyed updates for the cards.

| File | What it holds |
|---|---|
| `dom.ts` | `$`, static `ICONS` (never mixed with user text), `iconButton`, `drawTurned` (draw a turned image into a box), `sharpCanvas` |
| `cards.ts` | `renderCards` (reuses cards by id, redraws a thumbnail only when its turn changes), `wireCards` (buttons and drag-and-drop, right-to-left aware) |
| `preview.ts` | `renderPreview`: small pages drawn with `layoutSheet`, up to 24 pages |
| `toast.ts` | Messages with an optional Undo or other action |
| `theme.ts` | `applyTheme` (`data-theme` on `<html>`; none means follow the system) |

## Rules
- User text (file names) goes in `textContent` only. The CSP blocks inline scripts and styles, so set styles through `element.style`, not `style=` attributes or `setAttribute('style')`.
- Check changes at desktop and phone width (the Make PDF bar is fixed to the bottom under 900 px).

## Gotchas
- Safari has no `CanvasRenderingContext2D.filter`: gray previews use a CSS class instead.
