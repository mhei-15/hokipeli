// The drills that have an end, power play (js/power.js), shootout with three shots each (js/shootout.js) and target practice (js/target.js), and in the career (js/climb.js, climb-ui.js).
// node test/drills.js rules (Node only): do they end, and as they should
// node test/drills.js aims <rounds> <first seed> (Node only): how often an ordinary person meets the aim of each, in each league, against an opponent of the career about as good as his team
const [, , part = 'rules', ...args] = process.argv; let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'ok   ' : 'BAD  ') + n, x === undefined ? '' : typeof x === 'string' ? x : JSON.stringify(x)); }, pc = v => Math.round(v * 100) + '%', DT = 1 / 120;
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo', 'shootout', 'target', 'power', 'liiga', 'league', 'nhl', 'climb']) require('../js/' + f + '.js');
const { Match } = Hockey, { Power } = HockeyPower, { Shootout } = HockeyShootout, { Target } = HockeyTarget, C = HockeyClimb, rnd = s => () => (s = s * 48271 % 2147483647) / 2147483647;

// an ordinary person, as in balance.js
function power(teams, seed, o = {}) {
  const D = new Power({ men: 1, of: 3, ...o }), M = new Match({ teams, seed, user: 0, level: 1, period: 120, fouls: 0, wins: 0, solos: true }), r = rnd(seed * 7919 + 1), T = M.teams[0]; D.begin(M); let who = null, next = 0, out = null;
  while (M.t < 400) {
    M.step(DT); if (D.of && D.done && M.ev.some(e => e.k === 'setup')) { out = M; break; } for (const e of M.ev) D.heard(e, M); M.ev.length = 0; D.step(M); const c = M.puck.c; if (o.each) o.each(M, D); if (o.idle || M.solo || M.state !== 'play') continue; if (!c || c.team !== 0) { who = null; continue; }
    if (c.wind > 0) continue; if (who !== c) { who = c; next = M.t + 0.45 + r() * 0.5; } if (M.t < next) continue; next = M.t + 0.3; const d = Math.hypot(c.x, 89 - c.y); let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = HockeyAI.lane(M, T, M.puck.x, M.puck.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * 0.022 + r() * 0.5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } }
    if (c.y > 30 && c.y < 86 && d < 42 && r() < (d < 30 ? 0.65 : 0.3)) M.tapShoot(r() < 0.5 ? 0 : r() < 0.5 ? -1 : 1); else if (best && r() < 0.6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && r() < 0.35) M.tapShoot(0); }
  }
  return { D, M, ended: !!out };
}
// shoots from close in at a corner, now and then after a cut, and needs 0.45 s to go for a shot at his own net, as the ordinary hands of shootout.js
function shots(teams, seed, o) {
  const M = new Shootout({ teams, level: 1, seed, ...o }), r = rnd(seed * 104729 % 2147483646 + 1), g = () => (r() + r() + r() + r() - 2) * 1.22; let k = 0;
  for (;;) {
    const at = 17 + g() * 2.5, s = r() < 0.5 ? -1 : 1, cut = r() < 0.4, T = Math.max(0.2, 0.45 + g() * 0.07); let n = 0, cue = null, go = 0; k++;
    while (!M.res && M.t < 900) { M.step(DT); M.ev.length = 0; if (M.res || M.phase !== 'go') continue; const S = M.solo; if (S.me) { const p = S.p, d = 89 - p.y; if (cut && !n && d < at + 15) { n = 1; M.cut(p.x + s * 9); } if (d < at) M.fire(-s * 2.35 + g() * 0.5, (r() < 0.5 ? 3.2 : 0.4) + g() * 0.35); } else { const q = S.cue; if (q && q !== cue) { cue = q; go = M.t + T; } if (cue && go && M.t >= go) { go = 0; const u = Math.max(0, 1 - (M.t - cue.t0) / (cue.len * 0.75)); M.stop(cue.x + cue.ex * u + g() * 0.5, cue.z + cue.ez * u + g() * 0.4); } } }
    if (!M.another() || k > 80) break;
  } return M;
}
// taps what is lit half a second after the puck has come, with a finger that sometimes lands beside it; now and then during the pass
const AIM = [[-1, 1], [1, 1], [-1, -1], [1, -1], [0, -1]];
function aims(teams, seed) {
  const M = new Target({ teams, seed }), r = rnd(seed * 15485863 % 2147483646 + 1); let tap = 0; while (M.leg !== 'over' && M.t < 120) { const c = M.puck.c, one = tap === 0 ? 1 : tap; if (one === 1 && M.leg === 'go') tap = r() < 0.25 ? 2 : 3; if (tap > 1 && M.leg === 'go' && (tap === 2 ? M.legT > 0.3 : c === M.spot.p && M.t - c.gotT > 0.5)) { tap = 9; let q = AIM[M.parts[M.pucks.length]]; if (r() < 0.2) q = [q[0] || (r() < 0.5 ? 1 : -1), -q[1]]; M.tapShoot(...q, false); } M.step(DT); if (M.ev.some(e => e.k === 'puck')) tap = 0; M.ev.length = 0; } return M;
}
module.exports = { power, shots, aims };

if (require.main === module && part === 'aims') {
  const N = +args[0] || 60, S0 = +args[1] || 1, R = {}, add = (k, v) => { const e = R[k] = R[k] || { n: 0 }; e.n++; for (const q in v) e[q] = (e[q] || 0) + v[q]; };
  for (let k = 0; k < N; k++) for (const t of [0, 1, 2]) {
    const seed = S0 * 1000 + k, S = C.create('Kellarin Kiekko', 0, seed), step = [[0, 1], [2, 3], [3, 4]][t]; for (const q of ['sticks', 'skates', 'helmets', 'pads', 'coach']) S.gear[q] = step[(k + q.length) % 2]; const i = t * 8 + k % 4, teams = [C.team(S), C.other(i, S)], T = ['beer ', 'Liiga', 'NHL  '][t];
    const p = power(teams, seed), s = shots(teams, seed, { rounds: 3, all: true }), a = aims(teams, seed), G = p.D.goals[0], h = {}; for (const l of p.D.log) h[l.how] = 1 / 3 + (h[l.how] || 0); add(T + ' power play', { met: +(G > 0), two: +(G > 1), goals: G, sec: p.M.t, ...h }); const [x, y] = s.teams.map(T => T.score); add(T + ' shootout', { met: +(x > y), tie: +(x === y), us: x, them: y, sec: s.t }); add(T + ' target', { met: +(a.points >= 4), three: +(a.points >= 3), five: +(a.points >= 5), points: a.points, sec: a.t });
  }
  for (const k of Object.keys(R).sort((a, b) => a.slice(6).localeCompare(b.slice(6)))) { const { n, ...v } = R[k]; console.log(k.padEnd(18), n, Object.entries(v).map(([q, x]) => `${q} ${(x / n).toFixed(2)}`).join('  ')); }
}
