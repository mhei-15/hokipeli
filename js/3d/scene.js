// The 3D picture of a match, for the game and for the development page (lab/): who wears what, which model for whom, and how sharp a picture the phone can keep up with.
// Whoever uses it brings a camera (eye, at, up, fov) and the HockeyView that keeps the poses, the ice and the snow
(function (root) {
'use strict';
const KEEPER = 0.875; // how large a goalie is drawn against a skater, as his pads are wide. What stops a puck goes by it: BULK in js/engine.js, cover() in js/solo.js
const Gear = root.Gear3D, { Stage, rgb } = root.Stage3D, { build, skin, joints, keeper, BONES } = root.Skater3D, UP = root.HockeySolo.TALL, { pose, solve, shown } = root.HockeyBody, lerp = (a, b, t) => a + (b - a) * t;
const Faces = root.Faces3D, { shine } = root.North3D;
// models from fine to rough: [size of a triangle in feet, for whoever stands at least this many pixels tall]
const FINE = [[0.05, 640], [0.08, 300], [0.11, 210], [0.16, 0]], ROUGH = 0.24, BENCH = 0.46, FIRST = FINE.length - 1; // BENCH: whoever is behind the boards (bench.js)
const CHEST = [1, 0.92], HIGH = 0.9; // how large a logo is on the chest at most, in feet: over the stripes of the hem and clear of the sleeves. HIGH: its middle on a goalie, who is bent further
const SNOW = new Float32Array(520 * 4);
const MADE = new Map(); // the models, kept: if the phone takes the graphics away, they only have to be handed over again
const model = (h, K) => { const k = h + ' ' + K; if (!MADE.has(k)) MADE.set(k, h === BENCH ? root.Bench3D.plain(build(h, K)) : build(h, K)); return MADE.get(k); };
// lost: they are gone, and until back() everything drawn goes nowhere. After that a new Scene has to be made on the same canvas
function watch(cv, lost, back) { cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost(); }); cv.addEventListener('webglcontextrestored', back); }
class Scene {
  constructor(cv, view) { this.cv = cv; this.view = view; this.stage = new Stage(cv); this.arena = this.usual = root.Arena3D(this.stage); this.places = []; this.hall = new root.Hall3D(this.stage); this.meshes = []; this.masks = []; this.tags = new Map(); this.logos = new Map(); this.looks = new Map(); this.bones = new Map(); this.cloth = new root.Cloth3D.Cloth(); this.ribbons = new root.North3D.Ribbons(); this.S = {}; this.bench = new root.Bench3D.Bench(this); this.worn = new Map(); this.palms = new Map(); this.sets = [null, null]; this.ready = this.whole = false; this.low = null; }
  // The models take a few seconds to make, nearly all of it for the fine ones. So the rough ones come first, one a step: with those of FIRST there is a picture
  // (ready), and the finer ones can follow when nobody minds (whole). Until then pick() takes the next rougher one
  *make() { const L = [...FINE.map(f => f[0]), ROUGH], n = L.length - FIRST; this.left = L.length * 2; for (let j = L.length - 1; j >= 0; j--) { for (const K of [false, true]) { (K ? this.masks : this.meshes)[j] = this.stage.mesh(model(L[j], K)); this.left--; yield Math.min(1, (L.length - 1 - j + (K ? 1 : 0.5)) / n); } this.kit(); if (j === FIRST) { this.ready = true; yield 1; this.suit(); this.low = [false, true].map(K => this.stage.mesh(model(BENCH, K))); this.kit(); yield 1; if (root.Referee3D) for (const k of root.Referee3D.KINDS) { this.palm(k); yield 1; } } } this.whole = true; }
  // What the two teams wear in a game of the career (gear.js): models of their own, one for each there is of the usual ones. sets: by team, null for the usual gear
  kit(home) {
    if (home) { const g = home.place && home.place.gear, of = q => !Gear || Gear.plain(q) ? null : this.worn.get(q.join()) || { gear: q, men: [], masks: [] }; this.sets = g ? g.map(of) : [null, null]; if (this.sets[1] && this.sets[0] && this.sets[1].gear.join() === this.sets[0].gear.join()) this.sets[1] = this.sets[0]; const old = this.worn; this.worn = new Map(this.sets.filter(Boolean).map(s => [s.gear.join(), s])); for (const [k, s] of old) if (!this.worn.has(k)) for (const m of [...s.men, ...s.masks, ...(s.low || [])]) if (m) this.stage.drop(m); }
    const L = [...FINE.map(f => f[0]), ROUGH]; for (const s of this.worn.values()) for (let j = L.length - 1; j >= 0; j--) for (const [K, to, base] of [[false, s.men, this.meshes], [true, s.masks, this.masks]]) if (base[j] && !to[j]) to[j] = this.stage.mesh(Gear.wear(model(L[j], K), s.gear, L[j], K)); if (this.low) for (const s of this.worn.values()) if (!s.low) s.low = [false, true].map(K => this.stage.mesh(Gear.wear(model(BENCH, K), s.gear, BENCH, K)));
  }
  set(p) { return !p.T.def.kit.zebra && this.sets[p.T.id] || null; }
  // coaches and timekeepers: their model, and the colours of one of them, a tie in those of his club; out of doors he has a hat on in them
  suit() { if (!MADE.has('suit')) MADE.set('suit', root.Bench3D.suit(0.28)); return this.suited || (this.suited = this.stage.mesh(MADE.get('suit'))); }
  dressed(who, T) { let l = this.looks.get(who); if (l) return l; const K = T && T.def.kit, n = who.length * 7 + who.charCodeAt(who.length - 1), coat = ['#1d222b', '#2a2f38', '#1b2742', '#33302c'][n % 4], dark = K && rgb(K.body).reduce((a, b) => a + b) < 0.12, tie = K ? K.white || dark ? K.trim : K.body : '#1b2742', f = Faces.look(who); l = Object.entries({ uZebra: 0, uBody: coat, uPants: coat, uTrim: tie, ...f, uGrow: [0, f.uGrow[1], f.uGrow[2]], ...(this.snow ? { uHairC: tie } : {}) }).map(([k, v]) => [k, typeof v === 'string' ? rgb(v) : v, typeof v === 'number']); this.looks.set(who, l); return l; }
  pick(L, i) { while (!L[i]) i++; return L[i]; }
  // a new pair of teams, and the ice painted for them
  dress(home) {
    const g0 = this.stage.g, S = this.S; for (const t of [this.none, ...this.tags.values(), ...[...this.logos.values()].map(l => l && l.t), S.iceT, S.word]) if (t) g0.deleteTexture(t); this.tags.clear(); this.logos.clear(); this.none = this.stage.picture(document.createElement('canvas')); this.looks.clear(); this.bones.clear(); this.todo = null; this.warm = false;
    // the rink of a career (places.js): made when it is first wanted
    const Q = root.Places3D, at = home.place && Q && home.place.rink >= 0 ? home.place.rink : -1, place = at < 0 ? null : Q.PLACES[at]; if (place && !this.places[at]) this.places[at] = Q.build(this.stage, at, this.usual); this.arena = place ? { ...this.usual, ...this.places[at] } : this.view.turned ? this.round || (this.round = { ...this.usual, ...root.Arena3D(this.stage, true) }) : this.usual; S.roof = place ? place.roof : 1; S.gap = place ? 1 - 0.93 * home.place.fill : 0.07; this.snow = !!(place && place.snow);
    this.hall.dress(home, place, place && home.place.fill, this.view.turned); this.kit(home);
    Object.assign(S, { iceT: this.stage.picture(this.view.ice, { colours: true }), word: this.stage.picture(root.HockeyAds.sheet(home), { colours: true }), hall: this.hall, home: [rgb(home.color), rgb(home.trim)], sheet: this.arena.sheet });
  }
  tag(p) {
  const T = p.T.def, k = T.short + p.a.num + p.a.name; let t = this.tags.get(k); if (t) return t; const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), F = '"Sofia Sans Extra Condensed","Arial Narrow",sans-serif'; g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const put = (s, x, y, px, edge, wide, ink) => { g.font = `800 ${px}px ${F}`; const w = g.measureText(s).width; g.save(); g.translate(x, y); g.scale(Math.min(1.25, wide / w), 1); if (edge) { g.strokeStyle = '#0f0'; g.lineWidth = edge; g.strokeText(s, 0, 0); } g.fillStyle = ink || '#f00'; g.fillText(s, 0, 0); g.restore(); };
  if (!p.T.def.kit.zebra) { put(String(p.a.name || '').split(' ').pop().toUpperCase(), 128, 40, 38, 0, 170, '#00f'); put(String(p.a.num), 128, 150, 158, 15, 170); g.fillStyle = '#0f0'; g.fillRect(292, 74, 184, 108); g.fillStyle = '#000'; g.fillRect(300, 82, 168, 92); put(T.short, 384, 131, 92, 0, 150); } this.tags.set(k, t = this.stage.picture(c)); return t;
  }
  // the same for whoever only sits on the bench: nothing on his shirt until it is painted, one a frame (todo), or the first picture of a game would wait for all of them
  shirt(p) { return this.tags.get(p.T.def.short + p.a.num + p.a.name) || this.none; }
  // The logo the person has loaded for his club (js/logos.js), for the chest in place of the three letters: a picture in its own colours, one for a team, or null. w, h: so many feet to each side of its middle
  logo(p) {
    const D = p.T.def, L = root.HockeyLogos, k = D.short + D.name; if (this.logos.has(k)) return this.logos.get(k); const o = L && !D.kit.zebra && L.of(D), c = o && L.chest(o, D.kit), s = c && Math.min(CHEST[0] / c.width, CHEST[1] / c.height) / 2, l = c ? { t: this.stage.picture(c, { colours: true }), w: c.width * s, h: c.height * s } : null; this.logos.set(k, l); return l;
  }
  look(p) { const who = p.T.def.kit.zebra ? 'official ' + p.seed : p.a.name, k = p.T.def.short + p.a.num + who; let l = this.looks.get(k); if (l) return l; const K = p.T.def.kit, Q = root.HockeyBody.seams(K), five = A => A.flatMap(rgb), G = this.view.gear(p), W = this.set(p); l = { uZebra: K.zebra ? 1 : 0, uJob: K.zebra ? 0 : G.job, uFrom: p.pos === 'G' ? -1 : 0.13 }; for (const [n, c] of Object.entries({ uBody: K.body, uDark: K.dark, uTrim: K.trim, uSecond: K.white ? K.dark : '#ffffff', uYoke: this.view.yoke(K), uPants: K.pants, uHelmet: K.helmet, uGlove: K.glove, uLine: Q.line, uArm: five(Q.arm), uHem: five(Q.hem), uHose: five(Q.sock), uSock: Q.ground, uNum: K.num, uName: Q.name, uEdge: Q.edge, uShaft: G.shaft, uBrand: G.brand, uTape: G.tape, ...Faces.look(who), uPadA: K.white ? K.trim : K.body, uPadB: K.white ? K.two || K.dark : K.trim, ...(W && Gear.look(W.gear, p.pos === 'G', p.a.num)) })) l[n] = typeof c === 'string' ? rgb(c) : c; if (K.zebra) l.uTape = [0, 0, 0]; l = Object.entries(l).map(([n, v]) => [n, v, typeof v === 'number']); this.looks.set(k, l); return l;
  }
  // men: who to draw. o: { cs how much larger than life they are, puck the same for the puck, high, props, panes, rings }
  paint(M, all, dt, acc, cam, o) {
    this.clock = ((this.clock || 0) + dt) % 1000; const S = Object.assign(this.S, { shift: 0 } /* or that of the opening stays, as the camera of the game has none: the picture was lower than where fingers count */, cam, { time: this.clock }), { view, cv, bones } = this, cs = o.cs, men = [], pk = shown(M, cs), E = S.eye, foot = cv.height / 2 / Math.tan(S.fov / 2); const LOOK = E.map((q, i) => S.at[i] - q), FAR = Math.hypot(...LOOK), wide = Math.tan(S.fov / 2) * Math.max(1, cv.width / cv.height) * 1.3 + Math.abs(S.shift || 0);
    // how many pixels tall each of them is, 0 if he is not in the picture; the finest models go to the tallest
    const tall = new Map(all.map(p => { const d = [p.x - E[0], p.y - E[1], 3 - E[2]], l = Math.hypot(...d), a = (d[0] * LOOK[0] + d[1] * LOOK[1] + d[2] * LOOK[2]) / FAR; return [p, a < 0 || Math.sqrt(Math.max(0, l * l - a * a)) > a * wide + 7 ? 0 : foot * cs * 5.5 / l]; })), first = [...all].sort((a, b) => tall.get(b) - tall.get(a)), rank = new Map(first.map((p, i) => [p, i]));
    const T1 = M.t + (dt > 0 || acc ? acc : 0), bench = this.bench; bench.look(M, view); this.ribbons.begin(); S.fine = !!o.near && !!o.high; for (const p of all) {
      let b = bones.get(p), J, turned = false; if (!b) bones.set(p, b = new Float32Array(BONES * 16)); const G = p.pos === 'G';
      if (G) { J = keeper(p, M, view.guard(p, M), cs * KEEPER, UP); turned = !p.a.left; } else { const q = pose(view, p, M, dt); if (dt > 0) view.skates(p, dt); J = joints(q, cs, solve, !!p.T.def.kit.zebra); p.hand3 = q.hs; }
      if (G || !bench.hop(p, view.rigs.get(p), p.x + p.vx * acc, p.y + p.vy * acc, cs, b)) skin(J, p.x + p.vx * acc, p.y + p.vy * acc, G ? cs * KEEPER : cs, b); const cloth = this.cloth.hang(p, b, M.t + acc, G ? cs * KEEPER : cs, G ? 0.55 : 1); const W = this.set(p), joy = W && Gear.full(W.gear) ? shine(M, p) : 0; if (W && Gear.lit(W.gear)) this.ribbons.add(p, b, M.t + acc, joy); const px = tall.get(p), n = rank.get(p), L = W ? G ? W.masks : W.men : G ? this.masks : this.meshes; let i = 0; while (i < FINE.length - 1 && px < FINE[i][1]) i++; if (!o.high) i = Math.min(i + 1, FINE.length - 1); if (i === 0 && n > 0) i = 1; if (i === 1 && n > 3) i = 2; const fine = i < 2 && S.fine;
      men.push({ at: [p.x, p.y], fade: o.fade ? o.fade(p) : 1, bare: !!p.T.def.kit.zebra, mesh: this.pick(L, i), lite: this.pick(L, px > 520 ? 2 : FINE.length), bones: b, cloth, look: this.look(p), tag: this.tag(p), logo: this.logo(p), high: G ? HIGH : 0, hand: G ? p.a.left ? 0.4 : -0.4 : p.hand3, fine, turned, go: joy }); }
    // behind the boards: whoever is in the picture there
    men.push(...bench.list(M, T1, cs, (x, y) => { const d = [x - E[0], y - E[1], 4 - E[2]], l = Math.hypot(...d), a = (d[0] * LOOK[0] + d[1] * LOOK[1] + d[2] * LOOK[2]) / FAR; return a < 0 || Math.sqrt(Math.max(0, l * l - a * a)) > a * wide + 6 ? 0 : foot * cs * 5.5 / l; }, !o.low)); S.doors = bench.doors(M, !o.low);
    if (!pk.hidden) { let b = bones.get('puck'); if (!b) bones.set('puck', b = new Float32Array(BONES * 16)); const s = o.puck * (pk.big || 1), a = pk.spin * 0.6, w = pk.wob * 0.5 * Math.sin(pk.spin * 2 + performance.now() * 0.02), c = pk.c ? 0 : acc; b.fill(0); b.set([s * Math.cos(a), s * Math.sin(a), 0, 0, -s * Math.sin(a), s * Math.cos(a), 0, 0, s * w, 0, s, 0, pk.x + pk.vx * c, pk.y + pk.vy * c, (pk.big ? pk.z : pk.z * UP) + 0.01, 1]); men.push({ mesh: this.arena.puck, lite: this.arena.puck, bones: b, look: [], tag: this.none, hand: 0 }); }
    if (!this.todo) this.todo = M.teams.flatMap(T => [...T.def.lines.flat(), ...T.def.pairs.flat()].map(a => ({ T, a }))); if (this.todo.length) this.tag(this.todo.pop()); // the shirts of the men on the bench, one a frame, or a line change makes the picture stick
    let n = 0; view.drift(dt, q => { if (n > 519) return; const u = q.t / q.l; SNOW[n * 4] = q.x; SNOW[n * 4 + 1] = q.y; SNOW[n * 4 + 2] = 4 * u * (1 - u) * (q.h || 0.15 + (q.x * 7.3 + q.y * 3.1 - Math.floor(q.x * 7.3 + q.y * 3.1)) * 1.1); SNOW[n * 4 + 3] = q.big ? 2 + (1 - u) * 0.55 : (1 - u) * 0.6; n++; });
    if (this.snow) for (let i = 0; i < 150 && n < 519; i++, n++) { const a = Math.sin(i * 91.7) * 43758.5, b = Math.sin(i * 47.3) * 24634.6, u = a - Math.floor(a), v = b - Math.floor(b), h = (v * 7 + i * 0.13 - this.clock * (0.055 + 0.03 * u)) % 1, z = (h < 0 ? h + 1 : h) * 30; SNOW[n * 4] = S.at[0] + (u - 0.5) * 110 + Math.sin(this.clock * 0.6 + i) * 1.6; SNOW[n * 4 + 1] = S.at[1] + (v - 0.5) * 150; SNOW[n * 4 + 2] = z; SNOW[n * 4 + 3] = 0.75; } // it snows a little out there
    { let joy = 0; for (let i = 0; i < 2; i++) if (view.lamp[i] > 0) joy = view.crest && M.teams[i ? 0 : 1].def.name === view.crest.name ? 0.9 : 0.1; this.hall.tick(dt, joy, view.gov ? view.gov.sharp : 1); this.hall.board(M, view.crest); S.cube = !!o.cube; S.low = !!o.low; S.front = !!o.front; S.show = o.show; }
    const N = [0, 1].find(i => view.bulge[i] > 0.01), net = N === undefined ? [0, 0, 0] : [view.dent[N][0], view.dent[N][1] * UP, (N ? 1 : -1) * Math.sin(view.bulge[N] * 9) * view.bulge[N] * 1.1];
    Object.assign(S, { men, light: this.ribbons.out, puck: pk.hidden ? [0, 999] : [pk.x, pk.y], flakes: SNOW.subarray(0, n * 4), props: o.props, cast: this.arena.nets, panes: o.panes, twins: [this.arena.still, ...(this.arena.fence || []), ...this.arena.nets], rings: o.rings, net }); this.stage.detail = o.high ? 1 : 0; this.stage.draw(S); if (!this.warm) { this.warm = true; for (const T of M.teams) if (T.g) this.beaten(M, T.g, 1, document.createElement('canvas')); } // for nothing, so that the first goal does not pay for making it ready
    else if (this.warm !== 'all' && !this.stage.job && view.crew && this.palms.size === 3) { this.warm = 'all'; this.signal(view.crew[0], 'Hooking', 0, document.createElement('canvas'), 46); } // nor the first penalty
  }
  // The goalie who has just been beaten, for the net on the goal banner (#beat): he alone, as he stands at this moment, seen from in front of his net. e: which net, by the sign of its y.
  // The net there is no taller than a real one, and not stretched like the one on the ice (TALL), so he is drawn at the size that fits it (PORTRAIT.size). cv: the canvas he is painted on, a frame or two later
  beaten(M, p, e, cv) {
    if (!this.ready) return; try { this.portrait(M, p, e, cv); } catch (x) { setTimeout(() => { throw x; }); } // then the net stays empty, and the game goes on
  }
  portrait(M, p, e, cv) {
    const A = PORTRAIT, k = Math.min(3, Math.max(1, root.devicePixelRatio || 1)) * A.scale, w = Math.round(A.w * k), h = Math.round(A.h * k), b = new Float32Array(BONES * 16), c = Math.cos(A.tilt), z = (126 - A.y - A.h / 2) / A.foot, L = this.set(p) ? this.set(p).masks : this.masks;
    skin(keeper(p, M, this.view.guard(p, M), A.size, 1), p.x, p.y, A.size, b);
    const men = [{ mesh: this.pick(L, 2), lite: null, bones: b, look: this.look(p), tag: this.tag(p), logo: this.logo(p), high: HIGH, hand: p.a.left ? 0.4 : -0.4, turned: !p.a.left }];
    this.alone({ men, eye: [0, (89 - A.far * c) * e, z + A.far * Math.sin(A.tilt)], at: [0, 89 * e, z], up: [0, 0, 1], fov: 2 * Math.atan(A.h / A.foot / 2 / A.far), near: A.far / 2, focus: [0, 0, 0], reach: 40, roof: this.S.roof, sun: this.stage.sun.map((v, i) => i < 2 ? v * e : v) /* the light always from the same side, whichever net it is */ }, w, h, cv, o => {
      // a thin line round him in the colour of the net and the words, as white pads are lost on a white banner and a yellow sweater on a yellow one
      const c = cv.getContext('2d'), line = A.line * k; for (let i = 0; i < 16; i++) c.drawImage(o, Math.cos(i * Math.PI / 8) * line, Math.sin(i * Math.PI / 8) * line); c.globalCompositeOperation = 'source-in'; c.fillStyle = getComputedStyle(cv).color; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; c.drawImage(o, 0, 0);
    });
  }
  // what Stage.apart() draws, as a canvas of its own for done(), and cv at its size, empty
  alone(S, w, h, cv, done) {
    this.stage.apart(S, w, h, px => {
      const o = document.createElement('canvas'); o.width = cv.width = w; o.height = cv.height = h; o.getContext('2d').putImageData(this.pixels(px, w, h), 0, 0); done(o);
    });
  }
  // what the chip hands over, from the bottom row up and each colour mixed with how much of the pixel is covered, as a picture of the page
  pixels(px, w, h) {
    const I = new ImageData(w, h), D = I.data, P = new Uint32Array(px.buffer), E = new Uint32Array(D.buffer); for (let y = 0; y < h; y++) for (let x = 0, i = y * w, j = (h - 1 - y) * w; x < w; x++, i++, j++) { const a = px[j * 4 + 3]; if (!a) continue; if (a === 255) { E[i] = P[j]; continue; } for (let n = 0; n < 3; n++) D[i * 4 + n] = px[j * 4 + n] * 255 / a; D[i * 4 + 3] = a; } return I;
  }
  // his hands, left and right: 'fist', 'open' or 'clasp'
  palm(k) { let L = this.palms.get(k); if (!L) this.palms.set(k, L = root.Referee3D.hands(k).map(m => this.stage.mesh(m))); return L; }
  // The referee on the card of a penalty (referee.js): o, one of the officials on the ice, makes the signal of that foul, t seconds after the card has come, painted on cv. It asks for no picture while another is on its way, his own or the goalie of the goal banner.
  // The canvas is CARD.w by CARD.h feet, px css pixels to a foot, with his middle CARD.x from its left edge and its lower edge at his belt; a signal that needs his legs shows him from further away. done is told of which moment a picture was
  signal(o, kind, t, cv, px, done) {
    const R = root.Referee3D, A = CARD; if (!this.ready || !R || !R.SIGNALS[kind] || this.stage.job) return; const P = R.pose(kind, Math.min(t, R.LASTS)), k = Math.min(3, Math.max(1, root.devicePixelRatio || 1)) * px, w = Math.round(A.w * k), h = Math.round(A.h * k), zoom = P.far ? A.small : 1, look = this.look(o), tag = this.none, one = { look, tag, logo: null, high: 0, hand: 0 };
    const c = Math.cos(A.tilt), a = -P.yaw, side = [-Math.sin(a), Math.cos(a)], off = (A.w / 2 - A.x) / zoom, x = side[0] * off, y = side[1] * off, z = (P.far ? A.knee : A.belt) + A.h / zoom / 2, eye = [x + Math.cos(a) * A.far * c, y + Math.sin(a) * A.far * c, z + A.far * Math.sin(A.tilt)];
    this.stage.apart({ men: [{ ...one, mesh: this.pick(this.meshes, 1), lite: null, bones: P.man, bare: true }, ...P.hands.map(q => ({ ...one, mesh: this.palm(q.as)[q.i], lite: null, bones: q.b }))], visors: true, home: this.S.home, eye, at: [x, y, z], up: [0, 0, 1], fov: 2 * Math.atan(A.h / zoom / 2 / A.far), near: A.far / 2, focus: [0, 0, 0], reach: 40, roof: 1, sun: [Math.cos(a + 0.5) * 0.45, Math.sin(a + 0.5) * 0.45, 0.8] }, w, h, p => { const I = this.pixels(p, w, h); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } cv.getContext('2d').putImageData(I, 0, 0); if (done) done(t); }, 'card');
  }
  // All eleven of team T as for a photograph, for the introduction before the game for the title: rows: the men, row by row from the back, each from left to right. They stand on ice of their own, so nothing in the match knows of it.
  // cv: the canvas they are painted on, wide css pixels wide. Returns false if there are no models yet, then there are only their sweaters
  photo(M, T, rows, cv, wide, done) {
    if (!this.ready) return false; const A = PHOTO, k = Math.min(3, Math.max(1.5, root.devicePixelRatio || 1)), w = Math.round(wide * k), h = Math.round(w / A.ratio), N = Object.assign(Object.create(M), { t: 1, state: 'dead', why: '', fo: null, faceoff: null, puck: { x: 0, y: -60, z: 0, vx: 0, vy: 0, c: null, pass: null, spin: 0, wob: 0 } }), keep = this.view.rigs, men = []; this.view.rigs = new Map();
    try {
      rows.forEach((R, n) => R.forEach((a, i) => {
        const G = a.pos === 'G', p = { ...(G ? T.g : T.sk[0]), a, pos: a.pos, x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, face: -Math.PI / 2, hip: -Math.PI / 2, hv: 0, fv: 0, look: [0, -60], clip: null, one: null, kneel: 0, wind: 0, brake: 0, pushing: 0, bk: false, down: 0, stun: 0, lean: 0, fell: null, fling: null, deke: 0, rest: true, dn: 0, pz: 0, seed: i * 1.7 + n }, b = new Float32Array(BONES * 16), W = this.set(p), L = G ? W ? W.masks : this.masks : W ? W.men : this.meshes;
        let J, hand; if (G) { J = keeper(p, N, this.view.guard(p, N), 1, 1); hand = a.left ? 0.4 : -0.4; } else { const q = pose(this.view, p, N, 1 / 60); J = joints(q, 1, solve, false); hand = q.hs; }
        skin(J, (i - (R.length - 1) / 2) * A.gap, (rows.length - 1 - n) * A.back, 1, b); men.push({ at: [0, 0], fade: 1, mesh: this.pick(L, 1), lite: null, bones: b, look: this.look(p), tag: this.tag(p), logo: this.logo(p), high: G ? HIGH : 0, hand, turned: G && !a.left, fine: false }); // the light comes from ahead of them
      }));
    } finally { this.view.rigs = keep; }
    const c = Math.cos(A.tilt), foot = w / (A.gap * 4 + A.edge); // so many pixels to a foot, where the front row stands
    this.alone({ men, eye: [0, -A.far * c, A.at + A.far * Math.sin(A.tilt)], at: [0, 0, A.at], up: [0, 0, 1], fov: 2 * Math.atan(h / foot / 2 / A.far), near: A.far / 2, focus: [0, 0, 0], reach: 40, roof: 1, sun: this.stage.sun.map((v, i) => i === 1 ? -Math.abs(v) : v) }, w, h, cv, o => { cv.getContext('2d').drawImage(o, 0, 0); this.warm = false; /* the goalie on the goal banner has another size: made ready once more */ done(); }); return true;
  }
}
// gap: so many feet from one to the next, edge: more for the outer ones, back: how far behind each other the rows stand, tilt: how steeply it is looked at, at: how high the middle of the picture is, far: from how far away, ratio: wide to high
const PHOTO = { gap: 3.3, edge: 1, back: 4.6, tilt: 0.3, at: 3.1, far: 60, ratio: 1.5 };
// The card of a penalty, in feet: w, h: how large the picture is, x: where he stands in it, belt: how high above the ice its lower edge is, knee, small: the same and how large he is where his legs are to be seen, far: from how far away, tilt: how steeply
const CARD = { w: 4.7, h: 3.3, x: 2.5, belt: 2.95, knee: 0.5, small: 0.74, far: 26, tilt: 0.06 };
// w, h: how much of the banner's net he may cover, in its units, 26 to a foot across, with the ice at 126 and its middle at 88; y: where that begins, scale: how large a unit is there on the screen
const PORTRAIT = { w: 324, h: 182, y: -26, foot: 26.5, scale: 92 / 176, size: 1.08, far: 70, tilt: 0.06, line: 1.6 };
// The counter, and the governor: a phone slows down as it warms up, so when frames start to come late the picture gets a little less sharp, one step at a
// time. It gets sharper again only after a good while, longer each time that went wrong
const STEPS = [1, 0.86, 0.74, 0.63, 0.54];
class Governor {
  constructor(resize) { this.resize = resize; this.step = 0; this.wait = 20; this.locked = false; this.before = this.mean = this.was = 0; this.fresh(); }
  get sharp() { return STEPS[this.step]; }
  fresh(all) { if (all) { this.step = 0; this.wait = 20; this.locked = false; } this.log = []; this.first = this.low = this.lowAt = this.now = this.at = this.late = this.calm = this.since = this.frames = 0; this.hush = 1.5; }
  count(t) { // true once a second, when there are new figures
    const d = t - this.before; this.before = t; if (d > 400) { this.since = this.frames = 0; this.hush = 1; return false; } if (!this.since) { this.since = t; this.frames = 0; } if (this.hush > 0) { this.hush -= d / 1000; this.since = t; this.frames = 0; return false; } if (!this.first) this.first = t; this.frames++;
    const slow = this.locked ? 45 : 20; this.late = lerp(this.late, d > slow ? 1 : 0, 0.03); this.mean = lerp(this.mean || d, d, 0.05); if (d > slow) this.calm = 0; else this.calm += d / 1000; if (this.locked && this.mean < 20) this.locked = false; // Low Power Mode is off again
    if (this.late > 0.4 && this.step < STEPS.length - 1) { // two steps down and not a bit faster: the phone is holding it at 30 itself, as in Low Power Mode
      if (!this.step) this.was = this.mean; if (this.step === 2 && !this.locked && this.mean > this.was * 0.92 && this.mean > 30 && this.mean < 37) { this.locked = true; this.step = 0; } else { this.step++; this.wait *= 1.6; } this.late = this.calm = this.mean = 0; this.hush = 0.7; this.resize(); }
    else if (this.step && this.calm > this.wait) { this.step--; this.calm = 0; this.hush = 0.7; this.resize(); }
    if (t - this.since < 1000) return false; const f = this.now = Math.round(this.frames * 1000 / (t - this.since)); this.at = Math.round((t - this.first) / 1000); this.log.push([f, Math.round(this.sharp * 100)]); if (this.log.length > 1800) this.log.shift(); if (!this.low || f < this.low) { this.low = f; this.lowAt = this.at; } this.frames = 0; this.since = t; return true;
  }
  get lowest() { const m = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); return `lowest ${this.low}, at ${m(this.lowAt)} of ${m(this.at)}`; }
  // the figures as text, to paste somewhere: the whole run in steps of ten seconds, the lowest rate and sharpness of each
  report(title, scene) {
    const { log } = this, tens = []; for (let i = 0; i < log.length; i += 10) { const L = log.slice(i, i + 10); tens.push(Math.min(...L.map(a => a[0])) + '@' + Math.min(...L.map(a => a[1]))); } const g = scene.stage.g, x = g.getExtension('WEBGL_debug_renderer_info'), os = /(iPhone OS|CPU OS|Android|Mac OS X) [\d_.]+/.exec(navigator.userAgent), av = log.reduce((a, b) => a + b[0], 0) / (log.length || 1);
    return [title, this.now + ' frames a second, average ' + av.toFixed(0), this.lowest + `, sharpness ${Math.round(this.sharp * 100)}%` + (this.locked ? ', held at 30 by the phone' : ''), 'Every 10 seconds, lowest frames@sharpness: ' + tens.join(' '), `Screen ${innerWidth}x${innerHeight} at ${devicePixelRatio}, drawn ${scene.cv.width}x${scene.cv.height}`, [os && os[0].replace(/_/g, '.'), x && g.getParameter(x.UNMASKED_RENDERER_WEBGL)].filter(Boolean).join(', ')].join('\n');
  }
}
// b: the button. t: a text box, for where the page may not copy: then the text is there to be marked by hand
async function copy(b, t, text) {
  if (!t.hidden) { t.hidden = true; b.textContent = 'Copy'; return; } t.value = text; let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { }
  if (!ok) { t.hidden = false; t.focus(); t.setSelectionRange(0, text.length); try { ok = document.execCommand('copy'); } catch (e) { } if (ok) t.hidden = true; } b.textContent = ok ? 'Copied' : 'Close'; if (ok) setTimeout(() => { b.textContent = 'Copy'; }, 1600);
}
root.Scene3D = { CARD, Scene, Governor, copy, watch };
})(window);
