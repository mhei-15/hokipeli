// A carrier with open ice ahead and his man behind him: does he keep away from somebody no faster than he is?
// node test/caught.js posed [tries]: after a note from play: both equally fast, the other man 17 ft behind, the carrier fresh or 40 s out, the others pressing or not. How far up does he get before that man is on him?
//   Fresh he is to get away; tired against a rested man he may be caught, but not before he is well over their line.
// node test/caught.js <games> <first seed> [level|ai]: whole games, even strength in the box: everybody who carries it up at 17 ft/s or more between his own circles and their line, with nobody goal side of him within 25 ft and the nearest man behind
//   8 to 30 ft off. Caught: somebody who was behind comes within 4.5 ft before the top of their circles. ai: two computers. With a level the ordinary person of balance.js is team 0, who takes his finger off during such a rush
// GAME=<folder> in front: another copy of the game. RAW=1 and caught.js sum <files> add up runs made side by side. SHOW=1: one by one
const path = require('path'), G = process.env.GAME ? path.resolve(process.env.GAME) : path.join(__dirname, '..'), A = process.argv.slice(2), hyp = Math.hypot, CIRCLES = 54, ON = 4.5;
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require(path.join(G, 'js', f + '.js'));
const pc = (a, b) => (100 * a / (b || 1)).toFixed(0) + '%', mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1), med = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : NaN;

function posed(i, team, tired, press) {
  let q = 77 + i * 131; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 5; k++) r(); const M = new Hockey.Match({ teams: HockeyTeams, user: -1, seed: 1 + i, solos: false, auto: false }); while (M.state !== 'play') M.step(1 / 120);
  const T = M.teams[team], O = M.teams[1 - team], d = T.dir, s = i % 2 ? 1 : -1, at = (U, pos) => U.sk.find(p => p.pos === pos), c = at(T, s > 0 ? 'RW' : 'LW'), man = at(O, s > 0 ? 'LW' : 'RW'), w = () => r() * 4 - 2, put = (p, x, y, v) => { M.place(p, x * s * d, y * d); p.vx = p.wx = 0; p.vy = p.wy = v * d; p.face = p.hip = d > 0 ? Math.PI / 2 : -Math.PI / 2; p.react = p.stun = p.shT = 0; p.sub = null; };
  put(c, 32 + w(), -30 + w(), 20); put(man, 18 + w(), -40 + w(), 21); let k = 0; for (const p of O.sk) if (p !== man) { put(p, -16 + k * 11, -52 - k * 4, 12); k++; } k = 0; for (const p of T.sk) if (p !== c) { put(p, -18 + k * 10, -62 - k * 3, 12); k++; }
  c.a = { ...c.a, speed: 1 }; man.a = { ...man.a, speed: 1 }; c.shT = tired ? 40 : 0;
  for (const p of M.players) { p.role = ''; p.slot = null; p.tx = p.x; p.ty = p.y; } T.wasIn = O.wasIn = false; T.offs = O.offs = false; T.entryT = O.entryT = 99; Object.assign(M.puck, { pass: null, shot: null, vx: 0, vy: 0, z: 0, vz: 0, x: c.x + 1, y: c.y + 2 * d, dump: false, c, last: c }); Object.assign(c, { gotT: M.t - 0.5, thinkT: 1e9, carryA: null, plan: null, wind: 0, clip: null }); T.has = true; O.has = false; M.clock = 60;
  const vs = []; for (let n = 0; n < 120 * 6; n++) { O.post = O.play = press ? 2 : 1; O.nerve = 0; M.step(1 / 120); M.ev.length = 0; const y = c.y * d; if (M.puck.c !== c || M.state !== 'play') return { y, vs, why: 'lost' }; if (n > 120) vs.push([hyp(c.vx, c.vy), hyp(man.vx, man.vy)]); if (O.sk.some(o => hyp(o.x - c.x, o.y - c.y) < ON)) return { y, vs, why: 'caught' }; if (y >= CIRCLES) return { y, vs, why: 'away' }; } return { y: c.y * d, vs, why: 'time' };
}
if (A[0] === 'posed') {
  const n = +A[1] || 200; let bad = 0;
  for (const [tired, press] of [[0, 0], [0, 1], [1, 0], [1, 1]]) for (const team of [0, 1]) { const R = []; for (let i = 0; i < n; i++) R.push(posed(i, team, tired, press)); const g = R.filter(r => r.why === 'away' || tired && r.y >= 40).length, V = R.flatMap(r => r.vs), fine = g >= n * .8; if (!fine) bad++; const C = R.filter(r => r.why === 'caught');
    console.log(`${fine ? 'ok  ' : 'BAD '} team ${team}, ${tired ? '40 s out' : 'fresh'}, the others ${press ? 'pressing' : 'balanced'}: ${tired ? 'gets to y 40, or away,' : 'gets away'} ${pc(g, n)}, caught ${pc(C.length, n)}${C.length ? ', typically at y ' + med(C.map(r => r.y)).toFixed(0) : ''} | he skates ${med(V.map(v => v[0])).toFixed(1)} ft/s, the man behind him ${med(V.map(v => v[1])).toFixed(1)}`); }
  process.exit(bad ? 1 : 0);
}
const o = { n: 0, R: [] };
if (A[0] === 'sum') { for (const f of A.slice(1)) { const z = JSON.parse(require('fs').readFileSync(f, 'utf8').trim().split('\n').pop()); o.n += z.n; o.R.push(...z.R); } show(); process.exit(); }
const N = +A[0] || 10, S0 = +A[1] || 1, AI = (A[2] || 'ai') === 'ai'; o.n = N;
for (let g = 0; g < N; g++) {
  const M = new Hockey.Match({ teams: HockeyTeams, seed: S0 + g, user: AI ? -1 : 0, level: AI ? undefined : +A[2] }); let sd = (S0 + g) * 7919, who = null, nx = 0, r = null, done = null; const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
  const end = why => { r.why = why; r.t1 = M.t; const { c, by, near, ...z } = r; z.rel = +(near.a.speed / c.a.speed).toFixed(3); z.v = mean(r.V); z.w = mean(r.W); delete z.V; delete z.W; o.R.push(z); if (process.env.SHOW) console.log(JSON.stringify(z)); done = c; r = null; };
  while (M.state !== 'over' && M.period < 4) {
    M.step(1 / 120); M.ev.length = 0; const pk = M.puck, c = pk.c;
    if (r && (c !== r.c || M.state !== 'play' || c.wind > 0)) end(M.state !== 'play' ? 'whistle' : c === r.c || pk.shot ? 'shot' : pk.pass ? 'pass' : pk.dump ? 'dump' : 'lost it');
    if (M.state !== 'play') { who = done = null; continue; } if (c !== done) done = null;
    if (!AI && c && c.team === 0 && c.wind <= 0) { const T = M.teams[0]; if (who !== c) { who = c; nx = M.t + .45 + rnd() * .5; } if (M.t >= nx && !r) { nx = M.t + .3; const l = hyp(c.x, 89 - c.y); let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = HockeyAI.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * .022 + rnd() * .5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } } if (c.y > 30 && c.y < 86 && l < 42 && rnd() < (l < 30 ? .65 : .3)) M.tapShoot(rnd() < .5 ? 0 : rnd() < .5 ? -1 : 1); else if (rnd() < .6) M.tapPass(best.x, best.y); } } else if (!c || c.team !== 0) who = null;
    if (!c || c.pos === 'G' || M.solo) { if (r) end('alone'); continue; } const T = c.T, O = M.teams[1 - c.team], d = T.dir, y = c.y * d, D = p => hyp(p.x - c.x, p.y - c.y);
    if (r) { r.V.push(hyp(c.vx, c.vy)); r.W.push(hyp(r.near.vx, r.near.vy)); if (r.near.hunt) r.hunt = 1; const b = r.by.find(p => D(p) < ON); if (b) { r.near = b; end('caught'); } else if (y >= CIRCLES) end('away'); else if (O.sk.some(p => !r.by.includes(p) && p.y * d > y && D(p) < 14)) end('met'); else if (y < r.y0 - 4 || M.t - r.t0 > 8) end('turned'); }
    else if (!done && y > -50 && y < 20 && c.vy * d >= 17 && !M.up(T) && !T.out && !T.offs && !O.sk.some(p => p.y * d > y && D(p) < 25)) { const near = O.sk.filter(p => p.y * d <= y).sort((a, b) => D(a) - D(b))[0]; if (near && D(near) >= 8 && D(near) <= 30) r = { c, near, by: O.sk.filter(p => p.y * d <= y), team: c.team, g: S0 + g, t0: +M.t.toFixed(1), y0: y, gap: Math.round(D(near)), tired: Math.round(c.shT), V: [hyp(c.vx, c.vy)], W: [hyp(near.vx, near.vy)] }; }
  }
}
if (process.env.RAW) console.log(JSON.stringify(o)); else show();
function show() {
  const line = (s, R) => { if (!R.length) return; const W = {}; for (const r of R) W[r.why] = (W[r.why] || 0) + 1; const E = R.filter(r => r.why === 'caught' || r.why === 'away' || r.why === 'alone'); console.log(`${s}: ${(R.length / o.n).toFixed(2)} a game, of those that end in one or the other caught ${pc(E.filter(r => r.why === 'caught').length, E.length)} (${(R.filter(r => r.why === 'caught').length / o.n).toFixed(2)} a game) | he ${mean(R.map(r => r.v)).toFixed(1)} ft/s, the nearest man ${mean(R.map(r => r.w)).toFixed(1)} | ` + Object.entries(W).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + pc(v, R.length)).join(', ')); };
  console.log(o.n + ' games'); for (const t of [0, 1]) { const R = o.R.filter(r => r.team === t); line('team ' + t, R); line('   by somebody no faster than he is', R.filter(r => r.rel <= 1)); line('   by one who presses', R.filter(r => r.hunt)); line('   by one who does not', R.filter(r => !r.hunt)); line('   12 ft ahead or more', R.filter(r => r.gap >= 12)); line('   he has been out for 30 s', R.filter(r => r.tired >= 30)); }
}
