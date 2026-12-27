// The attack of an ordinary person's team, tried out in copies of the match instead of reckoned.
// 1. Passes in front of their net: ten times a second, while he has the puck in their zone, everybody of his in a scoring place gets the pass and the second tap in a copy. Does a shot come of it? From the first moment it does, how long would it stay so if nobody tapped?
// 2. Passes back over the blue line: he has just come in, and taps somebody who is still outside. Where is the puck three seconds later, with the tap and without it?
// Usage: open.js <games> <first seed> [level]. ONLY=line or ONLY=net in front: one of the two. RAW=1 and open.js sum <files> add up runs made side by side. GAME=<folder>: another copy of the game
const path = require('path'), D = path.join(process.env.GAME || path.join(__dirname, '..'), 'js'); for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require(path.join(D, f + '.js'));
const A = HockeyAI, N = +process.argv[2] || 8, S0 = +(process.argv[3] || 1), L = +(process.argv[4] || 1), ONLY = process.env.ONLY, SCORE = 0.06; let n = 0, R = {}, Q = {};
const add = (k, v = 1) => R[k] = (R[k] || 0) + v, put = (k, v) => (Q[k] = Q[k] || []).push(Math.round(v * 100) / 100);
if (process.argv[2] === 'sum') { for (const f of process.argv.slice(3)) { const z = JSON.parse(require('fs').readFileSync(f, 'utf8').trim().split('\n').pop()); n += z.n; for (const k in z.R) add(k, z.R[k]); for (const k in z.Q) Q[k] = (Q[k] || []).concat(z.Q[k]); } show(); process.exit(); }
let sd = S0 * 7919; const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
const good = p => p.y > 45 && A.xg(p.x, p.y) >= SCORE; // team 0 attacks up
// the pass and the second tap, in a copy. 0: nothing, 1: he gets his shot, 2: a goal
function shot(M, m) {
  const B = M.copy(), q = B.teams[0].sk[M.teams[0].sk.indexOf(m)]; B.ev.length = 0; B.tapPass(q.x, q.y); let on = false, r = 0;
  for (let i = 0; i < 220; i++) { B.step(1 / 120); if (!on && B.puck.pass && B.puck.pass.to === q) { on = true; B.tapShoot(0); } for (const e of B.ev) { if (e.k === 'shot' && e.p === q) r = Math.max(r, 1); if (e.k === 'goal' && e.team === 0) r = 2; } B.ev.length = 0; const c = B.puck.c; if (r === 2 || B.state !== 'play' || c && (r || c.team === 1)) break; }
  return r;
}
// a chance has just come up: how long is it there, with nobody tapping
function last(M, m) {
  const F = M.copy(), q = F.teams[0].sk[M.teams[0].sk.indexOf(m)], k = M.up(M.teams[0]) > 0 ? 'man up: ' : 'even: '; let len = 1, miss = 0;
  for (let i = 0; i < 30 && miss < 2; i++) { for (let j = 0; j < 12; j++) F.step(1 / 120); F.ev.length = 0; const c = F.puck.c; if (F.state !== 'play' || !c || c.team !== 0 || F.puck.y < 25) break; if (good(q) && shot(F, q)) { len += 1 + miss; miss = 0; } else miss++; }
  add(k + 'chances to pass to a shot in front of the net'); put(k + 'there for so long, s, if nobody taps', len / 10); if (len >= 5) add(k + '  there for half a second and more'); if (len >= 8) add(k + '  there for 0.8 s and more'); if (len >= 15) add(k + '  there for 1.5 s and more');
}
function line(M, m) {
  const k = m.y < 15 ? '10 ft and more outside' : m.vy > 6 ? 'just outside, on his way in' : 'just outside, standing or leaving'; add('taps on a man still outside'); add('  ' + k);
  for (const tap of [true, false]) { const B = M.copy(); if (tap) B.tapPass(m.x, m.y); let i = 0; for (; i < 360 && B.state === 'play'; i++) B.step(1 / 120); B.ev.length = 0; add(`3 s later, ${tap ? 'with the tap' : 'without it'}: ` + (i < 360 ? 'whistle or goal' : !B.teams[0].has ? 'theirs' : B.puck.y > 25 ? 'ours, in there' : 'ours, outside')); }
}
for (let g = 0; g < N && process.argv[2] !== 'sum'; g++) {
  const M = new Hockey.Match({ teams: HockeyTeams, seed: S0 + g, user: 0, level: L, auto: true, solos: false }), T = M.teams[0], there = new Map(); let who = null, nx = 0, k = 0; n++;
  while (M.state !== 'over' && M.period < 4) {
    M.step(1 / 120); M.ev.length = 0; k++; const pk = M.puck, c = pk.c; if (M.state !== 'play') { who = null; there.clear(); continue; }
    if (ONLY !== 'line' && k % 12 === 0) { // before he does anything himself
      const here = new Set(); if (pk.y > 25 && c && c.team === 0 && c.pos !== 'G' && c.wind <= 0 && !M.teams[1].out) { add('s with it in their zone', 0.1); for (const m of T.sk) if (m !== c && good(m)) { add('s a mate in a scoring place', 0.1); if (shot(M, m)) here.add(m); } if (here.size) add('s with such a chance', 0.1); }
      for (const m of [...there.keys()]) if (!here.has(m)) { there.set(m, there.get(m) + 1); if (there.get(m) > 1) there.delete(m); } for (const m of here) { if (!there.has(m)) last(M, m); there.set(m, 0); }
    }
    if (c && c.team === 0 && c.wind <= 0) { // the ordinary person of balance.js, with dice of his own
      if (who !== c) { who = c; nx = M.t + 0.45 + rnd() * 0.5; } if (M.t < nx) continue; nx = M.t + 0.3; const d = Math.hypot(c.x, 89 - c.y); let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = A.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * 0.022 + rnd() * 0.5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } }
      if (c.y > 30 && c.y < 86 && d < 42 && rnd() < (d < 30 ? 0.65 : 0.3)) M.tapShoot(0); else if (best && rnd() < 0.6) { if (c.pos !== 'G' && pk.y > 25) add('taps on a teammate from in there'); if (ONLY !== 'net' && c.pos !== 'G' && pk.y > 25 && best.y < 25) line(M, best); M.tapPass(best.x, best.y); }
    } else if (!c || c.team !== 0) who = null;
  }
}
if (process.env.RAW) console.log(JSON.stringify({ n, R, Q })); else show();
function show() { console.log(n + ' games, a game:'); for (const k of Object.keys(R).sort()) console.log('  ' + k.padEnd(58) + (R[k] / n).toFixed(2).padStart(8)); for (const k in Q) { const a = Q[k].sort((x, y) => x - y); console.log('  ' + k.padEnd(58) + [0.1, 0.5, 0.9].map(p => a[Math.floor(a.length * p)]).join(' / ')); } }
