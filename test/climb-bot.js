// Real games of the career, played by the ordinary person of balance.js (breakaways included), to learn how much each thing money buys is worth. One line a game:
// the steps of sticks, skates, helmets and goalie gear, the opponent, goals for and against, 1 if it was settled in overtime or a shootout (a coin here).
// node test/climb-bot.js <games> <first seed> [steps as 2,2,2,2 or - for any] [opponent 0-23 or -] > file, a few side by side; then node test/climb.js fit <files>
for (const f of ['engine', 'spots', 'ai', 'solo', 'liiga', 'league', 'climb']) require('../js/' + f + '.js');
const C = HockeyClimb, N = +process.argv[2] || 10, SEED = +process.argv[3] || 1, FIX = /\d/.test(process.argv[4] || '') ? process.argv[4].split(',').map(Number) : null, OP = /\d/.test(process.argv[5] || '') ? +process.argv[5] : -1;
function game(teams, seed, title) { // plays one game and says how it went
  const M = new Hockey.Match({ teams, seed, user: 0, level: 1, solos: true, ends: title ? 0 : 1 }), T = M.teams[0]; let who = null, next = 0, cue = null, cueT = 0, shotAt = 20, so = null, end = false;
  while (M.state !== 'over' && !end) { M.step(1 / 120); const c = M.puck.c; for (const e of M.ev) if (e.k === 'level') end = true; M.ev.length = 0; if (M.t > 3600) throw new Error('never ends');
    if (M.solo) { const s = M.solo; if (s !== so) { so = s; shotAt = 16 + Math.random() * 7; } if (s.me) { if (89 - s.p.y < shotAt) M.fire((M.rand() < 0.5 ? -1 : 1) * 2.3 + (Math.random() - 0.5) * 0.8, Math.random() < 0.5 ? 3.1 : 0.5); } else { if (s.cue && s.cue !== cue) { cue = s.cue; cueT = M.t + 0.4 + Math.random() * 0.25; } if (s.cue && cueT && M.t > cueT) { cueT = 0; M.stop(cue.x + (Math.random() - 0.5) * 1.4, cue.z + (Math.random() - 0.5) * 1.1); } } continue; }
    if (M.state !== 'play') continue; if (!c || c.team !== 0) { who = null; continue; } if (c.wind > 0) continue; if (who !== c) { who = c; next = M.t + 0.45 + Math.random() * 0.5; } if (M.t < next) continue; next = M.t + 0.3;
    const d = Math.hypot(c.x, 89 - c.y); let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = HockeyAI.lane(M, T, M.puck.x, M.puck.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * 0.022 + Math.random() * 0.5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } }
    if (c.y > 30 && c.y < 86 && d < 42 && Math.random() < (d < 30 ? 0.65 : 0.3)) M.tapShoot(Math.random() < 0.5 ? 0 : Math.random() < 0.5 ? -1 : 1); else if (best && Math.random() < 0.6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && Math.random() < 0.35) M.tapShoot(0); }
  }
  return M;
}
if (require.main === module) for (let k = 0; k < N; k++) {
  const S = C.create('Kellarin Kiekko', k % 6, SEED * 1000 + k), lv = Math.floor(Math.random() * 6), G = FIX || [0, 1, 2, 3].map(() => Math.max(0, Math.min(5, lv + Math.floor(Math.random() * 5) - 2))); ['sticks', 'skates', 'helmets', 'pads'].forEach((q, i) => S.gear[q] = G[i]);
  const near = C.teams().map((t, i) => i).filter(i => Math.abs(C.theirs(i) - C.mine(S)) < 0.17), i = OP >= 0 ? OP : near[Math.floor(Math.random() * near.length)], M = game([C.team(S), C.other(i)], SEED * 1000 + k + 1); let [a, b] = M.teams.map(T => T.score), ot = M.period > 3 ? 1 : 0; if (a === b) Math.random() < 0.5 ? a++ : b++; console.log([...G, i, a, b, ot].join(' '));
}
module.exports = { game };
