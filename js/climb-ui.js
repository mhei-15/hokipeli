// The screens of the career (rules and tables: climb.js), and keeping it saved, apart from the season. The way is: get ready (shop, team, ladder), choose a game, play. It opens on getting ready, or on what waits there for an answer
// (call()): a game that was not finished, what came of the last one, a star who wants to join, the game for the title. None of that has a clock. The clocks of those who ask for a game run on the page for choosing one, and nowhere else.
(function (root) {
'use strict';
const C = root.HockeyClimb, logos = () => root.HockeyLogos /* loaded after this */, Look = root.HockeyLook, Goods = root.HockeyGoods, KEY = 'kaukalo.career', NB = '\u00a0', esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const num = n => (n <= -0.5 ? '−' : '') + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+$)/g, NB), euro = n => num(n) + NB + '€', plus = n => (n >= 0.5 ? '+' : '') + num(n), way = n => n >= 0.5 ? 'up' : n <= -0.5 ? 'down' : '', many = (n, w) => num(n) + ' ' + w + (n === 1 ? '' : 's'), ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
const CROSS = '<button data-do="exit" class="x" aria-label="Back to menu"><svg width="18" height="18" viewBox="0 0 18 18"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button>';
const TABS = [['shop', 'Shop', 'the shop'], ['team', 'Team', 'your team'], ['ladder', 'Ladder', 'the ladder']], CALM = 450; // CALM: ms in which a new opponent cannot be tapped yet, as the finger was on its way to the one before; and in which a second tap on the same spot does nothing that COSTS money or a man, or goes on to another page, as it was meant for what was there before

// How long things take in the report after a game, in seconds: a rest between the ladder and the money, a row with an amount, one without, a line of news below; COUNT: how long an amount counts, the rest of its time it stands still
const REST = 0.6, ROW = 0.8, BARE = 0.55, NEWS = 0.9, COUNT = 0.45;
const STEP = 30 /* the height of a line of the ladder in the report, as in the styles */, clamp = v => Math.max(0, Math.min(1, v)), still = () => !!root.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
const digits = n => ['', 'six', 'long', 'vast', 'vast more'][Math.max(0, Math.min(4, String(Math.abs(Math.round(n))).length - 5))]; // from 100 000 on the money is written smaller, step by step, so that the place on the ladder stays in the middle of the board
const TOP = 999, badge = v => Look.badge(C.show(v)), ours = v => Look.badge(C.show(v, TOP)) /* the person's own team, which may be better than 99 */, rise = (a, b) => `<span class="rise">${ours(a)}<svg viewBox="0 0 10 14" role="img" aria-label="to"><path d="M2 2l6 5-6 5" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>${ours(b)}</span>`; // a rating never stands anywhere but in a badge: this one, or from one to the next
// What is heard when something new arrives: [sound, how loud, how fast]. grand: what is an event, rather than one more thing on the shelf
const SOUNDS = { sticks: ['clash', 0.7, 1], skates: ['stop', 0.6, 1], helmets: ['fall', 1.12, 0.8], pads: ['pad', 0.9, 0.9], coach: ['whistle', 0.3, 1], rink: ['horn', 0.3, 1] }, grand = (k, n) => k === 'rink' || n === C.GEAR[k].steps.length - 1;
const COSTS = /^(ask|again|call|choose|ready|tab|title|buy|borrow|repay|sign|room|noroom|refuse|free|stay|freed|lose|keep|wipe|gym|nogym|train|help|market|nomarket|man|noman|fetch|nofetch|hire|start|turn|anew|noanew|credits)$/, list = A => A.join(', ').replace(/, (?!.*, )/, ' and '), small = w => w[0].toLowerCase() + w.slice(1);
const WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six'], mins = t => ({ 60: '1', 120: '2', 150: '2½' })[C.TIERS[t].period], percent = n => n ? Math.round(C.GEAR.coach.share[n] * 100) + '%' : '', lasts = t => mins(t) + ' min periods';
// what a task asks for, in a sentence. who: the man it is about
const ASKS = { first: () => 'score the first goal', regular: () => 'win without overtime', shutout: () => 'win with a shutout', by: n => `win by ${WORD[n]} or more`, power: () => 'score on a power play',
  one: n => n > 1 ? `score ${WORD[n]} one-timers` : 'score a one-timer', goals: n => `score ${WORD[n]} goals`, man: (n, who) => 'a goal by ' + who };
// what a team of the NHL says when it is in town and wants a friendly, another one each time (FRIENDLY.says)
const TOWN = ['They are in town and want a morning skate.', 'They want to see what the local beer league is made of.', 'Their plane is late, and they are bored.', 'Their coach wants an easy win for once.', 'They heard that the sauna here is good.', 'Their own rink is taken by an ice show.'];
// the side of the card of whoever asks for a game: a ticket and a coin for the money at home, a sweater with a star for who may join away, and in beer league, where it only says when it begins, the moon or the sun
const SIDE = {
  home: '<svg viewBox="0 0 32 30" aria-hidden="true"><path d="M3 6.500L23 2.500L24 7.500A2.600 2.600 0 0 0 25 12.600L26 17.500L6 21.500L5 16.600A2.600 2.600 0 0 0 4 11.500Z" fill="#fff" stroke="#0d1e38" stroke-width="1.800" stroke-linejoin="round"/><path d="M9.500 8.500L18.500 6.700M10.300 12.300L19.300 10.500" stroke="#c8102e" stroke-width="2"/><circle cx="23" cy="21" r="7.500" fill="#1d7a43" stroke="#0d1e38" stroke-width="1.600"/><path d="M26.300 18.200A4 4 0 1 0 26.300 23.800M18 20H23.500M18 22.200H23" fill="none" stroke="#fff" stroke-width="1.500"/></svg>',
  away: '<svg viewBox="0 0 32 30" aria-hidden="true"><path d="M10 2Q15 5.500 20 2L25 4Q28 5.500 29 9L30 15L25 16.500L24 13V25H6V13L5 16.500L0.500 15L1 9Q2 5.500 5 4Z" fill="#ffc629" stroke="#0d1e38" stroke-width="1.600" stroke-linejoin="round"/><path d="M15 8L16.700 12L21 12.300L17.700 15.100L18.800 19.300L15 17L11.200 19.300L12.300 15.100L9 12.300L13.300 12Z" fill="#0d1e38"/><path d="M25 17V29M19 23H31" stroke="#0a4a9e" stroke-width="6.500"/><path d="M25 18V28M20 23H30" stroke="#fff" stroke-width="3.200"/></svg>',
  late: '<svg viewBox="0 0 32 30" aria-hidden="true"><path d="M20 3A12 12 0 1 0 28 20A10 10 0 0 1 20 3Z" fill="#f4eecb"/></svg>',
  early: '<svg viewBox="0 0 32 30" aria-hidden="true"><path d="M8 21A8 8 0 0 1 24 21Z" fill="#f39434"/><path d="M2 24.500H30M16 9V4M7 12.500L3.500 9M25 12.500L28.500 9" stroke="#f39434" stroke-width="2.600" stroke-linecap="round"/></svg>'
}, NO = 'Can’t<br>afford';
const RIDE = ['', 'Bus', 'Flight'], EXCUSE = [[], ['The bus was late.', 'Their ice was too cold.', 'The coffee on the bus was decaf.', 'Somebody had packed the wrong skates.', 'Their sauna was too good.'], ['The flight was late.', 'Their ice was too cold.', 'Your sticks went to another city.', 'The jet lag won it for them.', 'The hotel beds were too soft.']]; // away: how one gets there, and whose fault it was
// practice before a game: [what it is, how it goes against whom, its aim, and how the points for it are counted]
const GYM = { power: ['Power play', n => `Three attacks, five of yours on four of ${n}.`, 'Score at least once'], shootout: ['Shootout', n => `Three shots each against ${n}.`, 'Win it'], target: ['Target practice', () => 'Five passes, five shots at the part of the net that is lit.', `Get ${C.DRILLS.target.aim} points`, 'one for a hit, two for a one-timer'] };
// buying players: a sweater with a star, and what it costs
const DEAL = '<svg class="plan" viewBox="0 0 44 44" aria-hidden="true"><path d="M13 4Q19 8 25 4L31 6.500Q35 8 36 13L38 22L31 24V37H7V24L0.800 22L2.500 13Q3.500 8 7 6.500Z" fill="#0a489d" stroke="#0d1e38" stroke-width="2" stroke-linejoin="round"/><path d="M19 11L21.300 16.500L27.200 17L22.700 20.800L24.100 26.600L19 23.500L13.900 26.600L15.300 20.800L10.800 17L16.700 16.500Z" fill="#fff"/><path d="M25 29L30 23.500H43V38.500H30Z" fill="#fff" stroke="#0d1e38" stroke-width="2" stroke-linejoin="round"/><path d="M40 27.500A4.200 4.200 0 1 0 40 34.500M30.500 30H37M30.500 32.200H36.500" fill="none" stroke="#0d1e38" stroke-width="1.700"/></svg>';
const POS = { C: 'Centre', W: 'Wing', D: 'Defenceman', G: 'Goalie' };
const BOARD = '<svg class="plan" viewBox="4 6 112 112" aria-hidden="true"><path d="M8 20H112V96H8z" fill="#0d1e38"/><path d="M15 27H105V89H15z" fill="#fff"/><path d="M60 27V89" stroke="#c8102e" stroke-width="5"/><circle cx="33" cy="70" r="9" fill="none" stroke="#0a489d" stroke-width="6"/><path d="M80 63l15 15M95 63L80 78" stroke="#0d1e38" stroke-width="6" stroke-linecap="round"/><path d="M39 58Q52 34 82 43" fill="none" stroke="#0a489d" stroke-width="5" stroke-dasharray="9 7"/><path d="M80 34L95 46L77 53z" fill="#0a489d"/><path d="M42 96H78V104H42z" fill="#0d1e38"/></svg>'; // practice: the coach's board
// The loan shark: our own drawing, and what he has to say, one line after the other
const HAI = '<svg class="hai" viewBox="0 0 120 120" aria-hidden="true"><path d="M8 120Q12 88 40 84H80Q108 88 112 120z" fill="#1b2638"/><path d="M46 84L60 102L74 84L70 78H50z" fill="#fff"/><path d="M56 88H64L67 116L60 122L53 116z" fill="#c8102e"/><path d="M24 84Q14 34 60 26Q106 34 96 84Q80 97 60 97Q40 97 24 84z" fill="#6f8ea6"/><path d="M29 80Q34 63 60 62Q86 63 91 80Q78 93 60 93Q42 93 29 80z" fill="#eaf1f5"/><path d="M34 73Q60 88 86 73Q78 88 60 88Q42 88 34 73z" fill="#3a0d14"/><path d="M36 74.500L41 81L45 77.500L50 83L55 79.500L60 84L65 79.500L70 83L75 77.500L79 81L84 74.500Q60 86 36 74.500z" fill="#fff"/><path d="M55 57L52 60M65 57L68 60" stroke="#2f4558" stroke-width="2.500" stroke-linecap="round"/><circle cx="42" cy="51" r="5" fill="#0d1e38"/><circle cx="78" cy="51" r="5" fill="#0d1e38"/><circle cx="43.500" cy="49.500" r="1.500" fill="#fff"/><circle cx="79.500" cy="49.500" r="1.500" fill="#fff"/><path d="M34 45L49 48M86 45L71 48" stroke="#2f4558" stroke-width="3.500" stroke-linecap="round"/><path d="M27 61L34 63M26 67L33 68M93 61L86 63M94 67L87 68" stroke="#2f4558" stroke-width="2" stroke-linecap="round"/><path d="M10 38Q60 22 110 38Q104 45 60 37Q16 45 10 38z" fill="#11161d"/><path d="M30 34Q30 6 46 8Q60 14 74 8Q90 6 90 34Q60 26 30 34z" fill="#11161d"/><path d="M30 34Q60 25 90 34L90 28Q60 19 30 28z" fill="#c8102e"/></svg>';
const SAYS = { offer: ['Money is like ice. You only notice it when it is gone.', 'I never raise my voice. I raise the price.', 'My mother pays interest too.', 'Banks ask questions. I only count.'], owes: ['No hurry. I know where you keep your skates.', 'I come to every game. Good seats. I did not pay for them.', 'I sleep well. How do you sleep?', 'Nice helmets. Really nice helmets.'], pink: 'I do not share my customers. Pay the sausages first.' };
const LOCK = '<svg class="lock" viewBox="0 0 24 28" role="img" aria-label="locked"><path d="M6.500 13V8.500a5.500 5.500 0 0 1 11 0V13" fill="none" stroke="currentColor" stroke-width="3.200"/><rect x="2.500" y="12" width="19" height="14" rx="2.500" fill="currentColor"/><path d="M12 17v4.500" stroke="var(--ice)" stroke-width="2.600" stroke-linecap="round"/></svg>', whole = n => esc(n).replace('All-Stars', '<span class="nb">All-Stars</span>'); // whole: not broken at its hyphen
const named = (S, i) => (i === C.LAST ? 'the ' : '') + whole(C.foe(S, i).name); // in a sentence
const trade = p => p.job === 'DJ' ? p.job : p.job.toLowerCase();

// The careers on the phone, each in a place of its own, so that whatever is written for one leaves the others as they are, to the last letter. The first place has the key that was there when there could be only one. One that cannot
// be read, as a newer version of the game wrote it, stays where it is and its place is not used again. Where the browser keeps nothing they are remembered for as long as the page is open
const MOST = 3, PLACES = 24 /* more than three can only come from another device; none of them is thrown away for that */, place = n => n > 1 ? KEY + '.' + n : KEY;
class Shelf {
  constructor() { this.mem = {}; this.last = {}; this.seen = new Map(); }
  text(n) { if (n in this.mem) return this.mem[n]; try { return localStorage.getItem(place(n)); } catch (e) { return null; } }
  read(n) { const t = this.last[n] = this.text(n); if (t === null) return null; try { return C.open(JSON.parse(t)); } catch (e) { return null; } } // one to play with
  put(n, t) { this.last[n] = t; try { t === null ? localStorage.removeItem(place(n)) : localStorage.setItem(place(n), t); delete this.mem[n]; } catch (e) { this.mem[n] = t; } }
  free() { let n = 1; while (this.text(n) !== null) n++; return n; }
  // every one that can be read, [place, career], only to look at: they are opened once, until their text changes
  all() { const A = [], seen = new Map(); for (let n = 1; n <= PLACES; n++) { const t = this.text(n); if (t === null) continue; let S = this.seen.get(t); if (S === undefined) try { S = C.open(JSON.parse(t)); } catch (e) { S = null; } seen.set(t, S); if (S) A.push([n, S]); } this.seen = seen; return A; }
  // Is there another career in place n than the one with this born? Another tab of the game may have deleted one and begun the next there
  other(n, born) { const t = this.text(n); if (t === null || t === this.last[n]) return false; try { return JSON.parse(t).born !== born; } catch (e) { return true; } }
}

class Climber {
  // hooks: play(game), noise(sound, how loud, how fast), theme(team), exit(), playing(), changed() when another save has come from the store
  // taps: the last two, wherever they were: the first may have been on the front page. By when the finger came, not when its turn came: on a slow phone the second one waits while the page is made
  constructor(el, hooks) {
    this.el = el; this.taps = [{ t: -1e9 }, { t: -1e9 }]; root.document.addEventListener('click', e => { this.taps = [this.taps[1], { t: e.timeStamp, x: e.clientX, y: e.clientY }]; }, true); this.hooks = hooks; this.S = null; this.n = 0; /* its place */ this.shelf = new Shelf(); this.docs = null; this.out = new Map(); this.fresh = [0, 0, 0]; this.wait = [0, 0, 0]; this.stay = []; this.clean(); this.kit = 0; this.sign = null; /* the crest that was picked for a new career; null: that of the sweater */ this.called = ''; this.lot = Date.now() % 1e9; // lot: which clubs a new career would draw
    { const A = this.shelf.all(), up = +this.mark('up') || 1; if (A.length) { this.n = (A.find(([n]) => n === up) || A[0])[0]; this.S = this.shelf.read(this.n); } this.was = this.mark('was'); if (this.was === null) this.mark('was', this.was = this.S ? this.S.born : 0); if (this.S) this.wake(); } // the one that was up last
    el.addEventListener('click', e => { if (!this.running) return; e.stopPropagation(); if (performance.now() - this.told < CALM) return; this.cut = e.timeStamp; this.length = 0; this.play(); }, true); // while the report plays, the first tap anywhere only brings it to its end
    el.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !(performance.now() - this.came < CALM) && !(e.timeStamp - this.cut < CALM) && !(b.dataset.do === 'on' && performance.now() - this.told < CALM) && !(COSTS.test(b.dataset.do) && this.twice)) this.act(b.dataset.do, b.dataset); }); // nor may the second of two quick taps put away what came of a game before it has been seen
    for (const k of ['touchmove', 'wheel']) el.addEventListener(k, () => { if (this.way) this.way.hand = true; }, { passive: true }); // whoever scrolls himself is left alone, as soon as the page has moved: a tap wobbles too
    el.addEventListener('change', e => { const i = e.target.closest('input[data-name]'); if (i && this.S && +i.dataset.of === this.S.born /* the page may go while somebody types, as another career has come up */) this.rename(i.dataset.name, i.value); });
    this.at = 0; setInterval(() => this.tick(), 200); this.line(); this.connect();
  }
  get twice() { const [a, b] = this.taps; return b.t - a.t < CALM && Math.hypot(b.x - a.x, b.y - a.y) < 45; }
  // tab: the page: one of TABS, 'choose', or 'call', which is the first of TABS when nothing waits. base: the tab that choosing a game goes back to
  // market: the page of the players one can buy is open, man: which of them has been tapped, [his team, which of its three], signed: { p, out } who has just been bought, for as long as the page stays
  clean() { this.tab = 'call'; this.base = 'shop'; this.pick = null; this.shark = this.gym = this.room = this.free = this.market = false; this.man = this.signed = null; this.news = ''; this.edit = this.sure = this.move = this.blocked = this.anew = this.report = false; this.said = this.text = ''; }

  // ---------- up to three careers, one of them up ----------
  // What is kept beside them: 'up' the place of the one that is up, 'dead' the careers that were deleted here, by when they were born; 'gone' is from the versions with only one, and says when that was thrown away; 'was' which career those had left here, or 0: 'gone' is about no other
  mark(k, v) { try { if (v !== undefined) localStorage.setItem(KEY + '.' + k, v); return localStorage.getItem(KEY + '.' + k); } catch (e) { return null; } }
  get stats() { return (this.nums || this.mark('stats')) === '1'; } // the numbers of the ladder are to be seen; nums: for as long as the page is open, where nothing can be kept
  dead(b) { let A = this.buried || []; try { A = [...new Set([...A, ...JSON.parse(this.mark('dead')) || []])]; } catch (e) { } if (b !== undefined && !A.includes(b)) this.mark('dead', JSON.stringify(A = [...A, b].slice(-200))); return this.buried = A; }
  // all of them, [place, career], the one that is up as it is now
  get all() { const A = this.shelf.all().filter(([n]) => n !== this.n); if (this.S) A.push([this.n || this.shelf.free(), this.S]); return A.sort((a, b) => a[0] - b[0]); }
  get full() { return this.all.length >= MOST; }
  // the one in place n comes up. The one that was up is in the save already, and is not written again
  turn(n) { this.flush(); this.clean(); this.S = n ? this.shelf.read(n) : null; this.n = this.S ? n : 0; if (!this.S) return; this.mark('up', n); this.wake(); this.line(); }
  // It is opened: it may have been closed in the middle of a game or of practice, and what came of its last game stays until it has been seen
  wake() { const S = this.S; if (S.game && S.game.now) { C.sofar(S); S.at = Date.now(); this.local(); } if (this.dropped()) this.local(); /* at stays as it is, as in seen(): that alone must not make this one newer than the one on another phone */ this.report = !!S.last; }
  // a new one, begun or pasted, takes a free place and is up from now on. What tells careers apart is when they were born, so no two may be born at the same time
  add(S) { this.flush(); S.born = Math.max(Date.now(), this.gone + 1, ...this.all.map(([, o]) => o.born + 1), ...this.dead().map(b => b + 1)); this.clean(); this.S = S; this.n = this.shelf.free(); this.shelf.last[this.n] = null; this.mark('up', this.n); this.line(); }
  // the one that is up is deleted, and the one played last of the others comes up
  drop() { const b = this.S.born; clearTimeout(this.due); this.later = null; this.dead(b); if (!this.shelf.other(this.n, b)) this.shelf.put(this.n, null); this.S = null; this.n = 0; this.bury(b); this.turn(this.latest()); }
  enough() { this.anew = false; if (!this.S) { this.turn(this.latest()); this.hooks.theme(C.team(this.S)); } } // there are three by now, from the store or another tab
  latest() { return this.shelf.all().sort((a, b) => b[1].at - a[1].at).map(([n]) => n)[0] || 0; }

  // ---------- kept on the phone, and as an artifact in the viewer's own private spot too, as with the season ----------
  // Every career has a document of its own there, so that two devices with different ones up do not write over each other: 'career' for the one from when there was only one, all others under 'career/more', by when they were born.
  // A career is the same one wherever it was born at the same moment. Of its two saves the one that got further is the real one, unless it has been deleted; careers that are different ones are all kept
  async connect() {
    try {
      if (!root.claude || !root.claude.use) return; const [db, user] = await Promise.all([root.claude.use('db'), root.claude.use('user')]); if (!db || !user) return;
      const id = await user.id(); if (!id) return; const path = 'data/users/' + id + '/career', first = db.doc(path), more = db.collection(path + '/more'), [one, rest] = await Promise.all([first.get(), more.get()]), unsure = s => !!(s.metadata && s.metadata.fromCache); if (unsure(one) && !one.exists || unsure(rest) && !rest.docs.length) return;
      while (this.hooks.playing()) await new Promise(r => setTimeout(r, 1000)); // never swap the career under a running game
      const old = one.exists && +one.data().gone || 0, far = new Map(), docs = new Map(), shut = new Set(); // shut: saved by a newer version of the game: left alone
      for (const [doc, d] of [...one.exists ? [[first, one.data()]] : [], ...rest.docs.map(s => [more.doc(s.id), s.data()])]) {
        let t = d.json; if (!t) { if (Number.isFinite(d.dead)) this.dead(d.dead); continue; } let X = null; try { X = JSON.parse(t); } catch (e) { } const S = C.open(X); if (!S) { if (X) shut.add(X.born); continue; }
        docs.set(S.born, doc); if (doc === first && S.born <= this.gone) this.dead(S.born); /* thrown away here before the store had heard of it */ if (S.game && S.game.now) { delete S.game.now; /* how it stood on the other phone means nothing here */ t = JSON.stringify(S); } far.set(S.born, [S, t]);
      }
      this.docs = b => shut.has(b) ? null : docs.get(b) || more.doc(String(b)); this.old = b => docs.get(b) === first ? { gone: old } : {};
      if (this.S && this.shelf.other(this.n, this.S.born)) this.n = this.shelf.free(); // another tab has deleted it meanwhile and begun the next one in its place, which must not go with it
      const mine = this.all, up = this.S && this.S.born; let swap = false; clearTimeout(this.due); this.later = null;
      for (const [n, S] of mine) { // those that are here
        const b = S.born; if (!far.has(b) && !shut.has(b) && b <= old && b === +this.was) this.dead(b); // thrown away on another phone, when there was only one
        if (this.dead().includes(b)) { this.shelf.put(n, null); if (b === up) { this.S = null; this.n = 0; swap = true; } continue; }
        const f = far.get(b), d = f ? ahead(f[0]) - ahead(S) || f[0].at - S.at : -1; if (d > 0) { this.shelf.put(n, f[1]); if (b === up) swap = true; } else if (d < 0) this.push(S);
      }
      for (const [b, f] of far) if (this.dead().includes(b)) this.bury(b); else if (!mine.some(([, S]) => S.born === b)) { this.shelf.put(this.shelf.free(), f[1]); if (!this.S) swap = true; }
      if (swap) { this.turn(this.n || this.latest()); if (!this.el.hidden) { if (this.S) this.hooks.theme(C.team(this.S)); this.show(); this.came = performance.now(); /* whatever the finger was on its way to is gone */ } this.hooks.changed(); }
    } catch (e) { }
  }
  get gone() { return +this.mark('gone') || 0; }
  local() { const S = this.S; if (!this.n || this.shelf.other(this.n, S.born)) { this.n = this.shelf.free(); this.mark('up', this.n); } this.shelf.put(this.n, JSON.stringify(S)); }
  save() { this.S.at = Date.now(); this.local(); this.push(this.S); }
  soon() { this.S.at = Date.now(); this.local(); clearTimeout(this.due); this.later = this.S; this.due = setTimeout(() => this.flush(), 1500); } // for small things that come often
  flush() { clearTimeout(this.due); const S = this.later; this.later = null; if (S) this.push(S); }
  bury(b) { this.send(b, { json: '', dead: b }); this.send('x' + b, { json: '', dead: b }); } // said in a place apart too, as another device that has it up may still write to the career's own
  push(S) { this.send(S.born, { json: JSON.stringify(S), at: S.at || 0 }); }
  // to the store, one after the other. d: what is to stand there for the career that was born then
  async send(born, d) { if (!this.docs || !this.docs(born)) return; this.out.set(born, { ...d, ...this.old(born) }); if (this.busy) return; this.busy = true; while (this.out.size) { const [b, v] = this.out.entries().next().value; this.out.delete(b); try { await this.docs(b).set(v); } catch (e) { } } this.busy = false; }
  words() { return JSON.stringify(this.S); }
  copy() {
    const done = ok => { this.said = ok ? 'Copied. Now paste it where you want to play.' : 'Copying was blocked. Hold a finger on the text below and copy all of it.'; this.blocked = !ok; this.show(); if (!ok) { const t = this.el.querySelector('#cout'); t.focus(); t.select(); } };
    try { navigator.clipboard.writeText(this.words()).then(() => done(true), () => done(false)); } catch (e) { done(false); }
  }
  load(text) {
    let S; this.text = text; this.blocked = false; try { S = C.open(JSON.parse(text.trim())); } catch (e) { } if (!S) { this.said = 'That is not a whole saved career. Copy it again and paste all of it.'; return; }
    if (this.full) return this.enough(); this.add(S); this.report = !!S.last; this.dropped(); this.save(); this.hooks.theme(C.team(S)); // it takes a free place, and those that are here stay as they are
  }

  // The credits come before the report of the title, once: until the page is closed, as the report waits until it has been put away. finale(): what is behind them, as match() for a game: the person's rink, and whom the title was won against
  get rolls() { const r = this.report && this.S && this.S.last; return !!r && r.title && r.us > r.them && this.rolled !== r; }
  finale() { const S = this.S, i = S.log[S.won - 1][0], me = C.team(S); this.rolled = S.last; return { career: true, credits: true, teams: [me, C.other(i, S)], crest: { ...me, place: C.scene(S, i) } }; }

  seen() { this.report = false; this.way = null; if (this.S && this.S.last) { this.S.last = null; this.local(); this.push(this.S); } } // the report has been put away. at stays as it is: that alone must not make this career newer than the one on another phone, where more may have happened since

  // ---------- who is waiting for a game ----------
  line() { if (this.S) this.wait = [0, 1, 2].map(t => C.stays(this.S, t)); }
  get open() { return !this.el.hidden && this.S && this.tab === 'choose' && !this.report && !this.S.game && !C.asking(this.S) && !document.hidden; } // while a star waits for an answer everybody else does too
  // The clock of those who wait. It stands still for whoever is not on the screen, and what has happened stays so when the game is closed
  tick() {
    const now = performance.now(), dt = Math.min(0.5, (now - this.at) / 1000); this.at = now; if (!this.open) return; const S = this.S;
    for (let t = 0; t < 3; t++) {
      const e = this.at_(t), b = e && e.getBoundingClientRect(); if (C.asks(S, t) < 0 || !b || b.top > innerHeight - 60 || b.bottom < 60) continue;
      if ((this.wait[t] -= dt) > 0) { const u = e.querySelector('.wait u'); if (u) u.style.transform = this.left(t); continue; } if (!C.leave(S, t)) { if (!this.stay[t]) this.paint(t); continue; } // the last one of the hardest league he can pay for has all the time in the world
      this.wait[t] = C.stays(S, t); this.fresh[t] = now; this.soon(); this.paint(t);
    }
  }
  at_(t) { return this.el.querySelector(`[data-slot="${t}"]`); }
  left(t) { return `scaleX(${Math.max(0, Math.min(1, this.wait[t] / (C.stays(this.S, t) || 1))).toFixed(3)})`; }
  paint(t) { const e = this.at_(t), on = e && e.contains(root.document.activeElement); if (!e) return; e.outerHTML = this.slot(t); const b = on && this.at_(t).querySelector('button'); if (b) b.focus(); }

  // ---------- a game ----------
  match() { const S = this.S, there = !!S.game.away, me = C.team(S, C.league(S.game), there), they = C.other(S.game.i, S, there); this.shot = null; this.ones = this.late = 0; this.done = false; return { career: true, title: S.game.title, stars: S.game.i === C.LAST /* they are introduced first */, bill: S.game.title ? null : this.bill(), period: C.period(S), teams: [me, they], crest: { ...there ? they : me, place: C.scene(S, S.game.i, there) } }; } // crest: whose rink it is
  // who plays whom, for the opening before every game but that for the title (versus() in main.js): where, both ratings and records, and what there is to say about this one
  bill() {
    const S = this.S, { i, away, friendly } = S.game, t = C.league(S.game), w = C.says(S), T = C.teams(S), r = C.ringer(S), few = C.six(S); // who fills in for them, and that only six of them have come, is said here and nowhere before, or people would pick somebody else
    return { where: friendly ? 'Friendly' : C.TIERS[t].name + (away ? ', away' : t ? ', at home' : ''), rated: [ours(C.mine(S, t)), badge(C.theirs(i, S))], records: [C.record(S), C.record(S, i)], line: few ? 'Only six of them showed up' + (r ? r.seen ? `, one of them ${r.p[1]} again` : `, one of them ${r.p[2]} ${r.p[1]}` : '') : r ? r.same ? `${r.p[1]} is filling in for them again` : r.seen ? `${r.p[1]} again, for ${T[i].name} this time` : `${r.p[2]} ${r.p[1]} is filling in for them tonight` : w ? { top: () => 'Win, and you are top of the ladder', past: () => `Win, and you pass ${T[w.i].name}`, last: () => w.left ? 'You walked off the ice last time' : `${w.us > w.them ? 'You beat them' : 'They beat you'} ${Math.max(w.us, w.them)}–${Math.min(w.us, w.them)} last time`, run: () => `${w.n < WORD.length ? WORD[w.n][0].toUpperCase() + WORD[w.n].slice(1) : w.n} wins in a row` }[w.k]() : '' };
  }
  // Something has happened in the game: what a task may ask for is noted, and how it stands
  saw(e, M) {
    if (e.k === 'shot') this.shot = e; if (e.k === 'goal' && e.team === 0 && this.shot && this.shot.one && this.shot.p.a === e.g.who) this.ones++; if (e.k === 'goal' && e.team === 0 && M.period > 3 && M.up(M.teams[0]) > 0) this.late++; // the match itself counts power plays only up to overtime
    if (e.k === 'goal' || e.k === 'period' || e.k === 'final') this.stands(M);
  }
  facts(M, us, them, how) { return { us, them, how, goals: this.scorers(M), first: !!M.goals.length && M.goals[0].team === 0, power: M.teams[0].st.ppG + this.late, one: this.ones }; }
  // the words of a task. who: the man it was about, when he may have left since. t: in which league, as a guest may have that man's place in one
  asked(q, who, t) { return ASKS[q.k](q.n, q.k === 'man' && (who || this.men(t).find(p => p.id % 100 === q.n).name)); }
  men(t) { const S = this.S; return C.men(S, t === undefined && S.game ? C.league(S.game) : t); }
  // after a goal: the task has just been done, and nothing can undo it. Said once, on the banner
  cheer(M) { const g = this.S && this.S.game, q = g && g.task; if (!q || this.done || /^(shutout|by|regular)$/.test(q.k) || !C.met(q, this.facts(M, M.teams[0].score, M.teams[1].score, null))) return ''; this.done = true; return `Task done: +${euro(q.pay)}`; }
  // the man a task wants a goal from, as long as he has not scored it
  wanted() { const g = this.S && this.S.game, q = g && g.task; return q && q.k === 'man' && !this.done ? this.men().find(p => p.id % 100 === q.n).id : null; }
  // for the pause screen: the task and how it stands, and what a humiliation would cost
  aim(M) {
    const S = this.S, g = S && S.game, q = g && g.task; if (!g) return ''; const f = this.facts(M, M.teams[0].score, M.teams[1].score, M.period > 3 ? 1 : null), sure = q && !/^(shutout|by|regular)$/.test(q.k) && C.met(q, f), lost = C.missed(q, f, M.period, M.goals.length);
    return `${q ? `<p><b>Your task: ${esc(this.asked(q))}.</b> ${sure ? `Done: ${euro(q.pay)}.` : lost ? 'Missed this time.' : `+${euro(q.pay)}`}</p>` : ''}${this.decided || g.friendly ? '' : !C.tier(g.i) ? `<p>${M.period > 3 ? 'Giving up costs you followers and your share of the pot.' : `${this.bad(0)} costs you more followers. Giving up costs that and your share of the pot.`}</p>` : `<p>${M.period > 3 || g.away ? `Giving up costs you ${euro(C.shame(S, g.i))}${this.sold(g)}.` : `${this.bad(C.tier(g.i))} costs you ${euro(C.shame(S, g.i))}${this.sold(g) ? `. Giving up costs that${this.sold(g)}` : ', and giving up does too'}.`}</p>`}`;
  }
  sold(g) { return g.away ? '' : ' and the ticket money'; }
  bad(t) { const T = C.TIERS[t]; return `Losing by ${WORD[T.down]} or more${T.blank ? ', or without a goal,' : ''}`; }
  // M: the game, D: the shootout after it, if it has come to that
  stands(M, D) {
    const [a, b] = M.teams.map(T => T.score), n = k => D.marks[k].reduce((x, y) => x + y, 0), done = D ? D.win >= 0 : a !== b && (M.endAfter || M.state === 'over'), more = k => !D ? 0 : done ? +(D.win === k) : n(k); // endAfter: a goal in overtime, before the result comes up
    const how = done ? D ? 2 : M.period > 3 ? 1 : 0 : null, us = a + more(0), them = b + more(1), q = this.S.game && this.S.game.task, f = this.facts(M, us, them, how); C.stands(this.S, us, them, M.period, how, this.scorers(M), C.met(q, f), C.missed(q, { ...f, them: b }, M.period, M.goals.length), C.net(M)); /* b: the marks of a shootout are no goals */ this.local();
  }
  scorers(M) { return M.goals.filter(g => g.team === 0).map(g => ({ who: g.who.id, as: g.as.map(x => x.id) })); }
  result(M) { const [a, b] = M.teams, how = M.so ? 2 : M.period > 3 ? 1 : 0, q = this.S.game && this.S.game.task; this.over(a.score, b.score, how, this.scorers(M), C.met(q, this.facts(M, a.score, b.score, how)), C.net(M)); }
  // Leaving from the pause screen: the game is lost, unless it is decided already
  get decided() { const g = this.S && this.S.game; return !!(g && g.now && g.now.how !== null); }
  // ---------- practice before a game ----------
  // begun, and from then on used up. match() for practice: against the last opponent, on the person's rink
  session() { const S = this.S, d = S.drill, me = C.team(S); return { career: true, drill: d.k, period: C.TIERS[C.tier(d.i)].period, teams: [me, C.other(d.i, S)], crest: { ...me, place: C.scene(S, d.i) } }; }
  reached() { const d = this.S && this.S.drill; if (d && d.on === 1 && !d.met) { C.reached(this.S); this.save(); } }
  // it is over, or has been left. Returns what the result says about it
  trained() { const d = this.S && this.S.drill; if (!d || d.on !== 1) return ''; const v = C.trained(this.S); this.save(); return v ? `You did it: +${euro(v)}` : `Not this time. The aim was to ${small(GYM[d.k][2]).replace(/,.*/, '')}`; }
  goal() { const S = this.S, d = S && S.drill; return d ? `<p><b>Your aim: ${esc(small(GYM[d.k][2]))}.</b> ${d.met ? 'Done.' : 'Leaving ends it.'}</p>` : ''; }
  // closed in the middle of it: that was the one go
  dropped() { const S = this.S; if (!S || !S.drill || S.drill.on !== 1) return false; const v = C.trained(S); this.news = v ? `Practice was closed in the middle, but you had done it: +${euro(v)}.` : 'Practice was closed in the middle, so that was it.'; return true; }
  // the button for it, in the shop and beside the game for the title, and the page behind that
  warm() { const d = C.warm(this.S); return d ? `<button class="lender" data-do="gym">${BOARD}<span><strong>Practice</strong>Up to +${euro(Math.max(...d.of.map(o => o.pay)))}</span></button>` : ''; }
  hall(d) {
    const n = named(this.S, d.i); return `<div class="card hero gym"><h3>Practice</h3><p><b>You have one go.</b></p>${d.of.map(({ k, pay }) => { const [name, how, aim, points] = GYM[k]; return `<section class="lend"><h4>${name}</h4><b class="up">+${euro(pay)}</b><p>${how(n)} <b>${aim}</b>${points ? ': ' + points : ''}.</p><button data-do="train" data-k="${k}" aria-label="Practise: ${name}">Practise</button></section>`; }).join('')}<button class="ghost" data-do="nogym">Not now</button></div>`;
  }

  giveUp() { const S = this.S; if (!S || !S.game) return; const n = S.game.now; this.decided ? this.over(n.us, n.them, n.how, n.goals, n.met, n.net) : this.over(0, 1, 3, []); }
  over(us, them, how, goals, did, net) { C.settle(this.S, us, them, how, goals, did, net); this.clean(); this.report = true; this.line(); this.save(); }

  act(k, d) {
    if (k === 'help') return this.hooks.help('career'); const S = this.S, from = this.tab; let had = null; if (k === 'exit') { this.seen(); this.clean(); return this.hooks.exit(); }
    if (k === 'crest') { if (S && !this.anew) { S.mark = +d.i; this.save(); this.hooks.theme(C.team(S)); } else this.sign = +d.i; } if (k === 'cloth' || k === 'lot' || k === 'crest') { const i = this.el.querySelector('#cname'); if (i && i.value !== C.NAMED[this.kit]) this.called = i.value; if (k === 'lot') this.lot = (this.lot * 16807 + 11) % 1e9; else if (k === 'cloth') this.kit = +d.i; }
    if (k === 'start' && this.full) this.enough(); else if (k === 'start') { const v = this.el.querySelector('#cname').value.trim().slice(0, 18) || C.NAMED[this.kit]; this.add(C.create(v, this.kit, this.lot, 0, C.pick(this.lot), this.pin)); this.lot = Date.now() % 1e9; this.called = ''; this.sign = null; this.save(); this.hooks.theme(C.team(this.S)); }
    if (k === 'credits') { if (S && S.won) this.hooks.credits(); return; }
    if (k === 'stats') this.mark('stats', this.nums = this.stats ? '0' : '1');
    if (k === 'tab') { this.seen(); this.clean(); this.tab = d.t; }
    if (k === 'call') this.clean();
    if (k === 'choose') { this.clean(); this.tab = k; this.base = TABS.some(x => x[0] === from) ? from : this.home; this.calm(); } if (k === 'ready') this.tab = this.base;
    if (k === 'ask' || k === 'title') { if (k === 'ask' && performance.now() - this.fresh[d.t] < CALM) return; if (!C.accept(S, k === 'title' ? 'title' : +d.t)) return; this.save(); return this.hooks.play(this.match()); }
    if (k === 'again') return this.hooks.play(this.match());
    if (k === 'gym') this.gym = true; if (k === 'nogym') this.gym = false; if (k === 'train') { if (!C.train(S, d.k)) return this.show(); this.gym = false; this.news = ''; this.save(); return this.hooks.play(this.session()); }
    if (k === 'lose') { this.giveUp(); this.hooks.theme(C.team(S)); } // in pink from now on, or no longer
    if (/^(sign|room|noroom|refuse)$/.test(k)) { const p = C.asking(S); if (!p) return this.show();
      if (k === 'sign') this.room = true; if (k === 'noroom') this.room = false; if (k === 'refuse' && C.refuse(S)) { this.room = false; this.news = `${C.full(p)} stays where he is.`; this.tab = 'call'; this.save(); }
      if (k === 'room') { const at = +d.id % 100, out = C.men(S).find(q => q.id % 100 === at), guest = S.offer.guest; if (!C.sign(S, at)) return; this.room = false; this.news = guest ? `${C.full(p)} plays for you in beer league now.` : `${C.full(p)} plays for you now. ${out.at ? `${C.full(out)} has gone home.` : `${out.name} goes back to work: ${trade(out)}.`}`; this.tab = 'team'; this.save(); } this.calm(); }
    if (/^(market|freed|edit|gym)$/.test(k)) this.signed = null; if (k === 'market') this.market = true; if (k === 'nomarket') this.market = false; if (k === 'man') { this.down = this.el.scrollTop; this.man = [+d.i, +d.n]; this.room = false; } if (k === 'noman') this.man = null; if (k === 'fetch') this.room = true; if (k === 'nofetch') this.room = false;
    if (k === 'hire') { const o = this.chosen, at = +d.id % 100, out = C.men(S).find(q => q.id % 100 === at); if (!o || !C.hire(S, o.i, o.p, at)) return this.show(); this.clean(); this.tab = 'team'; this.signed = { p: C.men(S).find(q => q.id === at + 100), out }; this.line(); this.save(); this.calm(); had = []; }
    if (k === 'free') this.free = true; if (k === 'stay') this.free = false;
    if (k === 'freed') { const p = C.men(S).find(q => q.id === +d.id), o = p && S.ros.find(q => q.id === p.at); if (o && C.release(S, p.at)) { this.pick = null; this.free = false; this.news = `${C.full(p)} has gone home. ${o.name} is back.`; this.save(); } }
    if (k === 'on') { this.seen(); this.tab = 'call'; }
    if (k === 'buy') { const seats = C.seats(S); if (C.buy(S, d.k)) { had = [d.k, d.k === 'rink' ? seats : 0]; this.line(); this.save(); this.hooks.theme(C.team(S)); } }
    if (k === 'shark') this.shark = true; if (k === 'noshark') this.shark = false; if (k === 'borrow' && C.borrow(S, +d.v) || k === 'repay' && C.repay(S)) { this.line(); this.save(); }
    if (k === 'slot') { if (performance.now() - this.fresh[0] < CALM) return; /* the star who has just come: the finger was on whoever made room */ if (this.pick === null) this.pick = +d.id; else { if (this.pick !== +d.id && !C.swap(S, this.pick, +d.id)) this.pick = +d.id; else { if (this.pick !== +d.id) this.save(); this.pick = null; } } }
    if (k === 'edit') this.edit = !this.edit;
    if (k === 'quit') this.sure = true; if (k === 'keep') this.sure = false; if (k === 'wipe' && S || k === 'turn' && this.all.some(([n]) => n === +d.n)) { k === 'wipe' ? this.drop() : this.turn(+d.n); if (this.S) this.hooks.theme(C.team(this.S)); }
    if (k === 'anew' && !this.full) { this.anew = true; this.move = this.sure = false; this.said = this.text = this.called = ''; this.sign = null; this.down = this.el.scrollTop; const A = this.all.map(([, o]) => o.kit); this.kit = Math.max(0, C.KITS.findIndex((_, i) => !A.includes(i))); } if (k === 'noanew') { this.anew = this.move = false; this.said = this.text = ''; }
    if (k === 'slot') this.free = false; if (k === 'buy') this.news = '';
    if (k === 'move') { this.move = !this.move; this.said = this.text = ''; this.blocked = false; } if (k === 'copy') return this.copy(); if (k === 'load') this.load(this.el.querySelector('#cpaste').value);
    if (this.rolls) return this.hooks.credits(); // another career has come up, whose title has just been won
    const y = this.el.scrollTop, was = Look.at(this.el.querySelector('nav')), nth = t => TABS.findIndex(x => x[0] === t); this.show(k === 'tab' ? nth(d.t) - nth(from) : /^(on|call|choose)$/.test(k) ? 1 : k === 'ready' ? -1 : 0); Look.slide(this.el.querySelector('nav'), was); if (!this.way) this.el.scrollTop = /^(tab|call|choose|ready|start|on|lose|edit|wipe|load|sign|room|noroom|refuse|shark|noshark|borrow|repay|gym|nogym|market|nomarket|man|fetch|nofetch|hire|turn|anew)$/.test(k) ? 0 : k === 'noman' || k === 'noanew' ? this.down : y; if (k === 'hire' && had) this.unveil(); else if (had) this.unpack(...had);
  }
  rename(what, v) { v = v.trim().slice(0, 18); const S = this.S; if (!S) return; if (v) { if (what === 'team') { S.name = v; S.short = C.three(v, S.clubs); this.hooks.theme(C.team(S)); } else { const p = S.ros.find(p => p.id === +what); if (p) p.name = v; } this.save(); const h = this.el.querySelector('h2'); h.textContent = S.name; h.style.setProperty('--em', Look.long(S.name)); } else this.show(); } // the page stays as it is, or the finger that is on its way to the next name would miss it

  calm() { this.fresh = [0, 0, 0].fill(performance.now()); }
  ready() { if (!this.S.game && C.rescue(this.S)) { this.line(); this.soon(); } } // there is always a game

  // the task somebody brings along, and what it pays
  task(q, t) { if (!q) return ''; const b = this.asked(q, '', t); return `<div class="task"><span>${esc(b[0].toUpperCase() + b.slice(1))}</span><b>+${euro(q.pay)}</b></div>`; }

  // the career's part of How to play (main.js): what its pages do not say. A rating in a badge, as everywhere
  rules() {
    const T = C.TIERS, A = [['Home' + SIDE.home, `You pay the others to come, and the ticket money is yours, won or lost: ${T[1].seat} € each in Liiga, ${T[2].seat} € in the NHL. A big win, by ${WORD[T[1].down]} or ${WORD[T[2].down]}, sells a quarter more. Wins that nobody expected bring more people.`], ['Away' + SIDE.away, 'You pay only your own way. No tickets, but one of their stars is more likely to want to join you.'], ['Tasks', 'A task you have done pays even if you lose, but not if you give up.'],
      ['Humiliation', `Losing by ${WORD[T[0].down]} in beer league, or at home by ${WORD[T[1].down]} in Liiga, ${WORD[T[2].down]} in the NHL, or without a goal in those two. Giving up always is one, a loss in overtime never. It costs fans, and from Liiga on money too.`],
      ['Stars', 'Beat a team of Liiga or the NHL, and one of its stars may want to join. After a friendly with an NHL team one may stay for a few games, even if you lost, as long as you scored. The three best of every NHL team you have beaten can also be bought, on the Team page. All of them bring their own gear.'], ['Loans', `Who cannot pay ${C.SHARK} back loses up to ${WORD[C.LOAN.most]} pieces of gear, at half their price. While you owe him, stars you cannot pay go home at once.`],
      ['Badges', `Players go up to 99, your team even higher. An average player in Liiga is ${badge(1)}`], ['Lines', 'The 1st line plays the power plays.']]; return A.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  }

  // ---------- screens ----------
  // way: a new page comes in, from the right (1) or from the left (-1); 0: the same page again
  show(way = 0) {
    this.el.hidden = false; const S = this.S; if (!S || this.anew) { this.el.innerHTML = this.begin(); return; }
    this.ready(); this.way = null; // how the page goes along with the report
    if (this.tab === 'choose' && this.waits && this.waits !== 'title') this.tab = 'call'; if (this.tab === 'call' && !this.waits) this.tab = this.home; const t = this.tab, prep = TABS.find(x => x[0] === t), back = t === 'choose' && TABS.find(x => x[0] === this.base);
    this.el.innerHTML = `<header><div><h2 style="--em:${Look.long(S.name)}">${esc(S.name)}</h2></div>${Look.help}${CROSS}</header>
<div class="bar"><div class="cash"><b class="${digits(S.money)}">${euro(S.money)}</b><span>${ord(C.place(S))} of 25</span>${ours(C.mine(S))}</div><nav>${back ? `<button data-do="ready" class="back"><svg width="11" height="16" viewBox="0 0 11 16" aria-hidden="true"><path d="M9 2L3 8l6 6" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Back to ${back[2]}</button>` : TABS.map(([k, n]) => `<button data-do="tab" data-t="${k}" aria-pressed="${t === k}">${n}</button>`).join('')}</nav></div><main${way ? ` class="new" style="--way:${way > 0 ? 12 : -12}px"` : ''}>${prep ? this.first() : ''}${this[t]()}</main>${prep && !(t === 'team' && this.chosen) /* there his price has the only button */ || t === 'call' && this.waits === 'title' && !C.can(S, 'title') ? this.foot() : ''}`; this.at = performance.now();
    const had = this.had, rate = C.show(C.mine(S), TOP); this.had = { S, money: S.money, rate }; if (had && had.S === S && Look.grade(rate) > Look.grade(had.rate)) this.el.querySelector('.cash .badge').classList.add('new'); /* a better badge than before: it is stamped on */ if (t === 'call' && this.waits === 'report') this.play(true); else if (had && had.S === S && had.money !== S.money) this.spend(had.money, S.money, had.rate, rate);
  }
  begin() { return `<header class="plain"><div><h2>Career</h2></div>${Look.help}${CROSS}</header><main><p>Your team: ten amateurs and a goalie, on figure skates, with sofa cushions for pads and nobody to coach them. Win games, sell tickets, buy better gear and climb.</p><div class="clubs" role="group" aria-label="Your sweater">${C.KITS.map((K, i) => `<button data-do="cloth" data-i="${i}" aria-pressed="${this.kit === i}" aria-label="Sweater ${i + 1}">${Look.sweater(K, logos().crests ? { short: ' ', name: '', mark: [this.pin, i] } : '')}</button>`).join('')}</div>${this.crests(this.pin, this.kit)}<label class="nm">Name of your team<input id="cname" value="${esc(this.called || C.NAMED[this.kit])}" maxlength="18" autocomplete="off" autocorrect="off" spellcheck="false"></label><button class="big" data-do="start">Start</button>${this.anew ? `<button class="ghost" data-do="noanew">Back to ${esc(this.S.name)}</button>` : ''}<div class="draw"><h4>Your opponents</h4><button class="ghost" data-do="lot">Draw others</button>${this.drawn()}</div>${this.mover()}</main>`; }
  // the crests to choose from, in the colours of sweater number kit, once there are logos (logos.js). on: the one that is chosen
  get pin() { return this.sign === null ? this.kit : this.sign; }
  crests(on, kit) { this.pins = logos().crests; return this.pins ? `<div class="clubs crests" role="group" aria-label="Your crest">${Array.from({ length: C.MARKS }, (_, i) => `<button data-do="crest" data-i="${i}" aria-pressed="${i === on}" aria-label="Crest ${i + 1}">${logos().html({ mark: [i, kit] })}</button>`).join('')}</div>` : ''; }
  // the first logo has come from its store, or the last one has gone, while a page with that choice is up. Not under somebody who is writing, or has pasted a career that is still to be loaded
  recrest() { if (this.el.hidden || !this.el.querySelector('#cname, [data-do=edit]') || this.edit || this.pins === logos().crests || /^(INPUT|TEXTAREA)$/.test((root.document.activeElement || {}).tagName)) return; const i = this.el.querySelector('#cname'), t = this.el.querySelector('#cpaste'), y = this.el.scrollTop; if (t && t.value) return; if (i && i.value !== C.NAMED[this.kit]) this.called = i.value; this.show(); this.el.scrollTop = y; }
  // the clubs a new career would have, strongest first
  drawn() { const A = C.pick(this.lot).map(C.club), top = C.foe({ era: C.era(this.lot) }, C.LAST); return `<section><h5>For the title</h5><div class="peak">${Look.sweater(top.kit, top)}<div><strong>${whole(top.name)}</strong><span>${[1, 0, 2, 4, 3, 5, 6, 7, 8, 9, 10].map(k => esc(top.ros[k].name)).join(', ')}</span></div></div></section>` + [2, 1, 0].map(t => { const Q = A.slice(t * 8, t * 8 + 8); return `<section><h5>${C.TIERS[t].name}</h5><div>${Q.map(([name, short, K]) => Look.sweater(K, { name, short })).join('')}</div><p>${Q.map(c => esc(c[0]).replace(/ /g, NB)).join(', ')}</p></section>`; }).join(''); }
  // The All-Stars, above everybody else: on the ladder of a career, with a lock until one is at the top, and before one starts, with their names
  peak(shut) { const S = this.S, t = C.foe(S, C.LAST); return `<div class="peak">${Look.sweater(t.kit, t)}<div><strong>${whole(t.name)}</strong><span>${shut ? 'Get to the top to play them for the title' : 'They play you for the title'}</span></div>${shut ? LOCK : ''}${badge(C.theirs(C.LAST, S))}</div>`; }

  // where getting ready opens: the shop, or once it is empty the team, where there is still something to buy
  get home() { const S = this.S; return !S || C.KINDS.some(k => C.coming(S, k)) || !C.known(S).length ? 'shop' : 'team'; }
  // what waits for an answer before anything else, or has no clock
  get waits() { const S = this.S; return !S ? '' : S.game ? 'game' : this.report && S.last ? 'report' : C.asking(S) ? 'star' : C.final(S) ? 'title' : ''; }
  call() {
    const S = this.S, w = this.waits; if (w === 'game') { const o = C.foe(S, S.game.i), t = C.league(S.game); return `<div class="card hero unended"><p>${S.game.title ? 'The game for the title' : S.game.friendly ? 'Friendly' : C.TIERS[t].name + (S.game.away ? ', away' : t ? ', at home' : '')}, ${lasts(t)}</p>${this.meet(S.game.i, t, S.game.away)}<h3>${whole(o.name)}</h3><p>Not finished. It starts again from the beginning${S.game.again ? ', this once, as you were behind' : ''}.</p>${this.task(S.game.task)}<button class="big" data-do="again">Play</button><button class="ghost" data-do="lose">Give it up as lost</button></div>`; }
    if (w === 'report') return this.story(S.last); if (w === 'star') return this.star(C.asking(S));
    { const d = this.gym && C.warm(S); if (d) return this.hall(d); }
    const ok = C.can(S, 'title'); return `${this.word()}<div class="card hero"><p>You are on top of the ladder. The ${whole(C.foe(S, C.LAST).name)} play you for the title${ok ? '' : ' as soon as you can pay their appearance fee'}.</p>${this.meet(C.LAST)}<h3>${whole(C.foe(S, C.LAST).name)}</h3><p>${C.paid(S) ? 'They are still in town, for no fee' : `Appearance fee: ${euro(C.price(S, 'title'))}`}. ${lasts(2)}.</p>${ok ? '<button class="big" data-do="title">Play for the title</button>' + this.warm() + '<button class="ghost" data-do="choose">Choose another game</button>' : this.warm()}</div>${this.dues() ? `<p>${this.dues()}</p>` : ''}`;
  }
  // on every page where one gets ready: what has just happened, and what is owed; and at the bottom, always in reach, the way on
  word() { return this.news ? `<p role="status"><strong>${esc(this.news)}</strong></p>` : ''; }
  first() { const S = this.S, d = this.shark || this.gym || this.chosen ? '' : this.dues(this.tab === 'shop'); return this.word() + (d ? `<p>${d}</p>` : ''); }
  foot() { const w = this.waits, go = w === 'title' && !C.can(this.S, 'title') ? '' : w; return `<div class="foot"><button class="big" data-do="${go ? 'call' : 'choose'}">${{ game: 'Your game waits', star: 'A star is waiting', title: 'The title game' }[go] || 'Choose a game'}</button></div>`; }

  // who asks for a game. Their clocks run while this is on the screen
  choose() {
    const d = this.dues(); return `${d ? `<p>${d.trim()}</p>` : ''}${[0, 1, 2].map(t => this.slot(t)).join('')}`;
  }
  // what has to be paid after the next game
  // shop: without the loan, which has a button of its own there. The coach's share is said on his card in the shop only
  dues(shop) { const S = this.S, w = C.bill(S); return (w ? ` Wages after every game: ${euro(w)}.` : '') + (S.debt ? ` You owe ${C.SAUSAGE} ${euro(S.debt)}, and play in their pink until it is paid.` : '') + (S.loan && !shop ? ` You owe ${C.SHARK} ${euro(S.loan.owe)}, due ${this.when()}.` : ''); }
  when() { const n = this.S.loan.left; return n > 1 ? `in ${WORD[n]} games` : 'after the next game'; }
  // a star asks for a place, and then who makes room for him
  star(p) {
    const S = this.S, t = C.teams(S)[S.offer.i], w = C.wage(p), bill = C.bill(S), A = C.rooms(S, p), now = C.mine(S);
    if (this.room) return this.spots(p, 'room');
    return `<div class="card hero asks-in"><div class="with">${Look.sweater(t.kit, t)}${badge(C.raw(p))}</div><h3>${esc(C.full(p))}</h3><p>${POS[p.pos]}, ${esc(t.name)}. ${S.offer.guest ? 'He wants to see what beer league is like, and plays your beer league games until his team leaves town.' : 'He wants to join you.'}</p><ul class="pay"><li><span>Your team</span>${rise(now, A[0].now)}</li>${S.offer.guest ? '' : `<li><span>He wants, after every game</span><b>${euro(w)}</b></li>`}${bill && !S.offer.guest ? `<li><span>All your wages, with him</span><b>${euro(bill + w)}</b></li>` : ''}</ul><button class="big" data-do="sign">${S.offer.guest ? 'Let him play' : 'Sign him'}</button><button class="ghost" data-do="refuse">Not now</button></div>`;
  }
  // what it would cost to have star p back once he has gone, or 0: he cannot be bought. A save may have a star the data no longer knows
  worth(p) { const S = this.S, o = p.at && C.known(S).includes(p.i) && C.sale(S, p.i).find(o => C.full(o.p) === C.full(p)); return o ? o.price : 0; }
  // whose place he gets. does: what a tap on one of them does
  spots(p, does) { const S = this.S, now = C.mine(S), A = C.rooms(S, p).map(({ at, now: v }) => [C.men(S).find(q => q.id % 100 === at), v]); return `<div class="card hero"><h3>${esc(p.name)}</h3><p>Who makes room for him?${A.some(([q]) => this.worth(q)) ? ' A star you send home has to be bought again.' : ''}</p><div class="ps n2">${A.map(([q, v]) => this.card(q, does, `Team ${rise(now, v)}`)).join('')}</div><button class="ghost" data-do="${does === 'hire' ? 'nofetch' : 'noroom'}">Back</button></div>`; }

  // ---------- buying players: the three best of every NHL team that has been beaten ----------
  get chosen() { const m = this.market && this.man; return m && C.known(this.S).includes(m[0]) && C.sale(this.S, m[0])[m[1]] || null; }
  // the button for it on the Team page, there from the first win over one of them
  dealer() { const n = C.known(this.S).length; return n ? `<button class="lender" data-do="market">${DEAL}<span><strong>Buy a star</strong>From ${n > 1 ? 'NHL teams' : 'the NHL team'} you have beaten</span></button>` : ''; }
  // everybody there is, team by team, and the sweaters of those who have to be beaten first
  stall() {
    const S = this.S, T = C.teams(S), A = C.known(S), no = C.shut(S), rest = [16, 17, 18, 19, 20, 21, 22, 23].filter(i => !A.includes(i)), is = { here: 'Plays for you', guest: 'Beer league only', asks: 'Wants to join' };
    return `${no ? `<p>${{ game: 'There is a game to finish first.', debt: 'Nobody can be bought for a team in pink.', loan: `Nobody can be bought while you owe ${C.SHARK}.` }[no]}</p>` : ''}${A.map(i => `<section class="unit from"><h4>${Look.sweater(T[i].kit, T[i])}${esc(T[i].name)}</h4><div class="ps">${C.sale(S, i).map((o, n) => `<button class="pl buy" ${o.is === 'here' || o.is === 'guest' ? 'disabled' : ''} data-do="${o.is === 'asks' ? 'call' : 'man'}" data-i="${i}" data-n="${n}">${badge(C.raw(o.p))}<strong>${esc(o.p.name)}</strong><span>${{ ...POS, D: 'Defence' }[o.p.pos]}</span><em class="${o.is ? 'is' : no || S.money < o.price ? 'far' : ''}">${is[o.is] || euro(o.price)}</em></button>`).join('')}</div></section>`).join('')}${rest.length ? `<div class="draw"><section><h5>Still to beat</h5><div role="img" aria-label="${rest.map(i => esc(T[i].name)).join(', ')}">${rest.map(i => Look.sweater(T[i].kit, T[i])).join('')}</div></section></div>` : ''}<button class="ghost" data-do="nomarket">Back to your team</button>`;
  }
  // one of them: what he costs now and after every game, and what is then left
  offer({ i, p, price }) {
    const S = this.S, t = C.teams(S)[i], w = C.wage(p), all = C.bill(S) + w, left = S.money - price, no = C.shut(S), row = (n, v, c) => `<li class="${c || ''}"><span>${n}</span>${v}</li>`; if (this.room && !no && left >= 0) return this.spots(p, 'hire');
    return `<div class="card hero asks-in"><div class="with">${Look.sweater(t.kit, t)}${badge(C.raw(p))}</div><h3>${esc(C.full(p))}</h3><p>${POS[p.pos]}, ${esc(t.name)}</p><ul class="pay">${row('Your team', rise(C.mine(S), C.rooms(S, p)[0].now))}${row('Price', `<b>${euro(price)}</b>`)}${row('He wants, after every game', `<b>${euro(w)}</b>`)}${all > w ? row('All your wages, with him', `<b>${euro(all)}</b>`) : ''}${left < 0 ? '' : row('Left in the cash box', `<b>${euro(left)}</b>`, left < all ? 'down' : '')}</ul>${left >= 0 && left < all && !no ? '<p>That does not pay the wages. Stars who go unpaid leave, and their price is gone.</p>' : ''}<button class="big next" data-do="fetch" ${no || left < 0 ? 'disabled' : ''}>${left < 0 ? 'Can’t afford' : 'Buy him'}</button><button class="ghost" data-do="noman">Back</button></div>`;
  }
  // he has been bought: shown to the press, in his new sweater, for as long as the page stays
  press({ p, out }) {
    const S = this.S; return `<div class="card hero signed"><svg class="beam" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M44 0H56L92 100H8Z" fill="#fff" opacity=".16"/><path d="M47 0H53L74 100H26Z" fill="#fff" opacity=".2"/></svg><div class="hang">${Look.sweater(C.wear(S), p.num)}</div><h3>${esc(C.full(p))}</h3><p role="status">Welcome to ${esc(S.name)}. ${out.at ? `${esc(C.full(out))} has gone home.` : `${esc(out.name)} goes back to work: ${esc(trade(out))}.`}</p></div>`;
  }
  // The sweater comes down into the light, the cameras flash, his name lands. The page is laid out already and in the save, so a tap counts at any moment of it
  unveil() {
    const box = this.el.querySelector('.signed'); if (!box) return; { const bar = this.el.querySelector('.bar'), foot = this.el.querySelector('.foot'), low = box.getBoundingClientRect().bottom - foot.getBoundingClientRect().top; if (low > 0) { this.el.scrollTop = 999; /* the board sticks to the top now */ this.el.scrollTop += box.getBoundingClientRect().top - bar.getBoundingClientRect().bottom - 8; } } /* on a low screen the page goes along, so that all of it is seen */ this.hooks.noise('horn', 0.3, 1); if (still() || !box.animate) return;
    box.querySelector('.hang').animate([{ transform: 'translateY(-130%) rotate(-7deg)' }, { transform: 'translateY(5%) rotate(5deg)', offset: 0.5, easing: 'ease-in-out' }, { transform: 'rotate(-3deg)', offset: 0.75, easing: 'ease-in-out' }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.4,0,.6,1)' }); box.querySelector('.beam').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    box.querySelector('h3').animate([{ transform: 'scale(2.2)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 260, delay: 480, fill: 'backwards', easing: 'ease-in' });
    [[12, 30, 380], [86, 22, 520], [27, 62, 660], [73, 55, 760], [8, 74, 900], [92, 70, 980], [40, 16, 1090], [62, 34, 1180]].forEach(([x, y, at]) => { const e = root.document.createElement('i'); e.className = 'flash'; e.style.cssText = `left:${x}%;top:${y}%`; e.setAttribute('aria-hidden', 'true'); box.append(e); e.animate([{ transform: 'scale(.2) rotate(0)', opacity: 0 }, { transform: 'scale(1) rotate(12deg)', opacity: 1, offset: 0.2 }, { transform: 'scale(.6) rotate(20deg)', opacity: 0 }], { duration: 230, delay: at, fill: 'both' }).onfinish = () => e.remove(); });
    for (const at of [380, 660, 980, 1180]) setTimeout(() => { if (box.isConnected && !this.el.hidden) this.hooks.noise('press', 0.25, 2.2); }, at); // the shutters
  }
  // both sweaters, each with its badge, and how hard they are
  // there: at their place, where the person's team is the one in white
  meet(i, t = C.tier(i), there) { const S = this.S, o = C.foe(S, i); return `<div class="meet">${Look.sweater(C.team(S, t, there).kit, S)}${Look.sweater(o.kit, o)}<i class="pin">${ours(C.mine(S, t))}</i><i class="pin">${badge(C.theirs(i, S))}</i>${this.level(i, t)}</div>`; }
  level(i, t) { const k = C.hard(this.S, i, t); return `<em class="lv lv${k}">${C.STEPS[k][0]}</em>`; } // how hard team i is for the person's as it is now, in league t
  side(t) { return t ? C.away(this.S, t) ? 'away' : 'home' : / 0/.test(C.starts(this.S)) ? 'early' : 'late'; }
  slot(t) {
    const S = this.S, T = C.TIERS[t], i = C.asks(S, t), v = C.called(S, t); if (i < 0) return `<section class="ask off" data-slot="${t}"><h4>${T.name}</h4><p>Booked up until your next game.</p></section>`;
    const o = C.teams(S)[i], ok = C.can(S, t), stay = this.stay[t] = this.wait[t] <= 0, k = this.side(t), row = (n, v) => `<li class="${way(v)}">${n}<b>${plus(v)}${NB}€</b></li>`, gate = k === 'home' ? C.came(S) * T.seat : 0; // a win: the bonus, and at home the tickets
    return `<section class="ask" data-slot="${t}"><div class="side ${k}">${SIDE[k]}<b>${t ? k === 'home' ? 'Home' : 'Away' : C.starts(S)}</b></div><h4>${v ? 'Friendly' : t ? T.name : 'Beer'}<small>${mins(t)} min${v ? '' : `, ${many(T.pts, 'point')}`}</small>${this.level(i, t)}${badge(C.theirs(i, S))}</h4>
<div class="who">${Look.sweater(o.kit, o)}<div><strong>${esc(o.name)}</strong><ul>${t ? row(k === 'home' ? 'Appearance' : RIDE[t], -C.price(S, t)) : ''}${row('Win', v ? C.FRIENDLY.win : T.win + gate)}</ul>${v ? `<p>${TOWN[v.n % TOWN.length]}</p>` : !t && S.guest ? `<p>${esc(C.full(S.guest))} plays for you</p>` : ''}</div><button data-do="ask" data-t="${t}" ${ok ? '' : 'disabled'} aria-label="${ok ? 'Play' : 'Can’t afford:'} ${esc(o.name)}${t ? k === 'home' ? ', at home' : ', away' : ''}">${ok ? 'Play' : NO}</button></div>${this.task(C.brings(S, t), t)}<i class="wait">${stay ? '' : `<u style="transform:${this.left(t)}"></u>`}</i></section>`;
  }
  // What came of the last game: what is on it. play() then lets the points, the ladder and the money move, and lays the whole of it out from the start, so that nothing jumps
  story(r) {
    if (this.tale !== r) { this.tale = r; this.told = performance.now(); this.length = still() ? 0 : null; this.cut = -1e9; }
    const S = this.S, o = C.foe(S, r.i), won = r.us > r.them, t = C.league(r), up = r.was - r.now, crowd = r.next - r.crowd, full = r.next >= C.seats(S), strong = t => `<p><strong>${t}</strong></p>`, above = C.ladder(S)[r.now - 2], Q = C.ladder(S), pics = this.places(Q);
    const say = r.title && won ? `${esc(S.name)} are the best team in the world.` : r.how === 3 ? `You gave up against ${named(S, r.i)}.` : r.how === 4 ? `The game against ${named(S, r.i)} was closed while you were behind.` : `${won ? 'You beat' : 'You lost to'} ${named(S, r.i)}${r.how === 2 ? ' after a shootout' : r.how ? ' in overtime' : ''}.${r.away && !won ? ' ' + EXCUSE[t][S.log.length % EXCUSE[t].length] : ''}`;
    return `<div class="card hero story"><div><h3>${r.title && won ? 'Champions!' : r.how === 3 ? 'Lost' : (won ? 'Won ' : 'Lost ') + Math.max(r.us, r.them) + '–' + Math.min(r.us, r.them)}</h3><p>${say}</p>
<div class="climb${pics.any ? ' pics' : ''}"><ol>${Q.map((t, k) => `<li data-i="${t.i}" class="${t.me ? 'me' : ''}"><b></b>${pics.pic(k)}<span>${esc(t.name)}</span><b></b></li>`).join('')}</ol></div>
<p class="gap">${up ? `${up > 0 ? 'Up' : 'Down'} ${many(Math.abs(up), 'place')}. ` : ''}${above ? `${many(above.pts - S.pts + 1, 'more point')} to pass ${esc(above.name)}.` : 'Nobody is ahead of you.'}</p></div>
<div><ul class="pay">${this.items(r).map(([n, v]) => `<li class="${way(v)}"><span>${n}</span><b data-v="${plus(v)}${NB}€"></b></li>`).join('')}<li><span>Total</span><b></b></li></ul><div class="fans"><span>${t ? 'Spectators' : 'Followers'}${full ? t ? `, sold${NB}out` : `, full${NB}house` : ''}</span><b data-v="${num(Math.max(r.crowd, r.next))}"></b>${crowd ? `<b class="${way(crowd)}" data-v="${plus(crowd)}"></b>` : full ? '' : '<em>Unchanged</em>'}</div><div class="later">${r.gone.length ? strong(`${esc(list(r.gone))} went home, as you could not pay.`) : ''}${r.owed ? strong(`You were ${euro(r.owed)} short for the wages. ${C.SAUSAGE} paid, and until they have it back you play in their pink, and half of what you earn is theirs.`) : S.debt ? `<p>You still owe ${C.SAUSAGE} ${euro(S.debt)}.</p>` : r.clear ? strong(`${C.SAUSAGE} are paid. You have your own sweaters back.`) : ''}${r.took.length ? strong(`${C.SHARK} came for his money. There was not enough, so he took your ${list(r.took.map(([k, n]) => small(C.GEAR[k].steps[n][0]).replace(/^a /, '')))} instead${r.off ? ', and let the rest go' : ''}.`) : r.off ? strong(`${C.SHARK} came for his money. You had ${r.paid ? 'too little' : 'none'}, and nothing worth taking. He let you off ${euro(r.off)}. This once, he said.`) : r.paid ? strong(`${C.SHARK} has his money back. He almost smiled.`) : S.loan ? `<p>You owe ${C.SHARK} ${euro(S.loan.owe)}, due ${this.when()}.</p>` : ''}${r.shame && (t || r.fine) ? strong(`${r.how === 3 ? 'Walking off is a humiliation' : 'That was a humiliation'}${r.fine ? '' : ', and only an empty cash box kept the fans from their sausages'}.`) : ''}${r.bye ? strong(`${esc(r.bye)} has left town with his team.`) : ''}${r.star ? strong(`${esc(r.star)} ${won ? '' : `liked ${r.us > 1 ? 'those goals' : 'that goal'}, and `}waits outside your dressing room.`) : ''}${this.opened(r)}${r.title && won ? `<p>The numbers of the eleven who began it all go up to the roof.</p>${this.roof()}` : ''}</div><button class="big" data-do="on">${r.title && won ? 'Play on' : r.star ? 'Let him in' : 'Get ready'}</button></div></div>`;
  }
  // the first win over a team of the NHL: its three best can be bought from now on, but not whoever waits outside anyway
  opened(r) { const S = this.S, first = r.i > 15 && r.i < C.LAST && !r.friendly && r.us > r.them && S.log.filter(l => l[0] === r.i && l[1] > l[2] && !l[4]).length === 1, A = first ? C.sale(S, r.i).filter(o => !o.is).map(o => o.p.name) : []; return A.length ? `<p>${esc(list(A))} can be bought ${C.shut(S) ? 'once you owe nothing' : 'now'}.</p>` : ''; }
  // the money of a game in the order it is counted, so that there is never less than nothing on the way: what is lent comes before the wages it pays
  // the third of a row keeps it when it is nothing
  items(r) {
    const won = r.us > r.them, t = C.league(r), back = r.how > 2 && t > 0 && !r.away;
    return [[r.away ? RIDE[t] : 'Appearance fee', -r.trip], [r.friendly ? 'Prize money' : t ? 'Win bonus from sponsors' : won ? 'The pot' : 'Your share of the pot', r.prize], [many(r.crowd, 'ticket') + (back ? ', paid back' : ''), r.gate, back], ['Big win: the fans stay for sausages', r.more], ...(r.task ? [[`${r.extra ? 'Task' : 'Task missed'}: ${esc(small(this.asked(r.task, r.who)))}`, r.extra, true]] : []),
      ['Back to ' + C.SAUSAGE, -r.back], ['Lent by ' + C.SAUSAGE, r.owed], ['Wages', -r.wages], ['Back to ' + C.SHARK, -r.paid], ['Sorry sausages for the fans', -r.fine]].filter(([, v, keep]) => v || keep);
  }
  // The report plays, one thing at a time: the points, the team on the ladder past the others or they past it, a rest, the money row by row, how many will come to the next game, and then whatever else there is to say, a line
  // at a time. All of it is worked out from S.last, and from the time alone, so that it can be drawn at any moment of it; the save was written before. length: how long it takes, 0: it is at its end. fresh: the page has just been made
  get running() { return !!this.report && this.length > 0 && performance.now() - this.told < this.length; }
  play(fresh) {
    const S = this.S, r = S && S.last, box = this.el.querySelector('.story'); if (!r || !box || !this.report || this.el.hidden) return; const size = root.innerWidth + 'x' + root.innerHeight; if (fresh) this.hand = false; else if (size !== this.size && !this.hand) fresh = true; this.size = size; // a phone that has been turned is measured anew
    const A = this.items(r), move = r.was - r.now, news = [...box.querySelectorAll('.later > *')];
    // T: when each part begins. rows: of each amount; fans: the spectators; news: each line below
    const T = { pts: 0.25 }; T.move = T.pts + (r.pts ? 0.45 : 0); T.gap = T.move + (move ? 0.4 + Math.min(0.4, Math.abs(move) * 0.1) : 0) + 0.1; let at = T.gap + REST; T.rows = A.map(([, v]) => { const w = at; at += v ? ROW : BARE; return w; }); T.fans = at; at += ROW; T.news = news.map((e, k) => at + k * NEWS); const end = news.length ? T.news[news.length - 1] + 0.3 : at; if (this.length === null) this.length = end * 1000;
    const t = this.running ? (performance.now() - this.told) / 1000 : 99, part = (a, d) => clamp((t - a) / d), soft = q => q * q * (3 - 2 * q), out = q => 1 - (1 - q) * (1 - q), cash = this.el.querySelector('.cash'), say = (e, v) => { if (e && e.textContent !== v) e.textContent = v; }, all = r.money - A.reduce((n, a) => n + a[1], 0);
    // the ladder: k is a team's place among the others, p the person's; whoever he passes makes way for him just then
    const q = move ? soft(part(T.move, T.gap - T.move - 0.1)) : part(T.pts, 0.3), p = r.was - 1 - move * q, ol = box.querySelector('ol'), n = Math.max(1, Math.round(ol.parentElement.clientHeight / STEP)), from = Math.max(0, Math.min(25 - n, p - (n - 1) / 2)), order = L => { const o = {}; L.filter(x => !x.me).forEach((x, k) => { o[x.i] = { k, pts: x.pts }; }); return o; };
    if (fresh || !this.sorted) this.sorted = [order(C.ladder(S, r)), order(C.ladder(S))]; const [X, Y] = this.sorted; for (const li of ol.children) { const i = +li.dataset.i, me = i < 0, a = X[i], b = Y[i], k = me ? 0 : a.k + (b.k - a.k) * q, at = me ? p : k + clamp(k + 1 - p), place = li.firstChild, pts = li.lastChild; li.style.transform = `translateY(${((at - from) * STEP).toFixed(1)}px)`; say(place, String(Math.round(at) + 1)); say(pts, num(me ? S.pts - r.pts * (1 - out(part(T.pts, 0.35))) : a.pts + (b.pts - a.pts) * q)); }
    // the money
    let sum = 0, tick = r.pts && t > T.pts && t < T.pts + 0.4 ? 1.9 : 0; const rows = box.querySelectorAll('.pay li'), fans = box.querySelector('.fans'), sign = (e, v) => { e.classList.toggle('up', v >= 0.5); e.classList.toggle('down', v <= -0.5); }, count = w => { const q = part(w + 0.12, COUNT); if (q > 0 && q < 1) tick = 1.6; return out(q); };
    A.forEach(([, v], j) => { const n = v ? v * count(T.rows[j]) : 0; rows[j].classList.toggle('in', t >= T.rows[j]); say(rows[j].lastChild, plus(n) + NB + '€'); sum += n; }); rows[A.length].classList.toggle('in', t >= (A.length ? T.rows[0] : T.fans)); /* a friendly that was lost has no amounts */ say(rows[A.length].lastChild, plus(sum) + NB + '€'); sign(rows[A.length], sum);
    const more = r.next - r.crowd, come = more ? Math.round(more * count(T.fans)) : 0, [, seats, by] = fans.children; fans.classList.toggle('in', t >= T.fans); say(seats, num(r.crowd + come)); if (more) say(by, plus(come));
    say(cash.children[0], euro(all + sum)); cash.children[0].className = digits(all + sum); say(cash.children[1], `${ord(Math.round(p) + 1)} of 25`); news.forEach((e, k) => e.classList.toggle('in', t >= T.news[k])); box.classList.toggle('there', t >= T.gap); box.classList.toggle('told', t >= end);
    if (fresh) { const b = this.el.querySelector('.bar'); this.way = null; this.el.scrollTop = 0; /* where a stuck board belongs cannot be asked while it sticks */ if (box.getBoundingClientRect().bottom > root.innerHeight) { // on a low screen the name makes room, and the page goes along with what is being told, so that neither the button nor the board ever lies over it, and the amount before it and the total are there too when there is room
      this.el.scrollTop = b.offsetTop - (parseFloat(getComputedStyle(b).top) || 4); const at = this.el.scrollTop, low = box.querySelector('.big').getBoundingClientRect().top - 12, top = b.getBoundingClientRect().bottom + 14 /* 8 of it is how far down what comes in still hangs */, to = e => e.getBoundingClientRect().bottom - low, most = e => e.getBoundingClientRect().top - top, total = to(rows[A.length]);
      let y = 0; const go = (w, v) => { v = Math.max(y, v); const s = [w, v - y]; y = v; return s; }; this.way = { at, now: at, steps: [...T.rows.map((w, j) => go(w, Math.max(to(rows[j]), Math.min(total, most(rows[Math.max(0, j - 1)]))))), ...[fans, ...news].map((e, k) => go(k ? T.news[k - 1] : T.fans, Math.min(to(e), most(e))))] }; } this.heard = null; if (still()) this.way = null; /* there it begins at the top, and the button stands below it all */ }
    if (this.way) { const w = this.way, top = this.el.scrollTop; if (Math.abs(top - w.now) > (w.hand ? 0.5 : 3)) { this.way = null; this.hand = true; } else { this.el.scrollTop = w.steps.reduce((y, [k, d]) => y + d * soft(part(k - 0.25, 0.3)), w.at); w.now = this.el.scrollTop; } }
    const now = [Math.round(p), tick ? Math.floor(t / 0.075) : 0], h = this.heard; this.heard = now; if (h && t < 99) { if (now[0] !== h[0]) this.hooks.noise('fall', 0.56, move > 0 ? 1.1 : 0.8); else if (now[1] > h[1]) this.hooks.noise('press', 0.16, tick); }
    if (t < 99) this.again(() => this.play()); else this.length = 0;
  }
  again(f) { root.cancelAnimationFrame(this.frame); this.frame = root.requestAnimationFrame(f); }
  // something bought is seen going off the total, or coming on to it
  // The rating goes up along with it, inside the same badge; a better badge is stamped on at once. from, to: the rating before and now
  spend(a, b, from, to) {
    const e = this.el.querySelector('.cash b'), t0 = performance.now(), B = this.el.querySelector('.cash .badge'), up = to > from && Look.grade(from) === Look.grade(to) && B.querySelector('text'), go = () => { if (!e.isConnected) return; const q = clamp((performance.now() - t0) / 420); const v = b + (a - b) * (1 - q) * (1 - q); e.textContent = euro(v); e.className = digits(v); if (up) { up.textContent = Math.round(from + (to - from) * q); if (q === 1) B.classList.add('up'); } if (q < 1) this.again(go); }; if (still()) return;
    const i = root.document.createElement('i'); i.textContent = (b > a ? '+' : '') + euro(b - a); e.after(i); setTimeout(() => i.remove(), 600); go();
  }

  // the retired numbers, as banners
  roof() { return `<ul class="roof">${this.S.ros.slice().sort((a, b) => a.num - b.num).map(p => `<li><b>${+p.num}</b><strong>${esc(p.name)}</strong><span>${esc(p.job)}</span></li>`).join('')}</ul>`; }
  // a man of the team, to be tapped. does: what a tap does, more: a line instead of his goals
  card(p, does, more) { const S = this.S, pk = does === 'slot' && C.men(S).find(q => q.id === this.pick); return `<button class="pl${pk && pk.id === p.id ? ' on' : ''}${pk && C.group(pk) !== C.group(p) ? ' off' : ''}${p.at ? ' star' : ''}" data-do="${does}" data-id="${+p.id}">${badge(C.rated(S, p))}<strong>${esc(p.name)}</strong><span>${p.at ? euro(C.wage(p)) + ' a game' : esc(p.job)}</span><span>${more || this.did(p)}</span></button>`; }
  // the guest: he is in the line-up of beer league only, so he cannot be tapped
  visitor(p) { const S = this.S; return `<div class="pl star">${badge(C.rated(S, p))}<strong>${esc(p.name)}</strong><span>In for ${esc(C.men(S).find(q => q.id % 100 === p.at).name)}</span><span>${this.did(p)}</span></div>`; }
  did(p) { return p.pos === 'G' ? 'Goalie' + (C.saved(p) === null ? '' : `, ${C.saved(p)}% saved`) : `${{ C: 'Centre', W: 'Wing', D: 'Defence' }[p.pos]}, ${+p.g} G ${+p.a} A`; }
  team() {
    const S = this.S, M = C.men(S), pk = M.find(p => p.id === this.pick); if (this.edit) return `<label class="nm">Name of your team<input data-name="team" data-of="${S.born}" value="${esc(S.name)}" maxlength="18"></label>${M.filter(p => !p.at).map(p => `<label class="nm">${+p.num}, ${esc(trade(p))}<input data-name="${+p.id}" data-of="${S.born}" value="${esc(p.name)}" maxlength="18"></label>`).join('')}<button class="ghost" data-do="edit">Done</button>`;
    const card = p => this.card(p, 'slot'), five = (n, a, b) => `<section class="unit"><h4>${n}</h4><div class="ps">${M.slice(...a).map(card).join('')}</div><div class="ps n2">${M.slice(...b).map(card).join('')}</div></section>`;
    if (this.market) { const o = this.chosen; return o ? this.offer(o) : this.stall(); } { const d = this.gym && C.warm(S); if (d) return this.hall(d); }
    return `${this.signed ? this.press(this.signed) : ''}${this.dealer()}${this.home === 'team' ? this.warm() : '' /* else it is in the shop */}<p class="two">${pk ? `Now tap who ${esc(pk.name)} should trade places with.` : 'Tap two players to swap them.'}</p>${S.guest ? `<section class="unit"><h4>In beer league</h4><div class="ps n2">${this.visitor(S.guest)}</div></section>` : ''}${five('1st line', [0, 3], [6, 8])}${five('2nd line', [3, 6], [8, 10])}<section class="unit"><h4>Goalie</h4><div class="ps n2">${card(M[10])}</div></section>${!pk || !pk.at || S.game ? '' : this.free ? `<div class="card"><p>${esc(C.full(pk))} goes home, and ${esc(S.ros.find(q => q.id === pk.at).name)} is back in his place.${this.worth(pk) ? ` To have him back costs ${euro(this.worth(pk))}.` : ''}</p><div class="row"><button data-do="stay">Keep him</button><button data-do="freed" data-id="${+pk.id}">Let him go</button></div></div>` : `<button class="ghost" data-do="free">Let ${esc(pk.name)} go</button>`}${S.won ? `<h4>Retired numbers</h4>${this.roof()}` : ''}${this.crests(S.mark, S.kit)}<button class="ghost" data-do="edit">Rename team and players</button>${this.rest()}${this.mover()}${this.full ? `<button class="ghost" disabled>${WORD[MOST][0].toUpperCase() + WORD[MOST].slice(1)} careers at most</button>` : '<button class="ghost" data-do="anew">New career</button>'}${this.sure ? `<div class="card"><p>This deletes the whole career of ${esc(S.name)} for good.</p><div class="row"><button data-do="keep">Keep it</button><button data-do="wipe">Delete it</button></div></div>` : '<button class="ghost" data-do="quit">Delete this career</button>'}`;
  }
  // the careers there are, once there is more than one: a tap on another one and it is up
  rest() { const A = this.all; return A.length < 2 ? '' : `<h4>Careers</h4>${A.map(([n, S]) => `<button class="lender mine" data-do="turn" data-n="${n}" ${S === this.S ? 'disabled aria-current="true"' : ''}>${Look.sweater(C.wear(S), S)}<span><strong>${esc(S.name)}</strong>${ord(C.place(S))} of 25, <b>${euro(S.money)}</b></span></button>`).join('')}`; }
  mover() {
    const S = this.anew ? null : this.S; if (!this.move) return `<button class="ghost" data-do="move">${S ? 'Back up or move this career' : 'Bring a career from elsewhere'}</button>`;
    return `<div class="card">${this.said ? `<p role="status"><strong>${this.said}</strong></p>` : ''}${S ? `<h4 style="margin-top:0">Take this career along</h4><p>Copy it, then paste it into the game somewhere else, or into a note as a backup.</p>${this.blocked ? `<textarea id="cout" readonly aria-label="Your career as text">${esc(this.words())}</textarea>` : ''}<button class="big next" data-do="copy">Copy career</button>${this.full ? '' : '<h4>Bring a career in</h4>'}` : '<h4 style="margin-top:0">Bring a career in</h4><p>Where you play now, open the career, then Team, and tap “Back up or move this career”. Copy it and paste it here.</p>'}${S && this.full ? '' : `<textarea id="cpaste" placeholder="Paste the career here" aria-label="Paste a career here" autocapitalize="off" autocorrect="off" spellcheck="false">${esc(this.text)}</textarea>`}<div class="row"><button data-do="move">Close</button>${S && this.full ? '' : '<button data-do="load">Load career</button>'}</div></div>`;
  }

  // the loan shark's own page, behind a button in the shop
  hai() {
    const S = this.S, A = C.lends(S), n = S.log.length, say = S.debt ? SAYS.pink : (S.loan ? SAYS.owes : SAYS.offer)[n % 4];
    return `<div class="card hero">${HAI}<h3>${C.SHARK}</h3><p>“${say}”</p>${S.loan ? `<ul class="pay"><li><span>You owe him</span><b>${euro(S.loan.owe)}</b></li><li><span>Due</span><b>${this.when()}</b></li></ul><button class="big next" data-do="repay" ${S.money >= S.loan.owe && !S.game ? '' : 'disabled'}>${S.money >= S.loan.owe ? 'Pay him now' : 'Not enough money'}</button>` : A.map(o => `<div class="lend"><p><span><b>${euro(o.now)}</b> now</span><span><b>${euro(o.back)}</b> back after ${WORD[o.games]} games</span></p><button data-do="borrow" data-v="${o.now}" aria-label="Borrow ${euro(o.now)}">Take it</button></div>`).join('')}<button class="ghost" data-do="noshark">Back to the shop</button></div>
<p class="note">${S.debt ? `You owe ${C.SAUSAGE} ${euro(S.debt)}. Nobody else lends to a team in pink.` : S.game ? 'There is a game to finish first.' : 'If you cannot pay in time, he takes gear.'}</p>`;
  }
  // What one has stands beside what one could buy next. At the last step what one has takes the whole shelf. Every card keeps its height whatever is on it, as a finger may be on its way to the one below
  shop() {
    if (this.shark) return this.hai(); { const d = this.gym && C.warm(this.S); if (d) return this.hall(d); } const S = this.S, full = Math.round(S.fans * 100), pic = (k, n) => `<span class="pic">${Goods.picture(k, n, C.wear(S))}</span>`; return this.warm() + `<button class="lender" data-do="shark">${HAI}<span>${S.loan ? `<strong>You owe ${C.SHARK} ${euro(S.loan.owe)}</strong>Due ${this.when()}` : `<strong>Short of money?</strong>${C.SHARK} lends, at a price`}</span></button>` + (S.game ? '<p>There is a game to finish first.</p>' : '') + `<div class="goods">${C.KINDS.map(k => {
      const G = C.GEAR[k], n = S.gear[k], [now] = C.step(S, k), up = C.coming(S, k), ok = up && S.money >= up[1] && !S.game, does = k === 'rink' ? C.sells(S) ? `${num(C.seats(S))} seats, ${full}% full` : 'Tickets are sold from Liiga on' : G.does, who = k === 'coach';
      return `<section class="gear${up ? '' : ' best'}" data-kind="${k}"><h4>${G.name}<span class="chem" aria-label="Step ${n} of ${G.steps.length - 1}">${G.steps.slice(1).map((_, i) => `<i class="${i < n ? 'f' : ''}"></i>`).join('')}</span></h4><p class="does"><small>${does}</small></p><div class="shelf"><figure class="got">${pic(k, n)}<figcaption>${now}</figcaption></figure>${up ? `<svg viewBox="0 0 10 14" aria-hidden="true"><path d="M2 2l6 5-6 5" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg><figure class="nxt">${pic(k, n + 1)}<figcaption><strong>${up[0]}</strong></figcaption></figure>` : ''}</div>${up ? `<div class="deal"><p><small>${k === 'rink' ? `${num(G.seats[n + 1])} seats` : `Your team ${rise(C.mine(S), C.mine({ ros: S.ros, stars: S.stars, gear: { ...S.gear, [k]: n + 1 } }))}`}${who ? `<br>Gets ${percent(n + 1)} of what a game brings` : ''}</small></p><button data-do="buy" data-k="${k}" ${ok ? '' : 'disabled'} aria-label="${who ? 'Hire: ' + small(up[0]) : 'Buy ' + up[0]} for ${euro(up[1])}">${euro(up[1])}</button></div>` : `<p class="note">${who ? `Gets ${percent(n)} of what a game brings` : ''}</p>`}</section>`;
    }).join('')}</div>`;
  }
  // Something has just been bought. It is in the save, and the page shows it: this only lets one see it arrive. The old thing drops out of its place and the new one comes over from the right; from the step of the pros on it is held up on the way.
  // A new rink, and the last step of anything, fill the card first, but never the button below: whatever a finger does there meanwhile is seen, and counts. seats: how many there were
  unpack(k, seats) {
    const S = this.S, n = S.gear[k], big = grand(k, n), fine = n > 2, box = this.el.querySelector(`.gear[data-kind="${k}"]`), [what, vol, rate] = SOUNDS[k], land = still() ? 0 : big ? 1080 : fine ? 430 : 260, noise = () => { if (!box.isConnected || this.el.hidden) return; this.hooks.noise(what, vol, rate); if (big && k !== 'rink') this.hooks.noise('horn', 0.12, 1.3); };
    if (!box) return; if (!land) return noise(); this.hooks.noise('press', 0.5, 1.2); setTimeout(noise, big ? 120 : land); if (!box.animate) return;
    const make = (cls, html, css) => { const e = root.document.createElement('div'); e.className = cls; e.setAttribute('aria-hidden', 'true'); e.innerHTML = html; if (css) e.style.cssText = css; return e; }, R = box.getBoundingClientRect(), at = e => { const r = e.getBoundingClientRect(); return { x: r.left - R.left - box.clientLeft, y: r.top - R.top - box.clientTop, w: r.width, h: r.height }; }, got = box.querySelector('.got .pic'), nxt = box.querySelector('.nxt'), G = at(got), N = nxt && at(nxt.querySelector('.pic')), F = at(box.querySelector('.shelf')), one = (F.w - 24) / 2 /* how wide one of two pictures is, as in the styles */, end = (a, e) => { a.onfinish = () => e.remove(); }, soft = 'cubic-bezier(.2,.9,.3,1)';
    const old = make('pic old', Goods.picture(k, n - 1, C.wear(S)), `left:${F.x}px;top:${F.y}px;width:${one}px;height:${one * 0.65}px`), drop = () => end(old.animate([{ transform: 'none' }, { transform: `translate(-14px,${one * 0.6}px) rotate(-11deg)`, opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }), old);
    box.querySelectorAll('.chem i')[n - 1].animate([{ background: '#fff', transform: 'scale(1)' }, { background: '#fff', transform: 'scale(1)', offset: 0.02 }, { transform: 'scale(1.9)', offset: 0.35 }, { transform: 'none' }], { duration: 340, delay: land, fill: 'backwards' }); if (nxt) nxt.animate([{ transform: 'translateX(34px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 230, delay: land - 60, easing: soft, fill: 'backwards' });
    if (!big) {
      const dx = N.x - G.x; box.append(old); drop();
      got.classList.add('in'); got.animate([{ transform: `translateX(${dx}px)` }, ...(fine ? [{ transform: `translate(${dx * 0.5}px,8px) scale(1.24)`, offset: 0.42, easing: 'ease-in' }] : []), { transform: 'scale(1.05)', offset: 0.74 }, { transform: 'none' }], { duration: land / 0.74, easing: fine ? 'ease-out' : 'cubic-bezier(.5,0,.4,1)' }).onfinish = () => got.classList.remove('in');
      if (fine) { const g = make('gleam', ''); got.append(g); end(g.animate([{ transform: 'translateX(-110%)' }, { transform: 'translateX(230%)' }], { duration: 420, delay: land, fill: 'both' }), g); } return;
    }
    const H = at(box.querySelector('.deal, .note')).y - 2, W = box.clientWidth, w = Math.min(W - 20, (H - 18) * 160 / 104), h = w * 104 / 160, x = (W - w) / 2, y = (H - h) / 2, seen = k === 'rink' ? '' : C.step(S, k)[0], st = make('stage', `<div class="pic">${Goods.picture(k, n, C.wear(S))}<div class="gleam"></div></div><b>${seen}</b>`, `height:${H}px`), p = st.firstChild, b = st.lastChild, ms = 1380;
    p.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`; st.prepend(old); box.append(st); drop(); const all = st.animate([{ background: '#d3e4ee' }, { background: '#d3e4ee', offset: 0.6 }, { background: '#d3e4ee00', offset: 0.78 }, { background: '#d3e4ee00' }], { duration: ms, fill: 'forwards' }); end(all, st);
    p.animate([{ transform: 'scale(.5)', opacity: 0 }, { transform: 'scale(1.04)', opacity: 1, offset: 0.14 }, { transform: 'none', offset: 0.2 }, { transform: 'none', offset: 0.6, easing: 'cubic-bezier(.5,0,.2,1)' }, { transform: `translate(${G.x + G.w / 2 - x - w / 2}px,${G.y + G.h / 2 - y - h / 2}px) scale(${G.w / w})`, offset: land / ms }, { transform: `translate(${G.x + G.w / 2 - x - w / 2}px,${G.y + G.h / 2 - y - h / 2}px) scale(${G.w / w})` }], { duration: ms, fill: 'forwards' });
    b.animate([{ transform: 'translate(-50%,14px)', opacity: 0 }, { transform: 'translate(-50%,14px)', opacity: 0, offset: 0.1 }, { transform: 'translate(-50%,0)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,0)', opacity: 1, offset: 0.58 }, { transform: 'translate(-50%,0)', opacity: 0, offset: 0.66 }, { transform: 'translate(-50%,0)', opacity: 0 }], { duration: ms, fill: 'forwards' }); p.querySelector('.gleam').animate([{ transform: 'translateX(-110%)' }, { transform: 'translateX(230%)' }], { duration: 480, delay: 280, fill: 'both' });
    if (seats) { const to = C.seats(S), go = () => { if (!st.isConnected) return; const q = clamp(((all.currentTime || 0) - 180) / 420); b.textContent = num(seats + (to - seats) * q * (2 - q)) + ' seats'; if (q < 1) root.requestAnimationFrame(go); }; go(); } // the seats count up, by the clock of what moves
  }

  // the clubs of the ladder with their logos, and the person's own team with its crest
  places(L) { const S = this.S; return Look.places(L.map(t => t.me ? { name: S.name, mark: S.mark, kit: S.kit } : t)); }
  // what the others played in the latest round: letters and score only, the NHL first as on the ladder, and last a game across the leagues
  // top, names: the ladder below it and its pictures, as a club has the same one in both
  round(top, names) { const S = this.S, T = C.teams(S), A = C.latest(S); return A.length ? `<ul class="round${names.any ? ' pics' : ''}" aria-label="Latest results">${A.map(([i, j, x, y]) => `<li>${[[i, x, x > y], [j, y, y > x]].map(([k, n, won]) => `<span${won ? ' class="won"' : ''}>${names.pic(top.findIndex(t => t.i === k))}<abbr title="${esc(T[k].name)}">${esc(T[k].short)}</abbr><b>${+n}</b></span>`).join('')}</li>`).join('')}</ul>` : ''; }
  // each team with its games, wins, losses, those in overtime among them, and goals for and against below the name, as side by side they do not fit on a phone: only while the button in the head is on, which the phone remembers (mark). A line where two leagues part, but none where they have mixed
  ladder() {
    const S = this.S, on = this.stats, parts = (A, k) => { const O = A.map((r, j) => [r.tier, j]).filter(([t]) => t !== undefined), n = O.findIndex(([, j]) => j === k); return n > 0 && O[n][0] < O[n - 1][0] && O.every(([t], m) => m < n ? t > O[n][0] : t <= O[n][0]); }, row = r => { const [w, l, o] = C.record(S, r.me ? undefined : r.i), [f, a] = C.goals(S, r.me ? undefined : r.i); return `<span class="nums"><i>${w + l + o}</i><i>${+w}</i><i>${l + o}</i><i>${+f} - ${+a}</i></span>`; }, G = S.log.slice(-8).reverse(), top = C.ladder(S), names = this.places(top); return `${S.won ? `<div class="card hero"><div class="meet cup">${Look.sweater(C.wear(S), S)}</div><h3>Champions!</h3><p>${esc(S.name)} beat the ${whole(C.foe(S, S.log[S.won - 1][0]).name)} in game ${+S.won}. You can play on for as long as you like.</p><button class="ghost" data-do="credits">Credits</button></div>` : ''}${S.won ? '' : this.peak(C.place(S) > 1)}${this.round(top, names)}<table class="tbl ranks${names.any ? ' pics' : ''}"><thead><tr><th><span class="place"><i></i>${names.any ? '<span></span>' : ''}${on ? '<span class="nums"><i>GP</i><i>W</i><i>L</i><i>GF - GA</i></span>' : ''}</span></th><th aria-label="Rated"><button class="stats" data-do="stats" aria-pressed="${on}"><span>Stats</span></button></th><th>Pts</th></tr></thead><tbody>${top.map((r, k) => `<tr class="${[r.me ? 'me' : '', parts(top, k) ? 'part' : ''].filter(Boolean).join(' ')}"><td>${names.cell(k, on ? row(r) : '')}</td><td class="rt">${r.me ? ours(C.mine(S)) : badge(C.theirs(r.i, S))}</td><td><b>${+r.pts}</b></td></tr>`).join('')}</tbody></table>${G.length ? `<h4>Your last games</h4><ul class="res">${G.map(([i, a, b, how, free]) => `<li><span>${a > b ? 'Won' : how === 3 ? 'Gave up' : 'Lost'}</span><b>${how === 3 ? '' : `${+a}–${+b}`}</b><span>${whole(C.foe(S, i).name)}${free ? ', friendly' : ''}</span></li>`).join('')}</ul><p class="note">${many(S.log.length, 'game')}, ${many(S.log.filter(x => x[1] > x[2]).length, 'win')}.</p>` : ''}`;
  }
}
const ahead = S => S.log.length * 100 + C.KINDS.reduce((n, k) => n + S.gear[k], 0) + (S.game ? 50 : 0); // how far a career has got
root.HockeyClimber = Climber;
})(window);
