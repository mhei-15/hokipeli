// Whose face is whose, in 3D. There is one head (model.js); jaw, chin and nose are moved, and beards and hair grown, in the shader (GROW below, used by gl.js), so a face costs a
// frame next to nothing. All of it follows from the player's name: the same man looks the same in every game, on every phone and in every club. The faces are made up, all of them:
// nobody's is meant to be like that of the real player whose name he has
(function (root) {
'use strict';
// shapes (a nose much longer than these comes through visor or cage): how much wider the jaw is than the sculpted one, how much longer the lower face, how much longer the nose, how much wider that is, how heavy the brows are
const HEADS = [
  { jaw: 0.08, long: -0.07, nose: -0.01, wide: 0, brow: 0.4 },         // plain
  { jaw: 0.21, long: -0.08, nose: -0.015, wide: 0.35, brow: 0.8 }, // square
  { jaw: 0.0, long: -0.03, nose: 0.012, wide: -0.1, brow: 0.3 },     // long, with a long nose
  { jaw: 0.17, long: -0.1, nose: -0.04, wide: 0.15, brow: 0.2 }, // round, snub nose
  { jaw: 0.05, long: -0.075, nose: 0.0, wide: 0.5, brow: 0.6 },   // broad nose
  { jaw: -0.06, long: -0.055, nose: 0.005, wide: -0.15, brow: 0.1 }, // narrow
  { jaw: 0.19, long: -0.04, nose: 0.01, wide: 0.2, brow: 1 }     // big jaw, heavy brows
];
// beards: [how thick on the cheeks, over the lip, on the chin; how far it stands out in feet; how many in a hundred have one like that]
const BEARDS = { shaven: [0.08, 0.08, 0.1, 0, 27], stubble: [0.42, 0.42, 0.45, 0.004, 26], full: [1, 1, 1, 0.026, 18], long: [1, 1, 1, 0.042, 8], moustache: [0.12, 1, 0.14, 0.024, 11], goatee: [0.2, 1, 1, 0.03, 10] };
const SKINS = [['#edc3a9', 14], ['#e2b093', 24], ['#d9a385', 20], ['#cf9877', 13], ['#b67c58', 10], ['#8f5d40', 10], ['#6b4430', 9]], DEEP = 5; // from this one on hair is dark
const HAIRS = [['#0f0c0a', 16], ['#2a1a10', 26], ['#4a2f1b', 22], ['#6e4a2a', 12], ['#947453', 11], ['#b89e78', 7], ['#7d4127', 6]], DARK = 2;
// how far the hair hangs out from under the helmet, 0 (not at all) to 1
const LOCKS = [[0, 58], [0.75, 22], [1, 20]];
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h; };
const dice = (name, what) => { let h = hash(what + ' ' + name); h = Math.imul(h ^ h >>> 15, 2246822519); h = Math.imul(h ^ h >>> 13, 3266489917); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const draw = (L, u) => { let n = u * L.reduce((s, l) => s + l[l.length - 1], 0); for (let i = 0; i < L.length; i++) if ((n -= L[i][L[i].length - 1]) < 0) return i; return L.length - 1; };
// what somebody of that name looks like: numbers of the tables above
function of(name) {
  name = String(name || ''); const skin = draw(SKINS, dice(name, 'skin')), hair = draw(skin >= DEEP ? HAIRS.slice(0, DARK) : HAIRS, dice(name, 'hair'));
  return { head: Math.floor(dice(name, 'head') * HEADS.length), beard: Object.keys(BEARDS)[draw(Object.values(BEARDS), dice(name, 'beard'))], skin, hair, locks: draw(LOCKS, dice(name, 'locks')) };
}
// the same for the shader: colours as text, the rest as three numbers each
function look(name) { const f = of(name), H = HEADS[f.head], b = BEARDS[f.beard]; return { uSkinC: SKINS[f.skin][0], uHairC: HAIRS[f.hair][0], uShape: [H.jaw, H.long, H.nose], uFuzz: b.slice(0, 3), uGrow: [LOCKS[f.locks][0], b[3], H.brow], uWide: H.wide }; }

// q: a point of the head as it was sculpted, from its middle: x ahead, y to the left, z up. fuzz(): where hair grows on a face, 0 to 1, by the three numbers of uFuzz
const FUZZ = `
float slope(float a, float b, float v) { float t = clamp((v - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); } // smoothstep, but also for a > b, which GLSL leaves open
float fuzz(vec3 q, vec3 k) { float v = abs(q.y), low = slope(-.6, -.5, q.z), line = -.03 - max(0., q.x - .08) * .72;
  float cheek = slope(.02, -.035, q.z - line) * slope(-.12, .02, q.x), m = q.z + v * v * 4., over = slope(-.236, -.216, m) * slope(-.148, -.166, m) * slope(.135, .1, v) * step(.2, q.x), chin = slope(.12, .085, v) * slope(-.262, -.285, q.z) * step(.12, q.x);
  float mouth = slope(.095, .075, v) * slope(-.29, -.272, q.z) * slope(-.2, -.222, q.z) * step(.2, q.x); return low * max(max(k.x * cheek * (1. - mouth), k.y * over), k.z * chin); }
`;
// moves a point of the head (what stuff it is of: aMat) to where it is on this one
const GROW = `
uniform vec3 uShape, uFuzz, uGrow; uniform float uWide;` + FUZZ + `
vec3 grow(vec3 p, vec3 n, float mat) { vec3 q = p - vec3(.13, 0., 5.52);
  if (mat == 19.) { if (uGrow.x == 0.) return vec3(.13, 0., 5.52); float k = 1. - uGrow.x; q.x += max(0., -.2 - q.x) * k; q.z += max(0., -.2 - q.z) * k; return q + vec3(.13, 0., 5.52); }
  if (mat == 4.) { float b = fuzz(q, uFuzz) * uGrow.y; q += n * b * (.45 + .55 * slope(.05, .3, q.x)); q.z -= b * 1.1 * slope(-.32, -.44, q.z) * slope(.05, .25, q.x);
    float o = slope(.34, .43, q.x) * slope(.09, .06, abs(q.y)) * slope(.02, -.1, q.z) * slope(-.2, -.16, q.z); q.x += uShape.z * o; q.y *= 1. + uWide * o; }
  float neck = slope(-.66, -.48, q.z); q.y *= 1. + (uShape.x * slope(-.02, -.3, q.z) + .17 * slope(-.29, -.4, q.z)) * neck; q.z -= uShape.y * slope(-.1, -.4, q.z) * neck; return q + vec3(.13, 0., 5.52); }
`;
root.Faces3D = { of, look, HEADS, BEARDS, SKINS, HAIRS, LOCKS, GROW, FUZZ };
})(typeof window !== 'undefined' ? window : globalThis);
