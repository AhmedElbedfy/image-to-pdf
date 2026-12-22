/// <reference types="vitest/config" />
import { defineConfig, type Plugin, type ResolvedConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const root = import.meta.dirname;
const brand = JSON.parse(readFileSync(join(root, 'brand.json'), 'utf8')) as Record<string, string>;
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };
const docsNav = JSON.parse(readFileSync(join(root, 'docs/nav.json'), 'utf8')) as { file: string; title: string }[];

/** Values that %KEY% placeholders in every HTML page are replaced with. */
const placeholders: Record<string, string> = {
  APP_NAME: brand.name,
  APP_TAGLINE: brand.tagline,
  APP_DESCRIPTION: brand.description,
  APP_VERSION: pkg.version,
  THEME_COLOR: brand.themeColor,
  REPO_URL: brand.repo,
  AUTHOR: brand.author,
  AUTHOR_URL: brand.authorUrl,
};

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function fillPlaceholders(html: string): string {
  return html.replace(/%([A-Z_]+)%/g, (whole, key: string) =>
    key in placeholders ? escapeHtml(placeholders[key]) : whole,
  );
}

function docsNavHtml(currentPath: string): string {
  const current = currentPath.split('/').pop() || 'index.html';
  const links = docsNav
    .map(({ file, title }) => {
      const here = file === current ? ' aria-current="page"' : '';
      return `<a href="./${file}"${here}>${escapeHtml(title)}</a>`;
    })
    .join('\n');
  return `<nav class="docs-nav" aria-label="Documentation">\n${links}\n</nav>`;
}

/** Brand placeholders in all pages, plus the shared nav in docs pages. */
function brandPages(): Plugin {
  return {
    name: 'brand-pages',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        let out = fillPlaceholders(html);
        if (ctx.path.includes('/docs/')) out = out.replace('<!--#docs-nav-->', docsNavHtml(ctx.path));
        return out;
      },
    },
  };
}

function manifestJson(): string {
  return JSON.stringify(
    {
      name: `${brand.name}: ${brand.tagline}`,
      short_name: brand.name,
      description: brand.description,
      id: './',
      start_url: './',
      scope: './',
      display: 'standalone',
      background_color: brand.backgroundColor,
      theme_color: brand.themeColor,
      icons: [
        { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      ],
      file_handlers: [
        {
          action: './',
          accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.avif'] },
        },
      ],
    },
    null,
    2,
  );
}

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

/** Web app manifest and an offline service worker that precaches every built file. */
function offlineApp(): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'offline-app',
    configResolved(c) {
      config = c;
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.endsWith('/manifest.webmanifest')) {
          res.setHeader('Content-Type', 'application/manifest+json');
          res.end(manifestJson());
          return;
        }
        next();
      });
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifestJson() });
        const publicDir = config.publicDir;
        const publicFiles = listFiles(publicDir).map((f) => relative(publicDir, f).split('\\').join('/'));
        const files = [...Object.keys(bundle), 'manifest.webmanifest', ...publicFiles]
          .filter((f) => !f.endsWith('.map'))
          .sort();
        const hash = createHash('sha256').update(files.join('\n')).update(pkg.version).digest('hex').slice(0, 12);
        const template = readFileSync(join(root, 'src/features/pwa/sw-template.js'), 'utf8');
        const sw = template
          .replace('__CACHE_NAME__', JSON.stringify(`app-${pkg.version}-${hash}`))
          .replace('__PRECACHE__', JSON.stringify(['./', ...files.map((f) => `./${f}`)], null, 2));
        this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
      },
    },
  };
}

const docsInputs = Object.fromEntries(docsNav.map(({ file }) => [`docs/${file}`, resolve(root, 'docs', file)]));

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_NAME__: JSON.stringify(brand.name),
    __REPO_URL__: JSON.stringify(brand.repo),
  },
  plugins: [brandPages(), offlineApp()],
  build: {
    target: 'es2022',
    sourcemap: false,
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: { main: resolve(root, 'index.html'), ...docsInputs },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
  },
});
