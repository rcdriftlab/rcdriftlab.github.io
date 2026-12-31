// Opens a locked page with the key from its link, keeps it on the device, and checks for a newer copy each time it opens.
// Only ever touches its own folder and its own cache names (N...). Never the rest of the site.
const HOME = new URL('./', self.location).href, N = 'pg-' + new URL(HOME).pathname.replace(/\W/g, '') + '-', META = N + 'meta';
const TYPES = {html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', png: 'image/png', woff2: 'font/woff2'};
const get = async k => { const r = await (await caches.open(META)).match(HOME + '~' + k); return r ? r.text() : null; }, set = async (k, v) => (await caches.open(META)).put(HOME + '~' + k, new Response(v));
const unb = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
let busy = null;
async function newest() { const r = await fetch(HOME + 'v.txt', {cache: 'no-store'}), v = (await r.text()).trim(); if (!r.ok || !/^[0-9a-f]{16}$/.test(v)) throw Error('net'); return v; }
async function bring(key, say) { // download, unlock, store. A file that doesn't unlock with this key is never stored
  const v = await newest(); if (await get('cur') === v || await get('next') === v) return v;
  const r = await fetch(HOME + v + '.bin', {cache: 'no-store'}); if (!r.ok) throw Error('net');
  const total = +r.headers.get('content-length') || 0, parts = []; let n = 0; const rd = r.body.getReader(); for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); n += value.length; if (total) say?.(Math.min(1, n / total)); }
  const b = new Uint8Array(await new Blob(parts).arrayBuffer()); let z;
  try { z = await crypto.subtle.decrypt({name: 'AES-GCM', iv: b.subarray(0, 12)}, await crypto.subtle.importKey('raw', unb(key), 'AES-GCM', false, ['decrypt']), b.subarray(12)); } catch { throw Error('key'); }
  const a = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), L = new DataView(a.buffer).getUint32(0), dir = JSON.parse(new TextDecoder().decode(a.subarray(4, 4 + L))); let at = 4 + L;
  await caches.delete(N + v); const c = await caches.open(N + v);
  for (const [f, len] of dir) { await c.put(HOME + (f === 'index.html' ? '' : f), new Response(a.slice(at, at + len), {headers: {'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream'}})); at += len; }
  await set('key', key); await set('next', v); return v;
}
const once = (key, say) => busy || (busy = bring(key, say).finally(() => { busy = null; }));
async function swap() { // a newer copy takes over only when the page is opened, so one visit never mixes two versions
  const n = await get('next'), cur = await get('cur'); if (n && n !== cur && await caches.has(N + n)) { await set('cur', n); for (const k of await caches.keys()) if (k.startsWith(N) && k !== META && k !== N + n) await caches.delete(k); return n; }
  return cur && await caches.has(N + cur) ? cur : null;
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => { const p = e.ports[0], k = e.data && e.data.k; if (!p) return;
  e.waitUntil((async () => { try { const key = /^[\w-]{43}$/.test(k || '') ? k : await get('key'); if (!key) return p.postMessage({need: 1}); await once(key, f => p.postMessage({at: f})); p.postMessage({ok: 1}); } catch (x) { p.postMessage({bad: x.message === 'key' ? 'key' : 'net'}); } })()); });
self.addEventListener('fetch', e => { const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || !u.href.startsWith(HOME)) return;
  if (r.mode === 'navigate') { e.respondWith(swap().then(async v => (v && await (await caches.open(N + v)).match(HOME)) || fetch(r))); e.waitUntil((async () => { const key = await get('key'); if (key) await once(key).catch(() => {}); })()); return; }
  if (/\/(sw\.js|v\.txt|i\.png)$/.test(u.pathname)) return;
  e.respondWith((async () => { const v = await get('cur'), hit = v && await (await caches.open(N + v)).match(u.origin + u.pathname); return hit || fetch(r); })()); });
