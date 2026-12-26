// The jerseys, as cloth: hem and sleeves lag behind the man who wears them, fall under him when he leans, stream back at speed and swing on when he stops, turns or is hit.
// Four points of each jersey hang on damped springs, two at the hem, one at each elbow. The shader (SWING, used by gl.js) moves the cloth round them, always away from the
// body rather than into it, so nothing under it comes through. Only drawn: the match knows nothing of it, and rules and saves go by the man himself
(function (root) {
'use strict';
const { B, HIP } = root.Skater3D, hyp = Math.hypot, TAU = Math.PI * 2;
// where the points are on the sculpted man, and on which bone. pull: how firmly the cloth comes back, damp: how soon it is still again, air: how much the wind does,
// down: how far it hangs, most: how far it ever gets away from him. Feet on the rink, on men as large as they are drawn in play
const HEM = { pull: 78, damp: 6, air: 0.75, down: 0.17, most: 0.42 }, SLEEVE = { pull: 125, damp: 10, air: 1, down: 0.15, most: 0.3 };
const POINTS = [[B.pelvis, [-0.05, 0.5, HIP - 0.3], HEM], [B.pelvis, [-0.05, -0.5, HIP - 0.3], HEM], [B.foL, [0, 1.52, HIP + 0.28], SLEEVE], [B.foR, [0, -1.52, HIP + 0.28], SLEEVE]], N = POINTS.length;
const STEP = 1 / 120, GAP = 0.3, BACK = 0.05, FAST = 45, WRAP = TAU * 10; // a longer gap than that and he is somewhere else: a faceoff, a replay. A pause, or waiting for a friend's phone, draws the last step again and so goes back a hair (BACK): then nothing moves

class Cloth {
  constructor() { this.men = new WeakMap(); }
  // p: the man, b: his bones as skin() gives them, t: the time of the match, k: how large he is drawn (feet on the rink for a foot of his), loose: 1, less for a goalie, whose
  // jersey is held by what he wears under it. Returns what the shader wants: how far each point is from its place, then how high the folds are and how far they have run
  hang(p, b, t, k, loose) {
    let s = this.men.get(p); if (!s) this.men.set(p, s = { t: -1, at: new Float64Array(N * 3), off: new Float64Array(N * 3), v: new Float64Array(N * 3), run: 0, stir: 0, out: new Float32Array(N * 3 + 3) });
    const { at, off, v, out } = s, dt = t - s.t; if (dt <= 0 && dt > -BACK) return out; let fresh = !(dt > 0 && dt < GAP), speed = 0, shake = 0; const now = [0, 0, 0], mean = [0, 0, 0];
    for (let i = 0; i < N && !fresh; i++) if (i < 2) { this.place(b, i, now); if (!(hyp(now[0] - at[i * 3], now[1] - at[i * 3 + 1], now[2] - at[i * 3 + 2]) <= FAST * dt + 1.5)) fresh = true; }
    const n = fresh ? 1 : Math.ceil(dt / STEP - 1e-6), h = dt / n;
    for (let i = 0; i < N; i++) {
      const o = i * 3, C = POINTS[i][2]; this.place(b, i, now); if (fresh) { for (let j = 0; j < 3; j++) { off[o + j] = j === 2 ? -C.down : 0; at[o + j] = now[j]; v[o + j] = NaN; } continue; }
      let l = 0; for (let j = 0; j < 3; j++) { mean[j] = (now[j] - at[o + j]) / dt; l += mean[j] ** 2; at[o + j] = now[j]; } l = Math.sqrt(l); if (l > FAST) for (let j = 0; j < 3; j++) mean[j] *= FAST / l; if (i < 2) speed += Math.min(l, FAST) / 2;
      for (let j = 0; j < 3; j++) { if (v[o + j] !== v[o + j]) v[o + j] = mean[j]; let q = off[o + j], w = v[o + j]; const rest = j === 2 ? -C.down : 0; for (let m = 0; m < n; m++) { w += h * (-C.pull * (q - rest) - C.damp * (w - mean[j]) - C.air * w); q += h * (w - mean[j]); } off[o + j] = q; v[o + j] = w; if (i < 2) shake += Math.abs(w - mean[j]) / 2; }
    }
    if (fresh) { s.stir = 0; s.t = t; } else { s.t = t; s.stir += (Math.min(1, speed / 32 + shake / 14) - s.stir) * (1 - Math.exp(-dt * 6)); s.run = (s.run + dt * (speed * 0.42 + shake * 0.3)) % WRAP; }
    const z = loose * k / 1.75; for (let i = 0; i < N; i++) { const o = i * 3, l = hyp(off[o], off[o + 1], off[o + 2]), f = z / Math.sqrt(1 + (l / POINTS[i][2].most) ** 2); for (let j = 0; j < 3; j++) out[o + j] = off[o + j] * f; }
    out[N * 3] = z * (0.025 + 0.06 * s.stir); out[N * 3 + 1] = s.run; return out;
  }
  place(b, i, to) { const [q, a] = POINTS[i], o = q * 16; for (let r = 0; r < 3; r++) to[r] = b[o + r] * a[0] + b[o + 4 + r] * a[1] + b[o + 8 + r] * a[2] + b[o + 12 + r]; }
}
// w: a point of the jersey on the rink, n: its normal (as long as he is large), m: its bones. The weights say what is sleeve and what trunk; h and s are how loose the cloth is there,
// nothing at the shoulders and at the cuffs. A normal leans by how much further out the cloth is a little lower down, or the light would not show that anything moves
const SWING = `
uniform vec3 uCloth[${N + 1}];
float give(vec3 o, vec3 n) { return .1 + .9 * smoothstep(-.3, .6, dot(o, n) / (length(o) + .03)); }
void swing(inout vec3 w, inout vec3 n, mat3 m, vec3 p, vec4 bone, vec4 wgt) {
  float k = length(n), arm = dot(step(2.5, bone) * step(bone, vec4(8.5)), wgt), sd = p.y < 0. ? -1. : 1., amp = uCloth[${N}].x, run = uCloth[${N}].y; vec3 N = n / k; float kk = dot(m[2], m[2]);
  float u = clamp((4.6 - p.z) / 1.45, 0., 1.), h = u * u * (3. - 2. * u) * (1. - arm), dh = -6. * u * (1. - u) / 1.45 * (1. - arm); vec3 o = mix(uCloth[1], uCloth[0], smoothstep(-.6, .6, p.y)); float g = give(o, N);
  float s = (abs(p.y) - .63) * .669 - (p.z - 4.77) * .743, a = clamp((s - .4) / .8, 0., 1.), c = clamp((2. - s) / .5, 0., 1.), e = a * a * (3. - 2. * a) * c * c * (3. - 2. * c) * arm, de = (6. * a * (1. - a) / .8 * c * c * (3. - 2. * c) - 6. * c * (1. - c) / .5 * a * a * (3. - 2. * a)) * arm; vec3 q = p.y > 0. ? uCloth[2] : uCloth[3]; float r = give(q, N);
  float an = atan(p.y, p.x), f1 = 3. * an + 4.6 * p.z + run, f2 = 5. * an - 3.4 * p.z + 1.7 * run + 2., f3 = 7. * s - 1.3 * run + sd, high = amp * h * (.35 + .65 * g), low = amp * e * .8; // the folds: round the trunk, and along the sleeves
  vec3 way = vec3(0., sd * .669, -.743), lean = vec3(0., 0., dh * g * max(dot(o, N), 0.) + high * (4.6 * cos(f1) - 2. * cos(f2))) + vec3(-p.y, p.x, 0.) / max(dot(p.xy, p.xy), .04) * high * (3. * cos(f1) + 3. * cos(f2)) + way * (de * r * max(dot(q, N), 0.) + low * 7. * cos(f3));
  w += (o - N * min(dot(o, N), 0.)) * h * g + (q - N * min(dot(q, N), 0.)) * e * r + N * (high * (1.2 + sin(f1) + .6 * sin(f2)) + low * (1. + sin(f3))); w.z = max(w.z, .05); n = N - m * lean / kk; }
`;
root.Cloth3D = { Cloth, SWING, N };
})(typeof window !== 'undefined' ? window : globalThis);
