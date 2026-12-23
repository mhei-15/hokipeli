// The skaters' bodies: a skeleton in three dimensions, worked out once a frame, and the drawing of it. Both cameras use it, each with a projection of its own.
// Units are feet on a man six feet tall, from the point on the ice under him: x and y as in the rink, z up. A camera draws him larger than life by its `s`.
(function (root) {
'use strict';
const { clamp, lerp, hyp, sgn, angDiff, CLIPS, clipAt, BODY } = root.Hockey, TAU = Math.PI * 2, S = BODY;
const THIGH = 1.52, SHIN = 1.42, LEG = THIGH + SHIN, ANKLE = 0.42, SPINE = 1.62, UPPER = 1.08, FORE = 1.12, FONT = '"Sofia Sans Extra Condensed","Arial Narrow",sans-serif';
const smooth = q => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); }, rot = (a, x, y) => { const c = Math.cos(a), n = Math.sin(a); return [x * c - y * n, x * n + y * c]; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => hyp(a[0], a[1], a[2]) || 1e-6, unit = a => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; }, away = (a, b) => len([a[0] - b[0], a[1] - b[1], a[2] - b[2]]);

// ---------- motion ----------
// Everything follows its target like a weight on a damped spring, so speed carries over from one motion into the next and nothing snaps
function ease(q, k, to, w, dt) { const s = q.sp[k]; if (!s) { q.sp[k] = [to, 0]; return to; } const d = s[0] - to, e = Math.exp(-w * dt), t = (s[1] + w * d) * dt; s[1] = (s[1] - w * t) * e; return s[0] = to + (d + t) * e; }
function turn(q, k, to, w, dt) { const s = q.sp[k]; return ease(q, k, s ? s[0] + angDiff(to, s[0]) : to, w, dt); }

// One leg through a stride, for a left foot: how far ahead, how far out, how high, and how far the toe points down. u: 0 it lands under him and glides,
// then it is pushed out and back till the leg is straight, 0.5 the toe leaves the ice, and it swings back low. k: 0 a start from standing, 1 at speed
function stride(u, k) {
  const X0 = 0.4, Y0 = 0.08, X1 = lerp(-1.6, -1.3, k), Y1 = lerp(1.35, 1.95, k);
  if (u < 0.5) { const e = u < 0.1 ? 0 : Math.pow((u - 0.1) / 0.4, 1.45); return [lerp(X0, X1, u * 0.7 + e * 0.65), lerp(Y0, Y1, e), 0, 0]; }
  if (u < 0.6) { const e = smooth((u - 0.5) / 0.1); return [X1 - 0.28 * e, Y1 - 0.16 * e, 0.24 * e, 0.7 * e]; }
  const e = smooth((u - 0.6) / 0.4); return [lerp(X1 - 0.28, X0, e), lerp(Y1 - 0.16, Y0, Math.min(1, e * 1.25)), 0.24 * (1 - e) + 0.05 * Math.sin(e * Math.PI), 0.7 * (1 - e) * (1 - e)];
}
// The same in a tight turn towards t (1 left): the outer foot steps over in front of the inner one, which pushes away underneath
function crossover(u, outer, t) {
  if (u < 0.45) { const e = smooth(u / 0.45); return outer ? [lerp(0.5, -0.55, u / 0.45), t * lerp(0.55, -0.95, e), 0, 0] : [lerp(0.1, -0.75, u / 0.45), t * lerp(0.5, -0.8, e), 0, 0]; }
  const v = (u - 0.45) / 0.55, e = smooth(v), h = Math.sin(v * Math.PI); return outer ? [lerp(-0.55, 0.5, e), t * lerp(-0.95, 0.55, e), 0.34 * h, 0.3 * h] : [lerp(-0.75, 0.1, e), t * lerp(-0.8, 0.5, e), 0.18 * h, 0.4 * h];
}

function pose(v, p, M, dt) {
  const hs = p.a.left ? 1 : -1, pk = M.puck, mine = pk.c === p, F = p.hip, amp = p.pushing, br = p.brake, sp = hyp(p.vx, p.vy), ref = p.pos === 'O'; let q = v.rigs.get(p); if (q && !(dt > 0)) return q;
  const fresh = !q; if (fresh) v.rigs.set(p, q = { sp: {}, ft: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], hs, one: 0, z: 0, yay: 0, kn: 0, kx: [0, 0], fx: [0, 0], bx: 0, by: 0 });
  const D = fresh ? 1 : Math.min(dt, 0.1), E = (k, to, w) => ease(q, k, to, w, D), slow = r => 1 - Math.exp(-D * r), c = p.clip, C = c && CLIPS[c.k], ct = c ? M.t - c.t0 : 0, wind = p.wind > 0; q.hs = hs;
  // a shot: the blade has to be with the puck at once (w), feet and trunk follow over the whole wind-up and settle slowly afterwards (wf)
  let w = 0, wf = 0, K = null; if (C && ct > -C.pre && ct < C.post) { K = clipAt(C, ct); w = Math.min(smooth((ct + C.pre) / 0.1), smooth((C.post - ct) / 0.24)); wf = Math.min(smooth((ct + C.pre) / Math.min(0.24, C.pre * 0.95)), smooth((C.post - ct) / 0.36)); }
  const A = c ? c.a : 0, aim = (x, y) => rot(A, x, y * hs), kn = K ? K[16] * w : 0;
  // a pass: remembered here, as the engine is done with it the moment the puck leaves. fs is the side the puck was on: his forehand or his backhand
  if (c && c.k === 'pass' && q.pt !== c.t0) { q.pt = c.t0; const b = rot(-c.a, pk.x - p.x, pk.y - p.y); q.act = { t0: c.t0, a: c.a, x: clamp(b[0], -3, 4.4), y: clamp(b[1], -4.2, 4.2), fs: b[1] * hs > -0.8 ? hs : -hs }; }
  let act = q.act, at = act ? M.t - act.t0 : 9; if (act && (at > 0.7 || at < -0.05 || K)) act = q.act = null; const wp = act ? Math.min(smooth(at / 0.06), smooth((0.7 - at) / 0.3)) : 0, turnP = smooth(at / 0.22);
  const yayTo = !K && M.state === 'dead' && M.why === 'goal' && M.scored === p.T.id && M.goals.length && !ref ? (M.goals[M.goals.length - 1].who === p.a ? 1 : 0.8) : 0; q.yay = E('yay', yayTo, 9); const yay = clamp(q.yay, 0, 1);
  const fo = M.state === 'faceoff' && p.pos === 'C' && M.fo;

  // ---- feet
  const cyc = (p.stride / TAU) % 1, k = clamp(sp / 17, 0, 1), alat = -p.ax * Math.sin(F) + p.ay * Math.cos(F), t = sgn(alat), cx = clamp((Math.abs(alat) - 9) / 9, 0, 1) * clamp(amp * 1.6, 0, 1) * (p.bk ? 0 : 1) * clamp((sp - 5) / 5, 0, 1);
  // he leans the way he is being pushed, as anyone must who is not to fall over
  const lx = E('lx', clamp(p.ax / 32, -0.62, 0.62), 9), ly = E('ly', clamp(p.ay / 32, -0.62, 0.62), 9), ready = Math.max(mine ? 0.75 : 0, p.bk ? 0.8 : 0, clamp(sp / 22, 0, 0.7), p.slot === 'receiving' ? 0.7 : 0, p.T.has ? 0.35 : 0.55), wide = ref ? 0.3 : lerp(0.36, 0.6, ready), stg = Math.floor(p.seed) % 2 ? 1 : -1;
  for (let i = 0; i < 2; i++) {
    const sd = i ? -1 : 1, u = (cyc + (i ? 0.5 : 0)) % 1, f = q.ft[i]; let x, y, z = 0, pt = 0;
    if (p.bk) { const a = u * TAU, o = Math.max(0, Math.sin(a)); x = 0.12 + 0.55 * Math.cos(a); y = sd * (0.42 + 0.72 * o); } // C-cuts: both blades stay down
    else { const o = stride(u, k); x = o[0]; y = o[1] * sd; z = o[2]; pt = o[3]; if (cx > 0) { const c = crossover(u, sd === -t, t); x = lerp(x, c[0], cx); y = lerp(y, c[1], cx); z = lerp(z, c[2], cx); pt = lerp(pt, c[3], cx); } }
    x = lerp(0.17 * sd * stg + 0.04 * Math.sin(M.t * 0.8 + p.seed), x, amp); y = lerp(sd * wide, y, amp); z *= amp; pt *= amp;
    if (br > 0) { x = lerp(x, 0.34 * sd, br); y = lerp(y, sd * 0.62, br); z *= 1 - br; pt *= 1 - br; } if (fo) { x = 0.1; y = sd * 0.85; }
    let W = rot(F, x, y), yaw = null; W[0] -= lx * 0.55; W[1] -= ly * 0.55;
    if (wf > 0) { const front = sd === -hs, V = front ? aim(K[9], K[10]) : aim(K[11], K[12]); W = [lerp(W[0], V[0], wf), lerp(W[1], V[1], wf)]; z = lerp(z, front ? K[17] || 0 : K[13], wf); pt = lerp(pt, front ? (K[17] || 0) * 0.9 : K[13] * 0.8 + kn * 0.9, wf); yaw = front ? A + hs * 0.2 : A + hs * (0.3 + kn * 0.6); }
    if (wp > 0) { const s = wp * (1 - amp * 0.75), front = sd === -act.fs, V = rot(act.a, front ? lerp(0.1, 0.62, turnP) : lerp(-0.2, -0.5, turnP), sd * 0.45); W = [lerp(W[0], V[0], s), lerp(W[1], V[1], s)]; if (!front) { z = lerp(z, 0.1 * turnP, s); pt = lerp(pt, 0.45 * turnP, s); } }
    const ox = f[5] === undefined ? W[0] : f[5], oy = f[6] === undefined ? W[1] : f[6]; f[5] = E('fx' + i, W[0], 40); f[6] = E('fy' + i, W[1], 40); f[3] = Math.max(0, E('fz' + i, z, 40)); f[4] = E('fp' + i, pt, 30);
    // A blade only runs along its own length: a skate on the ice points the way it moves over the ice, whatever the leg is doing. That turns the toes far out in the first steps and less and less with speed
    let to = yaw === null || sp > 7 && kn < 0.3 ? F + sd * 0.1 : yaw; if (f[3] < 0.05 && br < 0.35 && !fresh) { const wx = (f[5] - ox) / D * S + p.vx, wy = (f[6] - oy) / D * S + p.vy, l = hyp(wx, wy); if (l > 1.5) { let d = angDiff(Math.atan2(wy, wx), F); if (Math.abs(d) > Math.PI / 2) d -= Math.PI * sgn(d); to = lerp(0, clamp(d, -1.15, 1.15), clamp((l - 1.5) / 1.5, 0, 1)) + F; } }
    f[2] = turn(q, 'fa' + i, to, f[3] < 0.05 ? 55 : 26, D);
    f[0] = f[5] * S; f[1] = f[6] * S;
  }

  // ---- hips: low, over the skate that carries him, back behind the chest
  const side = Math.cos((cyc - 0.12) * TAU), low = Math.max(ready * 0.85, amp * 0.95, br, fo ? 1.25 : 0), race = amp > 0.55 && sp > 14 && !mine && !p.bk && hyp(pk.x - p.x, pk.y - p.y) > 13;
  const lean = E('lean', ref ? 0.14 + amp * 0.4 : yay > 0.3 ? 0.08 : lerp(lerp(0.34, mine ? 0.54 : 0.64, ready) + amp * lerp(0.26, 0.12, k), 0.4, br) + (race ? 0.1 : 0) + (fo ? 0.45 : 0) + (K ? wf * 0.04 : 0) + wp * 0.12, K ? 16 : 9);
  let hz = E('hz', lerp(lerp(ANKLE + LEG - 0.12, ANKLE + LEG - 0.82, ref ? amp * 0.5 : low * (1 - yay * 0.7)) - amp * 0.05 * Math.cos(cyc * 2 * TAU), 1.78, kn), K ? 22 : 13);
  const hb = rot(F, -Math.sin(lean) * 0.62 + 0.12, amp * (p.bk ? 0.1 : 0.24) * side); let hx = hb[0] + lx * 0.75, hy = hb[1] + ly * 0.75; if (K) { const V = aim(K[5], K[6]); hx = lerp(hx, V[0] - Math.cos(A) * 0.2, wf); hy = lerp(hy, V[1] - Math.sin(A) * 0.2, wf); } if (wp) { const V = rot(act.a, lerp(-0.22, 0.26, turnP), 0); hx += V[0] * wp; hy += V[1] * wp; }
  hx = E('hx', hx, K || act ? 22 : 14); hy = E('hy', hy, K || act ? 22 : 14);
  // ---- shoulders: against the stride, square to the target through a pass, and in a shot a little behind the hips
  let T = p.face - amp * 0.16 * side * (p.bk ? 0.4 : 1) * (1 - cx) + (p.stun > 0 ? Math.sin(p.stun * 19) * 0.32 : 0); if (wp) T += clamp(angDiff(act.a + act.fs * lerp(0.95, -0.12, turnP), T), -1.5, 1.5) * wp; T = F + clamp(angDiff(T, F), -1.55, 1.55); T = q.T = turn(q, 'T', T, K ? 42 : act ? 30 : 18, D); const py = q.py = F + clamp(angDiff(T, F) * (K ? 0.6 : 0.4), -0.7, 0.7);
  for (let i = 0; i < 2; i++) if (q.ft[i][3] < 0.12) { const j = rot(py, 0, i ? -0.3 : 0.3), r = hyp(hx + j[0] - q.ft[i][5], hy + j[1] - q.ft[i][6]); hz = Math.min(hz, ANKLE + Math.sqrt(Math.max(1.2, (LEG * 0.995) ** 2 - r * r))); }
  const hip = q.hip = [hx, hy, hz], lh = F + angDiff(T, F) * 0.6, u = q.u = unit([Math.cos(lh) * Math.sin(lean) + lx * 0.75, Math.sin(lh) * Math.sin(lean) + ly * 0.75, Math.cos(lean)]); let s = [-Math.sin(T), Math.cos(T), 0]; s = unit(add(s, u, -dot(s, u)));
  const roll = E('roll', ref ? 0 : hs * (K ? 0.16 + 0.14 * w : 0.1) + act_roll(act, wp), 14); s = q.s = unit(add(s, u, -roll)); q.f = cross(s, u); q.neck = add(hip, u, SPINE); q.kn = kn; q.kx = K ? aim(K[14] * S, K[15] * S) : [0, 0]; q.ux = hx * S; q.uy = hy * S;
  const wantH = K && ct > -0.05 ? A : act && at < 0.35 ? act.a : Math.atan2(pk.y - p.y, pk.x - p.x), look = T + clamp(angDiff(mine && !K ? (sp > 3 ? Math.atan2(p.vy, p.vx) : T) : wantH, T), -1.2, 1.2); q.head = turn(q, 'head', look, 10, D); q.nod = E('nod', fo ? 0.5 : mine && sp < 8 ? 0.28 : 0.1, 8);

  // ---- the blade, in feet on the rink, as the puck is there
  const ox = hx * S + Math.cos(T) * 0.45, oy = hy * S + Math.sin(T) * 0.45, Q = (x, y) => { const v = rot(T, x * S, y * S); return [v[0] + ox, v[1] + oy]; }, dx = pk.x - p.x, dy = pk.y - p.y, dp = hyp(dx, dy), P = pk.pass, sw = Math.sin(cyc * TAU); let tb, rate = 13, solo = 0, z = 0;
  if (mine && !wind) { // it sits behind the puck and hops over it when the direction changes
    const n = Math.sin(p.face), o = Math.cos(p.face), lat = -dx * n + dy * o, dl = (lat - (q.lat === undefined ? lat : q.lat)) / Math.max(D, 0.008); q.lat = lat; q.dl = (q.dl || 0) + (dl - (q.dl || 0)) * slow(18); const v = rot(p.face, -0.12 * S, -clamp(q.dl * 0.05, -1, 1) * 0.52); tb = [dx + v[0], dy + v[1]]; rate = 60; if (Math.abs(q.dl) < 5 && p.rush < 0.4) z = 0.12; solo = p.rush > 0.6 ? 0.6 : 0;
  } else {
    q.lat = undefined; const idle = 0.25 * Math.sin(M.t * 1.1 + p.seed); solo = race ? 1 : p.bk ? 0.75 : 0;
    tb = race ? Q(2.2, hs * 0.5 - 0.75 * sw) : p.bk ? Q(2.6, -hs * 0.25 + idle) : Q(2.35, hs * 0.85 + idle - 0.3 * amp * sw);
    if (fo) { const l = hyp(fo[0] - p.x, fo[1] - p.y) || 1, m = (l - 0.7) / l; tb = [(fo[0] - p.x) * m, (fo[1] - p.y) * m]; }
    else if (P && P.to === p && dp < 22 && !p.one) { const v = hyp(pk.vx, pk.vy) || 1, al = clamp(-(dx * pk.vx + dy * pk.vy) / v, 0, dp), mx = dx + pk.vx / v * al, my = dy + pk.vy / v * al, l = hyp(mx, my) || 1, m = clamp(l, 2.4 * S * 0.8, 3 * S) / l; tb = [mx * m, my * m]; rate = 20; solo = 0; } // presented for the pass
    else if (!P && !pk.c && dp < 8 && p.role === 'puck race') { const m = Math.min(1, 3.1 * S / dp); tb = [dx * m, dy * m]; rate = 18; }
    else if (c && c.k === 'poke' && ct < 0.3) { const e = Math.sin(clamp(ct / 0.3, 0, 1) * Math.PI), m = 3.3 * S / (hyp(c.x - p.x, c.y - p.y) || 1), v = [(c.x - p.x) * Math.min(1, m), (c.y - p.y) * Math.min(1, m)]; tb = [lerp(tb[0], v[0], e), lerp(tb[1], v[1], e)]; rate = 34; solo = Math.max(solo, e); }
    else if (!p.T.has && pk.c && dp < 15 && !ref) { const m = 2.95 * S / dp; tb = [lerp(tb[0], dx * m, 0.75), lerp(tb[1], dy * m, 0.75)]; rate = 14; solo = Math.max(solo, 0.6); } // in the lane
  }
  if (act) { // swept from where the puck was through to a low finish that points at the man
    const X = 2.45 * S, Y = act.y * 0.4, a = smooth(at / 0.1), b = smooth((at - 0.08) / 0.14), v = rot(act.a, lerp(lerp(act.x, X, a), 3.15 * S, b), lerp(lerp(act.y, Y, a), -act.fs * 0.35, b)); tb = [lerp(tb[0], v[0], wp), lerp(tb[1], v[1], wp)]; rate = lerp(rate, 60, wp); solo *= 1 - wp; z = 0.34 * b * wp;
  }
  if (yay > 0.05) { const v = Q(0.7 + 0.25 * Math.sin(M.t * 7 + p.seed), hs * -1.5); tb = [lerp(tb[0], v[0], yay), lerp(tb[1], v[1], yay)]; z = lerp(z, 1.42, yay); solo = Math.max(solo, yay); }
  const kb = fresh ? 1 : slow(rate); q.bx += (tb[0] - q.bx) * kb; q.by += (tb[1] - q.by) * kb;
  if (K) { const V = aim(K[2] * S, K[3] * S), e = Math.max(w, wind ? 1 : 0); q.bx = lerp(q.bx, V[0], e); q.by = lerp(q.by, V[1], e); z = lerp(z, K[4], w); solo = 0; }
  q.z = E('z', z, K ? 44 : 24); q.one = E('one', solo, 11); { const f = K ? w * Math.exp(-(((ct + 0.012) / 0.05) ** 2)) * (c.k === 'snap' ? 0.62 : 1) : act ? wp * 0.22 * Math.exp(-(((at - 0.07) / 0.05) ** 2)) : 0, a = act ? act.a : A; q.fx = [Math.cos(a) * f, Math.sin(a) * f]; } // the shaft bows towards the target as he leans on it

  // ---- hands: the top one by the far hip, the other down the shaft or swinging free
  const n = rot(-T, q.bx / S - hx, q.by / S - hy), bl = clamp(n[1], -3, 3), near = (x, y, z) => { const v = rot(T, x, y); return [hx + u[0] * 0.8 + v[0], hy + u[1] * 0.8 + v[1], hz + z]; };
  let th = ref ? near(0.42, -hs * 0.5, 0.3) : near(0.76 - Math.abs(bl) * 0.07, -hs * 0.46 + bl * 0.13, 0.5);
  if (act) { const V = rot(act.a, lerp(0.1, 0.95, turnP), -act.fs * lerp(0.55, 0.42, turnP)); th = mix(th, [hx + V[0] + u[0] * 0.5, hy + V[1] + u[1] * 0.5, hz + lerp(0.55, 0.35, turnP)], wp); }
  if (K) { const V = aim(K[7], K[8]); th = mix(th, [V[0], V[1], hz + 0.42 + K[4] * 1.15], w); } if (yay > 0.05) th = mix(th, near(0.22, -hs * 0.72, 3.4), yay);
  q.hand = [E('tx', th[0], K ? 50 : 26), E('ty', th[1], K ? 50 : 26), E('tz', th[2], K ? 50 : 26)];
  const arm = -Math.cos(cyc * TAU) * hs * amp, fr = ref ? near(0.4, hs * 0.52, 0.28) : yay > 0.05 ? near(0.22, hs * 0.8, 3.35) : near(0.42 + 0.6 * arm, hs * (0.78 - 0.18 * Math.abs(arm)), 0.42 + 0.3 * Math.max(0, arm)); q.free = [E('rx', fr[0], 20), E('ry', fr[1], 20), E('rz', fr[2], 20)]; q.grip = E('grip', K ? 1.75 : act ? 1.6 : 1.3, 18);
  return q;
}
const act_roll = (a, w) => a ? a.fs * 0.16 * w : 0;

// ---------- drawing ----------
// Light falls from the roof. Colours come in steps from deep shade to glare, each worked out once
const SH = new Map(), N = 24;
function tone(col, l) { let a = SH.get(col); if (!a) { const h = col.length === 4 ? col[1] + col[1] + col[2] + col[2] + col[3] + col[3] : col.slice(1), c = [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); a = []; for (let i = 0; i <= N; i++) { const l = 0.3 + i / N * 1.1; a.push('rgb(' + c.map((v, j) => Math.round(l <= 1 ? v * l + (j === 2 ? 14 : 8) * (1 - l) : v + (255 - v) * (l - 1) * 0.9)).join() + ')'); } SH.set(col, a); } return a[clamp(Math.round((l - 0.3) / 1.1 * N), 0, N)]; }
const lit = (x, y, z) => 0.74 + 0.4 * Math.max(0, 0.93 * z - 0.18 * x + 0.3 * y) + 0.07 * z; // the ice throws a lot of it back up

// A camera gives: P(x, y, z) to the picture, with the size of a foot there and the distance; R and D, which way right and down (or up) on the picture lie in the
// rink; E, the way to the camera; g, the canvas; s, how much larger than life he is drawn; px, the size of one of his feet on the picture
class Painter {
  constructor(cam, p) { this.c = cam; this.g = cam.g; this.p = p; this.K = p.T.def.kit; this.big = p.pos === 'G' ? 1.16 : 1; }
  // paint for something round, across a line on the picture from edge to edge; (nx, ny) is square to it
  round(x, y, nx, ny, r, col, k = 1) { const { R, D, E } = this.c, g = this.g.createLinearGradient(x + nx * r, y + ny * r, x - nx * r, y - ny * r); for (const t of [1, 0.35, -0.4, -1]) { const e = Math.sqrt(1 - t * t); g.addColorStop((1 - t) / 2, tone(col, k * lit((R[0] * nx + D[0] * ny) * t + E[0] * e, (R[1] * nx + D[1] * ny) * t + E[1] * e, (R[2] * nx + D[2] * ny) * t + E[2] * e))); } return g; }
  limb(a, b, ra, rb, col, bands) {
    const g = this.g, p = this.c.P(...a), q = this.c.P(...b), r = ra * p[2], s = rb * q[2], t = Math.atan2(q[1] - p[1], q[0] - p[0]), n = Math.cos(t), o = Math.sin(t); g.beginPath(); g.arc(p[0], p[1], r, t + Math.PI / 2, t - Math.PI / 2); g.arc(q[0], q[1], s, t - Math.PI / 2, t + Math.PI / 2); g.closePath();
    g.strokeStyle = 'rgba(10,18,30,.42)'; g.lineWidth = 0.075 * p[2]; g.stroke(); g.fillStyle = this.round(p[0], p[1], -o, n, Math.max(r, s), col); g.fill(); const l = hyp(q[0] - p[0], q[1] - p[1]); if (!bands || l < 0.25 * p[2]) return;
    g.lineCap = 'butt'; for (const [m, w, c] of bands) { const x = lerp(p[0], q[0], m), y = lerp(p[1], q[1], m), h = lerp(r, s, m) * 1.01, f = Math.min(1, l / (1.1 * p[2])); g.strokeStyle = tone(c, 0.93); g.lineWidth = w * p[2] * f; g.beginPath(); g.moveTo(x + o * h, y - n * h); g.quadraticCurveTo(x + n * h * 0.4, y + o * h * 0.4, x - o * h, y + n * h); g.stroke(); } g.lineCap = 'round';
  }
  line(a, b, w, col) { const g = this.g, p = this.c.P(...a), q = this.c.P(...b); g.strokeStyle = col; g.lineWidth = w * p[2]; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
  poly(L, col, edge) { const g = this.g; g.beginPath(); for (const a of L) { const q = this.c.P(...a); g.lineTo(q[0], q[1]); } g.closePath(); if (edge) { g.strokeStyle = edge[0]; g.lineWidth = edge[1] * this.c.px; g.stroke(); } g.fillStyle = col; g.fill(); }
  solid(L, col, edge) { const g = this.g; g.beginPath(); this.c.hull(L.map(a => this.c.P(...a))); if (edge) { g.strokeStyle = 'rgba(8,12,18,.6)'; g.lineWidth = edge * this.c.px; g.stroke(); } g.fillStyle = col; g.fill(); }
  far(a) { return this.c.P(...a)[3]; }
  // knee or elbow: two bones from a to b, bending towards o
  bend(a, b, l1, l2, o) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = len(d), k = Math.max(1, l / (l1 + l2) * 1.002); l1 *= k; l2 *= k; const m = (l * l + l1 * l1 - l2 * l2) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - m * m)), u = unit(d), n = unit(add(o, u, -dot(o, u))); return [0, 1, 2].map(i => a[i] + u[i] * m + n[i] * h); }
  // flat things on a surface: r and d are "right" and "down", a foot long
  decal(o, r, d, fn) { const g = this.g, P = this.c.P, p = P(...o), a = P(...add(o, r)), b = P(...add(o, d)); let dx = b[0] - p[0], dy = b[1] - p[1]; const l = hyp(dx, dy), m = Math.min(1.5, Math.max(1, 0.74 * p[2] / l)); g.save(); g.transform(a[0] - p[0], a[1] - p[1], dx * m, dy * m, p[0], p[1]); fn(g); g.restore(); }

  // ---- jersey: rings from the hem to the collar, wide over the shoulder pads
  jersey(q) {
    const g = this.g, K = this.K, p = this.p, { u, s, f, hip } = q, P = this.c.P, at = (t, x, y) => [0, 1, 2].map(i => hip[i] + u[i] * t + s[i] * x + f[i] * y), RR = [[-0.34, 0.62, 0.47, -0.02], [0.12, 0.57, 0.44, 0], [0.75, 0.66, 0.48, 0.02], [1.2, 0.84, 0.45, -0.02], [1.46, 0.76, 0.37, -0.05], [1.66, 0.34, 0.26, 0]];
    const ring = ([t, rx, ry, o]) => { const L = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, c = Math.cos(a), n = Math.sin(a); L.push(P(...at(t, Math.sign(c) * Math.pow(Math.abs(c), 0.8) * rx * this.big, (Math.sign(n) * Math.pow(Math.abs(n), 0.85) * ry + o) * this.big))); } return L; }, size = t => { let i = 0; while (i < RR.length - 2 && t > RR[i + 1][0]) i++; const a = RR[i], b = RR[i + 1], m = (t - a[0]) / (b[0] - a[0]); return [t, lerp(a[1], b[1], m), lerp(a[2], b[2], m), lerp(a[3], b[3], m)]; };
    const O = RR.map(ring), a = P(...at(0, 0, 0)), b = P(...at(1.3, 0, 0)), c = P(...at(0.7, 0, 0)), l = hyp(b[0] - a[0], b[1] - a[1]) || 1, up = l > 0.3 * c[2] ? [(b[0] - a[0]) / l, (b[1] - a[1]) / l] : (() => { const r = P(...at(0.7, 1, 0)), m = hyp(r[0] - c[0], r[1] - c[1]) || 1; return [(r[1] - c[1]) / m, -(r[0] - c[0]) / m]; })(), paint = col => this.round(c[0], c[1], -up[1], up[0], 0.86 * c[2], col);
    const belt = (t0, t1, col, k) => { g.beginPath(); this.c.hull(ring(size(t0)).concat(ring(size(t1)))); g.fillStyle = k === 0 ? tone(col, 0.95) : paint(col); g.fill(); };
    g.beginPath(); for (let i = 0; i < O.length - 1; i++) this.c.hull(O[i].concat(O[i + 1])); g.strokeStyle = 'rgba(10,18,30,.45)'; g.lineWidth = 0.08 * c[2]; g.stroke(); g.fillStyle = paint(K.body); g.fill(); g.save(); g.clip();
    if (K.zebra) { const mid = c[3]; g.strokeStyle = '#1a1d22'; g.lineWidth = 0.11 * c[2]; for (let i = 0; i < 18; i++) { const w = i / 18 * TAU, x = Math.cos(w), y = Math.sin(w), m = P(...at(0.7, x * 0.66, y * 0.48)); if (m[3] > mid + 0.1) continue; g.beginPath(); for (const [t, rx, ry] of [RR[0], RR[2], RR[3], RR[4]]) { const v = P(...at(t, x * rx, y * ry)); g.lineTo(v[0], v[1]); } g.stroke(); } }
    else { belt(-0.24, -0.08, K.trim, 0); belt(-0.03, 0.03, K.white ? K.dark : K.light, 0); belt(0.06, 1.1, K.body); belt(1.09, 1.66, K.white ? K.dark : K.trim, 0); belt(1.13, 1.66, this.c.yoke(K)); }
    // cloth: hangs from the shoulder blades and bunches over the hips
    g.lineCap = 'round'; const back = dot(f, this.c.E) < 0 ? -1 : 1; for (const [x0, t0, x1, t1, w] of [[-0.42, 1.0, -0.3, 0.3, 0.09], [0.44, 1.05, 0.34, 0.2, 0.09], [-0.2, 0.42, 0.1, 0.12, 0.07]]) { const v = P(...at(t0, x0, back * 0.45)), m = P(...at((t0 + t1) / 2, (x0 + x1) / 2 + 0.05, back * 0.48)), n = P(...at(t1, x1, back * 0.45)); g.lineWidth = w * c[2]; g.strokeStyle = K.white ? 'rgba(70,90,112,.15)' : 'rgba(0,0,0,.15)'; g.beginPath(); g.moveTo(v[0], v[1]); g.quadraticCurveTo(m[0], m[1], n[0], n[1]); g.stroke(); }
    { const s = g.createLinearGradient(...P(...at(-0.4, 0, 0)).slice(0, 2), ...P(...at(1.6, 0, 0)).slice(0, 2)); s.addColorStop(0, 'rgba(6,12,22,.3)'); s.addColorStop(0.35, 'rgba(6,12,22,.05)'); s.addColorStop(0.75, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(255,255,255,.16)'); g.fillStyle = s; g.fillRect(c[0] - 1.8 * c[2], c[1] - 1.8 * c[2], 3.6 * c[2], 3.6 * c[2]); }
    g.restore(); if (K.zebra) return;
    const fc = dot(f, this.c.E), dn = u.map(x => -x); if (fc < -0.1) this.decal(at(0.58, 0, -0.48 * this.big), s.map(x => -x), dn, g => g.drawImage(this.back(), -0.8, -0.8, 1.6, 1.6)); else if (fc > 0.22) this.decal(at(0.6, 0, 0.49 * this.big), s, dn, g => g.drawImage(this.front(), -0.6, -0.35, 1.2, 0.7));
  }
  // name and number, and the club's letters: painted once each
  back() {
    const K = this.K, p = this.p; return this.c.part(p.T.def.short + p.a.num + 'back' + p.a.name, 1.6, 1.6, 64, g => { const nm = String(p.a.name || '').split(' ').pop().toUpperCase(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = K.num; if (nm) { g.font = '800 0.23px ' + FONT; const l = g.measureText(nm).width; g.save(); g.translate(0, -0.47); g.scale(Math.min(1, 1.05 / l), 1); g.fillText(nm, 0, 0); g.restore(); } g.font = '800 0.9px ' + FONT; g.lineWidth = 0.09; g.strokeStyle = K.num === '#ffffff' ? K.dark : K.white || K.num === K.trim ? K.body : K.trim; g.strokeText(p.a.num, 0, 0.06); g.fillText(p.a.num, 0, 0.06); });
  }
  front() { const K = this.K, T = this.p.T.def; return this.c.part(T.short + 'front', 1.2, 0.7, 64, g => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 0.42px ' + FONT; g.lineWidth = 0.06; g.strokeStyle = K.dark; if (!K.white) g.strokeText(T.short, 0, 0); g.fillStyle = K.white ? K.num : K.trim; g.fillText(T.short, 0, 0); }); }

  // ---- head: a helmet longer than it is wide, set low between the shoulders, with the face let into the front
  head(q) {
    const g = this.g, K = this.K, { R, D, E } = this.c, G = this.big > 1, rx = G ? 0.47 : 0.425, ry = G ? 0.375 : 0.33, rz = G ? 0.42 : 0.365, yaw = q.head, c = add(add(q.neck, q.u, 0.2), [Math.cos(yaw) * 0.13, Math.sin(yaw) * 0.13, 0.2]), cn = Math.cos(q.nod), sn = Math.sin(q.nod), out = ([x, y, z]) => { const X = x * cn + z * sn, Z = z * cn - x * sn, v = rot(yaw, X, y); return [v[0], v[1], Z]; }, inn = v => { const a = rot(-yaw, v[0], v[1]); return [a[0] * cn - v[2] * sn, a[1], v[2] * cn + a[0] * sn]; };
    const eye = inn(E), rim = m => { const a = [rx * m[0], ry * m[1], rz * m[2]], l = len(a); return [rx * a[0] / l, ry * a[1] / l, rz * a[2] / l]; }, P = v => this.c.P(...add(c, out(v)));
    const pt = (az, el, k = 1) => { let n = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)], v = [n[0] * rx, n[1] * ry, n[2] * rz]; const w = [n[0] / rx, n[1] / ry, n[2] / rz], d = dot(w, eye); if (d < 0) { const m = unit(add(unit(w), eye, -dot(unit(w), eye))); v = rim(m); } return P(v.map(x => x * k)); };
    // how much a point faces us; a patch is left out when it is all round the back, and so are its points right at the back
    const face = (az, el) => dot(unit([Math.cos(el) * Math.cos(az) / rx, Math.cos(el) * Math.sin(az) / ry, Math.sin(el) / rz]), eye), patch = (L, col, k, out = 0.04) => { const F = L.map(a => face(...a)); if (Math.max(...F) < out) return; g.beginPath(); L.forEach(([a, e], i) => { if (F[i] < -0.4) return; const v = pt(a, e, k); g.lineTo(v[0], v[1]); }); g.closePath(); g.fillStyle = col; g.fill(); };
    const o = this.c.P(...c), z = o[2]; this.limb(add(q.neck, q.u, -0.05), add(c, [0, 0, -0.2]), 0.21, 0.2, K.zebra ? '#1a1d22' : '#b98767'); g.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, m = inn([0, 1, 2].map(j => R[j] * Math.cos(a) + D[j] * Math.sin(a))), v = P(rim(unit(m))); g.lineTo(v[0], v[1]); } g.closePath();
    g.strokeStyle = 'rgba(8,14,24,.5)'; g.lineWidth = 0.07 * z; g.stroke(); const hi = this.c.P(...add(c, [-0.08, 0.1, 0.3])), H = g.createRadialGradient(hi[0], hi[1], 0.02 * z, o[0], o[1], 0.46 * z); H.addColorStop(0, tone(K.helmet, 1.38)); H.addColorStop(0.25, tone(K.helmet, 1.12)); H.addColorStop(0.7, tone(K.helmet, 0.86)); H.addColorStop(1, tone(K.helmet, 0.5)); g.fillStyle = H; g.fill();
    const front = eye[0]; g.lineCap = 'round';
    if (G) { // the mask: the club's colours swept back over it, the cage in front
      const one = K.white ? K.trim : K.body, two = K.white ? K.dark : K.trim; for (const s of [-1, 1]) { patch([[s * 0.75, 0.55], [s * 1.2, 1.0], [s * 2.2, 0.85], [s * 2.5, 0.2], [s * 1.6, -0.1], [s * 1.1, 0.1]], tone(one, 0.98), 1.01); patch([[s * 1.1, -0.2], [s * 1.7, -0.15], [s * 2.1, -0.5], [s * 1.5, -0.8], [s * 1.0, -0.7]], tone(two, 0.95), 1.01); }
      if (front < -0.3) return; const cage = [[-0.95, 0.35], [-0.5, 0.5], [0, 0.55], [0.5, 0.5], [0.95, 0.35], [0.9, -0.55], [0.5, -0.9], [0, -1.05], [-0.5, -0.9], [-0.9, -0.55]]; patch(cage, '#1a1f26', 1.03); g.strokeStyle = 'rgba(226,233,238,.95)'; g.lineWidth = 0.04 * z;
      const bar = L => { g.beginPath(); let n = 0; for (const [a, e] of L) { if (face(a, e) < -0.05) continue; const v = pt(a, e, 1.07); n++ ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]); } g.stroke(); }; for (const e of [0.3, 0.05, -0.2, -0.5]) bar([-0.9, -0.45, 0, 0.45, 0.9].map(a => [a, e])); for (const a of [-0.45, 0, 0.45]) bar([0.45, 0.1, -0.3, -0.8].map(e => [a, e])); return;
    } g.strokeStyle = 'rgba(8,12,20,.3)'; g.lineWidth = 0.035 * z; for (const a of this.c.s > 1.5 ? [] : [-0.42, 0.42]) { g.beginPath(); for (const e of [0.7, 1.05, 1.57, 2.1, 2.5]) { const v = pt(a * (e > 1.57 ? -1 : 1) + (e > 1.57 ? Math.PI : 0), e > 1.57 ? Math.PI - e : e, 1.01); g.lineTo(v[0], v[1]); } g.stroke(); }
    for (const s of [-1, 1]) { for (const [a, e] of [[0.75, 0.85], [1.5, 1.0], [2.35, 0.8]]) patch([[s * (a - 0.2), e - 0.05], [s * (a + 0.2), e - 0.03], [s * (a + 0.2), e + 0.05], [s * (a - 0.2), e + 0.05]], 'rgba(6,9,14,.62)', 1.01); patch([[s * 1.35, 0.02], [s * 1.8, 0.05], [s * 1.85, -0.42], [s * 1.4, -0.45]], tone(K.dark, 0.8), 1.02); }
    patch([[2.2, -0.5], [2.7, -0.6], [3.14, -0.62], [-2.7, -0.6], [-2.2, -0.5], [-2.4, -1.1], [3.14, -1.3], [2.4, -1.1]], 'rgba(20,16,14,.55)', 0.98); // hair at the nape
    const visor = () => {
      patch([[-1.25, 0.3], [-0.6, 0.42], [0, 0.46], [0.6, 0.42], [1.25, 0.3], [1.2, -0.2], [0.6, -0.3], [0, -0.34], [-0.6, -0.3], [-1.2, -0.2]], 'rgba(178,208,226,.36)', 1.16, -0.45); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 0.035 * z; g.beginPath(); for (const a of [-0.95, -0.6, -0.2]) { const v = pt(a, 0.26, 1.14); g.lineTo(v[0], v[1]); } g.stroke(); g.strokeStyle = 'rgba(20,32,44,.4)'; g.lineWidth = 0.02 * z; g.beginPath(); for (const a of [-1.2, -0.6, 0, 0.6, 1.2]) { const v = pt(a, -0.22 - 0.1 * Math.cos(a), 1.13); g.lineTo(v[0], v[1]); } g.stroke();
    };
    if (front < -0.12) { if (front > -0.6) visor(); return; } const skin = '#d6a585'; patch([[-1.12, 0.14], [-0.5, 0.24], [0, 0.27], [0.5, 0.24], [1.12, 0.14], [1.12, -0.5], [0.7, -0.95], [0, -1.2], [-0.7, -0.95], [-1.12, -0.5]], skin, 1); patch([[-1.0, -0.42], [0, -0.5], [1.0, -0.42], [0.65, -0.95], [0, -1.2], [-0.65, -0.95]], 'rgba(92,54,34,.36)', 1.01);
    if (front > 0.05) { g.strokeStyle = K.white ? '#eef2f5' : '#20262e'; g.lineWidth = 0.05 * z; g.beginPath(); for (const [a, e] of [[1.35, -0.4], [0.9, -0.9], [0, -1.22], [-0.9, -0.9], [-1.35, -0.4]]) { const v = pt(a, e, 1.02); g.lineTo(v[0], v[1]); } g.stroke(); }
    visor();
  }

  skate(f, k) {
    const a = f[2], n = Math.cos(a), o = Math.sin(a), pc = Math.cos(f[4]), ps = Math.sin(f[4]), at = (u, v, e) => { const x = (u - 0.35) * pc - e * -ps * 0.6 + 0.35, z = e * pc - (u - 0.35) * ps; return [f[5] + n * x - o * v, f[6] + o * x + n * v, f[3] + Math.max(0, z)]; };
    this.line(at(-0.44, 0, 0.03), at(0.6, 0, 0.03), 0.055, '#9aa7b1'); this.solid([at(-0.36, 0, 0.05), at(0.48, 0, 0.05), at(-0.4, 0.07, 0.2), at(0.5, 0.07, 0.2), at(-0.4, -0.07, 0.2), at(0.5, -0.07, 0.2)], '#eef2f5', 0.03);
    this.solid([at(-0.42, 0.13, 0.2), at(-0.42, -0.13, 0.2), at(0.5, 0.13, 0.2), at(0.5, -0.13, 0.2), at(0.6, 0, 0.27), at(0.42, 0.12, 0.38), at(0.42, -0.12, 0.38), at(0.12, 0.13, 0.52), at(0.12, -0.13, 0.52), at(-0.44, 0.14, 0.86), at(-0.44, -0.14, 0.86), at(-0.04, 0.14, 0.84), at(-0.04, -0.14, 0.84)], '#15181c', 0.05);
    this.line(at(0.0, 0, 0.8), at(0.36, 0, 0.42), 0.07, 'rgba(236,241,245,.8)'); this.line(at(-0.3, 0.15, 0.35), at(0.3, 0.14, 0.32), 0.035, 'rgba(255,255,255,.25)');
  }

  // a bent shaft, tape at the knob, and the blade with its curve
  stick(q, hand, blade) {
    if (this.K.zebra) return; const g = this.g, G = this.c.gear(this.p), P = this.c.P, hs = q.hs, d = unit([blade[0] - hand[0], blade[1] - hand[1], blade[2] - hand[2]]), heel = add(add(blade, d, -0.22), [0, 0, 0.04]), butt = add(hand, d, -0.42), z = blade[2];
    const bow = t => { const o = mix(butt, heel, t), b = 4 * t * (1 - t) * 0.62; return [o[0] + q.fx[0] * b, o[1] + q.fx[1] * b, o[2]]; }, run = (a, b, w, c) => { g.beginPath(); let s = 0; for (let i = 0; i <= 6; i++) { const o = P(...bow(lerp(a, b, i / 6))); s += o[2] / 7; g.lineTo(o[0], o[1]); } g.strokeStyle = c; g.lineWidth = w * s; g.stroke(); };
    g.lineCap = 'butt'; g.lineJoin = 'round'; run(0, 1, 0.16, 'rgba(8,10,14,.55)'); run(0, 1, 0.105, G.shaft); run(0.5, 0.86, 0.055, G.brand); run(0, 1, 0.022, 'rgba(255,255,255,.4)'); run(0, 0.09, 0.15, '#f1f4f5'); g.lineCap = 'round';
    const a = Math.atan2(d[1], d[0]), b = a - hs * 0.42, B = (t, h) => { const c = b - hs * t * 0.38, w = 0.98 * t; return [heel[0] + Math.cos(a) * 0.16 + Math.cos(c) * w, heel[1] + Math.sin(a) * 0.16 + Math.sin(c) * w, z + h]; };
    this.poly([[heel[0], heel[1], z], B(0.3, 0), B(0.65, 0), B(0.92, 0.02), B(1, 0.12), B(0.93, 0.24), B(0.6, 0.25), B(0.25, 0.27), [heel[0], heel[1], z + 0.34]], G.tape, ['rgba(8,10,14,.75)', 0.085]); const dark = G.tape === '#0c0e11'; for (const t of this.c.s > 1.5 ? [0.35, 0.7] : [0.2, 0.36, 0.52, 0.68, 0.84]) this.line(B(t, 0.02), B(t + 0.04, 0.24), 0.026, dark ? 'rgba(255,255,255,.28)' : 'rgba(20,28,38,.4)');
  }

  // a goalie's arm from shoulder to wrist, all given
  sleeve(a, h, o) { const e = this.bend(a, h, UPPER, FORE, o), K = this.K; this.limb(a, e, 0.38, 0.33, K.body); this.limb(e, h, 0.33, 0.27, K.body, [[0.42, 0.09, K.white ? K.dark : '#ffffff'], [0.58, 0.18, K.trim]]); }
  // trunk of somebody standing at (0, 0): where his hips are, where his chest faces and how far it leans, forward and to the side
  trunk(hip, T, lean, tilt, head, nod) { const u = unit([Math.cos(T) * Math.sin(lean) - Math.sin(T) * tilt, Math.sin(T) * Math.sin(lean) + Math.cos(T) * tilt, Math.cos(lean)]); let s = [-Math.sin(T), Math.cos(T), 0]; s = unit(add(s, u, -dot(s, u))); return { hip, u, s, f: cross(s, u), neck: add(hip, u, SPINE), head, nod, sho: sd => add(add(hip, u, 1.26), s, sd * 0.74) }; }

  player(q) {
    const g = this.g, K = this.K, { hip, u, s, f, T, hs } = q, SK = K.sock || K.body, two = K.white ? K.dark : '#ffffff', L = [], put = (o, fn, k = 0) => L.push([this.far(o) + k, fn]); g.lineJoin = g.lineCap = 'round';
    // legs: skate, sock over the shin pad, and pants, wide and square, down to the knee
    const wide = rot(q.py, 0, 1); for (let i = 0; i < 2; i++) {
      const sd = i ? -1 : 1, F = q.ft[i], n = Math.cos(F[2]), o = Math.sin(F[2]), an = [F[5] - n * 0.14 - n * Math.sin(F[4]) * 0.32, F[6] - o * 0.14 - o * Math.sin(F[4]) * 0.32, F[3] + ANKLE + 0.12 + Math.sin(F[4]) * 0.3], h = [hip[0] + wide[0] * 0.31 * sd, hip[1] + wide[1] * 0.31 * sd, hip[2] - 0.02];
      const fw = rot(q.py + angDiff(F[2], q.py) * 0.5, 1, sd * 0.22); let kn = this.bend(h, an, THIGH, SHIN, [fw[0], fw[1], 0.12]); if (q.kn > 0 && sd === hs) kn = mix(kn, [q.kx[0] / S, q.kx[1] / S, 0.26], q.kn);
      put(mix(kn, an, 0.6), () => { this.skate(F); this.limb(kn, an, 0.265, 0.175, SK, K.zebra ? null : [[0.36, 0.09, two], [0.5, 0.19, K.trim], [0.64, 0.09, two]]); });
      put(mix(h, kn, 0.5), () => { this.limb(h, kn, 0.45, 0.35, K.pants); const w = [wide[0] * sd, wide[1] * sd, 0]; if (dot(w, this.c.E) > -0.35) this.line(add(h, w, 0.36), add(kn, w, 0.28), 0.085, K.trim === K.pants ? K.body : K.trim); });
    }
    put(add(hip, u, -0.2), () => this.limb(add(hip, s, -0.24), add(hip, s, 0.24), 0.47, 0.47, K.pants), 0.02);
    put(add(hip, u, 0.85), () => this.jersey(q)); put(add(q.neck, [0, 0, 0.5]), () => this.head(q), -0.1);
    // the stick from his top hand to where the blade has to be, and both arms on to it
    const bl = [q.bx / this.c.s, q.by / this.c.s, 0.05 + Math.max(0, q.z) ** 2 * 3.5], sho = sd => add(add(hip, u, 1.27), s, sd * 0.66), reach = (a, h, m) => { const d = away(a, h); return d > m ? mix(a, h, m / d) : h; }; let hand = reach(sho(-hs), q.hand, UPPER + FORE - 0.03); { const d = away(hand, bl), m = clamp(d, 3.0, 4.7); if (d !== m && !K.zebra && q.yay < 0.3) hand = reach(sho(-hs), mix(bl, hand, m / d), UPPER + FORE - 0.03); }
    const l = away(hand, bl), low = reach(sho(hs), mix(mix(hand, bl, clamp(q.grip / l, 0.15, 0.62)), q.free, clamp(q.one, 0, 1)), UPPER + FORE - 0.03);
    const arm = (sd, h) => {
      const a = sho(sd), o = add(add([0, 0, -1], s, sd * 0.5), f, -0.6), e = this.bend(a, h, UPPER, FORE, o), w = mix(e, h, 0.74), ex = add(h, unit([h[0] - e[0], h[1] - e[1], h[2] - e[2]]), 0.1);
      put(mix(a, e, 0.4), () => { this.limb(a, e, 0.335, 0.26, K.body, K.zebra ? [[0.25, 0.1, '#1a1d22'], [0.55, 0.1, '#1a1d22'], [0.85, 0.1, '#1a1d22']].concat(K.arm ? [[0.68, 0.26, K.arm]] : []) : null); }, -0.12);
      put(mix(e, h, 0.6), () => { this.limb(e, w, 0.26, 0.205, K.body, K.zebra ? [[0.3, 0.1, '#1a1d22'], [0.7, 0.1, '#1a1d22']] : [[0.34, 0.08, two], [0.5, 0.17, K.trim], [0.66, 0.08, two]]); if (K.zebra) { this.limb(w, ex, 0.12, 0.13, K.glove); return; } this.limb(mix(e, h, 0.7), ex, 0.232, 0.185, K.glove, [[0.1, 0.09, K.trim], [0.6, 0.03, '#0c0e11'], [0.8, 0.03, '#0c0e11']]); }, -0.2);
    };
    arm(-hs, hand); arm(hs, low); put(mix(hand, bl, 0.35), () => this.stick(q, hand, bl), Math.max(0, Math.max(this.far(hand), this.far(low)) - this.far(mix(hand, bl, 0.35))) - 0.15);
    for (const [, fn] of L.sort((a, b) => b[0] - a[0])) fn();
  }
}
root.HockeyBody = { pose, Painter };
})(window);
