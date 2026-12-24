// What a posture is worth: 0 protect, 1 balanced, 2 press. node test/stance.js <seconds> <first seed> <posture> [level|ai]: an ordinary person (as in balance.js), or two computers, the other one always balanced
for (const f of ['engine', 'spots', 'ai', 'teams']) require('../js/' + f + '.js');
const end = Date.now() + (+process.argv[2] || 40) * 1000, s0 = +process.argv[3] || 1, post = +process.argv[4], ai = process.argv[5] === 'ai', lv = ai ? undefined : +(process.argv[5] || 1), o = { n: 0, gf: 0, ga: 0, sf: 0, sa: 0, oz: 0, take: 0, them: 0, hits: 0, shift: 0, k: 0 };
let r = s0; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
for (let i = 0; Date.now() < end; i++) {
  const sw = ai && i % 2, t = [{ ...HockeyTeams[0] }, { ...HockeyTeams[1] }]; const M = new Hockey.Match({ teams: t, user: ai ? -1 : 0, level: lv, seed: s0 + (ai ? i >> 1 : i), auto: false }), T = M.teams[sw ? 1 : 0], O = M.teams[sw ? 0 : 1]; T.post = post; let who = null, next = 0;
  while (M.state !== 'over' && M.period < 4) {
    M.step(1 / 120); M.ev.length = 0; o.shift += T.lineT; o.k++; if (ai || M.state !== 'play') continue; const c = M.puck.c;
    if (c && c.team === 0 && c.wind <= 0) { if (who !== c) { who = c; next = M.t + 0.45 + rnd() * 0.5; } if (M.t >= next) { next = M.t + 0.3; const d = Math.hypot(c.x, 89 - c.y); let best = null, bv = -9;
      for (const m of T.sk) if (m !== c) { const v = HockeyAI.lane(M, T, M.puck.x, M.puck.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * 0.022 + rnd() * 0.5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } }
      if (c.y > 30 && c.y < 86 && d < 42 && rnd() < (d < 30 ? 0.65 : 0.3)) M.tapShoot(rnd() < 0.5 ? 0 : rnd() < 0.5 ? -1 : 1); else if (rnd() < 0.6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && rnd() < 0.35) M.tapShoot(0); } } } else if (!c || c.team) who = null;
  }
  o.n++; o.gf += T.score; o.ga += O.score; o.sf += T.st.shots; o.sa += O.st.shots; o.oz += T.st.oz; o.them += O.st.oz; o.take += T.st.take; o.hits += T.st.hits;
}
const f = v => (v / o.n).toFixed(2); console.log(['protect', 'balanced', 'press'][post].padEnd(9), JSON.stringify({ n: o.n, gf: o.gf, ga: o.ga }), `goals ${f(o.gf)} for, ${f(o.ga)} against, shots ${f(o.sf)}-${f(o.sa)}, attacking ${f(o.oz)} s, defending ${f(o.them)} s, pucks won ${f(o.take)}, hits ${f(o.hits)}, legs ${(o.shift / o.k).toFixed(0)} s`);
