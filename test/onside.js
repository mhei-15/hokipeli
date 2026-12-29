// Whoever comes to the line with the puck too fast to stop, with a mate still on the ice inside: the puck stays outside, and he stays with it. Posed, for both teams, 120 times each. Before 29 Dec 2026 he skated on to the net and left it lying at the line, up to 40 ft behind him.
// node test/onside.js
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require('../js/' + f + '.js'); const H = Hockey; let bad = 0;
for (const user of [0, -1]) for (const t of [0, 1]) {
  let worst = 0, off = 0, over = 0;
  for (let i = 0; i < 120; i++) {
    const M = new H.Match({ teams: HockeyTeams, seed: 40 + i, user, level: user < 0 ? undefined : 1, solos: false, fouls: 0 }), T = M.teams[t], d = T.dir; M.state = 'play'; M.t = 5; for (const S of M.teams) S.wasIn = false;
    const c = T.sk[1 + i % 2], m = T.sk[0], put = (p, x, y, vx, vy) => { p.x = x * d; p.y = y * d; p.vx = p.wx = vx * d; p.vy = p.wy = vy * d; p.face = p.hip = Math.atan2(vy * d, vx * d); }; T.sk.forEach((p, k) => put(p, -30 + k * 15, -5, 0, 12)); M.teams[1 - t].sk.forEach((p, k) => put(p, -24 + k * 12, 45, 0, -6));
    put(c, -20 + i % 9 * 5, 17 + i % 4, 0, 19 + i % 6); put(m, i % 2 ? 34 : -34, 33, 0, 20); m.fell = { t0: M.t, dur: 0.8 + i % 6 * 0.2, a: Math.PI / 2 * d, k: 'front', h: Math.PI / 2 * d }; M.puck.c = c; c.gotT = M.t; M.puck.x = c.x; M.puck.y = c.y + 4 * d; M.puck.last = c; let w = 0;
    for (let n = 0; n < 120 * 4 && M.state === 'play' && M.puck.c === c && !T.wasIn; n++) { M.step(1 / 120); for (const e of M.ev) if (e.k === 'whistle' && /offside/.test(JSON.stringify(e))) off++; M.ev.length = 0; if (M.puck.c === c) w = Math.max(w, Math.hypot(M.puck.x - c.x, M.puck.y - c.y)); if (c.y * d > 26) over |= 1; } worst = Math.max(worst, w);
  }
  const ok = worst < 8 && !off; if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + (user < 0 ? 'two computers' : 'a person') + ', team ' + t + ': the puck at most ' + worst.toFixed(1) + ' ft from him, offsides ' + off + (over ? '' : ', nobody came over the line at all: the test shows nothing'));
}
process.exit(bad ? 1 : 0);
