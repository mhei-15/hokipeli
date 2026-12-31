// How the goalie moves in 3D while an attack comes at him: how often he stands like a statue, how low he is by how far away the puck is, how much his head bobs, and how fast his joints go while he waits, moves and shuffles (not in a save, down, or on his way to a loose puck).
// After a goal against him he goes down on his knees: how high his head is two seconds after it.
// Measured on his joints as the 3D view gets them (HockeyView.guard and Skater3D.keeper), beside where he is on the ice and which way he faces. Without a browser.
// Usage: goalie.js <games> <first seed>. GAME=<folder> in front: another copy of the game. A minute for 4 games
const path = require('path'), D = path.join(process.env.GAME || path.join(__dirname, '..'), 'js'); globalThis.window = globalThis;
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo', 'body', 'render', '3d/model']) require(path.resolve(D, f + '.js'));
const N = +process.argv[2] || 4, S0 = +process.argv[3] || 1, hyp = Math.hypot, V = { guard: HockeyView.prototype.guard }, K = HockeyView.SIZE * 0.875, UP = HockeySolo.TALL, R = { t: 0, still: 0, n: 0, bob: [], fast: {}, low: {} }, med = (L, q = 0.5) => { L = L.slice().sort((a, b) => a - b); return L.length ? L[Math.floor((L.length - 1) * q)] : 0; };
for (let i = 0; i < N; i++) {
  const M = new Hockey.Match({ teams: HockeyTeams, seed: S0 + i, user: -1, solos: false, auto: true }), T = new Map(); let k = 0;
  while (M.state !== 'over' && k < 120 * 900) {
    M.step(1 / 120); M.ev.length = 0; if (k++ % 2) continue;
    for (const Q of M.teams) {
      const g = Q.g, pk = M.puck, J = Skater3D.keeper(g, M, V.guard(g, M), K, UP), c = Math.cos(g.face), n = Math.sin(g.face), own = p => [p[0] * c + p[1] * n, p[1] * c - p[0] * n, p[2]], P = { head: J.head.o, hip: J.hip, glove: J.arm(g.a.left ? 1 : -1).held.o, blocker: J.arm(g.a.left ? -1 : 1).held.o, left: J.leg(1).pad.o, right: J.leg(-1).pad.o };
      const o = pk.c && pk.c.team !== g.team && pk.c.pos !== 'G', d = hyp(pk.x - g.x, pk.y - g.y), calm = M.state === 'play' && !Q.out && !g.away && pk.c !== g && !g.sv && !(g.slide > 0) && !(g.down > 0);
      for (const sd of [1, -1]) { const l = J.leg(sd), q = hyp(l.kn[0] - l.hip[0], l.kn[1] - l.hip[1], l.kn[2] - l.hip[2]); R.thigh = (R.thigh || 0) + (q < 1.24 ? 1 : 0); R.legs = (R.legs || 0) + 1; }
      let L = T.get(g); if (!L) T.set(g, L = []); const e = {}; for (const a in P) e[a] = own(P[a]); L.push({ e, calm: calm && o && d < 60, any: calm, v: hyp(g.vx, g.vy) }); if (L.length > 31) L.shift();
      if (M.state === 'dead' && M.why === 'goal' && g.sad !== undefined && !Q.out && Math.abs(M.t - g.sad - 2) < 0.05) (R.after = R.after || []).push(P.head[2]);
      if (calm) { const b = d < 20 ? 'under 20' : d < 40 ? '20 to 40' : d < 70 ? '40 to 70' : 'over 70'; (R.low[b] = R.low[b] || []).push(P.head[2]); }
      if (L.length > 1 && L[L.length - 1].any && L[L.length - 2].any) for (const a in e) (R.fast[a] = R.fast[a] || []).push(hyp(...e[a].map((v, j) => v - L[L.length - 2].e[a][j])) * 60);
      if (L.length === 31 && k % 12 === 1 && L.every(q => q.calm)) { R.n++; let most = 0; for (const a in e) for (let j = 0; j < 3; j++) { const W = L.map(q => q.e[a][j]); most = Math.max(most, Math.max(...W) - Math.min(...W)); } if (most < 0.06) R.still++; if (med(L.map(q => q.v)) > 2) { const W = L.map(q => q.e.head[2]); R.bob.push(Math.max(...W) - Math.min(...W)); } }
    }
  }
}
console.log(`${N} games, ${R.n} half seconds with the puck carried at him from within 60 ft`);
console.log(`like a statue (nothing of him moves by 0.06 ft in half a second): ${(R.still / R.n * 100).toFixed(0)}%`);
console.log('height of his head by how far the puck is, ft: ' + ['under 20', '20 to 40', '40 to 70', 'over 70'].map(k => `${k}: ${med(R.low[k] || [0]).toFixed(2)}`).join(', '));
console.log(`his head goes up and down by ${med(R.bob).toFixed(2)} ft in half a second of shuffling (one in twenty: ${med(R.bob, 0.95).toFixed(2)})`);
console.log('speed beside his own, ft/s, one in a thousand and the most: ' + Object.entries(R.fast).map(([k, L]) => `${k} ${med(L, 0.999).toFixed(1)} ${L.reduce((a, b) => Math.max(a, b), 0).toFixed(0)}`).join(', '));
console.log(`hips so near a knee that the thigh would come out through the pad: ${(R.thigh / R.legs * 100).toFixed(2)}% of the time`);
console.log(`two seconds after a goal against him his head is at ${med(R.after || [0]).toFixed(2)} ft`);
