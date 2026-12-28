// Stuck in the own zone, and tired: does it pay to pass the puck around in there and wear the defenders out? How much speed both teams have lost by how long a stay lasts, how often shots go in by how long
// the puck has been in there, all at even strength, and goals of persons with a habit each: ord (the ordinary person of balance.js) and wait (the same, but only passes for the first 8 s of a stay; WAIT=<seconds> in front for another number). Also how often the bar is there, and how empty it gets.
// Usage: tired.js <games> <first seed> <level|ai> [ord|wait]. RAW=1, tired.js sum <files> and GAME=<folder> as with the others
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require((process.env.GAME ? require('path').resolve(process.env.GAME) : '..') + '/js/' + f + '.js');
const H = Hockey, AI = HockeyAI, { clamp } = H, hyp = Math.hypot; let R = {}, n = 0;
const add = (k, v = 1) => R[k] = (R[k] || 0) + v;
if (process.argv[2] === 'sum') { for (const f of process.argv.slice(3)) { const z = JSON.parse(require('fs').readFileSync(f, 'utf8').trim().split('\n').pop()); n += z.n; for (const k in z.R) add(k, z.R[k]); } show(); process.exit(); }
const N = +process.argv[2] || 12, S0 = +(process.argv[3] || 1), LV = process.argv[4] || '1', ai = LV === 'ai', HOW = process.argv[5] || 'ord', WAIT = +process.env.WAIT || 8;
if (process.env.TUNE) Object.assign(H.TIRED, JSON.parse(process.env.TUNE)); const slow = p => H.weary ? H.weary(p) : clamp((p.shT - 24) / 260, 0, 0.09), bin = t => t < 5 ? '0 to 5 s' : t < 10 ? '5 to 10 s' : '10 s or longer', mean = L => L.reduce((a, b) => a + b, 0) / L.length;
for (let g = 0; g < N; g++) {
  let sd = (S0 + g) * 7919; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; n++;
  const M = new H.Match({ teams: g % 2 ? HockeyTeams : [HockeyTeams[1], HockeyTeams[0]], seed: S0 + g, user: ai ? -1 : 0, level: ai ? undefined : +LV, auto: true }), T = M.teams[0], J = [{ t: 0 }, { t: 0 }]; let who = null, nx = 0, k = 0, last = null;
  while (M.state !== 'over' && M.period < 4) {
    M.step(1 / 120); const pk = M.puck, c = pk.c; k++;
    for (const e of M.ev) {
      if (e.k === 'shot') { const U = e.p.T, w = ai ? '' : U.id ? 'computer: ' : 'you: '; last = { k: w + (M.up(U) || M.teams.some(q => q.out) ? 'not even' : bin(J[U.id].t)), t: M.t, u: U.id }; add(last.k + ' | shots'); }
      if (e.k === 'goal') { add(ai ? 'goals' : e.team ? 'goals against' : 'goals for'); if (last && last.u === e.team && M.t - last.t < 2) add(last.k + ' | goals'); last = null; }
    } M.ev.length = 0;
    if (M.state !== 'play') { who = null; for (const j of J) { j.t = 0; j.at = 0; } continue; }
    add('time in play', 1 / 120);
    for (const U of M.teams) { const j = J[U.id], O = M.teams[1 - U.id], w = ai ? '' : U.id ? 'computer in there: ' : 'you in there: ', even = !M.up(U) && !U.out && !O.out;
      if (pk.y * U.dir > 25) { j.t += 1 / 120; if (even) for (const s of [5, 8, 12, 16]) if (j.t >= s && !(j.at >= s)) { j.at = s; add(w + `after ${String(s).padStart(2)} s | stays`); add(w + `after ${String(s).padStart(2)} s | their loss`, mean(O.sk.map(slow)) * 100); add(w + `after ${String(s).padStart(2)} s | own loss`, mean(U.sk.map(slow)) * 100); } if (even) add('time in a zone, even', 1 / 120); }
      else { j.t = 0; j.at = 0; }
      if (M.legs && k % 12 === 0) { const b = M.legs(O), v = ai ? 'bar: ' : O.id ? 'bar, computer: ' : 'bar, you: '; if (b !== null) { add(v + 'seconds', .1); if (!j.bar) add(v + 'times'); if (b < .5) { add(v + 'under a half, seconds', .1); } if (b < .25) { add(v + 'under a quarter, seconds', .1); if (!j.red) { j.red = 1; add(v + 'under a quarter, times'); } } j.bar = 1; } else j.bar = j.red = 0; } }
    if (ai) continue; if (!c || c.team || c.wind > 0) { if (!c || c.team) who = null; continue; }
    if (who !== c) { who = c; nx = M.t + .45 + r() * .5; } if (M.t < nx) continue; nx = M.t + .3; const y = c.y, d = hyp(c.x, 89 - y); let best = null, bv = -9;
    for (const m of T.sk) if (m !== c) { const v = AI.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - y) * .022 + r() * .5 - (y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } }
    const hold = HOW === 'wait' && y > 25 && J[0].t < WAIT;
    if (!hold && y > 30 && y < 86 && d < 42 && r() < (d < 30 ? .65 : .3)) M.tapShoot(r() < .5 ? 0 : r() < .5 ? -1 : 1); else if (r() < .6) { M.tapPass(best.x, best.y); if (!hold && best.y > 50 && best.y < 85 && r() < .35) M.tapShoot(0); }
  }
}
if (process.env.RAW) console.log(JSON.stringify({ R, n })); else show();
function show() {
  console.log(n + ' games'); for (const k of Object.keys(R).sort()) { const [a, b] = k.split(' | '); if (b === 'own loss' || b === 'goals') continue; const f = x => (x / n).toFixed(2);
    if (b === 'their loss') { const s = R[a + ' | stays']; console.log('  ' + a.padEnd(44), `${s} stays, speed lost: the team that is stuck ${(R[k] / s).toFixed(1)}%, the other ${(R[a + ' | own loss'] / s).toFixed(1)}%`); } else if (b === 'shots') console.log('  ' + ('shots, ' + a).padEnd(44), `${f(R[k])} a game, ${((R[a + ' | goals'] || 0) / R[k] * 100).toFixed(1)}% go in (${R[k]})`); else if (!b) console.log('  ' + a.padEnd(44), f(R[k])); }
}
