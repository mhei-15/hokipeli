// Keeps the whole game on the phone, so it opens at once and without a connection. The files are the ones index.html names.
// The game always starts from the stored copy. The page then asks for a check: every file is fetched, and only when all of them
// have arrived and something differs are they stored, together, so old and new files never mix. The page is told and starts again.
'use strict';
const GAME = 'kaukalo-game', FONTS = 'kaukalo-fonts', HOME = new URL('./', self.location).href;

async function fetchAll() {
  const get = async u => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u + ' ' + r.status); return [u, r, await r.clone().text()]; };
  const page = await get(HOME), names = [...page[2].matchAll(/(?:src|href)="([^":#]+)"/g)].map(m => new URL(m[1], HOME).href);
  return [page, ...await Promise.all([...new Set(names)].map(get))];
}
async function store(files) {
  const c = await caches.open(GAME), now = new Set(files.map(f => f[0]));
  await Promise.all(files.map(([u, r]) => c.put(u, r)));
  for (const k of await c.keys()) if (!now.has(k.url)) await c.delete(k);
}
let busy = null;
async function check() {
  const files = await fetchAll(), c = await caches.open(GAME); let fresh = false;
  for (const [u, , text] of files) { const old = await c.match(u); if (!old || await old.text() !== text) { fresh = true; break; } }
  if (fresh) { await store(files); for (const w of await self.clients.matchAll()) w.postMessage('new'); }
}
async function keepFonts(urls) { const c = await caches.open(FONTS); for (const u of urls) if (isFont(u) && !await c.match(u)) { const r = await fetch(u); if (r.ok) await c.put(u, r); } }
const isFont = u => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u);

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(fetchAll().then(store)); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => {
  busy = busy || check().catch(() => { }).finally(() => { busy = null; });
  e.waitUntil(Promise.all([busy, keepFonts(e.data.fonts || []).catch(() => { })]));
});
self.addEventListener('fetch', e => {
  const q = e.request, u = q.url.split(/[?#]/)[0]; if (q.method !== 'GET') return;
  if (isFont(q.url)) e.respondWith(caches.open(FONTS).then(c => c.match(q.url)).then(r => r || fetch(q)));
  else if (u.startsWith(HOME)) e.respondWith(caches.open(GAME).then(c => c.match(q.mode === 'navigate' && /\/(index\.html)?$/.test(u) ? HOME : u)).then(r => r || fetch(q)));
});
