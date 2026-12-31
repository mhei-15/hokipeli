// One man left between the carrier and the net, as a rule in overtime, three on three: does he get in his way, or go with a teammate and let him walk in?
// node test/lone.js posed [tries]: after a note from play: three on three, the carrier up the middle at centre ice, their only defenceman ahead of him, a winger wide and a little behind the puck, two of theirs coming back.
// node test/lone.js <times> <first seed> <level|ai> [five]: overtimes, or with five whole games at even strength: everybody who comes over the red line at 12 ft/s or more, within 20 ft of the middle, with exactly one of theirs ahead of him.
//   Also how many of the first overtimes, of two minutes, end with a goal.
//   In his way: between him and the net, within 7 ft of the line from one to the other, at any time from the blue line to the middle of the circles. Alone: he gets there with the puck without that. ai: two computers. With a level the ordinary person of balance.js is team 0
// GAME=<folder> in front: another copy of the game. RAW=1 and lone.js sum <files> add up runs made side by side
const path = require('path'), G = process.env.GAME ? path.resolve(process.env.GAME) : path.join(__dirname, '..'), A = process.argv.slice(2), hyp = Math.hypot, LINE = 25, DEEP = 62, NEAR = 7;
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require(path.join(G, 'js', f + '.js'));
const H = Hockey, pc = (a, b) => (100 * a / (b || 1)).toFixed(0) + '%';
// how far whoever is in his way is off the line from him to the net, 99 if nobody is ahead of him
const off = (c, O) => Math.min(99, ...O.sk.filter(o => !o.fell && hyp(o.x, 89 - o.y * c.T.dir) < hyp(c.x, 89 - c.y * c.T.dir) - 1).map(o => H.segNear(c.x, c.y, 0, 89 * c.T.dir, o.x, o.y)[1]));
const three = (seed, user, level) => { const M = new H.Match({ teams: HockeyTeams, seed, user, level }); M.period = 4; M.clock = 120; for (const T of M.teams) M.refit(T); M.setupFaceoff(0, 0); return M; };

function posed(i, team) {
  let q = 77 + i * 131; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 5; k++) r(); const M = three(1 + i, -1); while (M.state !== 'play') M.step(1 / 120);
  const T = M.teams[team], O = M.teams[1 - team], d = T.dir, s = i % 2 ? 1 : -1, at = (U, pos) => U.sk.find(p => p.pos === pos), c = at(T, 'C'), put = (p, x, y, vx, vy) => { M.place(p, x * s * d, y * d); p.vx = p.wx = vx * s * d; p.vy = p.wy = vy * d; p.face = p.hip = Math.atan2(p.vy || d, p.vx); p.react = p.stun = p.shT = 0; p.sub = null; }, w = () => r() * 4 - 2;
  put(c, w(), -5 + w(), -5, 19); put(at(T, 'RW'), 26 + w(), -7 + w(), 1, 19); put(at(T, 'LD'), 13, -44, -8, 13); const last = at(O, 'LD'); put(last, 11 + w(), 8 + w(), 2, 14); last.face = last.hip = Math.atan2(-d, 0); put(at(O, 'C'), 18 + w(), -13 + w(), -8, 20); put(at(O, 'RW'), 10 + w(), -22 + w(), 1, 22);
  for (const p of M.players) { p.role = ''; p.slot = null; p.tx = p.x; p.ty = p.y; } T.wasIn = O.wasIn = false; T.offs = O.offs = false; T.entryT = O.entryT = 99; Object.assign(M.puck, { pass: null, shot: null, vx: 0, vy: 0, z: 0, vz: 0, x: c.x + 1, y: c.y + 2 * d }); M.puck.c = c; c.gotT = M.t - 1; T.has = true; O.has = false;
  // he goes straight up and holds on to it, as a person does who sees nobody in his way
  let best = 99, why = 'time'; for (let k = 0; k < 120 * 5; k++) { M.step(1 / 120); M.ev.length = 0; const y = c.y * d; if (M.state !== 'play') { why = 'whistle'; break; } if (M.puck.c !== c) { why = 'let it go'; break; } if (c.wind > 0 && y > LINE) { why = 'shot'; break; } if (y > LINE) best = Math.min(best, off(c, O)); if (y > DEEP) { why = 'in'; break; } }
  return { best, why, y: c.y * d };
}
if (A[0] === 'posed') {
  const n = +A[1] || 200; let bad = 0; for (const team of [0, 1]) { const R = []; for (let i = 0; i < n; i++) R.push(posed(i, team)); const g = R.filter(r => r.best < NEAR).length, W = {}; for (const r of R) W[r.why] = (W[r.why] || 0) + 1; const fine = g >= n * .8; if (!fine) bad++; console.log(`${fine ? 'ok  ' : 'BAD '} against team ${team}: the last man gets in the way of the carrier ${pc(g, n)} | ${JSON.stringify(W)}`); } process.exit(bad ? 1 : 0);
}
const o = { n: 0, one: 0, R: [] };
if (A[0] === 'sum') { for (const f of A.slice(1)) { const z = JSON.parse(require('fs').readFileSync(f, 'utf8').trim().split('\n').pop()); o.n += z.n; o.one += z.one; o.R.push(...z.R); } show(); process.exit(); }
const N = +A[0] || 10, S0 = +A[1] || 1, AI = (A[2] || 'ai') === 'ai', FIVE = A[3] === 'five'; o.n = N;
for (let g = 0; g < N; g++) {
  const u = AI ? -1 : 0, lv = AI ? undefined : +A[2], M = FIVE ? new H.Match({ teams: HockeyTeams, seed: S0 + g, user: u, level: lv }) : three(S0 + g, u, lv); let sd = (S0 + g) * 7919, who = null, nx = 0, r = null, last = null, tail = null; const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
  const end = why => { r.why = why; tail = { r, t: M.t }; o.R.push(r); r = null; };
  while (M.state !== 'over' && (FIVE ? M.period < 4 : M.period < 6)) {
    M.step(1 / 120); const pk = M.puck, c = pk.c; for (const e of M.ev) if (e.k === 'goal') { if (!FIVE && M.period === 4) o.one++; const z = r || tail && M.t - tail.t < 2 && tail.r; if (z && e.team === z.team) z.goal = 1; } M.ev.length = 0;
    if (r && (M.state !== 'play' || c !== r.c && c)) end(M.state !== 'play' ? 'whistle' : c.team === r.team ? 'passed' : 'lost'); else if (r && !c) end(pk.shot ? 'shot' : pk.pass ? 'passed' : 'loose');
    if (M.state !== 'play') { last = who = null; continue; }
    if (!AI && c && c.team === 0 && c.wind <= 0) { const T = M.teams[0]; if (who !== c) { who = c; nx = M.t + .45 + rnd() * .5; } if (M.t >= nx) { nx = M.t + .3; const l = hyp(c.x, 89 - c.y); let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = HockeyAI.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * .022 + rnd() * .5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } } if (c.y > 30 && c.y < 86 && l < 42 && rnd() < (l < 30 ? .65 : .3)) M.tapShoot(rnd() < .5 ? 0 : rnd() < .5 ? -1 : 1); else if (rnd() < .6) M.tapPass(best.x, best.y); } } else if (!c || c.team !== 0) who = null;
    if (!c || c.pos === 'G' || M.solo && !r) { last = null; continue; } const T = c.T, O = M.teams[1 - c.team], d = T.dir, y = c.y * d;
    if (r) { if (y > LINE) r.best = Math.min(r.best, off(c, O)); if (y > r.y) r.y = y; if (y >= DEEP) { r.in = 1; if (M.puck.c === c) r.done = 1; end('in'); } else if (y < -4) end('turned back'); }
    else if (last && last.c === c && last.y < 0 && y >= 0 && c.vy * d >= 12 && Math.abs(c.x) < 20 && !M.up(T) && !T.out && !O.out && !T.offs) { const F = O.sk.filter(p => !p.fell && p.y * d > y + 1); if (F.length === 1) r = { c, team: c.team, t: +M.t.toFixed(1), g: S0 + g, y, best: 99, mates: T.sk.filter(p => p !== c && p.y * d > y - 20).length, gap: Math.round(F[0].y * d - y), side: Math.round(Math.abs(F[0].x - c.x)) }; }
    last = { c, y };
  }
}
o.R.forEach(r => { r.pers = !AI && r.team === 0; delete r.c; });
if (process.env.RAW) console.log(JSON.stringify(o)); else show();
function show() {
  console.log(o.n + ' times' + (o.one ? ', ' + pc(o.one, o.n) + ' of the first overtimes end with a goal' : '')); for (const [k, name] of [[true, "the person's team comes, against the computer's last man"], [false, 'the computer comes']]) { const R = o.R.filter(r => r.pers === k); if (!R.length) continue; const L = R.filter(r => r.y > LINE + 10), deep = R.filter(r => r.in), free = L.filter(r => r.best >= NEAR), a = deep.filter(r => r.best >= NEAR), W = {}; for (const r of R) W[r.why] = (W[r.why] || 0) + 1; const with1 = R.filter(r => r.mates);
    console.log(`${name}: ${R.length}, ${(R.length / o.n).toFixed(2)} a time, a mate along in ${pc(with1.length, R.length)} | carried 10 ft past the line ${L.length}, nobody ever in his way ${pc(free.length, L.length)} | to the middle of the circles ${deep.length} (${(deep.length / o.n).toFixed(2)} a time), alone ${a.length} = ${pc(a.length, deep.length)}, ${(a.length / o.n).toFixed(2)} a time | goals ${pc(R.filter(r => r.goal).length, R.length)}, of those who got in alone ${pc(a.filter(r => r.goal).length, a.length)}, of the others who got in ${pc(deep.filter(r => r.best < NEAR && r.goal).length, deep.length - a.length)} | ${JSON.stringify(W)}`); }
}
