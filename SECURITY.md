# Security policy

## Supported versions

Only the latest release gets security fixes.

## Reporting a vulnerability

Please report it privately through GitHub: **Security → Report a vulnerability** on this repository ([direct link](https://github.com/AhmedElbedfy/image-to-pdf/security/advisories/new)). Don't open a public issue for it.

Include what you found, how to reproduce it, and what an attacker could do with it. You'll get a reply within 7 days. Once a fix is out, the advisory is published with credit to you, unless you'd rather stay anonymous.

## What Sahifa protects

| Asset | Protection |
|---|---|
| The user's images | Never leave the browser tab. No network calls, no storage on disk. |
| Personal data in photos | EXIF (including GPS), XMP, IPTC and comments are removed before images go into the PDF. |
| The page | Content Security Policy: only the app's own scripts and styles, no inline code, no plugins, no form posts. User text is always inserted as text, never as HTML. |
| Saved settings | Checked field by field on load; unknown values fall back to defaults. |
| Releases | Built by GitHub Actions from the tagged commit; each zip has a SHA-256 file. Actions are pinned to commit SHAs. |

Out of scope: weaknesses in the browser's own image decoders, and anything that needs an attacker who already controls the user's device or browser.

## Headers for self-hosting

GitHub Pages can't send custom headers, so the CSP is set with a `<meta>` tag. If you host your own copy, also send:

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=()
Strict-Transport-Security: max-age=31536000
```
