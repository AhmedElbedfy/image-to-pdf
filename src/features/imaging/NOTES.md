# imaging

Version stamp: 2.0.0 (2026-12-22)

Decides how each image goes into the PDF and does the pixel work.

| File | What it holds |
|---|---|
| `exif.ts` | `readJpegOrientation(bytes)`: EXIF orientation 1 to 8, never throws; `orientationInfo` maps it to a clockwise turn and a mirror flag |
| `metadata.ts` | `stripJpegMetadata(bytes)`: removes APP1 (EXIF, XMP), APP3 to APP13, APP15 and comments; keeps APP0, APP2 ICC profile, APP14 Adobe and all decoding segments; returns null if unsure |
| `plan.ts` | `QUALITY_PRESETS`, `planEncoding` (keep bytes or redraw), `fitWithin`, `toGrayscale` |
| `encode.ts` | `encodeImage` (browser only): redraw on a canvas, shrink, gray, JPEG or PNG |

## When an image is kept byte for byte
JPEG or PNG, not black and white, not a mirrored EXIF orientation, longest side within the preset, and for PNG below 2 MB unless quality is Original. Kept JPEGs still go through `stripJpegMetadata`. PNG metadata never reaches the PDF because pdf-lib re-encodes PNG pixels.

## Gotchas
- A kept JPEG's pixels are stored unturned: the PDF step adds the EXIF turn to the user's turn. A redrawn image is already upright, so only the user's turn applies. See `pdf/prepare.ts`.
- JPEG output fills transparent areas with white first.
- `ctx.filter` is not supported in Safari, so gray is done pixel by pixel.
