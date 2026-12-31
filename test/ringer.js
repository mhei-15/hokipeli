// Ringers in beer league: a star who has stopped playing fills in for the others (RINGER in climb.js, OWN in ai.js).
// node test/ringer.js <games> <first seed> [name|all|none]: a new team of the career against beer league, by the ordinary person of climb-bot.js, with one of them on the other side (all: each in turn, none: without anybody): how much is won, how much of his team's puck, shots and goals are his, and how many men he skates past
// RAW=1 in front: a line of JSON a game, and node test/ringer.js sum <files> adds up what was run side by side. GAME=<folder>: another copy of the game
// node test/ringer.js rules: who comes when, in careers by the hundred
const path = require('path'), HOME = process.env.GAME ? path.resolve(process.env.GAME) : path.join(__dirname, '..'), args = process.argv.slice(2);
if (args[0] === 'sum') { sum(args.slice(1).flatMap(f => require('fs').readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)))); process.exit(); }
for (const f of ['engine', 'spots', 'ai', 'solo', 'liiga', 'league', 'nhl', 'climb']) require(path.join(HOME, 'js', f + '.js'));
const C = HockeyClimb, copy = x => JSON.parse(JSON.stringify(x));
function sum(G) {
  const say = (name, A) => { const s = k => A.reduce((n, g) => n + g[k], 0), n = A.length, w = s('won') / n, per = (a, b) => (b ? (100 * a / b).toFixed(0) : '-') + '%'; console.log(name.padEnd(9), String(n).padStart(4), 'games, won', (100 * w).toFixed(1) + '% (give or take ' + (196 * Math.sqrt(w * (1 - w) / n)).toFixed(1) + ')', 'goals', (s('us') / n).toFixed(2), (s('them') / n).toFixed(2), '| his: puck', per(s('puck'), s('all')), 'shots', per(s('shots'), s('shotsAll')), 'goals', per(s('goals'), s('them')), (s('goals') / n).toFixed(2), 'assists', (s('as') / n).toFixed(2), 'past', (s('past') / n).toFixed(2), 'on the ice', (s('ice') / n).toFixed(0) + ' of', (s('sec') / n).toFixed(0) + ' s', 'knocked down', (s('down') / n).toFixed(2)); };
  const by = new Map(); for (const g of G) by.set(g.name, [...by.get(g.name) || [], g]); for (const [k, A] of by) say(k, A); if (by.size > 1) { const R = G.filter(g => g.name !== 'none'); say('all', R); const rest = R.filter(g => g.name !== 'Kapanen'); if (rest.length < R.length) say('but Kap.', rest); }
}
// One game against him. A man skated past: ahead of him towards the net and within 12 ft, and within two seconds, the puck still his, behind him
const { game } = require('./climb-bot.js');
function play(seed, who) {
  const S = C.create('Kellarin Kiekko', 0, seed), i = seed % 8, r = who < 0 ? null : { p: C.RINGERS[who] }, g = { name: r ? r.p[1] : 'none', seed, won: 0, us: 0, them: 0, puck: 0, all: 0, shots: 0, shotsAll: 0, goals: 0, as: 0, past: 0, ice: 0, sec: 0, down: 0 }, him = a => !!r && a.id === 990; let had = null, close = new Map();
  const step = M => { const T = M.teams[1], c = M.puck.c, d = T.dir; if (M.state !== 'play' || M.phase) { close.clear(); return; } g.sec += 1 / 120; if (T.sk.some(p => him(p.a))) g.ice += 1 / 120; if (c && c.team === 1 && c.pos !== 'G') { g.all += 1 / 120; if (him(c.a)) g.puck += 1 / 120; }
    if (!c || c.team !== 1 || !him(c.a)) { close.clear(); had = null; return; } if (had !== c) { had = c; close.clear(); } for (const o of M.teams[0].sk) { const y = (o.y - c.y) * d, l = Math.hypot(o.x - c.x, o.y - c.y); if (y > 1 && l < 12) close.set(o, M.t); else if (y < -1 && close.has(o)) { if (M.t - close.get(o) < 2) g.past++; close.delete(o); } } };
  const M = game([C.team(S, 0), r ? C.other(i, S, false, r) : C.other(i, S)], seed * 7 + 1, false, { period: C.TIERS[0].period, ev: e => { if (e.k === 'shot' && e.p && e.p.team === 1) { g.shotsAll++; if (him(e.p.a)) g.shots++; } if (e.k === 'goal' && e.team === 1) { if (him(e.g.who)) g.goals++; if (e.g.as.some(him)) g.as++; } if (e.k === 'hit' && e.down && e.by && him(e.by.a)) g.down++; } }, step);
  [g.us, g.them] = M.teams.map(T => T.score); g.won = g.us > g.them ? 1 : g.us < g.them ? 0 : (seed >> 3) % 2; return g;
}
if (args[0] === 'rules') rules(); else {
  const n = +args[0] || 40, first = +args[1] || 1, who = args[2] || 'all', at = who === 'none' ? -1 : who === 'all' ? null : C.RINGERS.findIndex(p => p[1] === who), G = []; if (who !== 'all' && who !== 'none' && at < 0) { console.log('Who is ' + who + '?'); process.exit(1); }
  for (let k = 0; k < n; k++) { const seed = first + k, g = play(seed, at === null ? seed % C.RINGERS.length : at); process.env.RAW ? console.log(JSON.stringify(g)) : G.push(g); } if (!process.env.RAW) sum(G);
}
function rules() { }
