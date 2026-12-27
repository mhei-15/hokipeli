// The manager side: choosing a club, the next game, table, lines and players, and keeping the season saved.
(function (root) {
'use strict';
const L = root.HockeyLeague, Look = root.HockeyLook, esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), KEY = 'kaukalo.season';
const lum = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11) / 255; };

class Office {
  // hooks: play(opponentGame), theme(club), open() shows these screens, exit(), playing(), changed() when another save has come from the store
  constructor(el, hooks) {
    this.el = el; this.hooks = hooks; this.S = null; this.tab = 'next'; this.pick = this.man = null; this.edit = false; this.doc = null; this.status = '';
    try { const v = JSON.parse(localStorage.getItem(KEY)); if (L.known(v)) this.S = L.unpack(v); } catch (e) { }
    el.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) this.act(b.dataset.do, b.dataset); });
    el.addEventListener('change', e => { const i = e.target.closest('input[data-name]'); if (i) this.rename(i.dataset.name, i.value); });
    this.connect();
  }
  // The season lives in the viewer's own private spot in the artifact's database, with a copy in this browser.
  async connect() {
    try {
      if (!root.claude || !root.claude.use) return; const [db, user] = await Promise.all([root.claude.use('db'), root.claude.use('user')]); if (!db || !user) return;
      const id = await user.id(); if (!id) return; const doc = db.doc('data/users/' + id + '/season'), snap = await doc.get(); if (snap.metadata && snap.metadata.fromCache && !snap.exists) return;
      const far = snap.exists ? JSON.parse(snap.data().json) : null; if (far && !L.known(far)) return; // saved by a newer version of the game: leave it alone
      while (this.hooks.playing && this.hooks.playing()) await new Promise(r => setTimeout(r, 1000)); // never swap the season under a running game
      this.doc = doc; const S = this.S, d = far ? (S ? ahead(far) - ahead(S) || (far.at || 0) - (S.at || 0) : 1) : -1; // the season that got further is the real one
      if (d > 0) { this.S = L.unpack(far); this.local(); this.hooks.changed && this.hooks.changed(); if (!this.el.hidden) this.show(); } else if (S && d < 0) this.push();
    } catch (e) { }
  }
  local() { try { localStorage.setItem(KEY, JSON.stringify(L.pack(this.S))); } catch (e) { } }
  save() { this.S.at = Date.now(); this.local(); this.push(); }
  async push() { if (!this.doc) return; this.dirty = true; if (this.busy) return; this.busy = true; while (this.dirty) { this.dirty = false; try { await this.doc.set({ json: JSON.stringify(L.pack(this.S)), at: this.S.at || 0 }); } catch (e) { break; } } this.busy = false; }

  get club() { return this.S && this.S.clubs[this.S.my]; }
  start(i) { this.S = L.create(i, Date.now() % 1e9); this.tab = 'next'; this.man = null; this.save(); this.hooks.theme(L.def(this.club)); this.show(); this.el.scrollTop = 0; }

  // The person's game as the match engine wants it: always playing up the screen in the club's own colours
  match() { const g = L.next(this.S); if (!g) return null; const S = this.S, home = g[0] === S.my, op = home ? g[1] : g[0]; return { g, home, teams: [L.def(this.club), L.def(S.clubs[op], true)], crest: L.def(S.clubs[g[0]]) }; }
  result(m, M) {
    const [a, b] = M.teams, ot = M.period > 3 ? 1 : 0, r = m.home ? [m.g[0], m.g[1], a.score, b.score, ot] : [m.g[0], m.g[1], b.score, a.score, ot], op = m.home ? m.g[1] : m.g[0];
    L.advance(this.S, r, M.goals.map(g => ({ club: g.team ? op : this.S.my, who: g.who.id, as: g.as.map(x => x.id), en: g.en }))); this.tab = 'next'; this.save();
  }

  act(k, d) {
    const S = this.S, from = this.tab; if (k === 'start') return this.start(+d.i); if (k === 'exit') { this.man = null; return this.hooks.exit(); }
    if (k === 'tab') { this.tab = d.t; this.pick = null; this.want = null; this.msg = ''; this.edit = false; this.man = null; }
    if (k === 'year') this.year = this.year === +d.y ? null : +d.y;
    if (k === 'man') { if (this.man === null) this.from = this.el.scrollTop; this.man = +d.id; } if (k === 'back') { this.man = null; this.show(-1); this.el.scrollTop = this.from || 0; return; }
    if (k === 'play') return this.hooks.play(this.match());
    if (k === 'sim') { L.advance(S, null, null); this.save(); }
    if (k === 'next') { L.rollover(S); this.save(); }
    if (k === 'auto') { L.auto(this.club); this.pick = null; this.save(); }
    if (k === 'tac') { this.club.tac = +d.v; this.save(); }
    if (k === 'want') { this.want = this.want === +d.id ? null : +d.id; this.msg = ''; }
    if (k === 'swap') { const a = S.fa.find(p => p.id === this.want), b = L.by(this.club, +d.id), r = L.sign(S, this.club, this.want, +d.id); if (!r) { this.msg = `${a.name} signs. ${b.name} leaves the club.`; this.want = null; this.save(); } }
    if (k === 'edit') this.edit = !this.edit;
    if (k === 'quit') this.sure = true; if (k === 'keep') this.sure = false; if (k === 'wipe') { this.S = null; this.sure = false; try { localStorage.removeItem(KEY); } catch (e) { } if (this.doc) this.doc.delete().catch(() => { }); }
    if (k === 'move') { this.move = !this.move; this.said = this.text = ''; this.out = false; }
    if (k === 'copy') return this.copy();
    if (k === 'load') this.load(this.el.querySelector('#paste').value);
    if (k === 'slot') this.swap(+d.id);
    const y = this.el.scrollTop, was = this.pucks(); this.show(k === 'man' ? 1 : k === 'tab' ? TABS.findIndex(t => t[0] === d.t) - TABS.findIndex(t => t[0] === from) : 0); this.slide(was); this.el.scrollTop = /^(tab|want|swap|next|sim|man|edit)$/.test(k) ? 0 : y;
  }
  // A season as text, to carry between places that do not share a save: the artifact, the web page, the app on the home screen
  copy() {
    const done = ok => { this.said = ok ? 'Copied. Now paste it where you want to play.' : 'Copying was blocked. Hold a finger on the text below and copy all of it.'; this.out = !ok; this.show(); if (!ok) { const t = this.el.querySelector('#out'); t.focus(); t.select(); } };
    try { navigator.clipboard.writeText(this.words()).then(() => done(true), () => done(false)); } catch (e) { done(false); }
  }
  words() { return JSON.stringify(L.pack(this.S)); }
  load(text) {
    let S; this.text = text; this.out = false;
    try { S = JSON.parse(text.trim()); if (!L.known(S) || !S.clubs[S.my]) throw 0; S = L.unpack(S); L.table(S); L.next(S); for (const c of S.clubs) L.def(c); if (S.champ !== null && !S.clubs[S.champ] || S.po && !Array.isArray(S.po.seeds)) throw 0; const was = this.S; this.S = S; try { this.front(); this.next(L.table(S)); } finally { this.S = was; } /* what cannot be shown is not taken */ } catch (e) { this.said = 'That is not a whole saved season. Copy it again and paste all of it.'; return; }
    this.S = S; this.move = false; this.text = this.said = ''; this.tab = 'next'; this.pick = this.want = this.man = null; this.sure = false; this.save(); this.hooks.theme(L.def(this.club));
  }
  mover() {
    if (!this.move) return `<button class="ghost" data-do="move">${this.S ? 'Back up or move this season' : 'Bring a season from elsewhere'}</button>`;
    return `<div class="card">${this.said ? `<p role="status"><strong>${this.said}</strong></p>` : ''}${this.S ? `<h4 style="margin-top:0">Take this season along</h4><p>Copy it, then paste it into the game somewhere else, or into a note as a backup.</p>${this.out ? `<textarea id="out" readonly aria-label="Your season as text">${esc(this.words())}</textarea>` : ''}<button class="big" data-do="copy">Copy season</button><h4>Bring a season in</h4><p>This replaces your season with ${esc(this.club.name)} here.</p>` : '<h4 style="margin-top:0">Bring a season in</h4><p>Where you play now, open the season and tap “Back up or move this season”. Copy it and paste it here.</p>'}<textarea id="paste" placeholder="Paste the season here" aria-label="Paste a season here" autocapitalize="off" autocorrect="off" spellcheck="false">${esc(this.text || '')}</textarea><div class="row"><button data-do="move">Close</button><button data-do="load">${this.S ? 'Replace my season' : 'Load season'}</button></div></div>`;
  }
  swap(id) {
    const c = this.club; if (this.pick === null) { this.pick = id; return; } if (this.pick === id) { this.pick = null; return; }
    const a = L.by(c, this.pick), b = L.by(c, id); if (L.group(a) !== L.group(b)) { this.pick = id; return; } if (a.pos === 'G') { c.gk = c.gk === a.id ? b.id : a.id; this.pick = null; this.save(); return; }
    for (const l of [...c.lines, ...c.pairs]) for (let i = 0; i < l.length; i++) l[i] = l[i] === a.id ? b.id : l[i] === b.id ? a.id : l[i]; this.pick = null; this.save();
  }
  rename(what, v) { v = v.trim().slice(0, 18); if (!v) return this.show(); const c = this.club; if (what === 'club') { c.name = v; c.short = v.slice(0, 3).toUpperCase(); this.hooks.theme(L.def(c)); } else { const p = L.by(c, +what); if (p) L.rename(this.S, p, v); } this.save(); this.show(); }

  // the black puck on what is chosen: where it is now, and off from there to where it is after the screen has been written anew
  pucks() { return ['nav', '.tac'].map(q => Look.at(this.el.querySelector(q))); }
  slide(was) { ['nav', '.tac'].forEach((q, i) => Look.slide(this.el.querySelector(q), was[i])); }

  // his own series is won, and others are still being played
  get through() { const S = this.S, s = S.po && S.po.series.find(s => s.t.includes(S.my)); return !!s && s.w[s.t.indexOf(S.my)] >= L.WINS; }

  // ---------- on the front page (front.js) ----------
  // say: the line on top, html: what is seen of it, label and go: the button. The next game, or what stands between him and it
  front() {
    const S = this.S, open = () => this.hooks.open(), shirt = i => Look.sweater(L.CLUBS[S.clubs[i].kit].kit, S.clubs[i].short); if (!S) return { say: '17 clubs, 16 games, then the playoffs.', html: `<div class="rack">${L.CLUBS.slice(0, 5).map(c => Look.sweater(c.kit, c.short)).join('')}</div>`, label: 'Start a season', go: open };
    if (S.champ !== null) return { say: `${esc(S.clubs[S.champ].name)} are the champions of season ${+S.year}.`, html: `<div class="meet cup">${shirt(S.champ)}</div>`, label: `On to season ${S.year + 1}`, go: open };
    const g = L.next(S); if (!g && this.through) return { say: 'You won your series. The others play on.', html: `<div class="meet cup">${shirt(S.my)}</div>`, label: 'See the playoffs', go: open }; if (!g) return { say: `${S.po.seeds.includes(S.my) ? 'You are out.' : 'You missed the playoffs.'} They go on without you.`, html: `<div class="meet cup">${shirt(S.my)}</div>`, label: 'See the playoffs', go: open };
    const home = g[0] === S.my, op = home ? g[1] : g[0], ser = S.po && S.po.series.find(s => s.t.includes(S.my)), k = ser && ser.t.indexOf(S.my), when = S.po ? `${ROUND[S.po.round]}, ${+ser.w[k]}–${+ser.w[1 - k]}` : `Game ${L.table(S).find(x => x.i === S.my).gp + 1} of ${S.days.length - 1}`;
    return { say: `${when}, ${home ? 'at home against' : 'away against'} ${esc(S.clubs[op].name)}`, html: `<div class="meet">${shirt(S.my)}${shirt(op)}</div>`, label: 'Play', go: () => this.hooks.play(this.match()) };
  }

  // ---------- screens ----------
  // way: a new page comes in, from the right (1) or from the left (-1); 0: the same page again
  show(way = 0) { this.el.hidden = false; if (!this.S) { this.el.innerHTML = this.choose(); return; } try { this.page(way); } catch (e) { this.el.innerHTML = this.broken(); } }
  page(way) {
    const c = this.club, t = L.table(this.S), me = t.findIndex(x => x.i === this.S.my), r = t[me];
    this.el.innerHTML = `<header><div><h2>${esc(c.name)}</h2><p>Season ${+this.S.year}, ${r.gp ? `${ord(me + 1)} place, ${r.pts} points` : 'opening night'}</p></div><button data-do="exit" class="x" aria-label="Back to menu"><svg width="18" height="18" viewBox="0 0 18 18"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button></header>
<nav>${TABS.map(([k, n]) => `<button data-do="tab" data-t="${k}" aria-pressed="${this.tab === k}">${n}</button>`).join('')}</nav><main${way ? ` class="new" style="--way:${way > 0 ? 12 : -12}px"` : ''}>${this.man !== null && L.find(this.S, this.man) ? this.card(L.find(this.S, this.man)) : this[this.tab](t)}</main>`;
  }
  // a damaged save: nothing to be seen of it, but a way out and a way to begin again
  broken() { return `<header class="plain"><div><h2>Season</h2></div><button data-do="exit" class="x" aria-label="Back to menu"><svg width="18" height="18" viewBox="0 0 18 18"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button></header><main><div class="card"><p>This season is damaged and cannot be opened.</p>${this.sure ? '<p>This deletes it for good.</p><div class="row"><button data-do="keep">Keep it</button><button data-do="wipe">Delete and pick a new club</button></div>' : '<button class="ghost" data-do="quit">Start over with another club</button>'}</div></main>`; }
  choose() { return `<header class="plain"><div><h2>Pick your club</h2><p>Liiga 2026–27: 16 games, then playoffs for the top eight.</p></div><button data-do="exit" class="x" aria-label="Back to menu"><svg width="18" height="18" viewBox="0 0 18 18"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button></header><main><div class="clubs">${L.CLUBS.map((c, i) => `<button data-do="start" data-i="${i}">${Look.sweater(c.kit, c.short)}${esc(c.name)}</button>`).join('')}</div><p>Line-ups are from December 2026. Ratings are this game’s own estimates from this season’s numbers.</p>${this.mover()}</main>`; }

  next(t) {
    const S = this.S, g = L.next(S), nm = i => esc(S.clubs[i].name), shirt = i => Look.sweater(L.CLUBS[S.clubs[i].kit].kit, S.clubs[i].short), row = r => `<li class="${r[0] === S.my || r[1] === S.my ? 'me' : ''}"><span>${nm(r[0])}</span><b>${r[2]}–${r[3]}${r[4] ? ' OT' : ''}</b><span>${nm(r[1])}</span></li>`; let h = '';
    if (S.champ !== null) { const mine = S.champ === S.my; h += `<div class="card hero"><div class="meet cup">${shirt(S.champ)}</div><h3>${mine ? 'Champions!' : nm(S.champ) + ' are champions'}</h3><p>${mine ? `${nm(S.my)} win the title in season ${S.year}.` : 'There is always next season.'}</p><button class="big" data-do="next">Start season ${S.year + 1}</button></div>`; }
    else if (g) {
      const home = g[0] === S.my, op = home ? g[1] : g[0], o = t.findIndex(x => x.i === op), ser = S.po && S.po.series.find(s => s.t.includes(S.my));
      h += `<div class="card hero"><p>${S.po ? ROUND[S.po.round] + `, series ${ser.w[ser.t.indexOf(S.my)]}–${ser.w[1 - ser.t.indexOf(S.my)]}, first to ${L.WINS}` : `Game ${t[t.findIndex(x => x.i === S.my)].gp + 1} of ${S.days.length - 1}, ${home ? 'home' : 'away'}`}</p><div class="meet">${shirt(S.my)}${shirt(op)}</div><h3>${nm(op)}</h3>${t[o].gp ? `<p>${S.po ? 'Finished' : 'Now'} ${ord(o + 1)}${t[o].form.length ? `, ${t[o].w + t[o].otw} wins and ${t[o].l + t[o].otl} losses` : ''}</p>` : ''}<button class="big" data-do="play">Play</button><button class="ghost" data-do="sim">Skip it and simulate</button></div>`;
    } else h += `<div class="card hero"><h3>${this.through ? 'Series won' : S.po && S.po.seeds.includes(S.my) ? 'Knocked out' : 'Season over'}</h3><p>${this.through ? 'The others play on. Then comes the next round.' : 'The playoffs go on without you.'}</p><button class="big" data-do="sim">Play out the round</button></div>`;
    if (S.po) h += `<h4>${['', 'Quarter-finals', 'Semi-finals', 'Final'][S.po.round]}</h4><ul class="res">${S.po.series.map(s => `<li class="${s.t.includes(S.my) ? 'me' : ''}"><span>${nm(s.t[0])}</span><b>${s.w[0]}–${s.w[1]}</b><span>${nm(s.t[1])}</span></li>`).join('')}</ul>`;
    if (S.aw && S.aw.length && (S.champ !== null || S.po && S.po.round === 1)) h += `<h4>Awards, season ${S.year}</h4>${this.prizes(S.aw)}`;
    if (S.news && S.news.length && S.day === 0) h += `<h4>Over the summer</h4>${S.news.slice(0, 5).map(n => `<p>${esc(n)}</p>`).join('')}`;
    const last = S.po ? S.po.series.flatMap(s => s.g.slice(-1)) : S.res.slice(-8); if (last.length) h += `<h4>Last round</h4><ul class="res">${last.map(row).join('')}</ul>`;
    return h + this.mover() + (this.sure ? `<div class="card"><p>This deletes the whole season for good.</p><div class="row"><button data-do="keep">Keep it</button><button data-do="wipe">Delete and pick a new club</button></div></div>` : `<button class="ghost" data-do="quit">Start over with another club</button>`);
  }

  table(t) { return `<table class="tbl"><thead><tr><th></th><th>GP</th><th>W</th><th>OT</th><th>L</th><th>Goals</th><th>Pts</th></tr></thead><tbody>${t.map((r, i) => `<tr class="${r.i === this.S.my ? 'me' : ''}${i === 7 ? ' cut' : ''}"><td>${i + 1} ${esc(r.name)}</td><td>${r.gp}</td><td>${r.w}</td><td>${r.otw}–${r.otl}</td><td>${r.l}</td><td>${r.gf}–${r.ga}</td><td><b>${r.pts}</b></td></tr>`).join('')}</tbody></table><p class="note">Three points for a win, two in overtime, one for an overtime loss. The top eight make the playoffs. OT shows overtime wins and losses.</p>${this.leaders()}`; }
  // Somebody's name, to tap for his career. Whoever has left the league is only a name
  name(id, n, more) { const w = `<u>${esc(n)}</u>` + (more ? `<small>${esc(more)}</small>` : ''); return L.find(this.S, id) ? `<button class="man" data-do="man" data-id="${+id}">${w}</button>` : `<span class="gone">${w}</span>`; }
  stats(rows, gk, first) { const H = gk ? ['GP', 'W', 'Avg', 'SO'] : ['GP', 'G', 'A', 'Pts'], N = n => gk ? [n[0], n[3], n[0] ? L.avg(n).toFixed(2) : '–', n[5]] : [n[0], n[1], n[2], `<b>${n[1] + n[2]}</b>`]; return `<table class="tbl"><thead><tr><th>${first || ''}</th>${H.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(([who, n, c]) => `<tr class="${c || ''}"><td>${who}</td>${N(n).map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`; }
  leaders() {
    const S = this.S, E = L.everyone(S).map(x => ({ ...x, h: L.halves(x.p) })), row = i => x => [this.name(x.p.id, x.p.name, S.clubs[x.c].name), x.h[i], x.c === S.my ? 'me' : ''];
    const sk = i => E.filter(x => x.p.pos !== 'G' && x.h[i][1] + x.h[i][2] > 0).sort((a, b) => b.h[i][1] + b.h[i][2] - a.h[i][1] - a.h[i][2] || b.h[i][1] - a.h[i][1]).slice(0, 8).map(row(i)), most = Math.max(...E.map(x => x.h[0][0] || 0)), gk = E.filter(x => x.p.pos === 'G' && x.h[0][0] && x.h[0][0] * 2 >= most).sort((a, b) => L.avg(a.h[0]) - L.avg(b.h[0]) || b.h[0][3] - a.h[0][3]).slice(0, 5).map(row(0)), P = S.po ? sk(1) : [], A = sk(0);
    return (P.length ? `<h4>Scoring in the playoffs</h4>${this.stats(P)}` : '') + (A.length ? `<h4>Scoring leaders</h4>${this.stats(A)}` : '') + (gk.length ? `<h4>Goalies</h4>${this.stats(gk, true)}<p class="note">${AVG}</p>` : '');
  }

  lines() {
    const c = this.club, on = new Set([...c.lines.flat(), ...c.pairs.flat()]), pk = this.pick !== null ? L.by(c, this.pick) : null;
    const card = id => { const p = L.by(c, id), off = pk && L.group(pk) !== L.group(p); return `<button class="pl${this.pick === id ? ' on' : ''}${off ? ' off' : ''}" data-do="slot" data-id="${id}"><b>${L.overall(p)}</b><strong>${esc(p.name)}</strong><span>${p.pos === 'G' ? (id === c.gk ? 'Starts' : 'Backup') : p.pos + ' ' + p.style.toLowerCase()}, ${p.left ? 'left' : 'right'}</span></button>`; };
    const unit = (ids, n) => { const x = L.chem(c, ids), v = Math.round(x.v); return `<section class="unit"><h4>${n}<span class="chem" aria-label="Chemistry ${v} of 4">${[0, 1, 2, 3].map(i => `<i class="${i < v ? 'f' : ''}"></i>`).join('')}</span></h4><div class="ps n${ids.length}">${ids.map(card).join('')}</div><p class="note">${esc(x.why.join(', '))}</p></section>`; };
    return `<p>${pk ? `Now tap who ${esc(pk.name)} should trade places with.` : 'Tap two players to swap them. The dots show chemistry: better chemistry means cleaner passes and quicker support.'}</p>${c.lines.map((l, i) => unit(l, ['First line', 'Second line', 'Third line'][i])).join('')}${c.pairs.map((l, i) => unit(l, ['First pair', 'Second pair', 'Third pair'][i])).join('')}<section class="unit"><h4>Goalies</h4><div class="ps n2">${c.ros.filter(p => p.pos === 'G').sort((a, b) => (b.id === c.gk) - (a.id === c.gk)).map(p => card(p.id)).join('')}</div></section><section class="unit"><h4>Not playing</h4><div class="ps n3">${c.ros.filter(p => p.pos !== 'G' && !on.has(p.id)).map(p => card(p.id)).join('')}</div></section><button class="ghost" data-do="auto">Let the coach pick</button><h4>How you start games</h4><div class="tac">${['Protect', 'Balanced', 'Press'].map((n, i) => `<button data-do="tac" data-v="${i}" aria-pressed="${L.def(c).tac === i}">${n}</button>`).join('')}</div><p class="note">${['One man goes in, the rest wait in the middle and keep the way to the net closed. Fewer goals at both ends.', 'One man on the puck, the next two close the wall and the middle.', 'Two men hunt the puck all over the ice and force bad passes. You win it back closer to their net, but your lines tire faster and there is more room behind them.'][L.def(c).tac]} The nearer the end, the more the score decides instead: behind, everybody hunts the puck, ahead, they keep men back.</p><p class="note">The first line and pair play the power play. The third line kills penalties.</p>`;
  }

  market() {
    const S = this.S, c = this.club, bill = L.bill(c), room = Math.round((S.cap - bill) * 10) / 10, M = v => v.toFixed(1), info = p => `${p.pos === 'G' ? 'Goalie' : `${p.pos}, ${p.style.toLowerCase()}`}, ${p.age}`; if (S.po) return '<p>The market is closed during the playoffs. It opens again when the next season starts.</p>';
    const row = (p, btn) => `<li><b>${L.overall(p)}</b><div><strong>${this.name(p.id, p.name)}</strong><span>${info(p)}</span></div><em>${M(L.wage(p))} M€</em>${btn}</li>`, w = S.fa.find(p => p.id === this.want);
    let h = `<div class="cap"><span>Wages ${M(bill)} of ${M(S.cap)} M€</span><i><u style="width:${Math.min(100, bill / S.cap * 100)}%"></u></i></div>${this.msg ? `<p><strong>${esc(this.msg)}</strong></p>` : ''}`;
    if (w) { const own = c.ros.filter(p => L.group(p) === L.group(w)).sort((a, b) => L.overall(a) - L.overall(b)); h += `<div class="card"><h4 style="margin-top:0">Who makes room for ${esc(w.name)}?</h4><ul class="mk">${row(w, '<button data-do="want" data-id="' + w.id + '">Cancel</button>')}</ul></div><ul class="mk">${own.map(p => { const ok = L.wage(w) <= L.wage(p) || bill - L.wage(p) + L.wage(w) <= S.cap + 0.01; return row(p, `<button data-do="swap" data-id="${p.id}" ${ok ? '' : 'disabled'}>${ok ? 'Swap' : 'Too dear'}</button>`); }).join('')}</ul>`; return h; }
    return h + `<p>${room > 0 ? `You have ${M(room)} M€ to spend.` : 'You are at the wage limit, so a new player has to cost no more than the one he replaces.'} The list changes every summer.</p><ul class="mk">${S.fa.slice().sort((a, b) => L.overall(b) - L.overall(a)).map(p => row(p, `<button data-do="want" data-id="${p.id}">Sign</button>`)).join('')}</ul>`;
  }

  players() {
    const c = this.club, S = this.S, E = this.edit, R = c.ros.map(p => ({ p, h: L.halves(p) })), job = p => p.pos === 'G' ? 'Goalie' : `${p.pos}, ${p.style.toLowerCase()}`, pts = n => (n[1] || 0) + (n[2] || 0);
    if (E) return `<label class="nm">Club name<input id="cn" data-name="club" value="${esc(c.name)}" maxlength="18"></label>${c.ros.slice().sort((a, b) => a.num - b.num).map(p => `<label class="nm">${p.num}, ${job(p)}<input id="p${p.id}" data-name="${p.id}" value="${esc(p.name)}" maxlength="18"></label>`).join('')}<button class="ghost" data-do="edit">Done</button>`;
    const part = i => { const A = R.filter(x => !i || x.h[i].length), row = x => [this.name(x.p.id, `${x.p.num} ${x.p.name}`, `${job(x.p)}, ${x.p.age}, rated ${L.overall(x.p)}`), x.h[i]], sk = A.filter(x => x.p.pos !== 'G').sort((a, b) => pts(b.h[i]) - pts(a.h[i]) || L.overall(b.p) - L.overall(a.p)), gk = A.filter(x => x.p.pos === 'G').sort((a, b) => b.h[i][0] - a.h[i][0]); return this.stats(sk.map(row), false) + this.stats(gk.map(row), true); }, po = S.po && R.some(x => x.h[1].length);
    return `<p>Tap a player for his career.</p>${po ? `<h4>Playoffs</h4>${part(1)}<h4>Regular season</h4>` : ''}${part(0)}<p class="note">${AVG}</p><button class="ghost" data-do="edit">Rename club and players</button>`;
  }

  // ---------- awards and careers ----------
  prizes(A) { return `<ul class="aw">${A.map(a => `<li class="${a.c === this.S.my ? 'me' : ''}"><span>${AWARD[a.k]}</span><div>${this.name(a.id, a.n, this.S.clubs[a.c].name)}<em>${esc(a.t)}</em></div></li>`).join('')}</ul>`; }
  awards(t) {
    const S = this.S, nm = i => esc(S.clubs[i].name), far = Math.min(...t.map(x => x.gp)); let h = '';
    if (S.champ === null) h += S.aw ? `<h4>Season ${S.year}</h4>${this.prizes(S.aw)}<p class="note">The best man of the playoffs is named when they are over.</p>` : S.po ? `<p>Season ${S.year} was in its playoffs before the game had awards. The first ones come next season.</p>` : far < 3 ? '<p>After three rounds this page shows who leads the race for each award. They are handed out when the regular season ends.</p>' : `<h4>Leading the race</h4>${this.prizes(L.awards(S))}<p class="note">Handed out when the regular season ends.</p>`;
    // the last season in full, the others open at a tap
    const old = S.log.slice().reverse(), year = x => `<p>Champions: <strong>${nm(x.champ)}</strong>${x.champ !== S.my && x.me ? `<br>${nm(S.my)} finished ${ord(x.me)}${x.fell ? `, out in the ${['', 'quarter-finals', 'semi-finals', 'final'][x.fell]}` : ''}` : ''}</p>${x.aw && x.aw.length ? this.prizes(x.aw) : ''}`;
    const cups = old.filter(x => x.champ === S.my).length; if (cups) h += `<p class="cups">${nm(S.my)} have won ${cups === 1 ? 'one title' : cups + ' titles'} with you.</p>`;
    if (old.length) h += `<h4>Season ${+old[0].year}</h4>${year(old[0])}`;
    if (old.length > 1) h += `<h4>Earlier seasons</h4>${old.slice(1).map(x => { const on = this.year === x.year; return `<button class="yr" data-do="year" data-y="${+x.year}" aria-expanded="${on}"><span>Season ${+x.year}</span><span>${nm(x.champ)}</span><svg width="14" height="9" viewBox="0 0 14 9" aria-hidden="true"><path d="M1.5 1.5L7 7l5.5-5.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg></button>${on ? `<div class="card">${year(x)}</div>` : ''}`; }).join('')}`;
    const book = [['sp', 'Most points in a season', 1], ['sg', 'Most goals in a season', 1], ['cp', 'Most points in a career'], ['cg', 'Most goals in a career'], ['cw', 'Most wins by a goalie, career']].filter(b => S.rec[b[0]].length);
    if (book.length) h += `<h3 class="rec">Records</h3>${book.map(([k, n, one]) => `<h4>${n}</h4><table class="tbl"><tbody>${S.rec[k].map(e => `<tr class="${e[2] === S.my ? 'me' : ''}"><td>${this.name(e[0], e[1], S.clubs[e[2]].name + (one ? `, season ${e[4]}` : `, ${e[4]} season${e[4] === 1 ? '' : 's'}`))}</td><td><b>${+e[3]}</b></td></tr>`).join('')}</tbody></table>`).join('')}<p class="note">Regular season only, counted from season ${+S.from}. A season goes into the books when its champion is known.</p>`;
    return h;
  }
  card(p) {
    const S = this.S, C = L.career(S, p), gk = p.pos === 'G', part = (i, tot) => { const R = C.rows.filter(r => r[i].length && r[i][0]).reverse(); return this.stats(R.map(r => [`Season ${+r[0]}<small>${esc(S.clubs[r[1]].name)}</small>`, r[i]]).concat(R.length > 1 ? [['Career', tot, 'sum']] : []), gk); };
    return `<button class="ghost bk" data-do="back">Back</button><h3>${esc(p.name)}</h3><p>${C.at < 0 ? 'Free agent' : `Number ${+p.num}, ${esc(S.clubs[C.at].name)}`}<br>${gk ? 'Goalie' : `${{ C: 'Centre', W: 'Winger', D: 'Defenceman' }[p.pos]}, ${esc(p.style.toLowerCase())}`}, ${p.left ? 'left' : 'right'}-handed, ${+p.age} years old<br>Rated ${L.overall(p)}, wage ${L.wage(p).toFixed(1)} M€</p>${C.won.length ? `<h4>Awards</h4><ul class="aw">${C.won.slice().reverse().map(a => `<li><span>Season ${+a.year}</span><div>${AWARD[a.k]}</div></li>`).join('')}</ul>` : ''}${C.rows.length ? `<h4>Regular season</h4>${part(2, C.total[0])}${C.total[1][0] ? `<h4>Playoffs</h4>${part(3, C.total[1])}` : ''}` : S.year < S.from ? '' : '<p>No games yet.</p>'}<p class="note">${gk ? AVG + ' ' : ''}${S.year < S.from ? 'Careers start with' : 'Counted from'} season ${+S.from} of this game. What he did before that is not included.</p>`;
  }
}
const ahead = S => S.year * 1000 + S.day * 10 + (S.po ? 200 + S.po.series.reduce((n, x) => n + x.w[0] + x.w[1], 0) + S.po.round * 50 : 0) + (S.champ !== null ? 500 : 0); // how far a season has got
const TABS = [['next', 'Game'], ['lines', 'Lines'], ['table', 'Table'], ['players', 'Players'], ['market', 'Market'], ['awards', 'Awards']];
const ROUND = ['', 'Quarter-final', 'Semi-final', 'Final'], AWARD = { mvp: 'Player of the season', pts: 'Most points', goals: 'Most goals', gk: 'Best goalie', d: 'Best defenceman', young: `Best young player, ${L.YOUNG} or under`, po: 'Best man of the playoffs' }, AVG = 'Avg is goals against per game, SO is shutouts.';
const ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
Office.lum = lum; root.HockeyOffice = Office;
})(window);
