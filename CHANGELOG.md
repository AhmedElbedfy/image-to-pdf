# Changelog

All notable changes are listed here, newest first. Versions follow [semantic versioning](https://semver.org/).

## 2.0.0 (2026-12-22)

A full rebuild under a new name, **Sahifa** (صحيفة, "page").

### Added
- Runs in the browser and installs as an app on Windows, Android and iPhone; works offline (service worker).
- WebP, GIF, BMP and AVIF, besides JPG and PNG.
- Drop anywhere, paste with Ctrl+V, "Open with" for the installed app.
- Sort by name (natural order), date or size; reverse; rotate; undo and redo for every list change.
- A3, A5 and "same as image" page sizes; orientation; 1, 2 or 4 images per page; margins; fit or fill.
- Quality presets, black and white, page numbers, title and author.
- Live preview of every page.
- EXIF orientation applied; EXIF, XMP, IPTC and comments removed from photos.
- Share the PDF to other apps where the browser supports it.
- English and Arabic (right to left); light, dark and automatic themes.
- Documentation site with its own light, dark and automatic theme switch, tests, CI, release workflow with SHA-256 checksums.
- GPL-3.0 license, contributing guide, code of conduct, security policy.

### Changed
- Reordering moves an image instead of swapping two.
- Electron is gone: the page has no access to Node or the file system (v1 ran with `nodeIntegration` on and `contextIsolation` off).

### Removed
- The Electron desktop app and its build files.

## 1.1.0 (2025-01-25)
- Electron desktop app: JPG and PNG to PDF; A4, Letter and Legal; optional compression.

## 1.0.0 (2025-01-24)
- First version.
