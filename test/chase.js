// Dumped in, and who gets there: how far behind the forwards are, who has the puck first, how soon one of them is on their man, and whether they get it back in there after all.
// node test/chase.js <games> <first seed> [level|ai]. ai: two computers, both counted. With a level an ordinary person's bot is team 0 and only the computer is counted, but YOU=1 in front counts the bot's team
// instead, which then presses Dump in the middle whenever somebody is in its way (HELD=1: and holds on). RAW=1 and chase.js sum <files> add up runs made side by side, GAME=<folder> another copy of the game. SHOW=1 lists the dumps
const R = {}, A = {}, add = (k, v = 1) => R[k] = (R[k] || 0) + v, put = (k, v) => (A[k] = A[k] || []).push(Math.round(v * 100) / 100);
if (process.argv[2] === 'sum') { for (const f of process.argv.slice(3)) { const z = JSON.parse(require('fs').readFileSync(f, 'utf8').trim().split('\n').pop()); for (const k in z.R) add(k, z.R[k]); for (const k in z.A) A[k] = (A[k] || []).concat(z.A[k]); } show(); process.exit(); }
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require((process.env.GAME ? require('path').resolve(process.env.GAME) : '..') + '/js/' + f + '.js');
const H = Hockey, AI = HockeyAI, hyp = Math.hypot, N = +process.argv[2] || 10, S0 = +process.argv[3] || 1, two = (process.argv[4] || 'ai') === 'ai', YOU = process.env.YOU ? 0 : 1, HELD = !!process.env.HELD, counted = T => two || T.id === YOU, isF = p => p.pos[1] !== 'D' && p.pos !== 'G';
const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
for (let g = 0; g < N; g++) {
  const r = dice((S0 + g) * 7919), M = new H.Match({ teams: g % 2 ? HockeyTeams : [HockeyTeams[1], HockeyTeams[0]], seed: S0 + g, user: two ? -1 : 0, level: two ? undefined : +process.argv[4], auto: true }); let who = null, nx = 0, n = 0, D = null; add('team games', two ? 2 : 1); add('games');
  const say = D => { if (process.env.SHOW) console.log('seed', S0 + g, 't', D.t0.toFixed(1), D.slap ? 'slap' : 'tap ', 'from', D.x.toFixed(0), D.y.toFixed(0), D.log); };
  const done = () => { if (D && D.first) { const k = D.ours ? 'won back' : D.goalie ? 'their goalie' : 'their man'; if (!D.ours) { add(k + ', and it is won in there within 5 s', D.back ? 1 : 0); if (!D.goalie) { add('their man, somebody on him within a second', D.on !== undefined && D.on <= 1 ? 1 : 0); put('their man has it: until somebody is on him, s', D.on === undefined ? 5 : D.on); } } say(D); } D = null; };
  while (M.state !== 'over' && M.period < 4) {
    M.step(1 / 120); n++; const pk = M.puck, c = pk.c;
    for (const e of M.ev) {
      if (e.k === 'goal') { add(counted(M.teams[e.team]) ? 'goals for' : 'goals against'); if (D && D.first && e.team === D.T.id) add('goals off it within 5 s'); }
      if (e.k === 'whistle') { if (e.why === 'icing') add('icings'); if (D && !D.first) add('whistle first: ' + e.why); if (D && !D.first) D = null; }
      if (e.k === 'dump' && counted(e.p.T) && e.p.y * e.p.T.dir > 0 && M.up(e.p.T) >= 0) { done(); const T = e.p.T, d = T.dir, O = M.teams[1 - T.id], P = AI.path(pk, 45), F = T.sk.filter(isF), rt = p => AI.reach(p, P)[0];
        D = { T, O, t0: M.t, x: e.p.x * d, y: e.p.y * d, p: e.p, slap: e.slap, log: '' }; add('dumps'); if (e.slap) add('dumps, slapped');
        put('at the dump: forwards could be there after, s', Math.min(...F.map(rt))); put('at the dump: they could be there after, s', Math.min(...O.sk.map(rt))); put('at the dump: how fast the three are up the ice, ft/s (each)', F.map(p => p.vy * d).reduce((a, b) => a + b) / F.length); put('at the dump: how far the nearest is from their line, ft', 25 - Math.max(...F.filter(p => p !== e.p).map(p => p.y * d))); }
    } M.ev.length = 0;
    if (M.state !== 'play') { if (D && D.first) done(); D = null; who = null; continue; }
    if (D) { const { T, O } = D, d = T.dir, t = M.t - D.t0, F = T.sk.filter(isF), near = Math.min(...F.map(p => hyp(p.x - pk.x, p.y - pk.y)));
      if (!D.in && pk.y * d > 25) { D.in = t; put('forwards up the ice as it crosses the line, ft/s (mean of three)', F.map(p => p.vy * d).reduce((a, b) => a + b) / F.length); }
      if (!D.look && t > 1.5) { D.look = 1; put('1.5 s later: nearest forward to the puck, ft', near); put('1.5 s later: nearest of theirs, ft', Math.min(...O.sk.map(p => hyp(p.x - pk.x, p.y - pk.y)))); }
      if (!D.first && !D.out && D.in && pk.y * d < 24) { D.out = 1; add('came back out by itself'); }
      if (!D.first && c && t > .15) { D.first = M.t; D.ours = c.team === T.id; D.goalie = c.pos === 'G'; add(D.ours ? 'won back' : D.goalie ? 'their goalie' : 'their man'); put(D.ours ? 'won back after, s' : D.goalie ? 'their goalie has it after, s' : 'their man has it after, s', t); if (!D.ours && !D.goalie) { put('their man has it: nearest checker, ft', Math.min(...T.sk.map(p => hyp(p.x - c.x, p.y - c.y)))); D.man = c; } D.log += (D.ours ? 'OURS ' : D.goalie ? 'goalie ' : 'theirs ') + c.pos + ' after ' + t.toFixed(1) + ' at ' + (c.x * d).toFixed(0) + ',' + (c.y * d).toFixed(0) + (D.ours ? '' : ' nearest ' + near.toFixed(0)); if (D.ours) done(); }
      else if (D.first) { if (D.man && D.on === undefined && T.sk.some(p => !p.fell && hyp(p.x - D.man.x, p.y - D.man.y) < 5)) D.on = M.t - D.first; if (D.on === undefined && pk.c !== D.man && D.man && !D.gone) { D.gone = 1; if (M.t - D.first < 1) add('their man, gives it away before anybody is on him, within a second'); }
        if (c && c.team === T.id && pk.y * d > 25 && !D.back) { D.back = 1; D.log += ', back after ' + (M.t - D.first).toFixed(1); } if (D.back || M.t - D.first > 5) done(); }
      else if (t > 8) { add('nobody in 8 s'); D = null; } }
    // an ordinary person, as in balance.js, who dumps
    if (two || !c || c.team || c.wind > 0) { if (!c || c.team) who = null; continue; } if (who !== c) { who = c; nx = M.t + .45 + r() * .5; } if (M.t < nx) continue; nx = M.t + .3; const T = M.teams[0], q = hyp(c.x, 89 - c.y); let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = AI.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * .022 + r() * .5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } }
    if (!YOU && c.y > 2 && c.y < 23 && M.teams[1].sk.some(o => o.y > c.y && hyp(o.x - c.x, o.y - c.y) < 25)) { M.tapShoot(0, 0, HELD); nx = M.t + 1; continue; }
    if (c.y > 30 && c.y < 86 && q < 42 && r() < (q < 30 ? .65 : .3)) { M.tapShoot(0); M.lift(); } else if (r() < .6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && r() < .35) { M.tapShoot(0); M.lift(); } }
  }
}
if (process.env.RAW) console.log(JSON.stringify({ R, A })); else show();
function show() { const G = R['team games'], n = (R['won back'] || 0) + (R['their goalie'] || 0) + (R['their man'] || 0), p = (a, b) => (100 * (R[a] || 0) / (b || 1)).toFixed(0) + '%';
  for (const k of Object.keys(R).sort()) console.log('  ' + k.padEnd(66), (R[k] / G).toFixed(2).padStart(7), String(R[k]).padStart(6)); for (const k in A) { const a = A[k].sort((x, y) => x - y), q = u => a[Math.floor(a.length * u)].toFixed(1); console.log('  ' + k.padEnd(66), `${a.length}: ${q(.1)} / ${q(.5)} / ${q(.9)}`); }
  console.log(`${R.games} games, ${(R.dumps / G).toFixed(1)} dumps a team: won back ${p('won back', n)}, their goalie ${p('their goalie', n)}, their man ${p('their man', n)}, with somebody on him within a second ${p('their man, somebody on him within a second', R['their man'])}; won in there within 5 s after all ${p('their man, and it is won in there within 5 s', R['their man'])} of those. Icings ${(R.icings / R.games).toFixed(1)} a game, goals ${((R['goals for'] || 0) / R.games).toFixed(2)} and ${((R['goals against'] || 0) / R.games).toFixed(2)}`); }
