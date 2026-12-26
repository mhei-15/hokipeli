// The gear a team of the career has bought, as it is seen (climb.js: GEAR). A step of gear takes pieces out of the finished models of model.js, gives others another
// stuff and hangs new pieces on the same bones. What comes out is a model like any other, so it is drawn as before and costs a frame nothing more.
// A set of gear is [sticks, skates, helmets, pads], each 0 to 5 as in GEAR. PRO is what everybody wears outside the career
(function (root) {
'use strict';
const { B, HEAD, tools } = root.Skater3D, { nets, smin, smax, ell, box, cone, sm, lerp, clamp, add, unit, REST_K } = tools, PRO = 3, hyp = Math.hypot, TAU = Math.PI * 2;
// stuffs, by their numbers in the shader (PAINT below): shafts 30 to 34, goalie sticks 35 and 36, blades 40 to 44 (they bend like the usual one), 45 the glow round one
const FIG = 50, SOLE = 51, FLAME = 58, STRAP = 59, SHELL = 60, DOME = 61, BALL = 62, CUSHION = 63, SQUARE = 48 /* the one on his stick hand */,  FIELD = 68 /* over the jersey, with which it swings */, SHEER = 47 /* over the rest of him */, GLOW = 69, STEEL = 8;

// ---------- new pieces ----------
const foot = f => (x, y, z) => f(x, Math.abs(y) - 0.31, z), head = f => (x, y, z) => f(x - HEAD[0], y, z - HEAD[2]);
// figure skates: a slim white boot, a brown sole with a heel under it
const figure = foot((x, v, z) => { let d = smin(cone([x, v, z], [-0.2, 0, 0.42], [0.28, 0, 0.36], 0.135, 0.115), ell(x - 0.36, v, z - 0.36, 0.2, 0.125, 0.105), 0.08); d = smin(d, cone([x, v, z], [-0.17, 0, 0.45], [-0.02, 0, 0.9], 0.135, 0.18), 0.12); d = smin(d, cone([x, v, z], [0.04, 0, 0.7], [0.17, 0, 1.06], 0.09, 0.075), 0.06); return smax(smax(d, 0.27 - z, 0.02), z - 1.06, 0.03); });
const sole = foot((x, v, z) => Math.min(box(x - 0.13, v, z - 0.25, 0.43, 0.115, 0.03, 0.02), box(x + 0.24, v, z - 0.19, 0.095, 0.085, 0.08, 0.02)));
// Dad's old helmet: a bowl that sits high, with a padded rim and three ridges
const bowl = head((x, y, z) => { let d = ell(x + 0.02, y, z - 0.03, 0.45, 0.36, 0.4); d -= 0.03 * sm(0.07, 0.02, Math.abs(Math.abs(y) - 0.15)) * sm(0.12, 0.25, z) + 0.03 * sm(0.07, 0.02, Math.abs(y)) * sm(0.12, 0.25, z); const rim = 0.04 + x * 0.12; d = smax(d, rim - z, 0.03); return smin(d, smax(Math.abs(ell(x + 0.02, y, z - 0.03, 0.475, 0.385, 0.42)) - 0.022, Math.abs(z - rim - 0.03) - 0.045, 0.02), 0.02); });
// the helmet of the prototypes: one smooth shell with the face behind dark glass
const shell = head((x, y, z) => { let d = ell(x + 0.02, y, z - 0.01, 0.5, 0.385, 0.43); d = smin(d, ell(x - 0.12, y, z + 0.27, 0.32, 0.27, 0.21), 0.14); d = smin(d, box(x + 0.28, y, z - 0.24, 0.26, 0.028, 0.1, 0.025), 0.08); return smax(d, -(z + 0.5), 0.04); });
// the mind-reading one: the usual helmet with a lit crown, and two feelers with a ball on each
const crown = head((x, y, z) => smax(Math.abs(ell(x + 0.02, y, z - 0.02, 0.49, 0.395, 0.44)) - 0.02, Math.abs(z - 0.17) - 0.06, 0.02)), TIP = sd => [-0.22, sd * 0.36, 0.72];
// Sofa cushions, in the frames of the usual pads and as large as they are: thick in the middle, a button in it
const puff = (u, v, w, a, b, c) => { const k = Math.max(0, 1 - (u / a) ** 2) * Math.max(0, 1 - (v / b) ** 2), t = 0.05 + c * Math.sqrt(k) - 0.09 * Math.exp(-(u * u + v * v) / 0.012); return box(u, v, w, a, b, Math.max(0.05, t), 0.05) * 0.8; };
const cushPad = (x, y, z) => Math.min(puff(x + 0.0, y, z - 0.15, 0.53, 0.49, 0.2), puff(x - 1.13, y, z - 0.13, 0.64, 0.47, 0.2)), cushBlock = (x, y, z) => smin(puff(z - 0.08, y, x - 0.16, 0.6, 0.36, 0.13), cone([x, y, z], [-0.05, 0, 0.1], [-0.3, 0, 0.28], 0.17, 0.2), 0.04);

const own = (m, f) => { m.ao = m.P.map((p, i) => { const n = m.N[i]; let o = 0, k = 1; for (const s of [0.05, 0.13, 0.26]) { o += k * Math.max(0, s - f(p[0] + n[0] * s, p[1] + n[1] * s, p[2] + n[2] * s)) / s; k *= 0.6; } return clamp(1 - o * 0.6, 0.15, 1); }); return m; };
const solid = (o, a, b, c) => { const P = [], N = [], I = []; for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const n = [0, 0, 0]; n[ax] = s; const u = (ax + 1) % 3, v = (ax + 2) % 3, i = P.length; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const w = [0, 0, 0]; w[ax] = s; w[u] = p; w[v] = q; P.push([o[0] + w[0] * a, o[1] + w[1] * b, o[2] + w[2] * c]); N.push(n); } I.push(i, i + 1, i + 2, i, i + 2, i + 3); } return { P, N, I }; };
// a tube along points, of the radius r(i)
const tube = (L, r, n) => { const P = [], N = [], I = []; L.forEach((p, i) => { const d = unit(add(L[Math.min(L.length - 1, i + 1)], L[Math.max(0, i - 1)], -1)), a = unit(Math.abs(d[0]) > 0.9 ? [-d[2], 0, d[0]] : [0, d[2], -d[1]]), b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]]; for (let j = 0; j < n; j++) { const t = j / n * TAU, v = [0, 1, 2].map(k => a[k] * Math.cos(t) + b[k] * Math.sin(t)); P.push(add(p, v, r(i))); N.push(v); if (i < L.length - 1) { const k = i * n + j, l = i * n + (j + 1) % n; I.push(k, l, k + n, l, l + n, k + n); } } }); return { P, N, I }; };
const line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), feet = p => p[1] > 0 ? B.ftL : B.ftR, top = () => B.head;
// each: (h: the size of a triangle) => [[mesh, stuff, bone of a point, frame it is made in, see-through]]
const PIECES = {
  figure: h => [[own(nets(figure, [-0.5, -0.55, 0.15], [0.7, 0.55, 1.15], h * 0.7), figure), FIG, feet], [nets(sole, [-0.5, -0.5, 0.05], [0.7, 0.5, 0.34], h * 0.5), SOLE, feet], ...[1, -1].flatMap(s => [solid([0.1, s * 0.31, 0.055], 0.5, 0.014, 0.05), solid([-0.24, s * 0.31, 0.12], 0.05, 0.03, 0.04), solid([0.24, s * 0.31, 0.16], 0.12, 0.03, 0.07), solid([0.56, s * 0.31, 0.085], 0.05, 0.02, 0.055)].map(m => [m, STEEL, feet]))],
  rocket: () => [...[1, -1].map(s => [tube([[-0.2, 0.55, 0], [-0.24, 0.54, 0.08], [-0.42, 0.49, 0.11], [-0.62, 0.44, 0.155], [-0.6, 0.445, 0.12], [-0.45, 0.48, 0.02]].map(q => [q[0], s * 0.31, q[1]]), i => [0.01, 0.08, 0.11, 0.155, 0.12, 0.02][i], 9), STEEL, feet]), ...[1, -1].map(s => [tube(line(7, t => [-0.6 - 1.5 * t, s * 0.31, 0.44 - 0.06 * t]), i => [0.13, 0.17, 0.17, 0.15, 0.12, 0.085, 0.045, 0.004][i], 9), FLAME, feet, null, true])],
  bowl: h => [[own(nets(bowl, [-0.55, -0.5, HEAD[2] - 0.12], [0.65, 0.5, HEAD[2] + 0.52], h * 0.55), bowl), 3, top], [tube(line(8, t => { const a = lerp(-1.75, 1.75, t); return [HEAD[0] - 0.02 + 0.05 * Math.cos(a), 0.345 * Math.sin(a) / Math.sin(1.75), HEAD[2] + 0.04 - 0.52 * Math.cos(a * 0.9)]; }), () => 0.02, 5), STRAP, top]],
  cage: () => { const X = (y, z) => 0.47 * Math.sqrt(Math.max(0.05, 1 - (y / 0.42) ** 2 - ((z + 0.05) / 0.56) ** 2)) + 0.05, at = (y, z) => [HEAD[0] + X(y, z), y, HEAD[2] + z]; return [...[0.1, 0.0, -0.1, -0.2, -0.3, -0.4].map(z => line(8, t => at(lerp(-0.32, 0.32, t) * (z < -0.3 ? 0.7 : 1), z))), ...[-0.26, -0.13, 0, 0.13, 0.26].map(y => line(6, t => at(y, lerp(0.12, -0.42 + y * y * 1.6, t))))].map(L => [tube(L, () => 0.014, 4), STEEL, top]); },
  shell: h => [[own(nets(shell, [-0.65, -0.5, HEAD[2] - 0.6], [0.75, 0.5, HEAD[2] + 0.6], h * 0.55), shell), SHELL, top]],
  mind: h => [[nets(crown, [-0.55, -0.5, HEAD[2] + 0.05], [0.65, 0.5, HEAD[2] + 0.3], Math.max(0.05, h * 0.5)), DOME, top], ...[1, -1].map(s => [tube(line(4, t => add(HEAD, [lerp(-0.12, -0.22, t), s * lerp(0.2, 0.36, t * t), lerp(0.36, 0.68, t)])), () => 0.022, 5), STEEL, top]), ...[1, -1].map(s => [tube(line(6, t => add(add(HEAD, TIP(s)), [0, 0, -0.1 * Math.cos(t * Math.PI)])), i => 0.1 * Math.sin(Math.max(0.03, Math.min(0.97, i / 6)) * Math.PI), 9), BALL, top])],
  cushions: h => [...[B.shL, B.shR].map(b => [nets(cushPad, [-0.7, -0.65, -0.3], [1.95, 0.65, 0.6], h * 0.8), CUSHION, () => b, REST_K[b]]), [nets(cushBlock, [-0.65, -0.5, -0.7], [0.45, 0.5, 0.85], h * 0.7), SQUARE, () => B.haR, REST_K[B.haR]]],
  // the light round a laser stick: along the shaft, and round its blade
  glow: () => [[tube(line(9, t => [lerp(0.26, 1.02, t), 0, 0]), i => i ? 0.13 : 0.02, 8), GLOW, 'shaft', null, true], [tube(line(8, t => [lerp(-0.08, 1.0, t), 0, 0.15]), i => i && i < 8 ? 0.21 : 0.05, 8), 45, () => B.blade, null, true]]
};
// ---------- what a step does ----------
// put: another stuff for a stuff of model.js, for all of it or only on the feet or the head; off: what is taken away; hang: new pieces. look: other colours, by the number on his back
const OLD = ['#d8c9a0', '#8f2f22', '#2f4d73', '#5b3a22', '#c9c6bd', '#33513b'], SKATER = {
  sticks: [{ put: { 9: 30, 10: 40 } }, { put: { 9: 31, 10: 41 } }, { put: { 9: 32, 10: 42 } }, {}, { put: { 9: 33, 10: 43 } }, { put: { 9: 34, 10: 44 }, hang: ['glow'] }],
  skates: [{ off: ['6', 'foot 7', 'foot 8'], hang: ['figure'] }, { put: { 6: 52, 'foot 7': 56 } }, { put: { 6: 53 } }, {}, { put: { 6: 54, 'foot 8': 57 } }, { put: { 6: 55 }, hang: ['rocket'] }],
  helmets: [{ off: ['3', 'head 7', '11'], hang: ['bowl'], look: n => ({ uHelmet: OLD[n % OLD.length] }) }, { off: ['11'], hang: ['cage'], look: n => ({ uHelmet: n % 3 ? '#e6e5df' : '#15181c' }) }, { look: () => ({ uHelmet: '#15181c' }) }, {}, { off: ['3', '11', 'head 7'], hang: ['shell'], look: () => ({ uShape: [0, -0.07, -0.03], uWide: 0, uFuzz: [0, 0, 0] }) /* no beard comes through the dark glass */ }, { off: ['11'], hang: ['mind'] }]
}, GOALIE = {
  sticks: [{ put: { 18: 35, 10: 40 } }, { put: { 18: 35, 10: 41 } }, { put: { 10: 42 } }, {}, { put: { 10: 43 } }, { put: { 18: 36, 10: 44 } }], skates: SKATER.skates,
  pads: [{ off: ['14', '15'], put: { 16: 64, 17: 66 }, hang: ['cushions'] }, { put: { 14: 65, 15: 65, 16: 65, 17: 66 } }, { look: () => ({ uPadA: '#23272d', uPadB: '#23272d', uHelmet: '#d9dcde' }) }, {}, { put: { 14: 67, 15: 67, 16: 67, 17: 49 } }, { put: { 14: 67, 15: 67, 16: 67, 17: 49 }, field: true }]
}, KINDS = ['sticks', 'skates', 'helmets', 'pads'], steps = (gear, keeper) => { const A = keeper ? GOALIE : SKATER; return KINDS.map((k, i) => A[k] && A[k][gear[i]]).filter(Boolean); };
const plain = gear => !gear || gear.every(n => n === PRO);
const DONE = new Map(), piece = (k, h) => { const key = k + ' ' + h; if (!DONE.has(key)) DONE.set(key, PIECES[k](h)); return DONE.get(key); };
// model: one of build(). gear: a set. rough: the roughest model of the same man, for what needs no more. Returns another model; the first one stays as it is
function wear(model, gear, h, keeper, rough) {
  const all = steps(gear, keeper), off = new Set(all.flatMap(s => s.off || [])), put = Object.assign({}, ...all.map(s => s.put || {})), n = model.mat.length, mat = new Uint8Array(model.mat), gone = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const m = model.mat[i], b = model.bone[i * 4], at = b === B.ftL || b === B.ftR ? 'foot ' + m : b === B.head ? 'head ' + m : ''; if (off.has(String(m)) || off.has(at)) gone[i] = 1; const q = put[at] || put[m]; if (q) mat[i] = q; }
  const keep = I => { const o = []; for (let i = 0; i < I.length; i += 3) if (!gone[I[i]]) o.push(I[i], I[i + 1], I[i + 2]); return o; }, idx = keep(model.idx), glass = keep(model.glass), X = { pos: [], nor: [], bind: [], bone: [], wgt: [], mat: [], ao: [] }; let at = n;
  for (const [m, stuff, bone, F, clear] of all.flatMap(s => s.hang || []).flatMap(k => piece(k, h))) {
    const W = (v, o) => F ? [0, 1, 2].map(i => (o ? F.o[i] : 0) + F.x[i] * v[0] + F.y[i] * v[1] + F.z[i] * v[2]) : v;
    m.P.forEach((p, i) => { X.nor.push(...W(m.N[i])); X.bind.push(...p); X.mat.push(stuff); X.ao.push(m.ao ? m.ao[i] : 1);
      if (bone === 'shaft') { const t = Math.min(1, p[0]); X.pos.push(0, p[1], p[2]); X.bone.push(B.s0, B.s1, B.s2, 0); const a = Math.round((1 - t) ** 2 * 255), c = Math.round(t * t * 255); X.wgt.push(a, Math.max(0, 255 - a - c), c, 0); /* bends with the stick, as in model.js; the last bit of it, past the heel, stays there */ }
      else { X.pos.push(...W(p, 1)); X.bone.push(bone(p), 0, 0, 0); X.wgt.push(255, 0, 0, 0); } });
    const to = clear ? glass : idx; for (const i of m.I) to.push(at + i); at += m.P.length;
  }
  // the force field: the outline of the man himself, a little larger
  if (all.some(s => s.field)) { const K = 0.1, R = rough, k = R.mat.length, on = m => m < 2 || m >= 14 && m <= 17; for (let i = 0; i < k; i++) { for (let j = 0; j < 3; j++) { X.pos.push(R.pos[i * 3 + j] + R.nor[i * 3 + j] * K); X.nor.push(R.nor[i * 3 + j]); X.bind.push(R.pos[i * 3 + j]); } for (let j = 0; j < 4; j++) { X.bone.push(R.bone[i * 4 + j]); X.wgt.push(R.wgt[i * 4 + j]); } X.mat.push(R.mat[i] ? SHEER : FIELD); X.ao.push(1); } for (const i of R.idx) if (on(R.mat[i])) glass.push(at + i); at += k; }
  const join = (a, b) => { const o = new a.constructor(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  return { pos: join(model.pos, X.pos), nor: join(model.nor, X.nor), bind: join(model.bind, X.bind), bone: join(model.bone, X.bone), wgt: join(model.wgt, X.wgt), mat: join(mat, X.mat), ao: join(model.ao, X.ao), idx: new Uint32Array(idx), bare: idx.length, glass: new Uint32Array(glass) };
}
// the colours that go with it, for a man with the number n
const look = (gear, keeper, n) => Object.assign({}, ...steps(gear, keeper).map(s => s.look ? s.look(n) : {}));

// ---------- how the new stuffs are painted: a piece of the shader in gl.js ----------
// p: where the point is on the piece as it was made, N, V: its normal and the way to the camera, uGo: how far the flames reach, and the time. Lit things set emit
const PAINT = `
#ifdef GLASS
  { float e = min(1., abs(dot(N, V))); if (vM == 69 || vM == 45) o = vec4(.3, 1., .45, .55 * e * e); else if (vM == 58) { float u = clamp((-.6 - p.x) / 1.5, 0., 1.); o = vec4(mix(vec3(1., .97, .75), vec3(1., .34, .04), smoothstep(.02, .45, u)), (1. - u * u) * smoothstep(.05, .75, e)); }
    else { vec3 q = p * 5.5; float h = min(min(abs(sin(q.y + q.x)), abs(sin(q.y * .5 + q.z * .866))), abs(sin(q.y * .5 - q.z * .866))), w = max(max(fwidth(q.y), fwidth(q.z)), fwidth(q.x)); o = vec4(.42, .8, 1., min(.85, .1 + .8 * pow(1. - e, 1.6) + .35 * smoothstep(.12 + w, .02, h) * smoothstep(1.4, .3, w)) * (.86 + .14 * sin(uGo.y * 5. + p.z * 4.))); } return; }
#else
  const vec3 LASER = vec3(.05, 1., .16), LED = vec3(.08, .85, 1.), HOT = vec3(1., .22, .02); float grain = noise(vec2(p.x * (vM < 35 ? 60. : 6.), p.y * 40. + p.z * 34.)); // along the wood: shafts are measured from 0 to 1, the rest in feet
  if (vM == 30) { float t = p.x; c = mix(vec3(.19, .115, .055), vec3(.36, .235, .12), grain); rough = .85; c = mix(c, vec3(.3, .03, .02), band(t, .3, .42) * step(.35, noise(vec2(t * 160., p.z * 90.)))); c = mix(c, vec3(.42, .42, .4) * (.75 + .25 * sin(t * 520.)), band(t, .55, .64) + 1. - step(.1, t)); }
  else if (vM == 31) { float t = p.x; c = mix(vec3(.62, .4, .18), vec3(.78, .56, .29), grain); rough = .45; c = mix(c, vec3(.55, .03, .03), band(t, .5, .8)); c = mix(c, vec3(.85), band(t, .54, .56) + band(t, .74, .76)); if (t < .085) { c = vec3(.75) * (.82 + .18 * sin(t * 420.)); rough = .9; } }
  else if (vM == 32) { float t = p.x; c = vec3(.02, .022, .026); rough = .35; c = mix(c, vec3(.3, .32, .35), band(t, .56, .72)); if (t < .085) { c = vec3(.03); rough = .9; } }
  else if (vM == 33) { float t = p.x; c = vec3(.78, .8, .83); rough = .18; c = mix(c, vec3(.03), band(t, .3, .34) + 1. - step(.09, t)); if (band(t, .4, .97) * step(.4, abs(sin(t * 40.))) > .5 && abs(p.y) > .018) { c = LED; emit = .3; } }
  else if (vM == 34) { float t = p.x; c = vec3(.12, .13, .15); metal = 1.; rough = .25; c *= .6 + .4 * step(.4, fract(t * 34.)); if (t > .27) { c = mix(LASER, vec3(.75, 1., .8), .45); emit = .5; } }
  else if (vM == 35) { c = mix(vec3(.5, .32, .15), vec3(.7, .5, .26), grain); rough = .6; if (p.x > -2.13) c = mix(c, vec3(.75, .74, .7) * (.8 + .2 * sin(p.x * 60.)), band(p.x, -.75, .1)); }
  else if (vM == 36) { c = vec3(.1, .11, .13); metal = 1.; rough = .3; vec2 q = vec2(p.x + 1.06, p.y); if (p.x < -2.13 ? p.x > -3.6 : max(abs(q.x) - .93, abs(q.y) - .1) > 0. ) { c = LASER; emit = .32; } }
  else if (vM < 45) { float u = (p.x - .1) / .92, k = p.x * 9.5 + p.z * 3.2, turn = mix(1. - smoothstep(0., .13, abs(fract(k) - .5)), .13, clamp(fwidth(k) * 2.2, 0., 1.)); rough = .85;
    vec3 wood = vM == 40 ? mix(vec3(.2, .12, .06), vec3(.36, .24, .13), grain) : mix(vec3(.6, .39, .18), vec3(.76, .55, .29), grain);
    if (vM == 40) c = mix(wood, vec3(.45, .43, .37) * (1. - .5 * turn), step(.34 + .1 * noise(vec2(p.z * 30., 2.)), u) * step(u, .8)); else if (vM == 41) c = mix(wood, vec3(.78, .78, .76) * (1. - .45 * turn), step(.4, u)); else if (vM == 42) c = vec3(.028) * (1. + 2.6 * turn);
    else if (vM == 43) { c = vec3(.76, .78, .81); rough = .2; if (band(p.z / .27, .4, .52) * step(.02, u) * step(u, .92) > .5) { c = LED; emit = .3; } } else { c = mix(LASER, vec3(.75, 1., .8), .35); emit = .5; } }
  else if (vM == 50) { c = vec3(.86, .86, .84); rough = .5; c *= 1. - .35 * band(fract((p.z - p.x * .5) * 11.), .0, .2) * step(.13, p.x) * step(abs(abs(p.y) - .31), .06); }
  else if (vM == 51) { c = vec3(.16, .07, .03); rough = .5; }
  else if (vM == 52) { c = mix(vec3(.13, .065, .03), vec3(.27, .15, .075), noise(p.xz * 7.)); rough = .75; if (p.x > .33 || p.x < -.2) c *= .5; c = mix(c, vec3(.55, .5, .4), band(p.z - p.x * .25, .4, .43) * step(p.x, .25)); }
  else if (vM == 53) { c = vec3(.03, .035, .04); rough = .55; float s = p.z - p.x * .9; c = mix(c, vec3(.7, .72, .74), band(s, .42, .52) + band(s, .6, .66)); if (p.x > .36) c = vec3(.04, .12, .3); }
  else if (vM == 54) { c = vec3(.76, .78, .81); rough = .22; if (p.x > .36 || p.x < -.27) c = vec3(.03); if (band(p.z - p.x * .3, .42, .465) > .5) { c = LED; emit = .3; } }
  else if (vM == 55) { c = vec3(.5, .012, .02); rough = .16; c = mix(c, vec3(.9, .62, .05), band(p.z - p.x * .5, .4, .52)); if (p.x > .4) c = vec3(.8); }
  else if (vM == 56) { c = vec3(.55, .47, .3) * (.75 + .25 * noise(p.xz * 20.)); rough = .6; }
  else if (vM == 57) { c = mix(HOT, vec3(1., .6, .15), .3 + .3 * sin(uGo.y * 3. + p.x * 6.)); emit = .4; }
  else if (vM == 59) { c = vec3(.09, .045, .02); rough = .7; }
  else if (vM == 60) { vec3 q = p - vec3(.13, 0., 5.52); float v = abs(q.y), g = q.x - .02 - max(0., q.z - .1) * 1.6 - max(0., -.24 - q.z) * 1.2; c = mix(vec3(.8, .82, .85), uHelmet, step(.13, v) * step(q.z, .2)); rough = .16; if (g > 0.) { c = vec3(.006, .009, .014); rough = .04; f0 = .1; } if (g > -.035 && g < 0.) { c = LED; emit = .3; } }
  else if (vM == 61) { float a = atan(p.y, p.x - .13), k = floor(a * 9. / 3.1416 + 40.), on = step(.5, hash(vec2(k, floor(uGo.y * 5.)))); c = mix(vec3(.05), k - 2. * floor(k * .5) < .5 ? vec3(1., .06, .75) : vec3(.15, .5, 1.), .25 + .75 * on); emit = .1 + .28 * on; if (abs(fract(a * 9. / 3.1416 + 40.) - .5) > .34) { c = vec3(.5); emit = 0.; metal = 1.; rough = .2; } }
  else if (vM == 62) { float on = step(.5, fract(uGo.y * 1.6 + step(0., p.y) * .5)); c = mix(vec3(.5, .02, .35), vec3(1., .2, .85), on); emit = .16 + .4 * on; }
  else if (vM == 63 || vM == 48) { vec2 q = (vM == 48 ? p.yz : p.xy) * 2.6; vec2 f = fract(q) - .5, id = floor(q); float r = length(f), a = atan(f.y, f.x), pet = smoothstep(.02, -.02, r - .2 - .1 * cos(a * 5. + id.x)); c = mix(vec3(.24, .15, .055), vec3(.36, .24, .09), step(.5, fract((q.x + q.y) * 3.))); c = mix(c, mod(id.x + id.y, 2.) < .5 ? vec3(.62, .13, .04) : vec3(.72, .5, .12), pet); c = mix(c, vec3(.28, .1, .03), smoothstep(.09, .07, r)); rough = .95; sheen = .5; if (vM == 63) c = mix(c, vec3(.45, .46, .47), band(p.x, .2, .3) + band(p.x, 1.05, 1.15)); }
  else if (vM == 64) { vec2 q = fract(p.yz * 5.) - .5; c = mix(vec3(.55, .03, .03), vec3(.85, .82, .75), smoothstep(.22, .18, length(q))); rough = .95; sheen = .4; if (p.x < -.2) c = vec3(.8, .77, .7); }
  else if (vM == 65) { c = mix(vec3(.17, .085, .035), vec3(.33, .18, .08), noise(p.xy * 5. + p.z * 3.)); rough = .7; c *= .62 + .38 * smoothstep(.0, .3, abs(sin(p.y * 17.))); c = mix(c, vec3(.05, .03, .02), band(p.x, .3, .36) + band(p.x, 1.05, 1.11)); }
  else if (vM == 66) { vec3 q = p - vec3(.13, 0., 5.52); c = vec3(.78, .77, .72) * (.86 + .14 * noise(p.yz * 9.)); rough = .55; if (q.x < .3 && q.x > .1 && abs(q.y) < .2 && q.z < .1) c = vec3(.02); }
  else if (vM == 49) { vec3 q = p - vec3(.13, 0., 5.52); float v = abs(q.y), k = q.z + q.x * .55; c = mix(vec3(.78, .8, .83), vec3(.03), step(k, -.14) + step(v, .09) * step(.1, q.z)); rough = .18; if (abs(k + .14) < .018 || abs(v - .09) < .014 && q.z > .1) { c = LED; emit = .3; } if (q.x < .3 && q.x > .1 && v < .2 && q.z < .1) { c = vec3(.02); emit = 0.; } }
  else { c = vec3(.77, .79, .82); rough = .22; vec2 q = vec2(p.x * .866, p.y); float g = noise(floor(p.xy * 9.)); if (abs(p.y) < .27) c = mix(vec3(.028), vec3(.05), g); float s = abs(abs(p.y) - .29); if (s < .022) { c = LED; emit = .3; } }
#endif
`;
root.Gear3D = { PRO, PAINT, plain, wear, look, piece };
})(typeof window !== 'undefined' ? window : globalThis);
