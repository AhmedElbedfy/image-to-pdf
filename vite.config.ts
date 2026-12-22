/// <reference types="vitest/config" />
import { defineConfig, type Plugin, type ResolvedConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { searchHead, sitemapXml } from './tools/search';

const root = import.meta.dirname;
const brand = JSON.parse(readFileSync(join(root, 'brand.json'), 'utf8')) as Record<string, string>;
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };
const docsNav = JSON.parse(readFileSync(join(root, 'docs/nav.json'), 'utf8')) as { file: string; title: string }[];

/** Values that %KEY% placeholders in every HTML page are replaced with. */
const placeholders: Record<string, string> = {
  APP_NAME: brand.name,
  APP_TAGLINE: brand.tagline,
  APP_DESCRIPTION: brand.description,
  SEARCH_TITLE: brand.searchTitle,
  SEARCH_DESCRIPTION: brand.searchDescription,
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

/** Files made for search engines and link previews. The app never needs them, so they stay out of the offline cache. */
const ONLINE_ONLY = ['sitemap.xml', 'social-card.png'];

/** Canonical links, share previews and structured data in every page, plus sitemap.xml. */
function searchPages(): Plugin {
  return {
    name: 'search-pages',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html, ctx) => html.replace('</head>', () => `${searchHead(html, ctx.path, brand, pkg.version)}\n</head>`),
    },
    generateBundle() {
      const pages = ['index.html', 'ar/index.html', ...docsNav.map(({ file }) => `docs/${file}`)];
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(pages, brand.siteUrl) });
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
          .filter((f) => !f.endsWith('.map') && !ONLINE_ONLY.includes(f))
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


/**
 * "Portable" build: the whole app in one HTML file that opens by double-click (file://).
 * Browsers refuse to load module scripts from file://, so the script and styles are put
 * inline, and the CSP allows exactly those blocks by their SHA-256 hashes (no 'unsafe-inline').
 */
function portableSingleFile(): Plugin {
  const sha = (text: string) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
  return {
    name: 'portable-single-file',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      // Run after Vite has filled in its own placeholders in the code.
      order: 'post',
      handler(_options, bundle) {
      const html = bundle['index.html'];
      if (!html || html.type !== 'asset') return;
      let page = String(html.source);
      const scripts: string[] = [];
      const styles: string[] = [];
      for (const [name, chunk] of Object.entries(bundle)) {
        if (chunk.type === 'chunk' && chunk.isEntry) {
          scripts.push(chunk.code.replace(/<\/script/gi, '<\\/script'));
          delete bundle[name];
        } else if (chunk.type === 'asset' && name.endsWith('.css')) {
          styles.push(String(chunk.source));
          delete bundle[name];
        }
      }
      const boot = readFileSync(join(root, 'public/boot.js'), 'utf8');
      const icon = `data:image/svg+xml;base64,${readFileSync(join(root, 'public/icons/icon.svg')).toString('base64')}`;
      const css = styles.join('\n');
      const js = scripts.join('\n');
      const csp = [
        "default-src 'none'",
        `script-src ${sha(boot)} ${sha(js)}`,
        `style-src ${sha(css)}`,
        "img-src blob: data:",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
      ].join('; ');
      page = page
        .replace(/<meta http-equiv="Content-Security-Policy" content="[^"]*">/, () => `<meta http-equiv="Content-Security-Policy" content="${csp}">`)
        .replace(/\s*<link rel="manifest"[^>]*>/, '')
        .replace(/\s*<link rel="(icon|apple-touch-icon)"[^>]*>/g, '')
        .replace(/\s*<link rel="stylesheet"[^>]*>/g, '')
        .replace(/\s*<script type="module"[^>]*><\/script>/g, '')
        .replace(/<script src="\.\/boot\.js"><\/script>/, () => `<link rel="icon" href="${icon}" type="image/svg+xml">\n  <script>${boot}</script>\n  <style>${css}</style>`)
        .replace(/(["'])\.\/icons\/icon\.svg\1/g, () => `"${icon}"`)
        // The guide is not in the file: link to the published copy.
        .replace(/href="\.\/docs\//g, () => `href="${brand.siteUrl}docs/`)
        .replace(/href="\.\/ar\/"/g, () => `href="${brand.siteUrl}ar/"`)
        .replace('</body>', () => `<script type="module">${js}</script>\n</body>`);
      html.source = page;
      for (const name of Object.keys(bundle)) if (name !== 'index.html') delete bundle[name];
      },
    },
  };
}

const docsInputs = Object.fromEntries(docsNav.map(({ file }) => [`docs/${file}`, resolve(root, 'docs', file)]));

export default defineConfig(({ mode }) => mode === 'portable' ? portableConfig() : {
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_NAME__: JSON.stringify(brand.name),
    __REPO_URL__: JSON.stringify(brand.repo),
    __PORTABLE__: 'false',
  },
  plugins: [brandPages(), searchPages(), offlineApp()],
  build: {
    target: 'es2022',
    sourcemap: false,
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: { main: resolve(root, 'index.html'), 'ar/index.html': resolve(root, 'ar/index.html'), ...docsInputs },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts', 'tools/**/*.test.ts'],
  },
});

function portableConfig() {
  return {
    base: './',
    publicDir: false as const,
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __APP_NAME__: JSON.stringify(brand.name),
      __REPO_URL__: JSON.stringify(brand.repo),
      __PORTABLE__: 'true',
    },
    plugins: [brandPages(), portableSingleFile()],
    build: {
      target: 'es2022',
      outDir: 'dist-portable',
      emptyOutDir: true,
      sourcemap: false,
      modulePreload: { polyfill: false },
      assetsInlineLimit: Number.MAX_SAFE_INTEGER,
      cssCodeSplit: false,
      rollupOptions: {
        input: resolve(root, 'index.html'),
        output: { inlineDynamicImports: true },
      },
    },
  };
}
