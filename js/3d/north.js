// The light of the last step of the career's gear (gear.js) that is not on the men themselves: the ribbon their skates leave on the ice, and the wave that runs through a team
// with all four pieces of it after a goal. Only drawn: the match knows nothing of it. Everything goes by the clock of the match, so a slowed replay has the same light, slowly
(function (root) {
'use strict';
const { B } = root.Skater3D, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
// The ribbon. life: how long it stays, in seconds, wide: half of its width in feet, dim: how much of the ice it covers at most: it must never draw the eye from the puck. slow, fast: none is left below
// the one speed, all of it from the other on. party: how much more there is of all that while a wave runs, when nobody plays
const RIBBON = { life: 0.45, wide: 0.9, dim: 0.85, slow: 7, fast: 17, step: 0.025, party: 1.1 }, KEEP = 40, GAP = 0.3, BACK = 0.05, FAR = 60, SIZE = 6;
// The wave: how long after the goal it sets out, how long from man to man, how long each of them shines, how long until the next one, and how many there are
const WAVE = { wait: 0.25, on: 0.17, glow: 0.75, again: 1.5, times: 2 };

// How brightly the gear of this man shines, 0 to 1. From the scorer to those who passed to him, then to the others and last to the goalie
function shine(M, p) {
  const T = p.T, i = M.teams.indexOf(T), t = i < 0 ? -1 : M.t - M.teams[1 - i].g.sad - WAVE.wait, g = M.goals && M.goals[M.goals.length - 1]; if (!(t > 0) || t > WAVE.times * WAVE.again + 2 || M.state === 'play' && M.phase !== 'after') return 0; // never while somebody plays, nor in the next attempt of a shootout
  const first = g ? [g.who, ...g.as] : [], rank = q => q === T.g ? 9 : first.includes(q.a) ? first.indexOf(q.a) - 5 : T.sk.indexOf(q), n = T.sk.reduce((k, q) => k + (q !== p && rank(q) < rank(p) ? 1 : 0), 0);
  let v = 0; for (let k = 0; k < WAVE.times; k++) { const u = (t - k * WAVE.again - n * WAVE.on) / WAVE.glow; if (u > 0 && u < 1) v = Math.max(v, Math.sin(Math.PI * Math.sqrt(u)) ** 2); } return v;
}

class Ribbons {
  constructor() { this.men = new WeakMap(); this.data = new Float32Array(SIZE * 2 * 20 * (KEEP + 3)); this.n = 0; }
  begin() { this.n = 0; }
  // p: the man, b: his bones as skin() gives them, t: the time of the match, joy: shine(). One ribbon for each skate, from where it stands now back along its way
  add(p, b, t, joy) {
    let s = this.men.get(p); if (!s) this.men.set(p, s = { t: -9, x: 0, y: 0, way: [1, 0], L: [] }); const dt = t - s.t, L = s.L, v = hyp(p.vx, p.vy), now = [B.ftL, B.ftR].map((k, i) => { const o = k * 16, y = i ? -0.31 : 0.31; return [b[o] * -0.1 + b[o + 4] * y + b[o + 12], b[o + 1] * -0.1 + b[o + 5] * y + b[o + 13], b[o + 2] * -0.1 + b[o + 6] * y + b[o + 14]]; });
    if (!(dt > -BACK && dt < GAP) || hyp(p.x - s.x, p.y - s.y) > FAR * Math.max(dt, 0) + 1.5) L.length = 0; // somewhere else: a faceoff, a replay
    s.x = p.x; s.y = p.y; if (v > 3) s.way = [p.vx / v, p.vy / v]; const a = smooth((v - RIBBON.slow) / (RIBBON.fast - RIBBON.slow)), more = 1 + RIBBON.party * joy, life = RIBBON.life * more, spot = { t, nx: -s.way[1], ny: s.way[0], f: now.map(q => [q[0], q[1], Math.max(a, joy * 0.8 * smooth(v / 8)) * (1 - smooth((q[2] - 0.2) / 0.9))]) };
    if (dt > 0 || !L.length) { s.t = t; const l = L[L.length - 1]; if (!l || t - l.t >= RIBBON.step) L.push(spot); while (L.length > KEEP || L.length && t - L[0].t > RIBBON.life * (1 + RIBBON.party)) L.shift(); }
    for (let i = 0; i < 2; i++) { let len = 0, last = null; const put = q => { const u = (t - q.t) / life; if (u > 1 && last && last.u >= 1) return; const [x, y, k] = q.f[i]; if (last) len += hyp(x - last.x, y - last.y); const w = RIBBON.wide * (0.55 + 0.45 * Math.min(1, u * 3)) * more ** 0.5, vert = side => { this.data.set([x + q.nx * w * side, y + q.ny * w * side, side, Math.min(1, Math.max(0, u)), len + i * 40 + p.a.num * 7, k * more ** 0.5 * RIBBON.dim], this.n * SIZE); this.n++; }; if (!last) vert(-1); vert(-1); vert(1); last = { x, y, u, end: () => vert(1) }; }; // the first and the last corner twice: so one ribbon hangs on to the next and nothing shows between them
      if (this.n + 2 * KEEP + 8 > this.data.length / SIZE) return; put(spot); for (let j = L.length - 1; j >= 0; j--) if (L[j] !== spot) put(L[j]); if (last) last.end(); }
  }
  get out() { return this.data.subarray(0, this.n * SIZE); }
}
// Three curtains of light side by side, green, blue and violet, in folds that wander. They are laid over the ice, which is nearly white: so they tint it rather than shine. Round the puck (uPuck) they give way, so that it always lies on plain ice
const VERT = `layout(location=0) in vec4 aPos; layout(location=1) in vec2 aHow; uniform mat4 uVP; out vec3 vQ; out float vK; out vec2 vP; void main() { vP = aPos.xy; gl_Position = uVP * vec4(aPos.xy, .035, 1.); vQ = vec3(aPos.zw, aHow.x); vK = aHow.y; }`;
const FRAG = `in vec3 vQ; in float vK; in vec2 vP; out vec4 o; uniform float uTime; uniform vec2 uPuck;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() { float u = vQ.y, s = vQ.z, v = vQ.x + u * .5 * sin(s * .55 + uTime * 2.), fold = noise(vec2(s * 1.1, uTime * 1.3 + v)), h = clamp(v * .5 + .5 + (fold - .5) * .5, 0., 1.); vec3 c = mix(mix(vec3(.04, .78, .5), vec3(.12, .55, .95), smoothstep(.25, .6, h)), vec3(.55, .25, .92), smoothstep(.55, .9, h));
  o = vec4(c, min(vK, .8) * pow(max(1. - u, 0.), 1.35) * smoothstep(1., .4, abs(v)) * (.74 + .5 * fold) * smoothstep(1.4, 4.5, length(vP - uPuck))); }`;
root.North3D = { Ribbons, shine, VERT, FRAG, SIZE, RIBBON, WAVE };
})(typeof window !== 'undefined' ? window : globalThis);
