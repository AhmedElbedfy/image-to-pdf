# core

Version stamp: 2.1.0 (2026-12-22)

Shared pieces every feature may use. Nothing here touches the page.

| File | What it holds |
|---|---|
| `types.ts` | `ImageItem`, `Settings`, `AppState` and the small union types |
| `store.ts` | `createStore`: get, set (replaces state, never mutates), subscribe |
| `settings.ts` | Defaults, `sanitizeSettings` (checks every field of untrusted input), `cleanFileName`, load and save to localStorage |

## Interfaces
- `loadSettings(storage)` / `saveSettings(storage, settings)`: storage key `settings.v1`. Only the fields in `PERSISTED` are saved; file name and title never are.
- `public/boot.js` reads the same key to apply theme and language before first paint. Keep the two in step.

- `langFromQuery(search)`: the language in a `?lang=ar` link, or null. `main.ts` saves it and removes it from the address; `boot.js` applies it before first paint.

## How to change
- New setting: add it to `Settings`, `DEFAULT_SETTINGS`, `sanitizeSettings` (with a check), `PERSISTED` if it should be kept, the form in `index.html`, and a test in `settings.test.ts`.
- Changing the stored shape in a way old values can't satisfy: bump the key to `settings.v2` rather than migrating in place.

## Gotchas
- `localStorage` can throw (private mode, blocked storage). Both load and save swallow that and fall back to defaults.
