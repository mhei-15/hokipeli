// Does the stick touch the puck when it shoots? For every shot of whole games: the nearest the blade, as it is drawn in 3D from heel to toe, comes to the place the puck leaves from, in the quarter second before
// and the 0.15 s after, when that is, and how high the blade is then. From the middle of the puck to the line of the blade, flat on the ice. The blade of a wrist shot goes through the place (0.05 ft),
// about 0.02 s before the puck leaves. A one-timer is hit as the pass arrives, and its blade goes by the clip.
// The distance in the moment it leaves, or in the pictures just before, is no yardstick: the blade of a wrist shot is a foot ahead of the puck by then, which is still carried, and nobody sees that
// node test/touch.js <games> <first seed> [level] [ord|eye|one]: the person is one of those of test/tricks.js; one hits every pass in front of the net first time. GAME=<folder>: another copy of the game, of 30 Dec 2026 or later, as it needs the blade solve() lays since then. SHOW=1: the worst one-timers, with game and time
// RAW=1 in front: as JSON, and node test/touch.js sum <files> adds up runs made side by side, each of an even number of games, as the two teams change ends by their place in a run
// node test/touch.js rules: a hundred power plays, the person's and the computer's: is the blade of every one-timer at the puck when it leaves, on the ice, and does the chest not whip round before it? Says good or bad
// Without rules it only measures. Men are drawn 1.75 times life size and the puck where it is, so a foot here is a foot on the ice as it is seen, the height of the blade too. The blade is followed 60 times a second, and between two of those along straight lines
'use strict';
const path = require('path'), fs = require('fs'), W = process.argv, CS = 1.75, N = +W[2] || 20, S0 = +W[3] || 1, LV = +(W[4] || 1), HOW = W[5] || 'one', hyp = Math.hypot;
globalThis.window = globalThis; const D = path.resolve(process.env.GAME || path.join(__dirname, '..'), 'js'); for (const f of ['engine', 'spots', 'plays', 'ai', 'teams', 'solo', 'target', 'body']) require(path.join(D, f + '.js'));
const H = Hockey, { clamp } = H; let sd = 1; const r = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
const lane = (M, T, m) => HockeyAI.lane(M, T, M.puck.x, M.puck.y, m.x, m.y, 65);
// the persons of tricks.js
function tap(M, c, how) {
  const T = M.teams[0], y = c.y, l = hyp(c.x, 89 - y); let best = null, bv = -9; if (c.pos === 'G') { const m = T.sk.reduce((a, b) => lane(M, T, b) > lane(M, T, a) ? b : a); M.tapPass(m.x, m.y); return; }
  if (how === 'ord') { for (const m of T.sk) if (m !== c) { const v = lane(M, T, m) * 1.2 + (m.y - y) * .022 + r() * .5 - (y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } } if (y > 30 && y < 86 && l < 42 && r() < (l < 30 ? .65 : .3)) M.tapShoot(r() < .5 ? 0 : r() < .5 ? -1 : 1); else if (r() < .6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && r() < .35) M.tapShoot(0); } return; }
  if (y > 30 && y < 86 && HockeyAI.xg(c.x, y) > .1) { M.tapShoot(r() < .5 ? -1 : 1); return; } const good = (x, y) => (y > 26 ? HockeyAI.xg(x, y) : 0) + 0.02 + clamp((y + 90) / 180, 0, 1) * 0.05, here = good(c.x, y);
  for (const m of T.sk) { if (m === c || y > 25 && m.y < 27 || m.y > 25 && y < 25) continue; let free = 99; for (const o of M.teams[1].sk) free = Math.min(free, hyp(o.x - m.x, o.y - m.y)); const v = lane(M, T, m) ** 2 * good(m.x, m.y) * clamp(.6 + free * .04, .6, 1); if (v > bv) { bv = v; best = m; } }
  if (best && bv > here * 1.15) { M.tapPass(best.x, best.y); if (how === 'one' ? best.y > 50 : best.y > 55 && HockeyAI.xg(best.x, best.y) > .1) M.tapShoot(0); }
}
// The blade as solve() in js/body.js lays it and js/3d/model.js sculpts it: from the heel along foot.x to the toe, 0.96 ft of his own, in feet on the ice; and how high its lower edge is
function blade(p, q) { const S = HockeyBody.solve(q, CS), h = S.foot.heel, x = S.foot.x; return [p.x + CS * h[0], p.y + CS * h[1], p.x + CS * (h[0] + x[0] * 0.96), p.y + CS * (h[1] + x[1] * 0.96), CS * Math.max(0, S.bl[2] - 0.05)]; }
// from a point to the blade b: heel x, y, toe x, y
const off = (b, X, Y) => { const ux = b[2] - b[0], uy = b[3] - b[1], l2 = ux * ux + uy * uy, f = l2 ? clamp(((X - b[0]) * ux + (Y - b[1]) * uy) / l2, 0, 1) : 0; return hyp(b[0] + ux * f - X, b[1] + uy * f - Y); }, mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
const A = {}, put = (k, v) => (A[k] = A[k] || []).push(Math.round(v * 1000) / 1000), all = [];
if (W[2] === 'sum') { for (const f of W.slice(3)) { const z = JSON.parse(fs.readFileSync(f, 'utf8').trim().split('\n').pop()); for (const k in z) A[k] = (A[k] || []).concat(z[k]); } show('added up'); process.exit(); }
if (W[2] === 'rules') { rules(); process.exit(process.exitCode); }
for (let g = 0; g < N; g++) { const M = new H.Match({ teams: g % 2 ? HockeyTeams : [HockeyTeams[1], HockeyTeams[0]], seed: S0 + g, user: 0, level: LV, auto: true }), see = follow(M, g, HOW); while (M.state !== 'over' && M.period < 4) { M.step(1 / 120); see(); } }
if (process.env.RAW) console.log(JSON.stringify(A)); else show(`${N} games on level ${LV}, ${HOW}`);
// to be called after every step: follows every blade and every shot of the match, and taps for the person
function follow(M, g, HOW) {
  const V = { rigs: new Map(), gear: () => ({}), feet: new Map() }, tr = new Map(); let who = null, nx = 0, k = 0, pend = []; sd = (S0 + g) * 7919; // the person's dice by the game, so that runs in parts add up to one whole
  // a point of the track: time and the blade. ever() looks at the blade four times between two pictures
  const ever = (Q, L, from) => { for (let i = 1; i < L.length; i++) if (L[i].t > from) for (let j = 1; j <= 4; j++) { const d = off(mix(L[i - 1].b, L[i].b, j / 4), Q.x, Q.y); if (d < Q.ever) { Q.ever = d; Q.at = L[i - 1].t + (L[i].t - L[i - 1].t) * j / 4 - Q.t; Q.z = mix(L[i - 1].b, L[i].b, j / 4)[4]; } } };
  return () => {
    if (M.ev.some(e => e.k === 'setup')) { V.rigs.clear(); tr.clear(); pend = []; }
    if (++k % 2 === 0) for (const p of M.players) if (p.pos !== 'G') { const q = HockeyBody.pose(V, p, M, 1 / 60), L = tr.get(p) || []; L.push({ t: M.t, b: blade(p, q), T: q.T }); if (L.length > 30) L.shift(); tr.set(p, L); }
    for (const e of M.ev) if (e.k === 'shot' && !M.phase && !M.solo) { const p = e.p, pk = M.puck, L = tr.get(p) || [], /* a shot off the stick has moved in this step already, one hit first time has not */ at = e.one ? [pk.x, pk.y] : [pk.x - pk.vx / 120, pk.y - pk.vy / 120], Q = { p, t: M.t, x: at[0], y: at[1], ever: 99, at: 0, z: 0, g: S0 + g, kind: (e.one ? 'one-timer' : e.slap ? 'slap shot' : 'wrist shot') + (p.T.person ? ', person' : ', computer'), last: L.length ? L[L.length - 1].t : 0 };
      ever(Q, L, M.t - 0.25); pend.push(Q); if (e.one) { let c = 0, lo = 0, hi = 0; for (let i = 1; i < L.length; i++) if (L[i - 1].t > M.t - 0.45) { c += H.angDiff(L[i].T, L[i - 1].T); lo = Math.min(lo, c); hi = Math.max(hi, c); } put(Q.kind + ': the chest turns in the 0.45 s before, degrees', (hi - lo) * 180 / Math.PI); } }
    for (const Q of pend) if (M.t - Q.t >= 0.15) { ever(Q, tr.get(Q.p) || [], Q.last - 1 / 120); if (Q.ever < 99) { put(Q.kind + ': nearest the blade comes, ft', Q.ever); put(Q.kind + ': when, s', Q.at); put(Q.kind + ': blade off the ice then, ft', Q.z); all.push(Q); } Q.done = true; } pend = pend.filter(Q => !Q.done);
    M.ev.length = 0; const c = M.puck.c; if (M.state !== 'play' || M.phase) { who = null; return; } if (!c || c.team || c.wind > 0) { if (!c || c.team) who = null; return; }
    if (who !== c) { who = c; nx = M.t + .45 + r() * .5; } if (M.t < nx) return; nx = M.t + .3; tap(M, c, HOW);
  };
}
function rules() {
  // a man in the box, first theirs, then the person's
  for (const up of [0, 1]) for (let g = 0; g < 9; g++) { const M = new H.Match({ teams: HockeyTeams, seed: 700 + g, user: 0, level: 1, solos: false, fouls: 0, auto: true }), T = M.teams[up], O = M.teams[1 - up], see = follow(M, 700 + g, 'one');
    for (let k = 0; k < 6; k++) { M.clock = 1e5; M.period = 2; O.box = [{ a: O.def.lines[O.def.lines.length - 1][0], kind: '', t: M.minor }]; for (const S of M.teams) { S.score = 0; for (const p of S.all) p.shT = 0; } M.why = ''; M.offender = -1; M.ev.length = 0; M.setupFaceoff((k % 2 ? 1 : -1) * 22, 69 * T.dir); let n = 0, over = 0; while (n++ < 120 * 40 && over < 24) { M.step(1 / 120); if (over || M.ev.some(e => e.k === 'goal' || e.k === 'release')) over++; /* a little longer, or the shot it was would not count */ see(); } } }
  // a little wider than what was agreed for hundreds of them (0.3 ft off the ice and 90 degrees), as there are only some twenty to fifty here
  let bad = 0; const ok = (say, good, more) => { if (!good) { bad++; process.exitCode = 1; } console.log((good ? 'ok   ' : 'BAD  ') + say + ': ' + more); }, pc = (L, q) => L.slice().sort((a, b) => a - b)[Math.min(L.length - 1, L.length * q | 0)];
  for (const who of ['person', 'computer']) { const L = k => A['one-timer, ' + who + k] || [], near = L(': nearest the blade comes, ft'), when = L(': when, s'), n = near.length; ok(who + ', enough one-timers to say', n >= 12, n);
    if (!n) continue; ok(who + ', the blade is at the puck', pc(near, .9) <= 0.5 && pc(near, 1) <= 1.5, `within ${pc(near, .9).toFixed(2)} ft in nine of ten, ${pc(near, 1).toFixed(2)} at worst`); ok(who + ', as it leaves', pc(when, .1) >= -0.05 && pc(when, .9) <= 0.03, `${pc(when, .1).toFixed(3)} to ${pc(when, .9).toFixed(3)} s`);
    const z = pc(L(': blade off the ice then, ft'), .9), t = pc(L(': the chest turns in the 0.45 s before, degrees'), .9); ok(who + ', and on the ice', z <= 0.35, `${z.toFixed(2)} ft up in nine of ten`); ok(who + ', the chest does not whip round', t <= 100, `${t.toFixed(0)} degrees in nine of ten`); }
  console.log(bad ? bad + ' wrong' : 'all fine');
}
function show(what) {
  console.log(what + '. How many, then one in ten below / half below / nine in ten below, and the worst');
  for (const k of Object.keys(A).sort()) { const L = A[k].slice().sort((a, b) => a - b), pc = q => L[Math.min(L.length - 1, Math.floor(L.length * q))], over = v => `over ${v} ft ${(100 * L.filter(x => x > v).length / L.length).toFixed(0)}%`; console.log('  ' + k.padEnd(52), String(L.length).padStart(5), ' ', [0.1, 0.5, 0.9].map(q => pc(q).toFixed(2)).join(' / '), ' worst', L[L.length - 1].toFixed(2), /nearest the blade comes, ft$/.test(k) ? '  ' + [0.5, 1, 2].map(over).join(', ') : ''); }
  if (process.env.SHOW) for (const Q of all.filter(Q => Q.kind.startsWith('one')).sort((a, b) => b.ever - a.ever).slice(0, 12)) console.log('  game', Q.g, 'at', Q.t.toFixed(2), 's,', Q.kind + ',', Q.p.a.num, Q.p.a.name + ':', Q.ever.toFixed(1), 'ft');
}
