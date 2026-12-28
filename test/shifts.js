// Tired legs: how long shifts are and how they end, stays in the own zone, and whether a line change follows once the puck is out ("out, and then a line change", VISION.md). Shifts are counted in every situation, but not those an intermission ends; the times and what follows a puck brought out only at even strength.
// Usage: shifts.js <games> <first seed> [level|ai]. ai: two computers at full strength, both counted; with a level an ordinary person's bot is team 0, his numbers marked "you: ". RAW=1 and shifts.js sum <files> add up runs made side by side
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require((process.env.GAME ? require('path').resolve(process.env.GAME) : '..') + '/js/' + f + '.js');
const H = Hockey, hyp = Math.hypot, N = +process.argv[2] || 12, S0 = +(process.argv[3] || 1), AI = (process.argv[4] || 'ai') === 'ai'; let R = {}, A = {}, n = 0;
const add = (k, v = 1) => R[k] = (R[k] || 0) + v, put = (k, v) => (A[k] = A[k] || []).push(Math.round(v * 10) / 10);
if (process.argv[2] === 'sum') { for (const f of process.argv.slice(3)) { const z = JSON.parse(require('fs').readFileSync(f, 'utf8').trim().split('\n').pop()); n += z.n; for (const k in z.R) add(k, z.R[k]); for (const k in z.A) A[k] = (A[k] || []).concat(z.A[k]); } show(); process.exit(); }
let sd = S0 * 7919; const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
for (let g = 0; g < N; g++) {
  const M = new H.Match({ teams: HockeyTeams, seed: S0 + g, user: AI ? -1 : 0, level: AI ? undefined : +process.argv[4], auto: true }), J = [{ pin: 0, sub: -99 }, { pin: 0, sub: -99 }]; let k = 0, who = null, nx = 0; n += AI ? 2 : 1; for (const T of M.teams) J[T.id].on = new Map();
  while (M.state !== 'over' && M.period < 4) {
    const was = M.state; M.step(1 / 120); const pause = M.state === 'break'; if (pause) for (const j of J) j.on.clear(); const pk = M.puck, c = pk.c; k++;
    // a shift ends when somebody else plays in that place
    if (!pause) for (const T of M.teams) { const j = J[T.id], w = AI || T.id ? '' : 'you: '; for (const p of T.sk) { const q = j.on.get(p); if (q && q.a !== p.a) { put(w + 'shift, s, ended ' + (was === 'play' && M.state === 'play' ? 'in play' : 'at a whistle'), q.t); add(w + 'changed ' + (was === 'play' && M.state === 'play' ? 'in play' : 'at a whistle')); if (was === 'play' && M.state === 'play') { j.sub = M.t; if (T.box.length) add(w + 'changed in play, a man short'); } if (j.out) j.out.subs++; } j.on.set(p, { a: p.a, t: p.shT }); } }
    for (const e of M.ev) if (e.k === 'goal') { const T = M.teams[1 - e.team], j = J[T.id], w = AI || T.id ? '' : 'you: '; add(w + 'goals against'); if (T.sk.some(p => p.sub)) add(w + '  with a man on his way to the bench'); if (M.t - j.sub < 7) add(w + '  within 7 s of a change in play'); }
    M.ev.length = 0;
    if (M.state !== 'play') { for (const j of J) { if (j.out) end(j, 'whistle'); j.pin = 0; } who = null; continue; }
    if (!AI && c && c.team === 0 && c.wind <= 0) { const T = M.teams[0]; if (who !== c) { who = c; nx = M.t + .45 + rnd() * .5; } if (M.t >= nx) { nx = M.t + .3; const d = hyp(c.x, 89 - c.y); let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = HockeyAI.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * .022 + rnd() * .5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } } if (c.y > 30 && c.y < 86 && d < 42 && rnd() < (d < 30 ? .65 : .3)) M.tapShoot(rnd() < .5 ? 0 : rnd() < .5 ? -1 : 1); else if (T.lineT > 30 && c.y < -30 && rnd() < .5) M.tapShoot(0); else if (rnd() < .6) M.tapPass(best.x, best.y); } } else if (!c || c.team !== 0) who = null;
    if (k % 12) continue;
    for (const T of M.teams) {
      const j = J[T.id], O = M.teams[1 - T.id], d = T.dir, py = pk.y * d, w = AI || T.id ? '' : 'you: ', even = !M.up(T) && !T.out && !O.out; if (!even) { if (j.out) end(j, 'penalty'); j.pin = 0; continue; }
      add(w + 't'); if (T.lineT > 30) add(w + 't on tired legs (30 s and more)'); if (Math.max(...T.sk.map(p => p.shT)) > 45) add(w + 't somebody out for more than 45 s');
      if (T.lineT > 30 && py < -25 && !T.has) add(w + 't on tired legs, hemmed in');
      if (py < -25) { j.pin += .1; j.on2 = T.has; }
      else { // out over the line: a line that has been out for long wants to change now
        if (j.pin > .5 && !j.out && py > -25) { const L = T.lineT; put(w + 'puck in the own zone, s, before it came out', j.pin); if (L > 26) { add(w + 'out on tired legs (26 s and more)'); if (T.has && c && c.T === T) add(w + '  carried or passed out'); j.out = { t: M.t, subs: 0, w, deep: 0 }; } }
        j.pin = 0; }
      if (j.out) { if (py > 48) j.out.deep = 1; if (py < -25 && !T.has) end(j, 'back in the own zone'); else if (M.t - j.out.t > 8) end(j, 'eight seconds later'); }
    }
  }
}
function end(j, how) { const o = j.out, w = o.w; j.out = null; add(w + '  then: ' + how); if (o.deep) add(w + '  puck went deep in their end'); add(w + '  ' + (o.subs > 4 ? 'all' : o.subs > 2 ? '3 or 4' : o.subs ? '1 or 2' : 'none') + ' of the five changed by then' + (how === 'whistle' ? ' (whistle)' : '')); }
if (process.env.RAW) console.log(JSON.stringify({ R, A, n })); else show();
function show() { console.log(`${n} times a team a game (t: tenths of a second)`); for (const k of Object.keys(R).sort((a, b) => a.startsWith('you') - b.startsWith('you'))) console.log('  ' + k.padEnd(62) + (R[k] / n).toFixed(2).padStart(9)); for (const k in A) { const a = A[k].sort((x, y) => x - y), q = p => a[Math.floor(a.length * p)]; console.log('  ' + k.padEnd(62) + ` ${a.length}: ${q(.1)} / ${q(.5)} / ${q(.9)}`); } }
