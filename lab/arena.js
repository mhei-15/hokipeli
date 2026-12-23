// The still things of the 3D trial: ice, boards, glass, stands, nets and the puck
(function (root) {
'use strict';
const { RINK } = root.Hockey, { unit, cross } = root.Stage3D, TAU = Math.PI * 2, hyp = Math.hypot;
class Shape {
  constructor() { this.pos = []; this.nor = []; this.bind = []; this.mat = []; this.idx = []; }
  quad(P, n, mat, B) { const o = this.mat.length; P.forEach((p, i) => { this.pos.push(...p); this.nor.push(...(n.length === 4 ? n[i] : n)); this.bind.push(...(B ? B[i] : p)); this.mat.push(mat); }); this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  tube(L, r, mat, sides = 8) { const o = this.mat.length; L.forEach((p, i) => { const d = unit([0, 1, 2].map(k => L[Math.min(L.length - 1, i + 1)][k] - L[Math.max(0, i - 1)][k])), a = unit(cross(d, Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), b = cross(d, a); for (let j = 0; j < sides; j++) { const t = j / sides * TAU, n = [0, 1, 2].map(k => a[k] * Math.cos(t) + b[k] * Math.sin(t)); this.pos.push(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r); this.nor.push(...n); this.bind.push(i, j, 0); this.mat.push(mat); if (i < L.length - 1) { const k = o + i * sides + j, l = o + i * sides + (j + 1) % sides; this.idx.push(k, l, k + sides, l, l + sides, k + sides); } } }); }
  done() { return { pos: new Float32Array(this.pos), nor: new Float32Array(this.nor), bind: new Float32Array(this.bind), mat: new Uint8Array(this.mat), ao: new Float32Array(this.mat.length).fill(1), idx: new Uint32Array(this.idx), glass: [] }; }
}
// the outline of the rink, pushed out by o: points, the way out, and how far along
function outline(o, n = 26) { const R = RINK.CR, cx = RINK.W - R, cy = RINK.H - R, L = []; for (const [x, y, a] of [[cx, cy, 0], [-cx, cy, 1], [-cx, -cy, 2], [cx, -cy, 3]]) for (let i = 0; i <= n; i++) { const t = (a + i / n) * Math.PI / 2; L.push([x + Math.cos(t) * (R + o), y + Math.sin(t) * (R + o), Math.cos(t), Math.sin(t)]); } L.push(L[0]); let s = 0; return L.map((p, i) => { if (i) s += hyp(p[0] - L[i - 1][0], p[1] - L[i - 1][1]); return [...p, s]; }); }
function arena(stage) {
  const A = outline(0), rail = outline(0.45), W = outline(4), T = outline(58), still = new Shape(), glass = new Shape(), far = new Shape(), near = new Shape(), sheet = new Shape(); const up = (p, z) => [p[0], p[1], z];
  for (let i = 0; i < A.length - 1; i++) {
    const a = A[i], b = A[i + 1], na = [-a[2], -a[3], 0], nb = [-b[2], -b[3], 0], n = [na, nb, nb, na], wall = (S, z0, z1, m) => S.quad([up(a, z0), up(b, z0), up(b, z1), up(a, z1)], n, m, [[a[4], z0, 0], [b[4], z0, 0], [b[4], z1, 0], [a[4], z1, 0]]);
    wall(still, 0, 0.72, 21); wall(still, 0.72, 3.3, 20); wall(still, 3.3, 3.55, 22); still.quad([up(a, 3.55), up(b, 3.55), up(rail[i + 1], 3.55), up(rail[i], 3.55)], [0, 0, 1], 22); wall(glass, 3.55, 8.6, 23);
    const S = a[2] + b[2] > 0.9 ? near : far; S.quad([up(rail[i], 3.2), up(rail[i + 1], 3.2), up(W[i + 1], 3), up(W[i], 3)], [0, 0, 1], 28); const k = 62; S.quad([up(W[i], 3), up(W[i + 1], 3), up(T[i + 1], 33), up(T[i], 33)], [-(a[2] + b[2]) * 0.4, -(a[3] + b[3]) * 0.4, 0.6], 24, [[a[4], 0, 0], [b[4], 0, 0], [b[4], k, 0], [a[4], k, 0]]);
    sheet.pos.push(0, 0, 0, a[0], a[1], 0, b[0], b[1], 0); const o = sheet.mat.length; sheet.mat.push(0, 0, 0); sheet.idx.push(o, o + 1, o + 2);
  } sheet.nor = sheet.pos; sheet.bind = sheet.pos;
  // nets, off the same measures as the game's (View.cage)
  const v = Object.create(root.HockeyView.prototype); v.bulge = [0, 0]; v.dent = [[0, 1], [0, 1]]; const C = v.cage(0), nets = new Shape(); for (const e of [1, -1]) { const at = (x, d, z) => [x, e * (89 + d), z * root.HockeySolo.TALL]; nets.tube([at(-3.05, 0, 0), at(-3.05, 0, 3.92), at(-2.97, 0, 4), at(2.97, 0, 4), at(3.05, 0, 3.92), at(3.05, 0, 0)], 0.1, 25, 10); nets.tube(C.roof.map(p => at(p[0], p[1], 4)), 0.075, 26); nets.tube(C.base.map(p => at(p[0], p[1], 0.14)), 0.16, 26); const m = C.base.length >> 1; nets.tube([at(C.base[m][0], C.base[m][1], 0.1), at(C.roof[m][0], C.roof[m][1], 4)], 0.06, 26); const on = (j, t) => { const f = Math.max(0, Math.min(C.base.length - 1, j)), i = Math.floor(f), w = f - i, g = L => { const a = L[i], b = L[Math.min(L.length - 1, i + 1)]; return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]; }, a = g(C.base), b = g(C.roof); return at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * 0.12, t * 4); };
    for (const s of [-1, 1]) for (let j = -9; j < 28; j += 0.5) { const L = []; for (let k = 0; k <= 6; k++) { const q = j + s * k * 1.5; if (q >= 0 && q <= 18) L.push(on(q, k / 6)); } if (L.length > 1) nets.tube(L, 0.014, 26, 3); } for (let x = -3; x <= 3; x += 0.28) for (const s of [-1, 1]) nets.tube([at(x, 0, 4), at(Math.max(-2.95, Math.min(2.95, x + s * 1.2)), 1.62, 4)], 0.014, 26, 3); }
  const pk = new Shape(), n = 28; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, P = (t, z) => [Math.cos(t) * 0.125, Math.sin(t) * 0.125, z]; pk.quad([P(a, 0), P(b, 0), P(b, 0.083), P(a, 0.083)], [[Math.cos(a), Math.sin(a), 0], [Math.cos(b), Math.sin(b), 0], [Math.cos(b), Math.sin(b), 0], [Math.cos(a), Math.sin(a), 0]], 12); pk.quad([[0, 0, 0.083], P(a, 0.083), P(b, 0.083), P(b, 0.083)], [0, 0, 1], 12); } const puck = pk.done(); puck.bone = new Uint8Array(puck.mat.length * 4); puck.wgt = new Uint8Array(puck.mat.length * 4); for (let i = 0; i < puck.wgt.length; i += 4) puck.wgt[i] = 255;
  const m = S => stage.mesh(S.done()); return { still: m(still), glass: m(glass), far: m(far), near: m(near), nets: m(nets), sheet: m(sheet), puck: stage.mesh(puck) };
}
root.Arena3D = arena;
})(window);
