// The skaters' bodies: a skeleton in three dimensions, worked out once a frame, and the drawing of it. Both cameras use it, each with a projection of its own.
// Units are feet on a man six feet tall, from the point on the ice under him: x and y as in the rink, z up. A camera draws him larger than life by its `s`.
(function (root) {
'use strict';
const { clamp, lerp, hyp, sgn, angDiff, CLIPS, AT, clipAt, BODY, heavy } = root.Hockey, TAU = Math.PI * 2, S = BODY;
const THIGH = 1.52, SHIN = 1.42, LEG = THIGH + SHIN, ANKLE = 0.42, SPINE = 1.62, UPPER = 1.08, FORE = 1.12, FONT = '"Sofia Sans Extra Condensed","Arial Narrow",sans-serif';
const smooth = q => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); }, rot = (a, x, y) => { const c = Math.cos(a), n = Math.sin(a); return [x * c - y * n, x * n + y * c]; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => hyp(a[0], a[1], a[2]) || 1e-6, unit = a => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; }, away = (a, b) => len([a[0] - b[0], a[1] - b[1], a[2] - b[2]]);

// ---------- how a sweater is sewn ----------
// The same for every way of drawing it, the pictures in the menus too: yoke over the shoulders and the line along its edge; arm, hem and sock: five narrow stripes each, from the shoulder,
// the bottom and the ankle on, where the ground's own colour makes a gap; ground: of the socks; edge: round the number; name: of the letters on the yoke.
// The clubs say so themselves (sew, made by kit() in league.js). A kit without it gets one stripe with an edge in white, or in grey on a white sweater
const sewn = new WeakMap(), glow = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11) / 255; };
function seams(K) {
  let Q = sewn.get(K); if (Q) return Q; const two = K.white ? K.dark : '#ffffff', one = [two, K.trim, K.trim, K.trim, two];
  Q = Object.assign({ yoke: K.white || K.num !== '#ffffff' ? K.trim : K.dark, line: two, arm: one, hem: [K.trim, K.trim, K.trim, K.body, two], sock: one, ground: K.sock || K.body, edge: K.num === '#ffffff' ? K.dark : K.white || K.num === K.trim ? K.body : K.trim }, K.sew);
  Q.name = glow(Q.yoke) < 0.52 ? '#ffffff' : glow(K.num) < 0.55 ? K.num : '#15161a'; sewn.set(K, Q); return Q;
}
// five stripes between a and b along an arm or a leg, as limb() wants them, neighbours of one colour in one piece: [middle, width, colour, true: the width too is a share of its length, so that they touch however short it looks]
const bands = (A, a, b) => { const w = (b - a) / A.length, L = []; A.forEach((c, i) => { const l = L[L.length - 1]; if (l && l[2] === c) { l[0] += w / 2; l[1] += w; } else L.push([a + w * (i + 0.5), w, c, true]); }); return L; };

// ---------- motion ----------
// Everything follows its target like a weight on a damped spring, so speed carries over from one motion into the next and nothing snaps
function ease(q, k, to, w, dt, most) { const s = q.sp[k]; if (!s) { q.sp[k] = [to, 0]; return to; } const d = s[0] - to, e = Math.exp(-w * dt), t = (s[1] + w * d) * dt, was = s[0]; s[1] = (s[1] - w * t) * e; s[0] = to + (d + t) * e; if (most && Math.abs(s[0] - was) > most * dt) { s[0] = was + sgn(s[0] - was) * most * dt; s[1] = sgn(s[1]) * Math.min(Math.abs(s[1]), most); } return s[0]; }
function turn(q, k, to, w, dt, most) { const s = q.sp[k]; return ease(q, k, s ? s[0] + angDiff(to, s[0]) : to, w, dt, most); }

// The same for a point, which also may not go faster than `most` feet a second: muscles are only so quick
function chase(q, k, to, w, most, dt) { const s = q.sp[k]; if (!s) { q.sp[k] = [to.slice(), to.map(() => 0)]; return to.slice(); } const e = Math.exp(-w * dt), n = to.map((g, i) => { const d = s[0][i] - g, t = (s[1][i] + w * d) * dt; return [g + (d + t) * e, (s[1][i] - w * t) * e]; }), l = Math.sqrt(n.reduce((a, v, i) => a + (v[0] - s[0][i]) ** 2, 0)) / dt, m = l > most ? most / l : 1; s[1] = n.map(v => v[1] * m); return s[0] = n.map((v, i) => s[0][i] + (v[0] - s[0][i]) * m); }
// knee or elbow: two bones from a to b, bending towards o
function bend(a, b, l1, l2, o) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = len(d), k = Math.max(1, l / (l1 + l2) * 1.002); l1 *= k; l2 *= k; const m = (l * l + l1 * l1 - l2 * l2) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - m * m)), u = unit(d), n = unit(add(o, u, -dot(o, u))); return [0, 1, 2].map(i => a[i] + u[i] * m + n[i] * h); }

// One leg through a stride, for a left foot: how far ahead, how far out, how high, and how far the toe points down. u: 0 it lands under him and glides,
// then it is pushed out and back till the leg is straight, 0.5 the toe leaves the ice, and it swings back low. k: 0 a start from standing, 1 at speed
function stride(u, k) {
  const X0 = lerp(0.62, 0.5, k), Y0 = lerp(0.2, 0.02, k), X1 = lerp(-1.65, -1.5, k), Y1 = lerp(1.15, 1.88, k);
  if (u < 0.5) { const e = u < 0.1 ? 0 : Math.pow((u - 0.1) / 0.4, lerp(1.1, 1.35, k)); return [lerp(X0, X1, u * 0.7 + e * 0.65), lerp(Y0, Y1, e), 0, 0]; }
  if (u < 0.6) { const e = smooth((u - 0.5) / 0.1); return [X1 - 0.28 * e, Y1 - 0.16 * e, 0.24 * e, 0.7 * e]; }
  const e = smooth((u - 0.6) / 0.4); return [lerp(X1 - 0.28, X0, e), lerp(Y1 - 0.16, Y0, Math.min(1, e * 1.25)), 0.24 * (1 - e) + 0.05 * Math.sin(e * Math.PI), 0.7 * (1 - e) * (1 - e)];
}
// The same in a tight turn towards t (1 left): the outer foot steps over in front of the inner one, which pushes away underneath
function crossover(u, outer, t) {
  if (u < 0.45) { const e = smooth(u / 0.45); return outer ? [lerp(0.6, -0.65, u / 0.45), t * lerp(0.7, -0.75, e), 0, 0] : [lerp(0.15, -0.9, u / 0.45), t * lerp(0.5, -0.8, e), 0, 0.25 * e]; }
  const v = (u - 0.45) / 0.55, e = smooth(v), h = Math.sin(v * Math.PI); return outer ? [lerp(-0.65, 0.6, e) + 0.15 * h, t * lerp(-0.75, 0.7, e), 0.46 * h, 0.25 * h] : [lerp(-0.9, 0.15, e), t * lerp(-0.8, 0.5, e), 0.24 * h, 0.25 * (1 - e) + 0.45 * h];
}

// ---------- how he stands ----------
// Skates wider than the shoulders, the top hand beside his hip and the stick from there across him to the blade. SKATES: half of how far apart they are, nearly standing and ready to go. HIP: where the top
// hand is from the middle of the hips, ahead, to its own side and up. OVER: the same with the blade far over on his backhand, when that hand comes out in front of him, or the butt end would be in his belly. PUSH: how much further ahead and up in full stride, or his own knee would come up into the shaft. WIDE: how much further ahead and up it is when the blade is far out on his forehand, clear of his thighs. NEAR: where it is meant to be is no closer to its shoulder than that, however deep he bends: the hand goes down with him, or its elbow would stick up. STICK: between how long and how short
// it is from the hand to the blade before the hand gives way. habit() is what is his own in it, from his name, so that he keeps it: 0 to 1, for skates and hands
const SKATES = [0.96, 1.1], HIP = [0.58, 0.88, 0.1], OVER = [1.5, 0.5, 0.05], PUSH = [0.4, 0.15], WIDE = [1, 0.3], NEAR = 0.95, STICK = [3.7, 4.35], own = new WeakMap();
function habit(a) { let h = own.get(a); if (!h) { let n = 17 + (a.num || 0) * 7; for (const c of String(a.name || '')) n = n * 31 + c.charCodeAt(0) & 0xffffff; own.set(a, h = [n % 101 / 100, (n >> 7) % 97 / 96]); } return h; }

// ---------- knocked down ----------
// How a man lies after a hit, by p.fell.k: thrown on his back, flat on his front, on hands and knees, or against the boards and down them. Keys over the time he is down, 0 to 1:
// t; how far his trunk is tipped (0 upright, a quarter turn flat, minus is backwards); height of the hips and how far ahead of the middle they are; then for the stick hand's side and the other one
// where the foot is (ahead, out, up, toe down) and the hand (ahead of the hips, out, up from the ice). Ahead is the way he faces, which is where p.fell.h turns him
const FALL = {
  back: [
    [0, 0.3, 2.5, -0.1, 0.4, 0.45, 0, 0, -0.2, 0.45, 0, 0, 0.9, 0.7, 2.9, 0.7, 0.9, 2.9],
    [0.13, -0.65, 1.7, -0.5, 1.5, 0.5, 1.3, -0.7, 1.2, 0.7, 0.9, -0.5, 0.4, 1.5, 3.4, 0.2, 1.6, 3.2],
    [0.23, -1.38, 0.55, -0.7, 1.35, 0.55, 2.0, -1.0, 1.5, 0.75, 1.5, -0.9, -1.0, 1.9, 1.2, -0.9, 1.9, 1.1],
    [0.36, -1.46, 0.5, -0.7, 1.9, 0.6, 0.35, -1.0, 1.5, 0.9, 0.1, -0.8, -1.3, 1.75, 0.35, -1.0, 1.8, 0.35],
    [0.62, -1.4, 0.5, -0.7, 1.75, 0.6, 0.12, -1.0, 1.3, 0.8, 0.05, -0.7, -1.0, 1.7, 0.35, -0.7, 1.7, 0.35],
    [0.8, -0.1, 0.62, -0.6, 1.4, 0.55, 0, -0.4, 0.6, 0.7, 0, 0, 0.1, 1.2, 0.4, 0.5, 1.0, 1.4],
    [0.92, 0.75, 1.5, -0.25, 0.75, 0.45, 0, 0, -0.75, 0.45, 0.3, 0.9, 1.3, 0.6, 1.6, 1.0, 0.7, 1.9], [1, 0.8, 2.1, -0.2, 0.45, 0.45, 0, 0, -0.3, 0.5, 0, 0.2, 1.1, 0.5, 2.6, 1.0, 0.6, 2.5]],
  front: [
    [0, 0.75, 2.4, 0, -0.1, 0.45, 0, 0, -0.5, 0.45, 0, 0.2, 1.1, 0.6, 2.4, 1.1, 0.7, 2.4],
    [0.12, 1.15, 1.6, 0.1, -1.3, 0.5, 0.7, 0.9, -1.6, 0.5, 0.35, 0.8, 1.9, 0.7, 1.2, 1.9, 0.8, 1.1],
    [0.22, 1.5, 0.62, 0.2, -1.9, 0.5, 1.3, 1.2, -2.0, 0.6, 0.8, 1.1, 2.4, 0.9, 0.3, 2.3, 1.0, 0.3],
    [0.36, 1.5, 0.52, 0.2, -2.25, 0.55, 0.12, 1.1, -2.2, 0.7, 0.1, 1.0, 2.5, 1.0, 0.2, 2.3, 1.1, 0.2],
    [0.62, 1.46, 0.55, 0.2, -2.2, 0.55, 0.12, 1.1, -2.1, 0.7, 0.1, 1.0, 2.1, 1.1, 0.2, 1.7, 1.2, 0.2],
    [0.8, 0.95, 1.5, -0.3, -1.6, 0.4, 0.15, 1.1, -1.6, 0.45, 0.15, 1.1, 1.6, 0.6, 0.25, 1.5, 0.7, 0.25],
    [0.92, 0.7, 1.65, -0.2, 0.75, 0.45, 0, 0, -0.9, 0.45, 0.3, 0.9, 1.3, 0.6, 1.6, 1.0, 0.7, 1.9], [1, 0.8, 2.1, -0.2, 0.45, 0.45, 0, 0, -0.3, 0.5, 0, 0.2, 1.1, 0.5, 2.6, 1.0, 0.6, 2.5]],
  knees: [
    [0, 0.8, 2.4, 0, -0.1, 0.45, 0, 0, -0.5, 0.45, 0, 0.2, 1.1, 0.6, 2.4, 1.1, 0.7, 2.4],
    [0.17, 1.2, 1.55, 0, -1.2, 0.5, 0.35, 1.0, -1.4, 0.5, 0.3, 1.0, 1.7, 0.7, 0.8, 1.7, 0.8, 0.7],
    [0.28, 1.22, 1.35, -0.1, -1.6, 0.5, 0.15, 1.2, -1.65, 0.55, 0.15, 1.2, 1.75, 0.8, 0.2, 1.6, 0.9, 0.2],
    [0.62, 1.12, 1.42, -0.2, -1.65, 0.45, 0.15, 1.2, -1.65, 0.5, 0.15, 1.2, 1.6, 0.7, 0.2, 1.5, 0.8, 0.2],
    [0.86, 0.7, 1.6, -0.2, 0.75, 0.45, 0, 0, -0.95, 0.45, 0.3, 1.0, 1.3, 0.6, 1.5, 1.0, 0.7, 1.9], [1, 0.8, 2.1, -0.2, 0.45, 0.45, 0, 0, -0.3, 0.5, 0, 0.2, 1.1, 0.5, 2.6, 1.0, 0.6, 2.5]],
  wall: [
    [0, 0.2, 2.6, -0.2, 0.4, 0.5, 0, 0, 0, 0.5, 0, 0, 0.5, 1.0, 3.2, 0.4, 1.1, 3.2],
    [0.1, -0.25, 2.55, -0.5, 0.7, 0.55, 0.5, -0.4, 0.4, 0.6, 0.1, -0.2, 0.3, 1.5, 4.0, 0.1, 1.6, 4.1],
    [0.26, -0.3, 0.95, -0.6, 1.5, 0.6, 0.15, -0.6, 1.3, 0.7, 0.05, -0.5, 0.5, 1.4, 1.2, 0.4, 1.5, 1.1],
    [0.38, -0.1, 0.55, -0.65, 1.65, 0.6, 0.02, -0.7, 1.45, 0.75, 0.02, -0.6, 0.6, 1.2, 0.35, 0.4, 1.3, 0.3],
    [0.68, 0.12, 0.55, -0.65, 1.6, 0.6, 0.02, -0.7, 1.3, 0.7, 0.02, -0.5, 0.7, 1.1, 0.35, 0.5, 1.2, 0.3],
    [0.86, 0.7, 1.45, -0.3, 0.75, 0.45, 0, 0, -0.75, 0.45, 0.3, 0.9, 1.3, 0.6, 1.5, 1.0, 0.7, 1.7], [1, 0.8, 2.1, -0.2, 0.45, 0.45, 0, 0, -0.3, 0.5, 0, 0.2, 1.1, 0.5, 2.6, 1.0, 0.6, 2.5]]
};
// Lays the pose just worked out down on the ice. e: how much of him is lying, so that he comes out of whatever he was doing and gets back into it
function lie(q, p, M) {
  const X = p.fell, t = clamp((M.t - X.t0) / X.dur, 0, 1), L = FALL[X.k]; let i = 1; while (i < L.length - 1 && t > L[i][0]) i++; const A = L[i - 1], B = L[i], w = smooth((t - A[0]) / (B[0] - A[0])), K = A.map((a, j) => lerp(a, B[j], w)), e = Math.min(smooth((M.t - X.t0) / 0.09), smooth((1 - t) / 0.1)); if (e <= 0) return;
  const h = p.hip, hs = q.hs, at = (x, y, z) => { const v = rot(h, x, y * hs); return [v[0], v[1], z]; }, [, tip, hz, hx] = K, u = at(Math.sin(tip), 0, Math.cos(tip)), hip = at(hx, 0, hz), n = tip * 0.92; // n: his head goes with the trunk, but he keeps it off the ice
  q.lie = e; q.hip = mix(q.hip, hip, e); q.ux = q.hip[0] * S; q.uy = q.hip[1] * S; q.u = unit(mix(q.u, u, e)); q.F = q.T = q.py = h; let s = [-Math.sin(h), Math.cos(h), 0]; q.s = s = unit(add(s, q.u, -dot(s, q.u))); q.f = cross(s, q.u); q.neck = add(q.hip, q.u, SPINE); q.kn = 0; q.fx = [0, 0]; q.head = lerp(q.head, q.head + angDiff(h, q.head), e); q.nod = lerp(q.nod, clamp(n, -1.25, 1.15), e); q.poles = null;
  for (const j of [0, 1]) { const f = q.ft[j], o = (j ? -1 : 1) === hs ? 4 : 8, v = at(K[o], K[o + 1] * (o === 4 ? 1 : -1), K[o + 2]); f[5] = lerp(f[5], v[0], e); f[6] = lerp(f[6], v[1], e); f[3] = lerp(f[3], v[2], e); f[4] = lerp(f[4], K[o + 3], e); f[2] = h + angDiff(f[2], h) * (1 - e); f[0] = f[5] * S; f[1] = f[6] * S; }
  // the top hand keeps hold of the stick, which lies out to that side; the other one is off it
  const hand = at(hx + K[15], -K[16], K[17]), free = at(hx + K[12], K[13], K[14]); q.hand = mix(q.hand, hand, e); q.free = mix(q.free, free, e); q.one = Math.max(q.one, e); q.yay = Math.max(q.yay, e);
  const out = at(0.75 + 0.2 * Math.sin(p.seed), -0.65, 0), l = hyp(out[0], out[1]), up = clamp(hand[2] - 0.35, 0, 3.4), r = Math.sqrt(4.2 * 4.2 - up * up), bl = [hand[0] + out[0] / l * r, hand[1] + out[1] / l * r]; q.bx = lerp(q.bx, bl[0] * S, e); q.by = lerp(q.by, bl[1] * S, e); q.z = q.z * (1 - e);
}

// ---------- the puck drop ----------
// What is seen of a faceoff on the ice. For the engine the puck lies on the dot from the moment it falls, but the person's own centre hides the dot, so all of this is a little to the
// right of it, where the hand in the window (draw.js) comes from as well: the linesman holds the puck out there, lets it fall there, and there both sticks go for it. Whoever wins it, it is back on its real
// way AWAY seconds later. It goes by the match alone, so a replay shows the same. With a battle nothing here may look at stateT, or the ice would say when it is going to fall. Without one (practice,
// two computers) nobody has to react and the puck is in play at once, so there it is let go LET seconds earlier, to be on the ice then.
// at, land: how far right of the dot it is held and lands; high: how high, on a man of six feet; from: where the linesman stands
const DROP = { at: 3.2, land: 3, high: 3.6, from: 5.9 }, LET = 0.14, AWAY = 0.16;
// t: seconds since he let go, -1 before; gone: seconds since somebody has won it, -1 before
function dropping(M) {
  const D = M.faceoff, P = M.puck.pass; if (M.state === 'faceoff' && M.fo) return { t: D ? D.down ? M.t - D.down : -1 : M.stateT < LET ? LET - M.stateT : -1, gone: -1, x: M.fo[0], y: M.fo[1] };
  if (M.state !== 'play' || !P || !P.fo || !M.fo) return null; const gone = M.t - P.t0; return gone < 0.5 ? { t: D && D.down ? M.t - D.down : LET + gone, gone, x: M.fo[0], y: M.fo[1] } : null;
}
// The puck as it is to be drawn, for a camera that draws men cs times life size: the match's own, but for a faceoff. z in feet as the men are drawn. big: how much larger than usual, as it is in his hand
function shown(M, cs) {
  const pk = M.puck, d = dropping(M); if (!d || d.gone >= AWAY || pk.c) return pk; const u = clamp(d.t / LET, 0, 1), held = d.t < 0, k = d.gone < 0 ? 1 : 1 - smooth(d.gone / AWAY), down = u * (0.55 + 0.45 * u), buzz = d.t > LET && d.gone < 0 ? 0.12 : 0;
  return Object.assign({}, pk, { x: pk.x + (lerp(DROP.at + (held ? sway(M) : 0), DROP.land, u) + buzz * Math.sin(M.t * 41)) * k, y: pk.y + buzz * Math.cos(M.t * 37) * k, z: DROP.high * cs * (1 - down) + (d.gone < 0 ? 0 : pk.z), hidden: false, inNet: false, big: lerp(1.6, 1, u) });
}
const sway = M => Math.sin(M.t * 5.2) * 0.09 + Math.sin(M.t * 8.7) * 0.05; // no hand is quite still

function pose(v, p, M, dt) {
  const hs = p.a.left ? 1 : -1, pk = M.puck, mine = pk.c === p, sp = hyp(p.vx, p.vy), ref = p.pos === 'O'; let q = v.rigs.get(p); if (q && !(dt > 0)) return q;
  const fresh = !q; if (fresh) v.rigs.set(p, q = { sp: {}, ft: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], hs, one: 0, solo: 0, soloT: 0, z: 0, yay: 0, kn: 0, kx: [0, 0], fx: [0, 0], bx: 0, by: 0 });
  const D = fresh ? 1 : Math.min(dt, 0.1), E = (k, to, w, most) => ease(q, k, to, w, D, most), G = (k, to, w, most) => chase(q, k, to, w, most, D), c = p.clip, C = c && CLIPS[c.k], wind = p.wind > 0, held = q.sp.bl && q.sp.bl[0]; let ct = c ? M.t - c.t0 : 0; q.hs = hs; // held: where the blade was
  // A pass that gets there sooner or later than expected moves the clock of a one-timer. He catches up within a tenth of a second instead of skipping what lies between. A clock that goes back is another shot, also when it is one of the same kind straight after
  { const e = ct - q.raw - D, on = C && q.was === c.k && e > -0.2 && e < 0.45; if (!on) q.clip = null; q.late = on ? ((q.late || 0) + (Math.abs(e) > 0.012 ? e : 0)) * Math.exp(-22 * D) : 0; q.raw = ct; q.was = C ? c.k : null; ct -= q.late; }
  // a shot: the blade has to be with the puck at once (w), feet and trunk follow over the whole wind-up and settle slowly afterwards (wf)
  let w = 0, wf = 0, K = null; if (C && ct > -C.pre && ct < C.post) { if (q.clip !== c.k) { q.clip = c.k; q.clipT = M.t; } const on = M.t - q.clipT; K = clipAt(C, ct); w = Math.min(smooth(on / 0.12), smooth((C.post - ct) / 0.3)); wf = Math.min(smooth(on / Math.min(0.26, C.pre)), smooth((C.post - ct) / 0.4)); } else q.clip = null; // one that starts in the middle still has to be got into
  const A = c && c.a !== undefined ? c.a : 0, kn = K ? K[AT.knee + 2] * w : 0, at3 = (k, i) => K[AT[k] + i];
  // a pass: remembered here, as the engine is done with it the moment the puck leaves. fs is the side the puck was on: his forehand or his backhand
  if (c && c.k === 'pass' && q.pt !== c.t0) { q.pt = c.t0; const b = rot(-c.a, pk.x - p.x, pk.y - p.y); q.act = { t0: c.t0, a: c.a, fs: b[1] * hs > -0.8 ? hs : -hs }; }
  let act = q.act, at = act ? M.t - act.t0 : 9; if (act && (at > 0.8 || at < -0.05 || K)) act = q.act = null; const wp = act ? Math.min(smooth(at / 0.08), smooth((0.8 - at) / 0.42)) : 0, turnP = smooth(at / 0.16), deep = wp * turnP * (1 - 0.35 * clamp(p.pushing, 0, 1)); // deep: down over the pass, less so in full stride
  // the moment he gets a pass: soft hands, which give with the puck
  if (mine && !q.mine) q.gotT = p.viaPass && M.t - p.gotT < 0.1 ? M.t : -9; q.mine = mine; const gt = M.t - (q.gotT === undefined ? -9 : q.gotT), give = mine && gt >= 0 && gt < 0.5 && !K && !act ? smooth(gt / 0.09) * smooth((0.5 - gt) / 0.32) : 0;
  const yayTo = !K && (M.state === 'dead' || M.state === 'over' && q.yay > 0.5) && M.why === 'goal' && M.scored === p.T.id && M.goals.length && !ref ? (M.goals[M.goals.length - 1].who === p.a ? 1 : 0.8) : 0; q.yay = E('yay', yayTo, 7); const yay = clamp(q.yay, 0, 1);
  // The scorer turns round to those who skate to him and glides on backwards, or nobody would see his face. joy: for how long he has been glad, away: how far he has turned
  let hipA = p.hip, faceA = p.face, away = 0; q.joy = yayTo === 1 ? (q.joy || 0) + D : 0; if (q.joy > 0.55) { away = smooth((q.joy - 0.55) / 0.6); const to = Math.atan2(-40 * p.T.dir, -0.6 * p.x); let d = angDiff(to, p.hip); if (Math.abs(d) > 2 && q.jd && sgn(d) !== sgn(q.jd)) d += TAU * sgn(q.jd); q.jd = d; hipA += d * away; faceA = hipA; } else q.jd = 0;
  const ck = c && c.k === 'check' ? smooth(ct / 0.08) * smooth((0.62 - ct) / 0.4) : 0; // his shoulder goes through the other man, legs driving, stick down and in
  const sg = c && c.k === 'stagger' ? smooth(ct / 0.09) * smooth((0.62 - ct) / 0.4) : 0; // knocked off balance: the body goes one way, the arms fly out
  const rm = c && c.k === 'rim' ? smooth(ct / 0.17) * smooth((0.62 - ct) / 0.26) : 0, wall = rm ? clamp((c.x - p.x) * Math.cos(A) + (c.y - p.y) * Math.sin(A), 0, 2.6) / S : 0; // a dumped puck comes along the boards: he sits down low, a hip and the skate on that side against them, the stick flat on the ice where it comes from
  const drop = p.pos === 'C' || p.drops ? dropping(M) : null, lets = p.drops && drop ? 1 - smooth((drop.t - 0.12) / 0.3) : 0; // the linesman: 1 while he bends in over the puck, back to 0 once it has gone
  const fo = !p.drops && drop && (drop.gone < 0 || drop.gone < 0.2 && pk.pass.by === p) && [drop.x + DROP.land, drop.y], P = pk.pass, due = P && P.to === p, dx = pk.x - p.x, dy = pk.y - p.y, dp = hyp(dx, dy);

  // Legs, trunk, arms and stick are all worked out in the frame of the hips, which turn with him: a turn carries everything along
  const F = q.F = turn(q, 'F', hipA, 16, D, 6.5), inF = (a, x, y) => rot(a - F, x, y), out = v => rot(F, v[0], v[1]), aim = (x, y) => inF(A, x, y * hs);
  const amp = clamp(E('amp', p.pushing * (1 - away), 9), 0, 1), br = clamp(E('br', p.brake, 14), 0, 1), bk = clamp(E('bk', p.bk ? 1 : 0, 9), 0, 1), k = clamp(E('k', clamp(sp / 17, 0, 1), 6), 0, 1), cyc = (p.stride / TAU) % 1;
  // he leans the way he is being pushed, as anyone must who is not to fall over
  const lx = E('lx', clamp(p.ax / 34, -0.5, 0.5) + (ck * 0.6 + sg * 0.85 + rm * 0.3) * Math.cos(A), ck || sg || rm ? 16 : 7), ly = E('ly', clamp(p.ay / 34, -0.5, 0.5) + (ck * 0.6 + sg * 0.85 + rm * 0.3) * Math.sin(A), ck || sg || rm ? 16 : 7), le = rot(-F, lx, ly), alat = E('alat', -p.ax * Math.sin(F) + p.ay * Math.cos(F), 7), t = sgn(alat), cx = clamp((Math.abs(alat) - 11) / 9, 0, 1) * clamp(amp * 1.6, 0, 1) * (1 - bk) * clamp((sp - 6) / 5, 0, 1);
  // Into a turn he leans like a cyclist: skates outside, hips inside, the shoulders kept nearly level. bank is the tangent of it, + to his left. A turn without a stride is a tight
  // one on both edges, sitting low with the inner skate ahead (tg). In a hard stop the skates go out in front of him and he hangs back behind them (hb, where to)
  const bank = E('bank', ref ? 0 : clamp(alat / 42, -0.72, 0.72) * clamp((sp - 6) / 9, 0, 1) * (1 - br) * (1 - bk * 0.5), 7), ab = Math.abs(bank), tg = E('tg', clamp((Math.abs(alat) - 13) / 9, 0, 1) * clamp((sp - 8) / 6, 0, 1) * (1 - clamp(amp * 2, 0, 1)) * (1 - br) * (1 - bk), 8), va = Math.atan2(p.vy, p.vx), hb = br * clamp((sp - 3) / 7, 0, 1), hv = rot(-F, Math.cos(va) * hb, Math.sin(va) * hb);
  const ready = clamp(E('ready', Math.max(mine ? 0.75 : 0, p.bk ? 0.8 : 0, clamp(sp / 22, 0, 0.7), due || p.open ? 0.7 : 0, p.T.has ? 0.35 : 0.55), 6), 0, 1), my = habit(p.a), wide = ref ? 0.3 : E('wide', lerp(SKATES[0], SKATES[1], ready) * (0.9 + 0.2 * my[0]) * (1 - yay * 0.4) + (sp < 9 && !mine && !due ? 0.4 * smooth((Math.sin(M.t * 0.37 + p.seed * 5) - 0.8) / 0.15) : 0), 4), stg = Math.floor(p.seed) % 2 ? 1 : -1;

  // ---- feet
  for (let i = 0; i < 2; i++) {
    const sd = i ? -1 : 1, u = (cyc + (i ? 0.5 : 0)) % 1, f = q.ft[i], o = stride(u, k); let x = o[0], y = o[1] * sd, z = o[2], pt = o[3];
    if (cx > 0) { const c = crossover(u, sd === -t, t); x = lerp(x, c[0], cx); y = lerp(y, c[1], cx); z = lerp(z, c[2], cx); pt = lerp(pt, c[3], cx); }
    if (bk > 0) { const a = u * TAU; x = lerp(x, 0.12 + 0.5 * Math.cos(a), bk); y = lerp(y, sd * (0.42 + 0.66 * Math.max(0, Math.sin(a))), bk); z *= 1 - bk; pt *= 1 - bk; } // C-cuts: both blades stay down
    x = lerp(0.17 * sd * stg + 0.04 * Math.sin(M.t * 0.8 + p.seed), x, amp); y = lerp(sd * wide, y, amp); z *= amp; pt *= amp;
    if (tg > 0) { const on = sd === t ? 1 : -1; x = lerp(x, on > 0 ? 0.62 : -0.42, tg); y = lerp(y, sd * (ref ? 0.42 : 0.6), tg); }
    x = lerp(x, 0.22 * sd, br); y = lerp(y, sd * 0.58, br); z *= 1 - br; pt *= 1 - br; if (fo) { x = 0.1; y = sd * 1.1; } x -= le[0] * 0.5; y -= le[1] * 0.5; y -= bank * 0.75; x += hv[0] * 0.55; y += hv[1] * 0.55;
    if (ab > 0.02 && !K) { // leaning over, a skate on the ice stays where the leg reaches it from the hips, which are off to the inside, or it would pull him down and let go of him again
      const gx = -0.5, gy = le[1] * 0.7 + bank * 0.62 + 0.3 * sd, dx = x - gx, dy = y - gy, r = hyp(dx, dy), m = lerp(2.2, 1.72, clamp(ab / 0.35, 0, 1)) + z * 2; if (r > m) { x = gx + dx * m / r; y = gy + dy * m / r; } }
    let yaw = null; if (wf > 0) { const k = sd === -hs ? 'front' : 'back', front = k === 'front', V = aim(at3(k, 0), at3(k, 1)), up = at3(k, 2); x = lerp(x, V[0], wf); y = lerp(y, V[1], wf); z = lerp(z, up, wf); pt = lerp(pt, front ? up * 0.9 : up * 0.8 + kn * 0.9, wf); yaw = A + hs * (front ? 0.2 : Math.max(0.3 + kn * 0.6, at3('turn', 1) * 0.9)); }
    if (wp > 0) { const s = wp * (1 - amp * 0.8) * 0.85, front = sd === -act.fs; x += (front ? 0.62 : -0.5) * turnP * s; if (!front) { z = lerp(z, 0.06 * turnP, s); pt = lerp(pt, 0.55 * turnP, s); } } // a step into it
    if (rm > 0) { const V = inF(A, wall, 0), on = (V[1] < 0 ? -1 : 1) === sd; x = lerp(x, on ? V[0] : -0.2, rm); y = lerp(y, on ? V[1] : sd * 0.55, rm); if (on) { z *= 1 - rm; pt *= 1 - rm; } } // that skate is a wall for the puck
    // the legs do not pass through each other, and none goes further than a hip lets it
    if (cx < 0.3 && !K) y = sd * Math.max(sd * y, 0.07); { const a = Math.atan2(y, x), r = hyp(x, y), m = K ? 2.75 : lerp(2.45, 2.65, amp); if (r > m) { x = Math.cos(a) * m; y = Math.sin(a) * m; } }
    if (!K && q.sp.hip && q.sp.hz) { // a push goes as far as the leg reaches from where his hips are just now, also in a curve. Further, and it would pull them down with a jerk
      const h = q.sp.hip[0], dx = x - h[0], dy = y - h[1] - 0.3 * sd, r = hyp(dx, dy), m = Math.sqrt(Math.max(1.2, (LEG * 0.965) ** 2 - (q.sp.hz[0] - ANKLE) ** 2)) + z * 4; if (r > m) { x = h[0] + dx * m / r; y = h[1] + 0.3 * sd + dy * m / r; } }
    const X = G('ft' + i, [x, y], K ? 30 : lerp(36, 58, amp), K ? 18 : lerp(15, 25, amp)), W = out(X), ox = f[5] === undefined ? W[0] : f[5], oy = f[6] === undefined ? W[1] : f[6]; f[5] = W[0]; f[6] = W[1]; f[3] = Math.max(0, E('fz' + i, z, 34)); f[4] = E('fp' + i, pt, 24);
    // A blade only runs along its own length: a skate on the ice points the way it moves over the ice, whatever the leg is doing. That turns the toes far out in the first steps and less and less with speed
    let to = yaw === null || sp > 7 && kn < 0.3 ? F + sd * 0.1 : yaw; if (f[3] < 0.05 && br < 0.35 && !fresh) { const wx = (f[5] - ox) / D * S + p.vx, wy = (f[6] - oy) / D * S + p.vy, l = hyp(wx, wy); if (l > 1.5) { let d = angDiff(Math.atan2(wy, wx), F); if (Math.abs(d) > Math.PI / 2) d -= Math.PI * sgn(d); to = lerp(0, clamp(d, -0.95, 0.95), clamp((l - 1.5) / 1.5, 0, 1)) + F; } }
    f[2] = F + E('fa' + i, clamp(angDiff(to, F), -1.05, 1.05), f[3] < 0.05 ? 50 : 18); f[0] = f[5] * S; f[1] = f[6] * S;
  }

  // ---- hips: low, over the skate that carries him, back behind the chest
  const side = Math.cos((cyc - 0.12) * TAU), drive = amp * (1 - bk) * (1 - cx) * (ref ? 0.5 : 1), /* a push drives the whole man: hips over the skate that glides (side, + the left one), the shoulders against the legs, and the arms swing with them */ low = Math.max(ready * 0.85, amp * 0.95, br, fo ? 1.25 : 0), front = act ? clamp(Math.cos(angDiff(act.a, F)) * 0.8 + 0.4, 0, 1) : 0;
  q.race = amp > 0.5 && !mine && !p.bk && !due && (q.race ? sp > 12 && dp > 11 : sp > 15 && dp > 16); const race = q.race;
  // Tired legs (heavy() in engine.js): he hangs over his stick, more so once the play is stopped, and gets his head up late
  const rests = M.state !== 'play', tired = ref ? 0 : E('tired', fo ? 0 : heavy(p) * (1 - yay), 3), sag = tired * (rests ? 0.46 : 0.24) * (1 - wp);
  const lean = E('lean', K && wf > 0.5 ? at3('trunk', 0) : ref ? 0.14 + amp * 0.4 + lets * 0.5 : yay > 0.3 ? 0.08 : lerp(lerp(0.46, mine ? 0.8 : 0.84, ready) + amp * lerp(0.16, 0.1, k) + drive * lerp(0.2, 0.14, k) * (mine ? 0.2 : 1) * (1 - wp) + sag, 0.55, br) + (race ? 0.08 : 0) + (fo ? 0.45 : 0) + deep * 0.24 * front + give * 0.08 + rm * 0.18, K ? 14 : act ? 12 : 7), tip = E('tip', K ? at3('trunk', 1) * wf : 0, 20); if (K) q.tipA = A; const tipA = q.tipA || 0; // a poke has no target, and he straightens up again after the shot is over
  let hz = E('hz', K && wf > 0.3 ? at3('hips', 2) : lerp(lerp(ANKLE + LEG - 0.12, ANKLE + LEG - 0.62, ref ? Math.max(amp * 0.5, lets * 0.9) : low * (1 - yay * 0.7)) - drive * (0.2 + 0.1 * Math.cos((cyc - 0.06) * 2 * TAU)) - deep * 0.26 - give * 0.12 - ab * 0.3 - (ref || fo ? 0 : 0.08 * (1 - 0.4 * amp)) - tg * 0.42 - hb * 0.22 - rm * 0.5, 1.78, kn), K ? 18 : act ? 13 : 10);
  let hx = -Math.sin(lean) * 0.88 + 0.14 + le[0] * 0.7 + drive * lerp(0.35, 0.12, k), hy = amp * lerp(lerp(0.32, 0.5, k), 0.1, bk) * side * (1 - ab) * (1 - cx) + le[1] * 0.7 + bank * 0.62; hx -= hv[0] * 0.45; hy -= hv[1] * 0.45; if (K) { const V = aim(at3('hips', 0), at3('hips', 1)); hx = lerp(hx, V[0], wf); hy = lerp(hy, V[1], wf); } if (wp) { const V = inF(act.a, lerp(-0.1, 0.5, turnP), 0); hx += V[0] * wp; hy += V[1] * wp; }
  const H = G('hip', [hx, hy], K || act ? 17 : lerp(12, 18, drive), 9), Hw = out(H);
  // ---- shoulders: against the stride, square to the target through a pass, and in a shot a little behind the hips. They turn on the hips about sixty degrees, no more
  let tt = angDiff(faceA, F) - (c && c.k === 'one' ? q.sp.F[1] * 0.08 : 0) /* hips and shoulders turn together into a one-timer: without this the chest would swing past where it is to be */ + drive * (mine ? 0.2 : 0.55) * side * (1 - ab) + bank * 0.45 + (p.stun > 0 ? Math.sin(p.stun * 14) * 0.16 : 0); if (wp) tt = lerp(tt, clamp(angDiff(act.a, F), -1.1, 1.1) * 0.75 + act.fs * lerp(0.55, -0.3, turnP), wp * front); if (Math.abs(tt) > 2 && q.tw && sgn(tt) !== sgn(q.tw)) tt = -tt; // facing right away: he stays turned the way he is
  const most = K ? 1.2 : 0.95, tw = q.tw = E('tw', clamp(tt, -most, most), K ? 24 : act ? 15 : 10, K ? 10 : 5), T = q.T = F + tw, py = q.py = F + tw * 0.4;
  for (let i = 0; i < 2; i++) { const up = q.ft[i][3]; if (up > 0.4) continue; const j = rot(py, 0, i ? -0.3 : 0.3), r = hyp(Hw[0] + j[0] - q.ft[i][5], Hw[1] + j[1] - q.ft[i][6]); hz = Math.min(hz, ANKLE + up + Math.max(0, up - 0.05) * 6 + Math.sqrt(Math.max(1.2, (LEG * 0.995) ** 2 - r * r))); } // no higher than the leg on the ice reaches. It lets go of him bit by bit as the skate lifts, or he would jump
  if (q.hz !== undefined) hz = Math.min(hz, q.hz + (K ? 9 : 5) * D); q.hz = hz;
  const hip = q.hip = [Hw[0], Hw[1], hz], lh = F + tw * 0.6, u = q.u = unit([Math.cos(lh) * Math.sin(lean) + lx * 0.7 + Math.cos(tipA) * tip - Math.sin(F) * (bank * 0.22 + drive * 0.1 * side), Math.sin(lh) * Math.sin(lean) + ly * 0.7 + Math.sin(tipA) * tip + Math.cos(F) * (bank * 0.22 + drive * 0.1 * side), Math.cos(lean)]); let s = [-Math.sin(T), Math.cos(T), 0]; s = unit(add(s, u, -dot(s, u)));
  const roll = E('roll', ref ? 0 : hs * (K ? 0.14 + 0.12 * w : fo ? 0.1 : 0.18) + (act ? act.fs * 0.12 * wp : 0), 12); s = q.s = unit(add(s, u, -roll - clamp(ab * 1.4, 0, 0.75) * s[2] / Math.max(0.4, u[2]))); q.f = cross(s, u); q.neck = add(hip, u, SPINE); q.kn = clamp(E('kn', kn, 16), 0, 1); if (q.kn < 0.02) { q.kn = 0; delete q.sp.kx; } if (K) { const v = rot(A, at3('knee', 0) * S, at3('knee', 1) * S * hs); q.kx = q.kn ? G('kx', v, 24, 14 * S) : v; } q.ux = Hw[0] * S; q.uy = Hw[1] * S;
  const wantH = K && ct > -0.05 ? A : act && at < 0.4 ? act.a : Math.atan2(dy, dx); q.head = T + E('look', clamp(angDiff(mine && !K ? (p.eyes ? Math.atan2(p.eyes[1] - p.y, p.eyes[0] - p.x) : sp > 3 ? Math.atan2(p.vy, p.vx) : T) : wantH, T), -1.1, 1.1), 8); q.nod = E('nod', (fo ? 0.5 : mine && sp < 8 ? 0.28 : 0.1) + tired * (rests ? 0.55 : 0.3), 7);

  // ---- the blade: in feet of his own from the point under him, in the frame of the hips
  const cr = Math.cos(tw * 0.6), sr = Math.sin(tw * 0.6), Q = (x, y) => [H[0] + 0.5 + x * cr - y * sr, H[1] + x * sr + y * cr], toF = (x, y) => { const v = rot(-F, x, y); return [v[0] / S, v[1] / S]; }, puck = toF(dx, dy), idle = 0.15 * Math.sin(M.t * 1.1 + p.seed); let tb, rate = 9, top = 11, z = 0.0;
  tb = race && ab < 0.3 ? Q(2.2, hs * 0.55 + 0.75 * side * drive) : ab > 0.12 ? Q(2.45 - tg * 0.2, hs * 0.8 * (1 - ab) + bank * 1.9) : hb > 0.3 ? Q(2.3, hs * 0.2) : bk > 0.5 && !p.open ? Q(2.6, -hs * 0.2 + idle) : Q(2.35, hs * 0.8 + idle + (mine ? 0 : 0.6) * side * drive);
  if (fo) { // the blade waits just short of where the puck will land. When it falls both go for it, and whoever wins it sweeps it away
    const go = drop.t > 0.03, on = drop.gone >= 0 ? [fo[0] + pk.vx * 0.05, fo[1] + pk.vy * 0.05] : fo, l = hyp(on[0] - p.x, on[1] - p.y) || 1, m = (l - (go ? 0.2 : 1)) / l, buzz = go && drop.gone < 0 && drop.t > LET ? 0.45 * Math.sin((drop.t - LET) * 34 + p.seed) : 0; tb = toF((on[0] - p.x) * m + buzz, (on[1] - p.y) * m); if (go) { rate = 26; top = 24; } }
  else if (due && dp < 26 && !p.one) { // reached out for the pass, on the line it comes along in front of him, and drawn back with it as it arrives
    const v = hyp(pk.vx, pk.vy) || 1, [mx, my] = rot(F, 2.7 * S, hs * 0.5 * S), al = clamp(((mx - dx) * pk.vx + (my - dy) * pk.vy) / v, 0, dp), e = 1.1 * S * smooth(al / v / 0.2), k = Math.max(0, al - e) / v; tb = toF(dx + pk.vx * k, dy + pk.vy * k); rate = 14; top = 17; }
  else if (rm > 0 && !pk.c) { tb = mixed(tb, puck, rm); rate = 16; top = 18; }
  else if (!P && !pk.c && dp < 8 && p.role === 'puck race') { tb = puck; rate = 13; top = 15; }
  else if (c && c.k === 'poke' && ct < 0.3) { tb = mixed(tb, toF(c.x - p.x, c.y - p.y), Math.sin(clamp(ct / 0.3, 0, 1) * Math.PI)); rate = 22; top = 22; }
  else if (!p.T.has && pk.c && dp < 13 && !ref) { tb = mixed(tb, puck, 0.7); rate = 8; top = 12; } // in the lane
  if (act) { // through towards the man, low, as far round as he can reach
    const a = angDiff(act.a, F), v = rot(a, lerp(2.6, 4.0, turnP), act.fs * lerp(0.8, 0.1, turnP)); tb = mixed(tb, [H[0] + v[0], H[1] + v[1]], wp); rate = 24; top = 28; z = 0.34 * turnP * wp;
  }
  // Nobody holds a stick behind his back. Straight ahead is 0 and his forehand counts up: he reaches just past his hip on that side, less far across his body
  const natural = ([x, y], far) => { x -= H[0]; y -= H[1]; let a = Math.atan2(y, x) * hs - tw * hs * 0.6, r = hyp(x, y); if (a > 1.7 || a < -1.15) { const b = a < 0 ? a + TAU : a; a = b < 3.4 ? 1.7 : -1.15; r = 2.4; } r = clamp(r, 1.75, far); a = a * hs + tw * 0.6; return [H[0] + Math.cos(a) * r, H[1] + Math.sin(a) * r]; };
  if (ck > 0) { tb = mixed(tb, Q(2.1, hs * 1.5), ck); rate = 18; top = 18; z = 0.35 * ck; }
  if (sg > 0 && !mine) { tb = mixed(tb, Q(1.9, hs * 2.1), sg); rate = 16; top = 18; z = 0.75 * sg; }
  if (yay > 0.05) { tb = mixed(tb, Q(0.7 + 0.2 * Math.sin(M.t * 6 + p.seed), hs * -1.4), yay); z = lerp(z, 1.42, yay); }
  let bl, hop = 0; if (mine && !wind) { // On the puck, which lies against the blade on the side it is pushed to (q.face: which of the two, + where the forehand cups it). When it goes the other way the blade hops over it, and when it lies
    // still it goes back to the forehand. Coming to a puck it stays on the side it comes from. over: across the blade, dl: how fast the puck goes that way, held: how long he has had it
    const hd = q.hand ? rot(-F, q.hand[0], q.hand[1]) : [H[0], H[1]], along = unit([puck[0] - hd[0], puck[1] - hd[1], 0]), over = [along[1] * hs, -along[0] * hs], was = q.sp.bl ? q.sp.bl[0] : [puck[0] - over[0] * FACE, puck[1] - over[1] * FACE], old = q.lat;
    if (!old) { q.to = (was[0] - puck[0]) * over[0] + (was[1] - puck[1]) * over[1] > 0.05 ? -1 : 1; q.held = q.still = 0; delete q.sp.face; delete q.sp.dl; } q.held += D; q.lat = puck;
    const dl = E('dl', !old || q.held < 0.16 ? 0 : clamp(((puck[0] - old[0]) * over[0] + (puck[1] - old[1]) * over[1]) * S / Math.max(D, 0.008), -30, 30), 24); if (Math.abs(dl) > 2.5) { q.to = sgn(dl); q.still = 0; } else if ((q.still += D) > 0.3) q.to = 1;
    // Whatever is missing when he gets it is made up within a tenth of a second. gap: counted from the puck, or the blade would trail it and it would slide through; but the blade itself has a top speed too
    q.face = E('face', q.to, 38); const o = -FACE * q.face, g = [puck[0] - 0.05 * along[0] + over[0] * o, puck[1] - 0.05 * along[1] + over[1] * o], h = old ? q.gap : [was[0] - g[0], was[1] - g[1]], e = Math.max(Math.exp(-D * 20), 1 - 24 * D / (hyp(h[0], h[1]) || 1)), to = [g[0] + h[0] * e, g[1] + h[1] * e], l = hyp(to[0] - was[0], to[1] - was[1]), m = fresh ? 1 : Math.min(1, 30 * D / (l || 1));
    bl = [was[0] + (to[0] - was[0]) * m, was[1] + (to[1] - was[1]) * m]; q.gap = [bl[0] - g[0], bl[1] - g[1]]; q.sp.bl = [bl, [0, 0]]; hop = HOP * (1 - Math.min(1, q.face ** 6)); { const v = out(over); q.cup = [-v[0] * q.face, -v[1] * q.face]; }
  } else { q.lat = undefined; bl = G('bl', yay > 0.05 || fo ? tb : natural(tb, act ? 4.1 : 3.5), rate, top); } q.snug = q.cup ? E('snug', mine && !wind && !K ? 1 : 0, 30) : 0;
  if (K) { // A shot. While the puck is drawn back the blade stays on it, as it finds its own way to where the shot begins; through the shot itself, and without the puck, the blade goes by the clip. Whatever is missing at the start is made up smoothly.
    // Into a backswing it goes round him on his forehand side: round() is where a point is from his hips, how far round and how far out, counted from behind his back on the other side
    const load = mine && wind && c.k !== 'slap', r = c.at ? smooth(1 - Math.abs(ct) / 0.12) / S : 0, short = c.wide && ct < 0 ? 1 - c.wide : 0 /* not all of the backswing: not so far back, and lower */, back = short && (0.55 - at3('blade', 0)) * short * 1.3, clip = aim(at3('blade', 0) + back + (r && c.at[0] * r), at3('blade', 1) + (r && c.at[1] * r)), V = load ? mixed(add2(puck, aim(-0.22, 0)), clip, smooth((ct + 0.1) / 0.08)) : clip, round = v => { const x = v[0] - H[0], y = (v[1] - H[1]) * hs, a = Math.atan2(y, x); return [a < -1.6 ? a + TAU : a, hyp(x, y)]; };
    if (q.clipT === M.t) { q.swing = !load && !!held && ct < -0.1; const a = q.swing && round(held), b = q.swing && round(V); q.b0 = q.swing ? [a[0] - b[0], a[1] - b[1]] : held ? [held[0] - V[0], held[1] - V[1]] : [0, 0]; q.bt = M.t; q.bd = load ? clamp(hyp(q.b0[0], q.b0[1]) / 26, 0.06, 0.13) : clamp(-ct * 0.85, 0.08, 0.28); }
    const off = 1 - smooth((M.t - q.bt) / q.bd); let at = V; if (off > 0) { if (q.swing) { const b = round(V), a = b[0] + q.b0[0] * off, r = b[1] + q.b0[1] * off; at = [H[0] + Math.cos(a) * r, H[1] + Math.sin(a) * r * hs]; } else at = [V[0] + q.b0[0] * off, V[1] + q.b0[1] * off]; }
    bl = mixed(bl, at, smooth((C.post - ct) / 0.3)); q.sp.bl = [bl, [0, 0]]; z = lerp(z, at3('blade', 2) * (1 - short), w); }
  { const v = out(bl); q.bx = v[0] * S; q.by = v[1] * S; } q.hop = Math.max(0, E('hop', hop, 90)); q.z = E('z', z, K ? 40 : 18); { const f = K ? w * at3('shaft', 1) : act ? wp * 0.2 * Math.exp(-(((at - 0.09) / 0.06) ** 2)) : 0, a = act ? act.a : A; q.fx = [Math.cos(a) * f, Math.sin(a) * f]; } // the shaft bows towards the target as he leans on it

  // ---- hands, from the chest and in the frame of the shoulders. The lower one is on the stick or off it, never in between for long: off only for a hard race or going backwards, but not while he waits for a pass (p.open)
  const want = !ref && (race || hb > (q.solo ? 0.15 : 0.45) || p.bk && sp > 5 && !p.open && !(pk.c && dp < 9)) && !act && !K && !mine && !due ? 1 : 0; if (want !== q.solo) { q.soloT += D; if (q.soloT > (want ? hb > 0.15 ? 0.03 : 0.35 : 0.08)) { q.solo = want; q.soloT = 0; } } else q.soloT = 0; const pt = ref ? clamp(E('pt', p.point ? 1 : 0, 9), 0, 1) : 0; /* a referee's arm, straight out at what he points to */ q.one = clamp(E('one', Math.max(q.solo, yay, pt, lets), 9), 0, 1);
  const inT = v => { const o = rot(-tw, v[0] - H[0] - u0(u, F)[0] * 0.8, v[1] - H[1] - u0(u, F)[1] * 0.8); return o; }, off = inT(bl)[1];
  let th; if (ref) th = [0.42, -hs * 0.5, 0.3]; else { // beside his hip, whichever way the chest is turned: worked out in the frame of his belly (be), which lies between pelvis and chest, for where the blade is just now
    const be = tw * 0.8, [bx, by] = rot(-be, bl[0] - H[0], bl[1] - H[1]), e = smooth((0.8 - by * hs) / 1.5), wd = smooth((by * hs - 0.5) / 1.4); let x = lerp(HIP[0] + 0.24 * my[1] + PUSH[0] * amp + WIDE[0] * wd, OVER[0], e), y = -hs * lerp(HIP[1], OVER[1], e), up = lerp(HIP[2] + PUSH[1] * amp + WIDE[1] * wd, OVER[2], e); const l = hyp(bx - x, by - y), d = hyp(l, hz + up);
    if (d > STICK[1]) { const m = Math.min(1, (d - STICK[1]) / l); x += (bx - x) * m; y += (by - y) * m; } else if (d < STICK[0]) up = Math.min(up + 0.5, Math.sqrt(STICK[0] ** 2 - l * l) - hz); // too far away and the hand goes after it, close to his skates and it comes up
    const o = rot(be, x, y), v = inT([H[0] + o[0], H[1] + o[1]]), a = rot(-tw, ...u0(u, F)); up = Math.min(up, u[2] * 1.27 - 0.05 - Math.sqrt(Math.max(0, NEAR ** 2 - (v[0] - a[0] * 0.47) ** 2 - (v[1] - a[1] * 0.47 + hs * 0.63) ** 2)));
    th = blend([v[0], v[1], up], [0.92 - Math.abs(off) * 0.08, -hs * 0.4 + clamp(off, -2.4, 2.4) * 0.14, 0.2], smooth(q.one)); } // with that hand alone on the stick he holds it out in front
  if (!ref && drive > 0 && !mine) { const s = drive * hs * side; th[0] += lerp(0.18, 0.34, q.one) * s; th[1] += hs * 0.12 * s; th[2] += 0.12 * s; } // the top hand swings against the other one
  if (act) { const a = clamp(angDiff(act.a, T), -0.9, 0.9), fore = act.fs === hs, v = rot(a, fore ? lerp(1.0, 0.68, turnP) : lerp(0.5, 0.95, turnP), -hs * (fore ? lerp(0.25, 0.46, turnP) : lerp(0.45, 0.2, turnP))); th = blend(th, [v[0], v[1], fore ? lerp(0.45, 0.12, turnP) : lerp(0.3, 0.3, turnP)], wp); } // the top hand leads, and is pulled in to his ribs as the lower arm goes out after the puck
  if (give > 0) th = blend(th, [0.8, -hs * 0.4, 0.4], give);
  if (K) { const v = inT(aim(at3('hand', 0), at3('hand', 1))); th = blend(th, [Math.max(0.3, v[0]), v[1], at3('hand', 2)], w); } if (yay > 0.05) th = blend(th, [0.22, -hs * 0.72, 3.4], yay);
  if (rm > 0 && !mine) th = blend(th, [0.85, -hs * 0.4, 0.02], rm); if (ck > 0) th = blend(th, [0.62, -hs * 0.42, 0.62], ck); if (sg > 0 && !mine) th = blend(th, [0.75, -hs * 0.75, 0.95], sg);
  const arm = -Math.cos(cyc * TAU) * hs * lerp(amp * 0.6, 1, drive), fr = pt > 0 ? mix([0.4, hs * 0.52, 0.28], [...add2(rot(angDiff(p.to, T), 3, 0), [0.1, hs * 0.6]), 0.9] /* further than he reaches: a straight arm */, pt) : ref ? [0.4, hs * 0.52, 0.28] : yay > 0.05 ? [0.22, hs * 0.8, 3.35]   : hb > 0.05 ? mix([0.5, hs * 0.66, 0.12], [0.25, hs * 2.1, 0.62], Math.min(1, hb * 1.3)) : [0.36 + 0.68 * arm, hs * (0.72 - 0.16 * arm), 0.32 * arm], place = h => { const v = rot(T, h[0], h[1]); return [hip[0] + u[0] * 0.8 + v[0], hip[1] + u[1] * 0.8 + v[1], hz + h[2]]; };
  // He holds the puck out, and his arm goes down with it and then back to him. Where that is depends on how large he is drawn, so solve() puts the hand there
  if (p.drops && drop) { const u = clamp(drop.t / 0.1, 0, 1); q.hold = { x: drop.x + DROP.at + (drop.t < 0 ? sway(M) : 0) - p.x, y: drop.y - p.y, z: DROP.high - 1.1 * u }; } if (q.hold) { q.hold.w = E('hold', drop && p.drops ? 1 - smooth((drop.t - 0.1) / 0.24) : 0, 40); if (q.hold.w < 0.001) q.hold = null; }
  q.hand = place(G('th', th, K ? 30 : act ? 22 : 14, K ? 17 : act ? 13 : 9)); q.free = place(G('fr', fr, 16, 11)); q.grip = E('grip', K ? at3('shaft', 0) : act ? 1.95 : ref ? 1.3 : 1.75, 12);
  // An elbow can only swing round the line from shoulder to hand, and only so fast: it starts from where it was and turns towards where it hangs best,
  // so it never jumps from one side to the other. The lower hand slides up the shaft at once if it must, and back down in its own time
  { q.poles = null; const J = solve(q, 1.5, ref), swing = (a, h, to, k) => {
    const d = unit([h[0] - a[0], h[1] - a[1], h[2] - a[2]]), flat = v => add(v, d, -dot(v, d)), n = unit(flat(to)), o = q.sp[k]; let r = n; if (o) { const w = rot(T, o[0], o[1]), m = flat([w[0], w[1], o[2]]); if (len(m) > 0.05) { const b = unit(m), g = Math.atan2(dot(cross(b, n), d), dot(b, n)), x = clamp(g * (1 - Math.exp(-14 * D)), -10 * D, 10 * D), c = cross(d, b); r = [0, 1, 2].map(i => b[i] * Math.cos(x) + c[i] * Math.sin(x)); } }
    const l = rot(-T, r[0], r[1]); q.sp[k] = [l[0], l[1], r[2]]; return r; }; q.poles = [swing(J.sho(-hs), J.hand, J.hang(-hs, J.hand), 'ea'), swing(J.sho(hs), J.low, J.hang(hs, J.low), 'eb')]; if (J.t < q.grip && !ref) { q.sp.grip[0] = q.grip = J.t; q.sp.grip[1] = 0; } }
  q.lie = 0; if (p.fell) lie(q, p, M);
  return q;
}
const add2 = (a, b) => [a[0] + b[0], a[1] + b[1]], mixed = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], blend = mix, u0 = (u, F) => rot(-F, u[0], u[1]);

// The stick's lower end, for hand and blade as solve() has them. A real blade lies in the plane of its shaft and is one piece with it, so it points away from him the way the shaft does, only turned a
// little to cup the puck (TOE), flat on the ice whatever the shaft's angle is; in the air it keeps the angle it is made with. heel: where the middle of the shaft meets it, HEEL.up over its lower edge and HEEL.back
// behind the place the puck is at. FACE: from the blade to the middle of a puck that lies against it, HOP: how high it goes over one. x: from heel to toe, z: up its face. js/3d/model.js sculpts it to these measures
const HEEL = { up: 0.11, back: 0.36 }, TOE = 0.1, FACE = 0.22, HOP = 0.24;
function crook(q, hand, bl) {
  const d = unit(add(bl, hand, -1)), flat = unit([d[0], d[1], 0]), air = clamp((q.z - 0.12) / 0.3, 0, 1), up = unit(add([0, 0, 1], d, -d[2])), o = unit(add(flat, unit([0, 1, 2].map(i => d[i] * 0.72 + up[i] * 0.69)), air * 3)), p = unit(cross([0, 0, 1], o)), z = cross(o, p), c = Math.cos(TOE), n = -q.hs * Math.sin(TOE), x = [0, 1, 2].map(i => o[i] * c + p[i] * n);
  return { x, y: cross(z, x), z, heel: add(add(add(bl, x, -HEEL.back), z, HEEL.up), [0, 0, 1], -0.05 * (1 - air)) };
}

// The joints for a camera that draws him cs times life size, so that both hands hold the stick and the blade is at the puck. An arm that is too short for its
// place on the shaft slides up it instead of letting go. Elbows point back when the arm hangs, down when it
// reaches forward, forward when it is overhead, out to the side when it reaches back or straight down to the hip (never up beside the head; not further out where the hand is already out, or it would only go up) or across him, and always a little out: a rule with an answer for every place a hand can be
function solve(q, cs, loose) {
  const { hip, u, s, hs, T } = q, R = UPPER + FORE - 0.04, sho = sd => add(add(hip, u, 1.27), s, sd * 0.63), reach = (a, h) => { const d = away(a, h); return d > R ? mix(a, h, R / d) : h; }, more = q.snug ? q.snug * Math.max(0, lerp(0.19, 0.262, clamp((cs - 1.4) / 0.35, 0, 1)) - FACE * S / cs) : 0, /* seen from above the puck is drawn larger, and lies that much further from the blade */ at = [q.bx / cs + (more && q.cup[0] * more), q.by / cs + (more && q.cup[1] * more), 0.05 + Math.max(0, q.z) ** 2 * 3.5 + q.hop]; let bl = at;
  let hand = reach(sho(-hs), q.hand); if (!loose && q.yay < 0.3) { // the stick has its length: on the ice the hand gives way, in the air the blade, as nothing ties it to a place there
    const air = clamp((q.z - 0.1) / 0.3, 0, 1), d = away(hand, at), far = Math.max(d, 3.5); bl = mix(at, mix(hand, at, far / d), air); const e = away(hand, bl), m = clamp(e, lerp(2.85, 0, air), 4.75); if (e !== m) hand = reach(sho(-hs), mix(bl, hand, m / e)); }
  let foot = loose ? null : crook(q, hand, bl), end = loose ? bl : foot.heel, l = away(hand, end), near; const a = sho(hs), on = t => mix(hand, end, t / l), closest = () => near = dot(add(a, hand, -1), add(end, hand, -1)) / l; closest();
  if (!loose && q.one < 0.02 && near < l * 0.95) { const o = on(near), g = away(a, o) - R; if (g > 0) { hand = reach(sho(-hs), add(hand, unit(add(a, o, -1)), g * l / (l - near) * 1.05)); foot = crook(q, hand, bl); end = foot.heel; l = away(hand, end); closest(); } } // the lower arm does not get to the shaft anywhere: the top hand brings it closer
  const w2 = R * R - away(a, on(near)) ** 2, w = w2 > 0 ? Math.sqrt(w2) - 0.005 : 0, t = Math.max(0.32, clamp(Math.min(q.grip, l * 0.6), near - w, near + w)); /* the stretch of the shaft that arm reaches */ const O = q.hold, free = O ? mix(q.free, [O.x / cs + 0.3, O.y / cs, O.z + 0.06], O.w) : q.free, low = reach(a, mix(on(t), free, q.one));
  const hang = (sd, h) => { const a = sho(sd), d = unit([h[0] - a[0], h[1] - a[1], h[2] - a[2]]), c = Math.cos(T), n = Math.sin(T), on = d[0] * c + d[1] * n, under = loose ? 0 : clamp(0.5 - on * 3.3, 0, 1.5), o = loose ? 0 : sd * (under * clamp(1 - 2.2 * sd * (c * d[1] - n * d[0]), 0, 1) + 0.8 * Math.max(0, -sd * dot(d, s))); return add([c * d[2] - n * o, n * d[2] + c * o, Math.min(-on - 0.25, 0.05) - 0.8 * Math.min(1, under)], s, sd * 0.35); }, elbow = (sd, h) => bend(sho(sd), h, UPPER, FORE, q.poles ? q.poles[sd === hs ? 1 : 0] : hang(sd, h)), wide = rot(q.py, 0, 1), legs = [0, 1].map(i => {
    const sd = i ? -1 : 1, F = q.ft[i], n = Math.cos(F[2]), o = Math.sin(F[2]), an = [F[5] - n * 0.14 - n * Math.sin(F[4]) * 0.32, F[6] - o * 0.14 - o * Math.sin(F[4]) * 0.32, F[3] + ANKLE + 0.12 + Math.sin(F[4]) * 0.3], h = [hip[0] + wide[0] * 0.31 * sd, hip[1] + wide[1] * 0.31 * sd, hip[2] - 0.02], w = rot(q.py + clamp(angDiff(F[2], q.py), -0.8, 0.8) * 0.45, 1, sd * 0.16);
    let kn = bend(h, an, THIGH, SHIN, q.lie ? mix([w[0], w[1], 0.12], [q.f[0] + Math.cos(q.py) * 0.35, q.f[1] + Math.sin(q.py) * 0.35, q.f[2]], q.lie) : [w[0], w[1], 0.12]); if (q.lie) kn = [kn[0], kn[1], Math.max(kn[2], 0.3 * q.lie)]; if (q.kn > 0 && sd === hs) kn = mix(kn, [q.kx[0] / S, q.kx[1] / S, 0.26], q.kn); return { sd, h, kn, an, F }; });
  return { bl, foot, hand, low, t, sho, hang, top: elbow(-hs, hand), under: elbow(hs, low), legs, on: away(low, on(t)) < 0.05 };
}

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
    g.lineCap = 'butt'; for (const [m, w, c, share] of bands) { const x = lerp(p[0], q[0], m), y = lerp(p[1], q[1], m), h = lerp(r, s, m) * 1.01, f = Math.min(1, l / (1.1 * p[2])); g.strokeStyle = tone(c, 0.93); g.lineWidth = share ? w * l : w * p[2] * f; g.beginPath(); g.moveTo(x + o * h, y - n * h); g.quadraticCurveTo(x + n * h * 0.4, y + o * h * 0.4, x - o * h, y + n * h); g.stroke(); } g.lineCap = 'round';
  }
  line(a, b, w, col) { const g = this.g, p = this.c.P(...a), q = this.c.P(...b); g.strokeStyle = col; g.lineWidth = w * p[2]; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
  poly(L, col, edge) { const g = this.g; g.beginPath(); for (const a of L) { const q = this.c.P(...a); g.lineTo(q[0], q[1]); } g.closePath(); if (edge) { g.strokeStyle = edge[0]; g.lineWidth = edge[1] * this.c.px; g.stroke(); } g.fillStyle = col; g.fill(); }
  solid(L, col, edge) { const g = this.g; g.beginPath(); this.c.hull(L.map(a => this.c.P(...a))); if (edge) { g.strokeStyle = 'rgba(8,12,18,.6)'; g.lineWidth = edge * this.c.px; g.stroke(); } g.fillStyle = col; g.fill(); }
  far(a) { return this.c.P(...a)[3]; }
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
    else { const Q = seams(K), n = Q.hem.length; Q.hem.forEach((c, i) => belt(-0.24 + 0.27 * i / n, -0.24 + 0.27 * (i + 1) / n, c, 0)); belt(0.06, 1.1, K.body); belt(1.09, 1.66, Q.line, 0); belt(1.13, 1.66, Q.yoke); }
    // cloth: hangs from the shoulder blades and bunches over the hips
    g.lineCap = 'round'; const back = dot(f, this.c.E) < 0 ? -1 : 1; for (const [x0, t0, x1, t1, w] of [[-0.42, 1.0, -0.3, 0.3, 0.09], [0.44, 1.05, 0.34, 0.2, 0.09], [-0.2, 0.42, 0.1, 0.12, 0.07]]) { const v = P(...at(t0, x0, back * 0.45)), m = P(...at((t0 + t1) / 2, (x0 + x1) / 2 + 0.05, back * 0.48)), n = P(...at(t1, x1, back * 0.45)); g.lineWidth = w * c[2]; g.strokeStyle = K.white ? 'rgba(70,90,112,.15)' : 'rgba(0,0,0,.15)'; g.beginPath(); g.moveTo(v[0], v[1]); g.quadraticCurveTo(m[0], m[1], n[0], n[1]); g.stroke(); }
    { const s = g.createLinearGradient(...P(...at(-0.4, 0, 0)).slice(0, 2), ...P(...at(1.6, 0, 0)).slice(0, 2)); s.addColorStop(0, 'rgba(6,12,22,.3)'); s.addColorStop(0.35, 'rgba(6,12,22,.05)'); s.addColorStop(0.75, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(255,255,255,.16)'); g.fillStyle = s; g.fillRect(c[0] - 1.8 * c[2], c[1] - 1.8 * c[2], 3.6 * c[2], 3.6 * c[2]); }
    const fc = dot(f, this.c.E), dn = u.map(x => -x), own = !K.zebra && fc > 0.1 && root.HockeyLogos && root.HockeyLogos.of(p.T.def); if (own) this.decal(at(0.74, 0, 0.46 * this.big), s, dn, g => g.drawImage(this.crest(own), -0.5, -0.5, 1, 1)); // a logo of one's own, no further than the cloth goes
    g.restore(); if (K.zebra) return;
    if (fc < -0.1) this.decal(at(0.58, 0, -0.48 * this.big), s.map(x => -x), dn, g => g.drawImage(this.back(), -0.8, -0.8, 1.6, 1.6)); else if (fc > 0.22 && !own) this.decal(at(0.6, 0, 0.49 * this.big), s, dn, g => g.drawImage(this.front(), -0.6, -0.35, 1.2, 0.7));
  }
  // name and number, and the club's letters: painted once each
  back() {
    const K = this.K, p = this.p; return this.c.part(p.T.def.short + p.a.num + 'back' + p.a.name, 1.6, 1.6, 64, g => { const nm = String(p.a.name || '').split(' ').pop().toUpperCase(); g.textAlign = 'center'; g.textBaseline = 'middle'; const Q = seams(K); g.fillStyle = Q.name; if (nm) { g.font = '800 0.23px ' + FONT; const l = g.measureText(nm).width; g.save(); g.translate(0, -0.47); g.scale(Math.min(1, 1.05 / l), 1); g.fillText(nm, 0, 0); g.restore(); } g.font = '800 0.9px ' + FONT; g.lineWidth = 0.09; g.fillStyle = K.num; g.strokeStyle = Q.edge; g.strokeText(p.a.num, 0, 0.06); g.fillText(p.a.num, 0, 0.06); });
  }
  front() { const K = this.K, T = this.p.T.def; return this.c.part(T.short + 'front', 1.2, 0.7, 64, g => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 0.42px ' + FONT; g.lineWidth = 0.06; g.strokeStyle = K.dark; if (!K.white) g.strokeText(T.short, 0, 0); g.fillStyle = K.white ? K.num : K.trim; g.fillText(T.short, 0, 0); }); }

  crest(o) { return this.c.part(this.p.T.def.short + 'crest' + o.n, 1, 1, 128, g => { g.imageSmoothingQuality = 'high'; root.HockeyLogos.fit(g, o, 0, 0, 0.98, 0.92); }); }

  // ---- head: a helmet longer than it is wide, set low between the shoulders, with the face let into the front
  head(q) {
    const g = this.g, K = this.K, { R, D, E } = this.c, G = this.big > 1, rx = G ? 0.47 : 0.425, ry = G ? 0.375 : 0.33, rz = G ? 0.42 : 0.365, yaw = q.head, c = add(add(q.neck, q.u, 0.2 + 0.2 * (q.lie || 0)), [Math.cos(yaw) * 0.13, Math.sin(yaw) * 0.13, 0.2].map(x => x * (1 - (q.lie || 0) * 0.7))), cn = Math.cos(q.nod), sn = Math.sin(q.nod), out = ([x, y, z]) => { const X = x * cn + z * sn, Z = z * cn - x * sn, v = rot(yaw, X, y); return [v[0], v[1], Z]; }, inn = v => { const a = rot(-yaw, v[0], v[1]); return [a[0] * cn - v[2] * sn, a[1], v[2] * cn + a[0] * sn]; };
    const eye = inn(E), rim = m => { const a = [rx * m[0], ry * m[1], rz * m[2]], l = len(a); return [rx * a[0] / l, ry * a[1] / l, rz * a[2] / l]; }, P = v => this.c.P(...add(c, out(v)));
    const pt = (az, el, k = 1) => { let n = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)], v = [n[0] * rx, n[1] * ry, n[2] * rz]; const w = [n[0] / rx, n[1] / ry, n[2] / rz], d = dot(w, eye); if (d < 0) { const m = unit(add(unit(w), eye, -dot(unit(w), eye))); v = rim(m); } return P(v.map(x => x * k)); };
    // how much a point faces us; a patch is left out when it is all round the back, and so are its points right at the back
    const face = (az, el) => dot(unit([Math.cos(el) * Math.cos(az) / rx, Math.cos(el) * Math.sin(az) / ry, Math.sin(el) / rz]), eye), patch = (L, col, k, out = 0.04) => { const F = L.map(a => face(...a)); if (Math.max(...F) < out) return; g.beginPath(); L.forEach(([a, e], i) => { if (F[i] < -0.4) return; const v = pt(a, e, k); g.lineTo(v[0], v[1]); }); g.closePath(); g.fillStyle = col; g.fill(); };
    const o = this.c.P(...c), z = o[2]; this.limb(add(q.neck, q.u, -0.05), add(c, [0, 0, -0.2]), 0.21, 0.2, K.zebra ? '#1a1d22' : '#b98767'); g.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, m = inn([0, 1, 2].map(j => R[j] * Math.cos(a) + D[j] * Math.sin(a))), v = P(rim(unit(m))); g.lineTo(v[0], v[1]); } g.closePath();
    g.strokeStyle = 'rgba(8,14,24,.5)'; g.lineWidth = 0.07 * z; g.stroke(); const hi = this.c.P(...add(c, [-0.08, 0.1, 0.3])), H = g.createRadialGradient(hi[0], hi[1], 0.02 * z, o[0], o[1], 0.46 * z); H.addColorStop(0, tone(K.helmet, 1.38)); H.addColorStop(0.25, tone(K.helmet, 1.12)); H.addColorStop(0.7, tone(K.helmet, 0.86)); H.addColorStop(1, tone(K.helmet, 0.5)); g.fillStyle = H; g.fill();
    const front = eye[0]; g.lineCap = 'round';
    if (G) { // the mask: the club's colours swept back over it, the cage in front
      const one = K.white ? K.trim : K.body, two = K.white ? K.two || K.dark : K.trim; for (const s of [-1, 1]) { patch([[s * 0.75, 0.55], [s * 1.2, 1.0], [s * 2.2, 0.85], [s * 2.5, 0.2], [s * 1.6, -0.1], [s * 1.1, 0.1]], tone(one, 0.98), 1.01); patch([[s * 1.1, -0.2], [s * 1.7, -0.15], [s * 2.1, -0.5], [s * 1.5, -0.8], [s * 1.0, -0.7]], tone(two, 0.95), 1.01); }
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
  stick(q, hand, blade, foot) {
    if (this.K.zebra) return; const g = this.g, G = this.c.gear(this.p), P = this.c.P, hs = q.hs, heel = foot.heel, d = unit(add(heel, hand, -1)), butt = add(hand, d, -0.42);
    const bow = t => { const o = mix(butt, heel, t), b = 4 * t * (1 - t) * 0.62; return [o[0] + q.fx[0] * b, o[1] + q.fx[1] * b, o[2]]; }, run = (a, b, w, c) => { g.beginPath(); let s = 0; for (let i = 0; i <= 6; i++) { const o = P(...bow(lerp(a, b, i / 6))); s += o[2] / 7; g.lineTo(o[0], o[1]); } g.strokeStyle = c; g.lineWidth = w * s; g.stroke(); };
    g.lineCap = 'butt'; g.lineJoin = 'round'; run(0, 1, 0.125, 'rgba(8,10,14,.55)'); run(0, 1, 0.088, G.shaft); run(0.5, 0.86, 0.048, G.brand); run(0, 1, 0.019, 'rgba(255,255,255,.4)'); run(0, 0.09, 0.115, '#f1f4f5'); g.lineCap = 'round';
    // The blade, from the heel (0) to the toe (1) and h over its lower edge, curved for his hand. As on the ice in 3D (model.js) it has no waist where it leaves the shaft: the back edge runs straight down to the ice, the front one leaves
    // the shaft at N(0.42) and sweeps into the top of the blade, towards where the two lines would meet (meet). low: which way the bent shaft points down there
    const B = (t, h) => { const o = add(add(heel, foot.x, 0.98 * t), foot.z, h - 0.11), c = -hs * 0.08 * t * t; return add(o, foot.y, c); }, low = unit(add(heel, add(mix(butt, heel, 0.5), [q.fx[0], q.fx[1], 0], 1.24), -1)), up = unit(cross(low, foot.y)), N = (k, w) => add(add(heel, low, -k), up, w), fall = -dot(low, foot.z), meet = N(fall > 0.05 ? clamp((0.147 - 0.049 * dot(up, foot.z)) / fall, 0, 0.36) : 0.36, 0.049), top = B(0.36, 0.257), sweep = [0, 0.2, 0.4, 0.6, 0.8, 1].map(t => mix(mix(N(0.42, 0.049), meet, t), mix(meet, top, t), t));
    this.poly([N(0.42, -0.049), N(0.02, -0.049), B(0.07, 0.01), B(0.35, 0), B(0.65, 0.02), B(0.86, 0.09), B(0.97, 0.21), B(0.95, 0.29), B(0.6, 0.265), ...sweep.reverse()], '#17191d', ['rgba(8,10,14,.75)', 0.07]);
    this.poly([B(0.13, 0), B(0.35, 0), B(0.65, 0.02), B(0.86, 0.09), B(0.97, 0.21), B(0.95, 0.29), B(0.6, 0.265), top, B(0.15, 0.257)], G.tape); // and how it is taped: see HockeyView.gear
    { const j = G.job, W = '#f1f3f4', toe = (t0, col) => this.poly([B(t0, 0), B((t0 + 0.92) / 2, 0), B(0.92, 0.02), B(1, 0.12), B(0.93, 0.24), B((t0 + 0.93) / 2, 0.25), B(t0, 0.26)], col), strip = (a, b) => this.poly([B(a, 0.085), B((a + b) / 2, 0.08), B(b, 0.085), B(b, 0.175), B((a + b) / 2, 0.175), B(a, 0.18)], W), turns = (t0, n, col) => { for (let i = 0; i < n; i++) { const t = t0 + (0.9 - t0) * (i + 0.5) / n; this.line(B(t, 0.02), B(t + 0.035, 0.24), 0.024, col); } }, near = this.c.s <= 1.5, DK = 'rgba(20,28,38,.5)', LT = 'rgba(255,255,255,.3)';
      if (j === 1) strip(0.14, 0.9); else if (j === 2) { toe(0.52, W); turns(0.52, near ? 5 : 2, DK); } else if (j === 5) { toe(0.6, W); turns(0.6, near ? 4 : 2, DK); strip(0.12, 0.56); } else if (j === 4) { turns(0.36, near ? 5 : 3, 'rgba(255,255,255,.7)'); if (near) this.line(B(0.5, 0.02), B(0.72, 0.24), 0.024, 'rgba(255,255,255,.7)'); } else if (j === 3) { turns(0.1, near ? 7 : 3, DK); if (near) for (const [a, b, h] of [[0.2, 0.34, 0.1], [0.42, 0.6, 0.17], [0.55, 0.8, 0.08], [0.7, 0.85, 0.2]]) this.line(B(a, h), B(b, h + 0.03), 0.045, 'rgba(20,22,26,.6)'); } else turns(0.1, near ? 7 : 3, j === 6 ? DK : LT); }
  }

  // a goalie's arm from shoulder to wrist, all given
  sleeve(a, h, o) { const e = bend(a, h, UPPER, FORE, o), K = this.K; this.limb(a, e, 0.38, 0.33, K.body); this.limb(e, h, 0.33, 0.27, K.body, bands(seams(K).arm, 0.36, 0.7)); }
  // trunk of somebody standing at (0, 0): where his hips are, where his chest faces and how far it leans, forward and to the side
  trunk(hip, T, lean, tilt, head, nod) { const u = unit([Math.cos(T) * Math.sin(lean) - Math.sin(T) * tilt, Math.sin(T) * Math.sin(lean) + Math.cos(T) * tilt, Math.cos(lean)]); let s = [-Math.sin(T), Math.cos(T), 0]; s = unit(add(s, u, -dot(s, u))); return { hip, u, s, f: cross(s, u), neck: add(hip, u, SPINE), head, nod, sho: sd => add(add(hip, u, 1.26), s, sd * 0.74) }; }

  // the trunk of a goalie who has thrown himself across: hip is where his hips are by now, all else is as of somebody who stands and then turned with him (turn, from sprawl() in engine.js, in his own frame)
  laid(hip, T, lean, head, turn) { const b = this.trunk([0, 0, 0], T, lean, 0, head, 0.2), t = a => { const [x, y, z] = turn([...rot(-T, a[0], a[1]), a[2]]); return [...rot(T, x, y), z]; }; return { hip, u: t(b.u), s: t(b.s), f: t(b.f), neck: add(hip, t(b.neck)), head, nod: 0.2, sho: sd => add(hip, t(b.sho(sd))) }; }

  player(q) {
    const g = this.g, K = this.K, { hip, u, s, f, T, hs } = q, Q = seams(K), SK = Q.ground, L = [], put = (o, fn, k = 0) => L.push([this.far(o) + k, fn]); g.lineJoin = g.lineCap = 'round';
    const J = solve(q, this.c.s, K.zebra), wide = rot(q.py, 0, 1), { hand, low, bl } = J;
    // legs: skate, sock over the shin pad, and pants, wide and square, down to the knee
    for (const { sd, h, kn, an, F } of J.legs) {
      put(mix(kn, an, 0.6), () => { this.skate(F); this.limb(kn, an, 0.265, 0.175, SK, K.zebra ? null : bands(Q.sock.slice().reverse() /* they count from the ankle, he is drawn from the knee */, 0.3, 0.7)); });
      put(mix(h, kn, 0.5), () => { this.limb(h, kn, 0.45, 0.35, K.pants); const w = [wide[0] * sd, wide[1] * sd, 0]; if (dot(w, this.c.E) > -0.35) this.line(add(h, w, 0.36), add(kn, w, 0.28), 0.085, K.trim === K.pants ? K.body : K.trim); });
    }
    put(add(hip, u, -0.2), () => this.limb(add(hip, s, -0.24), add(hip, s, 0.24), 0.47, 0.47, K.pants), 0.02);
    put(add(hip, u, 0.85), () => this.jersey(q)); put(add(q.neck, [0, 0, 0.5]), () => this.head(q), -0.1);
    const arm = (sd, h, e) => {
      const a = J.sho(sd), w = mix(e, h, 0.74), ex = add(h, unit([h[0] - e[0], h[1] - e[1], h[2] - e[2]]), 0.1);
      put(mix(a, e, 0.4), () => { this.limb(a, e, 0.335, 0.26, K.body, K.zebra ? [[0.25, 0.1, '#1a1d22'], [0.55, 0.1, '#1a1d22'], [0.85, 0.1, '#1a1d22']].concat(K.arm ? [[0.68, 0.26, K.arm]] : []) : null); }, -0.12);
      put(mix(e, h, 0.6), () => { this.limb(e, w, 0.26, 0.205, K.body, K.zebra ? [[0.3, 0.1, '#1a1d22'], [0.7, 0.1, '#1a1d22']] : bands(Q.arm, 0.3, 0.7)); if (K.zebra) { this.limb(w, ex, 0.12, 0.13, K.glove); return; } this.limb(mix(e, h, 0.7), ex, 0.232, 0.185, K.glove, [[0.1, 0.09, K.trim], [0.6, 0.03, '#0c0e11'], [0.8, 0.03, '#0c0e11']]); }, -0.2);
    };
    arm(-hs, hand, J.top); arm(hs, low, J.under); put(mix(hand, bl, 0.35), () => this.stick(q, hand, bl, J.foot), Math.max(0, Math.max(this.far(hand), this.far(low)) - this.far(mix(hand, bl, 0.35))) - 0.15);
    for (const [, fn] of L.sort((a, b) => b[0] - a[0])) fn();
  }
}
root.HockeyBody = { pose, solve, HEEL, Painter, seams, dropping, shown, DROP };
})(window);
