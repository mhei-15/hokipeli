// Does the stick touch the puck when it shoots? For every shot of whole games: how near the blade, as it is drawn, comes to the place the puck leaves from, in the quarter second before and the 0.15 s after.
// A wrist or a slap shot has the blade on the puck (a few inches). A one-timer is hit as the pass arrives, and its blade goes by the clip alone.
// node test/touch.js <games> <first seed> [level] [ord|eye|one]: the person is one of those of test/tricks.js; one hits every pass in front of the net first time. GAME=<folder>: another copy of the game. SHOW=1: the worst one-timers, with game and time
// It only measures. Men are drawn 1.75 times life size and the puck where it is, so a foot here is a foot on the ice as it is seen. The blade is followed 60 times a second, and between two of those along a straight line
'use strict';
const path = require('path'), W = process.argv, N = +W[2] || 20, S0 = +W[3] || 1, LV = +(W[4] || 1), HOW = W[5] || 'one', hyp = Math.hypot;
globalThis.window = globalThis; const D = path.resolve(process.env.GAME || path.join(__dirname, '..'), 'js'); for (const f of ['engine', 'spots', 'plays', 'ai', 'teams', 'solo', 'target', 'body']) require(path.join(D, f + '.js'));
const H = Hockey, { clamp } = H; let sd = S0 * 7919; const r = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
const lane = (M, T, m) => HockeyAI.lane(M, T, M.puck.x, M.puck.y, m.x, m.y, 65);
// the persons of tricks.js
function tap(M, c, how) {
  const T = M.teams[0], y = c.y, l = hyp(c.x, 89 - y); let best = null, bv = -9; if (c.pos === 'G') { const m = T.sk.reduce((a, b) => lane(M, T, b) > lane(M, T, a) ? b : a); M.tapPass(m.x, m.y); return; }
  if (how === 'ord') { for (const m of T.sk) if (m !== c) { const v = lane(M, T, m) * 1.2 + (m.y - y) * .022 + r() * .5 - (y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } } if (y > 30 && y < 86 && l < 42 && r() < (l < 30 ? .65 : .3)) M.tapShoot(r() < .5 ? 0 : r() < .5 ? -1 : 1); else if (r() < .6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && r() < .35) M.tapShoot(0); } return; }
  if (y > 30 && y < 86 && HockeyAI.xg(c.x, y) > .1) { M.tapShoot(r() < .5 ? -1 : 1); return; } const good = (x, y) => (y > 26 ? HockeyAI.xg(x, y) : 0) + 0.02 + clamp((y + 90) / 180, 0, 1) * 0.05, here = good(c.x, y);
  for (const m of T.sk) { if (m === c || y > 25 && m.y < 27 || m.y > 25 && y < 25) continue; let free = 99; for (const o of M.teams[1].sk) free = Math.min(free, hyp(o.x - m.x, o.y - m.y)); const v = lane(M, T, m) ** 2 * good(m.x, m.y) * clamp(.6 + free * .04, .6, 1); if (v > bv) { bv = v; best = m; } }
  if (best && bv > here * 1.15) { M.tapPass(best.x, best.y); if (how === 'one' ? best.y > 50 : best.y > 55 && HockeyAI.xg(best.x, best.y) > .1) M.tapShoot(0); }
}
// how near the straight line from a to b comes to X, Y, when, and how high the blade is then. A point of the track: time, x, y, height
const seg = (a, b, X, Y) => { const ux = b[1] - a[1], uy = b[2] - a[2], l2 = ux * ux + uy * uy, f = l2 ? clamp(((X - a[1]) * ux + (Y - a[2]) * uy) / l2, 0, 1) : 0; return [hyp(a[1] + ux * f - X, a[2] + uy * f - Y), a[0] + (b[0] - a[0]) * f, a[3] + (b[3] - a[3]) * f]; };
const A = {}, put = (k, v) => (A[k] = A[k] || []).push(v), all = [];
for (let g = 0; g < N; g++) {
  const M = new H.Match({ teams: g % 2 ? HockeyTeams : [HockeyTeams[1], HockeyTeams[0]], seed: S0 + g, user: 0, level: LV, auto: true }), V = { rigs: new Map(), gear: () => ({}), feet: new Map() }, tr = new Map(); let who = null, nx = 0, k = 0, pend = [];
  const near = (Q, L, from) => { for (let i = 1; i < L.length; i++) if (L[i][0] > from) { const [d, t, z] = seg(L[i - 1], L[i], Q.x, Q.y); if (d < Q.d) { Q.d = d; Q.at = t - Q.t; Q.z = z; } } };
  while (M.state !== 'over' && M.period < 4) {
    const px = M.puck.x + M.puck.vx / 120, py = M.puck.y + M.puck.vy / 120; /* where it would be after this step, had nobody shot */ M.step(1 / 120); let cut = false; for (const e of M.ev) if (e.k === 'setup' || e.k === 'change') cut = true; if (cut) { V.rigs.clear(); tr.clear(); pend = []; }
    if (++k % 2 === 0) for (const p of M.players) if (p.pos !== 'G') { const q = HockeyBody.pose(V, p, M, 1 / 60), L = tr.get(p) || []; L.push([M.t, p.x + q.bx, p.y + q.by, q.z]); if (L.length > 30) L.shift(); tr.set(p, L); }
    for (const e of M.ev) if (e.k === 'shot' && !M.phase && !M.solo) { const p = e.p, pk = M.puck, L = tr.get(p) || [], back = [pk.x - pk.vx / 120, pk.y - pk.vy / 120], left = hyp(back[0] - px, back[1] - py) < hyp(pk.x - px, pk.y - py) ? back : [pk.x, pk.y], /* a shot off the stick has moved in this step already, one hit first time has not */ Q = { p, t: M.t, x: left[0], y: left[1], d: 99, at: 0, z: 0, g: S0 + g, kind: (e.one ? 'one-timer' : e.slap ? 'slap shot' : 'wrist shot') + (p.T.person ? ', person' : ', computer'), last: L.length ? L[L.length - 1][0] : 0 };
      near(Q, L, M.t - 0.25); pend.push(Q); }
    for (const Q of pend) if (M.t - Q.t >= 0.15) { near(Q, tr.get(Q.p) || [], Q.last - 1 / 120); put(Q.kind + ': nearest the blade comes, ft', Q.d); put(Q.kind + ': blade off the ice then, ft', 0.05 + Math.max(0, Q.z) ** 2 * 3.5); all.push(Q); Q.done = true; } pend = pend.filter(Q => !Q.done);
    M.ev.length = 0; const c = M.puck.c; if (M.state !== 'play' || M.phase) { who = null; continue; } if (!c || c.team || c.wind > 0) { if (!c || c.team) who = null; continue; }
    if (who !== c) { who = c; nx = M.t + .45 + r() * .5; } if (M.t < nx) continue; nx = M.t + .3; tap(M, c, HOW);
  }
}
console.log(`${N} games on level ${LV}, ${HOW}. How many, then one in ten below / half below / nine in ten below`);
for (const k of Object.keys(A).sort()) { const L = A[k].slice().sort((a, b) => a - b), pc = q => L[Math.min(L.length - 1, Math.floor(L.length * q))]; console.log('  ' + k.padEnd(58), String(L.length).padStart(5), ' ', [0.1, 0.5, 0.9].map(q => pc(q).toFixed(2)).join(' / '), k.includes('nearest') ? `  over 1 ft ${(100 * L.filter(v => v > 1).length / L.length).toFixed(0)}%, over 2 ft ${(100 * L.filter(v => v > 2).length / L.length).toFixed(0)}%` : ''); }
if (process.env.SHOW) for (const Q of all.filter(Q => Q.kind.startsWith('one')).sort((a, b) => b.d - a.d).slice(0, 12)) console.log('  game', Q.g, 'at', Q.t.toFixed(2), 's,', Q.kind + ',', Q.p.a.num, Q.p.a.name + ':', Q.d.toFixed(1), 'ft');
