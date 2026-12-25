// The career. Careers played by the thousand, with games decided by what real ones taught (test/climb-bot.js), and the rules.
// node test/climb.js [careers of each kind]: everybody has to finish, in 30 to 60 games or so, and nobody gets stuck. TABLE=1 in front shows one career game by game
// node test/climb.js fit <files of climb-bot.js>: how much each kind of gear, and the opponent, count for a win
for (const f of ['liiga', 'league', 'climb']) require('../js/' + f + '.js');
const C = HockeyClimb; let bad = 0; const ok = (n, v, x) => { if (!v) bad++; if (!v || x !== undefined) console.log((v ? 'ok   ' : 'BAD  ') + n, x === undefined ? '' : JSON.stringify(x)); }, lcg = a => () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
// An ordinary person's chance of a win, for a given lead in strength (measured: 76% against an equal, 32% against one 0.16 better). skill: somebody better or worse
const EVEN = 1.15, SLOPE = 12, wins = (S, i, skill) => 1 / (1 + Math.exp(-(EVEN + skill + SLOPE * (C.mine(S) - C.theirs(i)))));
if (process.argv[2] === 'fit') { fit(process.argv.slice(3)); process.exit(); }

// How people play: take(S, options, stuck, R) picks one of [{ t, i, p }] or waits for others to call; buy(S, R) names what to buy next or nothing
const price = (S, k) => (C.coming(S, k) || [0, Infinity])[1], cheap = (S, A, keep) => A.filter(k => S.money - price(S, k) >= keep).sort((a, b) => price(S, a) - price(S, b))[0], best = A => A.slice().sort((a, b) => b.t - a.t)[0];
const trip = S => { const m = C.mine(S); return m > 1 ? C.TIERS[2].trip : m > 0.87 ? C.TIERS[1].trip : 0; }; // for a league he has a chance in
const KINDS = {
  careful: { take: (S, O, stuck) => { const G = O.filter(o => o.p > 0.6 && S.money >= C.TIERS[o.t].trip * 1.5); return best(G) || (stuck ? O.slice().sort((a, b) => b.p - a.p)[0] : null); }, buy: S => cheap(S, C.KINDS, trip(S) * 2) },
  gambler: { take: (S, O, stuck) => { const b = best(O); return b.p > 0.35 || stuck ? b : null; }, buy: S => cheap(S, ['skates', 'sticks', 'rink', 'helmets', 'pads'], trip(S)) },
  reckless: { take: (S, O) => best(O), buy: S => cheap(S, C.KINDS, 0) }, // always the hardest game there is, at once
  wasteful: { take: (S, O, stuck, R) => O[Math.floor(R() * O.length)], buy: (S, R) => C.KINDS.filter(k => S.money >= price(S, k)).sort((a, b) => price(S, b) - price(S, a))[0] }, // any game, and the dearest thing at once
  builder: { take: (S, O, stuck) => KINDS.careful.take(S, O, stuck), buy: S => S.gear.rink < 5 ? cheap(S, ['rink'], 0) : cheap(S, C.KINDS, trip(S)) }, // the rink first
  timid: { take: (S, O) => S.gear.skates < 3 ? O.find(o => !o.t) || O[0] : KINDS.careful.take(S, O, true), buy: S => cheap(S, C.KINDS, 0) } // stays in beer league for long
};
function live(kind, skill, seed, most, tell) {
  const S = C.create('Kellarin Kiekko', 0, seed), R = lcg(seed * 7 + 3), out = { n: 0, broke: 0, rescued: 0, tier: [0, 0, 0], won: 0, first: [0, 0], title: 0, full: 0, top: 0 };
  while (!S.won && S.log.length < most) {
    for (let k; (k = KINDS[kind].buy(S, R)) && C.buy(S, k);); if (C.rescue(S)) out.rescued++; if (!out.full && C.KINDS.every(k => S.gear[k] === 5)) out.full = S.log.length;
    let pick = null; const w = S.slots.map(q => q.s[0]), left = S.slots.map(q => q.s[q.n] || 1e9);
    if (C.final(S) && C.can(S, 2) && (kind !== 'careful' || wins(S, C.CHAMPS, skill) > 0.45)) { pick = { t: 'title', p: wins(S, C.CHAMPS, skill) }; out.title++; }
    for (let g = 0; !pick; g++) {
      const O = [0, 1, 2].filter(t => C.can(S, t) && C.asks(S, t) >= 0).map(t => ({ t, i: C.asks(S, t), p: wins(S, C.asks(S, t), skill) })); if (!O.length) { ok('never without a game', false, [kind, seed, S.money]); return out; } const stuck = left.every(v => v > 1e8); pick = KINDS[kind].take(S, O, stuck, R); if (pick) break; if (stuck || g > 40) { pick = O[0]; break; }
      const t = left.indexOf(Math.min(...left)), dt = left[t]; for (let j = 0; j < 3; j++) if (left[j] < 1e8) left[j] -= dt; left[t] = C.leave(S, t) ? S.slots[t].s[S.slots[t].n] || 1e9 : 1e9;
    }
    const t = pick.t; if (!C.accept(S, t)) { ok('a game that was offered can be played', false, [kind, seed, t]); return out; } if (S.money < 0) ok('no debt', false, S.money); if (R() < 0.5) Object.assign(S, JSON.parse(JSON.stringify(S))); // closed and opened again
    const won = R() < pick.p, tt = t === 'title' ? 2 : t; out.tier[tt]++; if (won) out.won++; if (won && tt && !out.first[tt - 1]) out.first[tt - 1] = S.log.length + 1; const r = C.settle(S, won ? 3 : 1, won ? 1 : 3, 0, []); if (S.money < 100) out.broke++; out.top = Math.max(out.top, S.money);
    if (tell) console.log(String(S.log.length).padStart(3), ['easy  ', 'medium', 'hard  '][tt], C.teams()[r.i].short, won ? 'won ' : 'lost', 'chance', pick.p.toFixed(2), '| prize', r.prize, 'gate', r.gate, 'trip', r.trip, '| money', S.money, '| place', r.now, 'points', S.pts, '| rated', C.show(C.mine(S)), 'gear', Object.values(S.gear).join(''), 'full', Math.round(S.fans * 100) + '%');
  }
  out.n = S.log.length; out.done = S.won > 0; return out;
}
if (process.env.TABLE) { live(process.argv[2] || 'careful', +process.argv[3] || 0, +process.argv[4] || 1, 150, true); process.exit(); }
{ // the rules
  const S = C.create('Testi', 2, 42), copy = x => JSON.parse(JSON.stringify(x)), T = C.teams(), names = T.flatMap(t => t.ros.map(p => p.name)); ok('24 teams, each stronger than the next in its league', T.length === 24 && T.every((t, i) => i % 8 === 7 || C.theirs(i) > C.theirs(i + 1))); ok('Vancouver is about level with Lukko', Math.abs(C.theirs(23) - C.theirs(8)) < 0.02); ok('eleven men each, no name twice in a team, no short name twice', T.every(t => t.ros.length === 11 && new Set(t.ros.map(p => p.name)).size === 11) && new Set(T.map(t => t.short)).size === 24);
  { const made = [...T.filter((t, i) => i < 8 || i > 15), S].flatMap(t => t.ros.map(p => p.name)); ok('nobody made up plays for two teams', new Set(made).size === made.length); } ok('starts at the bottom', C.place(S) === 25 && C.ladder(S)[24].me && C.ladder(S)[0].i === C.CHAMPS);
  const S2 = copy(S); for (const t of [0, 1, 1, 2]) { C.leave(S, t); C.leave(S2, t); } ok('who asks does not change by opening it again', JSON.stringify(S) === JSON.stringify(S2)); C.accept(S, 0); C.accept(S2, 0); C.settle(S, 3, 1, 0, []); C.settle(S2, 3, 1, 0, []); ok('nor who asks after the next game', JSON.stringify(S) === JSON.stringify(S2));
  ok('no game without the money for the trip', !C.accept(S, 2) && !C.accept(S, 1) && !C.accept(S, 'title') && !S.game); for (let k = 0; k < 9; k++) C.leave(S, 0); ok('the last one he can pay for stays', C.asks(S, 0) >= 0); S.money = 1e6; for (let k = 0; k < 9; k++) for (const t of [0, 1, 2]) C.leave(S, t); ok('with money only the hard one stays', C.asks(S, 0) < 0 && C.asks(S, 1) < 0 && C.asks(S, 2) >= 0); S.money = 500; ok('all the money spent: somebody in beer league calls', C.rescue(S) && C.asks(S, 0) >= 0 && !C.rescue(S));
  C.accept(S, 0); ok('nothing is sold while a game is waiting, and there is only one', !C.buy(S, 'skates') && !C.accept(S, 0)); C.settle(S, 0, 1, 3, []); ok('a game given up is a lost one', S.log[1][3] === 3 && S.pts === 2); const a = S.ros[0].id, b = S.ros[4].id, d = S.ros[6].id; ok('men trade places', C.swap(S, a, b) && S.ros[0].id === b && S.ros[4].id === a && !C.swap(S, a, d));
  S.money = 1e7; for (const k of C.KINDS) { const m = C.mine(S); for (let i = 0; i < 5; i++) { const c = C.came(S), was = C.mine(S); ok('sold: ' + k, C.buy(S, k)); ok('it helps', k === 'rink' ? C.came(S) > c && S.fans <= 1 : C.mine(S) - was > 0.01 && C.mine(S) - was < 0.025, undefined); } ok('and then there is no more', !C.buy(S, k)); } ok('all of it: below the champions, above most of the NHL', C.mine(S) < C.theirs(16) && C.mine(S) > C.theirs(20), [C.show(C.mine(S)), C.show(C.theirs(16))]);
  S.pts = 9999; ok('the title game', C.final(S) && C.accept(S, 'title') && S.game.title && C.settle(S, 2, 1, 1, []).title && S.won === S.log.length && !C.final(S)); ok('a save stays small', JSON.stringify(S).length < 6000, JSON.stringify(S).length); for (const n of ['Lukko', 'HC', 'Å', 'HC Lukkomäki', '...']) { const s = C.three(n); ok('three letters of its own: ' + n, s.length === 3 && !T.some(t => t.short === s)); }
}
const N = +process.argv[2] || 300, q = (A, x) => A.slice().sort((a, b) => a - b)[Math.min(A.length - 1, Math.floor(A.length * x))], avg = A => A.reduce((a, b) => a + b, 0) / A.length;
console.log('games to the title, ' + N + ' careers each       10%  half  90%  never | won, games in each league, first win in Liiga and NHL, all bought after, tries at the title');
for (const [word, skill] of [['ordinary', 0], ['weak', -0.7], ['good', 0.7]]) for (const kind in KINDS) {
  const A = Array.from({ length: N }, (_, k) => live(kind, skill, 1 + k, 400)), n = A.map(a => a.n), f = x => String(Math.round(x)).padStart(4), never = A.filter(a => !a.done).length;
  console.log('  ', word.padEnd(9), kind.padEnd(9), '                    ', f(q(n, 0.1)), f(q(n, 0.5)), f(q(n, 0.9)), f(never), ' |', (avg(A.map(a => a.won / a.n)) * 100).toFixed(0) + '%', [0, 1, 2].map(t => avg(A.map(a => a.tier[t])).toFixed(0)).join('/'), ' ', [0, 1].map(t => q(A.map(a => a.first[t] || 400), 0.5)).join(' '), ' ', q(A.map(a => a.full || 400), 0.5), ' ', avg(A.map(a => a.title)).toFixed(1)); ok(word + ' ' + kind + ': everybody finishes', !never, never || undefined); if (N >= 50 && !skill) ok(kind + ': in 30 to 60 games', q(n, 0.5) >= 30 && q(n, 0.5) <= 60, undefined);
}

// Logistic regression by Newton's method: chance of a win from the four kinds of gear (in steps) and the strength of the opponent
function fit(files) {
  const D = files.flatMap(f => require('fs').readFileSync(f, 'utf8').trim().split('\n').map(l => l.split(' ').map(Number))).filter(r => r.length === 8), X = D.map(r => [1, ...r.slice(0, 4), C.theirs(r[4]) - 0.82]), y = D.map(r => +(r[5] > r[6])), n = 6; let b = new Array(n).fill(0), H;
  const solve = (A, v) => { const M = A.map((r, i) => [...r, v[i]]); for (let i = 0; i < n; i++) { for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[i][i])) [M[i], M[j]] = [M[j], M[i]]; for (let j = 0; j < n; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; } } return M.map((r, i) => r[n] / r[i]); };
  for (let it = 0; it < 40; it++) { const g = new Array(n).fill(0); H = Array.from({ length: n }, () => new Array(n).fill(0)); X.forEach((x, k) => { const p = 1 / (1 + Math.exp(-x.reduce((s, v, i) => s + v * b[i], 0))); for (let i = 0; i < n; i++) { g[i] += x[i] * (y[k] - p); for (let j = 0; j < n; j++) H[i][j] += x[i] * x[j] * p * (1 - p); } }); const d = solve(H, g); b = b.map((v, i) => v + d[i]); }
  const err = b.map((_, i) => Math.sqrt(solve(H, b.map((_, j) => +(i === j)))[i])); console.log(D.length + ' games, won ' + (y.reduce((a, v) => a + v, 0) / y.length * 100).toFixed(0) + '%'); ['against an equal of the first day', 'a step of sticks', 'a step of skates', 'a step of helmets', 'a step of goalie gear', 'the opponent, for 0.1'].forEach((w, i) => console.log('  ', w.padEnd(34), (b[i] * (i === 5 ? 0.1 : 1)).toFixed(2), '+-', (err[i] * (i === 5 ? 0.1 : 1)).toFixed(2)));
  const bins = {}; D.forEach((r, k) => { const S = { ros: C.create('x', 0, 1).ros, gear: { sticks: r[0], skates: r[1], helmets: r[2], pads: r[3], rink: 0 } }, d = Math.round((C.mine(S) - C.theirs(r[4])) / 0.04) * 0.04, B = bins[d.toFixed(2)] = bins[d.toFixed(2)] || [0, 0, 0, 0]; B[0]++; B[1] += y[k]; B[2] += r[5]; B[3] += r[6]; }); for (const d of Object.keys(bins).sort((a, b) => a - b)) { const [m, w, f, a] = bins[d]; console.log('   ahead by', d.padStart(5), String(m).padStart(4), 'games, won', (w / m * 100).toFixed(0) + '%', (f / m).toFixed(1), (a / m).toFixed(1), '| reckoned', (100 / (1 + Math.exp(-(EVEN + SLOPE * d)))).toFixed(0) + '%'); }
}
if (bad) process.exit(1); else console.log('all well');
