<p align="center"><img src="public/icons/icon.svg" width="96" height="96" alt=""></p>

<h1 align="center">Sahifa · صحيفة</h1>

<p align="center"><strong>Images to PDF, right on your device.</strong><br>
Turn photos, scans and screenshots into one tidy PDF. Works offline, and your images never leave your computer or phone.</p>

<p align="center">
  <a href="https://ahmedelbedfy.github.io/sahifa/">Open the app</a> ·
  <a href="https://ahmedelbedfy.github.io/sahifa/docs/">Guide</a> ·
  <a href="https://github.com/AhmedElbedfy/sahifa/releases">Download</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

![Sahifa with six images added, two per page, and a live preview of the pages](docs/img/app-light.png)

**Version 2.0.1** · GPL-3.0 · No uploads, no account, no tracking

## Features

| | |
|---|---|
| **Add images any way** | Choose files, drop them anywhere, or paste with Ctrl+V. JPG, PNG, WebP, GIF, BMP, AVIF. |
| **Order them** | Drag, arrow buttons, sort by name, date or size, rotate, undo and redo. |
| **Lay out pages** | A4, Letter, Legal, A3, A5 or the image's own size; 1, 2 or 4 per page; margins; fit or fill. |
| **Control size** | Original, balanced or small quality; black and white; page numbers; title and author. |
| **See it first** | Live preview of every page, drawn with the same layout code as the PDF. |
| **Private** | Everything happens in the browser. GPS and camera data are removed from photos. |
| **Anywhere** | Installs as an app on Windows, Android and iPhone, and works offline. English and Arabic, light and dark. |

## Use it

- **Online:** open the [app](https://ahmedelbedfy.github.io/sahifa/). To install it, use the install button in Edge or Chrome, or **Add to Home Screen** on a phone.
- **On your PC, no install:** download `sahifa-vX.Y.Z.zip` from [Releases](https://github.com/AhmedElbedfy/sahifa/releases), unzip it, and double-click **Sahifa.html**. It works offline in any modern browser.
- **On a web server:** host the `for-web-servers` folder from the same zip. See [Install and offline use](https://ahmedelbedfy.github.io/sahifa/docs/install.html).

## Develop

```bash
npm ci
npm run dev       # http://localhost:5173
npm test
npm run build     # dist/
```

Node 22 or newer. Start with [AGENTS.md](AGENTS.md) for the folder map, conventions and threat model, and [CONTRIBUTING.md](CONTRIBUTING.md) for how to send changes.

## Privacy and security

Sahifa makes no network calls once loaded and keeps nothing but your settings. Read [how your data is handled](https://ahmedelbedfy.github.io/sahifa/docs/privacy.html), and report security problems privately as described in [SECURITY.md](SECURITY.md).

## License

Copyright (C) 2025-2026 Ahmed Khaled.

Sahifa is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. See [LICENSE](LICENSE).
