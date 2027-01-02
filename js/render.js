// Drawing. The ice is painted once, skate marks pile up on their own layer, and players are posed every frame.
(function (root) {
'use strict';
const { RINK, clamp, lerp, hyp, sgn, angDiff, board, BODY } = root.Hockey;
const TAU = Math.PI * 2, PADX = 10, PADY = 17, S = BODY; // players are drawn larger than life so they read on a phone
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const LIT = '#ffc629', WON = 0.45; // the spot under whoever has the puck, and how long it takes to settle once he has won it
const TIP = 0.17; // and it is tipped a little, looking up the ice from behind your team, so that you see backs and legs and not just helmets
const HC = 105; // the camera hangs this many feet above the ice: whatever is up in the air leans away from the middle of the picture, as from the rafters
const smooth = q => q * q * (3 - 2 * q), rot = (a, x, y) => { const c = Math.cos(a), n = Math.sin(a); return [x * c - y * n, x * n + y * c]; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

// How a goalie waits, which only the 3D view shows: tall and at ease while the puck is far away, lower as it comes near, his weight now on one skate and now on the other, his eyes on
// the puck, and his head round whoever stands in the way of them. Once a shot is being drawn he is still. All on damped springs by the clock of the match, so it is the same at any
// rate of frames and stands still in a pause. Kept here and not in the match. tall, deep, peek and set go from 0 to 1 (peek and w to either side), look, nod in radians.
// sad, from 0 to 1, is the goal he has just let in: every view shows that
const WAIT = new WeakMap(), spring = (o, k, to, w, dt) => { const s = o[k], e = s[0] - to, a = (s[1] + w * e) * dt, f = Math.exp(-w * dt); s[0] = to + (e + a) * f; s[1] = (s[1] - w * a) * f; };
const ready = (p, M) => {
  let o = WAIT.get(p); const dt = o ? M.t - o.at : 0, jump = !o || dt < 0 || dt > 0.3; if (!jump && dt === 0) return o.out;
  if (jump) { const s = o || {}; WAIT.set(p, o = { ph: (p.a.num || 1) * 1.7, side: 0, since: 0, until: 0 }); for (const k of ['tall', 'deep', 'w', 'look', 'nod', 'peek', 'set', 'go', 'sad']) o[k] = [s[k] ? s[k][0] : 0, 0]; }
  const pk = M.puck, c = Math.cos(p.face), n = Math.sin(p.face), dx = pk.x - p.x, dy = pk.y - p.y, d = hyp(dx, dy), on = M.state === 'play' || M.state === 'faceoff', by = pk.c && pk.c.pos !== 'G' ? pk.c : null, ours = pk.c && pk.c.team === p.team, vl = p.vy * c - p.vx * n, vf = p.vx * c + p.vy * n;
  const tall = !on ? 1 : clamp(smooth(clamp((d - 34) / 34, 0, 1)) + (ours ? 0.35 : 0), 0, 1), deep = on && !ours ? 1 - smooth(clamp((d - 10) / 18, 0, 1)) : 0, set = on && (pk.shot && pk.shot.by.team !== p.team || by && !ours && by.wind > 0 || pk.pass && pk.pass.to && pk.pass.to.one && pk.pass.to.team !== p.team) ? 1 : 0, sad = p.sad !== undefined && (M.state === 'dead' || M.state === 'over') && M.why === 'goal' && M.t - p.sad < 6 && !p.T.out ? 1 : 0;
  // somebody between him and the puck: he looks round whoever is most in the way, on the side where he sees it sooner, and stays there for a moment
  let hid = 0, near = 1.3; if (on && !ours && d > 9 && d < 62) for (const T of M.teams) for (const q of T.sk) { if (q === pk.c || q.fell) continue; const a = ((q.x - p.x) * dx + (q.y - p.y) * dy) / d, b = ((q.y - p.y) * dx - (q.x - p.x) * dy) / d; if (a > 3 && a < d - 3 && a < 32 && Math.abs(b) < near) { near = Math.abs(b); hid = b > 0 ? -1 : 1; } }
  if (hid && hid !== o.side && (!o.side || M.t > o.since + 0.8)) { o.side = hid; o.since = M.t; } if (hid) o.until = M.t + 0.35; else if (M.t > o.until) o.side = 0;
  o.ph += jump ? 0 : dt * (on ? 3.4 : 1.5); const rock = Math.sin(o.ph) * 0.62 + Math.sin(o.ph * 0.618 + 1) * 0.38, w = clamp(rock * (on ? lerp(0.75, 0.4, tall) : 0.5) * (1 - o.set[0]) + clamp((pk.vy * c - pk.vx * n) / 30, -1, 1) * (on ? 0.45 : 0) + clamp(vl / 9, -1, 1) * 0.5, -1, 1);
  const to = { tall, deep, set, sad, w, look: clamp(angDiff(Math.atan2(dy, dx), p.face), -1.1, 1.1), nod: clamp(Math.atan2(4.6 - pk.z, Math.max(4, d)), 0.04, 0.62), peek: o.side, go: clamp((vf - 5) / 8, 0, 1) }, rate = { tall: 3.4, deep: 5, set: 16, sad: 6, w: 7, look: 15, nod: 9, peek: 8, go: 7 };
  for (const k in to) if (jump) o[k] = [to[k], 0]; else spring(o, k, to[k], rate[k], dt); o.at = M.t; o.out = { breath: Math.sin(o.ph * 0.71 + 2) }; for (const k in to) o.out[k] = o[k][0]; o.out.calm = 1 - clamp(o.set[0] * 1.15, 0, 1); /* set for a shot he stands as parts() in engine.js has him, or it would go in through him */ return o.out;
};

class View {
  constructor(el) { this.el = el; this.zoom = 1; this.g = el.getContext('2d', { alpha: false }); this.cam = { x: 0, y: 0 }; this.parts = []; this.fx = []; this.feet = new Map(); this.rigs = new Map(); this.sprites = {}; this.trail = []; this.shake = 0; this.lamp = [0, 0]; this.bulge = [0, 0]; this.dent = [[0, 1], [0, 1]]; this.bottle = [null, null]; this.tactics = false; this.dim = 0; }

  resize() {
    const r = this.el.getBoundingClientRect(), d = Math.min(root.devicePixelRatio || 1, 2.5); this.w = r.width; this.h = r.height; this.d = d;
    this.el.width = Math.round(r.width * d); this.el.height = Math.round(r.height * d);
    this.k = Math.min(this.w / 75, this.h / 100);
    const q = clamp(this.k * d, 6, 13); if (!this.ice || Math.abs(q - this.q) > 0.6) { this.q = q; this.paintIce(); }
  }
  // how far a foot of height moves a point on the picture, and a point at a height
  tilt(x, y) { const h = HC / this.zoom; return [(x - this.cam.x) / h, (y - this.cam.y) / h + TIP]; }
  up(x, y, z) { const t = this.tilt(x, y); return [x + t[0] * z, y + t[1] * z]; }
  toWorld(cx, cy) { const k = this.k * this.zoom; return [(cx - this.w / 2) / k + this.cam.x, this.cam.y - (cy - this.h / 2) / k]; }
  toScreen(x, y) { const k = this.k * this.zoom; return [(x - this.cam.x) * k + this.w / 2, this.h / 2 - (y - this.cam.y) * k]; }

  // ---------- the rink ----------
  // A Finnish rink from above: lines painted under clear ice, international crease and officials' crease, dasher boards with
  // a yellow kick plate, glass on posts, both benches, the penalty boxes and a crowd that follows the curve of the boards.
  paintIce() {
    const q = this.q, W = RINK.W + PADX, H = RINK.H + PADY, c = this.ice = cv(W * 2 * q, H * 2 * q), g = c.getContext('2d');
    this.marks = cv(W * 2 * q, H * 2 * q); this.mg = this.marks.getContext('2d'); this.mg.setTransform(q, 0, 0, -q, W * q, H * q); this.mg.lineCap = 'round';
    g.setTransform(q, 0, 0, q, W * q, H * q); // painted y-down
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, cr = this.crest || { name: '', color: '#24324a', dark: '#141d2c', trim: '#ffffff', kit: {} }, FONT = '"Sofia Sans Extra Condensed",sans-serif';
    const shape = o => rr(g, -RINK.W - o, -RINK.H - o, (RINK.W + o) * 2, (RINK.H + o) * 2, RINK.CR + o);
    // a point on the outline pushed out by o, for t from 0 to 1 all the way round, and the direction it faces
    const L1 = (RINK.H - RINK.CR) * 2, L2 = (RINK.W - RINK.CR) * 2, edge = (t, o) => {
      const R = RINK.CR + o, A = R * Math.PI / 2, all = 2 * (L1 + L2) + 4 * A; let d = (t % 1) * all; const cx = RINK.W - RINK.CR, cy = RINK.H - RINK.CR;
      for (const [sx, sy, len, x0, y0, dx, dy, a0] of [[1, 1, L1, RINK.W + o, -cy, 0, 1, 0], [-1, 1, L2, cx, RINK.H + o, -1, 0, Math.PI / 2], [-1, -1, L1, -RINK.W - o, cy, 0, -1, Math.PI], [1, -1, L2, -cx, -RINK.H - o, 1, 0, -Math.PI / 2]]) {
        if (d < len) return [x0 + dx * d, y0 + dy * d, a0]; d -= len;
        if (d < A) { const a = a0 + d / R; return [sx * cx + Math.cos(a) * R, sy * cy + Math.sin(a) * R, a]; } d -= A;
      } return [RINK.W + o, 0, 0];
    }, round = o => 2 * (L1 + L2) + 2 * Math.PI * (RINK.CR + o);

    // the hall: dark concrete, steps between the rows
    g.fillStyle = '#0e1216'; g.fillRect(-W, -H, W * 2, H * 2);
    for (let r = 9; r >= 0; r--) { g.fillStyle = r % 2 ? '#1a1f26' : '#161a20'; shape(6 + r * 2.1); g.fill(); }
    const HOME = [cr.color, cr.color, cr.trim, (cr.kit || {}).body || cr.color], COAT = ['#2b323a', '#1f252c', '#39424d', '#4a4038', '#59636e', '#262b38', '#6b5b4b', '#7c8791'], HAIR = ['#2a1f19', '#4b3626', '#7a5a3c', '#b08d5e', '#1b1715', '#8c8c8c', '#c9ab7c'];
    for (let r = 0; r < 8; r++) { const o = 5.1 + r * 2.1, n = Math.floor(round(o) / 1.62); for (let i = 0; i < n; i++) {
      const [x, y, a] = edge((i + rnd() * 0.18) / n, o); if (Math.abs(x) > W + 1 || Math.abs(y) > H + 1 || rnd() < 0.1) continue; if (x < 0 && Math.abs(y) < 31 && o < 8.4 || x > 0 && Math.abs(y) < 21 && o < 8.4) continue; const u = i % 26; if (u < 1) continue; // stairs
      g.save(); g.translate(x, y); g.rotate(a + Math.PI); const lit = 1 - r * 0.06; g.globalAlpha = lit; g.fillStyle = rnd() < 0.42 ? HOME[Math.floor(rnd() * 4)] : COAT[Math.floor(rnd() * COAT.length)]; g.beginPath(); g.ellipse(-0.1, 0, 0.5, 0.72, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(-0.32, 0, 0.3, 0.66, 0, 0, TAU); g.fill();
      g.fillStyle = '#d2a688'; g.beginPath(); g.arc(0.14, 0, 0.3, 0, TAU); g.fill(); g.fillStyle = rnd() < 0.24 ? HOME[Math.floor(rnd() * 3)] : HAIR[Math.floor(rnd() * HAIR.length)]; g.beginPath(); g.arc(0.03, 0, 0.32, 0, TAU); g.fill(); g.restore(); } }
    // walkway behind the glass
    g.fillStyle = '#252b32'; shape(3.9); g.fill(); g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 0.12; shape(3.9); g.stroke();

    // benches on the left, home team nearest the bottom; penalty boxes and the timekeepers on the right. The other way round in a turned match
    g.save(); if (this.turned) g.scale(-1, 1);
    const seat = (x, y, a, body, dark, lid, trim) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(-0.05, 0.12, 0.78, 1.12, 0, 0, TAU); g.fill(); g.fillStyle = body; g.beginPath(); g.ellipse(0, 0, 0.72, 1.06, 0, 0, TAU); g.fill(); g.strokeStyle = trim; g.lineWidth = 0.14; g.beginPath(); g.ellipse(0, 0, 0.5, 0.84, 0, -1, 1); g.stroke(); g.fillStyle = dark; g.beginPath(); g.ellipse(0.55, -0.62, 0.36, 0.2, 0.3, 0, TAU); g.ellipse(0.55, 0.62, 0.36, 0.2, -0.3, 0, TAU); g.fill(); g.fillStyle = lid; g.beginPath(); g.ellipse(0.06, 0, 0.46, 0.4, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(0.14, -0.12, 0.13, 0.09, 0, 0, TAU); g.fill(); g.restore(); };
    const suit = (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#171b21'; g.beginPath(); g.ellipse(0, 0, 0.6, 0.95, 0, 0, TAU); g.fill(); g.fillStyle = '#eef1f3'; g.fillRect(0.3, -0.12, 0.22, 0.24); g.fillStyle = '#6d5138'; g.beginPath(); g.arc(0.05, 0, 0.36, 0, TAU); g.fill(); g.restore(); };
    const BX = RINK.W + 1.9; for (const e of [1, -1]) { const K = this.kits && this.kits[e > 0 ? 0 : 1]; g.fillStyle = '#2f363e'; g.fillRect(-BX - 6, e > 0 ? 2 : -28, 6, 26); g.fillStyle = '#3d4650'; g.fillRect(-BX - 3.5, e > 0 ? 3 : -27, 1.5, 24); g.strokeStyle = '#8b97a2'; g.lineWidth = 0.18; g.strokeRect(-BX - 6, e > 0 ? 2 : -28, 6, 26);
      if (K) for (let i = 0; i < 9; i++) seat(-BX - 2.4 + (rnd() - 0.5) * 0.3, e * (4.3 + i * 2.65), (rnd() - 0.5) * 0.7, K.body, K.dark, K.helmet, K.trim); suit(-BX - 5, e * 9, 0); suit(-BX - 5, e * 18.5, 0.3); }
    for (const e of [1, -1]) { g.fillStyle = '#2f363e'; g.fillRect(BX, e > 0 ? 6.5 : -16.5, 5, 10); g.fillStyle = '#3d4650'; g.fillRect(BX + 2.4, e > 0 ? 7.2 : -15.8, 1.4, 8.6); g.strokeStyle = '#8b97a2'; g.lineWidth = 0.18; g.strokeRect(BX, e > 0 ? 6.5 : -16.5, 5, 10); }
    g.fillStyle = '#39424c'; g.fillRect(BX + 0.5, -5.4, 1.5, 10.8); for (let i = -1; i < 2; i++) suit(BX + 2.9, i * 3.3, Math.PI); g.restore();

    // boards, from the outside in: glass on its posts, cap rail, white dasher, yellow kick plate
    g.save(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 2.2 * q; g.fillStyle = '#7d8992'; shape(1.95); g.fill(); g.restore();
    g.fillStyle = '#a8cbd8'; shape(1.9); g.fill(); g.fillStyle = '#e9f6fb'; shape(1.72); g.fill(); g.fillStyle = cr.color; shape(1.62); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.08; shape(1.5); g.stroke(); g.fillStyle = '#c9d1d8'; shape(1.22); g.fill(); g.fillStyle = '#f7f9fa'; shape(1.12); g.fill();
    { const n = Math.round(round(1.8) / 5.2); for (let i = 0; i < n; i++) { const [x, y, a] = edge(i / n, 1.8); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#5b6771'; g.fillRect(-0.24, -0.16, 0.5, 0.32); g.restore(); } }
    for (const e of [1, -1]) { g.fillStyle = cr.color; g.fillRect(this.turned ? RINK.W + 1.59 : -RINK.W - 1.95, e > 0 ? 3 : -27, 0.36, 24); } // no glass in front of the benches
    { const n = Math.round(round(0.7) / 8); g.strokeStyle = 'rgba(70,86,100,.4)'; g.lineWidth = 0.07; for (let i = 0; i < n; i++) { const [x, y, a] = edge((i + 0.5) / n, 0.3), [u, v] = [Math.cos(a), Math.sin(a)]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + u * 0.85, y + v * 0.85); g.stroke(); } } // panel joints
    { const A = root.HockeyAds, L = [2, 13, 9, 16, 4, 11, 3, 7]; let i = 0; for (const sd of [-1, 1]) for (const y of [-63, -50, -37, 37, 50, 63]) { g.save(); g.translate(sd * (RINK.W + 0.72), y); g.rotate(-sd * Math.PI / 2); g.imageSmoothingQuality = 'high'; const k = L[i++ % L.length], C = k < A.COUNT ? A.ADS[k] : null; g.fillStyle = C ? C.bg : cr.color; g.fillRect(-5.6, -0.42, 11.2, 0.84); g.fillStyle = C ? C.ink : '#fff'; g.font = '800 0.9px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; const T = C ? C.n : (cr.name || '').toUpperCase(), l = g.measureText(T).width; g.scale(Math.min(1.2, 10 / (l || 1)), 1); g.fillText(T, 0, 0.05); g.restore(); } } // adverts, seen from above: the names only
    for (const e of [1, -1]) { g.fillStyle = '#2a3038'; g.fillRect(-1.5, e * (RINK.H + 3) - 0.6, 3, 1.2); g.fillStyle = '#c21f2c'; g.beginPath(); g.arc(-0.65, e * (RINK.H + 3), 0.42, 0, TAU); g.arc(0.65, e * (RINK.H + 3), 0.42, 0, TAU); g.fill(); } // goal lamps
    g.fillStyle = '#e4bd2f'; shape(0.34); g.fill(); g.strokeStyle = 'rgba(90,66,0,.35)'; g.lineWidth = 0.07; shape(0.34); g.stroke();

    // ---- ice ----
    // out of doors, in the career: frozen by itself, grey and blue in patches, with cracks and blown snow, and nothing painted in it but the lines
    const pond = !!cr.place && cr.place.rink < 2, natural = () => { let k = 3; const R = () => (k = (k * 16807) % 2147483647) / 2147483647, blot = (n, a, b, col, o) => { for (let i = 0; i < n; i++) { const x = (R() - 0.5) * 90, y = (R() - 0.5) * 205, r = a + R() * b, f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(${col},${o * (0.4 + R() * 0.6)})`); f.addColorStop(1, `rgba(${col},0)`); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); } };
      g.fillStyle = 'rgba(166,196,214,.62)'; g.fillRect(-W, -H, W * 2, H * 2); blot(70, 8, 20, '96,138,166', 0.3); blot(60, 5, 16, '236,245,250', 0.5); g.lineCap = 'round'; for (let i = 0; i < 34; i++) { let x = (R() - 0.5) * 84, y = (R() - 0.5) * 198, a = R() * TAU; g.strokeStyle = `rgba(245,251,255,${0.35 + R() * 0.35})`; g.lineWidth = 0.05 + R() * 0.1; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * 2.4; y += Math.sin(a) * 2.4; g.lineTo(x, y); } g.stroke(); } };
    g.save(); shape(0); g.clip();
    g.fillStyle = '#eff5f9'; g.fillRect(-W, -H, W * 2, H * 2); const ig = g.createRadialGradient(0, 0, 10, 0, 0, 108); ig.addColorStop(0, 'rgba(255,255,255,.75)'); ig.addColorStop(0.55, 'rgba(250,253,255,.35)'); ig.addColorStop(1, 'rgba(203,219,231,.5)'); g.fillStyle = ig; g.fillRect(-W, -H, W * 2, H * 2);
    // paint: soft at the edges, as it is under two centimetres of ice
    if (pond) natural();
    const RED = pond ? '#b5434c' : '#c8202f', BLUE = pond ? '#41669f' : '#1c4c9c', line = (col, w, f) => { g.lineCap = 'butt'; g.strokeStyle = col; g.globalAlpha = 0.16; g.lineWidth = w + 0.16; g.beginPath(); f(); g.stroke(); g.globalAlpha = 0.82; g.lineWidth = w; g.beginPath(); f(); g.stroke(); g.globalAlpha = 1; }, seg = (x1, y1, x2, y2) => { g.moveTo(x1, y1); g.lineTo(x2, y2); }, ring = (x, y, r, a = 0, b = TAU) => { g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.arc(x, y, r, a, b); };
    for (const e of [-1, 1]) { line(BLUE, 1, () => seg(-W, e * (RINK.BL + 0.5), W, e * (RINK.BL + 0.5))); line(RED, 0.17, () => seg(-W, e * RINK.GL, W, e * RINK.GL)); }
    line(RED, 1, () => seg(-W, 0, W, 0)); g.globalAlpha = 0.92; g.fillStyle = '#f4f8fb'; for (let x = -42.2; x < 43; x += 1.7) g.fillRect(x, -0.2, 0.85, 0.4); g.globalAlpha = 1;
    { const t = this.turned ? 1 : 0; line(RED, 0.17, () => ring(t ? -RINK.W : RINK.W, 0, 10, Math.PI * (0.5 - t), Math.PI * (1.5 - t))); } // officials' crease, on the side of the timekeepers
    const dot = (x, y) => { g.globalAlpha = 0.86; g.fillStyle = RED; g.beginPath(); g.arc(x, y, 1, 0, TAU); g.fill(); g.fillStyle = '#f4f8fb'; g.beginPath(); g.arc(x, y, 0.84, -0.72, 0.72); g.lineTo(x + 0.62, y + 0.56); g.closePath(); g.arc(x, y, 0.84, Math.PI - 0.72, Math.PI + 0.72); g.closePath(); g.fill(); g.globalAlpha = 1; };
    for (const x of [-22, 22]) for (const y of [-20, 20]) dot(x, y);
    for (const x of [-22, 22]) for (const y of [-69, 69]) { line(RED, 0.17, () => ring(x, y, 15)); line(RED, 0.17, () => { for (const a of [-1, 1]) for (const b of [-1, 1]) { g.moveTo(x + a * 2, y + b * 3.7); g.lineTo(x + a * 2, y + b * 0.75); g.lineTo(x + a * 6, y + b * 0.75); seg(x + a * 14.75, y + b * 2.9, x + a * 16.75, y + b * 2.9); } }); dot(x, y); }
    // crease: a half circle of six feet
    for (const e of [-1, 1]) { g.globalAlpha = 0.8; g.fillStyle = '#69a9e4'; g.beginPath(); g.arc(0, e * 89, 6, e > 0 ? Math.PI : 0, e > 0 ? TAU : Math.PI); g.closePath(); g.fill(); g.globalAlpha = 1; line(RED, 0.17, () => ring(0, e * 89, 6, e > 0 ? Math.PI : 0, e > 0 ? TAU : Math.PI)); line(RED, 0.17, () => { for (const a of [-1, 1]) { g.moveTo(a * 4, e * 85); g.lineTo(a * 4, e * 84.6); g.moveTo(a * 4, e * 85); g.lineTo(a * 3.6, e * 85); } }); line(RED, 0.17, () => seg(-6.2, e * 89, 6.2, e * 89)); }
    // adverts under the ice between the blue lines, pale enough not to hide a puck
    if (!pond) { const A = root.HockeyAds; g.save(); g.globalAlpha = 0.36; for (const [x, y, k] of [[-29, -9, 0], [29, -9, 5], [-29, 9, 11], [29, 9, 6]]) g.drawImage(A.picture(k, cr, 600, 112), x - 8.6, y - 1.6, 17.2, 3.2); g.restore(); }
    // centre circle with the home club's name painted in it
    line(BLUE, 0.17, () => ring(0, 0, 15)); if (!pond) this.emblem(g); else dot(0, 0);
    // the ice above the paint: resurfacer lanes, grain, a day's worth of blades
    for (let i = -6; i <= 6; i++) { g.fillStyle = i % 2 ? 'rgba(120,152,178,.028)' : 'rgba(255,255,255,.07)'; g.fillRect(i * 6.6 - 3.3, -H, 6.6, H * 2); }
    { const n = 160, t = cv(n, n), tg = t.getContext('2d'), im = tg.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = rnd() < 0.5 ? 255 : 120; im.data[i * 4] = v; im.data[i * 4 + 1] = v + (v < 200 ? 24 : 0); im.data[i * 4 + 2] = v + (v < 200 ? 44 : 0); im.data[i * 4 + 3] = rnd() * 17; } tg.putImageData(im, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(0, 0, c.width, c.height); g.restore(); }
    g.lineCap = 'round'; for (let i = 0; i < 3400; i++) { const wear = rnd() < 0.45, e = rnd() < 0.5 ? -1 : 1, x = wear ? (rnd() - 0.5) * 56 : (rnd() - 0.5) * 84, y = wear ? e * (55 + rnd() * 36) : (rnd() - 0.5) * 198, r = 4 + rnd() * rnd() * 46, a = rnd() * TAU, l = Math.min(0.9, (2 + rnd() * 9) / r); g.strokeStyle = rnd() < 0.52 ? `rgba(255,255,255,${0.12 + rnd() * 0.3})` : `rgba(96,130,156,${0.05 + rnd() * 0.12})`; g.lineWidth = 0.04 + rnd() * 0.07; g.beginPath(); g.arc(x, y, r, a, a + l); g.stroke(); }
    for (let i = 0; i < 300; i++) { const [x, y] = edge(rnd(), -0.3 - rnd() * rnd() * 5), r = 0.8 + rnd() * 2.4, s2 = g.createRadialGradient(x, y, 0, x, y, r); s2.addColorStop(0, `rgba(255,255,255,${0.1 + rnd() * 0.3})`); s2.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s2; g.fillRect(x - r, y - r, r * 2, r * 2); } // snow pushed to the boards
    // the hall's lamps in the wet surface, and the boards mirrored along the edge
    if (!pond) for (const x of [-24, 0, 24]) for (let y = -78; y <= 78; y += 26) { g.save(); g.translate(x + (rnd() - 0.5) * 2, y); g.scale(1, 1.9); const s3 = g.createRadialGradient(0, 0, 0.4, 0, 0, 7.5); s3.addColorStop(0, 'rgba(255,255,255,.55)'); s3.addColorStop(0.3, 'rgba(255,255,255,.2)'); s3.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s3; g.fillRect(-8, -8, 16, 16); g.restore(); }
    for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(52,82,108,.013)'; g.lineWidth = (0.5 + i * i * 0.03) * 2; shape(0); g.stroke(); }
    g.strokeStyle = 'rgba(228,189,47,.13)'; g.lineWidth = 2.4; shape(0); g.stroke(); g.strokeStyle = 'rgba(24,42,60,.26)'; g.lineWidth = 0.6; shape(0); g.stroke();
    g.restore();
    // the far seats fall away into the dark of the hall
    { const D = '18,22,27', fade = (x0, y0, x1, y1, X, Y, w, h) => { const f = g.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, `rgba(${D},1)`); f.addColorStop(0.35, `rgba(${D},.62)`); f.addColorStop(1, `rgba(${D},0)`); g.fillStyle = f; g.fillRect(X, Y, w, h); }; for (const e of [1, -1]) fade(0, e * H, 0, e * (H - 12), -W, e > 0 ? H - 12 : -H, W * 2, 12); for (const e of [1, -1]) fade(e * W, 0, e * (W - 4.5), 0, e > 0 ? W - 4.5 : -W, -H, 4.5, H * 2); }
    // light catching the glass
    g.save(); g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const t0 = rnd(), n = 2 + Math.floor(rnd() * 6); g.strokeStyle = `rgba(255,255,255,${0.25 + rnd() * 0.5})`; g.lineWidth = 0.1; g.beginPath(); for (let j = 0; j <= n; j++) { const [x, y] = edge(t0 + j * 0.0016, 1.84); j ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } g.restore();
  }
  // the home club's name in the centre circle, in a design of our own, or the picture the person has loaded for it (logos.js)
  emblem(g) {
      const cr = this.crest, FONT = '"Sofia Sans Extra Condensed",sans-serif'; if (!cr || !cr.name) return; const own = root.HockeyLogos && root.HockeyLogos.of(cr);
      g.fillStyle = '#f3f8fb'; g.beginPath(); g.arc(0, 0, 11.6, 0, TAU); g.fill(); if (own) { g.save(); g.globalAlpha = 0.95; g.imageSmoothingQuality = 'high'; root.HockeyLogos.round(g, own, 0, 0, 11.2); g.restore(); return; } const pale = root.HockeyOffice && root.HockeyOffice.lum(cr.trim) > 0.9, bar = pale ? cr.color : cr.trim, T = cr.name.toUpperCase();
      g.save(); g.globalAlpha = 0.9; g.beginPath(); g.arc(0, 0, 11.2, 0, TAU); g.arc(0, 0, 10.5, 0, TAU, true); g.fillStyle = cr.color; g.fill(); g.beginPath(); g.arc(0, 0, 10.2, 0, TAU); g.arc(0, 0, 9.85, 0, TAU, true); g.fillStyle = bar; g.fill();
      g.beginPath(); g.arc(0, 0, 9.4, 0, TAU); g.clip(); g.fillStyle = bar; g.fillRect(-10, -5.3, 20, 0.7); g.fillRect(-10, 4.6, 20, 0.7); g.fillStyle = cr.color; g.fillRect(-10, -4.3, 20, 8.6); g.fillStyle = '#ffffff'; g.font = '800 8.4px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.scale(Math.min(1.05, 16.4 / g.measureText(T).width), 1); g.fillText(T, 0, 0.45); g.restore();
  }
  // the home club's crest and both kits; repaints only when they change
  dress(home, teams) { const k = home.name + home.color + teams[0].short + teams[1].short + (home.place && home.place.rink < 2 ? 'pond' : '') + (root.HockeyLogos ? root.HockeyLogos.stamp(home) : ''); this.kits = teams.map(t => t.kit); for (const T of teams) for (const q of Object.keys(this.sprites)) if (q.startsWith(T.short)) delete this.sprites[q]; this.crest = home; if (k !== this.crestKey) { this.crestKey = k; if (this.ice) this.paintIce(); } }
  zamboni() { this.mg.save(); this.mg.setTransform(1, 0, 0, 1, 0, 0); this.mg.clearRect(0, 0, this.marks.width, this.marks.height); this.mg.restore(); }

  // ---------- things painted once per team ----------
  part(key, w, h, u, fn) { let c = this.sprites[key]; if (c) return c; c = cv(w * u, h * u); const g = c.getContext('2d'); g.setTransform(u, 0, 0, u, w * u / 2, h * u / 2); g.lineJoin = g.lineCap = 'round'; fn(g); return this.sprites[key] = c; }
  yoke(K) { return K.zebra ? K.body : root.HockeyBody.seams(K).yoke; }
  // Every player picks his own stick and tapes it his own way, always the same. The jobs are taken from pictures of real ones: 0 black from heel to toe, 1 one white strip along the middle,
  // 2 white round the toe and a strip marked out behind it, 3 white all over and full of puck marks, 4 black round the toe with loose turns across it, 5 white round the toe and a white strip behind it, 6 clean white
  gear(p) { const n = p.a.num, K = p.T.def.kit, s = String(p.a.name || ''); let h = n * 31 + 7; for (let i = 0; i < s.length; i++) h = h * 33 + s.charCodeAt(i) & 0xfffffff; const job = [0, 1, 2, 3, 4, 5, 0, 4, 1, 6, 5][(h >> 3) % 11]; return { job, tape: job === 3 || job === 6 ? '#f1f3f4' : '#0c0e11', shaft: n % 4 === 1 ? '#e9ecee' : '#1a1d22', brand: n % 2 ? K.trim : '#c9d2d9' }; }
  // the catching glove, open towards the shooter: cuff, thumb, fingers, and the laced pocket between them. y points away from the body
  trapper(p) {
    const K = p.T.def.kit, A = K.white ? K.trim : K.body; return this.part(p.T.def.short + 'trap', 1.6, 1.6, 64, g => {
      const mit = () => { g.beginPath(); g.moveTo(-0.42, -0.3); g.bezierCurveTo(-0.1, -0.52, 0.34, -0.5, 0.52, -0.3); g.bezierCurveTo(0.66, -0.1, 0.66, 0.24, 0.5, 0.44); g.bezierCurveTo(0.3, 0.64, -0.12, 0.62, -0.38, 0.36); g.closePath(); };
      g.lineWidth = 0.12; g.strokeStyle = 'rgba(14,20,30,.6)'; mit(); g.stroke(); rr(g, -0.62, -0.32, 0.36, 0.66, 0.1); g.stroke(); g.fillStyle = '#f4f7f9'; g.fill(); g.fillStyle = A; g.fillRect(-0.5, -0.31, 0.09, 0.64); mit(); g.fillStyle = A; g.fill(); g.save(); mit(); g.clip(); g.fillStyle = '#f4f7f9'; g.beginPath(); g.ellipse(-0.24, 0.02, 0.2, 0.6, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(12,16,22,.82)'; g.beginPath(); g.ellipse(0.2, 0.05, 0.3, 0.3, 0.2, 0, TAU); g.fill(); g.strokeStyle = 'rgba(244,247,249,.85)'; g.lineWidth = 0.035; g.beginPath(); for (const o of [-0.16, -0.03, 0.1, 0.23]) { g.moveTo(-0.06, o - 0.05); g.lineTo(0.5, o + 0.08); g.moveTo(0.04 + o * 0.8 + 0.1, -0.28); g.lineTo(0.06 + o * 0.8 + 0.1, 0.36); } g.stroke(); g.restore(); mit(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 0.03; g.stroke();
    });
  }

  // ---------- the officials ----------
  // Two linesmen on the blue lines and two referees, one deep at each end. They are only drawn: the engine knows nothing of them, so nothing can hit
  // them. They keep to the boards, out of the way of play, and a linesman drops the puck (drops, see HockeyBody.dropping()): always from the right, as in the window.
  men(M, dt) {
    // every way of drawing comes by here once a frame, so this is where the ice is painted for the end it is seen from
    const turned = !!root.HockeyTurn && root.HockeyTurn.is(M); if (turned !== !!this.turned) { this.turned = turned; this.paintIce(); }
    if (!this.crew) { const kit = arm => ({ body: '#f4f6f7', dark: '#16191d', trim: '#16191d', light: '#16191d', num: '#16191d', pants: '#17191e', sock: '#17191e', helmet: '#17191e', glove: '#d9a98a', white: 1, zebra: 1, arm }); this.crew = [[0, 1], [0, -1], [1, 1], [1, -1]].map(([ref, e], i) => ({ pos: 'O', ref, e, T: { has: true, sk: [], def: { short: ref ? 'REF' : 'LIN', kit: kit(ref ? '#f07a1c' : '') } }, a: { left: i % 2 === 0, num: 0, name: '' }, x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, face: 0, hip: 0, stride: i, pushing: 0, brake: 0, stun: 0, wind: 0, rush: 0, role: '', seed: i * 2.3, bk: false, clip: null, one: null, fresh: 1 })); }
    // a penalty shot: the referee nearer to it comes out towards the man who was brought down and points to centre ice
    const pk = M.puck, fo = M.state === 'faceoff' && M.fo, free = M.free && M.state === 'dead' && !M.phase; if (!free) this.says = null; else if (!this.says) { const R = this.crew.filter(o => o.ref), o = R.reduce((a, b) => hyp(a.x - pk.x, a.y - pk.y) < hyp(b.x - pk.x, b.y - pk.y) ? a : b), l = hyp(pk.x, pk.y) || 1, x = pk.x * (1 - 9 / l) + (o.x < pk.x ? -7 : 7), y = pk.y * (1 - 9 / l), m = Math.min(1, 20 / (hyp(x - o.x, y - o.y) || 1)); this.says = { o, x: lerp(o.x, x, m), y: lerp(o.y, y, m) }; }
    const caller = this.caller(M);
    for (const o of this.crew) {
      const e = o.e, far = pk.y * e; let x, y; if (o.ref) { x = -e * 38; y = e * (far > 8 ? 81 : clamp(far + 42, 12, 74)); if (hyp(pk.x - x, pk.y - y) < 17) y = e * (pk.y * e > 74 ? 60 : 88); }
      else { const low = e < 0 === !turned ? 17.5 : 12.5; /* clear of where they go over the boards, and of the door of the penalty box */ x = e * 39.6; y = e * (far > 14 ? 23 : clamp(far + 16, low, 23)); if (hyp(pk.x - x, pk.y - y) < 11) { if (!o.aside) o.aside = pk.y * e > y * e ? -9 : 9; y += e * o.aside; /* the same way for as long as it is there */ } else o.aside = 0; if (fo && (fo[1] * e > 0 || fo[1] === 0 && e > 0)) { x = fo[0] + root.HockeyBody.DROP.from; y = fo[1]; o.drops = true; o.a.left = true; /* he holds it out with the hand on the side of the camera behind the person */ } else o.drops = o.drops && !fo && !!root.HockeyBody.dropping(M); }
      o.point = free && this.says.o === o; if (o.point) { ({ x, y } = this.says); o.to = Math.atan2(-o.y, -o.x); } o.calls = caller === o; if (o.calls) [x, y] = this.within(x, y, M, 20); const b = board(x, y); if (b.d < 2.4) { x += b.nx * (2.4 - b.d); y += b.ny * (2.4 - b.d); } if (o.fresh || fo && !o.fo) { o.x = x; o.y = y; o.vx = o.vy = 0; o.fresh = 0; o.face = o.hip = Math.atan2(pk.y - y, pk.x - x); this.rigs.delete(o); this.feet.delete(o); } o.fo = !!fo; if (!(dt > 0)) continue;
      // skates there without hurry, faster the further behind he is, and steps round the players
      const dx = x - o.x, dy = y - o.y, d = hyp(dx, dy) || 1, rest = d < (o.still && !o.calls ? 5 : 1.2); o.still = rest; let v = rest ? 0 : o.calls ? Math.min(d * 3, 28) : Math.min(d * 1.5, 23), wx = dx / d * v, wy = dy / d * v; for (const p of M.players) { const ax = o.x - p.x, ay = o.y - p.y, l = hyp(ax, ay) || 1; if (l < 6) { wx += ax / l * (6 - l) * 5; wy += ay / l * (6 - l) * 5; } } const ac = (o.calls ? 40 : 20) * dt, ux = clamp(wx - o.vx, -ac, ac), uy = clamp(wy - o.vy, -ac, ac); o.vx += ux; o.vy += uy; o.x += o.vx * dt; o.y += o.vy * dt; const k = 1 - Math.exp(-dt * 8); o.ax += (ux / dt - o.ax) * k; o.ay += (uy / dt - o.ay) * k;
      const c = board(o.x, o.y); if (c.d < 1.6) { o.x += c.nx * (1.6 - c.d); o.y += c.ny * (1.6 - c.d); } const s = hyp(o.vx, o.vy), look = o.point ? Math.atan2(-o.y, -o.x) : Math.atan2(pk.y - o.y, pk.x - o.x), va = Math.atan2(o.vy, o.vx); o.bk = s > 2.5 && Math.abs(angDiff(look, va)) > 1.9; const push = !rest && s > 1.5 ? clamp(v / 14, 0.3, 0.9) : 0; o.pushing += (push - o.pushing) * (1 - Math.exp(-dt * 6)); o.stride += dt * 8 * Math.min(1, o.pushing * 2);
      const hip = s > 2.5 ? (o.bk ? va + Math.PI : va) : look; o.hip += clamp(angDiff(hip, o.hip), -5 * dt, 5 * dt); const f = o.hip + clamp(angDiff(look, o.hip), -1, 1); o.face += clamp(angDiff(f, o.face), -6 * dt, 6 * dt);
    }
    if (M.pucks) return M.players; /* nobody referees target practice */ return this.crew.concat(M.players); // drawn first, so they never hide a player
  }
  // Who has his arm up while a penalty is delayed: of the two referees the nearer one of those in the picture. They keep to the boards, so half of the time neither is in it: then the one who has the shorter way comes in from them until he is
  caller(M) {
    const D = M.state === 'play' && M.delayed; if (!D) return this.arm = null; if (this.arm && this.crew.includes(this.arm)) return this.arm;
    const pk = M.puck, off = o => { const [x, y] = this.within(o.x, o.y, M); return hyp(x - o.x, y - o.y); }, R = this.crew.filter(o => o.ref).map(o => ({ o, d: off(o) * 1000 + hyp(o.x - pk.x, o.y - pk.y) })); return this.arm = R[0].d < R[1].d ? R[0].o : R[1].o;
  }
  // (x, y), or the first place on the way from there to the middle of the picture where he is seen from his skates to his raised hand, clear of the scoreboard, and by so many pixels more; never nearer to the puck than out of its way
  within(x, y, M, more = 0) {
    if (!this.cam) return [x, y]; /* nobody looks: a test without a camera */ const pk = M.puck, seen = () => { const [a, b] = this.toScreen(x, y, 0), c = this.toScreen(x, y, 13)[1]; return a > 24 + more && a < this.w - 24 - more && b < this.h - 16 - more && c > more / 2 + (Math.abs(a - this.w / 2) < 150 ? this.padT + 34 : this.w > 560 ? 50 : this.padT); }; // under the strip, beside it, or beside all of it on a wide screen
    for (let i = 0; i < 60 && !seen(); i++) { const dx = this.cam.x - x, dy = this.cam.y - y, l = hyp(dx, dy) || 1; if (l < 2 || hyp(pk.x - x, pk.y - y) < 14) break; x += dx / l; y += dy / l; } return [x, y];
  }

  // ---------- one frame ----------
  camera(M, dt, snap) {
    const p = M.puck, dir = M.user === 1 ? -1 : 1, zk = this.k * this.zoom, vy = this.h / zk / 2; let ty = p.y + clamp(p.vy * 0.25, -9, 9) * 0.6 + (this.padT - this.padB) / this.k / 2 + (M.user >= 0 ? dir * clamp((p.y * dir - 4) * 0.55, 0, 14) : 0); const top = this.padT / this.k, bot = this.padB / this.k;
    const lim0 = -RINK.H - 3 - bot + vy, lim1 = RINK.H + 3 + top - vy; ty = lim0 > lim1 ? (top - bot) / 2 : clamp(ty, lim0, lim1);
    const vx = this.w / zk / 2, lx = Math.max(0, RINK.W + 6 - vx), tx = clamp(p.x * Math.min(1, 0.42 + (this.zoom - 1) * 1.1), -lx, lx), k = snap ? 1 : 1 - Math.exp(-dt * (3.4 + (this.zoom - 1) * 4));
    this.cam.x = lerp(this.cam.x, tx, k); this.cam.y = lerp(this.cam.y, ty, k);
  }

  event(e, M) {
    if (e.k === 'boards' && e.v > 40) this.shake = Math.min(1, e.v / 130); if (e.k === 'hit') { this.shake = e.big ? 1.3 : 0.6; this.burst(e.x, e.y, 0, 0, e.big ? 20 : 9, e.big ? 13 : 9); if (e.big) this.burst(e.x + Math.cos(e.a) * 3, e.y + Math.sin(e.a) * 3, Math.cos(e.a) * 9, Math.sin(e.a) * 9, 12, 7); }
    if ((e.k === 'shot' || e.k === 'dump') && e.slap) { this.burst(e.x, e.y, 0, 0, 12, 13); this.shake = Math.max(this.shake, 0.4); } if (e.k === 'dump' && e.firm) this.burst(e.x, e.y, 0, 0, 7, 9); if (e.k === 'rim') this.burst(e.x, e.y, 0, 0, 5, 7); if (e.k === 'block') { this.burst(e.x, e.y, 0, 0, e.hard ? 9 : 5, 9); if (e.hard) this.shake = 0.5; } if (e.k === 'shot' && e.one) this.burst(e.x, e.y, 0, 0, 9, 9); if (e.k === 'goal') { const i = e.team ? 0 : 1; this.lamp[i] = 3.4; this.dent[i] = [e.x, e.g.z]; this.bulge[i] = 1; this.shake = 0.5; if (e.g.z > 2.5) this.bottle[i] = { x: 0, y: 1.1, z: 4.2, vx: (Math.random() - 0.5) * 9, vy: 7 + Math.random() * 6, vz: 13 + Math.random() * 6, a: 0, va: 9 + Math.random() * 9 }; }
    if (e.k === 'twine') { const i = e.y > 0 ? 1 : 0; this.dent[i] = [e.x, e.z]; this.bulge[i] = Math.max(this.bulge[i], clamp(e.v / 70, 0.3, 1)); }
    if (e.k === 'post') { const k = Math.min(1, e.v / 100); this.burst(e.x, e.y, 0, 0, Math.round(7 * k), 11); this.shake = Math.max(this.shake, 0.6 * k); if (k > 0.3) this.ring = { x: e.x, y: e.y, z: e.z, t: 0 }; }
    if (e.k === 'save') this.burst(e.x, e.y, 0, 0, 6, 8); if (e.k === 'setup') { this.trail.length = 0; this.feet.clear(); this.rigs.clear(); this.parts.length = 0; this.bottle = [null, null]; this.bulge = [0, 0]; } if (e.k === 'period') this.zamboni();
  }
  burst(x, y, vx, vy, n, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = Math.random() * sp; this.parts.push({ x, y, vx: vx + Math.cos(a) * s, vy: vy + Math.sin(a) * s, t: 0, l: 0.25 + Math.random() * 0.35, r: 0.18 + Math.random() * 0.3 }); } }

  draw(M, dt, fr, ui) {
    const g = this.g, k = this.k * this.d * this.zoom, W = RINK.W + PADX, H = RINK.H + PADY, pk = root.HockeyBody.shown(M, BODY * 1.08), men = this.men(M, dt); this.time = (this.time || 0) + dt;
    this.shake = Math.max(0, this.shake - dt * 5); const jx = (Math.random() - 0.5) * this.shake * 0.5, jy = (Math.random() - 0.5) * this.shake * 0.5;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#12161b'; g.fillRect(0, 0, this.el.width, this.el.height);
    const base = () => g.setTransform(k, 0, 0, -k, this.el.width / 2 - (this.cam.x + jx) * k, this.el.height / 2 + (this.cam.y + jy) * k);
    const layer = c => { g.setTransform(k / this.q, 0, 0, k / this.q, this.el.width / 2 - (this.cam.x + jx + W) * k, this.el.height / 2 + (this.cam.y + jy - H) * k); g.drawImage(c, 0, 0); };
    layer(this.ice); layer(this.marks); base();
    for (let i = 0; i < 2; i++) if (this.lamp[i] > 0) { this.lamp[i] -= dt; const y = i ? 89 : -89, a = 0.22 + 0.16 * Math.sin(this.time * 14); const s = g.createRadialGradient(0, y + sgn(y) * 10, 0, 0, y, 42); s.addColorStop(0, `rgba(232,38,48,${a * 1.7})`); s.addColorStop(1, 'rgba(232,38,48,0)'); g.fillStyle = s; g.fillRect(-W, y - 45, W * 2, 90); }

    this.rings(M, ui); if (this.tactics) this.plan(M);
    // soft shadows: the hall has many lamps, so each man throws several faint ones and a darker one right under him
    for (const p of men) { const G = p.pos === 'G', q = G ? null : this.rig(p, M, dt), r = G ? 4.2 : 3.7 + q.kn * 0.5, ux = q ? q.ux * 0.6 : 0, uy = q ? q.uy * 0.6 : 0; g.drawImage(this.shadow(), p.x + ux - r, p.y + uy - r, r * 2, r * 2); }
    if (dt > 0) for (const p of men) this.skates(p, dt); this.bottles(dt);
    // from the back of the picture to the front: men behind a net, the net with the puck in it, everybody else
    const deep = p => Math.abs(p.y) > 91 && Math.abs(p.x) < 7, flat = pk.z < 0.5; this.snow(dt); if (!pk.hidden && !pk.inNet && flat && deep(pk)) this.drawPuck(pk, dt); for (const p of men) if (deep(p)) this.player(p, M, fr);
    this.net(0, dt, false); this.net(1, dt, false); if (!pk.hidden && pk.inNet) this.drawPuck(pk, dt); this.net(0, dt, true); this.net(1, dt, true);
    if (!pk.hidden && !pk.inNet && flat && !deep(pk)) this.drawPuck(pk, dt); for (const p of men.filter(p => !deep(p)).sort((a, b) => b.y - a.y + (a.pos === 'O' ? -4 : 0) + (b.pos === 'O' ? 4 : 0))) this.player(p, M, fr);
    if (!pk.hidden && !pk.inNet && !flat) this.drawPuck(pk, dt); this.marksman(dt);
    if (this.tactics) this.labels(M);
  }

  shadow() { if (this.sh) return this.sh; const c = this.sh = cv(128, 128), g = c.getContext('2d'), blob = (x, y, r, a) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(24,46,68,${a})`); s.addColorStop(0.45, `rgba(24,46,68,${a * 0.5})`); s.addColorStop(1, 'rgba(24,46,68,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 128); }; blob(64, 64, 42, 0.42); for (const [x, y] of [[78, 80], [48, 78], [80, 50], [50, 50]]) blob(x, y, 44, 0.13); blob(74, 78, 40, 0.16); return c; }

  skates(p, dt) {
    const s = hyp(p.vx, p.vy), m = this.mg, a = s > 1 ? Math.atan2(p.vy, p.vx) : p.face, nx = -Math.sin(a), ny = Math.cos(a), ph = Math.sin(p.stride), q = this.rigs.get(p), F = q ? q.ft.map(f => [p.x + f[0], p.y + f[1]]) : [[p.x + nx * 0.6, p.y + ny * 0.6], [p.x - nx * 0.6, p.y - ny * 0.6]], L = this.feet.get(p);
    if (q && q.kn > 0.6 && dt > 0) { const kx = p.x + q.kx[0], ky = p.y + q.kx[1]; if (q.lk && s > 1) { m.strokeStyle = 'rgba(255,255,255,.22)'; m.lineWidth = 0.8; m.beginPath(); m.moveTo(...q.lk); m.lineTo(kx, ky); m.stroke(); } else if (!q.lk) this.burst(kx, ky, p.vx * 0.5, p.vy * 0.5, 7, 6); q.lk = [kx, ky]; } else if (q) q.lk = null;
    if (L && s > 3 && hyp(L[0][0] - F[0][0], L[0][1] - F[0][1]) < 3) {
      if (p.brake > 0.25) { m.strokeStyle = `rgba(255,255,255,${0.2 * p.brake})`; m.lineWidth = 0.8; for (let i = 0; i < 2; i++) { m.beginPath(); m.moveTo(...L[i]); m.lineTo(...F[i]); m.stroke(); } m.strokeStyle = `rgba(92,124,150,${0.2 * p.brake})`; m.lineWidth = 0.1; for (let i = 0; i < 2; i++) for (const o of [-0.38, 0.38]) { m.beginPath(); m.moveTo(L[i][0] + nx * o, L[i][1] + ny * o); m.lineTo(F[i][0] + nx * o, F[i][1] + ny * o); m.stroke(); }
        // the spray leaves the blades in the direction of travel
        // from both skates, up to his waist when it was a hard one; every other one is a puff of fine snow, which hangs there a little (big), only drawn as one in 3D
        const n = Math.min(9, s * 0.34) * p.brake; for (let i = 0; i < n; i++) { const q = (Math.random() - 0.5) * 1.1, v = s * (0.75 + Math.random() * 0.9), f = F[i % 2], big = i % 2 === 0; this.parts.push({ x: f[0] + nx * q * 1.2 + p.vx / s * 0.4, y: f[1] + ny * q * 1.2 + p.vy / s * 0.4, vx: Math.cos(a + q * 0.8) * v * (big ? 0.55 : 1), vy: Math.sin(a + q * 0.8) * v * (big ? 0.55 : 1), t: 0, l: (big ? 0.4 : 0.22) + Math.random() * 0.42, r: 0.08 + Math.random() * 0.24, h: (0.6 + Math.random() ** 1.5 * 3) * Math.min(1, s / 18), big }); }
      } else for (let i = 0; i < 2; i++) { if (q && q.ft && q.ft[i][3] > 0.05) continue; const w = i ? -ph : ph, push = Math.max(0, w) * p.pushing; m.strokeStyle = `rgba(88,122,148,${0.1 + push * 0.2})`; m.lineWidth = 0.09; m.beginPath(); m.moveTo(...L[i]); m.lineTo(...F[i]); m.stroke(); m.strokeStyle = `rgba(255,255,255,${0.22 + push * 0.3})`; m.lineWidth = 0.1 + push * 0.12; m.beginPath(); m.moveTo(L[i][0] + 0.09, L[i][1] + 0.09); m.lineTo(F[i][0] + 0.09, F[i][1] + 0.09); m.stroke(); }
    }
    this.feet.set(p, F);
  }

  // moves the loose snow and hands each flake over to be drawn
  drift(dt, each) {
    const P = this.parts; for (let i = P.length - 1; i >= 0; i--) { const q = P[i]; q.t += dt; if (q.t > q.l) { P[i] = P[P.length - 1]; P.pop(); continue; } const f = Math.exp(-3.4 * dt); q.vx *= f; q.vy *= f; q.x += q.vx * dt; q.y += q.vy * dt; const b = board(q.x, q.y); if (b.d < 0) { q.x += b.nx * -b.d; q.y += b.ny * -b.d; q.vx *= 0.2; q.vy *= 0.2; } each(q); }
    if (P.length > 520) P.splice(0, P.length - 520);
  }
  snow(dt) {
    const g = this.g; this.drift(dt, q => { const u = q.t / q.l, r = q.r * (0.7 + u * 1.5), a = 1 - u; g.fillStyle = `rgba(120,152,178,${a * 0.3})`; g.beginPath(); g.arc(q.x + 0.1, q.y - 0.14, r * 0.8, 0, TAU); g.fill(); g.fillStyle = `rgba(255,255,255,${a * 0.85})`; g.beginPath(); g.arc(q.x, q.y, r * 0.72, 0, TAU); g.fill(); });
  }

  drawPuck(p, dt) { // as HockeyBody.shown() says where it is
    const g = this.g, v = hyp(p.vx, p.vy), T = this.trail, z = p.z, [x, y] = this.up(p.x, p.y, z); if (dt > 0) T.push([x, y]); const hot = p.shot && v > 100; while (T.length > (hot ? 13 : 9)) T.shift();
    if (!p.c && v > 42 && T.length > 2) { // one tapering streak, thin and faint where it began
      const n = T.length, A = [], B = [], wd = hot ? 0.44 : 0.33; for (let i = 0; i < n; i++) { const a = T[Math.max(0, i - 1)], b = T[Math.min(n - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, w = wd * i / (n - 1), nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w; A.push([T[i][0] + nx, T[i][1] + ny]); B.unshift([T[i][0] - nx, T[i][1] - ny]); }
      const f = g.createLinearGradient(...T[0], ...T[n - 1]); f.addColorStop(0, 'rgba(24,30,38,0)'); f.addColorStop(1, `rgba(24,30,38,${hot ? 0.5 : 0.32})`); g.fillStyle = f; g.beginPath(); for (const q of A.concat(B)) g.lineTo(...q); g.closePath(); g.fill();
    }
    // its shadow stays on the ice, wider and fainter the higher it flies, so the gap between the two tells how high it is
    const sr = 0.58 + z * 0.07; g.fillStyle = `rgba(22,42,62,${0.42 / (1 + z * 0.22)})`; g.beginPath(); g.ellipse(p.x + 0.12 + z * 0.1, p.y - 0.16 - z * 0.14, sr, sr, 0, 0, TAU); g.fill();
    // a flat disc with an edge. Off a stick or a skate it wobbles, and the picture of it narrows as it tips up
    const r = 0.55 * (1 + z * 0.02) * (p.big || 1), w = p.wob || 0, sp = p.spin * 0.6, sq = 1 - 0.72 * w * Math.abs(Math.sin(p.spin * 1.7 + this.time * 9)), a = sp * 0.35, e = 0.13 + (1 - sq) * 0.2, ex = -Math.sin(a) * e, ey = Math.cos(a) * e, st = v > 55 && !p.c ? Math.min(0.5, v * 0.0035) : 0;
    if (st) { g.strokeStyle = 'rgba(12,14,17,.45)'; g.lineWidth = r * 1.7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - p.vx / v * st * 2.4, y - p.vy / v * st * 2.4); g.stroke(); }
    g.fillStyle = '#07080a'; g.beginPath(); g.ellipse(x - ex * 0.5, y - ey * 0.5, r, r * sq, a, 0, TAU); g.ellipse(x + ex * 0.5, y + ey * 0.5, r, r * sq, a, 0, TAU); g.fill(); g.fillStyle = '#23272c'; g.beginPath(); g.ellipse(x + ex * 0.5, y + ey * 0.5, r * 0.86, r * 0.86 * sq, a, 0, TAU); g.fill();
    g.save(); g.translate(x + ex * 0.5, y + ey * 0.5); g.rotate(a); g.scale(1, sq); g.rotate(sp); g.strokeStyle = 'rgba(214,222,228,.5)'; g.lineWidth = 0.09; g.beginPath(); g.arc(0, 0, r * 0.48, 0.3, 2.4); g.stroke(); g.restore(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 0.06; g.beginPath(); g.ellipse(x + ex * 0.5, y + ey * 0.5, r * 0.84, r * 0.84 * sq, a, 1.2, 2.6); g.stroke();
  }
  // where the person aimed in the net, and the flash of a puck on the iron
  marksman(dt) {
    const g = this.g; for (const f of this.fx) if (f.z !== undefined) { const u = f.t / 0.32, [x, y] = this.up(f.x, f.y, f.z), r = 0.75 + (1 - u) * 0.9; g.globalAlpha = Math.min(1, 1.6 * (1 - u)); g.strokeStyle = '#fff'; g.lineWidth = 0.42; for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(x, y, r, 0, TAU); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * r * 0.55, y + b * r * 0.55); g.lineTo(x + a * r * 1.5, y + b * r * 1.5); } g.stroke(); g.strokeStyle = '#d0202e'; g.lineWidth = 0.2; } g.globalAlpha = 1; }
    this.spark(dt, (x, y, z) => [...this.up(x, y, z), 1], '255,236,190', 0.2);
  }
  // the flash of a puck on the iron, for every camera: at() goes from the rink to the picture, and says how large a foot is there
  // swift: in replays it is not slowed down as far as the rest, or it would hang there
  spark(dt, at, col, w) {
    const q = this.ring; if (!q) return; if ((q.t += dt * (this.swift || 1)) >= 0.22) { this.ring = null; return; } const g = this.g, [x, y, k] = at(q.x, q.y, q.z), u = 1 - q.t / 0.22;
    g.strokeStyle = `rgba(${col},${u})`; g.lineWidth = w; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, r = (0.5 + (1 - u) * 2) * k; g.moveTo(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke();
  }

  // Has the person's team just won the puck, from the others, loose, at a faceoff or behind its own dump? 1 at that moment, 0 from WON seconds later, and 0 for a pass that has
  // arrived. By the clock of the match, but kept here, never in the match. To be asked every frame, also while play is stopped: then it forgets who had the puck last
  won(M) {
    const T = M.teams[M.user], { c, pass } = M.puck, W = this.wins && this.wins.M === M ? this.wins : this.wins = { M, c: null, to: null, t: -9 }; if (M.state !== 'play') { W.c = W.to = null; return 0; }
    if (!c) W.to = pass && !pass.fo && pass.to || null; else if (c !== W.c) { if (c.team === T.id && !(W.c && W.c.team === T.id && W.to && c.viaPass)) W.t = M.t; W.c = c; W.to = null; }
    return c && c.team === T.id ? clamp(1 - (M.t - W.t) / WON, 0, 1) : 0;
  }

  rings(M, ui) {
    const g = this.g, u = M.user; if (u < 0 || !ui) return; const T = M.teams[u], c = M.puck.c, live = M.state === 'play';
    const ring = (p, r, w, col, a = 1, from = 0, to = TAU) => { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(p.x, p.y, r, from, to); g.stroke(); g.globalAlpha = 1; };
    const spent = (this.worn = this.worn || new root.HockeyTired.Rings()).look(M, T), own = new Map(spent.map(q => [q.p, q.k]));
    if (live) for (const p of T.sk) if (p !== c) ring(p, 2.9, 0.16, T.def.color, (T.has ? 0.5 : 0.22) * (1 - (own.get(p) || 0)));
    for (const { p, k, red } of spent) { const his = this.hot && p.T === T && p.a.id === this.hot; ring(p, his ? 3.3 : 3, his ? 0.25 : 0.5, `rgb(${Math.round(lerp(255, 237, red))},${Math.round(lerp(128, 26, red))},${Math.round(lerp(13, 20, red))})`, 0.9 * k * this.worn.loud); } // whoever is tired, of either team: see marksOf() in view3d.js
    if ((live || M.state === 'faceoff') && this.hot) for (const p of T.sk) if (p !== c && p.a.id === this.hot) for (const r of [2.9, 3.7]) ring(p, r, 0.3, T.def.color, 0.95); // whom the task of the career is about: two rings
    // whoever has it stands in a yellow spot, over the rings of the others: see marksOf() in view3d.js
    const now = this.won(M); if (live && T.sk.includes(c)) { const R = 3.6, far = R + now * now * 13; ring(c, R / 2, R, LIT, 0.4 + 0.6 * Math.min(1, now * 2)); ring(c, R, 0.6, LIT); ring(c, R + 0.42, 0.24, '#111820', 0.9); if (now) { ring(c, far, 0.9, LIT); ring(c, far + 0.57, 0.24, '#111820', 0.9); } }
    // your goalie has the puck: the ring runs out like a clock, and then he covers it
    if (live && c === T.g && c.how !== 'cover') { const left = M.crease(c) ? clamp(1 - (M.t - c.heldT) / root.Hockey.G.hold, 0, 1) : 1; ring(c, 4.2, 0.6, LIT, 0.35); ring(c, 4.62, 0.24, '#111820', 0.9); ring(c, 4.2, 0.6, LIT, 1, Math.PI / 2, Math.PI / 2 + TAU * left); }
    const q = M.queue; if (q) { const x = q.k === 'pass' ? q.to.x : 0, y = q.k === 'pass' ? q.to.y : 89 * T.dir, r = 3.7 + Math.sin(this.time * 16) * 0.5; g.setLineDash([1.1, 0.8]); g.lineWidth = 0.4; g.strokeStyle = '#111820'; g.beginPath(); g.arc(x, y, q.k === 'pass' ? r : r + 1.5, 0, TAU); g.stroke(); g.setLineDash([]); }
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += 1 / 60; if (f.t > 0.32) { this.fx.splice(i, 1); continue; } if (f.z !== undefined) continue; const x = f.p ? f.p.x : f.x, y = f.p ? f.p.y : f.y; g.strokeStyle = `rgba(17,24,32,${1 - f.t / 0.32})`; g.lineWidth = 0.36; g.beginPath(); g.arc(x, y, 2.4 + f.t * 11, 0, TAU); g.stroke(); }
  }

  plan(M) { const g = this.g; g.lineWidth = 0.22; for (const T of M.teams) for (const p of T.sk) { g.strokeStyle = T.def.color; const d = hyp(p.tx - p.x, p.ty - p.y), q = Math.min(1, 14 / (d || 1)), x = p.x + (p.tx - p.x) * q, y = p.y + (p.ty - p.y) * q; if (d < 2) continue; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(x, y); g.stroke(); g.beginPath(); g.arc(x, y, 0.45, 0, TAU); g.stroke(); } }
  labels(M) { const g = this.g, d = this.d; g.setTransform(d, 0, 0, d, 0, 0); g.font = '700 11px "Sofia Sans Extra Condensed",sans-serif'; g.textAlign = 'center'; for (const T of M.teams) for (const p of T.sk) { const [x, y] = this.toScreen(p.x, p.y), t = p.pos + ' ' + (p.role || ''); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.85)'; g.strokeText(t, x, y + 23); g.fillStyle = T.def.dark; g.fillText(t, x, y + 23); } }

  // ---------- the nets ----------
  // Measured off the real thing: a mouth of six feet by four in red pipe, a shallow roof on a bent white bar, a base that runs wider and deeper with
  // its padding laced on, a post up the middle of the back, and white twine. `d` is the depth behind the goal line. Seen by both views.
  cage(i) {
    const b = Math.sin(this.bulge[i] * 9) * this.bulge[i], [ix, iz] = this.dent[i], n = 18, bend = (w, d, m, q) => { const o = []; for (let j = 0; j <= n; j++) { const a = j / n * Math.PI, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.pow(Math.pow(Math.abs(c), m) + Math.pow(s, m), 1 / m); o.push([-c * k * lerp(w, q, s), s * k * d]); } return o; };
    return { roof: bend(3.05, 1.65, 4.5, 2.95), base: bend(3.12, 3.55, 3.4, 3.7), push: (x, z) => b * 1.5 * Math.exp(-(((x - ix) / 1.3) ** 2)) * (0.45 + 0.55 * Math.exp(-(((z - iz) / 1.6) ** 2))) };
  }
  bottles(dt) { for (const b of this.bottle) if (b && b.z > 0) { b.vz -= 32 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z = Math.max(0, b.z + b.vz * dt); b.a += b.va * dt; if (b.z === 0 && b.vz < -6) { b.vz *= -0.35; b.vx *= 0.6; b.vy *= 0.6; b.z = 0.01; } if (89 + b.y > 99) { b.y = 10; b.vy *= -0.3; } } }
  net(i, dt, top) {
    const g = this.g, e = i ? 1 : -1, P = (x, d, z) => this.up(x, e * (89 + d), z), run = L => { L.forEach((p, j) => j ? g.lineTo(...p) : g.moveTo(...p)); }, H = 4; if (!top) this.bulge[i] = Math.max(0, this.bulge[i] - dt * 1.6);
    const C = this.cage(i), R = C.roof, B = C.base, n = R.length - 1, roof = R.map(p => P(p[0], p[1], H)), base = B.map(p => P(p[0], p[1], 0)), pipe = (L, w, c, hi) => { g.beginPath(); run(L); g.strokeStyle = 'rgba(16,24,34,.5)'; g.lineWidth = w + 0.13; g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); if (hi) { g.strokeStyle = hi; g.lineWidth = w * 0.3; g.stroke(); } }; g.lineJoin = g.lineCap = 'round';
    const twine = (a, w) => { g.strokeStyle = `rgba(74,96,114,${a * 0.42})`; g.lineWidth = w * 1.9; g.stroke(); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.stroke(); };
    if (!top) {
      g.beginPath(); run(B.map(p => [p[0] + 0.3, e * (89 + p[1]) - 0.35])); g.closePath(); g.fillStyle = 'rgba(22,42,62,.2)'; g.fill(); g.beginPath(); run(base); g.closePath(); const f = g.createLinearGradient(0, e * 89, 0, e * 92.6); f.addColorStop(0, 'rgba(236,243,247,.9)'); f.addColorStop(1, 'rgba(176,194,207,.9)'); g.fillStyle = f; g.fill(); g.save(); g.clip(); g.beginPath(); for (let x = -8; x < 8; x += 0.62) { g.moveTo(x, e * 89); g.lineTo(x + 3, e * 92.8); g.moveTo(x, e * 89); g.lineTo(x - 3, e * 92.8); } g.strokeStyle = 'rgba(70,94,114,.2)'; g.lineWidth = 0.07; g.stroke(); g.restore(); // the ice inside, with the shadow of the twine on it
      // padding along the foot of it, then the twine hanging from the roof bar down to it, giving way where the puck hits
      pipe(base, 0.46, '#eef2f5', 'rgba(255,255,255,.95)'); g.beginPath(); for (const o of [0, 1, -1]) for (let j = 0; j <= n; j++) { const q = j + o * 2; if (q < 0 || q > n || !o && j % 2) continue; const a = R[j], c = B[q], mx = (a[0] + c[0]) / 2, md = (a[1] + c[1]) / 2, k = C.push(mx, 2), m = P(mx, md + k * 2 + 0.12, 1.75); g.moveTo(...roof[j]); g.quadraticCurveTo(m[0], m[1], base[q][0], base[q][1]); }
      for (const z of [0.9, 1.8, 2.7, 3.4]) for (let j = 0; j <= n; j++) { const t = z / H, x = lerp(B[j][0], R[j][0], t), q = P(x, lerp(B[j][1], R[j][1], t) + C.push(x, z) + 0.06, z); j ? g.lineTo(...q) : g.moveTo(...q); } twine(0.8, 0.055);
      const m = n / 2; pipe([base[m], P(R[m][0], R[m][1], H)], 0.17, '#e6ecf0'); return;
    }
    // roof twine, its white bar, the bottle, and the red pipe in front
    g.beginPath(); for (let x = -2.6; x < 2.7; x += 0.52) { const d = 1.62; g.moveTo(...P(x, 0, H)); g.lineTo(...P(clamp(x + 0.8, -2.8, 2.8), d, H)); g.moveTo(...P(x, 0, H)); g.lineTo(...P(clamp(x - 0.8, -2.8, 2.8), d, H)); } twine(0.85, 0.055); pipe(roof, 0.2, '#f1f5f7');
    const b = this.bottle[i], at = b ? P(b.x, b.y, b.z) : P(0.5, 1.15, H + 0.1); { g.save(); g.translate(...at); g.rotate(b ? b.a : 0.25); g.fillStyle = 'rgba(16,24,34,.45)'; rr(g, -0.24, -0.46, 0.48, 0.92, 0.16); g.fill(); g.fillStyle = '#f7fafb'; rr(g, -0.19, -0.41, 0.38, 0.7, 0.13); g.fill(); g.fillStyle = '#2f7d4a'; rr(g, -0.14, 0.18, 0.28, 0.24, 0.08); g.fill(); g.restore(); }
    for (const x of [-3.05, 3.05]) pipe([P(x, 0, 0), P(x, 0, H)], 0.27, '#c51f2e', 'rgba(255,170,170,.55)'); pipe([P(-3.05, 0, H), P(3.05, 0, H)], 0.3, '#d3273a', 'rgba(255,190,190,.65)');
  }

  // ---------- a player ----------
  rig(p, M, dt) { return root.HockeyBody.pose(this, p, M, dt); }
  // how he is seen from up here (see Painter in body.js)
  lens(x, y, tx, ty) {
    const S = BODY * 1.08, kx = tx / S, ky = ty / S, l = hyp(kx, ky, 1), E = [-kx / l, -ky / l, 1 / l];
    return { g: this.g, s: S, px: S, R: [1, 0, kx], D: [0, 1, ky], E, P: (a, b, z) => [x + (a + kx * z) * S, y + (b + ky * z) * S, S, -(a * E[0] + b * E[1] + z * E[2])], hull: L => this.hull(L), yoke: K => this.yoke(K), gear: p => this.gear(p), part: (...a) => this.part(...a) };
  }

  player(p, M, fr) {
    if (p.pos === 'G') return this.goalie(p, M);
    const q = this.rigs.get(p); if (q) new root.HockeyBody.Painter(this.lens(p.x + p.vx * fr, p.y + p.vy * fr, ...this.tilt(p.x, p.y)), p).player(q);
  }

  // what the goalie is doing, for both views: how far into a save, how low, which pad, how far he reaches. guarding() in engine.js works it out, as it decides what stops the puck
  guard(p, M) {
    const S = root.Hockey.guarding(p, M.t), r = ready(p, M), sad = r.sad; // sad: 0 to 1, on his knees with his head down after a goal against him
    S.dn = Math.max(S.dn, sad > 0.3 ? smooth(clamp((sad - 0.3) / 0.4, 0, 1)) : 0); return Object.assign(S, { reach: S.v ? clamp(Math.abs(S.v.off) / BODY, 0.9, 2.5) : 1, sad, r });
  }
  // outline round a cloud of points, added to the path
  hull(L) {
    const g = this.g, s = L.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = A => { const o = []; for (const p of A) { while (o.length > 1 && (o[o.length - 1][0] - o[o.length - 2][0]) * (p[1] - o[o.length - 2][1]) - (o[o.length - 1][1] - o[o.length - 2][1]) * (p[0] - o[o.length - 2][0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; };
    const h = half(s).concat(half(s.reverse())); if (h.length < 3) return; g.moveTo(h[0][0], h[0][1]); for (let i = 1; i < h.length; i++) g.lineTo(h[i][0], h[i][1]); g.closePath();
  }
  goalie(p, M) {
    const g = this.g, K = p.T.def.kit, hs = p.a.left ? 1 : -1, { v, ex, k, dn, sh, kick, reach, lean: lean0, sad, arm: after = 0 } = this.guard(p, M), [u0, u1] = rot(-p.face, ...this.tilt(p.x, p.y).map(q => q / S)), P = (x, y, z) => [x + u0 * z, y + u1 * z], EDGE = 'rgba(14,20,30,.6)', one = K.white ? K.trim : K.body, two = K.white ? K.two || K.dark : K.trim;
    const lean = clamp(lean0 + lerp(0.6, 0.365, dn) * Math.sin(clamp(after, -0.6, 0.6)), -1, 1); /* his back leans after the puck as his hands go round (SWAY in engine.js, roughly) */ const quad = (L, c) => { g.beginPath(); for (const q of L) g.lineTo(...q); g.closePath(); g.fillStyle = c; g.fill(); };
    this.flat = g.getTransform(); g.save(); g.translate(p.x, p.y); g.rotate(p.face); g.scale(S, S); g.lineJoin = g.lineCap = 'round';
    // Leg pads, 38 by 11 inches: standing, the faces look at the shooter and lean back; down in the butterfly they lie along the ice from the knees
    // out, with the face still to him; one is kicked out to a low shot, or laid along the post
    const pads = [1, -1].map(sd => {
      const open = after * sd > 0 ? after : 0, oc = Math.cos(open), on = Math.sin(open), tw = (x, y, z) => P(x * oc - y * on, x * on + y * oc, z); // the leg on the side the puck goes past him opens after it, with his hands (parts() in engine.js)
      const kk = Math.max(0, kick * sd), at = Math.max(0, (p.pz || 0) * sd), w = dn * (1 - at * 0.35), ext = kk * (k === 'pad' ? clamp(reach - 1.3, 0, 0.7) : 0.3), j = sh * sd, a = [0.42, sd * (lerp(0.43, 0.2, w) + ext * 0.6) + j, lerp(2.9, 0.62, w)], b = [lerp(0.56, 0.36 - at * 0.2, w), sd * (lerp(0.88, 1.86, w) + ext) + j, lerp(0.3, 0.62, w)], wy = (1 - w) * 0.39, wz = w * 0.6;
      const c = (t, s, f) => tw(lerp(a[0], b[0], t) + f * 0.17, lerp(a[1], b[1], t) + s * wy, Math.max(0, lerp(a[2], b[2], t) + s * wz)); return { sd, w, a, b, c, tw, open };
    });
    for (const { sd, w, b, c, tw, open } of pads) { // the skate sticks out at the end of it
      const s = tw(b[0] - 0.1, b[1] + sd * 0.2 * w, 0.2); g.fillStyle = '#14171b'; g.save(); g.translate(...s); g.rotate(open + sd * w * 1.35); rr(g, -0.3, -0.15, 0.62, 0.3, 0.12); g.fill(); g.fillStyle = '#dfe7ec'; g.fillRect(-0.3, -0.03, 0.72, 0.06); g.restore();
      const all = []; for (const t of [0, 1]) for (const s of [-1, 1]) for (const f of [-1, 1]) all.push(c(t, s, f)); g.beginPath(); this.hull(all); g.strokeStyle = EDGE; g.lineWidth = 0.27; g.stroke(); g.strokeStyle = g.fillStyle = '#d3dce2'; g.lineWidth = 0.17; g.stroke(); g.fill();
      const face = (t0, t1, col) => { quad([c(t0, -1, 1), c(t0, 1, 1), c(t1, 1, 1), c(t1, -1, 1)], col); quad([c(t0, 1, -1), c(t0, 1, 1), c(t1, 1, 1), c(t1, 1, -1)], col); }, lip = (t0, t1, col) => { quad([c(t0, -1, 1), c(t0, 1, 1), c(t1, 1, 1), c(t1, -1, 1)], col); }; g.lineWidth = 0.09; g.strokeStyle = '#fbfcfd'; face(0, 1, '#fbfcfd'); quad([c(0, -1, -1), c(0, 1, -1), c(0, 1, 1), c(0, -1, 1)], '#eef2f5');
      face(0.1, 0.2, one); face(0.36, 0.5, one); face(0.5, 0.55, two); face(0.8, 0.88, two); lip(0.985, 1, 'rgba(20,30,42,.3)');
      g.strokeStyle = 'rgba(40,56,74,.3)'; g.lineWidth = 0.035; g.beginPath(); for (const t of [0.27, 0.32, 0.64, 0.7]) { g.moveTo(...c(t, -1, 1)); g.lineTo(...c(t, 1, 1)); g.lineTo(...c(t, 1, -1)); } g.moveTo(...c(0, 0.62, 1)); g.lineTo(...c(1, 0.62, 1)); g.stroke();
    }
    // chest, arms and mask are drawn the way the skaters are; W turns his own x and y into the rink's
    const base = this.flat, B3 = new root.HockeyBody.Painter(this.lens(p.x, p.y, ...this.tilt(p.x, p.y)), p), W = (x, y, z) => [...rot(p.face, x, y), z], solid = fn => { g.save(); g.setTransform(base); fn(); g.restore(); }, pk = M.puck, look = p.face + clamp(angDiff(Math.atan2(pk.y - p.y, pk.x - p.x), p.face), -1, 1) * (1 - sad);
    const hold = 1.75 - dn * 0.5, body = B3.trunk(W(-0.6 + dn * 0.18, lean * 0.3, lerp(2.3, 1.35, dn)), p.face, lerp(0.8, lerp(0.42, 0.8, sad), dn), lean * 0.3, look, lerp(0.18, 0.7, sad)), arm = (h, sd) => { const o = rot(p.face, -0.4, sd); solid(() => B3.sleeve(body.sho(sd), h, [o[0], o[1], -0.7])); };
    // hands: x, y and height. They go where the puck is going, as high as it is
    const bh = [0.86, -hs * (1.2 + dn * 0.22) + lean * 0.4, hold + 0.7], ch = [0.7 + dn * 0.1, hs * (1.28 + dn * 0.32) + lean * 0.4, hold + 1.1], vz = v && v.z !== undefined ? clamp(v.z, 1, 4.2) : 3;
    if (k === 'glove') { ch[0] = lerp(ch[0], 0.85, ex); ch[1] = lerp(ch[1], hs * Math.max(1.5, reach), ex); ch[2] = lerp(ch[2], vz, ex); } if (k === 'blocker') { bh[0] = lerp(bh[0], 0.95, ex); bh[1] = lerp(bh[1], -hs * Math.max(1.45, reach), ex); bh[2] = lerp(bh[2], vz, ex); }
    if (k === 'chest' || k === 'cover') { const f = k === 'cover' ? 1.35 : 0.72; ch[0] = lerp(ch[0], f, ex); ch[1] = lerp(ch[1], hs * 0.25, ex); ch[2] = lerp(ch[2], k === 'cover' ? 0.4 : 2.6, ex); bh[1] = lerp(bh[1], -hs * 0.85, ex); }
    const ac = Math.cos(after), an = Math.sin(after); for (const h of [bh, ch]) [h[0], h[1]] = [h[0] * ac - h[1] * an, h[0] * an + h[1] * ac]; // after the puck, while his body stays: g.arm in engine.js
    // the big stick: shaft up behind the blocker, wide paddle, blade flat on the ice in front of the five-hole
    const B = P(...bh), C = P(...ch), sw = k === 'stick' ? clamp(v.off, -0.7, 0.7) * ex : 0, up = k === 'blocker' ? ex : 0, heel = up ? [bh[0] + 0.7 * ac - hs * 1.15 * an, bh[1] + 0.7 * an + hs * 1.15 * ac, lerp(0.1, 1.8, ex)] : [1.42 * ac + hs * 0.42 * an, 1.42 * an - hs * 0.42 * ac + sw, 0.1], H = P(...heel), mid = [lerp(B[0], H[0], 0.12), lerp(B[1], H[1], 0.12)], end = P(bh[0] - (heel[0] - bh[0]) * 0.85, bh[1] - (heel[1] - bh[1]) * 0.85, bh[2] + 1.7), toe = P(heel[0] + 0.16 * ac - hs * 0.98 * an, heel[1] + 0.16 * an + hs * 0.98 * ac, heel[2]);
    const path = (L, w, c) => { g.beginPath(); for (const q of L) g.lineTo(...q); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }; { const a = [bh[0] + 0.2, bh[1]], q = [heel[0] + 0.06, heel[1] + hs * 0.05]; path([a, q, [q[0] + 0.12 * ac - hs * 0.95 * an, q[1] + 0.12 * an + hs * 0.95 * ac]], 0.24, 'rgba(22,42,62,.2)'); }
    path([end, B], 0.23, EDGE); path([end, B], 0.15, '#eef1f3'); path([end, [lerp(end[0], B[0], 0.12), lerp(end[1], B[1], 0.12)]], 0.23, one);
    g.lineCap = 'butt'; path([mid, H], 0.42, EDGE); path([mid, H], 0.33, '#f6f8f9'); path([[lerp(mid[0], H[0], 0.2), lerp(mid[1], H[1], 0.2)], [lerp(mid[0], H[0], 0.72), lerp(mid[1], H[1], 0.72)]], 0.12, one); g.lineCap = 'round';
    { const n = [(toe[0] + H[0]) / 2 - 0.05, (toe[1] + H[1]) / 2], blade = (w, c) => { g.beginPath(); g.moveTo(...H); g.quadraticCurveTo(...n, ...toe); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }; blade(0.36, EDGE); blade(0.27, '#f3f5f6'); g.lineCap = 'butt'; g.setLineDash([0.07, 0.05]); blade(0.25, 'rgba(22,28,36,.85)'); g.setLineDash([]); g.lineCap = 'round'; }
    // blocker: a board on the back of the hand, fifteen inches by eight, its face to the shooter
    arm(W(...bh), -hs); { const t = after + hs * (0.2 + up * 0.35), w = 0.3, h = 0.5, c = (x, y) => [B[0] + x * Math.cos(t) - y * Math.sin(t), B[1] + x * Math.sin(t) + y * Math.cos(t)], lift = [u0 * 1.1, u1 * 1.1], F = [c(0.06, -h * 0.8), c(0.06, h * 0.8), c(w, h * 0.8), c(w, -h * 0.8)], T = F.map(q => [q[0] + lift[0], q[1] + lift[1]]); g.beginPath(); this.hull(F.concat(T)); g.strokeStyle = EDGE; g.lineWidth = 0.2; g.stroke(); g.strokeStyle = g.fillStyle = '#fafbfc'; g.lineWidth = 0.1; g.stroke(); g.fill(); quad([c(0.12, -h * 0.72), c(0.12, -h * 0.1), c(w * 0.9, -h * 0.1), c(w * 0.9, -h * 0.72)], one); quad([c(0.12, h * 0.05), c(0.12, h * 0.25), c(w * 0.9, h * 0.25), c(w * 0.9, h * 0.05)], two); g.save(); g.translate(...c(-0.12, 0)); g.rotate(t); g.fillStyle = K.white ? K.dark : K.glove; rr(g, -0.17, -0.26, 0.34, 0.52, 0.12); g.fill(); g.restore(); }
    const glove = () => { arm(W(ch[0] - 0.3, ch[1] - hs * 0.12, ch[2]), hs); const s = 1.12 + (k === 'glove' ? 0.08 * ex : 0); g.save(); g.translate(...C); g.rotate(after + hs * (0.5 - (k === 'glove' ? ex * 0.35 : 0))); g.scale(s, s * hs); g.drawImage(this.trapper(p), -0.8, -0.8, 1.6, 1.6); g.restore(); }; if (k !== 'chest') glove();
    solid(() => B3.jersey(body)); if (k === 'chest') glove(); solid(() => B3.head(body)); g.restore();
  }
}
View.HC = HC; View.TIP = TIP; View.SIZE = S * 1.08; root.HockeyView = View;
})(window);
