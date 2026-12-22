/**
 * Registers the offline service worker in production builds. Calls onUpdate when a new version
 * has been downloaded, so the page can offer a reload, and onReady the first time the app is cached.
 */
export function registerServiceWorker(onUpdate: (apply: () => void) => void, onReady: () => void): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', async () => {
    try {
      const firstInstall = !navigator.serviceWorker.controller;
      const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      const offer = (worker: ServiceWorker) =>
        onUpdate(() => {
          navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
          worker.postMessage('skip-waiting');
        });
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state !== 'installed') return;
          if (navigator.serviceWorker.controller) offer(worker);
          else if (firstInstall) onReady();
        });
      });
    } catch {
      /* Offline use is a bonus: the app still works online without it. */
    }
  });
}
