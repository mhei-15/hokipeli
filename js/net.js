// Two people on two phones. Each phone works out the whole match for itself, and only taps go over the line: `Link` is the line through the relay (relay/worker.js),
// `Pace` keeps the two matches in step, `Pair` is the whole of it from finding each other to playing again. No page and no drawing in here, so it also runs in Node.
(function (root) {
'use strict';
const RELAY = 'wss://kaukalo-relay.unknown92.workers.dev'; // of relay/. Without one nobody can play a friend
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';     // of a code: none that look alike
const WHY = { 4404: 'none', 4409: 'taken', 4403: 'full', 4408: 'elsewhere', 4410: 'old' }; // why the relay closed the line for good. After anything else we come back, 1000 too: that a friend has left is said in words (!left)
const cent = v => Math.round(v * 100) / 100 + 0, clamp = (v, a, b) => v < a ? a : v > b ? b : v, whole = v => Number.isInteger(v);
const secret = (n, set) => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => set[v % set.length]).join('');

// ---------- the line ----------
// Comes back by itself when it breaks, for two minutes (of the page running: a locked phone stands still). make: a new game, until one has begun. on: seat(0|1), there(true|false) the other one, text(s), line(true|false) our own, end(why)
class Link {
  constructor(o) { Object.assign(this, { relay: RELAY, tries: 0, last: 0, out: 0, looked: Date.now(), over: false, on: {} }, o); this.key = this.key || secret(24, LETTERS); this.open(); this.beat = setInterval(() => this.watch(), 1000); }
  open() {
    clearTimeout(this.again); const ws = this.ws = new (this.Socket || WebSocket)(`${this.relay}/game/${this.code}?key=${this.key}${this.make ? '&make=1' : ''}`); this.last = Date.now();
    ws.onmessage = e => { if (ws !== this.ws || this.over) return; this.last = Date.now(); const t = String(e.data);
      if (t === 'pong') return; if (t[0] !== '!') { this.on.text(t); return; } if (t.startsWith('!seat')) { this.tries = this.out = 0; this.up = true; this.on.seat(+t[6]); this.on.line(true); } else if (t === '!there') this.on.there(true); else if (t === '!gone') this.on.there(false); else if (t === '!left') this.end('left'); };
    ws.onclose = e => { if (ws === this.ws && !this.over) this.down(WHY[e.code]); }; ws.onerror = () => { };
  }
  down(why) {
    // Once can be an older try of our own that got there late. Again soon, while a new game waits, is the same page open twice, and the two would throw each other out for ever
    if (why === 'elsewhere' && (!this.make || !(Date.now() - this.bumped < 10e3))) { this.bumped = Date.now(); why = ''; }
    if (why) { this.end(why); return; } if (this.up) { this.up = false; this.on.line(false); }
    const ws = this.ws; this.ws = null; try { ws && ws.close(); } catch (e) { } clearTimeout(this.again); this.again = setTimeout(() => this.open(), Math.min(4000, 300 * 2 ** this.tries++));
  }
  // A line can be dead without anybody saying so, above all after the phone was locked
  watch() { if (this.over) return; const now = Date.now(); if (!this.up && (this.out += Math.min(2000, now - this.looked)) > 120e3) { this.end('lost'); return; } this.looked = now; if (!this.ws) return; const quiet = Date.now() - this.last; if (quiet > 7000) this.down(); else if (quiet > 2500 && this.ws.readyState === 1) try { this.ws.send('ping'); } catch (e) { } }
  wake() { if (this.over) return; this.out = this.tries = 0; this.looked = Date.now(); if (!this.ws) this.open(); else if (Date.now() - this.last > 3000) this.down(); } // back from the background
  send(t) { if (this.up && this.ws && this.ws.readyState === 1) try { this.ws.send(t); return true; } catch (e) { } return false; }
  end(why) { if (this.over) return; this.over = true; clearInterval(this.beat); clearTimeout(this.again); const ws = this.ws; this.ws = null; try { ws && ws.close(); } catch (e) { } this.on.end(why); }
  bye() { if (this.over) return; this.send('!bye'); this.over = true; clearInterval(this.beat); clearTimeout(this.again); const ws = this.ws; setTimeout(() => { try { ws && ws.close(); } catch (e) { } }, 300); }
}

// ---------- in step ----------
// Every tap gets a step of the match at which it counts, a little ahead, and counts at that step on both phones. Each phone keeps telling the other up to which step
// it has told everything (h). Nobody steps past what he knows of the other one, so the two can wait for each other but never part. How far ahead (lead) follows the line:
// each says how much he had to spare, and the other one adjusts. Everything not yet confirmed is said again each time, so a broken line loses nothing.
const SAY = 50, IDLE = 250, LOOK = 240, LEAD = [8, 60]; // ms between two messages, and when there is nothing new; steps between two looks at the sum; least and most lead
class Pace {
  constructor(o) { Object.assign(this, { u: 0, n: 0, h: -1, H: -1, seen: -1, lead: 16, mine: [], theirs: [], sums: new Map(), told: null, apart: 0, spare: 99, was: 99, spareT: 0, setT: 0, stall: 0, said: -1e9, saidH: -1, echo: null, rtt: 0, their: null, urgent: false }, o); }
  // May the next step be taken?
  ready(now) {
    if (now - this.spareT > 1000) { this.spareT = now; this.was = this.spare; this.spare = 99; } // the least there was to spare in the last second or two
    if (this.n <= this.H) { if (this.stall) { const s = now - this.stall; if (s < 500) this.spare = Math.min(this.spare, -Math.ceil(s * 0.12)); this.stall = 0; } else this.spare = Math.min(this.spare, this.H - this.n); return true; } // a long wait is a pause or a replay, not the line
    this.stall = this.stall || now; return false;
  }
  // What counts at this step: [team, tap], in the same order on both phones
  due() { const of = (L, u) => L.filter(t => t[0] === this.n).map(t => [u, t[1]]), a = of(this.mine, this.u), b = of(this.theirs, 1 - this.u); return this.u ? [...b, ...a] : [...a, ...b]; }
  // A step has been taken. sum: a function that gives the state of play in one number
  took(sum) {
    this.n++; if (this.n % 120 === 0) { this.mine = this.mine.filter(t => t[0] >= this.n || t[0] > this.seen); this.theirs = this.theirs.filter(t => t[0] >= this.n); }
    if (this.n % LOOK === 0) { this.sums.set(this.n, sum()); this.sums.delete(this.n - LOOK * 8); this.compare(); }
  }
  compare() { if (this.told && this.sums.has(this.told[0]) && this.sums.get(this.told[0]) !== this.told[1]) this.apart = this.apart || this.told[0]; }
  // Kept as the other one will get it: over the line -0 becomes 0, and the two phones must work with the very same
  tap(t) { t = JSON.parse(JSON.stringify(t)); const s = Math.max(this.h + 1, this.n + this.lead); this.mine.push([s, t]); this.h = s; this.urgent = true; return s; }
  // taps of our own that do not count yet
  waiting() { return this.mine.filter(t => t[0] >= this.n).map(t => t[1]); }
  // How fast to play: whoever is ahead of the other goes a hair slower, so that both wait equally little
  rate(now) { if (!this.their) return 1; const at = this.their.n + Math.min(200, now - this.their.t + this.rtt / 2) * 0.12; return 1 - clamp((this.n - at) / 150, -0.05, 0.05); }
  // Called every frame: the next message, or null if it is not time yet
  say(now) {
    const h = Math.max(this.h, this.n + this.lead); if (!this.urgent && now - this.said < (h > this.saidH ? SAY : IDLE)) return null; this.urgent = false; this.said = now; this.h = this.saidH = h;
    const last = Math.floor(this.n / LOOK) * LOOK, spare = Math.min(this.spare, this.was); return [this.n, h, this.H, spare, this.mine.filter(t => t[0] > this.seen), this.sums.has(last) ? [last, this.sums.get(last)] : 0, Math.round(now), this.echo ? [this.echo[0], Math.round(now - this.echo[1])] : 0];
  }
  // A message of the other one's. False if it makes no sense
  hear(m, now) {
    if (!Array.isArray(m) || m.length !== 8) return false; const [n, h, seen, spare, taps, sum, clock, echo] = m;
    if (![n, h, seen, spare, clock].every(Number.isFinite) || !Array.isArray(taps) || taps.length > 400 || !taps.every(t => Array.isArray(t) && whole(t[0]) && good(t[1])) || h > this.n + 2000) return false;
    for (const t of taps) if (t[0] > this.H && t[0] <= h) this.theirs.push(t); this.H = Math.max(this.H, h); this.seen = Math.max(this.seen, Math.min(seen, this.h)); if (!this.their || n >= this.their.n) this.their = { n, t: now }; this.echo = [clock, now];
    if (Array.isArray(sum) && (!this.told || sum[0] > this.told[0])) { this.told = sum; this.compare(); } if (Array.isArray(echo)) { const r = now - echo[0] - echo[1]; if (r >= 0 && r < 5000) this.rtt = this.rtt ? this.rtt * 0.9 + r * 0.1 : r; }
    // More lead at once when he ran short, and then a while to see what it did; less only bit by bit
    if (this.held) return true; // in a pause the lead stays, or the other one would get a few steps further each time it grows
    if (spare < 2 && now > this.setT) { this.setT = now + 2500; this.lead = clamp(this.lead + Math.min(16, 4 - spare), ...LEAD); } else if (spare > 6 && spare < 99 && now > this.setT) { this.setT = now + 800; this.lead = clamp(this.lead - 1, ...LEAD); }
    return true;
  }
}

// ---------- taps ----------
// What goes over the line is what a tap meant, not where it was: by the time it counts, the men have moved on.
// ['p', i] to the i-th man of T.all, 6 the goalie; ['o', x, y] into space; ['s', aim, high, held]; ['w', aim, high, back] a swipe after it; ['t'] a one-timer after the pass that waits; ['l'] finger up; ['g', on] goalie out;
// ['d', angle, when] a flick at a faceoff, with the time of the match at which the finger moved;
// alone with the goalie: ['f', x, z] at that spot of the net, ['c', d] cut across by d feet, from where he is by then
const FORM = { p: t => whole(t[1]) && t[1] >= 0 && t[1] < 7, o: t => Number.isFinite(t[1]) && Number.isFinite(t[2]), s: t => [-1, 0, 1].includes(t[1]) && [-1, 0, 1].includes(t[2]) && (t[3] === 0 || t[3] === 1), f: t => Number.isFinite(t[1]) && Number.isFinite(t[2]), c: t => Number.isFinite(t[1]), t: () => true, l: () => true, w: t => [-1, 0, 1].includes(t[1]) && [-1, 0, 1].includes(t[2]) && (t[3] === 0 || t[3] === 1), g: t => t[1] === 0 || t[1] === 1, d: t => Number.isFinite(t[1]) && Number.isFinite(t[2]) }, good = t => Array.isArray(t) && typeof t[0] === 'string' && Object.hasOwn(FORM, t[0]) && FORM[t[0]](t);
// does it, through run(f, args): the same on both phones
const side = (v, w) => v > w ? 1 : v < -w ? -1 : 0;
function count(M, u, t, run) {
  const T = M.teams[u]; switch (t[0]) {
    case 'p': { const p = t[1] === 6 ? T.g : T.all[t[1]]; if (t[1] === 6 ? M.puck.c !== p : !T.sk.includes(p)) return null; const two = M.again(p.x, p.y, p, u); if (two) return two.on ? two.then ? run('tapThen', [u]) : run('tapShoot', [0, 0, false, u]) : null; return run('tapPass', [p.x, p.y, u]); } // he may have been passed to since: then it is a second tap
    case 'o': return run('tapPass', [t[1], t[2], u]);
    case 's': return run('tapShoot', [t[1], t[2], !!t[3], u]);
    case 't': return T.queue && T.queue.k === 'pass' ? run('tapThen', [u]) : run('tapShoot', [0, 0, false, u]);
    case 'f': { const c = M.puck.c; if (!M.solo && c && c.team === u && c.pos !== 'G') return run('tapShoot', [side(t[1], 1.5), side(t[2] - 1.8, 0.7), false, u]); return run('fire', [t[1], t[2], u]); } // caught in the meantime, but the puck is still his: then an ordinary shot at that side, or a dump-in from outside the zone, as with the Shoot button
    case 'c': return M.solo ? run('cut', [M.solo.p.x + t[1], u]) : null;
    case 'w': return run('swipe', [t[1], t[2], !!t[3], u]);
    case 'l': return run('lift', [u]);
    case 'g': return run('pullUser', [!!t[1], u]);
    case 'd': return run('flick', [t[1], t[2], u]);
  }
}
// The match as it will be once the taps on their way have counted, to see what another tap would do. A copy: nothing is touched
function soon(M, u, taps) { const C = M.copy(); for (const t of taps) count(C, u, t, (f, a) => C[f](...a)); C.ev.length = 0; return C; }
const man = (T, p) => p === T.g ? 6 : T.all.indexOf(p), back = (M, C, u, r) => r && r.to ? Object.assign({}, r, { to: r.to === C.teams[u].g ? M.teams[u].g : M.teams[u].all[C.teams[u].all.indexOf(r.to)] }) : r;
// f and its arguments as main.js would call them on M. Gives what goes over the line (or null: this tap does nothing) and what it will do, for the ring on the ice
function mean(M, u, taps, f, a) {
  if (f === 'lift') return { t: ['l'], r: true }; if (f === 'pullUser') return { t: ['g', a[0] ? 1 : 0], r: true }; if (f === 'flick') { const D = M.faceoff, n = M.state === 'faceoff' && D && !(D.q[u] && D.q[u].a !== null) && !taps.some(t => t[0] === 'd' && D.down && t[2] >= D.down); return { t: n ? ['d', cent(a[0]), Math.round(a[1] * 1e4) / 1e4] : null, r: n }; } if (f === 'swipe') return { t: ['w', a[0] || 0, a[1] || 0, a[2] ? 1 : 0], r: true }; if (f === 'tapThen') return { t: ['t'], r: true };
  if (f === 'fire' || f === 'cut') { const C = soon(M, u, taps), t = f === 'fire' ? ['f', cent(a[0]), cent(a[1])] : ['c', M.solo ? cent(a[0] - M.solo.p.x) : 0], r = !!C.solo && count(C, u, t, (g, b) => C[g](...b)); return { t: r ? t : null, r }; }
  const C = soon(M, u, taps), args = f === 'tapPass' ? [a[0], a[1]] : [a[0] || 0, a[1] || 0, !!a[2]], r = C[f](...args, u); if (!r) return { t: null, r: null };
  return { t: f === 'tapShoot' ? ['s', args[0], args[1], args[2] ? 1 : 0] : r.to ? ['p', man(C.teams[u], r.to)] : ['o', cent(r.pt[0]), cent(r.pt[1])], r: back(M, C, u, r) };
}
function again(M, u, taps, x, y, same) { const C = soon(M, u, taps), i = same ? man(M.teams[u], same) : -1, r = C.again(x, y, i < 0 ? null : i === 6 ? C.teams[u].g : C.teams[u].all[i], u); return back(M, C, u, r); }

// Do both phones have the same game? Two versions of it would play two different matches. text(name): gives, or promises, what is in js/name.js. The files themselves,
// because constants inside them count as much as functions; and what is running, in case a newer file has been stored since the page was opened
async function version(text) {
  const { Match } = root.Hockey, P = Match.prototype, run = [Match, JSON.stringify(root.HockeySolo), ...Object.getOwnPropertyNames(P).sort().map(k => Object.getOwnPropertyDescriptor(P, k).value), ...Object.getOwnPropertyNames(root.HockeyAI).sort().map(k => root.HockeyAI[k])].map(String); let h = 7;
  const s = (await Promise.all(['engine', 'spots', 'ai', 'solo', 'liiga', 'league', 'net'].map(text))).concat(run).join('\n'); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x5BD1E995) ^ h >>> 13; return h >>> 0;
}

// ---------- the two of them ----------
// on: code(c) made up, seat(0|1) the relay has us (0 made the game: now the code is good), met(), go({ seed, period, clubs, user }) a match begins, wait(why) the other one is not here or has paused, or null; end(why) for good
// Make a game: new Pair({ ver, club, period, on }), ver from version(). Join one: new Pair({ ver, club, code, on }). Back to our own after the page was closed: { make: true, code, key } as they were. clubs: how many there are to choose from.
// The page calls frame() every frame, also while paused, and wake() when it comes back from the background. It needs a way out of its own while it waits
class Pair {
  constructor(o) { Object.assign(this, { game: 0, ver: 0, clubs: 99, away: true, heard: 0, paused: false, held: false, more: 0, theirMore: 0, pace: null, on: {} }, o); this.make = this.make || this.code === undefined; this.key = this.key || secret(24, LETTERS); if (this.code !== undefined) { this.code = String(this.code).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!/^[A-Z2-9]{6}$/.test(this.code)) { setTimeout(() => this.done('none')); return; } } this.dial(); }
  dial() {
    if (this.code === undefined) { this.code = secret(6, LETTERS); this.on.code && this.on.code(this.code); }
    const line = { seat: s => { this.seat = s; this.away = true; this.tell(); this.on.seat && this.on.seat(s); }, there: on => { this.away = !on; if (on) this.greet(); this.tell(); }, line: on => { this.cut = !on; this.tell(); }, text: t => this.text(t), end: why => { if (why === 'taken' && this.make && !this.game) { this.code = undefined; this.dial(); return; } this.done(why === 'none' && this.game ? 'left' : why); } };
    this.link = this.wire ? this.wire(this, line) : new Link({ relay: this.relay || RELAY, code: this.code, key: this.key, make: this.make, on: line });
  }
  say(o) { this.link.send(JSON.stringify(o)); }
  // said again whenever the line comes back, so nothing that matters gets lost with it
  greet() { this.say({ k: 'hi', v: this.ver, club: this.club, game: this.game }); if (this.set && !this.seat) this.say(this.set); this.say({ k: 'pause', on: this.held }); if (this.more) this.say({ k: 'more', game: this.more }); }
  text(t) {
    let m; this.heard = this.now(); try { m = JSON.parse(t); } catch (e) { return; } if (Array.isArray(m)) { if (this.pace && m[0] === this.game && !this.pace.hear(m.slice(1), this.now())) this.done('broken'); return; } if (!m || typeof m !== 'object') return;
    if (m.k === 'hi') { if (m.v !== this.ver) { this.done('version'); return; } if (!this.known(m.club)) return; if (!this.seat && !this.game && m.game > 0) { this.done('begun'); return; } /* he plays already, against this page before it was closed */ this.theirs = m.club; if (!this.game) this.on.met && this.on.met(); if (!this.seat && !this.game) this.next(); }
    else if (m.k === 'go' && this.seat && whole(m.game) && m.game > this.game && whole(m.seed) && m.seed > 0 && m.period > 0 && m.period < 1000 && Array.isArray(m.clubs) && m.clubs.length === 2 && m.clubs.every(c => this.known(c))) this.begin(m);
    else if (m.k === 'pause') { this.paused = !!m.on; this.tell(); } else if (m.k === 'more' && m.game === this.game) { this.theirMore = m.game; this.rematch(); }
  }
  known(c) { return whole(c) && c >= 0 && c < this.clubs; }
  // the one who made the game draws lots: the dice, and who has which end
  next() { const [a, b, c] = crypto.getRandomValues(new Uint32Array(3)), flip = b & 1; this.set = { k: 'go', game: this.game + 1, seed: (a % 2147483646) + 1, period: this.period, clubs: flip ? [this.theirs, this.club] : [this.club, this.theirs], flip }; this.say(this.set); this.begin(this.set); }
  begin(m) { this.game = m.game; this.more = 0; this.user = this.seat ^ (m.flip ? 1 : 0); this.pace = new Pace({ u: this.user }); this.paused = this.held = false; this.heard = this.now(); if (this.link) this.link.make = false; /* from now on a game that is gone is over, not one to make again */ this.on.go({ seed: m.seed, period: m.period, clubs: m.clubs, user: this.user }); this.tell(); }
  playAgain() { this.more = this.game; this.say({ k: 'more', game: this.game }); this.rematch(); }
  rematch() { if (!this.seat && this.more === this.game && this.theirMore === this.game) this.next(); }
  hold(on) { this.held = on; if (this.pace) this.pace.held = on; this.say({ k: 'pause', on }); } // we have paused, or play on
  // Why the match stands still, for the screen. A locked phone may say nothing for a while and yet keep its line
  tell() { const why = this.over ? null : this.cut ? 'line' : this.game && this.away ? 'away' : this.paused ? 'pause' : this.game && this.now() - this.heard > 2500 ? 'away' : null; if (why !== this.why) { this.why = why; this.on.wait && this.on.wait(why); } }
  now() { return root.performance.now(); }

  // ---------- in a match. M as it really is, not turned ----------
  ready() { return !this.over && this.pace.ready(this.now()); }
  due(M, run) { for (const [u, t] of this.pace.due()) count(M, u, t, run); }
  took(M) { this.pace.took(() => M.sum()); if (this.pace.apart) this.done('apart'); }
  wake() { if (!this.over && this.link.wake) this.link.wake(); }
  frame() { if (this.over || !this.pace) return; this.tell(); if (this.pace.apart) { this.done('apart'); return; } if (this.away || this.cut) return; const m = this.pace.say(this.now()); if (m) this.link.send(JSON.stringify([this.game, ...m])); }
  tap(M, f, a) { let { t, r } = mean(M, this.user, this.pace.waiting(), f, a); if (f === 'swipe') r = this.intime(M, a); if (t) { this.pace.tap(t); this.frame(); } return r; }
  // Will a swipe still find the shot it is meant for? By the step at which it counts it may have left, so a copy is played on until then with our own taps that are on their way. It is sent all the same: this is only for what the person sees
  intime(M, a) { const P = this.pace, C = M.copy(), end = Math.max(P.h + 1, P.n + P.lead); for (let k = P.n; ; k++) { for (const [s, t] of P.mine) if (s === k) count(C, this.user, t, (f, b) => C[f](...b)); if (k >= end) return C.swipe(a[0], a[1], a[2], this.user); C.step(1 / 120); C.ev.length = 0; } }
  again(M, x, y, same) { return again(M, this.user, this.pace.waiting(), x, y, same); }
  rate() { return this.pace ? this.pace.rate(this.now()) : 1; }

  done(why) { if (this.over) return; this.over = true; if (this.link) this.link.bye(); this.on.end && this.on.end(why); }
  leave() { if (this.over) return; this.over = true; if (this.link) this.link.bye(); }
}
root.HockeyNet = { RELAY, Link, Pace, Pair, count, mean, version };
})(typeof window !== 'undefined' ? window : globalThis);
