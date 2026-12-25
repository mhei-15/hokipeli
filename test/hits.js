// Hits: how many, how many knock a man down, where on the ice, who has the puck afterwards, penalties. node test/hits.js <seconds> <first seed> [level]. Without a level two computers, with one an ordinary person as team 0
for (const f of ['engine', 'spots', 'ai', 'teams']) require('../js/' + f + '.js');
const end = Date.now() + (+process.argv[2] || 25) * 1000, s0 = +process.argv[3] || 1, lv = process.argv[4], o = { n: 0, hits: [0, 0], big: [0, 0], loose: 0, carrier: 0, late: 0, boards: 0, behind: 0, open: 0, ozone: 0, pim: 0, take: 0, goals: [0, 0], kinds: {}, faller: 0, downNow: 0 };
for (let i = 0; Date.now() < end; i++) {
  const M = new Hockey.Match({ teams: HockeyTeams, user: lv === undefined ? -1 : 0, level: lv === undefined ? undefined : +lv, seed: s0 + i }); let next = 0;
  while (M.state !== 'over') {
    const c = M.puck.c; M.step(1 / 120);
    if (lv !== undefined && M.state === 'play' && M.puck.c && !M.puck.c.team && M.t > next) { const c = M.puck.c, T = M.teams[0]; next = M.t + 0.7 + Math.random() * 0.5; if (M.t - c.gotT > 0.5) { if (c.y > 45 && Math.random() < 0.5) M.tapShoot(0); else { const L = T.sk.filter(p => p !== c).map(p => [HockeyAI.lane(M, T, M.puck.x, M.puck.y, p.x, p.y, 65) * 1.2 + (p.y - c.y) * 0.02 + Math.random() * 0.4, p]).sort((a, b) => b[0] - a[0]); M.tapPass(L[0][1].x, L[0][1].y); } } }
    for (const e of M.ev) if (e.k === 'hit') { if (e.by.clip && e.by.clip.k === 'check') o.check = (o.check || 0) + 1; o.sent = (o.sent || 0) + Math.hypot(e.p.vx, e.p.vy) / 1; o.along = (o.along || 0) + (e.p.vx * Math.cos(e.a) + e.p.vy * Math.sin(e.a)); const t = e.by.team; o.hits[t]++; if (e.big) { o.big[t]++; if (e.p.fell) o.kinds[e.p.fell.k] = (o.kinds[e.p.fell.k] || 0) + 1; } if (c === e.p) { o.carrier++; if (M.puck.c !== c) o.loose++; } else o.late++; if (Hockey.board(e.x, e.y).d < 9) o.boards++; else if (Math.abs(e.y) > 87) o.behind++; else o.open++; if (e.y * e.by.T.dir > 25) o.ozone++; }
    M.ev.length = 0; o.downNow += M.players.filter(p => p.fell).length / 120;
  }
  o.n++; for (const T of M.teams) { o.pim += T.st.pim; o.take += T.st.take; o.goals[T.id] += T.score; }
}
const f = v => (v / o.n).toFixed(1); console.log(`${o.n} games, per game: hits ${f(o.hits[0])} by team 0, ${f(o.hits[1])} by team 1; knocked down ${f(o.big[0])} and ${f(o.big[1])} ${JSON.stringify(o.kinds)}; at the boards ${f(o.boards)}, behind a net ${f(o.behind)}, open ice ${f(o.open)}, forechecking ${f(o.ozone)}; on the carrier ${f(o.carrier)} (puck loose ${f(o.loose)}), just after he let it go ${f(o.late)}; penalty minutes ${f(o.pim)}, takeaways ${f(o.take)}, goals ${f(o.goals[0])}-${f(o.goals[1])}`);

const H = o.hits[0] + o.hits[1]; console.log(`     sent the hitter's way at ${(o.along / H).toFixed(1)} ft/s, hitters in the pose of one ${(o.check / H * 100).toFixed(0)}%`); if (!(o.check / H > 0.8) || !(o.along / H > 4)) { console.log('FAIL: a hit sends nobody anywhere'); process.exit(1); }
