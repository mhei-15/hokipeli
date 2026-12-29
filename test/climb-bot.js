// Real games of the career, played by the ordinary person of balance.js (breakaways included), to learn how much each thing money buys is worth. One line a game:
// the steps of sticks, skates, helmets and goalie gear, the opponent, goals for and against, 1 if it was settled in overtime or a shootout (a coin here).
// node test/climb-bot.js <games> <first seed> [steps as 2,2,2,2 or - for any] [opponent 0-23 or -] > file, a few side by side; then node test/climb.js fit <files>
// node test/climb-bot.js stars <games> <first seed>: with stars on both sides, does a team win as often as its strength says (as test/climb.js reckons it)
for (const f of ['engine', 'spots', 'ai', 'solo', 'liiga', 'league', 'nhl', 'climb']) require('../js/' + f + '.js');
const C = HockeyClimb, N = +process.argv[2] || 10, SEED = +process.argv[3] || 1, FIX = /\d/.test(process.argv[4] || '') ? process.argv[4].split(',').map(Number) : null, OP = /\d/.test(process.argv[5] || '') ? +process.argv[5] : -1, ALL5 = ['sticks', 'skates', 'helmets', 'pads', 'coach'];
// node test/climb-bot.js hard <games> <first seed>: what a person wins against each of the four steps of difficulty an opponent is shown with, one line a game
// stars, hard and tasks play with the periods of each league, the other modes two minutes a period
// check: who is on the ice with two lines only: everybody somebody, nobody twice
function game(teams, seed, title, o, check) { // plays one game and says how it went
  const M = new Hockey.Match({ teams, seed, user: 0, level: 1, solos: true, ends: title ? 0 : 1, ...o }), T = M.teams[0]; let who = null, next = 0, cue = null, cueT = 0, shotAt = 20, so = null, end = false;
  while (M.state !== 'over' && !end) { M.step(1 / 120); const c = M.puck.c; for (const e of M.ev) { if (e.k === 'level') end = true; if (o && o.ev) o.ev(e); } M.ev.length = 0; if (check) check(M); if (M.t > 3600) throw new Error('never ends');
    if (M.solo) { const s = M.solo; if (s !== so) { so = s; shotAt = 16 + Math.random() * 7; } if (s.me) { if (89 - s.p.y < shotAt) M.solo.aim || (M.tapShoot(0, 0, true), M.swipe(M.rand() < 0.5 ? -1 : 1, Math.random() < 0.5 ? 1 : -1)); } else { if (s.cue && s.cue !== cue) { cue = s.cue; cueT = M.t + 0.4 + Math.random() * 0.25; } if (s.cue && cueT && M.t > cueT) { cueT = 0; M.stop(cue.x + (Math.random() - 0.5) * 1.4, cue.z + (Math.random() - 0.5) * 1.1); } } continue; }
    if (M.state !== 'play') continue; if (!c || c.team !== 0) { who = null; continue; } if (c.wind > 0) continue; if (who !== c) { who = c; next = M.t + 0.45 + Math.random() * 0.5; } if (M.t < next) continue; next = M.t + 0.3;
    const d = Math.hypot(c.x, 89 - c.y); let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = HockeyAI.lane(M, T, M.puck.x, M.puck.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * 0.022 + Math.random() * 0.5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } }
    if (c.y > 30 && c.y < 86 && d < 42 && Math.random() < (d < 30 ? 0.65 : 0.3)) M.tapShoot(Math.random() < 0.5 ? 0 : Math.random() < 0.5 ? -1 : 1); else if (best && Math.random() < 0.6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && Math.random() < 0.35) M.tapShoot(0); }
  }
  return M;
}
if (require.main === module && process.argv[2] === 'two') { // node test/climb-bot.js two <games> <first seed>: two lines through penalties by the dozen, five on three, overtime and pulled goalies
  const n = +process.argv[3] || 6, first = +process.argv[4] || 1, S = C.create('Kellarin Kiekko', 0, 1), seen = {}; let bad = 0;
  for (let k = 0; k < n; k++) { const M = game([C.team(S), C.other([22, 5, 14][k % 3], S)], first + k, k % 2, { fouls: 6, period: k % 2 ? 30 : 60 }, M => { const no = w => { if (!bad++) console.log('BAD  ' + w, k, M.t); }; seen[(M.period > 3 ? 'overtime ' : '') + M.teams.map(T => T.sk.length).join(' on ')] = 1; if (M.period === 3 && M.clock < 20 && !M.pulled && M.state === 'play' && M.teams[0].score < M.teams[1].score) { M.pulled = 1; M.pullUser(); }
    if (M.state === 'play' || M.state === 'faceoff') for (const T of M.teams) { const A = T.sk.map(p => p.a); if (A.some(a => !a || !a.name)) no('nobody in his skates'); if (new Set(A).size < A.length) no('twice on the ice'); if (T.box.some(b => A.includes(b.a))) no('in the box and on the ice'); if (T.sk.some(p => !(Math.abs(p.x) < 60 && Math.abs(p.y) < 120))) no('off the ice'); } }); console.log(M.teams.map(T => T.score).join('-'), 'period', M.period); }
  console.log(bad ? 'BAD, ' + bad + ' times' : 'all well', Object.keys(seen).sort().join(', ')); process.exit(bad ? 1 : 0);
}
if (require.main === module && process.argv[2] === 'tasks') { // node test/climb-bot.js tasks <games> <first seed> [seconds a period]: the three leagues in turn, each at its own length, against opponents a person would meet there. A line of JSON a game, with everything a task can ask for, for test/climb.js tasks
  const n = +process.argv[3] || 6, first = +process.argv[4] || 1, len = +process.argv[5] || 0, R = HockeyLeague.rng(first * 77 + 5), pick = A => A[Math.floor(R() * A.length)];
  for (let k = 0; k < n; k++) {
    const t = k % 3, S = C.create('Kellarin Kiekko', 0, first * 1000 + k); let near; do { const lv = Math.floor(R() * 6); for (const q of ALL5) S.gear[q] = Math.max(0, Math.min(5, lv + Math.floor(R() * 3) - 1)); near = C.teams(S).map((x, i) => i).filter(i => i >> 3 === t && Math.abs(C.theirs(i, S) - C.mine(S)) < 0.14); } while (!near.length);
    const i = pick(near), period = len || C.TIERS[t].period || 120, seen = { one: 0 }; let shot = null, a = 0, b = 0, down = 0, step = 0; const M = game([C.team(S), C.other(i, S)], first * 1000 + k + 1, false, { period, ev: e => { if (e.k === 'shot') shot = e; if (e.k === 'goal') { if (e.team === 0 && shot && shot.one && shot.p.a === e.g.who) seen.one++; if (e.team === 0) a++; else b++; down = Math.max(down, b - a); } } });
    const ids = C.men(S).map(p => p.id), G = M.goals; let [us, them] = M.teams.map(T => T.score); const how = us === them ? 2 : M.period > 3 ? 1 : 0; if (us === them) R() < 0.5 ? us++ : them++;
    console.log(JSON.stringify({ t, i, period, coach: S.gear.coach, d: +(C.mine(S) - C.theirs(i, S)).toFixed(3), us, them, how, first: G.length ? 1 - G[0].team : 0, pp: M.teams[0].st.ppG, pps: M.teams[0].st.pp, one: seen.one, down, who: G.filter(g => !g.team).map(g => ids.indexOf(g.who.id)), as: G.filter(g => !g.team).map(g => g.as.length), per: [1, 2, 3].map(p => G.filter(g => !g.team && g.period === p).length), sec: Math.round(M.t), shots: M.teams.map(T => T.st.shots) }));
  } process.exit(0);
}
if (require.main === module && process.argv[2] === 'friendly') { // node test/climb-bot.js friendly <games> <first seed>: friendlies as they come: careers of a careful person, whose other games are only reckoned, up to the day when a team of the NHL is in town, and that one is played. A line each: gear, who, won, what was reckoned, goals; for a win also who wants to stay
  const n = +process.argv[3] || 6, first = +process.argv[4] || 1, R = HockeyLeague.rng(first * 31 + 7); let won = 0, said = 0, k = 0, stay = 0;
  for (let seed = first * 1000; k < n; seed++) { const S = C.create('Kellarin Kiekko', 0, seed); for (let g = 0; g < 60 && !S.game; g++) {
    C.refuse(S); for (;;) { const q = C.KINDS.filter(q => C.coming(S, q) && S.money >= C.coming(S, q)[1]).sort((a, b) => C.coming(S, a)[1] - C.coming(S, b)[1])[0]; if (!q || S.money - C.coming(S, q)[1] < (C.mine(S) > 0.87 ? 4000 : 0) || !C.buy(S, q)) break; } C.rescue(S); if (S.visit && S.visit.on) { while (!C.called(S, 0)) C.leave(S, 0); C.accept(S, 0); break; }
    let t = 2; while (t && !(C.can(S, t) && C.odds(S, C.asks(S, t)) > 0.6)) t--; const p = C.odds(S, C.asks(S, t)); C.accept(S, t); R() < p ? C.settle(S, 2, 1, 0, []) : C.settle(S, 1, 2, 0, []); }
    if (!S.game) continue; const i = S.game.i, p = C.odds(S, i, 0), M = game([C.team(S, 0), C.other(i, S)], seed + 1, false, { period: C.period(S) }); let [a, b] = M.teams.map(T => T.score); if (a === b) R() < 0.5 ? a++ : b++; k++; won += a > b; said += p; const r = C.settle(S, a, b, 0, []); if (r.star) stay++; console.log(ALL5.map(q => S.gear[q]).join(''), 'after', S.log.length - 1, C.teams(S)[i].short, +(a > b), p.toFixed(2), a + '-' + b, r.star || ''); }
  console.log('won', won, 'reckoned', said.toFixed(1), 'of', n, 'a star who wants to stay', stay); process.exit(0);
}
if (require.main === module && process.argv[2] === 'saves') { // node test/climb-bot.js saves <games> <first seed>: games of each league in turn, one career: do saves and goals add up to the shots the goalie is said to have faced, and what does he stop
  const n = +process.argv[3] || 6, first = +process.argv[4] || 1, S = C.create('Kellarin Kiekko', 0, first); S.money = 1e9; let bad = 0, saves = 0, goals = 0, empty = 0; for (const q of ALL5) S.gear[q] = 2;
  for (let k = 0; k < n; k++) { C.accept(S, k % 3); const t = k % 3, i = S.game.i; let s = 0, g = 0; const M = game([C.team(S), C.other(i, S)], first * 1000 + k + 1, false, { period: C.TIERS[t].period, ev: e => { if (e.k === 'save' && e.g.team === 0) s++; if (e.k === 'goal' && e.team === 1) e.g.en ? empty++ : g++; } }), N = C.net(M); if (N.sh !== s + g || N.ga !== g) { bad++; console.log('BAD ', k, N, s, g); } saves += s; goals += g; let [a, b] = M.teams.map(T => T.score); if (a === b) b++; C.settle(S, a, b, 0, [], false, N); S.offer = null; S.loan = null; S.gear.coach = 2; }
  const p = S.ros[10]; if (p.sh !== saves + goals || p.ga !== goals) bad++; console.log(bad ? 'BAD' : 'all well', n + ' games', p.sh + ' shots', saves + ' saves', goals + ' goals', empty + ' into the empty net', C.saved(p) + '%'); process.exit(bad ? 1 : 0);
}
if (require.main === module && process.argv[2] === 'hard') { // the steps in turn; any gear
  const n = +process.argv[3] || 8, first = +process.argv[4] || 1, R = HockeyLeague.rng(first), pick = A => A[Math.floor(R() * A.length)];
  for (let k = 0; k < n; k++) { let S, near; do { S = C.create('Kellarin Kiekko', 0, first * 1000 + k); const lv = Math.floor(R() * 6); for (const q of ALL5) S.gear[q] = Math.max(0, Math.min(5, lv + Math.floor(R() * 3) - 1)); near = C.teams(S).map((t, i) => i).filter(i => C.hard(S, i) === k % 4); } while (!near.length); const i = pick(near), M = game([C.team(S), C.other(i, S)], first * 1000 + k + 1, false, { period: C.TIERS[C.tier(i)].period }); let [a, b] = M.teams.map(T => T.score); if (a === b) R() < 0.5 ? a++ : b++; console.log(k % 4, +(a > b), C.odds(S, i).toFixed(2), a, b); } process.exit(0);
}
if (require.main === module && process.argv[2] !== 'stars') for (let k = 0; k < N; k++) {
  const S = C.create('Kellarin Kiekko', k % 6, SEED * 1000 + k), lv = Math.floor(Math.random() * 6), G = FIX || [0, 1, 2, 3].map(() => Math.max(0, Math.min(5, lv + Math.floor(Math.random() * 5) - 2))); ['sticks', 'skates', 'helmets', 'pads'].forEach((q, i) => S.gear[q] = G[i]); S.gear.coach = 3; // as in all the games there are for fit

  const near = C.teams(S).map((t, i) => i).filter(i => Math.abs(C.theirs(i, S) - C.mine(S)) < 0.17), i = OP >= 0 ? OP : near[Math.floor(Math.random() * near.length)], M = game([C.team(S), C.other(i, S)], SEED * 1000 + k + 1); let [a, b] = M.teams.map(T => T.score), ot = M.period > 3 ? 1 : 0; if (a === b) Math.random() < 0.5 ? a++ : b++; console.log([...G, i, a, b, ot].join(' '));
}
if (require.main === module && process.argv[2] === 'stars') { // any gear and up to seven stars, against teams of Liiga and the NHL about as good. A line each: ahead by, won or not, stars
  const n = +process.argv[3] || 6, first = +process.argv[4] || 1, R = HockeyLeague.rng(first), pick = A => A[Math.floor(R() * A.length)]; let won = 0, said = 0;
  for (let k = 0; k < n; k++) {
    const S = C.create('Kellarin Kiekko', 0, first * 1000 + k), lv = Math.floor(R() * 6); for (const q of ALL5) S.gear[q] = Math.max(0, Math.min(5, lv + Math.floor(R() * 3) - 1)); for (let m = 1 + Math.floor(R() * 7); m--;) { const i = 8 + Math.floor(R() * 16), p = pick(C.teams(S)[i].stars); S.offer = { i, who: C.full(p) }; if (C.asking(S)) C.sign(S, pick(C.rooms(S, p)).at); }
    const near = C.teams(S).map((t, i) => i).filter(i => i > 7 && Math.abs(C.theirs(i, S) - C.mine(S)) < 0.17), i = near.length ? pick(near) : C.CHAMPS, M = game([C.team(S), C.other(i, S)], first * 1000 + k + 1, false, { period: C.TIERS[C.tier(i)].period }); let [a, b] = M.teams.map(T => T.score); if (a === b) R() < 0.5 ? a++ : b++; const d = C.mine(S) - C.theirs(i, S); won += a > b; said += C.odds(S, i); console.log(d.toFixed(3), +(a > b), S.stars.length, a, b); }
  console.log('won', won, 'reckoned', said.toFixed(1), 'of', n); process.exit(0);
}
module.exports = { game };
