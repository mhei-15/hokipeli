// Notes from play. A few words typed in the pause screen, kept together with the last seconds of the match, so that whoever reads the note can play the same moment
// again (test/note.js). Like a goal replay: a copy of the match and the taps that followed, stepped once more. No page in it but for the list at the end, runs in Node.
(function (root) {
'use strict';
const EVERY = 240, KEEP = 6, SHORT = 600, MARK = 'KN1.', ROOM = 600e3; // a copy every two seconds, six of them; a stretch of under five seconds may be too little by itself. ROOM: characters the notes may take, as the season shares the place with them

// ---------- a match as plain JSON ----------
// Men, teams and the puck all point at each other, so everything goes into one list and is named by its place there: [7] is number seven. A Set is { '~set': [...] }.
// What JSON does not know is written as a word: minus nothing, nothing at all, no number, without end. Functions are left out: thaw() puts back the only one there is
const word = v => v === undefined ? '~u' : typeof v === 'string' ? (v[0] === '~' ? '~' + v : v) : typeof v !== 'number' ? v : v !== v ? '~n' : v === Infinity ? '~i' : v === -Infinity ? '~j' : Object.is(v, -0) ? '~0' : v;
const said = { '~u': undefined, '~n': NaN, '~i': Infinity, '~j': -Infinity, '~0': -0 }, back = v => typeof v !== 'string' || v[0] !== '~' ? v : v in said ? said[v] : v.slice(1);
function freeze(M) {
  const at = new Map(), out = []; const put = v => {
    if (v === null || typeof v !== 'object') return word(v); if (at.has(v)) return [at.get(v)]; const i = out.length; at.set(v, i); out.push(0);
    if (v instanceof Set) out[i] = { '~set': [...v].map(put) }; else if (Array.isArray(v)) out[i] = v.map(put); else { const o = out[i] = {}; for (const k of Object.keys(v)) if (typeof v[k] !== 'function') o[k] = put(v[k]); } return [i]; };
  put(M); return out;
}
function thaw(list) {
  const all = list.map(o => Array.isArray(o) ? [] : o['~set'] ? new Set() : {}), get = v => Array.isArray(v) ? all[v[0]] : back(v);
  list.forEach((o, i) => { const t = all[i]; if (Array.isArray(o)) for (const v of o) t.push(get(v)); else if (o['~set']) for (const v of o['~set']) t.add(get(v)); else for (const k of Object.keys(o)) t[k] = get(o[k]); });
  const M = all[0]; Object.setPrototypeOf(M, (M.marks && root.HockeyShootout ? root.HockeyShootout.Shootout : M.pucks && root.HockeyTarget ? root.HockeyTarget.Target : root.Hockey.Match).prototype); M.teams.forEach((T, i) => { if (T.slack === undefined) T.slack = 0; /* a note from before there were coaches */ if (T.nerve === undefined) Object.assign(T, { play: 1, mood: 0, nerve: 0.5 }); /* or while the person chose how the team plays */ if (T.pair === undefined) { T.pair = T.line; T.subs = null; } /* or while lines and pairs changed together */ if (T.rest === undefined) { T.rest = []; T.pin = 0; } /* or before anybody could be worn out */ if (T.g && T.g.arm === undefined) { T.g.arm = 0; if (M.puck && M.puck.shot && M.puck.shot.turns === undefined) M.puck.shot.turns = true; } /* or before a goalie's hands went after a shot by themselves: one that was on its way then he turns with, as he did */ if (T.ctx) T.ctx.me = p => p.l[i]; }); return M;
}

// ---------- the last seconds ----------
// main.js says what happens: fresh() a new match, step(M) after each step, tap(f, a) for each tap that counted, edge(M) just before anything else changes the match, as
// the practice does between two power plays: nothing can be played across that. set(M, k, v) is for a single value, which can be told like a tap.
class Past {
  constructor() { this.fresh(); }
  fresh() { this.off = false; this.k = 0; this.parts = [{ copies: [], taps: [] }]; }
  get now() { return this.parts[this.parts.length - 1]; }
  // A browser that cannot copy a match (Safari before 15.4) plays on without this, as it does without replays
  step(M) { if (this.off) return; try { this.keep(M); } catch (e) { this.off = true; this.parts = [{ copies: [], taps: [] }]; } }
  keep(M) { const k = ++this.k, P = this.now; if (P.copies.length && k - P.copies[P.copies.length - 1].k < EVERY) return; P.copies.push({ k, m: M.copy() }); if (P.copies.length > KEEP) { P.copies.shift(); while (P.taps.length && P.taps[0][0] < P.copies[0].k) P.taps.shift(); } }
  tap(f, a) { this.now.taps.push([this.k, f, a]); }
  set(M, k, v) { this.tap('=', [k, v]); M[k] = v; }
  edge(M) { const P = this.now; if (!P.copies.length) { P.taps.length = 0; return; } P.end = this.k; P.sum = M.sum(); this.parts = [P, { copies: [], taps: [] }]; }
  // What a note keeps: one stretch, or just after an edge two, the one before it first, as either may be what the note is about. Nothing before the first step.
  // from: the oldest copy, frozen; n steps from there, with the taps [after so many steps, f, a]; sum: the state of play at the end, to see whether it came out the same
  moments(M) { const P = this.now, first = P.copies[0]; return (first && this.k - first.k >= SHORT ? [P] : this.parts).filter(P => P.copies.length).map(P => this.cut(P, M)); }
  cut(P, M) { const c = P.copies[0], end = P.end === undefined ? this.k : P.end; return { n: end - c.k, from: freeze(c.m), taps: P.taps.filter(t => t[0] >= c.k).map(([k, f, a]) => [k - c.k, f, a.map(word)]), sum: P.end === undefined ? M.sum() : P.sum }; }
}
// Play it: each(M, i) is called after every step, with what happened in M.ev. Returns the match at the end, and whether it is the one that was seen
function run(moment, each) {
  const M = thaw(moment.from); if (M.renew) M.renew(); const taps = moment.taps.slice(); let i = 0; const due = () => { while (taps.length && taps[0][0] <= i) { const [, f, a] = taps.shift(), v = a.map(back); if (f === '=') M[v[0]] = v[1]; else if (M[f]) M[f](...v); /* one from before may have a tap that is gone */ } };
  for (due(); i < moment.n;) { M.step(1 / 120); i++; if (each) each(M, i); M.ev.length = 0; due(); } return { M, same: M.sum() === moment.sum };
}

// ---------- as text ----------
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const through = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer());
// Packed small where the browser can (Safari since 16.4), else as it is
async function pack(o) { const u = new TextEncoder().encode(JSON.stringify(o)); if (typeof CompressionStream !== 'undefined') try { return MARK + 'z.' + b64(await through(u, new CompressionStream('deflate-raw'))); } catch (e) { } return MARK + 'p.' + b64(u); }
async function unpack(s) { const [, k, d] = s.split('.'), u = un64(d); return JSON.parse(new TextDecoder().decode(k === 'z' ? await through(u, new DecompressionStream('deflate-raw')) : u)); }
// Every note in a text that was copied out, whatever stands around them
const find = text => String(text).match(/KN1\.[zp]\.[A-Za-z0-9+/]+=*/g) || [];

// ---------- the list on this phone ----------
// On the trial page, which has a database of its own, each note also goes there, so nobody has to copy anything
class Book {
  constructor() { this.db = null; this.list = []; this.load(); this.connect(); }
  // read again before every change: the game may be open twice, and each of them only knows its own notes
  load() { try { const v = JSON.parse(localStorage.getItem('kaukalo.notes') || '[]'); if (Array.isArray(v)) this.list = v.filter(n => n && typeof n.text === 'string' && typeof n.data === 'string'); } catch (e) { } return this.list; }
  store() { try { localStorage.setItem('kaukalo.notes', JSON.stringify(this.list)); return true; } catch (e) { return false; } }
  async connect() { try { if (root.claude && root.claude.use) { this.db = await root.claude.use('db'); for (const n of this.load().slice()) if (!n.sent) await this.send(n); } } catch (e) { } }
  // did it arrive? One that is not answered in ten seconds counts as not sent, and is sent again with the next note or when the page is next opened
  async send(n) {
    if (!this.db) return false; let t; try { await Promise.race([this.db.doc('notes/' + n.id).set({ line: n.line, text: n.text, data: n.data }), new Promise((_, no) => { t = setTimeout(no, 10e3); })]); } catch (e) { return false; } finally { clearTimeout(t); }
    n.sent = true; const m = this.load().find(x => x.id === n.id); if (m) { m.sent = true; this.store(); } return true;
  }
  // kept: on this phone, or there is no room; the oldest ones that have been sent make way for new ones. sent: promises whether it got to the database
  async add(line, text, what) {
    const n = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), line, text, data: await pack(what) }, size = () => this.list.reduce((s, n) => s + n.data.length, 0); this.load(); this.list.push(n);
    while (size() > ROOM) { const i = this.list.findIndex(x => x.sent); if (i < 0) break; this.list.splice(i, 1); } const ok = size() <= ROOM && this.store(); if (!ok) this.load();
    const sent = this.send(n); sent.then(async yes => { if (yes) for (const x of this.load().slice()) if (!x.sent && !await this.send(x)) break; }).catch(() => { }); return { kept: ok, sent };
  }
  clear() { const known = new Set(this.list.map(n => n.id)); this.list = this.load().filter(n => !known.has(n.id)); this.store(); }
  words() { return 'Hoki Off! notes\n\n' + this.list.map((n, i) => `${i + 1}. ${n.line}\n${n.text}\n${n.data}`).join('\n\n') + '\n'; }
}
root.HockeyNotes = { Past, Book, run, freeze, thaw, pack, unpack, find };
})(typeof window !== 'undefined' ? window : globalThis);
