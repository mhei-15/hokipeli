// Who is behind the boards in 3D: both benches with a coach behind each, the penalty boxes with the timekeepers between them, and everybody on his way in or out. In the match a man at
// the bench turns into the next one from one step to the next, and somebody whose penalty is over stands on the ice at once. Here that is told as it would be seen: one climbs over the
// boards and sits down, the other has been sitting on them and lets himself down on the ice, and out of the box somebody skates through the door.
// Only drawn. It reads the match, which knows nothing of it, and keeps what it remembers by itself, one memory for each match, so that a replay does not disturb the game. Everything
// goes by the clock of the match: a slowed replay shows it slowly, a pause stands still. Where they stand is worked out for whichever side the benches are on (Arena3D: PITS)
(function (root) {
'use strict';
const { RINK, angDiff, clamp, lerp, hyp } = root.Hockey, { B, HEAD, BONES, joints, skin, keeper, tools } = root.Skater3D, { solve } = root.HockeyBody, { nets, smin, smax, ell, box, cone, sm, add, unit, cross, frame, face } = tools, TAU = Math.PI * 2;
const smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, rot = (a, x, y) => { const c = Math.cos(a), n = Math.sin(a); return [x * c - y * n, x * n + y * c]; };
// SMALL: how large they are behind the boards beside those on the ice, who are drawn larger than life; on the way over them a man grows or shrinks. RAIL: the top of the boards. SEAT: how high they sit.
// OUT: how far out from the boards the middle of a man is: sitting, standing at the boards, sitting on them. GAP: from one on the bench to the next, at most, FIRST: the first of them, so far from centre ice
const SMALL = 0.85, RAIL = 3.55, SEAT = 2.74, FLOOR = 0.5, OUT = { sit: 5.1, stand: 1.75, perch: 0.2, box: 4.5, gate: 2.3, coach: 7.7, clock: 3.7 }, GAP = 2.75, FIRST = 2.9, LAST = 28;
// Seconds. UP: from the bench to the boards, on: on to them, HOP: from there to the ice, over: how much longer for whoever has not been ready, OFF: the goer to the boards, on to them, over them, and sitting down, turn: so much longer until he looks the way the match has him look, which at first is that of the man who has gone off.
// SOON: his mate is so near, in feet, that the next one gets on to the boards. LEAVE: so long before a penalty is over he stands at the door, OPEN: and it opens
const TIME = { up: 0.55, on: 0.35, hop: 0.34, over: 0.12, off: [0.16, 0.3, 0.28, 0.6], out: 0.42, turn: 0.28 }, SOON = 17, LEAVE = 1.5, OPEN = 0.35, SHUT = 0.8;
const POS = ['LW', 'C', 'RW', 'LD', 'RD'];

// ---------- poses ----------
// A pose as pose() in body.js gives it, but in the frame of whoever takes it: x ahead, y to his left, turned by nothing. ft: left and right foot: ahead, to the left, up, toe down, turned out. The blade: bl, and z as in body.js
const P = (hs, { hip, tip, side = 0, ft, hand, free, one = 1, bl, z = 0, head = 0, nod = 0.1 }) => { const u = unit([Math.sin(tip), side, Math.cos(tip)]), s = unit(add([0, 1, 0], u, -u[1])); return { hs, hip, u, s, f: cross(s, u), neck: add(hip, u, 1.62), T: 0, py: 0, head, nod, ft: ft.map(f => [0, 0, f[4] || 0, f[2], f[3] || 0, f[0], f[1]]), hand, free, one, grip: 1.75, bl, z, poles: null, lie: 0 }; };
const POSE = {
  // on the bench, his stick between his knees; everybody a little differently, by h: 0 to 1
  sit: (hs, h, look, nod) => P(hs, { hip: [0, 0, 1.72], tip: 0.2 + 0.42 * h, side: 0.1 * (h * 7 % 1 - 0.5), ft: [[1.5 + 0.2 * (h * 5 % 1), 0.42, 0], [1.42 + 0.25 * (h * 3 % 1), -0.42, 0]], hand: [1.3, -hs * 0.22, 2.72], free: h > 0.55 ? [1.35, hs * 0.05, 2.3] : [1.15, hs * 0.5, 2.1], one: 1, bl: [2.35, hs * 0.2], head: look, nod }),
  keeper: (hs, h, look, nod) => P(hs, { hip: [0, 0, 1.75], tip: 0.3, ft: [[1.6, 0.62, 0, 0, 0.2], [1.6, -0.62, 0, 0, -0.2]], hand: [1.2, -0.72, 2.2], free: [1.2, 0.72, 2.2], bl: [2.3, 0], head: look, nod }),
  // on his feet at the boards, the stick over them; and on them, his legs over the ice
  stand: (hs, h, look, nod) => P(hs, { hip: [-0.05, 0, 2.86], tip: 0.42, ft: [[0.1, 0.4, 0], [-0.1, -0.4, 0]], hand: [0.85, -hs * 0.45, 2.75], free: [0.98, hs * 0.55, 2.28], bl: [2.9, hs * 0.3], z: 0.82, head: look, nod }),
  swing: (hs, h, look, nod) => P(hs, { hip: [0, 0, 2.6], tip: 0.3, ft: [[1.0, 0.42, 1.95, -0.2], [0.55, -0.42, 1.75, 0.1]], hand: [0.7, -hs * 0.75, 2.7], free: [-0.1, hs * 0.9, 2.05], bl: [2.7, -hs * 0.2], z: 0.75, head: look, nod }),
  perch: (hs, h, look, nod) => P(hs, { hip: [0, 0, 2.0], tip: 0.34, ft: [[1.22, 0.38, 0.12, 0.1], [1.3, -0.36, 0, 0.05]], hand: [0.95, -hs * 0.5, 2.35], free: [-0.12, hs * 0.86, 1.95], bl: [2.95, hs * 0.35], z: 0.2, head: look, nod }),
  // the way back: hands on the boards, over them on his belly, one leg first, and down behind them
  grab: (hs, h, look, nod) => P(hs, { hip: [-0.35, 0, 2.55], tip: 0.72, ft: [[0.1, 0.45, 0], [-0.75, -0.4, 0.1, 0.4]], hand: [0.95, -hs * 0.7, 2.6], free: [1.0, hs * 0.7, 2.3], bl: [2.3, -hs * 1.2], z: 0.85, head: 0, nod }),
  vault: (hs, h, look, nod) => P(hs, { hip: [0, 0, 2.7], tip: 0.95, ft: [[0.35, 0.62, 1.85, 0.1], [-1.25, -0.42, 2.0, 0.9]], hand: [0.62, -hs * 0.72, 2.15], free: [0.62, hs * 0.72, 1.92], bl: [2.3, -hs * 1.3], z: 0.8, head: 0, nod }),
  land: (hs, h, look, nod) => P(hs, { hip: [-0.1, 0, 2.55], tip: 0.6, ft: [[0.35, 0.42, 0], [-0.45, -0.4, 0.25, 0.4]], hand: [0.8, -hs * 0.6, 2.7], free: [0.7, hs * 0.85, 2.6], bl: [2.4, -hs * 0.5], z: 0.7, head: 0, nod }),
  // at the door of the penalty box, about to go
  wait: (hs, h, look, nod) => P(hs, { hip: [-0.4, 0, 2.68], tip: 0.55, ft: [[0.2, 0.42, 0], [-0.15, -0.42, 0]], hand: [0.75, -hs * 0.62, 2.85], free: [0.9, hs * 0.4, 2.35], one: 0, bl: [1.3, hs * 0.8], z: 0.05, head: look, nod }),
  // in a suit: arms crossed behind the bench, or at a table
  coach: (hs, h, look, nod) => P(hs, { hip: [0, 0, 3.3], tip: 0.05, side: 0.05 * (h - 0.5), ft: [[0.02, 0.36, 0, 0, 0.2], [-0.02, -0.36, 0, 0, -0.2]], hand: [0.62, hs * 0.22, 4.1], free: [0.66, -hs * 0.24, 4.3], bl: [2, 0], z: 0.8, head: look, nod }),
  clock: (hs, h, look, nod) => P(hs, { hip: [0, 0, 1.75], tip: 0.24, ft: [[1.3, 0.3, 0], [1.3, -0.3, 0]], hand: [1.35, -hs * 0.45, 2.75], free: [1.35, hs * 0.4, 2.75], bl: [2, 0], z: 0.8, head: look, nod })
};
// from the rink to his own frame, h being the way he looks there, and back. In between two poses are mixed point by point, and body.js finds knees and elbows for what comes out
const turned = (q, a, h) => { const v = w => w && [...rot(a, w[0], w[1]), w[2]]; return Object.assign({}, q, { hip: v(q.hip), u: v(q.u), s: v(q.s), f: v(q.f), neck: v(q.neck), hand: v(q.hand), free: v(q.free), poles: q.poles && q.poles.map(v), T: q.T + a, py: q.py + a, head: q.head + a, ft: q.ft.map(f => { const w = rot(a, f[5], f[6]); return [0, 0, f[2] + a, f[3], f[4], w[0], w[1]]; }), bl: rot(a, q.bl[0], q.bl[1]) }); };
const local = (q, h, cs) => { const o = turned(Object.assign({}, q, { bl: [q.bx / cs, q.by / cs] }), -h); for (const k of ['T', 'py', 'head']) o[k] = angDiff(o[k], 0); for (const f of o.ft) f[2] = angDiff(f[2], 0); return o; };
const mixed = (a, b, e) => { if (e <= 0) return a; if (e >= 1) return b; const n = k => lerp(a[k] || 0, b[k] || 0, e), v = k => a[k].map((x, i) => lerp(x, b[k][i], e)), u = unit(v('u')), s0 = v('s'), s = unit(add(s0, u, -(s0[0] * u[0] + s0[1] * u[1] + s0[2] * u[2]))), hip = v('hip'); return { hs: b.hs, hip, u, s, f: cross(s, u), neck: add(hip, u, 1.62), T: n('T'), py: n('py'), head: n('head'), nod: n('nod'), ft: a.ft.map((f, i) => f.map((x, j) => lerp(x, b.ft[i][j], e))), hand: v('hand'), free: v('free'), one: n('one'), grip: n('grip'), bl: v('bl'), z: n('z'), poles: null, lie: 0 }; };
const REST = { yay: 0, snug: 0, hop: 0, hold: null, kn: 0, kx: [0, 0], fx: [0, 0] };
// the bones of somebody in pose q (his own frame) at x, y, z, looking the way h, k times life size. loose: he has no stick to hold
function bones(q, x, y, z, h, k, out, loose, G) {
  const w = Object.assign(turned(q, h), REST); w.bx = w.bl[0] * k; w.by = w.bl[1] * k; const J = joints(w, k, solve, !!loose); if (G) padded(J, h); skin(J, x, y, k, out); if (z) for (let i = 0; i < BONES; i++) out[i * 16 + 14] += z; return out;
}
// A goalie's pads, gloves and stick, on the joints of a skater
function padded(J, h) {
  const at = (x, y, z) => [...rot(h, x, y), z], ahead = at(1, 0, 0), leg = J.leg, arm = J.arm; J.keeper = true;
  J.leg = sd => { const L = leg(sd), x = unit(add(L.an, L.kn, -1)), z = unit(add(add(ahead, [0, 0, 1], 0.35), x, -(add(ahead, [0, 0, 1], 0.35).reduce((a, v, i) => a + v * x[i], 0)))); return Object.assign(L, { pad: frame(add(L.kn, z, 0.2), x, cross(z, x), z) }); };
  J.arm = sd => { const A = arm(sd); return Object.assign(A, { held: frame(A.hand, ahead, at(0, 1, 0), [0, 0, 1]) }); };
  const H = arm(-1).hand, d = unit([...rot(h, 0.35, 0.25), -1]), s = unit(cross([0, 0, 1], d)), o = add(H, d, 1.9); J.stick = { butt: o, mid: o, end: o, d, side: s, blade: frame(add(H, d, 2.0), unit([d[0], d[1], 0.02]), s, cross(unit([d[0], d[1], 0.02]), s)) };
}

// ---------- who is where ----------
class Bench {
  constructor(scene) { this.scene = scene; this.games = new WeakMap(); this.pool = new WeakMap(); this.staff = new Map(); }
  // everything anew: who is not on the ice sits down where he belongs. The next ones on sit nearest to where they will go over the boards
  seat(M, G) {
    G.on.clear(); G.hop.clear(); const phase = !!M.phase; // a penalty shot, or a turn of the shootout: each team has one skater in T.sk then, and the one who only stands by is in the picture of a replay as well
    for (const T of M.teams) {
      const S = G.of.get(T) || { gate: 0 }; G.of.set(T, S); S.off = []; S.up = new Map(); S.out = T.out; S.box = new Map(); S.gate = 0; S.last = -9; S.stood = null; S.stand = 0; const on = new Set(); for (const p of T.sk) { on.add(p.a); G.on.set(p, p.a); }
      T.box.forEach(b => { if (!on.has(b.a)) S.box.set(b.a, S.box.size); });
      const rows = [], L = T.def.lines, D = T.def.pairs, sit = []; if (!M.pucks) for (let r = 1; r <= Math.max(L.length, D.length); r++) for (const [R, at, o] of [[L, T.line, 0], [D, T.pair, 3]]) if (r <= R.length) R[(at + r) % R.length].forEach((a, i) => rows.push([a, o + i])); for (const [a, i] of rows) if (a && !on.has(a) && !S.box.has(a) && !sit.some(q => q[0] === a)) sit.push([a, i]);
      if (T.out === 2 && !phase && T.g && T.g.a) { sit.push([T.g.a, 2]); } S.goalie = T.g && T.g.a;
      S.n = sit.length + (T.out === 2 ? 0 : 1); S.gap = Math.min(GAP, (LAST - FIRST) / Math.max(1, S.n - 1)); S.seats = new Map(); for (const [a, i] of sit) S.seats.set(a, this.free(S, T, this.spot(T, i))); // one place more than men, for the goalie
    }
  }
  // Along the boards, as the match counts it but for a rink that is turned half round: where a man of that place in the line goes off (spot() in engine.js), and place n on the bench
  spot(T, i) { return -9 * T.dir + (i - 2) * 3.2 * -this.sx; }
  place(S, T, n) { return -T.dir * (FIRST + n * S.gap); }
  free(S, T, y) { const taken = new Set(S.seats.values()); let best = 0, bd = 1e9; for (let n = 0; n < S.n; n++) { const d = Math.abs(this.place(S, T, n) - y); if (!taken.has(n) && d < bd) { bd = d; best = n; } } return best; }

  // Once a frame, before anybody is drawn
  look(M, view) {
    this.sx = view.turned ? 1 : -1; let G = this.games.get(M); const t = M.t; if (!G) { this.games.set(M, G = { t, on: new Map(), of: new Map(), hop: new Map(), last: new Map(), state: '', fo: [0, 0] }); this.seat(M, G); } this.G = G;
    const dt = t - G.t, cut = M.state === 'faceoff' && (G.state !== 'faceoff' || !M.fo || G.fo[0] !== M.fo[0] || G.fo[1] !== M.fo[1]) || dt < -0.05 || dt > 2 || M.phase !== G.phase; G.t = t; let anew = cut; const live = M.state !== 'faceoff' && !M.phase;
    if (!anew) for (const T of M.teams) { const S = G.of.get(T); if (!S) { anew = true; break; }
      if (!live) { if (T.sk.some(p => G.on.has(p) && G.on.get(p) !== p.a)) anew = true; continue; }
      for (const p of T.sk) { const was = G.on.get(p); if (was === p.a) continue; if (was) this.change(M, G, S, T, p, was, view); else this.join(M, G, S, T, p, view); G.on.set(p, p.a); }
      if (T.out === 2 && S.out === 1) { S.seats.set(T.g.a, this.free(S, T, T.g.y)); S.off.push(this.goes(T, T.g, T.g.a, view)); } S.out = T.out; for (const p of G.on.keys()) if (p.T === T && !T.sk.includes(p)) G.on.delete(p); }
    if (anew) this.seat(M, G); G.state = M.state; G.fo = M.fo ? [M.fo[0], M.fo[1]] : [0, 0]; G.phase = M.phase; for (const T of M.teams) for (const p of T.sk) { let l = G.last.get(p); if (!l) G.last.set(p, l = {}); l.x = p.x; l.y = p.y; l.vx = p.vx; l.vy = p.vy; } if (!(dt > 0)) return; const d = Math.min(dt, 0.1);
    for (const T of M.teams) this.ready(M, G, G.of.get(T), T, d, view); for (const [p, h] of G.hop) { const k = M.puck.c === p ? 2 : 1; /* with the puck already: his stick has to get to it */ h.u = Math.min(1, h.u + d * k / h.T); h.w = Math.min(1, h.w + d * k / (h.T + TIME.turn)); if (h.w >= 1) G.hop.delete(p); }
  }
  // p has gone off, where was stood, and somebody else is he from now on
  change(M, G, S, T, p, was, view) {
    const up = S.up.get(p.a), y = up ? up.y : this.spot(T, POS.indexOf(p.pos)), n = S.seats.get(p.a); S.up.delete(p.a); S.seats.delete(p.a); S.off = S.off.filter(g => g.a !== p.a); if (!was) return;
    if (M.state === 'play' && Math.abs(p.x) > 30) { const g = this.goes(T, p, was, view, y, G.last.get(p)); S.off.push(g); G.hop.set(p, { a: p.a, s: up ? up.s : 0, y: up ? up.at : n === undefined ? y : this.place(S, T, n), u: 0, w: 0, T: TIME.hop + TIME.over * (2 - (up ? up.s : 0)) }); } // else nobody has seen how
    S.seats.set(was, n === undefined ? this.free(S, T, p.y) : n); if (view) { view.rigs.delete(p); }
  }
  // Somebody who leaves the ice, for as long as he is on his way. The pose he was in is the one he begins with
  // at: where he was last, as he is somewhere else already in the match
  goes(T, p, a, view, beside, at = p) {
    const q = p.pos === 'G' ? null : view.rigs.get(p), b = this.scene.bones.get(p), w = at.y >= beside ? 1 : -1, y0 = beside === undefined ? at.y : w * Math.max(w * beside + 2.8, w * at.y + 2.2) /* past the one who comes the other way */, e = -T.dir, y = e * clamp(y0 * e, 1.6, 28.5);
    return { a, t0: this.G.t, x: at.x, y: at.y, vx: clamp(at.vx, -20, 20), vy: clamp(at.vy, -20, 20), h: p.pos === 'G' ? p.face : q ? q.F : p.hip, q: q && local(q, q.F, this.cs || 1.75), was: p.pos === 'G' && b ? b.slice() : null, over: y, G: p.pos === 'G', p: { T, a, pos: p.pos, seed: p.seed } };
  }
  // Somebody is on the ice who was not: out of the penalty box, or for the goalie
  join(M, G, S, T, p, view) {
    view.rigs.delete(p); if (S.box.has(p.a)) { const e = S.stood === p.a ? smooth(S.stand) : 0, y = lerp(10.5 + S.box.get(p.a) * 2.5, 7, e) * T.dir; S.box.delete(p.a); S.last = M.t; G.hop.set(p, { a: p.a, box: true, e, y, s: e, u: 0, w: 0, T: this.gates() ? TIME.out : TIME.out + 0.1 }); S.stood = null; return; }
    if (!S.seats.has(p.a)) return; this.change(M, G, S, T, p, null); const up = S.was && S.was.a === p.a ? S.was : null; G.hop.set(p, { a: p.a, s: up ? up.s : 1, y: up ? up.at : p.y, u: 0, w: 0, T: TIME.hop + (up ? 0 : 0.1) });
  }
  gates() { return this.scene.arena.doors && this.scene.arena.doors.length > 0; }
  // Those who are about to go on get up; those who are not needed after all sit down again
  ready(M, G, S, T, dt, view) {
    const next = new Map(); if (M.state === 'play' && !M.phase) { for (const p of T.sk) if (p.sub && S.seats.has(p.sub)) { const y = this.spot(T, POS.indexOf(p.pos)); const near = hyp(this.sx * 40 - p.x, y - p.y) < SOON, u = S.up.get(p.sub), by = near ? u && u.by || (p.y > y ? -1.7 : 1.7) : 0; next.set(p.sub, { y: y + by, by, near }); } // by: he makes a little room for whoever comes
      if (T.out === 1) { const a = this.extra(T); if (a && S.seats.has(a)) { const y = -9 * T.dir; next.set(a, { y, near: hyp(this.sx * 40.5 - T.g.x, y - T.g.y) < SOON }); } } }
    S.off = S.off.filter(g => M.t - g.t0 < TIME.off.reduce((a, b) => a + b)); for (const g of S.off) next.delete(g.a); /* he has not even sat down yet */ for (const [a, n] of next) { if (!S.up.has(a)) S.up.set(a, { a, s: 0, at: this.place(S, T, S.seats.get(a)) }); Object.assign(S.up.get(a), n); }
    S.was = null; for (const [a, u] of S.up) {
      const go = next.has(a), home = this.place(S, T, S.seats.get(a)), y = go ? u.y : home, to = go ? u.near ? 2 : 1 : 0, far = Math.abs(y - u.at); // along the bench he goes on his feet, not on the boards
      u.at += clamp(y - u.at, -9 * dt, 9 * dt) * (u.s > 0.25 && u.s < 1.6 ? 1 : 0.3); if (to > u.s) { const stop = far > 1.5 ? Math.min(to, 1) : to; u.s = Math.max(u.s, Math.min(stop, u.s + dt / (u.s < 1 ? TIME.up : TIME.on))); } else u.s = Math.max(to, u.s - dt / (u.s <= 1 ? TIME.up : TIME.on)); if (!go && u.s <= 0 && far < 0.4) S.up.delete(a); if (T.out && go) S.was = u;
    }
    let open = M.t - S.last < SHUT; for (const b of T.box) if (b.t < LEAVE && S.box.has(b.a) && (!S.stood || S.stood === b.a)) { if (!S.stood) { S.stood = b.a; S.stand = 0; } if (b.t < OPEN && M.state === 'play') open = true; } if (S.stood) S.stand = Math.min(1, S.stand + dt / 0.8); S.gate = clamp(S.gate + (open ? 1 : -1) * dt / 0.28, 0, 1);
  }
  // who comes on for the goalie: join() in engine.js takes the same one
  extra(T) { const on = new Set(T.sk.map(q => q.a).concat(T.box.map(b => b.a))); return T.def.lines.flat().find(q => !on.has(q)); }

  // ---------- what is drawn ----------
  // The base of a man on his way from the bench (s 0) to standing (1) and on the boards (2): how far out, how high, and his pose
  track(s, k, hs, h, look, nod) {
    const sit = SEAT + 0.32 * k - 1.72 * k, on = RAIL + 0.3 * k - 2 * k, over = RAIL + 0.72 * k - 2.6 * k, K = [[0, OUT.sit, sit, 'sit'], [1, OUT.stand, FLOOR, 'stand'], [1.5, 0.75, over, 'swing'], [2, OUT.perch, on, 'perch']]; let i = 1; while (i < 3 && s > K[i][0]) i++; const A = K[i - 1], C = K[i], e = smooth((s - A[0]) / (C[0] - A[0])); return { o: lerp(A[1], C[1], e), z: lerp(A[2], C[2], e), q: mixed(POSE[A[3]](hs, h, look, nod), POSE[C[3]](hs, h, look, nod), e) };
  }
  // a man of the match on his way on to the ice: his joints q and where he is (x, y) as the match has it, k how large. Writes his bones and returns true, or false if he is there
  hop(p, q, x, y, cs, out) {
    const h = this.G.hop.get(p); if (!h || h.a !== p.a) return false; const k = cs * SMALL, hs = p.a.left ? 1 : -1, hp = own(p.a), u = h.u, inn = h.box ? this.sx < 0 ? Math.PI : 0 : this.sx < 0 ? 0 : Math.PI, X = o => (h.box ? -this.sx : this.sx) * (RINK.W + o), F = q.F, me = local(q, F, cs); let A, e;
    if (h.box && this.gates()) { e = smooth(lerp(0.1 * h.e, 1, u)); A = { o: lerp(OUT.box, OUT.gate, h.e), z: lerp(SEAT - 1.4 * k, FLOOR, h.e), y: h.y, q: mixed(POSE.sit(hs, hp, 0, 0.2), POSE.wait(hs, hp, 0, 0.1), h.e) }; }
    else { const s = h.s + (3 - h.s) * u; e = clamp(s - 2, 0, 1); e = e * (1.35 - 0.35 * e); A = this.track(Math.min(s, 2), k, hs, hp, 0, 0.15); A.y = h.y; }
    const w = lerp(k, cs, e), hold = Math.sin(e * Math.PI) * 0.35, way = h.d === undefined ? angDiff(F, inn) : h.d + angDiff(F - inn, h.d) /* the same way round as before */, head = inn + (h.d = way) * smooth(h.w); this.at = [lerp(X(A.o), x, e), lerp(A.y, y, h.box ? e : e * e)]; bones(mixed(A.q, me, e), this.at[0], this.at[1], lerp(A.z, 0, e) + hold * (1 - e), head, w, out); return true;
  }
  // somebody who has left the ice, t seconds after: along to the boards, over them, round and down
  gone(g, S, T, t, cs, out, look) {
    const [a, b, c, d] = TIME.off, k1 = cs * SMALL, hs = g.a.left ? 1 : -1, hp = own(g.a), X = o => this.sx * (RINK.W + o), way = this.sx < 0 ? Math.PI : 0, u = t < a ? t / a : t < a + b ? 1 + (t - a) / b : t < a + b + c ? 2 + (t - a - b) / c : 3 + Math.min(1, (t - a - b - c) / d), home = this.place(S, T, S.seats.has(g.a) ? S.seats.get(g.a) : 0);
    const over = RAIL + 0.85 * k1 - 2.7 * k1, sit = SEAT + 0.32 * k1 - 1.72 * k1, first = g.q || POSE.grab(hs, hp, 0, 0.2), last = POSE[g.G ? 'keeper' : 'sit'](hs, hp, look, 0.15);
    const K = [[-1.6, 0, first], [-1.35, 0, POSE.grab(hs, hp, 0, 0.3)], [0.35, over, POSE.vault(hs, hp, 0, 0.3)], [OUT.stand + 0.5, FLOOR, POSE.land(hs, hp, 0, 0.3)], [OUT.sit, sit, last]], i = Math.min(3, Math.floor(u)), e = i === 1 || i === 2 ? u - i : smooth(u - i), A = K[i], C = K[i + 1], k = lerp(cs, k1, clamp((u - 0.5) / 1.5, 0, 1)), z = lerp(A[1], C[1], i === 1 ? Math.sin(e * Math.PI / 2) : i === 2 ? 1 - Math.cos(e * Math.PI / 2) : e);
    let x = i ? lerp(X(A[0]), X(C[0]), e) : lerp(g.x + g.vx * t * (1 - u * 0.6), X(C[0]), smooth(u)), y = i === 0 ? lerp(g.y + g.vy * t * (1 - u * 0.6), g.over, smooth(u)) : i < 3 ? g.over : lerp(g.over, home, e); if (i === 0) x = this.sx * Math.min(Math.abs(x), RINK.W - 1.35);
    const h = i === 0 ? g.h + angDiff(way, g.h) * smooth(u) : i < 3 ? way : way + Math.PI * smooth((u - 3) * 1.3) * (home >= g.over ? 1 : -1); this.at = [x, y]; bones(mixed(A[2], C[2], e), x, y, z, h, g.G ? k * 0.95 : k, out, false, g.G);
    if (g.was && t < 0.3) { const f = smooth(t / 0.3), dx = g.vx * t * 0.6, dy = g.vy * t * 0.6; for (let j = 0; j < out.length; j++) out[j] = lerp(g.was[j] + (j % 16 === 12 ? dx * g.was[15] : j % 16 === 13 ? dy : 0), out[j], f); } return true;
  }
  // the bones of somebody behind the boards, kept from one picture to the next. y: the place on the bench they are worked out for, if he sits there
  buf(key, sits) { const P = typeof key === 'string' ? this.staff : this.pool; let b = P.get(key); if (!b) P.set(key, b = new Float32Array(BONES * 16)); if (!sits) b.y = NaN; return b; }
  // Everybody who is not in the match. seen(x, y): is he in the picture at all, and how many pixels tall. near: is what stands on the side of the TV camera drawn too
  list(M, t, cs, seen, near) {
    const L = [], G = this.G, now = this.turn = ((this.turn || 0) + 1) % 3, pk = M.puck, sx = this.sx, k = cs * SMALL, scene = this.scene, inn = sx < 0 ? 0 : Math.PI; this.cs = cs; if (M.pucks) return L; const show = x => near || x < RINK.W + 0.3;
    const looks = (x, y, h, most = 1.1) => clamp(angDiff(Math.atan2(pk.y - y, pk.x - x), h), -most, most), put = (p, x, y, b, o) => { const W = o.suit ? null : scene.set(p), px = seen(x, y); if (o.suit) L.push(Object.assign({ at: [x, y], fade: 1, bare: false, mesh: scene.suit(), lite: null, bones: b, look: o.suit, tag: scene.none, logo: null, high: 0, hand: 0, fine: false, turned: false, aside: true })); else { const K = p.pos === 'G', R = K ? W ? W.masks : scene.masks : W ? W.men : scene.meshes, n = R.length - 1, low = (W || scene).low, rough = low ? low[K ? 1 : 0] : R[n] /* not made yet */; L.push({ at: [x, y], fade: 1, bare: false, mesh: o.fine && px > 90 ? R[n - 1] || R[n] : px > 260 ? R[n] : rough, lite: rough, bones: b, cloth: o.cloth, look: scene.look(p), tag: scene.shirt(p), logo: scene.logo(p), high: p.pos === 'G' ? 0.9 : 0, hand: p.a.left ? 0.4 : -0.4, fine: false, turned: false, aside: !o.fine }); } };
    for (const T of M.teams) {
      const S = G.of.get(T); if (!S) continue; const away = new Set(S.off.map(g => g.a));
      for (const [a, n] of S.seats) { if (away.has(a)) continue; const u = S.up.get(a), y = u ? u.at : this.place(S, T, n), hs = a.left ? 1 : -1, hp = own(a), x0 = sx * (RINK.W + OUT.sit); if (!show(x0) || !seen(x0, y)) continue; const goalie = a === S.goalie, sway = 0.05 * Math.sin(t * 0.9 + hp * 40), look = looks(x0, y, inn) + sway, A = u ? this.track(u.s, k, hs, hp, look, 0.12) : { o: OUT.sit, z: SEAT + 0.32 * k - 1.72 * k, q: POSE[goalie ? 'keeper' : 'sit'](hs, hp, look, 0.12 + sway) }, x = sx * (RINK.W + A.o), b = this.buf(a, true), old = !u && n % 3 !== now && b.y === y && b.k === k; /* whoever only sits there moves every third time */ if (!old) bones(A.q, x, y, A.z, inn, k, b, false, goalie); b.y = u ? NaN : y; b.k = k; put({ T, a, pos: goalie ? 'G' : 'C' }, x, y, b, { fine: !!u && u.s > 1.2 }); }
      for (const g of S.off) { const b = this.buf(g.a); this.gone(g, S, T, t - g.t0, cs, b, looks(sx * 47, g.over, inn)); if (show(this.at[0]) && seen(...this.at)) put(g.p, this.at[0], this.at[1], b, { fine: true, cloth: scene.cloth.hang(g, b, t, k, 0.7) }); }
      for (const [a, n] of S.box) { const up = a === S.stood ? smooth(S.stand) : 0, hs = a.left ? 1 : -1, hp = own(a), e = up, y = lerp((10.5 + n * 2.5), 7, e) * T.dir, h = inn + Math.PI, x = -sx * (RINK.W + lerp(OUT.box, this.gates() ? OUT.gate : OUT.stand, e)); if (!show(x) || !seen(x, y)) continue; const look = looks(x, y, h) , q = mixed(POSE.sit(hs, hp, look, 0.2), POSE[this.gates() ? 'wait' : 'stand'](hs, hp, look * 0.5, 0.1), e); put({ T, a, pos: 'C' }, x, y, bones(q, x, y, lerp(SEAT - 1.4 * k, FLOOR, e), h, k, this.buf(a)), { fine: a === S.stood }); }
      if (!(T.slack > 0.75)) this.suited(T, 0, POSE.coach, OUT.coach, 11 * -T.dir + 1.6 * Math.sin(t * 0.13 + T.dir) + clamp(pk.y * 0.03, -2, 2), 1, inn, scene, put, show, seen, looks, k, t); // in beer league and at the beginning of a career there is none (climb.js)
    }
    if (!M.phase || !M.wins) for (const i of [0, 1]) this.suited(null, i, POSE.clock, OUT.clock, i ? 1.7 : -1.7, SEAT - 1.43 * k, inn + Math.PI, scene, put, show, seen, looks, k, t); return L;
  }
  suited(T, i, pose, o, y, z, h, scene, put, show, seen, looks, k, t) { const x = (T ? 1 : -1) * this.sx * (RINK.W + o); if (!show(x) || !seen(x, y)) return; const who = T ? 'coach ' + T.def.name : 'clock ' + i, sway = 0.06 * Math.sin(t * 0.7 + i * 2 + (T ? T.dir : 0)); put(null, x, y, bones(pose(1, 0.3 + i * 0.4, looks(x, y, h) + sway, 0.1), x, y, z, h, k, this.buf(who), true), { suit: scene.dressed(who, T) }); }
  // The doors of the penalty boxes, for gl.js. One on the side of a TV camera (near: false) stays shut, as nothing behind it is drawn either
  doors(M, near) { const D = this.scene.arena.doors; if (!D || !D.length) return []; return D.flatMap(d => { const T = M.teams.find(T => T.dir === d.e), S = T && this.G.of.get(T), a = (S && (near || d.sx < 0) ? smooth(S.gate) : 0) * 1.6 * -d.e * d.sx, c = Math.cos(a), n = Math.sin(a), [x, y] = d.hinge, m = d.m || (d.m = new Float32Array(16)); m.set([c, n, 0, 0, -n, c, 0, 0, 0, 0, 1, 0, x - c * x + n * y, y - n * x - c * y, 0, 1]); return (a ? [d.mesh, d.back] : [d.mesh]).map(mesh => ({ mesh, at: m })); }); }
}
// what is his own in how he sits, from his name: 0 to 1
const kept = new WeakMap(), own = a => { let h = kept.get(a); if (h === undefined) { let n = 7 + (a.num || 0) * 13; for (const c of String(a.name || '')) n = n * 31 + c.charCodeAt(0) & 0xffffff; kept.set(a, h = n % 101 / 100); } return h; };

// The rough model of model.js without whatever nobody sees from the ice: eyes, laces, blades and visor, and the shaft of his stick in one piece from end to end
const HIDDEN = new Set([7, 8, 10, 12, 13]);
function plain(m) {
  const idx = [], stick = []; let o = -1, n = 0; for (let i = 0; i < m.mat.length; i++) if (m.mat[i] === 9) { if (o < 0) o = i; n = i - o + 1; }
  for (let i = 0; i < m.idx.length; i += 3) { const k = m.mat[m.idx[i]]; if (k !== 9 && !HIDDEN.has(k)) idx.push(m.idx[i], m.idx[i + 1], m.idx[i + 2]); } if (n) for (let j = 0; j < 8; j++) { const a = o + j, b = o + (j + 1) % 8, c = o + n - 8 + j, d = o + n - 8 + (j + 1) % 8; stick.push(a, b, c, b, d, c); }
  return Object.assign({}, m, { idx: new Uint32Array([...idx, ...stick]), bare: idx.length, glass: new Uint32Array(0) });
}

// ---------- a man in a suit ----------
// Coaches and timekeepers: one plain model on the skater's bones. Everything but the head is one stuff (SUIT), painted by where a point is in the sculptor's pose
const SHO = sd => [0, sd * 0.6, 4.75], ARM = [0, 0.669, -0.743], ELB = sd => add(SHO(sd), [0, sd * ARM[1], ARM[2]], 1.08), HAND = sd => add(ELB(sd), [0, sd * ARM[1], ARM[2]], 1.14);
const along = (y, z) => (Math.abs(y) - 0.6) * ARM[1] + (z - 4.75) * ARM[2];
const jacket = (x, y, z) => { const v = Math.abs(y); let d = smin(box(x, y, z - 4.3, 0.27, 0.42, 0.75, 0.24), box(x + 0.02, y, z - 3.4, 0.31, 0.43, 0.55, 0.24), 0.2); d = smin(d, ell(x + 0.02, v - 0.42, z - 4.83, 0.25, 0.28, 0.2), 0.15); const s = v < 0 ? -1 : 1; d = smin(d, cone([x, v, z], SHO(s), ELB(s), 0.2, 0.155), 0.12); d = smin(d, cone([x, v, z], ELB(s), add(ELB(s), ARM, 0.98), 0.155, 0.125), 0.05); return smin(d, ell(x - 0.02, v - HAND(1)[1], z - HAND(1)[2], 0.1, 0.12, 0.17), 0.03); };
const trouser = (x, y, z) => { const v = y - 0.31, l = Math.min(cone([x, v, z], [0, -0.04, 3.3], [0.02, 0, 1.96], 0.25, 0.185), cone([x, v, z], [0.02, 0, 1.96], [-0.1, 0, 0.35], 0.185, 0.155)); return Math.min(smax(l, 0.2 - z, 0.02), smax(ell(x - 0.1, v, z - 0.1, 0.42, 0.15, 0.2), -z, 0.02)); };
const mop = (x, y, z) => { const a = x - HEAD[0], b = z - HEAD[2]; return smax(ell(a + 0.03, y, b + 0.0, 0.39, 0.315, 0.39), Math.min(1, a * 1.5 + 0.05 - b * 0.9), 0.05); };
function suit(h) {
  const o = { pos: [], nor: [], bind: [], bone: [], wgt: [], mat: [], ao: [], idx: [], glass: [] }, put = (m, mat, bone) => { const at = o.mat.length; m.P.forEach((p, i) => { o.pos.push(...p); o.nor.push(...m.N[i]); o.bind.push(...p); const w = bone(p).filter(a => a[1] > 0.01).slice(0, 4), s = w.reduce((a, b) => a + b[1], 0); while (w.length < 4) w.push([0, 0]); const q = w.map(a => Math.round(a[1] / s * 255)); q[0] += 255 - q.reduce((a, b) => a + b, 0); o.bone.push(...w.map(a => a[0])); o.wgt.push(...q); o.mat.push(mat); o.ao.push(1); }); for (const i of m.I) o.idx.push(at + i); };
  put(nets(jacket, [-0.6, -2.4, 2.7], [0.6, 2.4, 5.2], h), 47, ([x, y, z]) => { const s = along(y, z), l = y > 0, arm = sm(0.45, 0.75, Math.abs(y)) * sm(-0.2, 0.2, s), f = sm(0.92, 1.24, s), hand = sm(2.05, 2.15, s), c = sm(3.5, 4.2, z), t = sm(3.2, 2.8, z) * 0.6 * (1 - arm), w = sm(-0.2, 0.2, y); return [[l ? B.upL : B.upR, arm * (1 - f)], [l ? B.foL : B.foR, arm * f * (1 - hand)], [l ? B.haL : B.haR, arm * hand], [B.chest, (1 - arm) * c], [B.pelvis, (1 - arm) * (1 - c) - t], [B.thL, t * w], [B.thR, t * (1 - w)]].sort((a, b) => b[1] - a[1]); });
  for (const sd of [1, -1]) put(nets((x, y, z) => trouser(x, y * sd, z), [-0.5, sd > 0 ? -0.1 : -0.75, -0.1], [0.65, sd > 0 ? 0.75 : 0.1, 3.6], h), 47, ([, , z]) => { const a = sm(3.45, 3.05, z), b = sm(2.12, 1.8, z), c = sm(0.7, 0.45, z), l = sd > 0; return [[B.pelvis, 1 - a], [l ? B.thL : B.thR, a * (1 - b)], [l ? B.shL : B.shR, b * (1 - c)], [l ? B.ftL : B.ftR, c]].sort((a, b) => b[1] - a[1]); });
  put(nets(face, [-0.4, -0.4, HEAD[2] - 0.85], [0.7, 0.4, HEAD[2] + 0.4], h * 0.55), 4, ([, , z]) => { const t = sm(4.92, 5.22, z); return [[B.head, t], [B.chest, 1 - t]].sort((a, b) => b[1] - a[1]); }); put(nets(mop, [-0.6, -0.5, HEAD[2] - 0.5], [0.5, 0.5, HEAD[2] + 0.5], h * 0.55), 12, () => [[B.head, 1]]); for (const sd of [1, -1]) put(nets((x, y, z) => ell(x - HEAD[0] - 0.33, y - sd * 0.108, z - HEAD[2] + 0.03, 0.035, 0.045, 0.026), [HEAD[0] + 0.27, sd * 0.108 - 0.07, HEAD[2] - 0.08], [HEAD[0] + 0.4, sd * 0.108 + 0.07, HEAD[2] + 0.02], 0.045), 47, () => [[B.head, 1]]);
  const F = a => new Float32Array(a), U = a => new Uint8Array(a); return { pos: F(o.pos), nor: F(o.nor), bind: F(o.bind), bone: U(o.bone), wgt: U(o.wgt), mat: U(o.mat), ao: F(o.ao), idx: new Uint32Array(o.idx), bare: o.idx.length, glass: new Uint32Array(0) };
}
// jacket in uBody, open over a white shirt, a tie in uTrim, trousers in uPants, black shoes, hands
const SUIT = ` float v = abs(p.y), s = (v - .6) * .669 - (p.z - 4.75) * .743, open = (p.z - 3.95) * .24; c = uBody; rough = .85; sheen = .15;
    if (p.z > 5.3) c = vec3(.012); else if (p.z < 3.05 && v < .8) { c = p.z < .3 ? vec3(.012) : uPants; } else if (v > .8 && s > 1.98) { c = s > 2.04 ? uSkinC : vec3(.7); } else if (p.x > .05 && v < open) { c = v < .045 + .02 * step(4.75, p.z) ? uTrim : vec3(.68, .7, .73); } `;
// the stuffs in the pits: seats, rubber on the floor, the walls
const PAINT = `
    if (vM == 90) { c = vec3(.15, .16, .18); c *= 1. - .35 * band(fract(vW.y / 6.75), .0, .012); rough = .5; }
    else if (vM == 91) { c = vec3(.045, .048, .055) * (.8 + .5 * step(.8, hash(floor(vW.xy * 5.)))); rough = .95; }
    else { c = vec3(.1, .108, .122); c = mix(c, uHome * .8, band(vW.z, 2.55, 3.)); rough = .7; }
  `;
root.Bench3D = { Bench, suit, plain, SUIT, PAINT, POSE, bones, TIME };
})(typeof window !== 'undefined' ? window : globalThis);
