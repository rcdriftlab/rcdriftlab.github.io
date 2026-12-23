// The open beta is closed (docs/ops/beta-lock.md). This takes the old beta's offline worker off devices that still have it. It answers nothing itself.
// Only the beta's own saved pages go: the live game next door shares the other caches.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (/^rcdl-beta-/.test(k)) await caches.delete(k);
  if (await caches.has('rcdl-page')) { const P = await caches.open('rcdl-page'); for (const r of await P.keys()) if (new URL(r.url).pathname.startsWith('/beta/')) await P.delete(r); }
  await self.registration.unregister();
})()));
