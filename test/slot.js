// The man in the slot: how often somebody of an attack that has settled is alone there, with the puck and without it, why, and what comes of it.
// node test/slot.js <games> <first seed> [level|ai]. With a level the attack is `eye` of tricks.js (passes only when it makes the chance better) against the computer; ai: two computers, both ends.
// With the puck it also says how much of it is in the first 3 s after a faceoff in there, which the attackers won back while the five were still lined up at the dot, how he got the puck (brought it in, or got it in there),
// and how long the defenders had been stuck by then. RAW=1 in front and test/slot.js sum <files> add up runs made side by side, GAME=<folder> another copy of the game. SHOW=1 lists the men left alone without the puck
if (process.argv[2] === 'sum') { const R = {}; for (const f of process.argv.slice(3)) { const z = JSON.parse(require('fs').readFileSync(f, 'utf8').trim().split('\n').pop()); for (const k in z) R[k] = (R[k] || 0) + z[k]; } show(R); process.exit(); }
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require((process.env.GAME ? require('path').resolve(process.env.GAME) : '..') + '/js/' + f + '.js');
const H = Hockey, AI = HockeyAI, { clamp } = H, hyp = Math.hypot, N = +process.argv[2] || 10, S0 = +process.argv[3] || 1, two = process.argv[4] === 'ai', LV = +(process.argv[4] ?? 2), R = {}, add = (k, v = 1) => R[k] = (R[k] || 0) + v;
const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
for (let g = 0; g < N; g++) {
  const r = dice((S0 + g) * 7919), M = new H.Match({ teams: g % 2 ? HockeyTeams : [HockeyTeams[1], HockeyTeams[0]], seed: S0 + g, user: two ? -1 : 0, level: two ? undefined : LV, auto: true }); let who = null, nx = 0, n = 0, last = new Map(), sh = null, drop = 0; add('games');
  while (M.state !== 'over' && M.period < 4) {
    M.step(1 / 120); n++;
    for (const e of M.ev) {
      if (e.k === 'shot' && (two || !e.p.team) && e.p.pos !== 'G') { const p = e.p, d = p.T.dir, x = p.x * d, y = p.y * d; sh = null; if (y > 50 && y < 86 && Math.abs(x) < 18) { const near = Math.min(...M.teams[1 - p.team].sk.map(o => hyp(o.x - p.x, o.y - p.y))); sh = [near > 8 ? 'shot alone' : near > 4 ? 'shot 4 to 8' : 'shot checked', e.one ? 'one-timer' : 'after a touch', p.T.entryT < 3 ? 'rush' : 'set']; for (const k of sh) add(k); add('slot shots'); } else add('other shots'); }
      if (e.k === 'goal' && (two || !e.team)) { add('goals'); if (sh) for (const k of sh) add(k + ' goal'); sh = null; }
    } M.ev.length = 0;
    if (M.state !== 'play') { last.clear(); who = null; drop = M.t; continue; } const c = M.puck.c;
    if (n % 12 === 0) for (const T of two ? M.teams : [M.teams[0]]) look(M, T, last, M.t - drop);
    if (two || !c || c.team || c.wind > 0) { if (!c || c.team) who = null; continue; }
    // eye, as in tricks.js
    if (who !== c) { who = c; nx = M.t + .45 + r() * .5; } if (M.t < nx) continue; nx = M.t + .3; const T = M.teams[0];
    if (c.pos === 'G') { const m = T.sk.reduce((a, b) => AI.lane(M, T, M.puck.x, M.puck.y, b.x, b.y, 60) > AI.lane(M, T, M.puck.x, M.puck.y, a.x, a.y, 60) ? b : a); M.tapPass(m.x, m.y); continue; }
    const y = c.y, lane = m => AI.lane(M, T, M.puck.x, M.puck.y, m.x, m.y, 65), good = (x, y) => (y > 26 ? AI.xg(x, y) : 0) + 0.02 + clamp((y + 90) / 180, 0, 1) * 0.05, L = T.sk.filter(m => m !== c && !(y > 25 && m.y < 27) && !(m.y > 25 && y < 25)); let best = null, bv = -9;
    if (y > 30 && y < 86 && AI.xg(c.x, y) > .1) { M.tapShoot(r() < .5 ? -1 : 1); continue; }
    for (const m of L) { let free = 99; for (const o of M.teams[1].sk) free = Math.min(free, hyp(o.x - m.x, o.y - m.y)); const v = lane(m) ** 2 * good(m.x, m.y) * clamp(.6 + free * .04, .6, 1); if (v > bv) { bv = v; best = m; } }
    if (best && bv > good(c.x, y) * 1.15) { M.tapPass(best.x, best.y); if (best.y > 55 && AI.xg(best.x, best.y) > .1) M.tapShoot(0); }
  }
}
// ten looks a second at one attack. last: when each man came into the slot, and how
function look(M, T, last, since) {
  const O = M.teams[1 - T.id], d = T.dir, c = M.puck.c, pk = M.puck; if (!T.has || pk.y * d < 25 || !(c && c.team === T.id && c.pos !== 'G' || pk.pass && pk.pass.to)) { for (const p of T.sk) last.delete(p); return; }
  if (M.up(T)) return; const home = O.sk.filter(o => o.y * d > 50).length > 2 && T.entryT > 2; add('zone');
  for (const p of T.sk) {
    const x = p.x * d, y = p.y * d, now = pk.c === p, got = now ? M.t - p.gotT : 0; let L = last.get(p); if (!(y > 50 && y < 84 && Math.abs(x) < 18)) { last.delete(p); continue; }
    if (!L) last.set(p, L = { t: M.t, from: [x, y], man: 0, had: now && got > 0.15 }); if (!home) continue; const dn = hyp(x, 89 - y), S = O.sk.map(o => [hyp(o.x - p.x, o.y - p.y), o]).sort((a, b) => a[0] - b[0]), near = S[0][0], k = now ? 'with' : 'without', aim = now ? 8 : 10;
    if (now && got < .3) continue; add(k); const part = now ? [since < 3 ? 'in the first 3 s after a faceoff' : 'later than that', p.gotT < L.t ? 'he brought it in' : 'he got it in there', O.pin < 8 ? 'they have been in there under 8 s' : 'they have been in there 8 s or longer'] : []; for (const q of part) add('part ' + q);
    if (near < aim) { L.al = ''; continue; } add(k + ' alone'); for (const q of part) add('part ' + q + ' alone'); if (L.al === k) continue; L.al = k; add(k + ' times alone'); // once for each time he gets free, and once more when he gets the puck there or passes it on
    const m = now ? O.sk.find(o => O.press === o) : O.sk.find(o => o.man === p); let why;
    const goal = m && hyp(m.tx - p.x, m.ty - p.y);
    if (O.sk.some(o => o.fell || o.stun > 0) && !m) why = 'one of them is down'; else if (!m) why = now ? 'nobody is on him' : 'nobody has him'; else if (goal > aim) why = 'his man is sent somewhere else'; else if (M.t - (m.manT || 0) < .8 && !now) why = 'his man has only just been given him'; else why = 'his man is on the way';
    add(k + ': ' + why); if (goal !== undefined) { add(k + ' m n'); add(k + ' m far', hyp(m.x - p.x, m.y - p.y)); add(k + ' m sent', goal); }
    if (process.env.SHOW && !now) console.log(`${M.period} ${M.clock.toFixed(1)} ${p.pos} at ${x.toFixed(0)},${y.toFixed(0)} v ${(p.vx * d).toFixed(0)},${(p.vy * d).toFixed(0)} in since ${(M.t - L.t).toFixed(1)} from ${L.from.map(v => v.toFixed(0))} puck ${(pk.x * d).toFixed(0)},${(pk.y * d).toFixed(0)} ${pk.c ? pk.c.pos : 'pass'} | ${why} | ` + O.sk.map(o => `${o.pos} ${(o.x * d).toFixed(0)},${(o.y * d).toFixed(0)}>${(o.tx * d).toFixed(0)},${(o.ty * d).toFixed(0)} ${o.role}${o.man ? '=' + o.man.pos : ''}`).join('; '));
  }
}
if (process.env.RAW) console.log(JSON.stringify(R)); else show(R);
function show(R) {
  const n = R.games, pc = (a, b) => (100 * (R[a] || 0) / (R[b] || 1)).toFixed(0) + '%', per = k => ((R[k] || 0) / n).toFixed(2);
  console.log(`${n} games, goals ${per('goals')}, in their zone ${((R.zone || 0) / 10 / n).toFixed(0)} s a game`);
  for (const [k, w] of [['with', 'With the puck, for 0.3 s or longer: nobody within 8 ft'], ['without', 'Without it: nobody within 10 ft']]) { console.log(`${w} ${pc(k + ' alone', k)} of ${((R[k] || 0) / 10 / n).toFixed(1)} s a game (${((R[k + ' alone'] || 0) / 10 / n).toFixed(2)} s), ${per(k + ' times alone')} times. Who should be there is ${((R[k + ' m far'] || 0) / (R[k + ' m n'] || 1)).toFixed(1)} ft off, and sent to ${((R[k + ' m sent'] || 0) / (R[k + ' m n'] || 1)).toFixed(1)} ft from him`); for (const q of Object.keys(R).filter(q => q.startsWith(k + ': ')).sort((a, b) => R[b] - R[a])) console.log('   ' + q.slice(k.length + 2).padEnd(40), pc(q, k + ' times alone'));
    if (k === 'with') for (const q of ['in the first 3 s after a faceoff', 'later than that', 'he brought it in', 'he got it in there', 'they have been in there under 8 s', 'they have been in there 8 s or longer']) console.log('   ' + q.padEnd(40), `${pc('part ' + q + ' alone', 'part ' + q).padStart(4)} of ${((R['part ' + q] || 0) / 10 / n).toFixed(1)} s a game (${((R['part ' + q + ' alone'] || 0) / 10 / n).toFixed(2)} s)`); }
  console.log(`Shots from the slot ${per('slot shots')} a game, others ${per('other shots')}`); for (const k of ['shot alone', 'shot 4 to 8', 'shot checked', 'one-timer', 'after a touch', 'rush', 'set']) console.log('   ' + k.padEnd(16), per(k), 'a game,', pc(k + ' goal', k), 'go in');
}
