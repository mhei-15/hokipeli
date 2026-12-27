// A carrier with open ice in front of him: does he go to the net with speed, or brake, turn across the man behind him and lose it?
// node test/rushin.js rules [tries]: posed after a note from play: up the side at full speed, nobody ahead but a defenceman on the far side, one man right behind him, now on the inside and now on the outside.
//   Does he get to the top of the circles with 20 ft/s or more, and ahead of that man? Also that whoever stands or circles with the puck is still slowed after a while. SHOW=3: the way of three that fail (x, y and speed of the carrier, x and y of that man, what he does; every 0.2 s)
// node test/rushin.js <games> <first seed> [level|ai]: whole games: everybody who comes over the red line at 15 ft/s or more with nobody goal side of him within 25 ft, at even strength and with no mate offside. How much of that speed is
//   left at the top of the circles, what the least was on the way, how it ended. ai: two computers, both counted. With a level an ordinary person's bot is team 0, who takes his finger off during such a rush, and both are counted, apart
// GAME=<folder> in front: another copy of the game. RAW=1 and rushin.js sum <files> add up runs made side by side. SHOW=1: the rushes one by one
const path = require('path'), G = process.env.GAME ? path.resolve(process.env.GAME) : path.join(__dirname, '..'), A = process.argv.slice(2), hyp = Math.hypot, CIRCLES = 54, SHOW = process.env.SHOW;
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require(path.join(G, 'js', f + '.js'));
const med = (a, q = .5) => a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, a.length * q | 0)] : NaN, pc = (a, b) => (100 * a / (b || 1)).toFixed(0) + '%', mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);

function posed(i, team, how) { // how: which side of him the man behind him is on, -1 inside, 1 outside. The puck he has had for 0 to 3 s already
  let q = 77 + i * 131; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 5; k++) r(); const M = new Hockey.Match({ teams: HockeyTeams, user: 0, level: 1, seed: 1 + i, solos: false }); while (M.state !== 'play') M.step(1 / 120);
  const T = M.teams[team], O = M.teams[1 - team], d = T.dir, s = i % 2 ? 1 : -1, c = T.sk[s > 0 ? 2 : 0], x = 24 + r() * 8, y = 2 + r() * 6, v = 21 + r() * 4, put = (p, x, y, vx, vy) => { M.place(p, x * s * d, y * d); p.vx = p.wx = vx * s * d; p.vy = p.wy = vy * d; p.face = p.hip = Math.atan2(p.vy || d, p.vx); p.react = p.stun = p.shT = 0; p.sub = null; };
  const inside = [[0, -6], [-22, -2]], others = T.sk.filter(p => p !== c && 'LWCRW'.includes(p.pos)), D = T.sk.filter(p => p.pos[1] === 'D'); put(c, x, y, 0, v); others.forEach((p, k) => put(p, inside[k][0], inside[k][1], 0, 19)); D.forEach((p, k) => put(p, k ? -12 : 14, -24, 0, 14));
  const [oC, oL, oR, o1, o2] = [O.sk[1], O.sk[0], O.sk[2], O.sk[3], O.sk[4]], man = oC; put(o1, -18 + r() * 5, 20 + r() * 6, 3, 10); put(man, x + how * (4 + r() * 4), y - 7 - r() * 4, 0, v - 1 + r() * 2); put(oL, -8, y - 14, 0, 18); put(oR, -26, y - 10, 0, 18); put(o2, 6, y - 20, 0, 17);
  for (const p of M.players) { if (!p.l) p.l = [{}, {}]; p.role = ''; p.slot = null; p.tx = p.x; p.ty = p.y; } T.wasIn = O.wasIn = false; T.offs = O.offs = false; T.entryT = O.entryT = 99; Object.assign(M.puck, { pass: null, shot: null, vx: 0, vy: 0, z: 0, vz: 0, x: c.x + 1, y: c.y + 2 * d, inNet: false, hidden: false, dump: false, c, last: c, from: [c.x, c.y, team] });
  Object.assign(c, { gotT: M.t - r() * 3, thinkT: 1e9, carryA: null, plan: null, wind: 0, clip: null }); M.aiT = 0; M.clock = 60; M.ev.length = 0; const way = []; let low = v;
  for (let k = 0; k < 120 * 5; k++) { M.step(1 / 120); M.ev.length = 0; if (M.puck.c !== c) return { why: 'lost it', y: c.y * d, low, way }; const w = hyp(c.vx, c.vy), Y = c.y * d; low = Math.min(low, w); if (k % 24 === 0) way.push([c.x * d * s, Y, w, man.x * d * s, man.y * d, c.role, c.urg.toFixed(2)].map(z => typeof z === 'number' ? Math.round(z) : z).join(' ')); if (Y >= CIRCLES) return { ok: w >= 20 && hyp(c.x, 86 - Y) < hyp(man.x, 86 - man.y * d), v: w, low, way, why: w < 20 ? 'slow' : 'caught' }; }
  return { why: 'never got there', low, way };
}
if (A[0] === 'rules') {
  const n = +A[1] || 200; let bad = 0;
  for (const [team, who] of [[0, "the person's"], [1, "the computer's"]]) for (const how of [-1, 1]) { const R = []; for (let i = 0; i < n; i++) R.push(posed(i, team, how)); const g = R.filter(r => r.ok).length, V = R.filter(r => r.v).map(r => r.v), W = {}; for (const r of R) if (!r.ok) W[r.why] = (W[r.why] || 0) + 1;
    const fine = g >= n * .9; if (!fine) bad++; console.log(`${fine ? 'ok  ' : 'BAD '} ${who} carrier, a man behind him on the ${how < 0 ? 'inside' : 'outside'}: to the circles at 20 ft/s or more and ahead of him ${pc(g, n)}; typically ${med(V).toFixed(1)} ft/s there, one in ten less than ${med(V, .1).toFixed(1)} | else ${JSON.stringify(W)}`); if (SHOW) for (const q of R.filter(r => !r.ok).slice(0, +SHOW)) console.log(`--- ${q.why}\n  ` + q.way.join('\n  ')); }
  process.exit(bad ? 1 : 0);
}
const o = { games: 0, you: [], ai: [] };
if (A[0] === 'sum') { for (const f of A.slice(1)) { const z = JSON.parse(require('fs').readFileSync(f, 'utf8').trim().split('\n').pop()); o.games += z.games; o.you.push(...z.you); o.ai.push(...z.ai); } show(); process.exit(); }
const N = +A[0] || 10, S0 = +A[1] || 1, AI = (A[2] || 'ai') === 'ai'; o.games = N;
for (let g = 0; g < N; g++) {
  const M = new Hockey.Match({ teams: HockeyTeams, seed: S0 + g, user: AI ? -1 : 0, level: AI ? undefined : +A[2] }); let sd = (S0 + g) * 7919, who = null, nx = 0, r = null, last = null; const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
  const end = why => { r.why = why; r.end = +r.v.toFixed(1); o[!AI && r.team === 0 ? 'you' : 'ai'].push({ v0: r.v0, end: r.end, low: +r.low.toFixed(1), free: +r.free.toFixed(1), y: Math.round(r.y), why, held: r.held }); if (SHOW) console.log(S0 + g, r.t.toFixed(1), 'team', r.team, `${r.v0} -> ${r.low.toFixed(1)} -> ${r.end} ft/s, up to y ${r.y.toFixed(0)}:`, why); r = null; };
  while (M.state !== 'over' && M.period < 4) {
    M.step(1 / 120); const pk = M.puck, c = pk.c; let ev = ''; for (const e of M.ev) if (['shot', 'pass', 'dump', 'poke', 'hit', 'goal', 'clear'].includes(e.k)) ev = ev || e.k; M.ev.length = 0;
    if (r && (c !== r.c || M.state !== 'play' || c.wind > 0)) end(M.state !== 'play' ? 'whistle' : c === r.c ? 'shot' : pk.pass ? 'pass' : pk.shot ? 'shot' : pk.dump ? 'dump' : 'lost it');
    if (M.state !== 'play') { last = who = null; continue; }
    if (!AI && c && c.team === 0 && c.wind <= 0) { const T = M.teams[0]; if (who !== c) { who = c; nx = M.t + .45 + rnd() * .5; } if (M.t >= nx && !r) { nx = M.t + .3; const l = hyp(c.x, 89 - c.y); let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = HockeyAI.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * .022 + rnd() * .5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } } if (c.y > 30 && c.y < 86 && l < 42 && rnd() < (l < 30 ? .65 : .3)) M.tapShoot(rnd() < .5 ? 0 : rnd() < .5 ? -1 : 1); else if (rnd() < .6) M.tapPass(best.x, best.y); } } else if (!c || c.team !== 0) who = null;
    if (!c || c.pos === 'G') { last = null; continue; } const T = c.T, O = M.teams[1 - c.team], d = T.dir, y = c.y * d, v = hyp(c.vx, c.vy);
    if (r) { r.v = v; r.y = y; r.low = Math.min(r.low, v); if (r.room && (O.sk.some(p => p.y * d > y - 1 && hyp(p.x - c.x, p.y - c.y) < 17) || T.offs || y < 25 && T.sk.some(p => p !== c && p.y * d > 24))) r.room = false; if (r.room) r.free = v < r.free ? v : r.free; if (y >= CIRCLES) end('the circles'); else if (y < -4 || M.t - r.t > 7) end('turned back'); }
    else if (last && last.c === c && last.y < 0 && y >= 0 && v >= 15 && !M.up(T) && !T.out && !O.out && !T.offs && !T.sk.some(p => p !== c && p.y * d > 25) && !O.sk.some(p => p.y * d > y && hyp(p.x - c.x, p.y - c.y) < 25)) r = { c, team: c.team, t: M.t, v0: +v.toFixed(1), v, low: v, free: v, room: true, y, held: +(M.t - c.gotT).toFixed(1) };
    last = { c, y };
  }
}
if (process.env.RAW) console.log(JSON.stringify(o)); else show();
function show() {
  console.log(`${o.games} games`); for (const [k, name] of [['you', "an ordinary person's team"], ['ai', 'the computer']]) { const R = o[k]; if (!R.length) continue; const C = R.filter(r => r.why === 'the circles'), W = {}; for (const r of R) W[r.why] = (W[r.why] || 0) + 1; const L = R.map(r => 1 - r.low / r.v0), F = R.map(r => 1 - r.free / r.v0), E = C.map(r => 1 - r.end / r.v0);
    console.log(`${name}: ${(R.length / o.games).toFixed(1)} rushes with room a game, ${mean(R.map(r => r.v0)).toFixed(1)} ft/s over the red line | gets to the circles ${pc(C.length, R.length)}, there with ${mean(C.map(r => r.end)).toFixed(1)} ft/s: ${pc(mean(E), 1)} of it lost, over a fifth ${pc(E.filter(x => x > .2).length, E.length)} of the time`);
    console.log(`   at the slowest on the way, all of them: ${pc(mean(L), 1)} lost (typically ${pc(med(L), 1)}), over a fifth ${pc(L.filter(x => x > .2).length, L.length)}, over half ${pc(L.filter(x => x > .5).length, L.length)} \n   the same only for as long as nobody is goal side of him within 17 ft and no mate is offside: ${pc(mean(F), 1)} lost, over a fifth ${pc(F.filter(x => x > .2).length, F.length)} | how it ended: ${Object.entries(W).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + pc(v, R.length)).join(', ')}`); }
}
