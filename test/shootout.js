// The shootout without pictures: who scores against whom, with bots in place of the person, and the rules of when it is over. Usage: shootout.js [attempts] [level]
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo', 'shootout']) require('../js/' + f + '.js');
const { Shootout, winner } = HockeyShootout, N = +process.argv[2] || 600, DT = 1 / 120; let bad = 0; const ok = (n, v) => { if (!v) { bad++; console.log('BAD  ' + n); } };
// the rules: first five each, over as soon as it cannot be caught, then one each
for (const [a, b, w] of [[[1, 1, 1], [0, 0, 0], 0], [[1, 1, 1], [0, 0], -1], [[1, 1, 0], [0, 0, 0], -1], [[0, 0, 0, 1], [1, 1, 1, 0], 1], [[0, 0, 1, 1], [1, 1, 1, 0], -1], [[0, 0, 0, 0], [1, 1], 1], [[1, 0, 0, 0, 0], [1, 0, 0, 0, 0], -1], [[1, 0, 0, 0, 0, 1], [1, 0, 0, 0, 0], -1], [[1, 0, 0, 0, 0, 1], [1, 0, 0, 0, 0, 0], 0], [[1, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 1], 1], [[0, 0, 0, 0, 1], [0, 0, 0, 0], -1], [[0, 0, 0, 0, 1], [0, 0, 0, 0, 0], 0]]) ok('winner ' + JSON.stringify([a, b]), winner([a, b], 5) === w);
const run = (level, team, bot) => {
  const c = {}, kinds = {}; let open = 0; for (let i = 0; i < N; i++) {
    const M = new Shootout({ teams: HockeyTeams, level, seed: i * 7 + 1 }); if (team) { M.marks[0].push(0); M.begin(1); } const r = () => Math.random(), B = bot(M, r); let n = 0; 
    while (!M.res && n++ < 120 * 14) { M.step(DT); if (!M.res && M.phase === 'go') B(); for (const p of [M.solo.p, M.solo.g, M.puck]) if (!isFinite(p.x + p.y)) { ok('NaN', false); return; } } if (!M.res) open++; c[M.res] = (c[M.res] || 0) + 1; for (const e of M.ev) if (e.k === 'save') kinds[e.how] = (kinds[e.how] || 0) + 1; for (let k = 0; k < 240; k++) M.step(DT);
  }
  ok('an attempt never ended', !open); return { goals: Math.round((c.goal || 0) / N * 100) + '%', c, kinds };
};
const g = r => (r() + r() + r() + r() - 2) * 1.22;
// shooters: from `d` feet, at a corner; `cut` first goes one way and shoots back at the other side
const shoot = (d, cut, high, with_) => (M, r) => { const at = d + g(r) * 2, s = r() < 0.5 ? -1 : 1, h = high === undefined ? r() < 0.5 : high; let n = 0; return () => { const p = M.solo.p, D = 89 - p.y; if (cut && !n && D < at + (cut > 9 ? 32 : 15)) { n = 1; M.cut(cut > 9 ? s * cut : p.x + s * 9); } if (D < at) M.fire((cut ? (cut > 9 !== !!with_ ? s : -s) : s) * 2.35 + g(r) * 0.3, (h ? 3.2 : 0.4) + g(r) * 0.25); }; };
// goalies: sees the hint, needs `t` seconds, and taps where it is by then
const save = t => (M, r) => { let c = null, at = 0; const T = Math.max(0.2, t + g(r) * 0.07); return () => { const q = M.solo.cue; if (q && q !== c) { c = q; at = M.t + T; } if (c && at && M.t >= at) { at = 0; const u = Math.max(0, 1 - (M.t - c.t0) / (c.len * 0.75)); M.stop(c.x + c.ex * u + g(r) * 0.5, c.z + c.ez * u + g(r) * 0.4); } }; }, none = () => () => { }, early = (M, r) => () => { if (89 + M.solo.p.y < 40) M.stop((r() < 0.5 ? -1 : 1) * 2.3, r() < 0.5 ? 0.4 : 3.2); };
for (const L of process.argv[3] ? [+process.argv[3]] : [0, 1, 2]) {
  console.log('\n' + ['Easy', 'Normal', 'Hard'][L]); const say = (n, x) => console.log('  ' + n.padEnd(44), x.goals.padStart(4), JSON.stringify(x.c), JSON.stringify(x.kinds));
  for (const [n, b] of [['you: straight in, from 32 ft', shoot(32)], ['you: straight in, from 20 ft', shoot(20)], ['you: straight in, from 14 ft', shoot(14)], ['you: cut across, from 20 ft', shoot(20, 1)], ['you: cut across, from 15 ft', shoot(15, 1)], ['you: from the wing, back where you came from', shoot(17, 20)], ['you: from the wing, on across', shoot(17, 20, undefined, 1)], ['you: never shoot', none]]) say(n, run(L, 0, b));
  for (const [n, b] of [['them: you do nothing', none], ['them: you guess early', early], ['them: slow hands (0.6 s)', save(0.6)], ['them: ordinary hands (0.45 s)', save(0.45)], ['them: quick hands (0.32 s)', save(0.32)]]) say(n, run(L, 1, b));
}
// whole shootouts come to an end
let long = 0; for (let i = 0; i < 60; i++) { const M = new Shootout({ teams: HockeyTeams, level: 1, seed: i + 1 }); let B = null, k = 0; for (;;) { B = (M.side ? save(0.45) : shoot(17, 1))(M, Math.random); while (!M.res) { M.step(DT); if (!M.res && M.phase === 'go') B(); } k++; if (!M.another() || k > 80) break; } ok('a shootout never ended', k <= 80); ok('score and marks agree', M.teams.every((T, i) => T.score === M.marks[i].reduce((a, b) => a + b, 0))); long = Math.max(long, k); } console.log('\nlongest of 60 shootouts:', long, 'attempts'); if (bad) process.exit(1); console.log('ok');
