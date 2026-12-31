// Last night's endings on the page: the teams the person follows, asking for the night, the ending up front and the others below it, and both ends of one that was played. What it goes by is in night.js, how one that was begun is kept in taken.js.
(function (root) {
'use strict';
const N = root.HockeyNight, R = root.HockeyReel, Q = root.HockeyQuick, Look = root.HockeyLook, KEY = 'kaukalo.night', HALF = KEY + '.now', LAST = KEY + '.games', esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const { get, put, drop } = root.HockeyTaken, TEAMS = Q.CLUBS.filter(c => c.nhl), shirt = k => { const c = Q.club(k); return Look.sweater(c.kit, { name: c.name, short: c.k }); }, dash = (a, b) => `${a}\u2013${b}`, time = q => `${(q.p - 1) * 20 + Math.floor(Math.min(1199, q.s) / 60)}:${String(Math.min(1199, q.s) % 60).padStart(2, '0')}`;
const ASKING = 'Asking for last night\u2019s games', KIND = { '-2': 'Two goals behind', '-1': 'A goal behind', 0: 'Level', 1: 'A goal ahead', 2: 'Two goals ahead' }, GO = v => v < 0 ? 'Turn it around' : v ? 'Hold the lead' : 'Win it';
const CROSS = '<button data-do="exit" class="x" aria-label="Back to menu"><svg width="18" height="18" viewBox="0 0 18 18"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button>';

class Night extends root.HockeyTaken {
  // hooks: play(game), open() shows this page, exit(), here() somebody looks at it, sound() a tap may start it, ver() and look() as for ReelSeason
  constructor(el, hooks) {
    super(HALF); this.el = el; this.hooks = hooks; this.err = ''; this.fails = 0; this.wait = 0; this.sel = 0; this.pick = null; this.N = {}; this.load();
    // what was said about the last nights. Whatever is damaged is asked for again
    const a = get(LAST); if (a && a.v === 1 && a.n && typeof a.n === 'object') for (const d in a.n) { const n = a.n[d]; try { if (n.d === d && n.prev < d && n.t > 0 && n.games.every(g => g.d === d && N.sides(g).teams && g.goals.every(q => q.as && q.k))) this.N[d] = n; } catch (e) { } } this.N = N.tidy(this.N, this.now);
    el.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) this.act(b.dataset.do, b.dataset); });
    // an answer never takes a button away from under a finger: the page is written anew once it has gone up
    el.addEventListener('pointerdown', () => { this.down = true; }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (this.down) setTimeout(() => { this.down = false; if (this.late) this.fresh(); }, 60); });
    setInterval(() => this.tick(), 15000); document.addEventListener('visibilitychange', () => { this.again(); this.tick(); }); addEventListener('storage', e => { if (!e.key || e.key === KEY || e.key === HALF) this.again(); }); // the other window has saved something: a team one follows there goes from here at once
  }
  // Read again before an ending is begun, and before anything is saved: the game may be open twice on this phone, and nobody gets a second go in the other one
  load() {
    const S = get(KEY), old = this.S; this.S = N.known(S) ? S : S === null && old || null; /* a browser that keeps nothing: as long as the page is open */ if (this.loose && old) { this.S = N.known(S) ? N.join(S, old) : old; this.save(); }
    const k = get(HALF); if (k && k.g) this.renew(k, k.g.po); const h = this.unkept && !(k && k.id) ? this.unkept : k; this.half = this.S && h && h.id && h.sc && h.g && !this.hides(h.g) && !this.S.done[h.id] && !this.S.shut.includes(h.id) ? h : null;
  }
  hides(g) { return this.S.mine.includes(g.h) || this.S.mine.includes(g.w); }
  save() { if (!put(KEY, this.S)) { this.spare(); this.loose = !put(KEY, this.S); } else this.loose = false; } // loose: there is no room at all, and what is known here counts
  spare() { drop(LAST); }
  again() { if (!this.hooks.here() || this.pick) return; this.load(); this.fresh(); }
  get now() { return Date.now(); }
  get at() { return N.look(this.S, this.N, this.now, !!this.err); }
  fresh() { this.late = this.down; if (!this.down && !this.el.hidden) this.show(); }

  // ---------- the night ----------
  // Asked for only while this page is looked at, and a night that is over only once
  tick(force) {
    if (this.asking || document.hidden || !this.hooks.here() || !this.S || this.pick) return; if (!force && this.now < this.wait && this.wait - this.now < 11 * N.MIN) return;
    const d = this.at.ask; if (d) this.ask(d); else if (this.err) { this.err = ''; this.fresh(); } /* nothing is missing any more */ else if (!this.asking && this.drawn !== N.last(this.now)) this.fresh(); // a new day, with the page open
  }
  async ask(d) {
    this.asking = true; const stop = typeof AbortController === 'function' ? new AbortController() : null, t = stop && setTimeout(() => stop.abort(), 15000); let err = '';
    try {
      const r = await fetch(N.NIGHT(d), stop ? { signal: stop.signal, credentials: 'omit' } : { credentials: 'omit' }); if (!r.ok) throw 0; let j; try { j = await r.json(); } catch (e) { if (stop && stop.signal.aborted) throw e; j = null; } let n = N.read(j, d); const was = this.N[d]; if (n && n.odd && was && was.games.length > n.games.length) n = Object.assign(was, { odd: true }); // what could be read before is not given up
      if (!n) err = 'odd'; else { this.N[d] = Object.assign(n, { t: this.now }); this.N = N.tidy(this.N, this.now); put(LAST, { v: 1, n: this.N }); }
    } catch (e) { err = 'line'; }
    clearTimeout(t); this.asking = false; this.err = err; this.fails = err ? this.fails + 1 : 0; this.wait = err ? this.now + Math.min(10 * N.MIN, 15000 * 2 ** this.fails) : 0; if (!this.hooks.here()) return; if (!err && this.at.ask !== d) this.tick(); /* never the same one again at once, whatever came */ this.fresh();
  }
  get trouble() { return !this.err ? '' : root.claude ? 'This copy of the game cannot reach the NHL\u2019s results. That needs the game\u2019s own page.' : this.err === 'odd' ? 'The game cannot read the NHL\u2019s results.' : 'The NHL\u2019s results cannot be reached.'; }

  // ---------- the ending ----------
  async play(id) {
    if (this.going) return; this.hooks.sound(); this.load(); if (!this.S) return this.show(); if (this.half && !this.hooks.ver()) { this.going = true; try { await this.hooks.look(); } finally { this.going = false; } if (!this.hooks.here()) return; this.load(); } // is it still the same version of the game?
    // one at a time: another one that was begun, in the other window maybe, comes first
    const h = this.half, g = h ? h.g : (this.at.games.find(g => g.id === id) || null); if (!g || h && h.id !== id || this.S.done[g.id]) { this.sel = 0; this.show(); return; }
    this.who = Math.random(); this.take = true; this.sel = g.id; this.hooks.play(Object.assign(N.sides(g), { reel: g.id, night: true, g, period: R.PERIOD, clock: N.CLOCK, down: true, ends: g.po ? 0 : 1, goals: g.goals, old: h }));
  }
  mine(id) { const S = get(KEY), h = get(HALF); return !!this.S && !this.S.done[id] && !(N.known(S) && (S.done[id] || S.shut.includes(id))) && !(h && h.id === id && h.who && h.who !== this.who); }
  // At every whistle, and whenever the page may be gone in a moment
  keep(game, M, D) { if (this.take && this.S && !((get(KEY) || {}).done || {})[game.reel]) { this.take = false; drop(HALF); } if (this.mine(game.reel)) this.hold(game, M, D, { g: game.g }); }
  // It is decided. ot: 1 in overtime, 2 in a shootout
  over(game, us, them, ot) { const id = game.reel; if (!this.mine(id)) return; const S = get(KEY); if (N.known(S) && !this.loose) this.S = S; N.put(this.S, id, us, them, ot); this.save(); this.unkept = this.half = null; drop(HALF); if (this.loose) this.save(); /* what was begun took the room */ this.last = game.g; }

  // ---------- the page ----------
  open() { this.load(); this.show(); this.el.scrollTop = 0; this.tick(); } // read again: another window may have played one
  act(k, d) {
    if (k === 'exit') { this.pick = null; this.sel = 0; return this.hooks.exit(); } if (k === 'play') return this.play(+d.id); if (k === 'again') { this.tick(true); return this.show(); }
    if (k === 'team') { const i = this.pick.indexOf(d.v); i < 0 ? this.pick.push(d.v) : this.pick.splice(i, 1); const b = this.el.querySelector(`[data-v=${d.v}]`); b.classList.toggle('on', i < 0); b.setAttribute('aria-pressed', i < 0); this.el.querySelector('.gone').hidden = !this.lost; return; } // nothing moves under the finger
    if (k === 'teams') this.pick = this.S.mine.slice(); if (k === 'show') this.sel = +d.id; if (k === 'follow') this.follow(); this.show(); this.el.scrollTop = 0; this.tick();
  }
  // Whoever begins to follow a team in the middle of its ending gives that one up: nothing of the team is shown from now on
  follow() { const mine = this.pick.slice(); this.load(); this.S = this.S || N.create([]); const h = this.begun; this.S.mine = mine; if (h && h.g && this.hides(h.g)) { this.S.shut.push(h.id); this.unkept = null; drop(HALF); } this.save(); this.load(); this.pick = null; this.sel = 0; }
  get begun() { const h = get(HALF); return h && h.g ? h : this.unkept; } // also one that a damaged save knows nothing of
  get lost() { const h = this.begun; return !!h && !!this.pick && (this.pick.includes(h.g.h) || this.pick.includes(h.g.w)); }
  show() {
    this.el.hidden = false; if (!this.S && !this.pick) this.pick = []; this.drawn = N.last(this.now); const html = this.pick ? this.teams() : this.night();
    if (html !== this.was || !this.el.firstChild) { this.was = html; const y = this.el.scrollTop; this.el.innerHTML = html; this.el.scrollTop = y; } if (this.pick) this.was = ''; /* what was tapped there is not in it */
  }
  teams() {
    return `<header class="plain"><div><h2>Teams you follow</h2></div>${CROSS}</header><main><p>Their games never show up here, so nothing you still want to watch is given away.</p><div class="clubs">${TEAMS.map(c => { const on = this.pick.includes(c.k); return `<button data-do="team" data-v="${c.k}" aria-pressed="${on}"${on ? ' class="on"' : ''}>${shirt(c.k)}${esc(c.name)}</button>`; }).join('')}</div><div class="foot"><p class="gone" role="status"${this.lost ? '' : ' hidden'}>The ending you have begun will be gone.</p><button class="big" data-do="follow">Done</button></div></main>`;
  }
  night() {
    const v = this.at, h = this.half, S = this.S, old = this.last && S.done[this.last.id] && !this.hides(this.last) ? this.last : null /* finished days later: its night is no longer here */, all = v.games, sel = all.find(g => g.id === this.sel) || (old && old.id === this.sel ? old : null), g = h ? sel && S.done[sel.id] ? sel : h.g : sel || all.find(g => !S.done[g.id]) || all[0], rest = [...(h ? [h.g] : []), ...all.filter(o => h ? S.done[o.id] : true)].filter(o => !g || o.id !== g.id), wait = !g && !v.none && !this.err;
    return `<header class="plain"><div><h2>Last night\u2019s NHL</h2></div>${CROSS}</header><main>${wait ? `<p role="status">${ASKING}</p>` : ''}${g ? this.card(g, h && h.id === g.id ? h : null) : ''}${v.none && !g ? `<div class="card hero"><p>${v.odd ? 'The game cannot read the NHL\u2019s results.' : 'No close endings lately.'}</p></div>` : ''}${this.said(!!g)}${S.n ? `<p class="tally"><b>${S.w} of ${S.n}</b> turned around</p>` : ''}${rest.length ? `<h4>More endings</h4><div class="ends">${rest.map(g => this.row(g)).join('')}</div>` : ''}<button class="ghost" data-do="teams">Teams you follow</button></main>`;
  }
  said() { const t = this.trouble; return t && this.asking ? `<div class="card" role="status"><p>${ASKING}</p></div>` : t ? `<div class="card" role="status"><p>${t}</p><button class="ghost" data-do="again">Try again</button></div>` : ''; }
  pair(g) { const t = N.us(g), k = [g.h, g.w]; return [k[t], k[1 - t]]; }
  // the ending up front: not played yet, begun, or played, with the real one beside it
  card(g, h) {
    const [a, b] = this.pair(g), t = N.us(g), r = this.S.done[g.id], date = g.d !== N.last(this.now) ? `<p>${new Date(Date.parse(g.d)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}</p>` : '', sc = h ? h.sc : [g.sc[t], g.sc[1 - t]];
    if (r) return `<div class="card hero">${date}${this.both(g, r)}<h3>${r[0] > r[1] ? 'Turned around' : 'Not this time'}</h3>${g.recap ? `<a class="ghost" href="${N.NHL}${esc(g.recap)}" target="_blank" rel="noopener noreferrer">Watch the real one on nhl.com</a>` : ''}</div>`;
    return `<div class="card hero">${date}<div class="meet">${shirt(a)}${shirt(b)}</div><h3>${esc(N.club(a))}</h3><p>${dash(...sc)} ${t ? 'at' : 'against'} the ${esc(N.club(b))}, <span>${h ? this.left(h) : '10:00 left'}.</span> In real life they lost.</p><button class="big" data-do="play" data-id="${g.id}">${h ? 'Go on' : GO(N.lead(g))}</button>${g.goals.length ? `<ul class="res so">${g.goals.map(q => `<li><span>${q.t === t ? this.scorer(q) : ''}</span><b>${time(q)}</b><span>${q.t === t ? '' : this.scorer(q)}</span></li>`).join('')}</ul>` : ''}</div>`;
  }
  left(h) { if (h.marks) return 'in the shootout'; if (h.per > 3) return 'in overtime'; const s = 1200 - R.real(R.THIRD, h.clk, 3); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} left`; }
  scorer(q) { return `${q.n === '' ? '' : +q.n + ' '}${esc(q.who)}${['pp', 'sh', 'en'].filter(k => q.k.includes(k)).map(k => ` <abbr title="${{ pp: 'Power play', sh: 'Shorthanded', en: 'Empty net' }[k]} goal">${k.toUpperCase()}</abbr>`).join('')}`; }
  both(g, r) { const [a, b] = this.pair(g), t = N.us(g), OT = ['', 'OT', 'SO'], late = r[2] || g.ot, box = (x, y, o, w) => `<div><b>${dash(x, y)}</b><span>${w}</span>${late ? `<span>${OT[o] || '\u00a0'}</span>` : ''}</div>`; return `<div class="both">${shirt(a)}${box(r[0], r[1], r[2], 'With you')}${box(g.end[t], g.end[1 - t], g.ot, 'Really')}${shirt(b)}</div>`; }
  row(g) { const [a, b] = this.pair(g), t = N.us(g), h = this.half && this.half.id === g.id ? this.half : null, r = this.S.done[g.id] || h && h.sc; return `<button data-do="show" data-id="${g.id}" aria-label="${esc(N.club(a))} and ${esc(N.club(b))}">${shirt(a)}<b>${r ? dash(r[0], r[1]) : dash(g.sc[t], g.sc[1 - t])}</b>${shirt(b)}<span>${h ? 'Not finished' : r ? r[0] > r[1] ? 'Won' : 'Lost' : KIND[N.lead(g)]}</span></button>`; }
}
root.HockeyLastNight = Night;
})(window);
