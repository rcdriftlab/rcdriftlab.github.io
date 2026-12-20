// RC Drift Lab service worker: lets Android/desktop install it as an app and keeps it playable offline (solo).
// Page itself: network first, so updates always land. Car bodies, textures and the 3D engine: cached for speed.
// Dec 2 (Shaun: "full download"): the page downloads every car / prop / texture in the background once (main.js offlineGet),
// this worker keeps them. Versions never mix:
//   bodies + props: the URL carries a content fingerprint (?h=), so a changed file is a new URL (older copies of that file are dropped)
//   textures: kept across releases in TCACHE, stamped with the release that fetched them. Same release = straight from the cache.
//             New release = asked from the network first (a cheap 304 when unchanged), the cached copy only if offline.
//   page: network first, per path (live / and /beta/ each keep their own offline copy)
const CACHE = 'rcdl-v415';
const VER = CACHE.slice(5);
const CDN = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com)\//;
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'manifest.webmanifest', 'icon-192.png']).catch(() => {}))); });
const ACACHE = 'rcdl-assets';   // v212: car bodies + props, kept across updates (their URLs carry a content fingerprint ?h=, so a changed file is a new URL)
const TCACHE = 'rcdl-tex';      // Dec 2: textures, kept across updates, re-checked once per release
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== ACACHE && k !== TCACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const stamp = res => res.blob().then(b => { const h = new Headers(res.headers); h.set('x-rcdl-v', VER); return new Response(b, { status: res.status, statusText: res.statusText, headers: h }); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), same = u.origin === self.location.origin;
  if (!same && !CDN.test(r.url)) return;                       // Supabase, Venmo etc: never touched
  if (same && /version\.json$/.test(u.pathname)) return;        // update check always goes to the network
  if (same && /\/(props|bodies)\/[^/]+\.binz?$/.test(u.pathname) && /^\?h=[0-9a-f]+$/.test(u.search)) {   // fast-load lane: + .binz (the gzipped copies the game asks for now)
    e.respondWith(caches.open(ACACHE).then(c => c.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok) { const cp = res.clone();
      c.keys().then(ks => ks.forEach(k => { const ku = new URL(k.url); if (ku.pathname.replace(/z$/, '') === u.pathname.replace(/z$/, '') && (ku.search !== u.search || ku.pathname !== u.pathname)) c.delete(k); })).then(() => c.put(r, cp)); } return res; }))));   // older copies of the same file are dropped (fast-load: and the plain .bin once its .binz is in, so phones don't keep both)
    return;
  }
  if (same && /\/tex\/[^/]+\.(jpg|webp|png)$/.test(u.pathname)) {
    const key = u.origin + u.pathname;
    e.respondWith(caches.open(TCACHE).then(c => c.match(key).then(hit => {
      if (hit && hit.headers.get('x-rcdl-v') === VER) return hit;
      return fetch(key, { cache: 'no-cache' }).then(res => { if (!res.ok) return hit || res; return stamp(res).then(s => { c.put(key, s.clone()); return s; }); }, () => hit || Response.error());
    })));
    return;
  }
  if (r.mode === 'navigate' || (same && /\/(index\.html)?$/.test(u.pathname))) {
    const key = u.origin + u.pathname.replace(/index\.html$/, '');
    e.respondWith(fetch(r, { cache: 'no-store' }).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(key, cp)); } return res; }).catch(() => caches.match(key).then(h => h || caches.match('./'))));
    return;
  }
  // Dec 16 (Shaun's beta stuck on "Couldn't download the cars" until he cleared history): this used to be cache-FIRST for every other file
  // under a cache name that never changed (rcdl-v274), so an old copy of a file whose name doesn't change (props/<dir>/*.glb, json, beta files)
  // could be served forever. Now: the CDN's version-pinned engine files stay cache-first (their URL never changes content); our own files go to
  // the network first and use the cached copy only when offline.
  if (!same) { e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; }))); return; }
  e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; }, () => caches.match(r).then(h => h || Response.error())));
});
