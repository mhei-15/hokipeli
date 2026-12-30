// Does the stick touch the puck when it shoots? For every shot of whole games, two numbers, both from the puck to the blade as it is drawn in 3D, from heel to toe:
// "as it leaves": the nearest the puck is to the blade in one of the pictures of the last 0.07 s before it leaves, or at the moment itself. That is what is seen.
// "ever": the nearest the blade comes to the place the puck leaves from, in the quarter second before and the 0.15 s after, and when. Kinder: a stick that swings through that place too early or too late still counts.
// A wrist shot has the puck on the blade. A one-timer is hit as the pass arrives, and its blade goes by the clip.
// node test/touch.js <games> <first seed> [level] [ord|eye|one]: the person is one of those of test/tricks.js; one hits every pass in front of the net first time. GAME=<folder>: another copy of the game. SHOW=1: the worst one-timers, with game and time
// RAW=1 in front: as JSON, and node test/touch.js sum <files> adds up runs made side by side
// It only measures. Men are drawn 1.75 times life size and the puck where it is, so a foot here is a foot on the ice as it is seen, the height of the blade too. The blade is followed 60 times a second, and between two of those along straight lines
'use strict';
const path = require('path'), fs = require('fs'), W = process.argv, CS = 1.75, N = +W[2] || 20, S0 = +W[3] || 1, LV = +(W[4] || 1), HOW = W[5] || 'one', hyp = Math.hypot;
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
// The blade as js/3d/model.js lays it (joints()): from the heel, a little up the shaft from the point pose() works out, to the toe, in feet on the ice
const unit = v => { const l = hyp(...v) || 1; return v.map(x => x / l); };
function blade(p, q) { const S = HockeyBody.solve(q, CS), d = unit([0, 1, 2].map(i => S.bl[i] - S.hand[i])), f = unit([d[0], d[1], 0]), a = -q.hs * 0.42, X = [f[0] * Math.cos(a) - f[1] * Math.sin(a), f[0] * Math.sin(a) + f[1] * Math.cos(a)], h = [S.bl[0] - d[0] * 0.2, S.bl[1] - d[1] * 0.2]; return [p.x + CS * (h[0] - X[0] * 0.06), p.y + CS * (h[1] - X[1] * 0.06), p.x + CS * (h[0] + X[0] * 0.96), p.y + CS * (h[1] + X[1] * 0.96), CS * S.bl[2]]; }
// from a point to the blade b: heel x, y, toe x, y
const off = (b, X, Y) => { const ux = b[2] - b[0], uy = b[3] - b[1], l2 = ux * ux + uy * uy, f = l2 ? clamp(((X - b[0]) * ux + (Y - b[1]) * uy) / l2, 0, 1) : 0; return hyp(b[0] + ux * f - X, b[1] + uy * f - Y); }, mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
const A = {}, put = (k, v) => (A[k] = A[k] || []).push(Math.round(v * 1000) / 1000), all = [];
if (W[2] === 'sum') { for (const f of W.slice(3)) { const z = JSON.parse(fs.readFileSync(f, 'utf8').trim().split('\n').pop()); for (const k in z) A[k] = (A[k] || []).concat(z[k]); } show('added up'); process.exit(); }
for (let g = 0; g < N; g++) {
  const M = new H.Match({ teams: g % 2 ? HockeyTeams : [HockeyTeams[1], HockeyTeams[0]], seed: S0 + g, user: 0, level: LV, auto: true }), V = { rigs: new Map(), gear: () => ({}), feet: new Map() }, tr = new Map(); let who = null, nx = 0, k = 0, pend = [];
  // a point of the track: time, the blade, the puck then. ever() looks at the blade four times between two pictures
  const ever = (Q, L, from) => { for (let i = 1; i < L.length; i++) if (L[i].t > from) for (let j = 1; j <= 4; j++) { const d = off(mix(L[i - 1].b, L[i].b, j / 4), Q.x, Q.y); if (d < Q.ever) { Q.ever = d; Q.at = L[i - 1].t + (L[i].t - L[i - 1].t) * j / 4 - Q.t; } } };
  while (M.state !== 'over' && M.period < 4) {
    M.step(1 / 120); if (M.ev.some(e => e.k === 'setup')) { V.rigs.clear(); tr.clear(); pend = []; }
    if (++k % 2 === 0) for (const p of M.players) if (p.pos !== 'G') { const q = HockeyBody.pose(V, p, M, 1 / 60), L = tr.get(p) || []; L.push({ t: M.t, b: blade(p, q), x: M.puck.x, y: M.puck.y }); if (L.length > 30) L.shift(); tr.set(p, L); }
    for (const e of M.ev) if (e.k === 'shot' && !M.phase && !M.solo) { const p = e.p, pk = M.puck, L = tr.get(p) || [], /* a shot off the stick has moved in this step already, one hit first time has not */ at = e.one ? [pk.x, pk.y] : [pk.x - pk.vx / 120, pk.y - pk.vy / 120], Q = { p, t: M.t, x: at[0], y: at[1], ever: 99, at: 0, seen: 99, g: S0 + g, kind: (e.one ? 'one-timer' : e.slap ? 'slap shot' : 'wrist shot') + (p.T.person ? ', person' : ', computer'), last: L.length ? L[L.length - 1].t : 0 };
      for (const f of L) if (f.t >= M.t - 0.07 && f.t < M.t) Q.seen = Math.min(Q.seen, off(f.b, f.x, f.y)); ever(Q, L, M.t - 0.25); pend.push(Q); }
    for (const Q of pend) if (M.t - Q.t >= 0.15) { const L = tr.get(Q.p) || [], i = L.findIndex(f => f.t >= Q.t); if (i > 0) { const b = mix(L[i - 1].b, L[i].b, (Q.t - L[i - 1].t) / (L[i].t - L[i - 1].t)); Q.seen = Math.min(Q.seen, off(b, Q.x, Q.y)); Q.z = b[4]; } ever(Q, L, Q.last - 1 / 120);
      if (Q.seen < 99) { put(Q.kind + ': as it leaves, ft', Q.seen); put(Q.kind + ': ever, ft', Q.ever); put(Q.kind + ': ever, when, s', Q.at); put(Q.kind + ': blade off the ice as it leaves, ft', Q.z || 0); all.push(Q); } Q.done = true; } pend = pend.filter(Q => !Q.done);
    M.ev.length = 0; const c = M.puck.c; if (M.state !== 'play' || M.phase) { who = null; continue; } if (!c || c.team || c.wind > 0) { if (!c || c.team) who = null; continue; }
    if (who !== c) { who = c; nx = M.t + .45 + r() * .5; } if (M.t < nx) continue; nx = M.t + .3; tap(M, c, HOW);
  }
}
if (process.env.RAW) console.log(JSON.stringify(A)); else show(`${N} games on level ${LV}, ${HOW}`);
function show(what) {
  console.log(what + '. How many, then one in ten below / half below / nine in ten below, and the worst');
  for (const k of Object.keys(A).sort()) { const L = A[k].slice().sort((a, b) => a - b), pc = q => L[Math.min(L.length - 1, Math.floor(L.length * q))], over = v => `over ${v} ft ${(100 * L.filter(x => x > v).length / L.length).toFixed(0)}%`; console.log('  ' + k.padEnd(52), String(L.length).padStart(5), ' ', [0.1, 0.5, 0.9].map(q => pc(q).toFixed(2)).join(' / '), ' worst', L[L.length - 1].toFixed(2), /^[^:]*: (as it leaves|ever), ft$/.test(k) ? '  ' + [0.5, 1, 2].map(over).join(', ') : ''); }
  if (process.env.SHOW) for (const Q of all.filter(Q => Q.kind.startsWith('one')).sort((a, b) => b.seen - a.seen).slice(0, 12)) console.log('  game', Q.g, 'at', Q.t.toFixed(2), 's,', Q.kind + ',', Q.p.a.num, Q.p.a.name + ':', Q.seen.toFixed(1), 'ft');
}
