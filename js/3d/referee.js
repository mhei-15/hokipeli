// The referee on the card of a penalty (Scene.signal() in scene.js): the one from the ice, by himself, making the signal of the foul twice within a second and then holding it.
// The signals are after the written descriptions in rulebooks, as their pictures could not be opened. On the ice his hands are gloves painted as skin; here he has hands of his own, as some signals need an open one.
(function (root) {
'use strict';
const { tools: { nets, smin, smax, ell, box, cone, sm, lerp, clamp, add, unit, dot, cross, frame }, BONES, B, HEAD } = root.Skater3D, hyp = Math.hypot;
const UPPER = 1.08, FORE = 1.12, THIGH = 1.52, SHIN = 1.42; // as in body.js

// ---------- hands ----------
// In a frame of their own, that of a left hand: x along the forearm towards the fingers, y out of its back, z to the thumb. Whatever is nearer to the elbow than CUFF is painted as the black cuff, as on the ice (gl.js, 5)
const knuckles = [-0.115, -0.04, 0.037, 0.112], wrist = p => cone(p, [-0.22, 0, 0], [-0.06, 0, 0], 0.098, 0.096);
const FAR = 0.2, HANDS = { // so far out there are no fingers, which saves most of the work
  fist(x, y, z) { const p = [x, y, z]; let d = smin(box(x - 0.03, y - 0.01, z, 0.13, 0.1, 0.15, 0.08), wrist(p), 0.07); if (d > FAR) return d; for (const k of knuckles) d = smin(d, cone(p, [0.15, 0.055, k], [0.14, -0.085, k], 0.048, 0.046), 0.022); return smin(d, cone(p, [0.0, -0.08, 0.13], [0.15, -0.13, 0.02], 0.052, 0.045), 0.025); },
  open(x, y, z) { const p = [x, y, z]; let d = smin(box(x - 0.06, y, z, 0.16, 0.055, 0.15, 0.05), wrist(p), 0.08); if (d > 0.45) return d; knuckles.forEach((k, i) => { d = smin(d, cone(p, [0.18, 0, k], [[0.39, 0.45, 0.47, 0.43][i], -0.01, k * 1.06], 0.043, 0.033), 0.018); }); return smin(d, cone(p, [0.0, -0.01, 0.12], [0.2, -0.03, 0.235], 0.055, 0.038), 0.04); },
  // round a wrist that runs along z
  clasp(x, y, z) { const p = [x, y, z]; let d = smin(box(x - 0.04, y - 0.06, z, 0.13, 0.055, 0.15, 0.05), wrist(p), 0.08); if (d > 0.3) return d; for (const k of knuckles) d = Math.min(d, smin(cone(p, [0.16, 0.04, k], [0.25, -0.08, k], 0.048, 0.045), cone(p, [0.25, -0.08, k], [0.14, -0.2, k], 0.045, 0.04), 0.02)); return smin(d, cone(p, [0.0, 0, 0.13], [0.09, -0.19, 0.17], 0.052, 0.042), 0.04); },
};
function hand(f, sd, h) { // sd: 1 the left one, -1 the right one, its mirror image
  const F = (x, y, z) => f(x, y * sd, z), m = nets(F, [-0.5, -0.32, -0.24], [0.56, 0.32, 0.32], h), n = m.P.length, flat = (L, k) => { const a = new Float32Array(n * 3); L.forEach((p, i) => a.set(p, i * 3)); return a; }, pos = flat(m.P);
  const ao = m.P.map((p, i) => { let o = 0, k = 1; for (const s of [0.03, 0.07, 0.14]) { o += k * Math.max(0, s - F(...add(p, m.N[i], s))) / s; k *= 0.6; } return clamp(1 - o * 0.7, 0.2, 1); }), wgt = new Uint8Array(n * 4); for (let i = 0; i < n; i++) wgt[i * 4] = 255;
  return { pos, nor: flat(m.N), bind: pos, bone: new Uint8Array(n * 4), wgt, mat: new Uint8Array(n).fill(5), ao: new Float32Array(ao), idx: new Uint32Array(m.I), glass: new Uint32Array(0) };
}
const made = {}, hands = k => made[k] || (made[k] = [1, -1].map(sd => hand(HANDS[k], sd, 0.03))); // both of one kind, kept: if the phone takes the graphics away they only have to be handed over again

// ---------- signals ----------
// k: how far a stroke has got, 0 to 1: there, back again, and there once more within a second, then it stays
const ease = (a, b, t) => sm(0, 1, clamp((t - a) / (b - a), 0, 1)), twice = t => t < 0.46 ? ease(0.02, 0.3, t) : t < 0.68 ? 1 - ease(0.46, 0.68, t) : ease(0.68, 0.94, t), TURN = Math.PI * 2, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
// What each of them is, at t seconds. L, R: his left and right hand: at: where, from the middle between his shoulders, in feet ahead, to his left and up; to, up: where the fingers and the thumb point; as: which hand, a fist if nothing is said; out: where the elbow goes.
// yaw: how far round to his own right he is looked at from; lean, low: bent forward, and in the knees. leg: the hand is on his leg instead, that far from it
const SIGNALS = {
  Tripping: t => { const k = twice(t); return { yaw: 0.7, lean: 0.95, low: 0.62, far: true, R: { leg: lerp(1.05, 0.13, k), as: 'open', out: [-0.6, -1, 0.4] }, L: { thigh: true, out: [-0.3, 1, 0.3] } }; },
  Hooking: t => { const k = twice(t); return { yaw: 0.5, lean: 0.08 - 0.12 * k, R: { at: mix([1.7, -0.22, -0.1], [0.8, -0.3, -0.72], k), to: [1, 0.25, 0.1], up: [0, 0.3, 1], out: [-1, -0.9, -0.5] }, L: { at: mix([1.95, 0.14, -0.05], [0.98, 0.14, -0.7], k), to: [1, -0.35, 0.1], up: [0, -0.3, 1], out: [-1, 0.9, -0.5] } }; },
  Slashing: t => { const k = twice(t); return { yaw: 0.3, lean: 0.06, R: { at: mix([1.05, -0.5, 0.7], [1.04, 0.06, -0.14], k), to: mix([0.3, 0.35, 0.9], [0.2, 1, -0.06], k), up: mix([-0.9, 0, 0.4], [-0.1, 0.05, 1], k), as: 'open', out: [0.1, -0.75, -1] }, L: { at: [1.22, -0.42, -0.42], to: [0.5, -0.85, 0], up: [0, 0, 1], out: [-0.3, 1, -0.5] } }; },
  Holding: t => { const k = twice(t); return { yaw: 0.25, lean: 0.02, L: { at: [1.02, 0.12, 0.3], to: [0.02, -0.12, 1], up: [-0.5, -1, 0], out: [-0.2, 0.5, -1] }, R: { at: mix([1.1, -0.6, -0.4], [1.1, -0.06, 0.02], k), to: [0.12, 1, 0.1], up: [0, -0.1, 1], as: k > 0.8 ? 'clasp' : 'open', out: [-0.1, -0.8, -1] } }; },
  Interference: t => { const k = ease(0.02, 0.42, t); return { yaw: 0.25, lean: 0.02, R: { at: mix([1.0, -0.42, -0.6], [0.72, 0.5, 0.2], k), to: [-0.1, 0.8, 0.75], up: [-0.3, -0.75, 0.8], out: [0.1, -0.7, -1] }, L: { at: mix([1.0, 0.42, -0.6], [1.08, -0.5, 0.2], k), to: [-0.1, -0.8, 0.75], up: [-0.3, 0.75, 0.8], out: [0.1, 0.7, -1] } }; },
  Roughing: t => { const k = twice(t); return { yaw: 0.45, lean: 0.03, tilt: 0.06 * k, R: { at: mix([0.6, -0.75, -0.1], [2.0, -2.35, 0.06], k), to: mix([0.5, -0.8, 0.3], [0.6, -1, 0], k), up: [1, 0, 0.2], out: [-0.5, -0.4, -1] }, L: { at: [0.35, 0.95, -1.3], to: [0.5, -0.1, -1], up: [1, 0, 0.4], out: [-1, 0.6, 0] } }; },
  Charging: t => { const a = 4.3 + ease(-0.15, 0.98, t) * TURN * 2, r = 0.27, c = [1.0, 0, -0.3], at = (q, y) => [c[0] + Math.cos(q) * r, y, c[2] + Math.sin(q) * r]; return { yaw: 0.3, lean: 0.04, R: { at: at(a, 0.16), to: [0.1, 1, 0], up: [0.5, 0, 1], out: [0, -1, -0.45] }, L: { at: at(a + Math.PI, -0.16), to: [0.1, -1, 0], up: [0.5, 0, 1], out: [0, 1, -0.45] } }; },
  Boarding: t => { const k = twice(t); return { yaw: 0.2, lean: 0.04, L: { at: [1.06, 0.4, -0.2], to: [0.2, -0.1, 1], up: [-0.7, -0.75, 0], as: 'open', out: [-0.1, 1, -1] }, R: { at: mix([1.15, -0.54, -0.25], [1.22, 0.06, -0.04], k), to: [-0.3, 1, 0.06], up: [0.2, 0, 1], out: [-0.1, -0.8, -0.9] } }; },
};
const bend = (a, b, l1, l2, o) => { let d = add(b, a, -1), l = hyp(...d); const most = l1 + l2 - 0.02; if (l > most) { d = d.map(v => v * most / l); l = most; b = add(a, d); } const m = (l * l + l1 * l1 - l2 * l2) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - m * m)), u = unit(d), n = unit(add(o, u, -dot(o, u))); return [add(add(a, u, m), n, h), b]; };
// his joints as frames() in model.js wants them: he stands at the origin and looks along x
function stand(kind, t) {
  const Q = SIGNALS[kind](t), lean = Q.lean, low = Q.low || 0, hip = [-Math.sin(lean) * 0.6, 0, 3.22 - low], u = unit([Math.sin(lean), -(Q.tilt || 0), Math.cos(lean)]), s = unit(add([0, 1, 0], u, -u[1])), f = cross(s, u), mid = add(hip, u, 1.27), look = Q.yaw * -0.55, nod = lean * 0.45, hc = Math.cos(look), hn = Math.sin(look), nc = Math.cos(nod), nn = Math.sin(nod);
  const at = v => add(add(add(mid, f, v[0]), s, v[1]), u, v[2]), way = v => unit([0, 1, 2].map(i => f[i] * v[0] + s[i] * v[1] + u[i] * v[2])), legs = Object.fromEntries([1, -1].map(sd => { const h = add(add(hip, s, sd * 0.31), [0, 0, 1], -0.02), yaw = sd * 0.16, fx = [Math.cos(yaw), Math.sin(yaw), 0], o = [0.02, sd * 0.5, 0], an = add(add(o, fx, -0.15), [0, 0, 1], 0.56), [kn] = bend(h, an, THIGH, SHIN, [1, sd * 0.25, 0]); return [sd, { hip: h, kn, an, yaw, foot: frame(o, fx, [-fx[1], fx[0], 0], [0, 0, 1]) }]; }));
  const arm = sd => { const H = sd > 0 ? Q.L : Q.R, sho = add(mid, s, sd * 0.63), G = legs[sd]; let to, up, aim; if (H.leg !== undefined) { const c = add(G.kn, add(G.an, G.kn, -1), 0.3), side = unit([0.25, sd, 0.15]); aim = add(c, side, H.leg + 0.16); to = unit([0.45, -sd * 0.1, -1]); up = [1, 0, 0.5]; } else if (H.thigh) { aim = add(add(G.hip, add(G.kn, G.hip, -1), 0.82), [0.34, 0, 0.27]); to = [0.5, -sd * 0.5, -0.7]; up = [0.4, -sd, 0]; } else { aim = at(H.at); to = way(H.to); up = way(H.up); } const pole = way(H.out), [elb, hand] = bend(sho, aim, UPPER, FORE, pole), x = unit(to), z = unit(add(up, x, -dot(up, x))); return { sho, elb, hand, pole, grip: z, as: H.as || 'fist', held: frame(hand, x, cross(z, x), z) }; }, A = { 1: arm(1), [-1]: arm(-1) };
  const far = frame([0, 0, -9], [1, 0, 0], [0, 1, 0], [0, 0, 1]); return { Q, arms: A, J: { hip, fwd: [1, 0, 0], u, s, f, left: [0, 1, 0], head: frame(add(add(add(hip, u, 1.82), [hc * 0.13, hn * 0.13, 0]), [0, 0, 1], 0.2), [hc * nc, hn * nc, -nn], [-hn, hc, 0], [hc * nn, hn * nn, nc]), arm: sd => A[sd], leg: sd => legs[sd], stick: { butt: far.o, mid: far.o, end: far.o, d: far.x, side: far.y, blade: far } } };
}
// a frame as the matrix of a bone
const matrix = (F, out, i, k = 1) => { const o = i * 16; for (let r = 0; r < 3; r++) { out[o + r] = F.x[r] * k; out[o + 4 + r] = F.y[r] * k; out[o + 8 + r] = F.z[r] * k; out[o + 12 + r] = F.o[r]; } out[o + 3] = out[o + 7] = out[o + 11] = 0; out[o + 15] = 1; };
// Who stands there at t: the bones of the man, and of each hand which one it is and its bones. The gloves of the model shrink to nothing inside the cuffs
function pose(kind, t) {
  const { Q, arms, J } = stand(kind, t), man = root.Skater3D.skin(J, 0, 0, 1, new Float32Array(BONES * 16)); return { yaw: Q.yaw, far: !!Q.far, man, hands: [1, -1].map(sd => { const A = arms[sd], b = new Float32Array(BONES * 16); matrix(A.held, man, sd > 0 ? B.haL : B.haR, 0); matrix(A.held, b, 0); return { as: A.as, i: sd > 0 ? 0 : 1, sd, b }; }) };
}
// how long it moves. After that the picture stands still
root.Referee3D = { pose, hands, KINDS: Object.keys(HANDS), SIGNALS, LASTS: 1 };
})(typeof window !== 'undefined' ? window : globalThis);
