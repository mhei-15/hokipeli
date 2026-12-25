// After a faceoff the person wins: back to one defenceman, across to the other, straight up to the centre. How often is he through on his own? And other quick plays off the draw.
// node test/drawplay.js <draws> <first seed> [level]. WAIT=seconds in front: how long he holds on to it before each pass (0.32). D=dir in front takes the game from another folder
const D = process.env.D || __dirname + '/../js'; for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require(require('path').resolve(D, f + '.js'));
const N = +process.argv[2] || 200, s0 = +process.argv[3] || 1, lv = +(process.argv[4] || 1), { hyp } = { hyp: Math.hypot };
const PLAYS = { 'D, D, centre': ['D', 'D2', 'C'], 'D, centre': ['D', 'C'], 'D, D, wing': ['D', 'D2', 'W'], 'D, wing': ['D', 'W'] }, SPOTS = { centre: [0, 0], 'own dot': [22, -69], 'neutral dot': [22, -20], 'their dot': [22, 69] };
for (const [where, [fx, fy]] of Object.entries(SPOTS)) for (const [name, play] of Object.entries(PLAYS)) {
  if (process.env.ONLY && process.env.ONLY !== where) continue; const o = { n: 0, got: 0, solo: 0, open: 0, goal: 0, cut: 0, gap: 0, off: 0 };
  for (let i = 0; i < N; i++) {
    const M = new Hockey.Match({ teams: HockeyTeams, user: 0, level: lv, seed: s0 + i, wins: 0, solos: true }); if (fy) M.setupFaceoff(fx * (i % 2 ? 1 : -1), fy); const T = M.teams[0], at = p => T.sk.find(q => q.pos === p); let k = 0, last = null, wait = 0, t1 = null, got = null, solo = false, open = false, al = 0; o.n++;
    const C = at('C'); while (M.t < 14 && M.state !== 'dead' && M.state !== 'over') {
      M.step(1 / 120); for (const e of M.ev) { if (e.k === 'solo' && e.on && M.solo && M.solo.p.team === 0 && got && M.t - got < 3.5) solo = true; if (e.k === 'goal' && e.team === 0) o.goal++; } M.ev.length = 0; if (solo) break;
      const c = M.puck.c; if (c && c.team === 1) break; if (!c || c.team || c.pos === 'G') continue;
      if (c !== last) { last = c; wait = M.t + (+process.env.WAIT || 0.32); if (k >= play.length || k === play.length - 1 && t1 === c) { got = got || M.t; } } if (got) { if (c.alone && c.y > -25 && c.y < 55) { al += 1 / 120; if (al > 0.6) open = true; } if (M.t - got > 3.5) break; continue; }
      if (M.t < wait) continue; const want = play[k + (k === 0 && c.pos[1] === 'D' ? 1 : 0)] || play[play.length - 1]; let to = null;
      if (k === 0 && c.pos[1] === 'D') k = 1; if (k === 0) { to = T.sk.filter(p => p.pos[1] === 'D').sort((a, b) => hyp(a.x - c.x, a.y - c.y) - hyp(b.x - c.x, b.y - c.y))[0]; k = 1; }
      else { to = want === 'D2' ? T.sk.find(p => p.pos[1] === 'D' && p !== c) : want === 'C' ? C : T.sk.filter(p => p.pos === 'LW' || p.pos === 'RW').sort((a, b) => b.y - a.y)[0]; k++; } if (!to || to === c) break; if (k >= play.length) t1 = to; M.tapPass(to.x + to.vx * 0.1, to.y + to.vy * 0.1); wait = M.t + 9;
    }
    if (M.state === 'dead' && !got) o.off++; if (got) { o.got++; if (solo) o.solo++; else if (open) o.open++; }
  }
  console.log(where.padEnd(12), name.padEnd(13), `arrives ${(o.got / o.n * 100).toFixed(0)}%, breakaway ${(o.solo / o.n * 100).toFixed(0)}%, clear path without one ${(o.open / o.n * 100).toFixed(0)}% | of those that arrive ${(o.solo / (o.got || 1) * 100).toFixed(0)}% breakaways`);
}
