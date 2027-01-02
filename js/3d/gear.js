// The gear a team of the career has bought, as it is seen (climb.js: GEAR). A step of gear takes pieces out of the finished models of model.js, gives others another
// stuff and hangs new pieces on the same bones. What comes out is a model like any other, so it is drawn as before and costs a frame nothing more.
// A set of gear is [sticks, skates, helmets, pads], each 0 to 5 as in GEAR. PRO is what everybody wears outside the career
(function (root) {
'use strict';
const { B, HEAD, tools } = root.Skater3D, { nets, smin, smax, ell, box, cone, sm, lerp, clamp, add, unit, REST_K } = tools, PRO = 3, hyp = Math.hypot, TAU = Math.PI * 2, LAST = 5;
// stuffs, by their numbers in the shader (PAINT below): shafts 30 to 34, goalie sticks 35 to 37, blades 40 to 44 (they bend like the usual one). 60 and 61 are a helmet, and among what is see-through the visor on it
const FIG = 50, SOLE = 51, STRAP = 59, CUSHION = 63, SQUARE = 48 /* the one on his stick hand */, STEEL = 8;

// ---------- new pieces ----------
const foot = f => (x, y, z) => f(x, Math.abs(y) - 0.31, z), head = f => (x, y, z) => f(x - HEAD[0], y, z - HEAD[2]);
// figure skates: a slim white boot, a brown sole with a heel under it
const figure = foot((x, v, z) => { let d = smin(cone([x, v, z], [-0.2, 0, 0.42], [0.28, 0, 0.36], 0.135, 0.115), ell(x - 0.36, v, z - 0.36, 0.2, 0.125, 0.105), 0.08); d = smin(d, cone([x, v, z], [-0.17, 0, 0.45], [-0.02, 0, 0.9], 0.135, 0.18), 0.12); d = smin(d, cone([x, v, z], [0.04, 0, 0.7], [0.17, 0, 1.06], 0.09, 0.075), 0.06); return smax(smax(d, 0.27 - z, 0.02), z - 1.06, 0.03); });
const sole = foot((x, v, z) => Math.min(box(x - 0.13, v, z - 0.25, 0.43, 0.115, 0.03, 0.02), box(x + 0.24, v, z - 0.19, 0.095, 0.085, 0.08, 0.02)));
// Dad's old helmet: a bowl that sits high, with a padded rim and three ridges
const bowl = head((x, y, z) => { let d = ell(x + 0.02, y, z - 0.03, 0.45, 0.36, 0.4); d -= 0.03 * sm(0.07, 0.02, Math.abs(Math.abs(y) - 0.15)) * sm(0.12, 0.25, z) + 0.03 * sm(0.07, 0.02, Math.abs(y)) * sm(0.12, 0.25, z); const rim = 0.04 + x * 0.12; d = smax(d, rim - z, 0.03); return smin(d, smax(Math.abs(ell(x + 0.02, y, z - 0.03, 0.475, 0.385, 0.42)) - 0.022, Math.abs(z - rim - 0.03) - 0.045, 0.02), 0.02); });
// Sofa cushions, in the frames of the usual pads and as large as they are: thick in the middle, a button in it
const puff = (u, v, w, a, b, c) => { const k = Math.max(0, 1 - (u / a) ** 2) * Math.max(0, 1 - (v / b) ** 2), t = 0.05 + c * Math.sqrt(k) - 0.09 * Math.exp(-(u * u + v * v) / 0.012); return box(u, v, w, a, b, Math.max(0.05, t), 0.05) * 0.8; };
const cushPad = (x, y, z) => Math.min(puff(x + 0.0, y, z - 0.15, 0.53, 0.49, 0.2), puff(x - 1.13, y, z - 0.13, 0.64, 0.47, 0.2)), cushBlock = (x, y, z) => smin(puff(z - 0.08, y, x - 0.16, 0.6, 0.36, 0.13), cone([x, y, z], [-0.05, 0, 0.1], [-0.3, 0, 0.28], 0.17, 0.2), 0.04);

const own = (m, f) => { m.ao = m.P.map((p, i) => { const n = m.N[i]; let o = 0, k = 1; for (const s of [0.05, 0.13, 0.26]) { o += k * Math.max(0, s - f(p[0] + n[0] * s, p[1] + n[1] * s, p[2] + n[2] * s)) / s; k *= 0.6; } return clamp(1 - o * 0.6, 0.15, 1); }); return m; };
const solid = (o, a, b, c) => { const P = [], N = [], I = []; for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const n = [0, 0, 0]; n[ax] = s; const u = (ax + 1) % 3, v = (ax + 2) % 3, i = P.length; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const w = [0, 0, 0]; w[ax] = s; w[u] = p; w[v] = q; P.push([o[0] + w[0] * a, o[1] + w[1] * b, o[2] + w[2] * c]); N.push(n); } I.push(i, i + 1, i + 2, i, i + 2, i + 3); } return { P, N, I }; };
// a tube along points, of the radius r(i)
const tube = (L, r, n) => { const P = [], N = [], I = []; L.forEach((p, i) => { const d = unit(add(L[Math.min(L.length - 1, i + 1)], L[Math.max(0, i - 1)], -1)), a = unit(Math.abs(d[0]) > 0.9 ? [-d[2], 0, d[0]] : [0, d[2], -d[1]]), b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]]; for (let j = 0; j < n; j++) { const t = j / n * TAU, v = [0, 1, 2].map(k => a[k] * Math.cos(t) + b[k] * Math.sin(t)); P.push(add(p, v, r(i))); N.push(v); if (i < L.length - 1) { const k = i * n + j, l = i * n + (j + 1) % n; I.push(k, l, k + n, l, l + n, k + n); } } }); return { P, N, I }; };
const line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), feet = p => p[1] > 0 ? B.ftL : B.ftR, top = () => B.head;
// each: (h: the size of a triangle) => [[mesh, stuff, bone of a point, frame it is made in]]
const PIECES = {
  figure: h => [[own(nets(figure, [-0.5, -0.55, 0.15], [0.7, 0.55, 1.15], h * 0.7), figure), FIG, feet], [nets(sole, [-0.5, -0.5, 0.05], [0.7, 0.5, 0.34], h * 0.5), SOLE, feet], ...[1, -1].flatMap(s => [solid([0.1, s * 0.31, 0.055], 0.5, 0.014, 0.05), solid([-0.24, s * 0.31, 0.12], 0.05, 0.03, 0.04), solid([0.24, s * 0.31, 0.16], 0.12, 0.03, 0.07), solid([0.56, s * 0.31, 0.085], 0.05, 0.02, 0.055)].map(m => [m, STEEL, feet]))],
  bowl: h => [[own(nets(bowl, [-0.55, -0.5, HEAD[2] - 0.12], [0.65, 0.5, HEAD[2] + 0.52], h * 0.55), bowl), 3, top], [tube(line(8, t => { const a = lerp(-1.75, 1.75, t); return [HEAD[0] - 0.02 + 0.05 * Math.cos(a), 0.345 * Math.sin(a) / Math.sin(1.75), HEAD[2] + 0.04 - 0.52 * Math.cos(a * 0.9)]; }), () => 0.02, 5), STRAP, top]],
  cage: () => { const X = (y, z) => 0.47 * Math.sqrt(Math.max(0.05, 1 - (y / 0.42) ** 2 - ((z + 0.05) / 0.56) ** 2)) + 0.05, at = (y, z) => [HEAD[0] + X(y, z), y, HEAD[2] + z]; return [...[0.1, 0.0, -0.1, -0.2, -0.3, -0.4].map(z => line(8, t => at(lerp(-0.32, 0.32, t) * (z < -0.3 ? 0.7 : 1), z))), ...[-0.26, -0.13, 0, 0.13, 0.26].map(y => line(6, t => at(y, lerp(0.12, -0.42 + y * y * 1.6, t))))].map(L => [tube(L, () => 0.014, 4), STEEL, top]); },
  cushions: h => [...[B.shL, B.shR].map(b => [nets(cushPad, [-0.7, -0.65, -0.3], [1.95, 0.65, 0.6], h * 0.8), CUSHION, () => b, REST_K[b]]), [nets(cushBlock, [-0.65, -0.5, -0.7], [0.45, 0.5, 0.85], h * 0.7), SQUARE, () => B.haR, REST_K[B.haR]]]
};
// ---------- what a step does ----------
// put: another stuff for a stuff of model.js, for all of it or only on the feet or the head; off: what is taken away; hang: new pieces. look: other colours, by the number on his back
const OLD = ['#d8c9a0', '#8f2f22', '#2f4d73', '#5b3a22', '#c9c6bd', '#33513b'], SKATER = {
  sticks: [{ put: { 9: 30, 10: 40 } }, { put: { 9: 31, 10: 41 } }, { put: { 9: 32, 10: 42 } }, {}, { put: { 9: 33, 10: 43 } }, { put: { 9: 34, 10: 44 } }],
  skates: [{ off: ['6', 'foot 7', 'foot 8'], hang: ['figure'] }, { put: { 6: 52, 'foot 7': 56 } }, { put: { 6: 53 } }, {}, { put: { 6: 54, 'foot 7': 58, 'foot 8': 49 } }, { put: { 6: 55, 'foot 7': 57, 'foot 8': 62 } }],
  helmets: [{ off: ['3', 'head 7', '11'], hang: ['bowl'], look: n => ({ uHelmet: OLD[n % OLD.length] }) }, { off: ['11'], hang: ['cage'], look: n => ({ uHelmet: n % 3 ? '#e6e5df' : '#15181c' }) }, { look: () => ({ uHelmet: '#15181c' }) }, {}, { put: { 3: 60, 11: 60 } }, { put: { 3: 61, 11: 61 } }]
}, GOALIE = {
  sticks: [{ put: { 18: 35, 10: 40 } }, { put: { 18: 35, 10: 41 } }, { put: { 10: 42 } }, {}, { put: { 18: 37, 10: 43 } }, { put: { 18: 36, 10: 44 } }], skates: SKATER.skates,
  pads: [{ off: ['14', '15'], put: { 16: 64, 17: 66 }, hang: ['cushions'] }, { put: { 14: 65, 15: 65, 16: 65, 17: 66 } }, { look: () => ({ uPadA: '#23272d', uPadB: '#23272d', uHelmet: '#d9dcde' }) }, {}, { put: { 14: 67, 15: 68, 16: 69, 17: 60 } }, { put: { 14: 38, 15: 39, 16: 45, 17: 61 } }]
}, SET = { put: { 5: 46 } } /* with all four at the last step the gloves join in */, KINDS = ['sticks', 'skates', 'helmets', 'pads'], plain = gear => !gear || gear.every(n => n === PRO), full = gear => !!gear && gear.every(n => n === LAST), lit = gear => !!gear && gear[1] === LAST; // lit: his skates leave a ribbon of light (north.js)
const steps = (gear, keeper) => { const A = keeper ? GOALIE : SKATER; return [...KINDS.map((k, i) => A[k] && A[k][gear[i]]), full(gear) && SET].filter(Boolean); };
const DONE = new Map(), piece = (k, h) => { const key = k + ' ' + h; if (!DONE.has(key)) DONE.set(key, PIECES[k](h)); return DONE.get(key); };
// model: one of build(). gear: a set. Returns another model; the first one stays as it is
function wear(model, gear, h, keeper) {
  const all = steps(gear, keeper), off = new Set(all.flatMap(s => s.off || [])), put = Object.assign({}, ...all.map(s => s.put || {})), n = model.mat.length, mat = new Uint8Array(model.mat), gone = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const m = model.mat[i], b = model.bone[i * 4], at = b === B.ftL || b === B.ftR ? 'foot ' + m : b === B.head ? 'head ' + m : ''; if (off.has(String(m)) || off.has(at)) gone[i] = 1; const q = put[at] || put[m]; if (q) mat[i] = q; }
  const keep = I => { const o = []; for (let i = 0; i < I.length; i += 3) if (!gone[I[i]]) o.push(I[i], I[i + 1], I[i + 2]); return o; }, idx = keep(model.idx), glass = keep(model.glass), X = { pos: [], nor: [], bind: [], bone: [], wgt: [], mat: [], ao: [] }; let at = n;
  for (const [m, stuff, bone, F] of all.flatMap(s => s.hang || []).flatMap(k => piece(k, h))) {
    const W = (v, o) => F ? [0, 1, 2].map(i => (o ? F.o[i] : 0) + F.x[i] * v[0] + F.y[i] * v[1] + F.z[i] * v[2]) : v;
    m.P.forEach((p, i) => { X.nor.push(...W(m.N[i])); X.bind.push(...p); X.mat.push(stuff); X.ao.push(m.ao ? m.ao[i] : 1);
      X.pos.push(...W(p, 1)); X.bone.push(bone(p), 0, 0, 0); X.wgt.push(255, 0, 0, 0); });
    for (const i of m.I) idx.push(at + i); at += m.P.length;
  }
  const join = (a, b) => { const o = new a.constructor(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  return { pos: join(model.pos, X.pos), nor: join(model.nor, X.nor), bind: join(model.bind, X.bind), bone: join(model.bone, X.bone), wgt: join(model.wgt, X.wgt), mat: join(mat, X.mat), ao: join(model.ao, X.ao), idx: new Uint32Array(idx), bare: idx.length, glass: new Uint32Array(glass) };
}
// the colours that go with it, for a man with the number n
const look = (gear, keeper, n) => Object.assign({}, ...steps(gear, keeper).map(s => s.look ? s.look(n) : {}));

// ---------- how the new stuffs are painted: a piece of the shader in gl.js ----------
// NORTH: the sky the last step is made of. q: across, in feet, and how high, 0 to 1; s: the same place in feet, for the stars; t: the time, for the lights move. shine: a wave of light after a goal, 0 to 1 (north.js)
const NORTH = `
vec3 north(vec2 q, vec2 s, float t) {
  float w = noise(vec2(q.x * 1.9 + t * .16, t * .11)) * .55 + noise(vec2(q.x * 5.3 - t * .23, t * .17 + 7.)) * .25, h = q.y + w - .4, ray = noise(vec2(q.x * 9. + t * .35, q.y * 1.3 - t * .1)); ray = .3 + 1.1 * ray * ray + .25 * noise(vec2(q.x * 27. - t * .5, q.y));
  vec3 c = mix(vec3(.002, .035, .035), vec3(.012, .52, .24), smoothstep(-.15, .2, h)); c = mix(c, vec3(.015, .24, .6), smoothstep(.26, .5, h)); c = mix(c, vec3(.17, .035, .46), smoothstep(.5, .7, h)); c = mix(c * ray, vec3(.004, .006, .03), smoothstep(.62, .95, h));
  s *= 7.; vec2 id = floor(s); float f = max(length(dFdx(s)), length(dFdy(s))); return c + .7 * step(.86, hash(id)) * (1. - smoothstep(.12, .4, f)) * smoothstep(.09 + f, .03, length(fract(s) - .5 - (vec2(hash(id + 3.), hash(id + 8.)) - .5) * .6)) * (.35 + .65 * hash(id + 1.));
}
`;
// p: where the point is on the piece as it was made, N, V: its normal and the way to the camera, uGo: how brightly the last step shines, and the time. Lit things set emit
const PAINT = `
#ifdef GLASS
  if (vM == 60 || vM == 61) { float e = clamp(abs(dot(N, V)), .02, 1.), F = .06 + .94 * pow(1. - e, 5.); vec3 g = env(reflect(-V, N), .06); if (vM == 60) { o = vec4(film(vec3(.006, .008, .01) + g * F), .94); return; } // dark glass, and glass with the lights in it
    float u = clamp(.5 - p.y * 1.25 + .3 * (p.z + .1) + .14 * sin(uGo.y * .7 + p.z * 5.) + .25 * (1. - e), 0., 1.); vec3 k = mix(mix(vec3(.012, .55, .26), vec3(.02, .28, .66), smoothstep(.08, .5, u)), vec3(.24, .05, .55), smoothstep(.5, .95, u)); o = vec4(film(k * (1. + 1.2 * uGo.x) + g * (F + .05)), .95); return; }
#else
  const vec3 COLD = vec3(.03, .85, .42), PALE = vec3(.3, .85, .62); vec2 sky = vec2(-9.), far = vec2(0.); float lamp = 0.; float grain = noise(vec2(p.x * (vM < 35 ? 60. : 6.), p.y * 40. + p.z * 34.)); // along the wood: shafts are measured from 0 to 1, the rest in feet
  if (vM == 30) { float t = p.x; c = mix(vec3(.19, .115, .055), vec3(.36, .235, .12), grain); rough = .85; c = mix(c, vec3(.3, .03, .02), band(t, .3, .42) * step(.35, noise(vec2(t * 160., p.z * 90.)))); c = mix(c, vec3(.42, .42, .4) * (.75 + .25 * sin(t * 520.)), band(t, .55, .64) + 1. - step(.1, t)); }
  else if (vM == 31) { float t = p.x; c = mix(vec3(.62, .4, .18), vec3(.78, .56, .29), grain); rough = .45; c = mix(c, vec3(.55, .03, .03), band(t, .5, .8)); c = mix(c, vec3(.85), band(t, .54, .56) + band(t, .74, .76)); if (t < .085) { c = vec3(.75) * (.82 + .18 * sin(t * 420.)); rough = .9; } }
  else if (vM == 32) { float t = p.x; c = vec3(.02, .022, .026); rough = .35; c = mix(c, vec3(.3, .32, .35), band(t, .56, .72)); if (t < .085) { c = vec3(.03); rough = .9; } }
  else if (vM == 35) { c = mix(vec3(.5, .32, .15), vec3(.7, .5, .26), grain); rough = .6; if (p.x > -2.13) c = mix(c, vec3(.75, .74, .7) * (.8 + .2 * sin(p.x * 60.)), band(p.x, -.75, .1)); }
  else if (vM >= 40 && vM < 43) { float u = (p.x - .1) / .92, k = p.x * 9.5 + p.z * 3.2, turn = mix(1. - smoothstep(0., .13, abs(fract(k) - .5)), .13, clamp(fwidth(k) * 2.2, 0., 1.)); rough = .85;
    vec3 wood = vM == 40 ? mix(vec3(.2, .12, .06), vec3(.36, .24, .13), grain) : mix(vec3(.6, .39, .18), vec3(.76, .55, .29), grain);
    if (vM == 40) c = mix(wood, vec3(.45, .43, .37) * (1. - .5 * turn), step(.34 + .1 * noise(vec2(p.z * 30., 2.)), u) * step(u, .8)); else if (vM == 41) c = mix(wood, vec3(.78, .78, .76) * (1. - .45 * turn), step(.4, u)); else if (p.x < uFrom + p.z * .12) { c = vec3(.02, .022, .026); rough = .35; } /* a skater's, bare round the heel like the shaft */ else c = vec3(.028) * (1. + 2.6 * turn); }
  else if (vM == 50) { c = vec3(.86, .86, .84); rough = .5; c *= 1. - .35 * band(fract((p.z - p.x * .5) * 11.), .0, .2) * step(.13, p.x) * step(abs(abs(p.y) - .31), .06); }
  else if (vM == 51) { c = vec3(.16, .07, .03); rough = .5; }
  else if (vM == 52) { c = mix(vec3(.13, .065, .03), vec3(.27, .15, .075), noise(p.xz * 7.)); rough = .75; if (p.x > .33 || p.x < -.2) c *= .5; c = mix(c, vec3(.55, .5, .4), band(p.z - p.x * .25, .4, .43) * step(p.x, .25)); }
  else if (vM == 53) { c = vec3(.03, .035, .04); rough = .55; float s = p.z - p.x * .9; c = mix(c, vec3(.7, .72, .74), band(s, .42, .52) + band(s, .6, .66)); if (p.x > .36) c = vec3(.04, .12, .3); }
  else if (vM == 56) { c = vec3(.55, .47, .3) * (.75 + .25 * noise(p.xz * 20.)); rough = .6; }
  else if (vM == 59) { c = vec3(.09, .045, .02); rough = .7; }
  else if (vM == 63 || vM == 48) { vec2 q = (vM == 48 ? p.yz : p.xy) * 2.6; vec2 f = fract(q) - .5, id = floor(q); float r = length(f), a = atan(f.y, f.x), pet = smoothstep(.02, -.02, r - .2 - .1 * cos(a * 5. + id.x)); c = mix(vec3(.24, .15, .055), vec3(.36, .24, .09), step(.5, fract((q.x + q.y) * 3.))); c = mix(c, mod(id.x + id.y, 2.) < .5 ? vec3(.62, .13, .04) : vec3(.72, .5, .12), pet); c = mix(c, vec3(.28, .1, .03), smoothstep(.09, .07, r)); rough = .95; sheen = .5; if (vM == 63) c = mix(c, vec3(.45, .46, .47), band(p.x, .2, .3) + band(p.x, 1.05, 1.15)); }
  else if (vM == 64) { vec2 q = fract(p.yz * 5.) - .5; c = mix(vec3(.55, .03, .03), vec3(.85, .82, .75), smoothstep(.22, .18, length(q))); rough = .95; sheen = .4; if (p.x < -.2) c = vec3(.8, .77, .7); }
  else if (vM == 65) { c = mix(vec3(.17, .085, .035), vec3(.33, .18, .08), noise(p.xy * 5. + p.z * 3.)); rough = .7; c *= .62 + .38 * smoothstep(.0, .3, abs(sin(p.y * 17.))); c = mix(c, vec3(.05, .03, .02), band(p.x, .3, .36) + band(p.x, 1.05, 1.11)); }
  else if (vM == 66) { vec3 q = p - vec3(.13, 0., 5.52); c = vec3(.78, .77, .72) * (.86 + .14 * noise(p.yz * 9.)); rough = .55; if (q.x < .3 && q.x > .1 && abs(q.y) < .2 && q.z < .1) c = vec3(.02); }
  // black steel: matt black, plates with a bevelled edge, and one thin cold line
  else if (vM == 33) { float t = p.x; c = vec3(.017, .019, .022); rough = .5; float k = band(t, .3, .335) + band(t, .7, .735); c = mix(c, vec3(.42, .45, .49), k); metal = k; rough = mix(rough, .3, k); if (t < .085) { c = vec3(.03); rough = .9; } if (band(t, .36, .68) > .5 && abs(p.y) > .02 && abs(p.z) < .013) { c = COLD; emit = .26; } }
  else if (vM == 37) { vec2 q = vec2(p.x + 1.06, abs(p.y)); c = vec3(.017, .019, .022); rough = .5; if (p.x > -2.13) { float k = step(.115, q.y); c = mix(c, vec3(.3, .32, .35), k); metal = k; if (abs(q.x) < .75 && q.y < .014) { c = COLD; emit = .26; } } }
  else if (vM == 43) { float u = (p.x - .1) / .92, v = p.z / .27; c = vec3(.017, .019, .022); rough = .45; float k = band(v, .8, 1.2); c = mix(c, vec3(.3, .32, .35), k); metal = k; if (band(v, .2, .34) * step(.05, u) * step(u, .93) > .5) { c = COLD; emit = .26; } }
  else if (vM == 54) { float s = p.z - p.x * .3; c = mix(vec3(.05, .054, .06), vec3(.017, .019, .022), step(.42, s)); rough = .5; float k = step(.37, p.x); c = mix(c, vec3(.3, .32, .35), k); metal = k; rough = mix(rough, .32, k); c = mix(c, vec3(.55), band(p.x, .35, .37)); if (band(s, .425, .46) * step(p.x, .35) > .5) { c = COLD; emit = .26; } }
  else if (vM == 49) { c = vec3(.012, .013, .016); rough = .16; float k = step(p.z, .012); c = mix(c, vec3(.62, .65, .7), k); metal = k; } /* the blades: black and polished, bare only where they are ground */
  else if (vM == 58) { c = p.z > .35 ? vec3(.3, .32, .35) : vec3(.02, .022, .026); rough = .5; }
  else if (vM == 60) { vec3 q = p - vec3(.13, 0., 5.52); float v = abs(q.y), k = q.z - q.x * .16, ridge = band(v, -1., .085) * step(.14, q.z), plate = band(v, .2, .3) * band(q.x, -.26, .16) * step(.1, q.z); c = vec3(.019, .021, .024); rough = .46; float m = max(ridge, plate); c = mix(c, vec3(.15, .16, .175), m); metal = m; rough = mix(rough, .34, m); c = mix(c, vec3(.5, .53, .57), max(band(v, .085, .1) * step(.14, q.z), (band(v, .188, .2) + band(v, .3, .312)) * band(q.x, -.26, .16) * step(.1, q.z))); if (band(k, .0, .026) > .5) { c = COLD; emit = .26; } if (q.x < .3 && q.x > .1 && v < .2 && q.z < .1) { c = vec3(.012); emit = 0.; metal = 0.; } }
  else if (vM == 67) { c = vec3(.02, .022, .026); rough = .48; if (p.z > .1) { float k = band(p.x + abs(p.y) * .4, .3, .62); c = mix(c, vec3(.15, .16, .175), k); metal = k; c = mix(c, vec3(.5, .53, .57), band(p.x + abs(p.y) * .4, .28, .3) + band(p.x + abs(p.y) * .4, .62, .64)); if (abs(abs(p.y) - .31) < .02 && p.x > .85 && p.x < 1.6) { c = COLD; emit = .26; } } }
  else if (vM == 68) { c = vec3(.02, .022, .026); rough = .48; if (p.x > .1) { vec2 q = vec2(abs(p.y), p.z - .08); float k = step(q.x, .22) * band(q.y, .08, .46); c = mix(c, vec3(.15, .16, .175), k); metal = k; c = mix(c, vec3(.5, .53, .57), step(q.x, .22) * (band(q.y, .06, .08) + band(q.y, .46, .48))); if (q.x < .22 && (abs(q.y + .12) < .018 || abs(q.y + .28) < .018)) { c = COLD; emit = .26; } } }
  else if (vM == 69 || vM == 45) { vec2 q = vec2(p.y - .1, p.z - .2); float e = length(q / vec2(.3, .36)); vec2 w = abs(fract(vec2(q.x + q.y, q.x - q.y) * 7.) - .5); c = vec3(.02, .022, .026); rough = .48; if (vM == 45) { sky = vec2(p.y, (p.z + .55) / 1.35); far = p.yz; } if (p.x > -.04 && e < 1.) { sky.x = -9.; c = mix(vec3(.05), vec3(.012), smoothstep(.95, .4, e)); if (abs(q.x + .02) < .14 && q.y > -.02 && max(w.x, w.y) > .38) { c = vM == 45 ? COLD : vec3(.4, .42, .45); if (vM == 45) emit = .3; } } else if (band(p.z, -.5, -.44) > .5) { if (vM == 45) { sky.x = -9.; c = PALE; emit = .24; } else { c = vec3(.3, .32, .35); metal = 1.; } } }
  // northern lights
  else if (vM == 34) { sky = vec2(p.y * 5. + p.z * 4.6, .1 + .95 * (1. - p.x)); far = vec2(p.x * 5., p.z); if (p.x < .085) { c = vec3(.012, .013, .035); rough = .9; sky.x = -9.; } else if (abs(p.y) > .02 && abs(p.z) < .03) lamp = .5; float m = smoothstep(.84, 1., p.x), v = (p.z / .098 + .5) * .944; /* and into the sky of the blade (44), without a seam */ if (m > 0.) { sky = mix(sky, vec2(0., .22 + .5 * v), m); far = mix(far, vec2(0., v * .27), m); lamp = mix(lamp, band(v, -.2, .3), m); } }
  else if (vM == 36) { sky = vec2(p.y, -p.x / 4.3); far = p.xy; if (p.x > -2.13 && abs(abs(p.y) - .12) < .013) lamp = 1.; }
  else if (vM == 44) { float v = p.z / .27; sky = vec2(p.x, .22 + .5 * v); far = p.xz; lamp = band(v, -.2, .3); }
  else if (vM == 55) { sky = vec2(p.x + sign(p.y) * 3., (p.z - .2) / .84); far = p.xz; lamp = .8 * band(length(p.xz - vec2(.2, .2)), .4, .425) * step(.36, p.x); }
  else if (vM == 57) { if (p.z > .35) { c = PALE; emit = .3; } else { c = vec3(.012, .013, .035); rough = .35; } }
  else if (vM == 62) { c = vec3(.42, .95, 1.); emit = .34 + .4 * uGo.x; }
  else if (vM == 61) { vec3 q = p - vec3(.13, 0., 5.52); float v = abs(q.y), d = 0.; sky = vec2(q.y * 1.2 + q.x * .5, (q.z + .5) / .92); far = vec2(atan(q.y, q.x) * .4, q.z); for (int i = 0; i < 3; i++) { float x = .17 - float(i) * .19; d = max(d, band(q.x + (v - .2) * .25, x - .055, x + .055) * band(v, .185 + float(i) * .01, .215 + float(i) * .01)); } if (q.z > .12 && d > .5 || q.x < .3 && q.x > .1 && v < .2 && q.z < .1) { sky.x = -9.; c = vec3(.006, .007, .02); } }
  else if (vM == 38) { sky = vec2(p.y, 1. - (p.x + .5) / 2.35); far = p.xy; if (p.z > .1) lamp = band(abs(abs(p.y) - .29), -1., .018); else sky.y -= .25; }
  else if (vM == 39) { sky = vec2(p.y, (p.z + .55) / 1.3); far = p.yz; if (p.x > .1) lamp = band(max(abs(p.y) / .25, abs(p.z - .08) / .5), .94, 1.); }
  else if (vM == 46) { c = vec3(.012, .013, .035); rough = .6; sheen = .3; if (p.x < -.18) { sky = vec2(p.z + p.y, (p.x + .62) * 1.7); far = p.xz; } } // the gloves of the full set
  if (sky.x > -8.) { float nv = clamp(dot(N, V), .02, 1.); vec3 k = mix(north(vec2(sky.x, sky.y - .4 * uGo.x), far, uGo.y) + vec3(.05, .34, .22) * uGo.x, PALE * .8, lamp); k = k * (.55 + .45 * (N.z * .5 + .5)) * mix(.55, 1., vAo) * (1. + uGo.x) + vec3(.01, .16, .13) * pow(1. - nv, 3.) + env(reflect(-V, N), .22) * (.018 + .2 * pow(1. - nv, 5.)); c = k; emit = 1. / 6.; } // it is its own light, with a little of the hall in it
#endif
`;
root.Gear3D = { PRO, NORTH, PAINT, plain, full, lit, wear, look, piece };
})(typeof window !== 'undefined' ? window : globalThis);
