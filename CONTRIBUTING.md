# Contributing to Sahifa

Thanks for helping. Bug reports, ideas, translations and code are all welcome.

## Reporting a bug or asking for a feature

Open an [issue](https://github.com/AhmedElbedfy/image-to-pdf/issues/new/choose) and pick the matching form. For a bug, say which browser and device you used and attach a sample image if you can share one. **Security problems go through private reporting instead**: see [SECURITY.md](SECURITY.md).

## Working on the code

```bash
git clone https://github.com/AhmedElbedfy/image-to-pdf.git
cd image-to-pdf
npm ci
npm run dev          # http://localhost:5173
npm test             # unit tests (Vitest)
npm run typecheck
npm run build        # production build in dist/
node tools/check-notes.mjs origin/main   # what CI checks on a pull request
```

Node 22 or newer.

### Ground rules

1. **One change per pull request.** Smaller is easier to review.
2. **Tests for new behaviour.** Pure logic (layout, sorting, settings, EXIF) gets unit tests next to it.
3. **Keep the notes current.** Every folder under `src/features/` and `src/core` has a `NOTES.md`. If you change code in a folder, update its notes and the version stamp. CI fails otherwise.
4. **No new runtime dependencies** without a strong reason. Today there is one: `pdf-lib`.
5. **Privacy stays first.** No network calls, analytics, remote fonts or CDNs. Images must never leave the browser.
6. **Security basics.** User text goes in `textContent`, never `innerHTML`. No inline scripts or `style=` attributes (the CSP blocks them).
7. **Both languages.** New UI text goes in `src/features/i18n/strings.ts` in English and Arabic. If you can't write Arabic, add the English text and say so in the pull request.
8. **Check it in a browser** at desktop and phone width, in light and dark, and in Arabic (right to left).

See [AGENTS.md](AGENTS.md) for the folder map and conventions in more detail.

### Commits and versions

Write commit messages in the present tense ("Add A6 page size"). The maintainer bumps versions and writes the changelog at release time, but a line in the pull request description about what changed for users helps.

## License

Sahifa is licensed under the GNU General Public License v3.0. By sending a contribution you agree that it is released under the same license.
