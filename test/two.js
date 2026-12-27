// Two people against each other, one for each team, played by bots with ordinary hands: node test/two.js <games> <first seed> <pace of team 0> <pace of team 1>
// pace: how long they take to act, 1 is the ordinary person of balance.js, 0.6 a quick one, 1.6 a slow one. A letter in front: s1 has an eye for the game (passes only when it makes the chance better), n1 never passes and only shoots. The clubs change ends every game, so what differs is the end or the person.
// First, unless CHECK=0 is in front: both phones work out the same game, a copy plays on the same, and nobody's taps or queue touch the other's.
// SOLO=0 in front leaves out the breakaways. BITE, STRAY, REACH in front try other numbers for DUEL in engine.js
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require('../js/' + f + '.js');
const H = Hockey, AI = HockeyAI, E = process.env, N = +(process.argv[2] || 20), SEED = +(process.argv[3] || 1), PACE = [process.argv[4] || '1', process.argv[5] || '1'];
if (E.BITE) H.DUEL.bite = +E.BITE; if (E.STRAY) H.DUEL.stray = +E.STRAY; if (E.REACH) H.DUEL.reach = +E.REACH;
const { clamp } = H, dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const match = (seed, user, o) => new H.Match(Object.assign({ teams: seed % 2 ? HockeyTeams : [HockeyTeams[1], HockeyTeams[0]], seed, user, people: [0, 1], solos: E.SOLO !== '0', level: user * 2 /* as set on that phone: it must not matter */ }, o));

// one person: passes to an open man up the ice, shoots when he feels close enough, sometimes calls for a one-timer or holds the shot. tap(name, ...) is his finger
function person(u, r, how) {
  const eye = how[0] === 's', alone = how[0] === 'n', pace = +how.replace(/^[a-z]/, '');
  let who = null, next = 0, up = 0, so = null, at = 0;
  return (M, tap) => {
    if (up && M.t > up) { up = 0; tap('lift'); } if (M.state !== 'play') return; const T = M.teams[u], c = M.puck.c, d = T.dir, z = M.solo; if (z && z.p.team === u) { if (so !== z) { so = z; at = 15 + r() * 9; if (r() < 0.5) tap('cut', z.p.x + (r() < 0.5 ? -1 : 1) * 12); } if (89 - z.p.y * d < at && !z.aim) { tap('tapShoot', 0, 0, true); tap('swipe', r() < 0.5 ? -1 : 1, r() < 0.5 ? -1 : 1, false); } return; } if (!c || c.team !== u || c.wind > 0) { if (!c || c.team !== u) who = null; return; }
    if (who !== c) { who = c; next = M.t + (0.45 + r() * 0.5) * pace; } if (M.t < next) return; next = M.t + 0.3 * pace; const y = c.y * d, D = Math.hypot(c.x, 89 - y); let best = null, bv = -9;
    if (eye || alone) { // a chance where he is, against the chance there times that of the pass getting there; up the ice counts a little too
      const good = (x, y) => (y > 26 ? AI.xg(x, y) : 0) + 0.02 + clamp((y + 90) / 180, 0, 1) * 0.05, here = good(c.x * d, y); if (y > 30 && y < 86 && AI.xg(c.x * d, y) > 0.1) { tap('tapShoot', 0, 0, false); return; } if (alone) return;
      for (const m of T.sk) if (m !== c && !(y > 25 && m.y * d < 27) && !(m.y * d > 25 && y < 25)) { let free = 99; for (const o of M.teams[1 - u].sk) free = Math.min(free, Math.hypot(o.x - m.x, o.y - m.y)); const v = AI.lane(M, T, M.puck.x, M.puck.y, m.x, m.y, 65) ** 2 * good(m.x * d, m.y * d) * clamp(0.6 + free * 0.04, 0.6, 1); if (v > bv) { bv = v; best = m; } }
      if (best && bv > here * 1.15) { tap('tapPass', best.x, best.y); if (best.y * d > 55 && AI.xg(best.x * d, best.y * d) > 0.1) tap('tapShoot', 0, 0, false); } return;
    }
    for (const m of T.sk) if (m !== c) { const v = AI.lane(M, T, M.puck.x, M.puck.y, m.x, m.y, 65) * 1.2 + (m.y * d - y) * 0.022 + r() * 0.5 - (y > 25 && m.y * d < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } }
    if (y > 30 && y < 86 && D < 42 && r() < (D < 30 ? 0.65 : 0.3)) { const hold = r() < 0.15; tap('tapShoot', r() < 0.5 ? 0 : r() < 0.5 ? -1 : 1, 0, hold); if (hold) up = M.t + 0.4; }
    else if (r() < 0.6) { tap('tapPass', best.x, best.y); if (best.y * d > 50 && best.y * d < 85 && r() < 0.35) tap('tapShoot', 0, 0, false); }
  };
}
const ARGS = { swipe: 3, tapPass: 2, tapShoot: 3, lift: 0, cut: 1 }, act = (M, u, f, a) => { a = a.slice(); a.length = ARGS[f]; return M[f](...a, u); }; // the team comes last
const print = M => [M.sum(), ...M.teams.flatMap(T => [T.g.x, T.g.y, T.g.vx, T.g.how, T.g.down]), M.t, M.rs, M.state, M.puck.x, M.puck.y, M.puck.z, ...M.teams.flatMap(T => [T.score, T.held, T.queue ? T.queue.k : '-', ...T.sk.flatMap(p => [p.x, p.y, p.vx, p.face])])].join();
const CHECK = E.CHECK !== '0'; let bad = 0; const ok = (what, yes) => { if (!yes) bad++; console.log(yes ? 'ok ' : 'BAD', what); };

if (CHECK) { // the same taps on two phones, and on a copy taken in the middle
  let same = true, copy = true, taps = 0, swipes = 0, sides = 0, goals = 0, thought = 0, solo = [0, 0]; const was = AI.decide; AI.decide = function (...a) { thought++; return was.apply(this, a); };
  for (let g = 0; g < 3 || g < 12 && E.SOLO !== '0' && !(solo[0] + solo[1]); g++) { /* three games, and on until there has been a breakaway */ const A = match(SEED + g, 0), B = match(SEED + g, 1), P = [0, 1].map(u => person(u, dice(SEED * 9 + g * 2 + u + 1), '1')); let C = null, n = 0; const sw = [-1, -1];
    while (A.state !== 'over' && A.period < 4) { P.forEach((p, u) => { const tap = (f, ...a) => { taps++; if (f === 'tapShoot') sw[u] = n + 10; if (f === 'swipe' && !a[2]) swipes++; for (const M of [A, B, C]) if (M) act(M, u, f, a); }; p(A, tap); { const c = A.puck.c, T = A.teams[u]; if (A.state === 'play' && c && c.team === u && c.pos !== 'G' && c.wind <= 0 && c.y * T.dir < 24 && n % 40 === 7 && (n >> 5) % 3 === 0) { tap('tapShoot', 0, 0, true); sides++; } } if (n === sw[u]) { const k = n >> 3 & 7, back = k > 5; const c = A.puck.c, far = !c || c.y * A.teams[c.team].dir < 24; tap('swipe', k & 1 ? 1 : -1, far ? 0 : k & 2 ? 1 : -1, back); if (back) sw[u] = n + 24; } });
      if (n % 6000 === 3000) C = B.copy(); for (const M of [A, B, C]) if (M) { M.step(1 / 120); goals += M === A && M.ev.some(e => e.k === 'goal'); if (M === A && M.ev.some(e => e.k === 'solo' && e.on)) solo[M.solo.p.team]++; M.ev.length = 0; } n++;
      if (n % 60 === 0) { const a = print(A); if (a !== print(B)) same = false; if (C && a !== print(C)) copy = false; } } }
  AI.decide = was; ok(`both phones work out the same game (${taps} taps, ${swipes} swipes, ${sides} presses on Clear or Dump, ${goals} goals, breakaways ${solo.join(' and ')})`, same && (E.SOLO === '0' || solo[0] + solo[1] > 0) && taps > 300 && goals > 0); ok('a copy plays on the same', copy); ok('the computer never decides for either of them', thought === 0);
}
if (CHECK) { // whose tap is it
  const scene = c => { const M = match(5, 0); M.state = 'play'; const pk = M.puck; pk.hidden = false; M.teams.forEach((T, i) => { T.wasIn = true; T.sk.forEach((p, k) => { p.x = -30 + k * 14; p.y = (i ? -1 : 1) * (40 + k * 5); }); }); const p = M.teams[c].sk[1]; pk.c = p; pk.x = p.x + 2; pk.y = p.y; p.gotT = 0; return M; };
  let M = scene(0), [A, B] = M.teams; M.tapPass(B.sk[2].x, B.sk[2].y, 1); ok('a pass tapped without the puck waits in his own queue', M.puck.c === A.sk[1] && B.queue && B.queue.to === B.sk[2] && !A.queue && M.queue === null);
  M.tapShoot(1, 0, true, 1); ok('so does a shot, and only his finger counts as down', B.queue.k === 'shoot' && B.held && !A.held && M.held === false && !(A.sk[1].wind > 0)); M.lift(0); ok('the other one lifting his finger changes nothing', B.held); M.lift(1); ok('his own does', !B.held);
  M.tapPass(A.sk[2].x, A.sk[2].y, 0); ok('whoever has the puck passes at once, the other queue stays', M.puck.pass && M.puck.pass.to === A.sk[2] && B.queue.k === 'shoot' && !M.puck.pass.one);
  M.whistle('test', 0, 0); ok('a whistle clears both', !A.queue && !B.queue);
  M = scene(1); [A, B] = M.teams; const want = M.tapShoot(0, 0, false, 1); ok('team 1 shoots at once when it has the puck', want && B.sk[1].wind > 0);
  M = scene(1); [A, B] = M.teams; M.tapPass(B.sk[2].x, B.sk[2].y, 1); M.puck.pass.t0 = M.t; ok('a second tap on the receiver is found for team 1 only', M.again(B.sk[2].x, B.sk[2].y, null, 1) && !M.again(B.sk[2].x, B.sk[2].y, null, 0));
  M = scene(0); M.pullUser(true, 1); ok('each pulls his own goalie', M.teams[1].out === 1 && M.teams[0].out === 0); const W = new H.Match({ teams: HockeyTeams, seed: 1, user: 0, level: 1 }); W.state = 'play'; ok('no taps for a team the computer plays', W.tapShoot(0, 0, false, 1) === null && !W.teams[1].queue);
  { // what only shows with a finger held down, or with the goalie walking the puck home, on the phone of either
    const run = (user, set) => { const M = scene(1), [A, B] = M.teams; M.user = user; set(M, A, B); const L = []; for (let i = 0; i < 90; i++) { M.step(1 / 120); for (const e of M.ev) if (e.k === 'shot') L.push(e.slap ? 'slap' : 'wrist'); M.ev.length = 0; L.push(print(M)); } return L; };
    const point = (M, A, B) => { const p = B.sk[1]; p.x = 0; p.y = -45; M.puck.x = 1; M.puck.y = -47; A.sk.forEach((o, i) => { o.x = -38; o.y = -80 + i * 6; }); M.tapShoot(0, 0, true, 1); }, a = run(0, point), b = run(1, point); ok('team 1 holds the shot from the point: a slap shot on both phones', a.includes('slap') && a.join() === b.join());
    const home = (M, A, B) => { const g = B.g; g.x = 18; g.y = 93; M.puck.x = 19; M.puck.y = 92; M.puck.c = null; for (const q of A.sk) { q.x = -30; q.y = -60; } M.take(g, 'stick', [2, 0]); B.sk[2].x = -20; B.sk[2].y = 91; /* his own net is between them */ M.tapPass(B.sk[2].x, B.sk[2].y, 1); }, c = run(0, home), d = run(1, home); let q = false; { const M = scene(1); home(M, ...M.teams); q = !!M.teams[1].queue; } ok('his goalie hurries home for a waiting pass, on both phones', q && c.join() === d.join()); }
  let no = false; try { new H.Match({ teams: HockeyTeams, people: [0, 1] }); } catch (e) { no = true; } ok('two people without a seed are refused', no);
  { const M = match(5, 0), was = M.sum(), diff = []; M.state = 'play'; const base = M.sum(); for (const [k, f] of Object.entries({ tap: () => M.tapShoot(0, 0, false, 1), finger: () => { M.teams[0].held = true; }, goalie: () => { M.teams[1].out = 1; }, man: () => { M.teams[0].box.push({ t: 5 }); }, tired: () => { M.teams[0].sk[0].shT += 1e-12; } })) { const b = M.sum(); f(); if (M.sum() === b) diff.push(k); } ok('the sum notices a tap, a finger, a pulled goalie, a penalty', was !== base && !diff.length); }
  if (E.SOLO !== '0') { // a breakaway: only the shooter's taps count for it, the goalie is the computer's
    const go = (user, f) => { const M = scene(1), p = M.teams[1].sk[1], g = M.teams[0].g; M.user = user; M.teams.forEach(T => T.sk.forEach((q, i) => { if (q !== p) { q.x = -36 + i * 5; q.y = 60; } })); Object.assign(p, { x: 4, y: -30, vx: 0, vy: -20, face: -Math.PI / 2 }); Object.assign(M.puck, { x: 5, y: -33 }); Object.assign(g, { x: 0, y: -85 }); for (let i = 0; i < 200 && !M.solo; i++) { M.step(1 / 120); M.ev.length = 0; } return f(M); };
    ok('team 1 is found alone with the goalie', go(0, M => M.solo && M.solo.p.team === 1 && M.solo.me)); ok('the other one can neither shoot nor cut for him, nor move the goalie', go(0, M => (M.tapShoot(0, 0, true, 0), !M.swipe(1, 1, true, 1)) && !M.cut(9, 0) && !M.stop(2, 3, 0) && !M.solo.aim && M.solo.lane === null)); ok('he can', go(0, M => M.cut(-9, 1) && M.solo.lane < 0 && M.tapShoot(0, 0, true, 1) && M.swipe(-1, 1, false, 1) && M.solo.aim[0] < -2));
    const run = user => go(user, M => { const L = [!!M.tapShoot(0, 0, true, 1), !!M.swipe(-1, -1, false, 1)]; for (let i = 0; i < 200; i++) { M.step(1 / 120); M.ev.length = 0; L.push(print(M)); } return L.join(); }); ok('shot and save are the same on both phones', run(0) === run(1));
  }
}
const S = [0, 1].map(() => ({ g: 0, sq: 0, at: 0, sog: 0, win: 0, pass: 0, okp: 0, take: 0, oz: 0, so: 0, sog1: 0 })); let tie = 0, diff = 0, dd = 0, t0 = Date.now();
for (let g = 0; g < N; g++) { const M = match(SEED + g, 0), P = [0, 1].map(u => person(u, dice((SEED + g) * 31 + u * 7 + 1), PACE[u]));
  while (M.state !== 'over' && M.period < 4) { P.forEach((p, u) => p(M, (f, ...a) => act(M, u, f, a))); const z = M.solo; M.step(1 / 120); for (const e of M.ev) if (e.k === 'solo') { if (e.on) S[M.solo.p.team].so++; else if (e.why === 'goal') S[z.p.team].sog1++; } M.ev.length = 0; }
  const d = M.teams[0].score - M.teams[1].score; diff += d; dd += d * d; if (!d) tie++; else S[d > 0 ? 0 : 1].win++;
  M.teams.forEach((T, i) => { const s = S[i]; s.g += T.score; s.at += T.st.att; s.sog += T.st.shots; s.pass += T.st.pass; s.okp += T.st.passOk; s.take += T.st.take; s.oz += T.st.oz; }); }
if (N) { S.forEach((s, i) => console.log(`team ${i} (pace ${PACE[i]}): goals ${(s.g / N).toFixed(2)} (breakaways ${(s.so / N).toFixed(2)}, ${(s.sog1 / Math.max(1, s.so) * 100).toFixed(0)}% go in), attempts ${(s.at / N).toFixed(1)}, on goal ${(s.sog / N).toFixed(1)}, passes ${(s.pass / N).toFixed(0)} (${(s.okp / s.pass * 100).toFixed(0)}% arrive), pucks won ${(s.take / N).toFixed(0)}, ${(s.oz / N).toFixed(0)} s in the other end, wins ${s.win}`));
  console.log(`level after three periods ${tie} of ${N}; goal difference ${(diff / N).toFixed(2)} +- ${Math.sqrt((dd / N - (diff / N) ** 2) / N).toFixed(2)}; sums ${N} ${S[0].g} ${S[1].g} ${diff} ${dd} ${S[0].win} ${S[1].win} ${tie}`); }
process.exitCode = bad ? 1 : 0;
