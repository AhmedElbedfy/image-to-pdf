// What search engines and link previews read: canonical links, Open Graph tags,
// language links, structured data and the sitemap. Used by vite.config.ts at build time.
type Brand = Record<string, string>;

const escapeAttr = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Public address of a page: "docs/index.html" is served as "docs/". */
export function pageUrl(path: string, siteUrl: string): string {
  return siteUrl + path.replace(/^\//, '').replace(/(^|\/)index\.html$/, '$1');
}

/** Tags for the end of <head>. Title and description come from the page itself, so they can't drift apart. */
export function searchHead(html: string, path: string, brand: Brand, version: string): string {
  // Both are taken from finished HTML, so they are already escaped.
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1];
  if (!title || !description) throw new Error(`${path}: needs a <title> and a meta description`);

  const url = pageUrl(path, brand.siteUrl);
  const home = brand.siteUrl;
  const arabic = `${home}ar/`;
  const card = `${home}social-card.png`;
  const tags = [
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${escapeAttr(brand.name)}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:locale" content="${url === arabic ? 'ar_AR' : 'en_US'}">`,
    `<meta property="og:image" content="${card}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${escapeAttr(`${brand.name}: ${brand.tagline}`)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ];
  if (url === home || url === arabic) {
    tags.push(
      `<link rel="alternate" hreflang="en" href="${home}">`,
      `<link rel="alternate" hreflang="ar" href="${arabic}">`,
      `<link rel="alternate" hreflang="x-default" href="${home}">`,
    );
  }
  if (url === home) {
    if (brand.googleSiteVerification) tags.push(`<meta name="google-site-verification" content="${escapeAttr(brand.googleSiteVerification)}">`);
    if (brand.bingSiteVerification) tags.push(`<meta name="msvalidate.01" content="${escapeAttr(brand.bingSiteVerification)}">`);
    const data = {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: brand.name,
      alternateName: 'صحيفة',
      url: home,
      description: brand.searchDescription,
      image: card,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript',
      softwareVersion: version,
      inLanguage: ['en', 'ar'],
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      license: 'https://www.gnu.org/licenses/gpl-3.0.html',
      author: { '@type': 'Person', name: brand.author, url: brand.authorUrl },
      sameAs: [brand.repo],
    };
    // A data block: browsers never run it, so the CSP doesn't apply. "<" is escaped so it can't close the tag.
    tags.push(`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`);
  }
  return tags.map((t) => `  ${t}`).join('\n');
}

export function sitemapXml(pages: string[], siteUrl: string): string {
  const urls = pages.map((p) => `  <url><loc>${escapeAttr(pageUrl(p, siteUrl))}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
