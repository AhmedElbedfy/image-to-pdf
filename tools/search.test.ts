import { describe, expect, it } from 'vitest';
import { pageUrl, searchHead, sitemapXml } from './search';

const brand = {
  name: 'App', tagline: 'Tag', searchDescription: 'Does </script> things', author: 'A', authorUrl: 'https://a.test',
  repo: 'https://r.test', siteUrl: 'https://x.test/app/', googleSiteVerification: '', bingSiteVerification: '',
};
const page = '<title>T &amp; U</title><meta name="description" content="D">';

describe('search tags', () => {
  it('uses folder addresses for index pages', () => {
    expect(pageUrl('/index.html', brand.siteUrl)).toBe('https://x.test/app/');
    expect(pageUrl('/docs/index.html', brand.siteUrl)).toBe('https://x.test/app/docs/');
    expect(pageUrl('docs/faq.html', brand.siteUrl)).toBe('https://x.test/app/docs/faq.html');
  });
  it('links the app and Arabic pages to each other, and only those', () => {
    for (const p of ['/index.html', '/ar/index.html']) expect(searchHead(page, p, brand, '1.0.0').match(/hreflang=/g)).toHaveLength(3);
    expect(searchHead(page, '/docs/faq.html', brand, '1.0.0')).not.toContain('hreflang');
  });
  it('writes valid structured data that cannot close its own tag', () => {
    const head = searchHead(page, '/index.html', brand, '1.2.3');
    const json = head.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1];
    expect(JSON.parse(json)).toMatchObject({ softwareVersion: '1.2.3', description: 'Does </script> things' });
  });
  it('adds ownership codes only when set', () => {
    expect(searchHead(page, '/index.html', brand, '1')).not.toContain('verification');
    expect(searchHead(page, '/index.html', { ...brand, googleSiteVerification: 'a"b' }, '1')).toContain('content="a&quot;b"');
  });
  it('fails on a page without a title or description', () => {
    expect(() => searchHead('<title>T</title>', '/x.html', brand, '1')).toThrow('/x.html');
  });
  it('lists every page in the sitemap', () => {
    expect(sitemapXml(['index.html', 'ar/index.html'], brand.siteUrl).match(/<loc>/g)).toHaveLength(2);
  });
});
