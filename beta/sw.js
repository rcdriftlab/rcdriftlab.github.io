// RC Drift Lab service worker: installs as an app, plays offline (solo), and keeps downloads small.
// Dec 22 2026 (small updates): what each kind of file does. The rule everywhere: a file is only kept if it is proven to be what its name says.
//   page            network first, always, so updates (and rollbacks) land on the next load. The offline copy is replaced only once every code file
//                   of the new page is on the device, so offline never gets a new page with old or missing code.
//   code/NAME-<sha256>.js   the game code, cut up by tools/release/split.js. Name = content: kept until no saved page uses it. A changed file is rebuilt
//                   from the copy we have + a small patch, sha256-checked; anything off = the whole file is downloaded.
//   bodies, props   ?h=<sha1> in the address = content. Kept across releases, checked before saving.
//   textures        kept across releases, re-checked once per release by ETag (a 304 costs ~0.2 KB); the re-check needs no browser cache.
//   other models, music   kept, ETag re-checked every time they are asked for. Offline = the saved copy.
//   engine (CDN)    version is in the address, kept across releases.
// Live ('/') and beta ('/beta/', its own copy of this file) are two workers; they share the content-named caches and never delete each other's.
// If this file ever misbehaves: rollback.sh puts the old sw.js back, browsers re-check sw.js on every page load, and it cleans these caches up.
const CACHE = 'rcdl-beta-v429';   // deploy.sh stamps the release here
const VER = CACHE.replace(/^rcdl-(beta-)?/, ''), BETA = /^rcdl-beta-/.test(CACHE);
const PAGE = 'rcdl-page', CODE = 'rcdl-code', ACACHE = 'rcdl-assets', TCACHE = 'rcdl-tex', FCACHE = 'rcdl-files', LCACHE = 'rcdl-libs';
const KEEP = [CACHE, PAGE, CODE, ACACHE, TCACHE, FCACHE, LCACHE];
const ROOT = new URL(BETA ? '../' : './', self.location).href, HOME = new URL('./', self.location).href;
const LIBS = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.gstatic\.com)\//, CSS = /^https:\/\/fonts\.googleapis\.com\//;
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
const isHtml = res => /text\/html/.test(res.headers.get('content-type') || '');   // a missing file on our host answers with the game page + 200
const put = (name, key, res) => caches.open(name).then(c => c.put(key, res)).catch(() => { });   // storage full = just not kept

// ---- the page and its code ----
let NAV = null;   // what the newest page said about itself: { v, p: { file: [old hashes with a patch] } }
const pageInfo = html => { const m = /window\.__CD=(\{.*?\});window\.__cf=/.exec(html); try { return m ? JSON.parse(m[1]) : null; } catch (e) { return null; } };
const codeList = html => [...new Set((html.match(/src="code\/[A-Z0-9_]+-[0-9a-f]{12}\.js"/g) || []).map(s => s.slice(10, -1)))];
function patch(a, p) { let s = '', at = 0; for (let i = 0; i + 2 < p.length; i += 3) { s += p[i]; at += p[i].length + p[i + 1]; s += a.substr(at, p[i + 2]); at += p[i + 2]; } return s + p[p.length - 1]; }   // same code as split.js
const codeOk = async (file, buf) => hex(await crypto.subtle.digest('SHA-256', buf)).slice(0, 12) === file.slice(-15, -3);
const codeRes = buf => new Response(buf, { headers: { 'content-type': 'application/javascript; charset=utf-8', 'x-content-type-options': 'nosniff' } });
const flying = {};
// -> { ok: saved and proven, buf / res: what to hand over when it couldn't be saved }
const code = (file, info) => flying[file] || (flying[file] = getCode(file, info).finally(() => { delete flying[file]; }));
async function getCode(file, info) {
  const url = ROOT + 'code/' + file, c = await caches.open(CODE); if (await c.match(url)) return { ok: true };
  const keep = async buf => { try { await c.put(url, codeRes(buf.slice(0))); return { ok: true, buf }; } catch (e) { return { ok: false, buf }; } };
  for (const old of (info && info.p && info.p[file]) || []) try {
    const have = await c.match(ROOT + 'code/' + file.slice(0, -15) + old + '.js'); if (!have) continue;
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 10000), r = await fetch(ROOT + 'code/d/' + file.slice(0, -3) + '~' + old + '.json', { signal: ac.signal });
    const p = r.ok && !isHtml(r) ? await r.json() : null; clearTimeout(t); if (!p) break;
    const buf = new TextEncoder().encode(patch(await have.text(), p)).buffer; if (await codeOk(file, buf)) return keep(buf); break; } catch (e) { break; }
  let last = null;
  for (const mode of ['force-cache', 'reload']) { const r = await fetch(url, { cache: mode }); if (!r.ok || isHtml(r)) continue; const buf = await r.arrayBuffer(); if (await codeOk(file, buf)) return keep(buf); last = buf; }
  if (last) return { ok: false, buf: last };   // a network that rewrites scripts on the way: play it like the old one-piece page did, never save it
  throw new Error('no ' + file);
}
async function savePage(key, res, html) {   // the offline copy: only once all its code is here
  const info = pageInfo(html), L = codeList(html); if (L.length) { const got = await Promise.all(L.map(f => code(f, info).catch(() => ({})))); if (!got.every(g => g.ok)) return; }
  const P = await caches.open(PAGE); await P.put(key, new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
  if (!L.length) return;   // rolled back to a one-piece release (v422 or older): keep the code, the next update needs it
  const used = new Set(); for (const k of await P.keys()) for (const f of codeList(await (await P.match(k)).text())) used.add(ROOT + 'code/' + f);
  const C = await caches.open(CODE); for (const k of await C.keys()) if (!used.has(k.url)) await C.delete(k);
}
async function navigate(r, key) {
  let res; try { res = await fetch(r, { cache: 'no-store' }); } catch (e) { const P = await caches.open(PAGE), h = await P.match(key) || await P.match(HOME) || await caches.match(HOME); if (h) return { res: h }; throw e; }
  if (!res.ok || res.redirected || res.type === 'opaqueredirect') return { res };
  const txt = res.clone().text(); NAV = txt.then(pageInfo, () => null); return { res, after: txt.then(h => savePage(key, res, h)).catch(() => { }) };
}

// ---- everything else ----
const keepHashed = async (url, res) => {   // bodies / props with ?h=: sha1 of the file (of the unpacked file for .binz), first 10
  const h = url.searchParams.get('h'); let b = await res.clone().arrayBuffer();
  if (/\.binz$/.test(url.pathname)) { const u = new Uint8Array(b, 0, 2); if (u[0] === 0x1f && u[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
  if (hex(await crypto.subtle.digest('SHA-1', b)).slice(0, 10) !== h) return;
  const c = await caches.open(ACACHE), base = url.origin + url.pathname.replace(/z$/, '');
  for (const p of [base, base + 'z']) await c.delete(p, { ignoreSearch: true });   // older copies of the same file, and the plain twin
  await c.put(url.href, res);
};
async function hashed(u, r) { const hit = await (await caches.open(ACACHE)).match(r.url); if (hit) return { res: hit }; const res = await fetch(r); if (!res.ok) return { res }; if (isHtml(res)) return { res: gone() }; return { res, after: keepHashed(u, res.clone()).catch(() => { }) }; }
const gone = () => new Response('', { status: 404 });
async function vendorJs(r) { const c = await caches.open(LCACHE), hit = await c.match(r.url); if (hit) return { res: hit }; const res = await fetch(r); return { res, after: res.ok && !isHtml(res) && /javascript/.test(res.headers.get('content-type') || '') ? c.put(r.url, res.clone()).catch(() => { }) : null }; }
async function recheck(name, key, ver) {   // ver: trust a copy already checked during this release. Without it: ask every time
  const c = await caches.open(name), hit = await c.match(key); if (hit && ver && hit.headers.get('x-rcdl-v') === ver) return { res: hit };
  const et = hit && hit.headers.get('etag'); let res;
  try { res = await fetch(key, et ? { cache: 'no-store', headers: { 'If-None-Match': et } } : { cache: 'no-cache' }); } catch (e) { return { res: hit || Response.error() }; }
  const same = res.status === 304 && hit; if (!same) { if (res.status !== 200) return { res: hit && res.status !== 404 ? hit : res }; if (isHtml(res)) return { res: gone() }; }
  if (same && !ver) return { res: hit };
  const src = same ? hit.clone() : res.clone(), out = same ? hit : res;
  return { res: out, after: src.blob().then(b => { const h = new Headers(src.headers); h.set('x-rcdl-v', ver || ''); return c.put(key, new Response(b, { status: 200, headers: h })); }).catch(() => { }) };
}
async function netFirst(r, key) { try { const res = await fetch(r, { cache: 'no-cache' }); return { res, after: res.status === 200 ? put(CACHE, key, res.clone()) : null }; } catch (e) { return { res: await caches.match(key) || Response.error() }; } }
async function lib(r) { const hit = await caches.match(r.url); if (hit) return { res: hit }; let res; try { res = await fetch(r.url, { mode: 'cors', credentials: 'omit' }); } catch (e) { res = await fetch(r); }
  return { res, after: res.ok || res.type === 'opaque' ? put(CSS.test(r.url) ? CACHE : LCACHE, r.url, res.clone()) : null }; }

function route(r, u) {   // -> promise of { res, after } or null = leave it to the browser
  if (u.origin !== self.location.origin) return LIBS.test(r.url) || CSS.test(r.url) ? lib(r) : null;   // Supabase, Venmo etc: never touched
  if (/version\.json$|\/sw\.js$/.test(u.pathname)) return null;                                          // the update check always goes to the network
  let m; if ((m = /\/code\/([A-Z0-9_]+-[0-9a-f]{12}\.js)$/.exec(u.pathname))) { if (u.search) return null;   // ?r= = the page asking again, straight from the network
    return Promise.resolve(NAV).then(info => code(m[1], info)).then(async g => ({ res: g.ok && await (await caches.open(CODE)).match(ROOT + 'code/' + m[1]) || codeRes(g.buf) })); }
  if (/\/(props|bodies)\/.+\.(binz?|glb)$/.test(u.pathname) && /^\?h=[0-9a-f]+$/.test(u.search)) return hashed(u, r);
  if (/\/vendor\/[^/]+@[\d.]+\/.+\.js$/.test(u.pathname)) return vendorJs(r);   // 3D engine + Supabase library hosted with the game (vendor/<name>@<version>/): version in the path = never changes. Cache first, kept across releases
  if (r.headers.get('range')) return null;
  const key = u.origin + u.pathname;
  if (/\/tex\/[^/]+\.(jpg|webp|png)$/.test(u.pathname)) return Promise.resolve(NAV).then(i => recheck(TCACHE, key, (i && i.v) || VER));
  if (r.mode === 'navigate' || /\/(index\.html)?$/.test(u.pathname)) return navigate(r, key.replace(/index\.html$/, ''));
  if (/\/(tex|props|bodies|music)\//.test(u.pathname) && !u.search) return recheck(FCACHE, key, null);
  return netFirst(r, key);
}
self.addEventListener('fetch', e => { if (BOOT) e.waitUntil(BOOT);   // keeps this worker awake until the offline copy is made
  const r = e.request; if (r.method !== 'GET' || (r.cache === 'only-if-cached' && r.mode !== 'same-origin')) return;
  let p; try { p = route(r, new URL(r.url)); } catch (x) { return; } if (!p) return;
  e.respondWith(p.then(o => o.res, () => fetch(r)));   // anything unexpected in here = behave as if this worker wasn't there
  e.waitUntil(p.then(o => o.after, () => { })); });

// The offline copy of the page is made in the background, NOT waited for: until this worker is in charge it can't keep the cars, props and textures of a
// player's very first visit, and waiting for all the code first meant it missed most of them (no signal right after a first visit = stuck on LOADING).
let BOOT = null;
self.addEventListener('install', e => { self.skipWaiting(); BOOT = (async () => {
  const c = await caches.open(CACHE); await Promise.all(['manifest.webmanifest', 'icon-192.png'].map(f => c.add(ROOT + f).catch(() => { })));
  const P = await caches.open(PAGE), old = await P.match(HOME), was = old && pageInfo(await old.text()); if (was && was.v === VER) return;   // already saved by the page load that brought us here
  const res = await fetch(HOME, { cache: 'no-store' }); if (res.ok) await savePage(HOME, res, await res.text());   // the code files come out of the browser cache: the page just loaded them
})().catch(() => { }).finally(() => { BOOT = null; }); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^rcdl-/.test(k) && !KEEP.includes(k) && /^rcdl-beta-/.test(k) === BETA).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// ---- heads-up messages (Dec 22 2026, src/callback.js + supabase/functions/callback). Only players who said yes ever get one. Nothing here touches the caches above.
self.addEventListener('message', e => { if (e.data && e.data.cb === 'ping' && e.ports[0]) e.ports[0].postMessage({ cb: 1 }); });   // the game asks first, so an older copy of this worker is never signed up
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch (x) { }
  e.waitUntil(self.registration.showNotification(String(d.t || 'RC Drift Lab').slice(0, 120), { body: String(d.b || '').slice(0, 400), icon: 'icon-192.png', tag: 'rcdl-' + (d.k || 'x'), data: { u: d.u, off: d.off }, actions: [{ action: 'open', title: 'Open' }, { action: 'off', title: 'Stop these' }] })); });
self.addEventListener('notificationclick', e => { const d = e.notification.data || {}; e.notification.close();
  if (e.action === 'off') { e.waitUntil(/^https:\/\/[a-z0-9]+\.supabase\.co\/functions\/v1\/callback\?off=[0-9a-f]{48}$/.test(d.off || '') ? fetch(d.off, { method: 'POST' }).then(r => { if (!r.ok) throw 0; return self.registration.showNotification('Done. No more messages.', { body: 'Turn them back on any time in your profile.', icon: 'icon-192.png', tag: 'rcdl-off' }); }).catch(() => self.registration.showNotification('That didn’t go through', { body: 'Open the game: People › Profile › Heads up.', icon: 'icon-192.png', tag: 'rcdl-off' })) : Promise.resolve()); return; }
  let q = ''; try { q = new URL(d.u).search; } catch (x) { } const to = self.registration.scope + q;   // always our own address, whatever the message says
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs.find(x => x.url.startsWith(self.registration.scope) && !/partner\.html/.test(x.url)); if (c) { c.postMessage({ cb: 'open', u: to }); return c.focus(); } return self.clients.openWindow(to); })); });
