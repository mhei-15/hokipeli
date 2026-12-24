// Clears and dumps, tapped and held: does the finger decide, how hard they go, how far, and how often a clear is icing.
// node test/fling.js <seconds> <first seed>
for (const f of ['engine', 'spots', 'ai', 'teams']) require('../js/' + f + '.js');
const end = Date.now() + (+process.argv[2] || 20) * 1000, s0 = +process.argv[3] || 1, S = {}; let bad = 0;
const run = (M, hold) => { // plays on from here; hold: seconds the finger stays down
  const C = M.copy(), T = C.teams[0], c = C.puck.c, clear = C.puck.y < 0, t0 = C.t; C.tapShoot(0, 0, true); let up = false, d = null, ice = false, off = false, back = null;
  while (C.t < t0 + 9 && C.state === 'play') { if (!up && C.t - t0 >= hold) { up = true; C.lift(); } C.step(1 / 120); for (const e of C.ev) { if (e.k === 'dump' && !d) d = { t: C.t - t0, v: Math.hypot(C.puck.vx, C.puck.vy), slap: e.slap, y: C.puck.y, far: C.puck.y }; if (e.k === 'whistle' && e.why === 'icing') ice = true; if (e.k === 'shot') off = true; } C.ev.length = 0; if (d && !back) { d.far = Math.max(d.far, C.puck.y); if (C.puck.c) back = C.puck.c.team === 0 ? 'us' : 'them'; } }
  if (!d) { return off ? 'shot' : 'lost'; } return Object.assign(d, { ice, back, clear });
};
for (let i = 0; Date.now() < end; i++) {
  const M = new Hockey.Match({ teams: HockeyTeams, user: 0, level: 1, seed: s0 + i }); let next = 6;
  while (M.state !== 'over' && Date.now() < end) {
    M.step(1 / 120); M.ev.length = 0; const c = M.puck.c; if (M.t < next || !c || c.team || c.pos === 'G' || M.state !== 'play' || c.wind > 0) continue;
    if (c.y > 20) { if (M.t > next + 3) { M.tapShoot(0); next = M.t + 2; } continue; } next = M.t + 5; const near = M.teams[1].sk.some(o => Math.hypot(o.x - c.x, o.y - c.y) <= 6.5);
    for (const [k, h] of [['tap', 0.08], ['held', 9]]) { const r = run(M, h), n = (M.puck.y < 0 ? 'clear ' : 'dump ') + k + (near ? ', crowded' : ''), o = S[n] = S[n] || { n: 0, went: 0, lost: 0, shot: 0, slap: 0, t: 0, v: 0, far: 0, ice: 0, us: 0 }; o.n++; if (typeof r === 'string') { o[r]++; continue; } o.went++; if (r.slap) o.slap++; o.t += r.t; o.v += r.v; o.far += r.far; if (r.ice) o.ice++; if (r.back === 'us') o.us++; if (k === 'tap' && r.slap) bad++; }
  }
}
for (const k of Object.keys(S).sort()) { const o = S[k], p = x => (o[x] / o.went).toFixed(2), c = x => Math.round(o[x] / o.went * 100) + '%'; console.log(k.padEnd(22), String(o.n).padStart(4), 'went', o.went, 'lost first', o.lost, 'became a shot', o.shot, '| slap', c('slap'), 'after', p('t'), 's, speed', (o.v / o.went).toFixed(0), 'ft/s, up to', (o.far / o.went).toFixed(0), 'ft, icing', c('ice'), 'won back', c('us')); }
if (bad) { console.log('FAIL: a tap became a slap shot', bad); process.exit(1); }
