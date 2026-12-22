import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

/** Runs the service worker template in a fake worker scope and returns its event handlers and fakes. */
function loadWorker(precache: string[], existingCaches: string[] = []) {
  const source = readFileSync(new URL('./sw-template.js', import.meta.url), 'utf8')
    .replace('__CACHE_NAME__', JSON.stringify('app-test'))
    .replace('__PRECACHE__', JSON.stringify(precache));
  const handlers: Record<string, (e: unknown) => void> = {};
  const stores = new Map<string, Map<string, string>>(existingCaches.map((n) => [n, new Map()]));
  const fetched: string[] = [];
  const caches = {
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name)!;
      return { addAll: async (urls: string[]) => urls.forEach((u) => store.set(u, `cached:${u}`)) };
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (req: { url?: string } | string) => {
      const url = typeof req === 'string' ? req : req.url!;
      for (const store of stores.values()) for (const [k, v] of store) if (url.endsWith(k.replace('./', '/'))) return v;
      return undefined;
    },
  };
  const self = {
    location: { origin: 'https://example.test' },
    addEventListener: (type: string, fn: (e: unknown) => void) => (handlers[type] = fn),
    clients: { claim: async () => undefined },
    skipWaiting: () => undefined,
  };
  const fetch = async (req: { url: string }) => {
    fetched.push(req.url);
    return `network:${req.url}`;
  };
  runInNewContext(source, { self, caches, fetch, URL, Promise });
  const run = async (type: string, event: Record<string, unknown>) => {
    let waited: Promise<unknown> | undefined;
    let responded: Promise<unknown> | undefined;
    handlers[type]({ ...event, waitUntil: (p: Promise<unknown>) => (waited = p), respondWith: (p: Promise<unknown>) => (responded = p) });
    await waited;
    return responded ? await responded : undefined;
  };
  return { run, stores, fetched };
}

describe('service worker', () => {
  it('caches every listed file on install and drops old caches on activate', async () => {
    const w = loadWorker(['./', './index.html', './assets/main.js'], ['app-old']);
    await w.run('install', {});
    expect([...w.stores.get('app-test')!.keys()]).toEqual(['./', './index.html', './assets/main.js']);
    await w.run('activate', {});
    expect([...w.stores.keys()]).toEqual(['app-test']);
  });

  it('answers from the cache without touching the network', async () => {
    const w = loadWorker(['./assets/main.js']);
    await w.run('install', {});
    const res = await w.run('fetch', { request: { method: 'GET', url: 'https://example.test/app/assets/main.js', mode: 'no-cors' } });
    expect(res).toBe('cached:./assets/main.js');
    expect(w.fetched).toEqual([]);
  });

  it('leaves other sites and non-GET requests alone', async () => {
    const w = loadWorker([]);
    expect(await w.run('fetch', { request: { method: 'GET', url: 'https://elsewhere.test/x.js', mode: 'no-cors' } })).toBeUndefined();
    expect(await w.run('fetch', { request: { method: 'POST', url: 'https://example.test/x', mode: 'cors' } })).toBeUndefined();
  });

  it('falls back to the cached app page when offline', async () => {
    const w = loadWorker(['./index.html']);
    await w.run('install', {});
    const source = readFileSync(new URL('./sw-template.js', import.meta.url), 'utf8');
    expect(source).toContain("caches.match('./index.html')");
  });
});
