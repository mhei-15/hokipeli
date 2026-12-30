// ReelSeason on the page: asking liiga.fi, what the front page says, the page of the club, and keeping a third period that was begun. What it goes by is in reel.js.
(function (root) {
'use strict';
const R = root.HockeyReel, L = root.HockeyLeague, Look = root.HockeyLook, KEY = 'kaukalo.reel', HALF = KEY + '.now', LAST = KEY + '.games', esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, drop = k => { try { localStorage.removeItem(k); } catch (e) { } };
const ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'), dash = r => `${r[0]}\u2013${r[1]}${r[2] ? ' OT' : ''}`, nm = i => esc(L.CLUBS[i].name), mark = (i, more) => root.HockeyLogos.html(L.CLUBS[i], more), shirt = i => Look.sweater(L.CLUBS[i].kit, L.CLUBS[i].short);
// A moment, in the time of the phone
const day = d => new Date(d).setHours(0, 0, 0, 0), time = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), date = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const when = (t, now) => { const n = Math.round((day(t) - day(now)) / R.HOUR / 24); return `${n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : new Date(t).toLocaleDateString('en-GB', { weekday: 'short' }) + ' ' + date(t)}${Math.abs(n) > 1 ? ',' : ' at'} ${time(t)}`; };
const CROSS = '<button data-do="exit" class="x" aria-label="Back to menu"><svg width="18" height="18" viewBox="0 0 18 18"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button>';

class Reel {
  // hooks: play(game), logos() opens the page of one's own logos, theme(club), open() shows this page, exit(), help(part), season() opens the season of one's own, own() what is saved of it, here() somebody looks at the front page or at this one, changed() something new has come from liiga.fi, ver() which version of the game this is, 0 as long as that is not known, look() finds out
  constructor(el, hooks) {
    this.el = el; this.hooks = hooks; this.err = ''; this.fails = 0; this.wait = 0; this.sure = false; this.load();
    const a = get(LAST); this.G = null; this.t = 0; this.two = null; // what liiga.fi said last, when, and the person's own game after two periods: { t, o }
    try { if (a && a.v === 1 && a.year === R.SEASON) { const G = R.full(a.g); R.table(null, G); if (G.length && G.every(g => g.at > 0)) { this.G = G; this.t = +a.t || 0; if (a.two && a.two.o && Array.isArray(a.two.o.goals)) this.two = a.two; } } } catch (e) { }
    el.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) this.act(b.dataset.do, b.dataset); });
    // an answer never takes a button away from under a finger: the page is written anew once it has gone up
    el.addEventListener('pointerdown', () => { this.down = true; }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (this.down) setTimeout(() => { this.down = false; if (this.late) this.fresh(); }, 60); });
    setInterval(() => this.tick(), 15000); document.addEventListener('visibilitychange', () => this.tick());
  }
  // Read again before a game is begun: the game may be open twice on this phone, and nobody gets a second try in the other one
  load() { const S = get(KEY), h = get(HALF); this.S = R.known(S) ? S : S === null && this.S || null; /* a browser that keeps nothing: as long as the page is open */ this.half = this.S && h && h.id && h.sc && !this.S.done[h.id] ? h : null; }
  save() { return put(KEY, this.S); }
  store() { put(LAST, { v: 1, year: R.SEASON, t: this.t, g: R.slim(this.G), two: this.two }); }

  fresh() { this.late = this.down; if (!this.down && !this.el.hidden) this.show(); }

  // ---------- liiga.fi ----------
  get now() { return Date.now(); }
  get at() { return this.S && this.G ? R.look(this.S, this.G, this.now, this.t, this.two && this.two.o, this.half && this.half.id) : null; }
  get waiting() { const v = this.at; return !!v && v.waits; }
  // Only while somebody is there to read it: never in a game, nor behind a page that is not looked at. Whoever has no club is asked for nothing until he opens the page
  tick(force) {
    if (this.asking || document.hidden || !this.hooks.here() || !this.S && this.el.hidden) return; this.close(); if (!force && this.now < this.wait && this.wait - this.now < 11 * R.MIN) return;
    const all = R.due(this.S, this.G, this.now, this.t, this.two, this.half && this.half.id), what = all.find(w => w !== this.failed) || all[0]; if (what) this.ask(what);
  }
  // The next game has begun: whatever was not played to its end is over, and the real result stands
  close() { if (!this.S || !this.G) return; if (R.shut(this.S, this.G)) { this.sync(); R.shut(this.S, this.G); this.save(); } const g = this.half && this.G.find(g => g.id === this.half.id); if (g && g.at <= this.S.past) { this.half = null; drop(HALF); } }
  // what another window of the game has saved meanwhile comes first
  sync() { const S = get(KEY); if (R.known(S) && S.my === this.S.my) { S.past = Math.max(S.past, this.S.past); this.S = S; } }
  async ask(what) {
    this.asking = true; const list = what === 'list', stop = typeof AbortController === 'function' ? new AbortController() : null, t = stop && setTimeout(() => stop.abort(), 15000); let err = '';
    try {
      const r = await fetch(list ? R.LIST : R.GAME(what), stop ? { signal: stop.signal, credentials: 'omit' } : { credentials: 'omit' }); if (!r.ok) throw 0; let j; try { j = await r.json(); } catch (e) { if (stop && stop.signal.aborted) throw e; j = null; } const got = list ? R.read(j) : R.one(j, what);
      if (!got) err = 'odd'; else if (list) { if (this.S) { this.sync(); if (R.claim(this.S, got, this.G)) this.save(); const h = get(HALF), to = h && h.id ? R.renamed(this.S, h.id, h.h, h.w, got, this.G) : 0; if (to) { h.id = to; put(HALF, h); this.half = h; } } this.G = got; this.t = this.now; this.close(); } else this.two = { t: this.now, o: got }; if (got) this.store();
    } catch (e) { err = 'line'; }
    clearTimeout(t); this.asking = false; this.err = err; this.failed = err ? what : null; this.fails = err ? this.fails + 1 : 0; this.wait = err ? this.now + Math.min(10 * R.MIN, 15000 * 2 ** this.fails) : 0; if (!this.hooks.here()) return; if (!err) this.tick(); this.hooks.changed(); this.fresh();
  }
  // plainly: what is wrong, and since when what is shown holds
  get trouble() { return !this.err ? '' : root.claude && !this.G ? 'This copy of the game cannot reach liiga.fi, where the real games come from. ReelSeason needs the game\u2019s own page.' : this.err === 'odd' ? 'The game cannot read what liiga.fi says.' : 'liiga.fi cannot be reached.'; }

  // ---------- the third period ----------
  get clubs() { return this.list = this.list || L.create(6, 1).clubs; } // the real line-ups, nobody's own
  get club() { return this.S && this.clubs[this.S.my]; }
  sides(g) { const home = g.h === this.S.my, op = home ? g.w : g.h; return { home, teams: [L.def(this.club), L.def(this.clubs[op], true)], crest: L.def(this.clubs[g.h]) }; }
  // who plays behind the front page
  match() { const v = this.at, g = v && (v.waits || !v.next ? v.g : v.next); return g ? this.sides(g) : null; }
  async play() {
    if (this.going) return; this.hooks.sound(); /* only a tap may start it */ this.load(); if (this.half && !this.hooks.ver()) { this.going = true; const from = this.el.hidden; try { await this.hooks.look(); } finally { this.going = false; } if (!this.hooks.here() || this.el.hidden !== from) return; this.load(); } // is it still the same version of the game?
    const v = this.at; if (!v || !v.waits) { this.hooks.open(); return; } const g = v.g, m = this.sides(g), h = v.what === 'half' ? this.half : null, o = this.two && this.two.o.id === g.id && this.two.o.two ? this.two.o : null; if (!h && !o) { this.hooks.open(); this.tick(true); return; }
    this.who = Math.random(); this.take = true; const sc = h ? h.from : m.home ? o.sc : [o.sc[1], o.sc[0]]; this.hooks.play(Object.assign(m, { reel: g.id, g, from: sc, period: R.PERIOD, goals: h ? h.goals : o.goals, old: h }));
  }
  // The match for main.js: a new third period, or the one that was begun, as it was at that moment. A newer version of the game cannot go on in the middle of an older one's match: then with its score and its clock, from centre ice
  same(h) { const v = this.hooks.ver(); return !v || !h.ver || v === h.ver; }
  make(game, o) {
    const h = game.old; let rest = false; if (h && h.m) try { const M = root.HockeyNotes.thaw(h.m); rest = M.state === 'break'; if (this.same(h)) { M.ev = []; M.user = o.user; M.real = true; /* not in one that was begun before 30 Dec 2026 */ const C = M.copy(); if (C.state !== 'over') C.step(1 / 120); return M; } } catch (e) { }
    const M = R.third(o, h ? h.sc : game.from); if (h) { M.period = h.per; M.clock = rest ? R.PERIOD : h.marks ? h.clk : Math.max(1, h.clk); /* left before overtime: all of it is still to come */ M.goals = R.before(h.own, true, M.teams.map(T => T.def)); M.setupFaceoff(0, 0); /* three on three in overtime */ M.ev.length = 0; if (h.marks) M.state = 'over'; } return M;
  }
  // the real goals before it, with the men of this very match
  men(game, M) { return R.before(game.goals, game.home, M.teams.map(T => T.def)); }
  shots(game, level) { const h = game.old; if (!h || !h.marks) return null; if (h.d && this.same(h)) try { const D = root.HockeyNotes.thaw(h.d); D.ev = []; return D; } catch (e) { } return R.shots({ teams: game.teams, level }, h.marks); }
  // How it stands, at every whistle and whenever the page may be gone in a moment: whoever comes back goes on from there, and has no second try. M: the match, D: its shootout
  // who: the window it is played in. The last one that began has it, and what others still play counts for nothing
  mine(id) { const S = get(KEY), h = get(HALF); return !!this.S && !this.S.done[id] && !(R.known(S) && (S.my !== this.S.my || S.done[id])) && !(h && h.id === id && h.who && h.who !== this.who); }
  keep(game, M, D) {
    if (this.take && this.S && !((get(KEY) || {}).done || {})[game.reel]) { this.take = false; drop(HALF); } if (!this.mine(game.reel)) return; const F = root.HockeyNotes.freeze, h = { id: game.reel, who: this.who, h: game.g.h, w: game.g.w, own: R.short(M), marks: D ? D.marks : null, from: game.from, goals: game.goals, ver: this.hooks.ver(), sc: M.teams.map(T => T.score), per: M.period, clk: M.state === 'break' ? R.PERIOD : M.clock }; this.half = h;
    if (!put(HALF, Object.assign({ m: F(M) }, D ? { d: F(D) } : {}, h))) put(HALF, h); /* no room: at least the score and the clock */ else { this.half = Object.assign({ m: true }, h); }
  }
  // It is decided. us, them: the goals, ot: after the third period
  over(game, us, them, ot) {
    const id = game.reel, g = game.g; if (!this.mine(id)) return; this.sync(); this.S.done[id] = g.h === this.S.my ? [us, them, ot, g.h, g.w] : [them, us, ot, g.h, g.w]; if (!this.save()) { drop(LAST); this.save(); } /* the list can be asked for again */ this.half = null; drop(HALF);
  }

  // ---------- on the front page (front.js) ----------
  vs(g) { return g.h === this.S.my ? `v ${nm(g.w)}` : `at ${nm(g.h)}`; }
  soon(g) { return g ? `Next: ${this.vs(g)}, ${when(g.at, this.now)}` : R.mine(this.S, this.G).every(g => g.end) ? 'The regular season is over.' : 'The next game has no date yet.'; }
  meet(g, more) { const home = g.h === this.S.my; return `<div class="meet">${shirt(this.S.my)}${shirt(home ? g.w : g.h)}${more || ''}</div>`; }
  // a game that is over: what became of it with the person, and really
  both(g, me, real) { const late = me && me[2] || real && real[2], box = (r, w) => `<div><b>${r ? `${r[0]}\u2013${r[1]}` : '\u2026'}</b><span>${w}</span>${late ? `<span>${r && r[2] ? 'OT' : '\u00a0'}</span>` : '' /* both as high */}</div>`; return `<div class="both">${shirt(this.S.my)}${me ? box(me, 'With you') : ''}${box(real, real ? me ? 'Really' : 'Final' : 'Still on')}${shirt(g.h === this.S.my ? g.w : g.h)}</div>`; }
  own(g) { return g.h === this.S.my ? [g.gh, g.gw, g.ot] : [g.gw, g.gh, g.ot]; }
  stood(h) { const s = R.real({ periodLen: R.PERIOD }, h.clk, 3); return h.per > 3 ? `${dash(h.sc)} in overtime` : `${dash(h.sc)} after ${40 + Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  after(g) { const o = this.two && this.two.o.id === g.id && this.two.o.two ? this.two.o : null; return o ? g.h === this.S.my ? o.sc : [o.sc[1], o.sc[0]] : null; } // the score after two periods, the person's club first
  front() {
    const open = () => this.hooks.open(); if (!this.S) return { say: 'Your club\u2019s real games: the third period is yours.', html: `<div class="rack">${[16, 1, 2, 6, 9].map(shirt).join('')}</div>`, label: 'Pick your club', go: open };
    const v = this.at; if (!v) return { say: this.trouble || 'Asking liiga.fi for the games', html: `<div class="meet cup">${shirt(this.S.my)}</div>`, label: this.trouble ? 'Try again' : 'See the table', go: this.trouble ? () => this.tick(true) : open };
    const { g, next, what } = v; if (what === 'half') return { say: `Not finished: ${this.stood(this.half)}, ${this.vs(g)}`, html: this.meet(g), label: 'Go on', go: () => this.play() };
    if (what === 'ready') { const s = this.after(g); return s ? { say: `${dash(s)} after two periods, ${this.vs(g)}`, html: this.meet(g), label: 'Play the third', go: () => this.play() } : { say: this.trouble || `Two periods are over, ${this.vs(g)}`, html: this.meet(g), label: this.trouble ? 'Try again' : 'See the table', go: this.trouble ? () => this.tick(true) : open }; }
    if (what === 'on') return { say: 'On now. The third is yours after two periods.', html: this.meet(g), label: 'See the table', go: open }; const T = R.table(this.S, this.G), k = T.findIndex(r => r.i === this.S.my);
    return { say: `${ord(k + 1)} place. ${this.soon(next)}`, html: g ? this.both(g, what === 'done' ? R.played(this.S, [g])[0].me : null, g.end ? this.own(g) : null) : this.meet(next), label: 'See the table', go: open };
  }

  // ---------- the page ----------
  // the same club again changes nothing, and with another one there is no second go at a game either
  start(i) { this.load(); if (this.S && this.S.my === i) { this.other = this.sure = false; this.show(); this.el.scrollTop = 0; return; } const was = this.S, shut = was ? [...new Set([...was.shut, ...Object.keys(was.done).map(Number), ...(this.half ? [this.half.id] : [])])] : []; this.S = R.create(i, this.G, shut); this.half = null; drop(HALF); this.sure = this.other = false; this.save(); this.hooks.theme(L.def(this.club)); this.show(); this.el.scrollTop = 0; this.tick(); }
  act(k, d) {
    if (k === 'exit') { this.sure = this.other = false; return this.hooks.exit(); } if (k === 'help') return this.hooks.help('season'); if (k === 'season') return this.hooks.season(); if (k === 'logos') return this.hooks.logos(); if (k === 'start') { if (this.G) this.start(+d.i); return; } if (k === 'play') return this.play();
    if (k === 'again') { this.tick(true); return; } if (k === 'other') this.sure = true; if (k === 'keep') this.sure = false; if (k === 'pick') { this.sure = false; this.other = true; } const y = this.el.scrollTop; this.show(); this.el.scrollTop = k === 'pick' ? 0 : y;
  }
  show() {
    this.el.hidden = false; const pick = !this.S || this.other, T = !pick && this.G && R.table(this.S, this.G, false, [this.at.hide]), k = T ? T.findIndex(r => r.i === this.S.my) : 0, c = this.club;
    const html = pick ? `<header class="plain"><div><h2>Pick your club</h2></div>${Look.help}${CROSS}</header><main>${this.G ? '' : this.said()}${this.G ? `<div class="clubs">${L.CLUBS.map((c, i) => `<button data-do="start" data-i="${i}">${Look.sweater(c.kit, c.short)}${esc(c.name)}</button>`).join('')}</div>` : this.err ? '' : '<p>Asking liiga.fi for the games</p>'}${this.G ? this.said() : ''}${this.season()}</main>`
      : `<header>${mark(this.S.my)}<div><h2 style="--em:${Look.long(c.name)}">${esc(c.name)}</h2><p>${T ? `${ord(k + 1)} place, ${T[k].pts} points` : 'ReelSeason'}</p></div>${Look.help}${CROSS}</header><main>${T ? '' : this.said()}${T ? this.game() + this.said() + this.sums() + this.table(T) : this.err ? '' : '<p>Asking liiga.fi for the games</p>'}${this.sure ? `<div class="card"><p>${Object.keys(this.S.done).length || this.half ? `What you played with ${esc(c.name)} will be gone.` : 'ReelSeason starts over with the other club.'}</p><div class="row"><button data-do="keep">Stay</button><button data-do="pick">Pick another club</button></div></div>` : '<button class="ghost" data-do="other">Another club</button>'}${this.season()}</main>`;
    if (html !== this.was || !this.el.firstChild) { this.was = html; const y = this.el.scrollTop; this.el.innerHTML = html; this.el.scrollTop = y; }
  }
  said() { const t = this.trouble; return t ? `<div class="card" role="status"><p>${t}${this.G ? ` This is how it stood ${when(this.t, this.now)}.` : ''}</p><button class="ghost" data-do="again">Try again</button></div>` : ''; }
  // the season as it was before ReelSeason took its place on the front page
  season() { const n = this.hooks.own(); return `<button class="ghost" data-do="logos">Club logos</button><h4>A season of your own</h4><p>Line-ups, transfers and playoffs, from the first game on.</p><button class="ghost" data-do="season">${n ? esc(n) : 'Start one'}</button>`; }
  game() {
    const { g, next, what } = this.at, line = `<p>${this.soon(next)}</p>`; if (what === 'none') return `<div class="card hero">${next ? this.meet(next) : ''}${line}</div>`; const op = g.h === this.S.my ? g.w : g.h, head = `<p>${date(g.at)}, ${g.h === this.S.my ? 'at home' : 'away'}</p>`;
    if (what === 'done' || what === 'real') return `<div class="card hero">${head}${this.both(g, what === 'done' ? R.played(this.S, [g])[0].me : null, g.end ? this.own(g) : null)}<h3>${mark(op)}${nm(op)}</h3>${line}</div>`;
    const s = this.after(g), o = s && this.two.o, me = g.h === this.S.my ? 0 : 1; if (what === 'on') return `<div class="card hero">${head}${this.meet(g)}<h3>${mark(op)}${nm(op)}</h3><p>On now. The third is yours after two periods.</p></div>`;
    return `<div class="card hero">${head}${this.meet(g)}<h3>${mark(op)}${nm(op)}</h3>${what === 'half' ? `<p>${this.stood(this.half)}</p>` : s ? `<p>${dash(s)} after two periods</p>${o.goals.length ? `<ul class="res so">${o.goals.map(q => `<li><span>${q.t === me ? this.scorer(q) : ''}</span><b>${(q.p - 1) * 20 + Math.floor(Math.min(1199, q.s) / 60)}:${String(Math.min(1199, q.s) % 60).padStart(2, '0')}</b><span>${q.t === me ? '' : this.scorer(q)}</span></li>`).join('')}</ul>` : ''}` : '<p>Two periods are over</p>'}${s || what === 'half' ? `<button class="big" data-do="play">${what === 'half' ? 'Go on' : 'Play the third'}</button>` : ''}</div>`;
  }
  scorer(q) { return `${esc(q.n)} ${esc(q.who)}${q.k.includes('pp') ? ' <abbr title="Power play goal">PP</abbr>' : q.k.includes('sh') ? ' <abbr title="Shorthanded goal">SH</abbr>' : ''}`; }
  // Would they do better with the person? Only games that are over on both sides are compared
  sums() {
    const P = R.played(this.S, this.G); if (!P.length) return ''; const off = [this.at.hide, ...P.filter(p => !p.real).map(p => p.g.id)], [A, B] = [false, true].map(real => { const T = R.table(this.S, this.G, real, off), k = T.findIndex(r => r.i === this.S.my); return [ord(k + 1), T[k].pts]; });
    return `<h4>With you, and really</h4><table class="tbl duo"><thead><tr><th></th><th>With you</th><th>Really</th></tr></thead><tbody>${[['Place', 0], ['Points', 1]].map(([n, i]) => `<tr><td><b>${n}</b></td><td><b>${A[i]}</b></td><td><b>${B[i]}</b></td></tr>`).join('')}${P.map(p => `<tr><td>${date(p.g.at)}, ${this.vs(p.g)}</td><td>${dash(p.me)}</td><td>${p.real ? dash(p.real) : '\u2026'}</td></tr>`).join('')}</tbody></table>`;
  }
  table(T) {
    const v = this.at; return `<h4>Table</h4><table class="tbl"><thead><tr><th></th><th>GP</th><th>W</th><th>OT</th><th>L</th><th>Goals</th><th>Pts</th></tr></thead><tbody>${T.map((r, i) => `<tr class="${r.i === this.S.my ? 'me' : ''}"><td>${i + 1} ${mark(r.i)}${esc(r.name)}</td><td>${r.gp}</td><td>${r.w}</td><td>${r.otw}\u2013${r.otl}</td><td>${r.l}</td><td>${r.gf}\u2013${r.ga}</td><td><b>${r.pts}</b></td></tr>`).join('')}</tbody></table><p class="note">${v.waits ? `Without the game ${v.g.h === this.S.my ? 'against ' + nm(v.g.w) : 'at ' + nm(v.g.h)}, until you have played it. ` : ''}Results from liiga.fi, ${when(this.t, this.now)}.</p>`;
  }
}
root.HockeyReelSeason = Reel;
})(window);
