// Logos of one's own: pictures the person has loaded, one for each club. The game brings none along. Here is everything but their page (logos-ui.js): which file is whose, taking a plain
// ground away, keeping them, and handing them to whoever draws a club. They are kept in a database of their own (IndexedDB), so they take no room from the season, the career and the notes, which share
// the one place of localStorage. The crests of the game's own (crests.js) come from here too, once there is a logo. They are looked up by club where they are drawn, and never put into a match, a save, a note or anything that is sent: nobody but this phone knows of them.
// The names and the cutting run in Node (test/logos.js)
(function (root) {
'use strict';
const C = root.HockeyClimb, X = root.HockeyCrests;
// every club that can have one, by its three letters: the 17 of the Liiga, and the 32 of the NHL, who come up in the career
const CLUBS = [...root.HockeyLeague.CLUBS.map(c => ({ k: c.short, name: c.name, kit: c.kit, nhl: false })), ...C.POOL[2].map(([name, k, kit]) => ({ k, name, kit, nhl: true })).sort((a, b) => a.name < b.name ? -1 : 1)];

// ---------- whose is it, by the name of the file ----------
const fold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), glue = s => fold(s).replace(/[^a-z0-9]/g, '');
// sure: what counts anywhere in a word. word: only as a word by itself, as it is inside others too. maybe: only if nothing else in the name fits
const KNOWN = { IFK: { word: ['hifk'], sure: ['helsinginifk'] }, KES: { word: ['espoo'] /* so that Espoo Blues, a club that is no more, is no sure thing for St. Louis */ }, SPO: { word: ['sport'], sure: ['vaasansport'] } }, CITY = { 'Maple Leafs': 1, 'Blue Jackets': 1, 'Golden Knights': 1, 'Red Wings': 1 };
const RULES = CLUBS.map(c => {
  const code = glue(c.k), own = KNOWN[c.k] || {}; if (!c.nhl) { const n = glue(c.name), long = n.length > 4 && n !== 'sport'; return { k: c.k, sure: [...long ? [n] : [], ...own.sure || []], word: [...long ? [] : [n], ...own.word || []], maybe: [code, ...own.maybe || []] }; }
  const w = c.name.split(' '), two = w.slice(-2).join(' ') in CITY, nick = glue(w.slice(two ? -2 : -1).join('')), city = glue(w.slice(0, two ? -2 : -1).join('')); return { k: c.k, sure: [glue(c.name)], word: [nick], maybe: city === 'newyork' ? [code] : [code, city] };
});
const PICTURE = /\.(svg|png|jpe?g|webp|gif|avif|bmp|heic|heif)$/i, isPicture = f => !/^\./.test(f.name) /* what a Mac leaves behind */ && (PICTURE.test(f.name) || !/\.[a-z0-9]{1,5}$/i.test(f.name) && /^image\//.test(f.type || '')) ;
// the words of a name: 'KalPa logo 2026.png' is kalpa. Years, numbers and the word logo say nothing
function words(name) { let s = String(name); try { s = decodeURIComponent(s); } catch (e) { } return fold(s.replace(/\.[a-z0-9]{1,5}$/i, '')).split(/[^a-z]+/).map(w => w.replace(/^logo(?=.)/, '').replace(/(.)logo[ts]?$/, '$1')).filter(w => w && !/^logo(t|s)?$/.test(w)); }
function hits(W) {
  const runs = new Set(W); for (let i = 0; i < W.length; i++) for (let j = i + 1, s = W[i]; j < Math.min(W.length, i + 5); j++) runs.add(s += W[j]); // 'kiekko espoo' is one name
  const a = RULES.filter(r => r.word.some(n => runs.has(n)) || r.sure.some(n => runs.has(n) || W.some(w => w.includes(n)))); return (a.length ? a : RULES.filter(r => r.maybe.some(n => runs.has(n)))).map(r => r.k);
}
// a file: { name, type, size }. The clubs it may belong to, by its name
const whose = f => hits(words(f.name));
// All files that were picked: { of: Map of club to its files, the best first, side: those that fit two clubs and then those that fit none, pictures: how many there were }. Better is the one with the least else in its name, then the finer kind, then the larger
function sort(files) {
  const all = [...files].filter(isPicture), of = new Map(), side = [], kind = f => /\.svg$/i.test(f.name) ? 2 : /\.(jpe?g|heic|heif|bmp|gif)$/i.test(f.name) ? 0 : 1, more = f => words(f.name).join('').length;
  const none = []; for (const f of all) { const h = whose(f); if (h.length !== 1) (h.length ? side : none).push(f); else if (of.has(h[0])) of.get(h[0]).push(f); else of.set(h[0], [f]); } for (const L of of.values()) L.sort((a, b) => more(a) - more(b) || kind(b) - kind(a) || (b.size || 0) - (a.size || 0));
  return { of, side: [...side, ...none], none: none.length, pictures: all.length };
}

// ---------- a plain ground ----------
// d: the pixels of a picture, four bytes each. A ground of one colour round the logo is made see-through in place, white mostly, and true is returned. What is of that colour inside of the logo stays: only what can be
// reached from the edge goes, and through a gap of a few pixels nobody gets in. false: there is no such ground, or nothing would be left, and d is as it was
const NEAR = 32; // how far a colour may be from that of the ground: a JPEG is never quite even
function cut(d, w, h) {
  const n = w * h, rim = []; for (let x = 0; x < w; x++) rim.push(x, (h - 1) * w + x); for (let y = 1; y < h - 1; y++) rim.push(y * w, y * w + w - 1);
  if (w < 8 || h < 8 || rim.filter(i => d[i * 4 + 3] < 128).length > rim.length * 0.04) return false; // it has none already
  // which colour it is: that of the corners, as a logo may fill most of the edge: white in two of them, or any in three. Else what most of the edge has
  const px = i => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2], d[i * 4 + 3]], S = [w + 1, 2 * w - 2, (h - 2) * w + 1, (h - 1) * w - 2].map(px).filter(c => c[3] > 127), like4 = c => S.filter(q => Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) <= NEAR).length, white = c => Math.min(c[0], c[1], c[2]) > 235, mid = k => rim.map(i => d[i * 4 + k]).sort((a, b) => a - b)[rim.length >> 1];
  const corner = S.find(c => white(c) && like4(c) > 1) || S.find(c => like4(c) > 2), G = corner || [mid(0), mid(1), mid(2)], far = i => Math.hypot(d[i * 4] - G[0], d[i * 4 + 1] - G[1], d[i * 4 + 2] - G[2]);
  const like = new Uint8Array(n); for (let i = 0; i < n; i++) like[i] = d[i * 4 + 3] > 127 && far(i) <= NEAR ? 1 : 0; if (!corner && rim.filter(i => like[i]).length < rim.length * 0.6) return false;
  // spread(A, r, v): a pixel is v where any within r pixels, across and down, is v
  const r = Math.max(1, Math.round(Math.max(w, h) / 320)), spread = (A, r, v) => { const line = (A, len, many, step, next) => { const B = new Uint8Array(n).fill(1 - v); for (let j = 0; j < many; j++) { let last = -1e9; for (let i = 0; i < len; i++) { const q = j * next + i * step; if (A[q] === v) last = i; if (i - last <= r) B[q] = v; } last = 1e9; for (let i = len - 1; i >= 0; i--) { const q = j * next + i * step; if (A[q] === v) last = i; if (last - i <= r) B[q] = v; } } return B; }; return line(line(A, w, h, 1, w), h, w, w, 1); };
  const open = spread(like, r, 0), out = new Uint8Array(n), Q = rim.filter(i => open[i]); for (const i of Q) out[i] = 1;
  while (Q.length) { const i = Q.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && open[j] && !out[j]) { out[j] = 1; Q.push(j); } }
  const wide = spread(out, r, 1); let gone = 0; for (let i = 0; i < n; i++) if (out[i] = wide[i] && like[i] ? 1 : 0) gone++; if (gone < n * 0.01 || n - gone < Math.max(30, n * 0.0005)) return false; // small letters on a large sheet are a logo too
  // where logo and ground run into each other the ground is taken out of the colour as well, or a pale line would stay
  const soft = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (out[i] || like[i]) continue; let by = false, F = -1, most = 0; for (let b = Math.max(0, y - 2); b <= Math.min(h - 1, y + 2); b++) for (let a = Math.max(0, x - 2); a <= Math.min(w - 1, x + 2); a++) { const j = b * w + a; if (out[j]) { if (Math.abs(a - x) < 2 && Math.abs(b - y) < 2) by = true; } else { const q = far(j); if (q > most) { most = q; F = j; } } }
    if (!by || F === i) continue; const a = far(i) / most; if (a < 0.96 && [0, 1, 2].every(k => Math.abs(d[i * 4 + k] - G[k] - (d[F * 4 + k] - G[k]) * a) < 36)) soft.push([i, F, a]); }
  const put = soft.map(([i, F, a]) => [i, d[F * 4], d[F * 4 + 1], d[F * 4 + 2], Math.round(a * 255)]); for (const [i, ...c] of put) for (let k = 0; k < 4; k++) d[i * 4 + k] = c[k];
  for (let i = 0; i < n; i++) if (out[i]) d[i * 4 + 3] = 0; return true;
}
// the part of a picture where there is anything: [x, y, w, h], or null
function box(d, w, h) { let a = w, b = h, c = -1, e = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 20) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > e) e = y; } return c < 0 ? null : [a, b, c - a + 1, e - b + 1]; }

// ---------- making a picture small, and ready for any ground ----------
const WORK = 640, SIZE = 384, WHITE = 8, LINE = 6, MOST = 7e7, ROOM = 1.6e7; // WORK: how large it is cut out, SIZE: how large it is kept, WHITE and LINE: its edge, MOST: more pixels than that are too much for a phone, ROOM: and that for one canvas on an iPhone
const sheet = (w, h) => { const c = root.document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }, pen = c => { const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return g; };
// a canvas that is done with: an iPhone has only so much room for all of them together, and is slow to clear up by itself
const done = (...L) => { for (const c of L) if (c.getContext) c.width = c.height = 0; };
const picture = blob => new Promise((yes, no) => { const url = root.URL.createObjectURL(blob), i = new root.Image(), end = f => v => { clearTimeout(t); setTimeout(() => root.URL.revokeObjectURL(url), 1000); f(v); }, t = setTimeout(end(no), 20000, new Error('slow')); i.onload = () => end(yes)(i); i.onerror = () => end(no)(new Error('no picture')); i.src = url; });
// An SVG is only ever looked at as a picture, where no script in it runs, and what is kept is what it looked like. It has to say how large it is, or browsers do not agree on it
async function drawing(f) {
  const doc = new root.DOMParser().parseFromString(await f.text(), 'image/svg+xml'), e = doc.documentElement; if (e.localName !== 'svg' || doc.querySelector('parsererror')) throw new Error('no picture'); for (const x of [...doc.querySelectorAll('script,foreignObject')]) x.remove();
  const UNIT = { in: 96, cm: 37.7953, mm: 3.77953, pt: 4 / 3, pc: 16, em: 16 }, num = k => { const m = /^\s*([\d.]+)\s*([a-z%]*)/i.exec(e.getAttribute(k) || ''); return m && m[2] !== '%' ? parseFloat(m[1]) * (UNIT[m[2].toLowerCase()] || 1) || 0 : 0; }, v = (e.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number); let w = num('width'), h = num('height'); if (v.length === 4 && v[2] > 0 && v[3] > 0) { w = v[2]; h = v[3]; } else if (w > 0 && h > 0) e.setAttribute('viewBox', `0 0 ${w} ${h}`); else w = h = 0;
  const as = (w, h) => { const k = WORK / Math.max(w, h); e.setAttribute('width', w * k); e.setAttribute('height', h * k); return new root.Blob([new root.XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' }); };
  if (!w) { // it does not say: looked at from afar first, to see where there is anything
    const far = 2400; e.setAttribute('viewBox', `0 0 ${far} ${far}`); const c = sheet(WORK, WORK), g = pen(c); g.drawImage(await picture(as(far, far)), 0, 0, WORK, WORK); const B = box(g.getImageData(0, 0, WORK, WORK).data, WORK, WORK); done(c); if (!B) throw new Error('empty'); const q = far / WORK; w = (B[2] + 2) * q; h = (B[3] + 2) * q; e.setAttribute('viewBox', `${(B[0] - 1) * q} ${(B[1] - 1) * q} ${w} ${h}`); }
  return as(w, h);
}
const bytes = c => new Promise((yes, no) => c.toBlob(b => b ? b.arrayBuffer().then(yes, no) : no(new Error('no room')), 'image/png'));
// A white edge with a thin dark line round it, as on a sticker: so it can be told from any ground, the white of a page as well as a dark sweater's cloth
async function stick(from, [x, y, w, h]) {
  const pad = WHITE + LINE, k = (SIZE - 2 * pad) / Math.max(w, h), c = sheet(w * k + 2 * pad, h * k + 2 * pad), g = pen(c), pic = sheet(c.width, c.height); pen(pic).drawImage(from, x, y, w, h, pad, pad, w * k, h * k);
  for (const [r, col] of [[pad, '#0d1e38'], [WHITE, '#ffffff']]) { const s = sheet(c.width, c.height), p = pen(s); p.drawImage(pic, 0, 0); p.globalCompositeOperation = 'source-in'; p.fillStyle = col; p.fillRect(0, 0, s.width, s.height); for (let i = 0; i < 28; i++) g.drawImage(s, Math.cos(i / 14 * Math.PI) * r, Math.sin(i / 14 * Math.PI) * r); done(s); } g.drawImage(pic, 0, 0); done(pic);
  const d = g.getImageData(0, 0, c.width, c.height).data; let r = 0; for (let b = 0; b < c.height; b += 2) for (let a = 0; a < c.width; a += 2) if (d[(b * c.width + a) * 4 + 3] > 60) r = Math.max(r, Math.hypot(a - c.width / 2, b - c.height / 2)); const o = { p: await bytes(c), w: c.width, h: c.height, r }; done(c); return o; // r: the circle it fits into, for the ice
}
// A file, as it is kept: a, the logo; b, the same with its ground, where one was taken away; on: 1 when the person wants the ground back
async function make(f) {
  const svg = /\.svg$/i.test(f.name) || f.type === 'image/svg+xml', img = await picture(svg ? await drawing(f) : f), W = img.naturalWidth, H = img.naturalHeight; if (!W || !H || W * H > MOST) throw new Error('no picture');
  const k = Math.min(1, WORK / Math.max(W, H)); let from = img, w = W, h = H; while (w * k < w / 2 && Math.max(w, h) > WORK * 2) { const q = Math.min(0.5, Math.sqrt(ROOM / (w * h))), c = sheet(w * q, h * q); pen(c).drawImage(from, 0, 0, c.width, c.height); done(from); from = c; w = c.width; h = c.height; } // by halves, or fine lines are lost
  const c = sheet(W * k, H * k), g = pen(c); g.drawImage(from, 0, 0, c.width, c.height); done(from); const D = g.getImageData(0, 0, c.width, c.height), whole = box(D.data, c.width, c.height); if (!whole) throw new Error('empty'); let b = null, at = whole;
  if (cut(D.data, c.width, c.height)) { b = await stick(c, whole); g.putImageData(D, 0, 0); at = box(D.data, c.width, c.height) || whole; } const o = { a: await stick(c, at), b, on: 0 }; done(c); return o;
}

// ---------- keeping them ----------
// The database is opened anew each time: an iPhone may drop the line to it while the page is in the background, as it is when somebody picks files
const NAME = 'kaukalo.logos', ask = r => { const p = new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); }); p.catch(() => { }); /* of several that fail together one is enough */ return p; };
async function within(mode, f) {
  let r; try { r = root.indexedDB.open(NAME, 1); } catch (e) { throw Object.assign(new Error('no store'), { shut: true }); } r.onupgradeneeded = () => r.result.createObjectStore('logos', { keyPath: 'k' }); let db; try { db = await ask(r); } catch (e) { throw Object.assign(new Error('no store'), { shut: !e || e.name !== 'QuotaExceededError' }); }
  try { const t = db.transaction('logos', mode), done = new Promise((yes, no) => { t.oncomplete = yes; t.onabort = t.onerror = () => no(t.error || new Error('no room')); }); done.catch(() => { }); let v; try { v = await f(t.objectStore('logos')); } catch (e) { try { t.abort(); } catch (x) { } throw e; } await done; return v; } finally { db.close(); }
}
const have = new Map(); let count = 0; // club to { on, a, b, url, img, n }: n is another number for each picture there has been, for whoever has to paint again
const shown = o => o.on && o.b ? o.b : o.a, good = p => !!p && p.p instanceof ArrayBuffer && p.w > 0 && p.h > 0 && p.r > 0;
async function ready(o) { const s = shown(o), url = root.URL.createObjectURL(new root.Blob([s.p], { type: 'image/png' })), img = new root.Image(); img.src = url; try { await img.decode(); } catch (e) { root.URL.revokeObjectURL(url); throw e; } return Object.assign({}, o, { url, img, n: ++count }); }
const gone = o => { if (o && o.url) setTimeout(() => root.URL.revokeObjectURL(o.url), 5000); }; // a page may still show it for a moment
const API = {
  CLUBS, isPicture, words, whose, sort, cut, box, make, ready, gone, have, changed() { }, // changed: set by main.js
  async load() { let got; try { got = await within('readonly', s => ask(s.getAll())); } catch (e) { return; } for (const o of got) if (CLUBS.some(c => c.k === o.k) && good(o.a) && !have.has(o.k)) try { have.set(o.k, await ready({ on: o.on && good(o.b) ? 1 : 0, a: o.a, b: good(o.b) ? o.b : null })); } catch (e) { } if (have.size) API.changed(); },
  async works() { try { await within('readonly', s => ask(s.count())); return true; } catch (e) { return !e.shut; } }, // is there anywhere to keep them?
  // L: [[club, what make() gave]]. All of them or none: throws when there is no room, and then everything is as it was
  async keep(L) { const R = []; try { for (const [k, o] of L) R.push([k, await ready({ on: o.on, a: o.a, b: o.b })]); await within('readwrite', s => Promise.all(L.map(([k, o]) => ask(s.put({ k, on: o.on, a: o.a, b: o.b }))))); } catch (e) { for (const [, o] of R) gone(o); throw e; } for (const [k, o] of R) { gone(have.get(k)); have.set(k, o); } API.changed(); },
  async drop(k) { await within('readwrite', s => ask(s.delete(k))); gone(have.get(k)); have.delete(k); API.changed(); },
  // that of a club, or null. d: anything with its name and its three letters, as in a match. A club that has been renamed is somebody else. As soon as there is one logo, the teams of beer league and the person's own of a career have their crests (crests.js), and with the last one these go as well:
  // beer league is never to look better dressed than the NHL. mark: that of the person's own, [which crest, which sweater], or as a career has it, with the number of its sweater in kit
  of(d) { if (!d || !have.size) return null; if (d.mark !== undefined) return X.own(...Array.isArray(d.mark) ? d.mark : [d.mark, d.kit]); const c = CLUBS.find(c => c.k === d.short && c.name === d.name); if (c) return have.get(c.k) || null; const b = C.POOL[0].find(b => b[1] === d.short && b[0] === d.name); return b ? X.beer(b[1], b[2]) : null; },
  get crests() { return have.size > 0; },
  stamp(d) { const o = API.of(d); return o ? '#' + o.n : ''; },
  url(d) { const o = API.of(d); return o ? o.url : ''; },
  // for a page: nothing for a club without one
  html(d, more, alt) { const o = API.of(d); return o ? `<img class="logo${more ? ' ' + more : ''}" src="${o.url}" alt="${alt ? String(alt).replace(/[&<>"']/g, '') : ''}">` : ''; },
  // For the chest in 3D: its pixels as it is shown. Where it is see-through they have the colour of the cloth, or a dark line would come in round it as it gets small
  chest(o, K) { const s = shown(o), c = sheet(s.w, s.h), g = pen(c); g.drawImage(o.img, 0, 0, c.width, c.height); const D = g.getImageData(0, 0, c.width, c.height), d = D.data, n = parseInt(K.body.slice(1), 16); for (let i = 0; i < d.length; i += 4) if (!d[i + 3]) { d[i] = n >> 16; d[i + 1] = n >> 8 & 255; d[i + 2] = n & 255; } done(c); return D; },
  // into a circle round (x, y), or into a box w by h
  round(g, o, x, y, R) { const s = shown(o), k = R / s.r; g.drawImage(o.img, x - s.w * k / 2, y - s.h * k / 2, s.w * k, s.h * k); },
  fit(g, o, x, y, w, h) { const s = shown(o), k = Math.min(w / s.w, h / s.h); g.drawImage(o.img, x - s.w * k / 2, y - s.h * k / 2, s.w * k, s.h * k); }
};
root.HockeyLogos = API;
})(typeof window !== 'undefined' ? window : globalThis);
