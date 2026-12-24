// Two people over a line that is slow, uneven or gone for a while: node test/friend.js <seconds of play> <first seed> [good|mobile|bad|broken]
// No relay and no page here: two Pairs (js/net.js) with a made-up line and a made-up clock between them. Do both matches stay the same, how long do they wait
// for each other, how late does a tap count, does a pass go to the man who was tapped
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo', 'net']) require('../js/' + f + '.js');
const SECS = +(process.argv[2] || 60), SEED = +(process.argv[3] || 1), ONLY = process.argv[4], STEP = 1 / 120, dice = s => () => (s = s * 16807 % 2147483647) / 2147483647;
// sends a man of that team alone at the goalie: everybody else is far behind
const free = (M, t) => { for (const S of M.teams) { S.queue = null; S.held = false; } const T = M.teams[t], d = T.dir, p = T.sk[1], g = M.teams[1 - t].g; for (const S of M.teams) S.sk.forEach((q, i) => { if (q !== p) { q.x = -34 + i * 6 + S.id * 3; q.y = -30 * d; q.vx = q.vy = 0; q.stun = 0; } }); Object.assign(p, { x: 5, y: 28 * d, vx: 0, vy: 20 * d, face: d * Math.PI / 2, hip: d * Math.PI / 2, stun: 0, wind: 0, clip: null }); T.wasIn = true; T.offs = false; Object.assign(M.puck, { c: p, x: 6, y: 31 * d, z: 0, pass: null, shot: null, inNet: false, last: p }); p.gotT = M.t; Object.assign(g, { x: 0, y: -85 * M.teams[1 - t].dir, how: '', sv: null, away: false }); };
let bad = 0; const ok = (what, yes, more = '') => { if (!yes) bad++; console.log(yes ? 'ok  ' : 'BAD ', what, more); };

// The line: ms there and back in half, how uneven, and when it is gone. Two phones a and b
function world(o) {
  const r = dice(o.seed * 31 + 7), W = { t: 0, posts: [], P: [], bytes: 0, count: 0, cut: [false, false] }, side = [null, null];
  W.wire = i => (pair, line) => { side[i] = line; const at = [0]; W.posts.push([W.t + 50, () => { line.line(true); line.seat(i); if (i) { line.there(true); side[0].there(true); } }]);
    return { send(t) { if (W.cut[i] || W.cut[1 - i]) return false; W.bytes += t.length; W.count++; const when = at[0] = Math.max(at[0], W.t + o.ms + r() ** 3 * o.uneven); W.posts.push([when, () => { if (!W.cut[1 - i] && side[1 - i]) side[1 - i].text(t); }]); return true; }, bye() { W.posts.push([W.t + o.ms, () => side[1 - i].end && W.P[1 - i] && !W.P[1 - i].over && side[1 - i].end('left')]); } }; };
  W.run = ms => { W.t += ms; const due = W.posts.filter(p => p[0] <= W.t).sort((a, b) => a[0] - b[0]); W.posts = W.posts.filter(p => p[0] > W.t); for (const p of due) p[1](); };
  W.drop = (i, on) => { W.cut[i] = on; W.posts = on ? [] : W.posts; side[i].line(!on); if (on) side[1 - i].there(false); else { side[i].seat(i); side[i].there(true); side[1 - i].there(true); } };
  return W;
}
// A phone: a match, a clock that is a little off, and somebody with ordinary hands
function phone(W, i, o, seed) {
  const r = dice(seed * 77 + i * 13 + 5), A = { log: [], sums: new Map(), wait: 0, play: 0, ends: '', goes: 0, taps: 0, right: 0, late: [], acc: 0, next: 0, why: null, fps: i ? 1000 / 59 : 1000 / 60, at: i * 7, up: 0 };
  A.pair = new HockeyNet.Pair(Object.assign({ club: i, period: o.period || 60, code: i ? 'ABCDEF' : undefined, now: () => W.t * (1 + i * 2e-5) + i * 12345, wire: W.wire(i), on: { go: g => { A.goes++; A.g = g; A.M = new Hockey.Match({ teams: HockeyTeams, seed: g.seed, period: g.period, user: g.user, people: [0, 1], solos: true }); A.acc = 0; }, wait: w => { A.why = w; A.log.push(w); }, end: w => { A.ends = w; } } }, o.pair && o.pair[i]));
  A.frame = dt => { const { M, pair } = A; if (!M || pair.over) return; if (!A.held) { A.acc += dt / 1000 * pair.rate(); while (A.acc >= STEP && M.state !== 'over') { if (!pair.ready()) { A.wait += A.acc; A.acc = 0; break; } pair.due(M, (f, a) => { if (A.sent && f !== 'fire' && f !== 'cut' && a[a.length - 1] === g()) { A.late.push(W.t - A.sent.t); if (f === 'tapPass' && A.sent.i !== undefined) { M.tapPass.call(M, ...a); const p = M.puck.pass, q = M.teams[g()].queue, to = p && p.to || q && q.to; A.taps++; if (to && M.teams[g()].all.indexOf(to) === A.sent.i) A.right++; A.sent = null; return; } A.sent = null; } return M[f](...a); }); M.step(STEP); M.ev.length = 0; pair.took(M); A.acc -= STEP; A.play += STEP; if ([1200, 2400, 3600, 4800].includes(pair.pace.n) && M.state === 'play' && !M.solo) { free(M, pair.pace.n / 1200 % 2); A.next = W.t + 1200; } if (pair.pace.n % 60 === 0) A.sums.set(A.goes + ':' + pair.pace.n, M.sum()); } }
    if (!A.held && M.state === 'play') hands(); pair.frame(); };
  const g = () => A.g.user;
  function hands() { const { M, pair } = A, u = g(), T = M.teams[u], c = M.puck.c, d = T.dir, z = M.solo; if (z && z.p.team === u) { if (z !== A.solo) { A.solo = z; A.solos = (A.solos || 0) + 1; pair.tap(M, 'cut', [z.p.x + 9]); } else if (89 - z.p.y * d < (o.ms > 100 ? 36 : 24) && !z.aim && A.shot !== z && pair.tap(M, 'fire', [r() < 0.5 ? 2.2 : -2.2, 3])) { A.shot = z; } if (z.aim && A.shot === z) { A.fired = (A.fired || 0) + 1; A.shot = null; } return; } if (A.up && W.t > A.up) { A.up = 0; pair.tap(M, 'lift', []); } if (!c || c.team !== u || c.wind > 0 || W.t < A.next || A.sent) return; A.next = W.t + 350 + r() * 500; const y = c.y * d;
    if (y > 32 && r() < 0.6) { const hold = r() < 0.3; if (pair.tap(M, 'tapShoot', [r() < 0.5 ? 1 : -1, 0, hold])) { A.sent = { t: W.t }; if (hold) A.up = W.t + 300; } }
    else { const L = T.sk.filter(p => p !== c), p = L.sort((a, b) => b.y * d - a.y * d)[Math.floor(r() * 3)], q = pair.tap(M, 'tapPass', [p.x, p.y]); if (q && q.to) A.sent = { t: W.t, i: T.all.indexOf(q.to) }; } }
  return A;
}
function play(o, secs, during) {
  const W = world(o), A = [0, 1].map(i => phone(W, i, o, o.seed)); W.P = A.map(a => a.pair); for (let t = 0; t < secs * 1000 && !A.every(a => a.ends); t += 1) { W.run(1); for (const a of A) if (W.t >= a.at) { const dt = Math.min(50, W.t - a.at + a.fps); a.at = W.t + a.fps - (W.t - a.at) % 1; a.frame(dt); } if (during) during(W, A, t); }
  let both = 0, same = true; for (const [k, v] of A[0].sums) if (A[1].sums.has(k)) { both++; if (A[1].sums.get(k) !== v) same = false; } return { W, A, both, same };
}
const med = L => L.length ? L.slice().sort((a, b) => a - b)[L.length >> 1] : 0;
const LINES = { good: { ms: 25, uneven: 15 }, mobile: { ms: 60, uneven: 90 }, bad: { ms: 160, uneven: 300 } };
for (const [name, l] of Object.entries(LINES)) { if (ONLY && ONLY !== name) continue; const { W, A, both, same } = play(Object.assign({ seed: SEED }, l), SECS), [a, b] = A, w = Math.max(a.wait, b.wait) / a.play * 100, lead = A.map(x => x.pair.pace.lead);
  ok(`${name}: the same match on both`, same && both > SECS && !a.ends && !b.ends, `(${both} looks, ${a.M.teams.map(T => T.score).join('-')}, breakaways ${a.solos || 0} and ${b.solos || 0}, shot ${a.fired || 0} and ${b.fired || 0})`); ok(`${name}: hardly ever waiting`, w < { good: 0.6, mobile: 2, bad: 10 }[name] * (SECS < 50 ? 2 : 1), w.toFixed(2) + '% of the time');
  console.log(`      a tap counts after ${med(a.late).toFixed(0)} / ${med(b.late).toFixed(0)} ms, ${lead.join(' / ')} steps ahead; line there and back ${a.pair.pace.rtt.toFixed(0)} ms; ${(W.count / SECS).toFixed(0)} messages a second in all, ${(W.bytes / W.count).toFixed(0)} letters each`);
  ok(`${name}: breakaways are found on both, and only the shooter shoots`, a.fired > 0 && b.fired > 0 && a.fired <= a.solos && b.fired <= b.solos); ok(`${name}: a pass goes to the man who was tapped`, a.taps + b.taps > SECS / 6 && (a.right + b.right) / (a.taps + b.taps) > 0.93, `${a.right + b.right} of ${a.taps + b.taps}`); }
if (!ONLY || ONLY === 'broken') {
  { // the line of one is gone twice, the other one pauses for a while, then somebody goes
    const { A, both, same } = play(Object.assign({ seed: SEED + 1 }, LINES.mobile), 40, (W, A, t) => { if (t === 9000) W.drop(1, true); if (t === 13000) W.drop(1, false); if (t === 18000) W.drop(0, true); if (t === 18400) W.drop(0, false); if (t === 24000) { A[0].held = true; A[0].pair.hold(true); } if (t === 27000) { A[0].held = false; A[0].pair.hold(false); } if (t === 38000) A[1].pair.leave(); });
    ok('broken: the match goes on after the line was gone', same && both > 50, both + ' looks'); ok('broken: the one without a line is told, and the other one that he is away', A[1].log.includes('line') && A[0].log.includes('away')); ok('broken: a pause is told, and its end', A[1].log.includes('pause') && A[1].why === null); ok('broken: leaving is told', A[0].ends === 'left', A[0].ends);
  }
  { const { A } = play({ seed: 3, ms: 30, uneven: 10, pair: [{}, { ver: 5 }] }, 3); ok('two versions of the game do not play', A.every(a => a.ends === 'version' || a.ends === 'left') && A.some(a => a.ends === 'version') && !A[1].goes, A.map(a => a.ends).join()); }
  { // again, and who has which end is drawn anew
    const ends = new Set(); let again = 0; for (let s = 1; s < 13; s++) { const { A } = play({ seed: s, ms: 30, uneven: 10 }, 3, (W, A, t) => { if (t === 1000) A[1].pair.playAgain(); if (t === 1500) again += A[0].goes === 1; if (t === 1600) A[0].pair.playAgain(); }); if (A.every(a => a.goes === 2) && A[0].g.seed === A[1].g.seed && A[0].g.user !== A[1].g.user && A[0].g.clubs.join() === A[1].g.clubs.join() && A.every((a, i) => a.g.clubs[a.g.user] === i)) again++; ends.add(A[0].g.user); }
    ok('another game when both want one, everybody with his own club', again === 24, again); ok('ends are drawn', ends.size === 2); }
  { // somebody who sends rubbish
    const P = new HockeyNet.Pace({ u: 0 }), M = [3, 20, -1, 5, [[8, ['p', 2]]], 0, 100, 0], t = m => P.hear(m, 1); ok('rubbish is refused', t(M) && [null, 5, {}, [1], [3, 'a', -1, 5, [], 0, 1, 0], [3, 20, -1, 5, [[8, ['x']]], 0, 1, 0], [3, 20, -1, 5, [[8, ['__proto__']]], 0, 1, 0], [3, 20, -1, 5, [[8, ['constructor']]], 0, 1, 0], [3, 20, -1, 5, [[8, ['p', 9]]], 0, 1, 0], [3, 20, -1, 5, [[8, ['o', null, 2]]], 0, 1, 0], [3, 20, -1, 5, [[8, ['f', 1]]], 0, 1, 0], [3, 20, -1, 5, [[8, ['c', 'x']]], 0, 1, 0], [3, 1e9, -1, 5, [], 0, 1, 0]].every(m => !t(m))); }
  { // the page stood still (a locked phone) with its line already gone: there is time again, and it tries at once. Without a stop it gives up after two minutes
    const now = Date.now, T = global.setInterval, D = global.setTimeout; let t = 1e6, open = 0; const beats = [], later = []; Date.now = () => t; global.setInterval = f => { beats.push(f); return 1; }; global.setTimeout = (f, ms) => { later.push([t + ms, f]); return 1; };
    const run = s => { for (let i = 0; i < s; i++) { t += 1000; for (const f of beats) f(); for (const [w, f] of later.splice(0)) w <= t ? f() : later.push([w, f]); } }; class Dead { constructor() { open++; this.readyState = 0; D(() => { }, 0); later.push([t + 100, () => this.onclose && this.onclose({ code: 1006 })]); } close() { } }
    let end = ''; const L = new HockeyNet.Link({ relay: 'ws://x', code: 'ABCDEF', Socket: Dead, on: { end: w => { end = w; }, line() { }, seat() { }, there() { }, text() { } } }); run(20); const n = open; t += 600e3; L.wake(); run(30); const woke = !end && open > n + 2; run(200); Date.now = now; global.setInterval = T; global.setTimeout = D;
    ok('back after ten minutes locked it tries again, and gives up only in the end', woke && end === 'lost', [n, open, end].join()); }
  { // a difference is noticed
    const { A } = play({ seed: 5, ms: 30, uneven: 10 }, 12, (W, A, t) => { if (t === 5000) A[1].M.puck.x += 1e-9; }); ok('two matches that part are noticed', A.some(a => a.ends === 'apart'), A.map(a => a.ends).join()); }
}
process.exitCode = bad ? 1 : 0;
