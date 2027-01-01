// Whoever has had the puck for a while and shoots with his back to the net: how far does he spin round in the wind-up, and how fast does the puck go round him? (one-timers and whoever has just got a pass: test/ready.js)
// node test/spin.js <games> <first seed> [level|ai]: how often, for the person (the ordinary one of test/balance.js) and the computer, and what the goalie makes of it. GAME=<folder> in front: another copy of the game. RAW=1: as JSON, and node test/spin.js sum <files> adds up runs made side by side
// node test/spin.js posed: the moment of a report (1 Jan 2027), for both teams and both hands: he skates across their zone with his back to the net and a checker beside him, has had the puck for two seconds, and shoots. Says FAIL for as long as he spins round in the wind-up, if the puck leaves later than somebody takes who turns first after a pass, or if more than three in ten lose it before
const fs = require('fs'), path = require('path'), W = process.argv, N = +W[2] || 20, S0 = +(W[3] || 1), LV = W[4] || '1', AI = LV === 'ai', deg = 180 / Math.PI, hyp = Math.hypot, FAR = 120; // FAR: his chest this many degrees from the net, as he begins to draw the shot, is his back to it
if (W[2] === 'sum') { const R = W.slice(3).map(f => JSON.parse(fs.readFileSync(f, 'utf8').trim().split('\n').pop())); show(R.flatMap(r => r.L), R.reduce((a, r) => a + r.games, 0)); process.exit(); }
globalThis.window = globalThis; const D = path.resolve(process.env.GAME || path.join(__dirname, '..'), 'js'); for (const f of ['engine', 'spots', 'plays', 'ai', 'teams', 'solo']) require(path.join(D, f + '.js'));
const H = Hockey, { clamp, angDiff } = H, net = p => Math.atan2(89 * p.T.dir - p.y, -p.x), off = (p, a) => Math.abs(angDiff(a, net(p))) * deg;
// Follows every wind-up from its first step to the shot: how far chest and hips are from the net as it begins, how far the chest turns until the puck leaves, how fast the puck goes at most, against him, and does the goalie throw himself across meanwhile
function watch(M, L) {
  const on = new Map(); let last = null, press = null; const see = () => {
    const pk = M.puck; for (const e of M.ev) { const p = e.p;
      if (e.k === 'wind' && !M.phase && p.y * p.T.dir > 25) on.set(p, { team: p.team, held: M.t - p.gotT, chest: off(p, p.face), hips: off(p, p.hip), d: hyp(p.x, 89 - p.y * p.T.dir), turn: 0, fast: 0, face: p.face, at: null });
      if (e.k === 'dive') for (const q of on.values()) if (q.team !== e.g.team) q.dive = true;
      if (e.k === 'goal' && last && last.team === e.team && M.t - last.t < 2) last.goal = true;
      if (e.k === 'shot' && on.has(p)) { const q = on.get(p); on.delete(p); if (!e.one) { q.t = M.t; if (press && press.p === p) { q.late = M.t - press.t; press = null; } last = q; L.push(q); } } }
    if (press && pk.c !== press.p) { if (press.held >= 0.5) L.push({ team: press.p.team, none: true }); press = null; } // it ended without a shot: the puck lost, or passed on after all
    for (const [p, q] of on) { if (!(p.wind > 0) || pk.c !== p) { on.delete(p); continue; } q.turn += Math.abs(angDiff(p.face, q.face)) * deg; q.face = p.face; if (q.at) q.fast = Math.max(q.fast, hyp(pk.x - q.at[0] - p.vx / 120, pk.y - q.at[1] - p.vy / 120) * 120); q.at = [pk.x, pk.y]; }
    M.ev.length = 0; // each is looked at once: a wind-up at the very moment of the press, before he has begun to turn
  };
  see.press = p => { if (!press || press.p !== p) press = { p, t: M.t, held: M.t - p.gotT }; }; return see; // the first press counts, if more follow before the puck leaves
}
function person(M, r, see) { let who = null, nx = 0; return () => { const c = M.puck.c, T = M.teams[0]; if (AI || M.state !== 'play') return; if (!c || c.team || c.wind > 0) { if (!c || c.team) who = null; return; } if (who !== c) { who = c; nx = M.t + 0.45 + r() * 0.5; } if (M.t < nx) return; nx = M.t + 0.3;
  const l = hyp(c.x, 89 - c.y); let b = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = HockeyAI.lane(M, T, M.puck.x, M.puck.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * 0.022 + r() * 0.5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; b = m; } }
  if (c.y > 30 && c.y < 86 && l < 42 && r() < (l < 30 ? 0.65 : 0.3)) { see.press(c); M.tapShoot(0); } else if (r() < 0.6) { M.tapPass(b.x, b.y); if (b.y > 50 && b.y < 85 && r() < 0.35) M.tapShoot(0); } }; }
function show(all, games) {
  const L = all.filter(q => !q.none), none = all.length - L.length;
  const row = (name, f) => { const Q = L.filter(f), m = k => { const a = Q.map(q => q[k]).sort((a, b) => a - b); return (a[a.length >> 1] || 0).toFixed(0); }; console.log(`${name.padEnd(46)} ${String(Q.length).padStart(4)}, ${(Q.length / games).toFixed(2)} a game; the chest turns ${m('turn')} degrees, the puck goes ${m('fast')} ft/s (half of them more); the goalie throws himself across meanwhile ${Q.filter(q => q.dive).length}, goals ${Q.filter(q => q.goal).length}`); };
  const back = q => q.held >= 0.5 && q.chest > FAR; console.log(games + ' games, shots from their zone, without one-timers'); row('all', () => true); row('chest within 60 degrees of the net', q => q.chest < 60); row('back to the net, puck for half a second or more', back); row('  team 0', q => back(q) && !q.team); row('  team 1', q => back(q) && q.team); row('  from inside 36 ft', q => back(q) && q.d < 36);
  const late = L.filter(q => q.late !== undefined && q.held >= 0.5).map(q => q.late).sort((a, b) => a - b), k = u => (late[Math.min(late.length - 1, late.length * u | 0)] || 0).toFixed(2); if (late.length) console.log(`from the person's press to the puck leaving, with the puck for half a second or more: ${late.length} shots, half within ${k(0.5)} s, nine in ten within ${k(0.9)} s; ${none} presses more ended without a shot`);
}
function posed() {
  let bad = 0; const mid = (Q, k) => { const a = Q.map(q => q[k]).sort((a, b) => a - b); return a[a.length >> 1] || 0; }; for (const t of [0, 1]) for (const left of [true, false]) { // the man of the report shot left and skated at his right-hand boards: the other hand is the same seen in a mirror. In the frame of his team, the net ahead
    const Q = [], SEEDS = 20; for (let seed = 1; seed <= SEEDS; seed++) { // what the checker does to the puck is luck, so twenty of each
      const m = left ? 1 : -1, M = new H.Match({ teams: HockeyTeams, seed, user: t, level: 1, solos: false, fouls: 0, auto: false }), T = M.teams[t], O = M.teams[1 - t], d = T.dir, L = []; M.setupFaceoff(0, 0); M.state = 'play'; M.puck.hidden = false; M.clock = 1e4; T.wasIn = true; T.entryT = 9; O.sk.forEach((p, i) => M.place(p, 38 * d, (-60 + i * 6) * d));
      const p = T.sk.find(q => q.pos === 'LW'); T.sk.filter(q => q !== p).forEach((q, i) => M.place(q, 30 * m * d, (28 + i * 5) * d)); M.place(p, -26.2 * m * d, 62 * d); p.a = Object.assign({}, p.a, { left }); const a = net(p); p.face = a - 2.55 * m; p.hip = a - 1.74 * m; p.vx = -12.8 * m * d; p.vy = 10.8 * d; Object.assign(M.puck, { c: p, x: p.x + 2.2 * m * d, y: p.y - 4.1 * d, last: p }); p.gotT = M.t - 2.2; const o = O.sk[1]; /* the checker on the side of the slot */ M.place(o, p.x + 9.2 * m * d, p.y - 0.6 * d); o.vx = -15.6 * m * d; o.vy = 10.5 * d; M.ev.length = 0;
      const see = watch(M, L), t0 = M.t; M.tapShoot(0, 0, false, t); see(); for (let i = 0; i < 240 && !L.length; i++) { M.step(1 / 120); see(); } if (L.length) { L[0].s = M.t - t0; Q.push(L[0]); } }
    const good = Q.filter(q => q.turn < 90 && q.fast < 160 && q.s < 0.65).length, fine = good >= Q.length * 0.95 && Q.length >= SEEDS * 0.7; if (!fine) bad++;
    console.log(`${fine ? 'ok  ' : 'FAIL'} team ${t}, shoots ${left ? 'left' : 'right'}: ${good} of ${Q.length} without spinning round, ${SEEDS - Q.length} of ${SEEDS} lost the puck first; the puck leaves ${mid(Q, 's').toFixed(2)} s after the press, his chest turns ${mid(Q, 'turn').toFixed(0)} degrees in the wind-up, the puck goes round him at up to ${mid(Q, 'fast').toFixed(0)} ft/s (half of them more)`); }
  console.log(bad ? bad + ' wrong' : 'all fine'); process.exitCode = bad ? 1 : 0;
}
if (W[2] === 'posed') posed(); else {
  const L = []; let sd = S0 * 7919; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let g = 0; g < N; g++) { const M = new H.Match({ teams: HockeyTeams, seed: S0 + g, user: AI ? -1 : 0, level: AI ? undefined : +LV, auto: true, solos: false }), see = watch(M, L), play = person(M, r, see); while (M.state !== 'over') { M.step(1 / 120); see(); play(); see(); } }
  if (process.env.RAW) console.log(JSON.stringify({ games: N, L: L.map(({ face, at, ...q }) => q) })); else show(L, N);
}
