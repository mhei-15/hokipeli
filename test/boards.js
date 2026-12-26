// Pucks that were dumped in or cleared (or played to an empty spot in their zone, 'space'), and the men they come past: every time one gets within reach of a skater (2.5 ft, as pickups() measures it) at more than 20 ft/s, what comes of it. At the boards
// (both within 5 and 3.5 ft of them) nobody should be air. By whose man, how the puck was sent, whether he looks its way, and how fast it comes at him.
// node test/boards.js <games> <first seed> [level|ai]. GAME=<folder> in front: another copy of the game. RAW=1 and boards.js sum <files> add up runs made side by side. SHOW=1: seed and time of each at the boards
const path = require('path'), G = process.env.GAME || path.join(__dirname, '..'), A = process.argv.slice(2), show = o => {
  const pc = (a, b) => (100 * (a || 0) / (b || 1)).toFixed(0).padStart(3) + '%';
  console.log(`${o.games} games: ${['dump', 'clear', 'slap', 'space'].map(k => ((o.sent[k] || 0) / o.games).toFixed(1) + ' ' + k).join(', ')} a game`);
  for (const k of Object.keys(o.m).sort()) { const c = o.m[k]; console.log('  ' + k.padEnd(44), String(c.n).padStart(5), 'untouched', pc(c.through, c.n), '| his within half a second', pc(c.his, c.n), '| touched, another has it next', pc(c.dead, c.n), '| touched, still loose', pc(c.slower, c.n)); }
  console.log(`  dumps in: got back by who sent them ${pc(o.won, o.in)}, by their goalie ${pc(o.goalie, o.in)}, came back out ${pc(o.out, o.in)}; first at the puck behind the line after ${(o.t / (o.in || 1)).toFixed(1)} s | goals ${(o.goals / o.games).toFixed(2)}`);
};
if (A[0] === 'sum') { const S = {}, add = (a, b) => { for (const k in b) if (typeof b[k] === 'object') add(a[k] = a[k] || {}, b[k]); else a[k] = (a[k] || 0) + b[k]; }; for (const f of A.slice(1)) add(S, JSON.parse(require('fs').readFileSync(f, 'utf8').trim().split('\n').pop())); show(S); process.exit(); }
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require(path.join(G, 'js', f + '.js'));
const N = +A[0] || 20, S0 = +A[1] || 1, L = A[2] === 'ai' || A[2] === undefined ? -1 : +A[2], o = { games: N, sent: {}, m: {}, in: 0, won: 0, goalie: 0, out: 0, t: 0, goals: 0 };
const edge = (x, y) => { const ax = Math.abs(x), ay = Math.abs(y), R = Hockey.RINK, cx = R.W - R.CR, cy = R.H - R.CR; return ax > cx && ay > cy ? R.CR - Math.hypot(ax - cx, ay - cy) : Math.min(R.W - ax, R.H - ay); };
const near = (p, pk) => Math.min(Math.hypot(p.x + Math.cos(p.face) * 3 - pk.x, p.y + Math.sin(p.face) * 3 - pk.y), Math.hypot(p.x - pk.x, p.y - pk.y) + 0.5); // as pickups() measures it
const diff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
for (let g = 0; g < N; g++) {
  const M = new Hockey.Match(Object.assign({ teams: HockeyTeams, seed: S0 + g }, L < 0 ? { user: -1 } : { user: 0, level: L })); let D = null, next = 0, who = null; // D: the puck on its way
  while (M.state !== 'over' && M.period < 4) {
    const pk = M.puck, was = [pk.vx, pk.vy]; M.step(1 / 120);
    if (L >= 0) { const c = pk.c, T = M.teams[0]; if (c && !c.team && M.state === 'play' && c.wind <= 0) { if (who !== c) { who = c; next = M.t + 0.45 + M.rand() * 0.5; } if (M.t > next) { next = M.t + 0.4; if (c.y > 45 && c.y < 84 && M.rand() < 0.5) M.tapShoot(0); else if (c.y < 25 && M.rand() < 0.3) { M.tapShoot(0, 0); M.lift(); } else { let b = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = HockeyAI.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * 0.022; if (v > bv) { bv = v; b = m; } } M.tapPass(b.x, b.y); } } } else who = null; }
    let sent = null; for (const e of M.ev) { if (e.k === 'pass' && (M.puck.dump || !M.puck.pass && !M.puck.c) && e.p.pos !== 'G') sent = { p: e.p }; if (e.k === 'dump' && sent) sent.slap = e.slap; if (e.k === 'goal') o.goals++; } M.ev.length = 0;
    if (sent) { const y = sent.p.y * sent.p.T.dir; D = { by: sent.p, k: sent.slap ? 'slap' : y > 25 ? 'space' : y > -2 ? 'dump' : 'clear', t0: M.t, met: new Map(), in: y > -2 && y < 25, deep: false }; o.sent[D.k] = (o.sent[D.k] || 0) + 1; }
    if (!D) continue;
    if (D.in) { const y = pk.y * D.by.T.dir; if (y > 32) D.deep = true; if (D.deep && y < 24 && !D.out && !pk.c) { D.out = true; o.out++; } }
    const v = Math.hypot(pk.vx, pk.vy), close = r => { r.over = true; if (r.end === 'through' && r.d > 2.5) return; const x = r.is = o.m[r.k] = o.m[r.k] || { n: 0, through: 0, his: 0, dead: 0, slower: 0 }; x.n++; x[r.end]++; if (process.env.SHOW && r.edge) console.log(`seed ${S0 + g} t ${r.t.toFixed(1)} ${r.k} ${r.p.a.num || ''} ${r.end}, came at ${r.rv.toFixed(0)}`); };
    const kind = (p, vx, vy) => { const rv = Math.hypot(vx - p.vx, vy - p.vy), at = edge(pk.x, pk.y) < 3.5 && edge(p.x, p.y) < 5, sees = diff(Math.atan2(pk.y - p.y - vy * 0.15, pk.x - p.x - vx * 0.15), p.face) < 1.75;
      return [[at ? 'at the boards' : 'open ice', p.team === D.by.team ? 'his mate' : 'opponent', at ? D.k : '', at ? sees ? 'sees it' : 'back to it' : '', at ? rv < 46 ? '<46' : rv < 65 ? '46-65' : '65+' : ''].filter(x => x).join(', '), rv, at]; };
    if (pk.c && pk.c.pos !== 'G' && !D.met.has(pk.c) && Math.hypot(...was) > 20 && M.state === 'play') { const [k, rv, at] = kind(pk.c, ...was); D.met.set(pk.c, { p: pk.c, t: M.t, rv, k, d: 0, edge: at }); } // straight onto his stick
    for (const r of D.met.values()) if (!r.over) { // what has become of him and the puck?
      const p = r.p, t = M.t - r.t; r.d = Math.min(r.d, near(p, pk)); if (pk.c === p) { r.end = 'his'; close(r); } else if (pk.c || M.state !== 'play') { r.end = r.touch ? 'dead' : 'through'; close(r); }
      else { if (pk.last === p) r.touch = true; if (t > 0.5) { r.end = r.touch ? 'slower' : 'through'; close(r); } }
    }
    if (pk.c || M.state !== 'play' || M.t - D.t0 > 7) { if (D.in && M.state === 'play' && pk.c) { o.in++; o.t += M.t - D.t0; if (pk.c.pos === 'G') o.goalie++; else if (pk.c.team === D.by.team) o.won++; } if (![...D.met.values()].some(r => !r.over)) D = null; if (D && pk.c) D = null; continue; }
    if (v > 20 && pk.z < 6) for (const p of M.players) { if (p.pos === 'G' || p.stun > 0.25 || p.fell || D.met.has(p) || p === D.by && M.t - D.t0 < 1) continue;
      const d = near(p, pk); if (d > 3.1) continue;
      const [k, rv, at] = kind(p, pk.vx, pk.vy); D.met.set(p, { p, t: M.t, rv, k, d, edge: at, touch: pk.last === p }); }
  }
}
if (process.env.RAW) console.log(JSON.stringify(o)); else show(o);
