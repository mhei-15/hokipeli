// Drawing. The ice is painted once, skate marks pile up on their own layer, and players are posed every frame.
(function (root) {
'use strict';
const { RINK, clamp, lerp, hyp, sgn, angDiff, board, CLIPS, clipAt, BODY } = root.Hockey;
const TAU = Math.PI * 2, PADX = 10, PADY = 17, S = BODY; // players are drawn larger than life so they read on a phone
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const HC = 105; // the camera hangs this many feet above the ice: whatever is up in the air leans away from the middle of the picture, as from the rafters
const smooth = q => q * q * (3 - 2 * q), rot = (a, x, y) => { const c = Math.cos(a), n = Math.sin(a); return [x * c - y * n, x * n + y * c]; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

class View {
  constructor(el) { this.el = el; this.zoom = 1; this.g = el.getContext('2d', { alpha: false }); this.cam = { x: 0, y: 0 }; this.parts = []; this.fx = []; this.feet = new Map(); this.rigs = new Map(); this.sprites = {}; this.trail = []; this.shake = 0; this.lamp = [0, 0]; this.bulge = [0, 0]; this.dent = [[0, 1], [0, 1]]; this.bottle = [null, null]; this.tactics = false; this.dim = 0; }

  resize() {
    const r = this.el.getBoundingClientRect(), d = Math.min(root.devicePixelRatio || 1, 2.5); this.w = r.width; this.h = r.height; this.d = d;
    this.el.width = Math.round(r.width * d); this.el.height = Math.round(r.height * d);
    this.k = Math.min(this.w / 75, this.h / 100);
    const q = clamp(this.k * d, 6, 13); if (!this.ice || Math.abs(q - this.q) > 0.6) { this.q = q; this.paintIce(); }
  }
  // how far a foot of height moves a point on the picture, and a point at a height
  tilt(x, y) { const h = HC / this.zoom; return [(x - this.cam.x) / h, (y - this.cam.y) / h]; }
  up(x, y, z) { const t = this.tilt(x, y); return [x + t[0] * z, y + t[1] * z]; }
  toWorld(cx, cy) { return [(cx - this.w / 2) / this.k + this.cam.x, this.cam.y - (cy - this.h / 2) / this.k]; }
  toScreen(x, y) { return [(x - this.cam.x) * this.k + this.w / 2, this.h / 2 - (y - this.cam.y) * this.k]; }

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

    // benches on the left, home team nearest the bottom; penalty boxes and the timekeepers on the right
    const seat = (x, y, a, body, dark, lid, trim) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(-0.05, 0.12, 0.78, 1.12, 0, 0, TAU); g.fill(); g.fillStyle = body; g.beginPath(); g.ellipse(0, 0, 0.72, 1.06, 0, 0, TAU); g.fill(); g.strokeStyle = trim; g.lineWidth = 0.14; g.beginPath(); g.ellipse(0, 0, 0.5, 0.84, 0, -1, 1); g.stroke(); g.fillStyle = dark; g.beginPath(); g.ellipse(0.55, -0.62, 0.36, 0.2, 0.3, 0, TAU); g.ellipse(0.55, 0.62, 0.36, 0.2, -0.3, 0, TAU); g.fill(); g.fillStyle = lid; g.beginPath(); g.ellipse(0.06, 0, 0.46, 0.4, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(0.14, -0.12, 0.13, 0.09, 0, 0, TAU); g.fill(); g.restore(); };
    const suit = (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#171b21'; g.beginPath(); g.ellipse(0, 0, 0.6, 0.95, 0, 0, TAU); g.fill(); g.fillStyle = '#eef1f3'; g.fillRect(0.3, -0.12, 0.22, 0.24); g.fillStyle = '#6d5138'; g.beginPath(); g.arc(0.05, 0, 0.36, 0, TAU); g.fill(); g.restore(); };
    const BX = RINK.W + 1.9; for (const e of [1, -1]) { const K = this.kits && this.kits[e > 0 ? 0 : 1]; g.fillStyle = '#2f363e'; g.fillRect(-BX - 6, e > 0 ? 2 : -28, 6, 26); g.fillStyle = '#3d4650'; g.fillRect(-BX - 3.5, e > 0 ? 3 : -27, 1.5, 24); g.strokeStyle = '#8b97a2'; g.lineWidth = 0.18; g.strokeRect(-BX - 6, e > 0 ? 2 : -28, 6, 26);
      if (K) for (let i = 0; i < 9; i++) seat(-BX - 2.4 + (rnd() - 0.5) * 0.3, e * (4.3 + i * 2.65), (rnd() - 0.5) * 0.7, K.body, K.dark, K.helmet, K.trim); suit(-BX - 5, e * 9, 0); suit(-BX - 5, e * 18.5, 0.3); }
    for (const e of [1, -1]) { g.fillStyle = '#2f363e'; g.fillRect(BX, e > 0 ? 6.5 : -16.5, 5, 10); g.fillStyle = '#3d4650'; g.fillRect(BX + 2.4, e > 0 ? 7.2 : -15.8, 1.4, 8.6); g.strokeStyle = '#8b97a2'; g.lineWidth = 0.18; g.strokeRect(BX, e > 0 ? 6.5 : -16.5, 5, 10); }
    g.fillStyle = '#39424c'; g.fillRect(BX + 0.5, -5.4, 1.5, 10.8); for (let i = -1; i < 2; i++) suit(BX + 2.9, i * 3.3, Math.PI);

    // boards, from the outside in: glass on its posts, cap rail, white dasher, yellow kick plate
    g.save(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 2.2 * q; g.fillStyle = '#7d8992'; shape(1.95); g.fill(); g.restore();
    g.fillStyle = '#a8cbd8'; shape(1.9); g.fill(); g.fillStyle = '#e9f6fb'; shape(1.72); g.fill(); g.fillStyle = cr.color; shape(1.62); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.08; shape(1.5); g.stroke(); g.fillStyle = '#c9d1d8'; shape(1.22); g.fill(); g.fillStyle = '#f7f9fa'; shape(1.12); g.fill();
    { const n = Math.round(round(1.8) / 5.2); for (let i = 0; i < n; i++) { const [x, y, a] = edge(i / n, 1.8); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#5b6771'; g.fillRect(-0.24, -0.16, 0.5, 0.32); g.restore(); } }
    for (const e of [1, -1]) { g.fillStyle = cr.color; g.fillRect(-RINK.W - 1.95, e > 0 ? 3 : -27, 0.36, 24); } // no glass in front of the benches
    { const n = Math.round(round(0.7) / 8); g.strokeStyle = 'rgba(70,86,100,.4)'; g.lineWidth = 0.07; for (let i = 0; i < n; i++) { const [x, y, a] = edge((i + 0.5) / n, 0.3), [u, v] = [Math.cos(a), Math.sin(a)]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + u * 0.85, y + v * 0.85); g.stroke(); } } // panel joints
    if (cr.name) for (const sd of [-1, 1]) for (const y of [-54, -36, 36, 54]) { g.save(); g.translate(sd * (RINK.W + 0.72), y); g.rotate(-sd * Math.PI / 2); g.fillStyle = cr.color; g.fillRect(-6.4, -0.42, 12.8, 0.84); g.fillStyle = '#fff'; g.font = '800 0.95px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(cr.name.toUpperCase(), 0, 0.05); g.restore(); }
    for (const e of [1, -1]) { g.fillStyle = '#2a3038'; g.fillRect(-1.5, e * (RINK.H + 3) - 0.6, 3, 1.2); g.fillStyle = '#c21f2c'; g.beginPath(); g.arc(-0.65, e * (RINK.H + 3), 0.42, 0, TAU); g.arc(0.65, e * (RINK.H + 3), 0.42, 0, TAU); g.fill(); } // goal lamps
    g.fillStyle = '#e4bd2f'; shape(0.34); g.fill(); g.strokeStyle = 'rgba(90,66,0,.35)'; g.lineWidth = 0.07; shape(0.34); g.stroke();

    // ---- ice ----
    g.save(); shape(0); g.clip();
    g.fillStyle = '#eff5f9'; g.fillRect(-W, -H, W * 2, H * 2); const ig = g.createRadialGradient(0, 0, 10, 0, 0, 108); ig.addColorStop(0, 'rgba(255,255,255,.75)'); ig.addColorStop(0.55, 'rgba(250,253,255,.35)'); ig.addColorStop(1, 'rgba(203,219,231,.5)'); g.fillStyle = ig; g.fillRect(-W, -H, W * 2, H * 2);
    // paint: soft at the edges, as it is under two centimetres of ice
    const RED = '#c8202f', BLUE = '#1c4c9c', line = (col, w, f) => { g.lineCap = 'butt'; g.strokeStyle = col; g.globalAlpha = 0.16; g.lineWidth = w + 0.16; g.beginPath(); f(); g.stroke(); g.globalAlpha = 0.82; g.lineWidth = w; g.beginPath(); f(); g.stroke(); g.globalAlpha = 1; }, seg = (x1, y1, x2, y2) => { g.moveTo(x1, y1); g.lineTo(x2, y2); }, ring = (x, y, r, a = 0, b = TAU) => { g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.arc(x, y, r, a, b); };
    for (const e of [-1, 1]) { line(BLUE, 1, () => seg(-W, e * (RINK.BL + 0.5), W, e * (RINK.BL + 0.5))); line(RED, 0.17, () => seg(-W, e * RINK.GL, W, e * RINK.GL)); }
    line(RED, 1, () => seg(-W, 0, W, 0)); g.globalAlpha = 0.92; g.fillStyle = '#f4f8fb'; for (let x = -42.2; x < 43; x += 1.7) g.fillRect(x, -0.2, 0.85, 0.4); g.globalAlpha = 1;
    line(RED, 0.17, () => ring(RINK.W, 0, 10, Math.PI / 2, Math.PI * 1.5)); // officials' crease
    const dot = (x, y) => { g.globalAlpha = 0.86; g.fillStyle = RED; g.beginPath(); g.arc(x, y, 1, 0, TAU); g.fill(); g.fillStyle = '#f4f8fb'; g.beginPath(); g.arc(x, y, 0.84, -0.72, 0.72); g.lineTo(x + 0.62, y + 0.56); g.closePath(); g.arc(x, y, 0.84, Math.PI - 0.72, Math.PI + 0.72); g.closePath(); g.fill(); g.globalAlpha = 1; };
    for (const x of [-22, 22]) for (const y of [-20, 20]) dot(x, y);
    for (const x of [-22, 22]) for (const y of [-69, 69]) { line(RED, 0.17, () => ring(x, y, 15)); line(RED, 0.17, () => { for (const a of [-1, 1]) for (const b of [-1, 1]) { g.moveTo(x + a * 2, y + b * 3.7); g.lineTo(x + a * 2, y + b * 0.75); g.lineTo(x + a * 6, y + b * 0.75); seg(x + a * 14.75, y + b * 2.9, x + a * 16.75, y + b * 2.9); } }); dot(x, y); }
    // crease: a half circle of six feet
    for (const e of [-1, 1]) { g.globalAlpha = 0.8; g.fillStyle = '#69a9e4'; g.beginPath(); g.arc(0, e * 89, 6, e > 0 ? Math.PI : 0, e > 0 ? TAU : Math.PI); g.closePath(); g.fill(); g.globalAlpha = 1; line(RED, 0.17, () => ring(0, e * 89, 6, e > 0 ? Math.PI : 0, e > 0 ? TAU : Math.PI)); line(RED, 0.17, () => { for (const a of [-1, 1]) { g.moveTo(a * 4, e * 85); g.lineTo(a * 4, e * 84.6); g.moveTo(a * 4, e * 85); g.lineTo(a * 3.6, e * 85); } }); line(RED, 0.17, () => seg(-6.2, e * 89, 6.2, e * 89)); }
    // centre circle with the home club's name painted in it
    line(BLUE, 0.17, () => ring(0, 0, 15)); this.emblem(g);
    // the ice above the paint: resurfacer lanes, grain, a day's worth of blades
    for (let i = -6; i <= 6; i++) { g.fillStyle = i % 2 ? 'rgba(120,152,178,.028)' : 'rgba(255,255,255,.07)'; g.fillRect(i * 6.6 - 3.3, -H, 6.6, H * 2); }
    { const n = 160, t = cv(n, n), tg = t.getContext('2d'), im = tg.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = rnd() < 0.5 ? 255 : 120; im.data[i * 4] = v; im.data[i * 4 + 1] = v + (v < 200 ? 24 : 0); im.data[i * 4 + 2] = v + (v < 200 ? 44 : 0); im.data[i * 4 + 3] = rnd() * 17; } tg.putImageData(im, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(0, 0, c.width, c.height); g.restore(); }
    g.lineCap = 'round'; for (let i = 0; i < 3400; i++) { const wear = rnd() < 0.45, e = rnd() < 0.5 ? -1 : 1, x = wear ? (rnd() - 0.5) * 56 : (rnd() - 0.5) * 84, y = wear ? e * (55 + rnd() * 36) : (rnd() - 0.5) * 198, r = 4 + rnd() * rnd() * 46, a = rnd() * TAU, l = Math.min(0.9, (2 + rnd() * 9) / r); g.strokeStyle = rnd() < 0.52 ? `rgba(255,255,255,${0.12 + rnd() * 0.3})` : `rgba(96,130,156,${0.05 + rnd() * 0.12})`; g.lineWidth = 0.04 + rnd() * 0.07; g.beginPath(); g.arc(x, y, r, a, a + l); g.stroke(); }
    for (let i = 0; i < 300; i++) { const [x, y] = edge(rnd(), -0.3 - rnd() * rnd() * 5), r = 0.8 + rnd() * 2.4, s2 = g.createRadialGradient(x, y, 0, x, y, r); s2.addColorStop(0, `rgba(255,255,255,${0.1 + rnd() * 0.3})`); s2.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s2; g.fillRect(x - r, y - r, r * 2, r * 2); } // snow pushed to the boards
    // the hall's lamps in the wet surface, and the boards mirrored along the edge
    for (const x of [-24, 0, 24]) for (let y = -78; y <= 78; y += 26) { g.save(); g.translate(x + (rnd() - 0.5) * 2, y); g.scale(1, 1.9); const s3 = g.createRadialGradient(0, 0, 0.4, 0, 0, 7.5); s3.addColorStop(0, 'rgba(255,255,255,.55)'); s3.addColorStop(0.3, 'rgba(255,255,255,.2)'); s3.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s3; g.fillRect(-8, -8, 16, 16); g.restore(); }
    for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(52,82,108,.013)'; g.lineWidth = (0.5 + i * i * 0.03) * 2; shape(0); g.stroke(); }
    g.strokeStyle = 'rgba(228,189,47,.13)'; g.lineWidth = 2.4; shape(0); g.stroke(); g.strokeStyle = 'rgba(24,42,60,.26)'; g.lineWidth = 0.6; shape(0); g.stroke();
    g.restore();
    // the far seats fall away into the dark of the hall
    { const D = '18,22,27', fade = (x0, y0, x1, y1, X, Y, w, h) => { const f = g.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, `rgba(${D},1)`); f.addColorStop(0.35, `rgba(${D},.62)`); f.addColorStop(1, `rgba(${D},0)`); g.fillStyle = f; g.fillRect(X, Y, w, h); }; for (const e of [1, -1]) fade(0, e * H, 0, e * (H - 12), -W, e > 0 ? H - 12 : -H, W * 2, 12); for (const e of [1, -1]) fade(e * W, 0, e * (W - 4.5), 0, e > 0 ? W - 4.5 : -W, -H, 4.5, H * 2); }
    // light catching the glass
    g.save(); g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const t0 = rnd(), n = 2 + Math.floor(rnd() * 6); g.strokeStyle = `rgba(255,255,255,${0.25 + rnd() * 0.5})`; g.lineWidth = 0.1; g.beginPath(); for (let j = 0; j <= n; j++) { const [x, y] = edge(t0 + j * 0.0016, 1.84); j ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } g.restore();
  }
  // the home club's name in the centre circle, in a design of our own
  emblem(g) {
      const cr = this.crest, FONT = '"Sofia Sans Extra Condensed",sans-serif'; if (!cr || !cr.name) return;
      g.fillStyle = '#f3f8fb'; g.beginPath(); g.arc(0, 0, 11.6, 0, TAU); g.fill(); const pale = root.HockeyOffice && root.HockeyOffice.lum(cr.trim) > 0.9, bar = pale ? cr.color : cr.trim, T = cr.name.toUpperCase();
      g.save(); g.globalAlpha = 0.9; g.beginPath(); g.arc(0, 0, 11.2, 0, TAU); g.arc(0, 0, 10.5, 0, TAU, true); g.fillStyle = cr.color; g.fill(); g.beginPath(); g.arc(0, 0, 10.2, 0, TAU); g.arc(0, 0, 9.85, 0, TAU, true); g.fillStyle = bar; g.fill();
      g.beginPath(); g.arc(0, 0, 9.4, 0, TAU); g.clip(); g.fillStyle = bar; g.fillRect(-10, -5.3, 20, 0.7); g.fillRect(-10, 4.6, 20, 0.7); g.fillStyle = cr.color; g.fillRect(-10, -4.3, 20, 8.6); g.fillStyle = '#ffffff'; g.font = '800 8.4px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.scale(Math.min(1.05, 16.4 / g.measureText(T).width), 1); g.fillText(T, 0, 0.45); g.restore();
  }
  // the home club's crest and both kits; repaints only when they change
  dress(home, teams) { const k = home.name + home.color + teams[0].short + teams[1].short; this.kits = teams.map(t => t.kit); for (const T of teams) for (const q of Object.keys(this.sprites)) if (q.startsWith(T.short)) delete this.sprites[q]; this.crest = home; if (k !== this.crestKey) { this.crestKey = k; if (this.ice) this.paintIce(); } }
  zamboni() { this.mg.save(); this.mg.setTransform(1, 0, 0, 1, 0, 0); this.mg.clearRect(0, 0, this.marks.width, this.marks.height); this.mg.restore(); }

  // ---------- things painted once per team ----------
  part(key, w, h, u, fn) { let c = this.sprites[key]; if (c) return c; c = cv(w * u, h * u); const g = c.getContext('2d'); g.setTransform(u, 0, 0, u, w * u / 2, h * u / 2); g.lineJoin = g.lineCap = 'round'; fn(g); return this.sprites[key] = c; }
  yoke(K) { return K.zebra ? K.body : K.white || K.num !== '#ffffff' ? K.trim : K.dark; }
  // every player tapes and picks his own stick
  gear(p) { const n = p.a.num, K = p.T.def.kit; return { tape: n % 3 === 0 ? '#f1f3f4' : '#0c0e11', shaft: n % 4 === 1 ? '#e9ecee' : '#1a1d22', brand: n % 2 ? K.trim : '#c9d2d9' }; }
  // x forward, y to the player's right. A yoke over the shoulders, the name under it, then the number and the stripes at the hem
  sprite(p) {
    const T = p.T.def, K = T.kit, G = p.pos === 'G'; return this.part(T.short + p.a.num + (G ? 'G' : ''), 4.4, 4.4, 40, g => {
      const w = G ? 1.18 : 1, h = G ? 1.12 : 1, yoke = this.yoke(K), font = '"Sofia Sans Extra Condensed",sans-serif';
      const body = () => {
        g.beginPath(); g.moveTo(0.52, -0.4 * w); g.bezierCurveTo(0.54, -0.9 * w, 0.36, -1.27 * w, 0.02, -1.27 * w); g.bezierCurveTo(-0.3, -1.27 * w, -0.42, -1.05 * w, -0.62, -0.86 * w);
        g.bezierCurveTo(-0.84, -0.7 * h, -1.12, -0.74 * h, -1.3, -0.56 * h); g.bezierCurveTo(-1.44, -0.28, -1.44, 0.28, -1.3, 0.56 * h); g.bezierCurveTo(-1.12, 0.74 * h, -0.84, 0.7 * h, -0.62, 0.86 * w); g.bezierCurveTo(-0.42, 1.05 * w, -0.3, 1.27 * w, 0.02, 1.27 * w); g.bezierCurveTo(0.36, 1.27 * w, 0.54, 0.9 * w, 0.52, 0.4 * w); g.closePath();
      };
      body(); g.fillStyle = K.body; g.fill(); g.save(); body(); g.clip();
      if (K.zebra) { g.fillStyle = '#16191d'; for (let y = -1.35; y < 1.4; y += 0.36) g.fillRect(-2, y, 3, 0.18); }
      else {
        g.fillStyle = yoke; g.beginPath(); g.moveTo(1, -2); g.lineTo(-0.02, -2); g.quadraticCurveTo(-0.02, -0.95 * w, -0.15, -0.62 * w); g.quadraticCurveTo(-0.16, 0, -0.15, 0.62 * w); g.quadraticCurveTo(-0.02, 0.95 * w, -0.02, 2); g.lineTo(1, 2); g.fill(); g.strokeStyle = K.white ? K.dark : K.trim; g.lineWidth = 0.045; g.stroke();
        g.fillStyle = K.trim; g.fillRect(-1.3, -2, 0.13, 4); g.fillStyle = K.white ? K.dark : K.light; g.fillRect(-1.13, -2, 0.06, 4);
      }
      // light from the roof on the shoulders, folds in the cloth, dark towards the edges
      const lamp = (x, y, r, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-2, -2, 4, 4); }; for (const e of [-1, 1]) lamp(0.12, e * 0.82 * w, 0.5, K.white ? 0.55 : 0.32); lamp(-0.6, 0, 0.75, K.white ? 0.3 : 0.13);
      g.lineWidth = 0.09; for (const [x0, y0, x1, y1, x2, y2] of [[0.02, 0.72, -0.4, 0.62, -0.86, 0.66], [-0.3, 0.86, -0.62, 0.5, -1.2, 0.44], [-0.95, 0.2, -1.1, 0.26, -1.3, 0.2], [0.3, 0.3, 0.12, 0.42, 0.1, 0.62]]) for (const e of [-1, 1]) { g.strokeStyle = K.white ? 'rgba(60,78,98,.17)' : 'rgba(0,0,0,.2)'; g.beginPath(); g.moveTo(x0, y0 * e); g.quadraticCurveTo(x1, y1 * e, x2, y2 * e); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(x0, y0 * e - 0.07); g.quadraticCurveTo(x1, y1 * e - 0.07, x2, y2 * e - 0.07); g.stroke(); }
      body(); for (const [a, l] of [[0.1, 0.5], [0.12, 0.26], [0.16, 0.12]]) { g.strokeStyle = `rgba(10,18,30,${a})`; g.lineWidth = l; g.stroke(); } g.restore();
      body(); g.strokeStyle = 'rgba(14,20,30,.62)'; g.lineWidth = 0.05; g.stroke(); // collar
      g.fillStyle = K.zebra ? '#16191d' : K.white ? K.dark : K.trim; g.beginPath(); g.ellipse(0.4, 0, 0.2, 0.34, 0, 0, TAU); g.fill(); if (K.zebra) return;
      g.save(); g.rotate(Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; const nm = String(p.a.name || '').split(' ').pop().toUpperCase(), out = K.num === '#ffffff' ? K.dark : K.trim;
      if (nm) { g.font = '800 0.27px ' + font; g.fillStyle = K.num; const l = g.measureText(nm).width; g.save(); g.translate(0, 0.33); g.scale(Math.min(1, 1.25 / l), 1); g.fillText(nm, 0, 0); g.restore(); }
      g.font = '800 0.86px ' + font; g.lineWidth = 0.1; g.strokeStyle = out; g.fillStyle = K.num; g.strokeText(p.a.num, 0, 0.82); g.fillText(p.a.num, 0, 0.82); g.restore();
    });
  }
  head(p) {
    const T = p.T.def, K = T.kit, G = p.pos === 'G'; return this.part(T.short + (G ? 'mask' : 'lid'), 1.8, 1.8, 72, g => {
      const oval = (x, y, a, b, r0 = 0, r1 = TAU) => { g.beginPath(); g.ellipse(x, y, a, b, 0, r0, r1); };
      g.fillStyle = 'rgba(10,14,22,.36)'; oval(-0.07, 0.06, 0.58, 0.52); g.fill();
      if (G) { // a painted mask: the cage in front, the club's colours sweeping back over the crown, the plate behind
        g.fillStyle = '#2a3038'; oval(-0.3, 0, 0.26, 0.33); g.fill(); g.fillStyle = '#20262d'; oval(0.3, 0, 0.29, 0.3); g.fill(); g.strokeStyle = '#d5dce1'; g.lineWidth = 0.035; for (const y of [-0.2, -0.07, 0.07, 0.2]) { g.beginPath(); g.moveTo(0.26, y * 1.15); g.quadraticCurveTo(0.5, y * 1.1, 0.6, y * 0.7); g.stroke(); } oval(0.28, 0, 0.3, 0.3, -1.3, 1.3); g.stroke(); oval(0.24, 0, 0.24, 0.3, -1.3, 1.3); g.stroke();
        const shell = () => { g.beginPath(); g.moveTo(0.34, -0.3); g.bezierCurveTo(0.1, -0.47, -0.4, -0.45, -0.46, 0); g.bezierCurveTo(-0.4, 0.45, 0.1, 0.47, 0.34, 0.3); g.bezierCurveTo(0.22, 0.16, 0.22, -0.16, 0.34, -0.3); g.closePath(); }; shell(); g.fillStyle = K.helmet; g.fill(); g.save(); shell(); g.clip(); g.fillStyle = K.white ? K.trim : K.body; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(0.4, e * 0.12); g.quadraticCurveTo(0, e * 0.1, -0.5, e * 0.02); g.lineTo(-0.5, e * 0.2); g.quadraticCurveTo(0, e * 0.34, 0.34, e * 0.24); g.fill(); } g.fillStyle = K.white ? K.dark : K.trim; g.fillRect(-0.5, -0.03, 0.8, 0.06); const l = g.createRadialGradient(0.02, -0.12, 0, 0, 0, 0.5); l.addColorStop(0, 'rgba(255,255,255,.6)'); l.addColorStop(0.35, 'rgba(255,255,255,.08)'); l.addColorStop(1, 'rgba(0,0,0,.32)'); g.fillStyle = l; g.fillRect(-1, -1, 2, 2); g.restore(); shell(); g.strokeStyle = 'rgba(12,18,26,.6)'; g.lineWidth = 0.04; g.stroke(); return;
      }
      // face under the visor, ears, then the shell with its ridges and vents
      g.fillStyle = '#d9a98a'; oval(0.24, 0, 0.27, 0.25); g.fill(); g.fillStyle = 'rgba(120,70,48,.45)'; oval(0.42, 0, 0.07, 0.07); g.fill(); g.fillStyle = K.zebra ? 'rgba(200,220,232,.4)' : 'rgba(150,186,208,.42)'; oval(0.2, 0, 0.42, 0.38, -1.2, 1.2); g.quadraticCurveTo(0.22, 0, 0.33, -0.35); g.fill(); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 0.035; oval(0.2, 0, 0.41, 0.37, -0.95, -0.15); g.stroke(); g.strokeStyle = 'rgba(30,44,58,.55)'; g.lineWidth = 0.022; oval(0.2, 0, 0.43, 0.39, -1.2, 1.2); g.stroke();
      for (const e of [-1, 1]) { g.fillStyle = K.dark; oval(0.02, e * 0.36, 0.15, 0.09); g.fill(); }
      const shell = () => { g.beginPath(); g.moveTo(0.3, 0); g.bezierCurveTo(0.31, -0.28, 0.1, -0.4, -0.12, -0.39); g.bezierCurveTo(-0.4, -0.37, -0.5, -0.2, -0.5, 0); g.bezierCurveTo(-0.5, 0.2, -0.4, 0.37, -0.12, 0.39); g.bezierCurveTo(0.1, 0.4, 0.31, 0.28, 0.3, 0); g.closePath(); }; shell(); g.fillStyle = K.helmet; g.fill(); g.save(); shell(); g.clip(); const l = g.createRadialGradient(-0.02, -0.12, 0.02, -0.08, 0, 0.55); l.addColorStop(0, 'rgba(255,255,255,.75)'); l.addColorStop(0.3, 'rgba(255,255,255,.12)'); l.addColorStop(0.65, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = l; g.fillRect(-1, -1, 2, 2);
      g.strokeStyle = 'rgba(8,12,18,.3)'; g.lineWidth = 0.03; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(0.26, e * 0.12); g.quadraticCurveTo(-0.1, e * 0.17, -0.48, e * 0.1); g.stroke(); g.beginPath(); g.moveTo(0.2, e * 0.27); g.quadraticCurveTo(-0.1, e * 0.31, -0.4, e * 0.24); g.stroke(); } g.fillStyle = 'rgba(6,9,14,.75)'; for (const e of [-1, 1]) for (const [x, y, a] of [[0.1, 0.2, 0.3], [-0.14, 0.23, 0], [-0.34, 0.17, -0.4]]) { g.save(); g.translate(x, y * e); g.rotate(a * e); oval(0, 0, 0.075, 0.022); g.fill(); g.restore(); } g.restore(); shell(); g.strokeStyle = 'rgba(12,18,26,.6)'; g.lineWidth = 0.035; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 0.025; oval(-0.1, 0, 0.36, 0.35, -2.6, -0.5); g.stroke();
    });
  }
  // a glove round a shaft: flared cuff, padded rolls over the back of the hand, thumb on the inside
  mitt(p) {
    const K = p.T.def.kit; return this.part(p.T.def.short + 'mitt', 1, 1, 64, g => {
      const box = (x, y, w, h, r, c) => { rr(g, x, y, w, h, r); g.fillStyle = c; g.fill(); }; box(-0.4, -0.3, 0.8, 0.6, 0.18, 'rgba(12,16,24,.55)'); box(-0.37, -0.28, 0.26, 0.56, 0.08, K.trim); box(-0.34, -0.26, 0.11, 0.52, 0.05, K.glove); box(-0.02, -0.33, 0.24, 0.14, 0.07, K.glove);
      for (const [x, w] of [[-0.15, 0.17], [0.0, 0.16], [0.14, 0.13], [0.25, 0.12]]) { box(x, -0.245, w, 0.49, 0.055, K.glove); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x + 0.03, -0.2, 0.035, 0.4); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + w - 0.03, -0.22, 0.025, 0.44); } g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 0.02; for (const y of [-0.08, 0.08]) { g.beginPath(); g.moveTo(-0.1, y); g.lineTo(0.36, y); g.stroke(); }
    });
  }
  boot() {
    return this.part('boot', 1.6, 0.6, 64, g => { g.fillStyle = 'rgba(20,28,38,.4)'; rr(g, -0.7, -0.05, 1.48, 0.1, 0.05); g.fill(); g.fillStyle = '#dfe7ec'; rr(g, -0.68, -0.035, 1.44, 0.07, 0.035); g.fill(); g.fillStyle = '#f4f7f9'; rr(g, -0.52, -0.09, 1.06, 0.18, 0.06); g.fill();
      g.fillStyle = '#101317'; g.beginPath(); g.moveTo(-0.5, -0.14); g.quadraticCurveTo(-0.6, 0, -0.5, 0.14); g.lineTo(0.14, 0.19); g.quadraticCurveTo(0.58, 0.17, 0.6, 0); g.quadraticCurveTo(0.58, -0.17, 0.14, -0.19); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 0.025; g.beginPath(); g.moveTo(-0.44, -0.1); g.lineTo(0.14, -0.145); g.quadraticCurveTo(0.44, -0.14, 0.52, -0.04); g.stroke(); g.fillStyle = '#2b3138'; rr(g, -0.18, -0.1, 0.5, 0.2, 0.08); g.fill(); g.strokeStyle = '#f2f5f7'; g.lineWidth = 0.03; for (const x of [-0.06, 0.05, 0.16, 0.27]) { g.beginPath(); g.moveTo(x, -0.1); g.lineTo(x + 0.05, 0.1); g.stroke(); } });
  }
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
  // them. They keep to the boards, out of the way of play, and a linesman drops the puck.
  men(M, dt) {
    if (!this.crew) { const kit = arm => ({ body: '#f4f6f7', dark: '#16191d', trim: '#16191d', light: '#16191d', num: '#16191d', pants: '#17191e', sock: '#17191e', helmet: '#17191e', glove: '#d9a98a', white: 1, zebra: 1, arm }); this.crew = [[0, 1], [0, -1], [1, 1], [1, -1]].map(([ref, e], i) => ({ pos: 'O', ref, e, T: { has: true, sk: [], def: { short: ref ? 'REF' : 'LIN', kit: kit(ref ? '#f07a1c' : '') } }, a: { left: i % 2 === 0, num: 0, name: '' }, x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, face: 0, hip: 0, stride: i, pushing: 0, brake: 0, stun: 0, wind: 0, rush: 0, role: '', seed: i * 2.3, bk: false, clip: null, one: null, fresh: 1 })); }
    const pk = M.puck, fo = M.state === 'faceoff' && M.fo; for (const o of this.crew) {
      const e = o.e, far = pk.y * e; let x, y; if (o.ref) { x = -e * 38; y = e * (far > 8 ? 81 : clamp(far + 42, 12, 74)); if (hyp(pk.x - x, pk.y - y) < 17) y = e * (pk.y * e > 74 ? 60 : 88); }
      else { x = e * 39.6; y = e * (far > 14 ? 23 : clamp(far + 16, 3, 23)); if (hyp(pk.x - x, pk.y - y) < 11) y -= e * 9; if (fo && (fo[1] * e > 0 || fo[1] === 0 && e > 0)) { x = fo[0] + (fo[0] > 0 ? -4.4 : 4.4); y = fo[1]; } }
      const b = board(x, y); if (b.d < 2.4) { x += b.nx * (2.4 - b.d); y += b.ny * (2.4 - b.d); } if (o.fresh || fo && !o.fo) { o.x = x; o.y = y; o.vx = o.vy = 0; o.fresh = 0; o.face = o.hip = Math.atan2(pk.y - y, pk.x - x); this.rigs.delete(o); this.feet.delete(o); } o.fo = !!fo; if (!(dt > 0)) continue;
      // skates there without hurry, faster the further behind he is, and steps round the players
      const dx = x - o.x, dy = y - o.y, d = hyp(dx, dy) || 1, rest = d < (o.still ? 5 : 1.2); o.still = rest; let v = rest ? 0 : Math.min(d * 1.5, 23), wx = dx / d * v, wy = dy / d * v; for (const p of M.players) { const ax = o.x - p.x, ay = o.y - p.y, l = hyp(ax, ay) || 1; if (l < 6) { wx += ax / l * (6 - l) * 5; wy += ay / l * (6 - l) * 5; } } const ac = 20 * dt, ux = clamp(wx - o.vx, -ac, ac), uy = clamp(wy - o.vy, -ac, ac); o.vx += ux; o.vy += uy; o.x += o.vx * dt; o.y += o.vy * dt; const k = 1 - Math.exp(-dt * 8); o.ax += (ux / dt - o.ax) * k; o.ay += (uy / dt - o.ay) * k;
      const c = board(o.x, o.y); if (c.d < 1.6) { o.x += c.nx * (1.6 - c.d); o.y += c.ny * (1.6 - c.d); } const s = hyp(o.vx, o.vy), look = Math.atan2(pk.y - o.y, pk.x - o.x), va = Math.atan2(o.vy, o.vx); o.bk = s > 2.5 && Math.abs(angDiff(look, va)) > 1.9; const push = !rest && s > 1.5 ? clamp(v / 14, 0.3, 0.9) : 0; o.pushing += (push - o.pushing) * (1 - Math.exp(-dt * 6)); o.stride += dt * 8 * Math.min(1, o.pushing * 2);
      const hip = s > 2.5 ? (o.bk ? va + Math.PI : va) : look; o.hip += clamp(angDiff(hip, o.hip), -5 * dt, 5 * dt); const f = o.hip + clamp(angDiff(look, o.hip), -1, 1); o.face += clamp(angDiff(f, o.face), -6 * dt, 6 * dt);
    }
    return this.crew.concat(M.players); // drawn first, so they never hide a player
  }

  // ---------- one frame ----------
  camera(M, dt, snap) {
    const p = M.puck, dir = M.user === 1 ? -1 : 1, zk = this.k * this.zoom, vy = this.h / zk / 2; let ty = p.y + clamp(p.vy * 0.25, -9, 9) * 0.6 + (this.padT - this.padB) / this.k / 2 + (M.user >= 0 ? dir * clamp((p.y * dir - 4) * 0.55, 0, 14) : 0); const top = this.padT / this.k, bot = this.padB / this.k;
    const lim0 = -RINK.H - 3 - bot + vy, lim1 = RINK.H + 3 + top - vy; ty = lim0 > lim1 ? (top - bot) / 2 : clamp(ty, lim0, lim1);
    const vx = this.w / zk / 2, lx = Math.max(0, RINK.W + 6 - vx), tx = clamp(p.x * Math.min(1, 0.42 + (this.zoom - 1) * 1.1), -lx, lx), k = snap ? 1 : 1 - Math.exp(-dt * (3.4 + (this.zoom - 1) * 4));
    this.cam.x = lerp(this.cam.x, tx, k); this.cam.y = lerp(this.cam.y, ty, k);
  }

  event(e, M) {
    if (e.k === 'boards' && e.v > 40) this.shake = Math.min(1, e.v / 130); if (e.k === 'hit') { this.shake = 0.7; this.burst(e.x, e.y, 0, 0, 10, 9); }
    if (e.k === 'shot' && e.slap) { this.burst(e.x, e.y, 0, 0, 12, 13); this.shake = Math.max(this.shake, 0.4); } if (e.k === 'block') { this.burst(e.x, e.y, 0, 0, e.hard ? 9 : 5, 9); if (e.hard) this.shake = 0.5; } if (e.k === 'shot' && e.one) this.burst(e.x, e.y, 0, 0, 9, 9); if (e.k === 'goal') { const i = e.team ? 0 : 1; this.lamp[i] = 3.4; this.dent[i] = [e.x, e.g.z]; this.bulge[i] = 1; this.shake = 0.5; if (e.g.z > 2.5) this.bottle[i] = { x: 0, y: 1.1, z: 4.2, vx: (Math.random() - 0.5) * 9, vy: 7 + Math.random() * 6, vz: 13 + Math.random() * 6, a: 0, va: 9 + Math.random() * 9 }; }
    if (e.k === 'twine') { const i = e.y > 0 ? 1 : 0; this.dent[i] = [e.x, e.z]; this.bulge[i] = Math.max(this.bulge[i], clamp(e.v / 70, 0.3, 1)); }
    if (e.k === 'post') { this.burst(e.x, e.y, 0, 0, 7, 11); this.shake = 0.45; this.ring = { x: e.x, y: e.y, z: e.bar ? 4 : 1.5, t: 0 }; }
    if (e.k === 'save') this.burst(e.x, e.y, 0, 0, 6, 8); if (e.k === 'setup') { this.trail.length = 0; this.feet.clear(); this.rigs.clear(); this.parts.length = 0; this.bottle = [null, null]; this.bulge = [0, 0]; } if (e.k === 'period') this.zamboni();
  }
  burst(x, y, vx, vy, n, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = Math.random() * sp; this.parts.push({ x, y, vx: vx + Math.cos(a) * s, vy: vy + Math.sin(a) * s, t: 0, l: 0.25 + Math.random() * 0.35, r: 0.18 + Math.random() * 0.3 }); } }

  draw(M, dt, fr, ui) {
    const g = this.g, k = this.k * this.d * this.zoom, W = RINK.W + PADX, H = RINK.H + PADY, pk = M.puck, men = this.men(M, dt); this.time = (this.time || 0) + dt;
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
    const deep = p => Math.abs(p.y) > 91 && Math.abs(p.x) < 7, flat = pk.z < 0.5; this.snow(dt); if (!pk.hidden && !pk.inNet && flat && deep(pk)) this.drawPuck(M, dt); for (const p of men) if (deep(p)) this.player(p, M, fr);
    this.net(0, dt, false); this.net(1, dt, false); if (!pk.hidden && pk.inNet) this.drawPuck(M, dt); this.net(0, dt, true); this.net(1, dt, true);
    if (!pk.hidden && !pk.inNet && flat && !deep(pk)) this.drawPuck(M, dt); for (const p of men) if (p.pos !== 'G' && !deep(p)) this.player(p, M, fr); for (const p of men) if (p.pos === 'G' && !deep(p)) this.player(p, M, fr);
    if (!pk.hidden && !pk.inNet && !flat) this.drawPuck(M, dt); this.marksman(dt);
    if (pk.hidden && M.state === 'faceoff') { g.fillStyle = '#14171b'; g.beginPath(); g.arc(pk.x, pk.y, 0.5, 0, TAU); g.fill(); }
    if (this.tactics) this.labels(M);
  }

  shadow() { if (this.sh) return this.sh; const c = this.sh = cv(128, 128), g = c.getContext('2d'), blob = (x, y, r, a) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(24,46,68,${a})`); s.addColorStop(0.45, `rgba(24,46,68,${a * 0.5})`); s.addColorStop(1, 'rgba(24,46,68,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 128); }; blob(64, 64, 42, 0.42); for (const [x, y] of [[78, 80], [48, 78], [80, 50], [50, 50]]) blob(x, y, 44, 0.13); blob(74, 78, 40, 0.16); return c; }

  skates(p, dt) {
    const s = hyp(p.vx, p.vy), m = this.mg, a = s > 1 ? Math.atan2(p.vy, p.vx) : p.face, nx = -Math.sin(a), ny = Math.cos(a), ph = Math.sin(p.stride), q = this.rigs.get(p), F = q ? q.ft.map(f => [p.x + f[0], p.y + f[1]]) : [[p.x + nx * 0.6, p.y + ny * 0.6], [p.x - nx * 0.6, p.y - ny * 0.6]], L = this.feet.get(p);
    if (q && q.kn > 0.6 && dt > 0) { const kx = p.x + q.kx[0], ky = p.y + q.kx[1]; if (q.lk && s > 1) { m.strokeStyle = 'rgba(255,255,255,.22)'; m.lineWidth = 0.8; m.beginPath(); m.moveTo(...q.lk); m.lineTo(kx, ky); m.stroke(); } else if (!q.lk) this.burst(kx, ky, p.vx * 0.5, p.vy * 0.5, 7, 6); q.lk = [kx, ky]; } else if (q) q.lk = null;
    if (L && s > 3 && hyp(L[0][0] - F[0][0], L[0][1] - F[0][1]) < 3) {
      if (p.brake > 0.25) { m.strokeStyle = `rgba(255,255,255,${0.2 * p.brake})`; m.lineWidth = 0.8; for (let i = 0; i < 2; i++) { m.beginPath(); m.moveTo(...L[i]); m.lineTo(...F[i]); m.stroke(); } m.strokeStyle = `rgba(92,124,150,${0.2 * p.brake})`; m.lineWidth = 0.1; for (let i = 0; i < 2; i++) for (const o of [-0.38, 0.38]) { m.beginPath(); m.moveTo(L[i][0] + nx * o, L[i][1] + ny * o); m.lineTo(F[i][0] + nx * o, F[i][1] + ny * o); m.stroke(); }
        // the spray leaves the blades in the direction of travel
        const n = Math.min(8, s * 0.3) * p.brake; for (let i = 0; i < n; i++) { const q = (Math.random() - 0.5) * 1.1, v = s * (0.95 + Math.random() * 0.8); this.parts.push({ x: p.x + nx * q * 1.8 + p.vx / s * 1.7, y: p.y + ny * q * 1.8 + p.vy / s * 1.7, vx: Math.cos(a + q * 0.7) * v, vy: Math.sin(a + q * 0.7) * v, t: 0, l: 0.22 + Math.random() * 0.42, r: 0.08 + Math.random() * 0.24 }); }
      } else for (let i = 0; i < 2; i++) { const w = i ? -ph : ph, push = Math.max(0, w) * p.pushing; m.strokeStyle = `rgba(88,122,148,${0.1 + push * 0.2})`; m.lineWidth = 0.09; m.beginPath(); m.moveTo(...L[i]); m.lineTo(...F[i]); m.stroke(); m.strokeStyle = `rgba(255,255,255,${0.22 + push * 0.3})`; m.lineWidth = 0.1 + push * 0.12; m.beginPath(); m.moveTo(L[i][0] + 0.09, L[i][1] + 0.09); m.lineTo(F[i][0] + 0.09, F[i][1] + 0.09); m.stroke(); }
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

  drawPuck(M, dt) {
    const g = this.g, p = M.puck, v = hyp(p.vx, p.vy), T = this.trail, z = p.z, [x, y] = this.up(p.x, p.y, z); if (dt > 0) T.push([x, y]); const hot = p.shot && v > 100; while (T.length > (hot ? 13 : 9)) T.shift();
    if (!p.c && v > 42 && T.length > 2) { // one tapering streak, thin and faint where it began
      const n = T.length, A = [], B = [], wd = hot ? 0.44 : 0.33; for (let i = 0; i < n; i++) { const a = T[Math.max(0, i - 1)], b = T[Math.min(n - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, w = wd * i / (n - 1), nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w; A.push([T[i][0] + nx, T[i][1] + ny]); B.unshift([T[i][0] - nx, T[i][1] - ny]); }
      const f = g.createLinearGradient(...T[0], ...T[n - 1]); f.addColorStop(0, 'rgba(24,30,38,0)'); f.addColorStop(1, `rgba(24,30,38,${hot ? 0.5 : 0.32})`); g.fillStyle = f; g.beginPath(); for (const q of A.concat(B)) g.lineTo(...q); g.closePath(); g.fill();
    }
    // its shadow stays on the ice, wider and fainter the higher it flies, so the gap between the two tells how high it is
    const sr = 0.58 + z * 0.07; g.fillStyle = `rgba(22,42,62,${0.42 / (1 + z * 0.22)})`; g.beginPath(); g.ellipse(p.x + 0.12 + z * 0.1, p.y - 0.16 - z * 0.14, sr, sr, 0, 0, TAU); g.fill();
    // a flat disc with an edge. Off a stick or a skate it wobbles, and the picture of it narrows as it tips up
    const r = 0.55 * (1 + z * 0.02), w = p.wob || 0, sp = p.spin * 0.6, sq = 1 - 0.72 * w * Math.abs(Math.sin(p.spin * 1.7 + this.time * 9)), a = sp * 0.35, e = 0.13 + (1 - sq) * 0.2, ex = -Math.sin(a) * e, ey = Math.cos(a) * e, st = v > 55 && !p.c ? Math.min(0.5, v * 0.0035) : 0;
    if (st) { g.strokeStyle = 'rgba(12,14,17,.45)'; g.lineWidth = r * 1.7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - p.vx / v * st * 2.4, y - p.vy / v * st * 2.4); g.stroke(); }
    g.fillStyle = '#07080a'; g.beginPath(); g.ellipse(x - ex * 0.5, y - ey * 0.5, r, r * sq, a, 0, TAU); g.ellipse(x + ex * 0.5, y + ey * 0.5, r, r * sq, a, 0, TAU); g.fill(); g.fillStyle = '#23272c'; g.beginPath(); g.ellipse(x + ex * 0.5, y + ey * 0.5, r * 0.86, r * 0.86 * sq, a, 0, TAU); g.fill();
    g.save(); g.translate(x + ex * 0.5, y + ey * 0.5); g.rotate(a); g.scale(1, sq); g.rotate(sp); g.strokeStyle = 'rgba(214,222,228,.5)'; g.lineWidth = 0.09; g.beginPath(); g.arc(0, 0, r * 0.48, 0.3, 2.4); g.stroke(); g.restore(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 0.06; g.beginPath(); g.ellipse(x + ex * 0.5, y + ey * 0.5, r * 0.84, r * 0.84 * sq, a, 1.2, 2.6); g.stroke();
  }
  // where the person aimed in the net, and the flash of a puck on the iron
  marksman(dt) {
    const g = this.g; for (const f of this.fx) if (f.z !== undefined) { const u = f.t / 0.32, [x, y] = this.up(f.x, f.y, f.z), r = 0.75 + (1 - u) * 0.9; g.globalAlpha = Math.min(1, 1.6 * (1 - u)); g.strokeStyle = '#fff'; g.lineWidth = 0.42; for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(x, y, r, 0, TAU); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * r * 0.55, y + b * r * 0.55); g.lineTo(x + a * r * 1.5, y + b * r * 1.5); } g.stroke(); g.strokeStyle = '#d0202e'; g.lineWidth = 0.2; } g.globalAlpha = 1; }
    const q = this.ring; if (q && (q.t += dt) < 0.22) { const [x, y] = this.up(q.x, q.y, q.z), u = 1 - q.t / 0.22; g.strokeStyle = `rgba(255,236,190,${u})`; g.lineWidth = 0.2; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, r = 0.5 + (1 - u) * 2; g.moveTo(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); } else this.ring = null;
  }

  rings(M, ui) {
    const g = this.g, u = M.user; if (u < 0 || !ui) return; const T = M.teams[u], c = M.puck.c, live = M.state === 'play';
    for (const p of T.sk) { if (!live) break; const on = p === c; g.lineWidth = on ? 0.42 : 0.16; g.globalAlpha = on ? 0.95 : T.has ? 0.5 : 0.22; g.strokeStyle = T.def.color; g.beginPath(); g.arc(p.x, p.y, on ? 3.3 + Math.sin(this.time * 7) * 0.1 : 2.9, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    // your goalie has the puck: the ring runs out like a clock, and then he covers it
    if (live && c === T.g && c.how !== 'cover') { const left = M.crease(c) ? clamp(1 - (M.t - c.heldT) / root.Hockey.G.hold, 0, 1) : 1; g.lineWidth = 0.16; g.globalAlpha = 0.4; g.strokeStyle = T.def.color; g.beginPath(); g.arc(c.x, c.y, 4.2, 0, TAU); g.stroke(); g.globalAlpha = 0.95; g.lineWidth = 0.5; g.beginPath(); g.arc(c.x, c.y, 4.2, Math.PI / 2, Math.PI / 2 + TAU * left); g.stroke(); g.globalAlpha = 1; }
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

  // ---------- a player, seen from the rafters ----------
  // The pose is worked out in feet around the player: feet and hips from the skating, chest, arms and stick from what he is doing.
  // Everything runs through springs, so one motion always flows into the next.
  rig(p, M, dt) {
    const hs = p.a.left ? 1 : -1, pk = M.puck, mine = pk.c === p, H = p.hip, T = p.face, amp = p.pushing, br = p.brake, sp = hyp(p.vx, p.vy); let q = this.rigs.get(p); const fresh = !q;
    if (fresh) this.rigs.set(p, q = { ft: [[0, 0, 0, 0], [0, 0, 0, 0]], bv: [0, 0], one: 0, cr: 0.6, head: T, w: 0, hx: 0, hy: 0, kn: 0, z: 0, gl: 0 });
    const D = fresh ? 1 : dt, ease = r => 1 - Math.exp(-D * r), c = p.clip, C = c && CLIPS[c.k], ct = c ? M.t - c.t0 : 0, wind = p.wind > 0;
    // how much of the shooting motion is blended in
    let w = 0, K = null; if (C && ct > -C.pre && ct < C.post) { K = clipAt(C, ct); w = Math.min(1, smooth(clamp((ct + C.pre) / 0.1, 0, 1)), smooth(clamp((C.post - ct) / 0.22, 0, 1))); } q.w = w;
    const A = c ? c.a : 0, aim = (x, y) => { const v = rot(A, x, y * hs); return [v[0] * S, v[1] * S]; };

    // ---- feet
    const cyc = (p.stride / TAU) % 1, alat = -p.ax * Math.sin(H) + p.ay * Math.cos(H), t = sgn(alat), cx = clamp((Math.abs(alat) - 9) / 11, 0, 1) * amp * (p.bk ? 0 : 1);
    for (let i = 0; i < 2; i++) {
      const sd = i ? -1 : 1, u = (cyc + (i ? 0.5 : 0)) % 1; let x, y, r, z = 0;
      if (p.bk) { const a = u * TAU, o = Math.max(0, Math.sin(a)); x = 0.1 + 0.5 * Math.cos(a); y = 0.46 + 0.55 * o; r = -0.55 * Math.sin(a) * Math.cos(a) - 0.25 * o; } // C-cuts
      else if (u < 0.42) { const e = smooth(u / 0.42); x = lerp(0.45, -1.2, e); y = lerp(0.22, 1.36, e); r = lerp(0.12, 0.8, e); }          // push out and back to full extension
      else if (u < 0.54) { const e = (u - 0.42) / 0.12; x = lerp(-1.2, -1.55, e); y = lerp(1.36, 1.2, e); r = 0.85; z = e * 0.35; }            // toe leaves the ice
      else { const e = smooth((u - 0.54) / 0.46); x = lerp(-1.55, 0.45, e); y = lerp(1.2, 0.22, Math.min(1, e * 1.35)); r = lerp(0.85, 0.12, e); z = 0.35 * (1 - e); } // low recovery under the body
      let fx = lerp(0.14 * sd * (Math.floor(p.seed) % 2 ? 1 : -1), x, amp), fy = sd * lerp(0.44, y, amp), fr = sd * lerp(0.05, r, amp);
      if (cx > 0) { let X, Y; if (sd === -t) { X = u < 0.42 ? lerp(0.5, -0.5, u / 0.42) : 0.5; Y = u < 0.42 ? lerp(t * 0.35, -t * 0.95, smooth(u / 0.42)) : lerp(-t * 0.95, t * 0.6, smooth((u - 0.42) / 0.58)); } else { X = u < 0.42 ? lerp(0.1, -0.85, u / 0.42) : lerp(-0.85, 0.15, (u - 0.42) / 0.58); Y = u < 0.42 ? lerp(t * 0.5, -t * 0.65, smooth(u / 0.42)) : lerp(-t * 0.65, t * 0.5, smooth((u - 0.42) / 0.58)); } fx = lerp(fx, X, cx); fy = lerp(fy, Y, cx); fr = lerp(fr, t * 0.3, cx); } // crossovers
      if (br > 0) { fx = lerp(fx, 0.24 * sd, br); fy = lerp(fy, sd * 0.72, br); fr = lerp(fr, 0, br); z *= 1 - br; }
      let W = rot(H, fx * S, fy * S), ang = H + fr;
      if (K && w) { const front = sd === -hs, V = front ? aim(K[9], K[10]) : aim(K[11], K[12]), a2 = front ? A + hs * (0.25 - (K[17] || 0) * 0.2) : A + hs * (0.35 + K[16] * 0.55); W = [lerp(W[0], V[0], w), lerp(W[1], V[1], w)]; ang += angDiff(a2, ang) * w; z = lerp(z, front ? K[17] || 0 : K[13], w); }
      const f = q.ft[i], k = ease(w ? 45 : 30); f[0] += (W[0] - f[0]) * k; f[1] += (W[1] - f[1]) * k; f[2] = fresh ? ang : f[2] + angDiff(ang, f[2]) * k; f[3] += (z - f[3]) * k;
    }
    // ---- upper body: leans into turns and starts, sits back in a stop, rolls over the gliding leg
    const roll = Math.sin(cyc * TAU), lx = clamp(p.ax * 0.04, -1.1, 1.1), ly = clamp(p.ay * 0.04, -1.1, 1.1), sway = rot(H, 0.18 * S * amp + (p.bk ? -0.1 : 0), -0.27 * S * amp * roll);
    let ux = lx + sway[0], uy = ly + sway[1]; if (K) { const V = aim(K[5], K[6]); ux = lerp(ux, V[0], w); uy = lerp(uy, V[1], w); }
    const ku = ease(w ? 30 : 13); q.ux = fresh ? ux : q.ux + (ux - q.ux) * ku; q.uy = fresh ? uy : q.uy + (uy - q.uy) * ku;
    q.T = T + 0.1 * amp * roll * (p.bk ? -0.5 : 1) + (p.stun > 0 ? Math.sin(p.stun * 19) * 0.3 : 0);
    q.cr += (lerp(0.8, 1, clamp(Math.max(amp, w, br, mine ? 0.75 : 0, sp / 26), 0, 1)) - q.cr) * ease(7); q.kn = K ? K[16] * w : 0; q.kx = K ? aim(K[14], K[15]) : [0, 0];
    // eyes on the puck, or on the net while shooting
    const wantH = K && ct > -0.05 ? A : Math.atan2(pk.y - p.y, pk.x - p.x), la = q.T + clamp(angDiff(mine && !K ? (sp > 3 ? Math.atan2(p.vy, p.vx) : T) : wantH, q.T), -1.15, 1.15); q.head = fresh ? la : q.head + angDiff(la, q.head) * ease(9);

    // ---- stick blade
    const Q = (x, y) => { const v = rot(q.T, x * S, y * S); return [v[0] + q.ux, v[1] + q.uy]; }, dx = pk.x - p.x, dy = pk.y - p.y, dp = hyp(dx, dy), P = pk.pass; let tb, rate = 13, solo = 0, z = 0, cup = 0;
    if (mine && !wind) { // blade sits behind the puck and hops over it when the direction changes
      const n = Math.sin(T), o = Math.cos(T), lat = -dx * n + dy * o, dl = (lat - (q.lat === undefined ? lat : q.lat)) / Math.max(D, 0.008); q.lat = lat; q.dl = (q.dl || 0) + (dl - (q.dl || 0)) * ease(18); cup = -clamp(q.dl * 0.05, -1, 1) * 0.52; const v = rot(T, -0.12 * S, cup); tb = [dx + v[0], dy + v[1]]; rate = 60; if (Math.abs(q.dl) < 5 && p.rush < 0.4) z = 0.12; solo = p.rush > 0.6 ? 0.55 : 0;
    } else {
      q.lat = undefined; const idle = 0.25 * Math.sin(M.t * 1.1 + p.seed), race = amp > 0.55 && sp > 15 && dp > 13 && !p.bk; solo = race ? 1 : p.bk ? 0.75 : 0;
      tb = race ? Q(2.35, hs * 0.5 - 0.75 * roll) : p.bk ? Q(2.75, -hs * 0.25 + idle) : Q(2.6, hs * 0.8 + idle - 0.3 * amp * roll);
      if (P && P.to === p && dp < 22 && !p.one) { const v = hyp(pk.vx, pk.vy) || 1, al = clamp(-(dx * pk.vx + dy * pk.vy) / v, 0, dp), mx = dx + pk.vx / v * al, my = dy + pk.vy / v * al, l = hyp(mx, my) || 1, m = clamp(l, 2.4 * S * 0.8, 3 * S) / l; tb = [mx * m, my * m]; rate = 20; solo = 0; } // present the blade for the pass
      else if (!P && !pk.c && dp < 8 && p.role === 'puck race') { const m = Math.min(1, 3.1 * S / dp); tb = [dx * m, dy * m]; rate = 18; }
      else if (c && c.k === 'poke' && ct < 0.3) { const e = Math.sin(clamp(ct / 0.3, 0, 1) * Math.PI), m = 3.3 * S / (hyp(c.x - p.x, c.y - p.y) || 1), v = [(c.x - p.x) * Math.min(1, m), (c.y - p.y) * Math.min(1, m)]; tb = [lerp(tb[0], v[0], e), lerp(tb[1], v[1], e)]; rate = 34; solo = Math.max(solo, e); }
      else if (!p.T.has && pk.c && dp < 15) { const m = 2.95 * S / dp; tb = [lerp(tb[0], dx * m, 0.75), lerp(tb[1], dy * m, 0.75)]; rate = 14; solo = Math.max(solo, 0.6); } // stick in the lane
      if (c && c.k === 'pass' && ct < 0.34) { const e = ct < 0.06 ? ct / 0.06 : 1 - smooth((ct - 0.06) / 0.28), v = rot(A, 3.05 * S, 0); tb = [lerp(tb[0], v[0], e), lerp(tb[1], v[1], e)]; rate = 40; solo = 0; z = ct > 0.05 ? 0.3 * e : 0; }
    }
    const yay = !K && M.state === 'dead' && M.why === 'goal' && M.scored === p.T.id && M.goals.length ? (M.goals[M.goals.length - 1].who === p.a ? 1 : 0.75) : 0; q.yay = (q.yay || 0) + ((yay ? yay : 0) - (q.yay || 0)) * ease(6);
    if (q.yay > 0.05) { const v = Q(1.5 + 0.2 * Math.sin(M.t * 7 + p.seed), hs * -1.75); tb = [lerp(tb[0], v[0], q.yay), lerp(tb[1], v[1], q.yay)]; z = lerp(z, 1.05, q.yay); solo = Math.max(solo, q.yay); } // stick in the air
    const kb = ease(rate); if (fresh) { q.bx = tb[0]; q.by = tb[1]; } else { q.bx += (tb[0] - q.bx) * kb; q.by += (tb[1] - q.by) * kb; }
    if (K) { const V = aim(K[2], K[3]), e = Math.max(w, wind ? 1 : 0) * (ct > C.post - 0.3 ? w : 1); q.bx = lerp(q.bx, V[0], e); q.by = lerp(q.by, V[1], e); z = lerp(z, K[4], w); solo = 0; }
    q.z += (z - q.z) * ease(30); q.one += (solo - q.one) * ease(9);
    // ---- hands: top hand by the hip, bottom hand down the shaft or swinging free
    const n = rot(-q.T, q.bx - q.ux, q.by - q.uy), bl = clamp(n[1] / S, -3, 3); let th = q.yay > 0.4 ? Q(0.75, -hs * 1.35) : Q(0.98 - Math.abs(bl) * 0.07, -hs * 0.52 + bl * 0.16); if (K) { const V = aim(K[7], K[8]); th = [lerp(th[0], V[0], w), lerp(th[1], V[1], w)]; }
    if (fresh) { q.hx = th[0]; q.hy = th[1]; } const kh = ease(w ? 60 : 26); q.hx += (th[0] - q.hx) * kh; q.hy += (th[1] - q.hy) * kh;
    { const f = K ? w * Math.exp(-(((ct + 0.012) / 0.05) ** 2)) * (c.k === 'snap' ? 0.62 : 1) : 0; q.fx = [Math.cos(A) * f, Math.sin(A) * f]; } // the shaft bows towards the target as he leans on it
    const lo = [lerp(q.hx, q.bx, 0.36), lerp(q.hy, q.by, 0.36)], fr = q.yay > 0.05 ? Q(lerp(0.35, 0.9, q.yay), hs * lerp(1.12, 1.55, q.yay)) : Q(0.35 + 0.75 * roll * amp * hs, hs * 1.12); q.lx = lerp(lo[0], fr[0], q.one); q.ly = lerp(lo[1], fr[1], q.one); q.hs = hs; return q;
  }

  // tapered limb with a dark edge, base colour and a lit side
  limb(ax, ay, bx, by, ra, rb, col, hi, k = 1) {
    const g = this.g, a = Math.atan2(by - ay, bx - ax); g.beginPath(); g.arc(ax, ay, ra, a + Math.PI / 2, a - Math.PI / 2); g.arc(bx, by, rb, a - Math.PI / 2, a + Math.PI / 2); g.closePath(); g.strokeStyle = 'rgba(14,20,30,.62)'; g.lineWidth = 0.14 * k; g.stroke(); g.fillStyle = col; g.fill(); g.lineCap = 'round'; g.strokeStyle = 'rgba(8,16,28,.2)'; g.lineWidth = Math.min(ra, rb) * 0.6; g.beginPath(); g.moveTo(ax + ra * 0.42, ay - ra * 0.46); g.lineTo(bx + rb * 0.42, by - rb * 0.46); g.stroke();
    if (hi) { g.strokeStyle = hi; g.lineWidth = Math.min(ra, rb) * 0.55; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax - ra * 0.25, ay + ra * 0.3); g.lineTo(bx - rb * 0.25, by + rb * 0.3); g.stroke(); }
  }
  joint(ax, ay, bx, by, l1, l2, px, py) { // two-bone reach, bending towards (px, py)
    const dx = bx - ax, dy = by - ay, d = Math.max(0.01, hyp(dx, dy)), k = Math.max(1, d / (l1 + l2) * 1.02); l1 *= k; l2 *= k; const m = clamp((d * d + l1 * l1 - l2 * l2) / (2 * d), 0, l1), h = Math.min(0.62 * S, Math.sqrt(Math.max(0, l1 * l1 - m * m))), nx = -dy / d, ny = dx / d, sg = nx * px + ny * py > 0 ? 1 : -1; return [ax + dx / d * m + nx * h * sg, ay + dy / d * m + ny * h * sg];
  }

  player(p, M, fr) {
    if (p.pos === 'G') return this.goalie(p, M);
    const q = this.rigs.get(p); if (!q) return; const g = this.g, K = p.T.def.kit, hs = q.hs, white = !!K.white, sock = K.sock || K.body, lit = white ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.17)', second = white ? K.dark : '#fff';
    const [tx, ty] = this.tilt(p.x, p.y), L = (v, z) => [v[0] + tx * z, v[1] + ty * z]; // the taller the part of him, the further it leans out
    g.save(); g.translate(p.x + p.vx * fr, p.y + p.vy * fr); g.lineJoin = 'round';
    const low = rot(p.hip, -0.42 * S * q.cr, 0), hz = 2.2 - q.kn * 0.8, hip = L([low[0] + q.ux * 0.45, low[1] + q.uy * 0.45], hz), fwd = rot(p.hip, 1, 0);
    // two rings round a limb
    const bands = (a, b, ra, rb, B) => { const l = hyp(b[0] - a[0], b[1] - a[1]); if (l < 0.4) return; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; g.lineCap = 'butt'; for (const [t, w, c] of B) { const x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), r = lerp(ra, rb, t); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - uy * r, y + ux * r); g.quadraticCurveTo(x + ux * r * 0.35, y + uy * r * 0.35, x + uy * r, y - ux * r); g.stroke(); } };
    // legs: pants to the knee with a stripe down the side, striped sock and skate; a dropped knee puts the shin flat on the ice
    for (let i = 0; i < 2; i++) {
      const sd = i ? -1 : 1, f = q.ft[i], j = rot(p.hip, 0, sd * 0.36 * S), a = [hip[0] + j[0], hip[1] + j[1]], back = sd === hs, z = f[3], F = L(f, z * 1.4); let kn = this.joint(a[0], a[1], F[0], F[1], 0.8 * S, 0.78 * S, fwd[0] + j[0] * 0.25, fwd[1] + j[1] * 0.25);
      if (q.kn > 0 && back) kn = [lerp(kn[0], q.kx[0], q.kn), lerp(kn[1], q.kx[1], q.kn)];
      const n = Math.cos(f[2]), o = Math.sin(f[2]); g.fillStyle = `rgba(22,42,62,${0.26 - z * 0.2})`; g.beginPath(); g.ellipse(f[0] + 0.5 * z + 0.1, f[1] - 0.6 * z - 0.14, 1.05, 0.36, f[2], 0, TAU); g.fill();
      g.save(); g.translate(F[0], F[1]); g.rotate(f[2]); g.scale(S, S); g.drawImage(this.boot(), -0.8, -0.3, 1.6, 0.6); g.restore();
      const an = [F[0] - n * 0.28 * S + tx * 0.5, F[1] - o * 0.28 * S + ty * 0.5]; this.limb(kn[0], kn[1], an[0], an[1], 0.27 * S, 0.19 * S, sock, lit); bands(kn, an, 0.27 * S, 0.19 * S, [[0.4, 0.17, second], [0.56, 0.3, K.trim], [0.72, 0.17, second]]);
      this.limb(a[0], a[1], kn[0], kn[1], 0.43 * S, 0.33 * S, K.pants, 'rgba(255,255,255,.13)');
      { const v = rot(p.hip, 0, sd), c = K.trim === K.pants ? K.body : K.trim; g.strokeStyle = c; g.lineWidth = 0.15; g.lineCap = 'butt'; g.beginPath(); g.moveTo(a[0] + v[0] * 0.3 * S, a[1] + v[1] * 0.3 * S); g.lineTo(kn[0] + v[0] * 0.2 * S, kn[1] + v[1] * 0.2 * S); g.stroke(); }
    }
    g.fillStyle = K.pants; g.beginPath(); g.ellipse(hip[0], hip[1], 0.5 * S, 0.72 * S, p.hip, 0, TAU); g.fill();
    const high = q.z > 0.55, sz = 3.5 - q.kn * 0.9, sh = rot(q.T, 0.1 * S, 0); sh[0] += q.ux; sh[1] += q.uy; const Sh = L(sh, sz), hz2 = 2.5 - q.kn * 0.6 + q.z * 0.8 + q.yay * 2, top = L([q.hx, q.hy], hz2), bot = L([q.lx, q.ly], lerp(1.7, 2.6, q.one) + (q.yay > 0.05 ? q.yay * 3.4 : q.z * 1.2)), tip = L([q.bx, q.by], q.z * 3.4);
    const stick = () => {
      if (K.zebra) return; const [hx, hy] = top, [bx, by] = tip, ba = Math.atan2(by - hy, bx - hx), n = Math.cos(ba), o = Math.sin(ba), e = ba - hs * 0.5, [fx, fy] = q.fx, { tape, shaft, brand } = this.gear(p);
      // its shadow on the ice, then the shaft: a long thin box, taped knob at the top, bowing when he shoots
      g.strokeStyle = `rgba(22,42,62,${0.24 - q.z * 0.1})`; g.lineCap = 'round'; g.lineWidth = 0.26; g.beginPath(); g.moveTo(lerp(q.hx, q.bx, 0.3) + 0.5, lerp(q.hy, q.by, 0.3) - 0.6); g.lineTo(q.bx + 0.1 + q.z, q.by - 0.12 - 1.2 * q.z); g.lineTo(q.bx + 0.1 + q.z + Math.cos(e) * 1.1, q.by - 0.12 - 1.2 * q.z + Math.sin(e) * 1.1); g.stroke();
      const x0 = hx - n * 0.55, y0 = hy - o * 0.55, x1 = bx - n * 0.35, y1 = by - o * 0.35, mx = (x0 + x1) / 2 + fx * 1.5, my = (y0 + y1) / 2 + fy * 1.5, at = t => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * mx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * my + t * t * y1], run = (a, b) => { g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(...at(lerp(a, b, i / 6))); };
      g.lineCap = 'butt'; run(0, 1); g.strokeStyle = 'rgba(8,10,14,.6)'; g.lineWidth = 0.35; g.stroke(); g.strokeStyle = shaft; g.lineWidth = 0.24; g.stroke(); run(0.5, 0.86); g.strokeStyle = brand; g.lineWidth = 0.13; g.stroke(); run(0, 1); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 0.05; g.stroke(); g.lineCap = 'round'; run(0, 0.09); g.strokeStyle = '#f3f5f6'; g.lineWidth = 0.34; g.stroke();
      // blade: heel, a curve to the forehand, rounded toe; tape wound round it
      const B = (u, v) => { const c = u * u * 0.34, X = u * 1.72, Y = -hs * (c + v); return [x1 + Math.cos(e + hs * 0.18) * X - Math.sin(e + hs * 0.18) * Y, y1 + Math.sin(e + hs * 0.18) * X + Math.cos(e + hs * 0.18) * Y]; };
      g.beginPath(); g.moveTo(...B(-0.06, -0.15)); for (const u of [0.25, 0.5, 0.75, 0.94]) g.lineTo(...B(u, -0.17)); g.quadraticCurveTo(...B(1.08, 0), ...B(0.92, 0.17)); for (const u of [0.7, 0.45, 0.2]) g.lineTo(...B(u, 0.16)); g.lineTo(...B(-0.06, 0.12)); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = 'rgba(8,10,14,.75)'; g.lineWidth = 0.13; g.stroke(); g.fillStyle = tape; g.fill();
      g.strokeStyle = tape === '#0c0e11' ? 'rgba(255,255,255,.2)' : 'rgba(20,28,38,.35)'; g.lineWidth = 0.05; g.beginPath(); for (const u of [0.18, 0.34, 0.5, 0.66, 0.82]) { g.moveTo(...B(u, -0.16)); g.lineTo(...B(u + 0.05, 0.15)); } g.stroke(); g.strokeStyle = 'rgba(255,255,255,.42)'; g.beginPath(); g.moveTo(...B(0.05, 0.12)); g.lineTo(...B(0.5, 0.13)); g.lineTo(...B(0.9, 0.13)); g.stroke();
    };
    const arm = (sd, [hx, hy]) => {
      const a = L(rot(q.T, 0.06 * S, sd * 0.93 * S), sz); a[0] += q.ux; a[1] += q.uy; const out = rot(q.T, -0.2, sd), e = this.joint(a[0], a[1], hx, hy, 0.82 * S, 0.8 * S, out[0], out[1]), f = Math.atan2(hy - e[1], hx - e[0]), w = [hx - Math.cos(f) * 0.3, hy - Math.sin(f) * 0.3];
      this.limb(a[0], a[1], e[0], e[1], 0.43 * S, 0.35 * S, K.body, lit); this.limb(e[0], e[1], w[0], w[1], 0.35 * S, 0.27 * S, K.body, lit); if (K.zebra) { bands(a, e, 0.4 * S, 0.33 * S, [[0.35, 0.2, '#16191d'], [0.8, 0.2, '#16191d']]); bands(e, w, 0.33 * S, 0.25 * S, [[0.3, 0.2, '#16191d'], [0.75, 0.2, '#16191d']]); if (K.arm) bands(a, e, 0.41 * S, 0.34 * S, [[0.6, 0.42, K.arm]]); this.limb(w[0], w[1], hx, hy, 0.2, 0.24, '#d9a98a'); return; }
      bands(e, w, 0.35 * S, 0.27 * S, [[0.34, 0.12, second], [0.52, 0.26, K.trim], [0.7, 0.12, second]]);
      g.save(); g.translate(hx, hy); g.rotate(f); g.scale(S, S * sd); g.drawImage(this.mitt(p), -0.5, -0.5, 1, 1); g.restore();
    };
    const torso = () => { g.save(); g.translate(Sh[0], Sh[1]); g.rotate(q.T); g.scale(S * q.cr, -S); g.drawImage(this.sprite(p), -2.2, -2.2, 4.4, 4.4); g.restore(); };
    const upper = () => { stick(); arm(-hs, top); arm(hs, bot); };
    if (high) { torso(); upper(); } else { upper(); torso(); }
    const hd = L(rot(q.T, 0.5 * S * q.cr, 0), 0.9); g.save(); g.translate(Sh[0] + hd[0] + q.ux * 0.25, Sh[1] + hd[1] + q.uy * 0.25); g.rotate(q.head); g.scale(S, -S); g.drawImage(this.head(p), -0.9, -0.9, 1.8, 1.8); g.restore(); g.restore();
  }

  // what the goalie is doing, for both views: how far into a save, how low, which pad, how far he reaches
  guard(p, M) {
    const v = p.sv, age = v ? M.t - v.t0 : 9, keep = v && (v.held ? 3.2 : v.keep || 0.5), sad = p.sad !== undefined && M.state === 'goal' && M.t - p.sad < 6;
    // how far into the save he is: out fast, held, then back to his stance
    const ex = age < 0 || age > keep + 0.35 ? 0 : age < 0.13 ? 1 - (1 - age / 0.13) ** 2 : age < keep ? 1 : 1 - (age - keep) / 0.35, k = ex > 0 ? v.k : '', low = k === 'pad' || k === 'stick' || k === 'cover';
    const post = p.post ? sgn(-p.post * Math.sin(p.face)) || 1 : 0; p.pz = lerp(p.pz || 0, post, 0.2);
    const dn = p.dn = lerp(p.dn || 0, p.down > 0.05 || p.slide > 0 || sad || (ex > 0 && low) ? 1 : ex > 0 ? 0.62 : Math.abs(p.pz) * 0.55, 0.3), sh = Math.sin(p.stride * 2.2) * clamp(hyp(p.vx, p.vy) / 9, 0, 1) * 0.13 * (1 - dn), kick = k === 'pad' ? sgn(v.off) * ex : p.slide > 0 ? -p.slideX * sgn(Math.sin(p.face) || 1) * -0.75 : 0, reach = v ? clamp(Math.abs(v.off) / S, 0.9, 2.5) : 1;
    const lean = ex > 0 && v ? clamp(v.off / S, -1, 1) * ex * (k === 'chest' || k === 'cover' ? 0.2 : 0.75) : 0;
    return { v, ex, k, dn, sh, kick, reach, lean, sad };
  }
  // outline round a cloud of points, added to the path
  hull(L) {
    const g = this.g, s = L.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = A => { const o = []; for (const p of A) { while (o.length > 1 && (o[o.length - 1][0] - o[o.length - 2][0]) * (p[1] - o[o.length - 2][1]) - (o[o.length - 1][1] - o[o.length - 2][1]) * (p[0] - o[o.length - 2][0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; };
    const h = half(s).concat(half(s.reverse())); if (h.length < 3) return; g.moveTo(h[0][0], h[0][1]); for (let i = 1; i < h.length; i++) g.lineTo(h[i][0], h[i][1]); g.closePath();
  }
  goalie(p, M) {
    const g = this.g, K = p.T.def.kit, hs = p.a.left ? 1 : -1, { v, ex, k, dn, sh, kick, reach, lean, sad } = this.guard(p, M), [u0, u1] = rot(-p.face, ...this.tilt(p.x, p.y).map(q => q / S)), P = (x, y, z) => [x + u0 * z, y + u1 * z], EDGE = 'rgba(14,20,30,.6)', one = K.white ? K.trim : K.body, two = K.white ? K.dark : K.trim;
    const quad = (L, c) => { g.beginPath(); for (const q of L) g.lineTo(...q); g.closePath(); g.fillStyle = c; g.fill(); };
    g.save(); g.translate(p.x, p.y); g.rotate(p.face); g.scale(S, S); g.lineJoin = g.lineCap = 'round';
    // Leg pads, 38 by 11 inches: standing, the faces look at the shooter and lean back; down in the butterfly they lie along the ice from the knees
    // out, with the face still to him; one is kicked out to a low shot, or laid along the post
    const pads = [1, -1].map(sd => {
      const kk = Math.max(0, kick * sd), at = Math.max(0, p.pz * sd), w = dn * (1 - at * 0.35), ext = kk * (k === 'pad' ? clamp(reach - 1.3, 0, 0.7) : 0.3), j = sh * sd, a = [0.42, sd * (lerp(0.43, 0.2, w) + ext * 0.6) + j, lerp(2.9, 0.62, w)], b = [lerp(0.62, 0.36 - at * 0.2, w), sd * (lerp(0.66, 1.86, w) + ext) + j, lerp(0.3, 0.62, w)], wy = (1 - w) * 0.39, wz = w * 0.6;
      const c = (t, s, f) => P(lerp(a[0], b[0], t) + f * 0.17, lerp(a[1], b[1], t) + s * wy, Math.max(0, lerp(a[2], b[2], t) + s * wz)); return { sd, w, a, b, c };
    });
    for (const { sd, w, b, c } of pads) { // the skate sticks out at the end of it
      const s = P(b[0] - 0.1, b[1] + sd * 0.2 * w, 0.2); g.fillStyle = '#14171b'; g.save(); g.translate(...s); g.rotate(sd * w * 1.35); rr(g, -0.3, -0.15, 0.62, 0.3, 0.12); g.fill(); g.fillStyle = '#dfe7ec'; g.fillRect(-0.3, -0.03, 0.72, 0.06); g.restore();
      const all = []; for (const t of [0, 1]) for (const s of [-1, 1]) for (const f of [-1, 1]) all.push(c(t, s, f)); g.beginPath(); this.hull(all); g.strokeStyle = EDGE; g.lineWidth = 0.27; g.stroke(); g.strokeStyle = g.fillStyle = '#d3dce2'; g.lineWidth = 0.17; g.stroke(); g.fill();
      const face = (t0, t1, col) => { quad([c(t0, -1, 1), c(t0, 1, 1), c(t1, 1, 1), c(t1, -1, 1)], col); quad([c(t0, 1, -1), c(t0, 1, 1), c(t1, 1, 1), c(t1, 1, -1)], col); }, lip = (t0, t1, col) => { quad([c(t0, -1, 1), c(t0, 1, 1), c(t1, 1, 1), c(t1, -1, 1)], col); }; g.lineWidth = 0.09; g.strokeStyle = '#fbfcfd'; face(0, 1, '#fbfcfd'); quad([c(0, -1, -1), c(0, 1, -1), c(0, 1, 1), c(0, -1, 1)], '#eef2f5');
      face(0.1, 0.2, one); face(0.36, 0.5, one); face(0.5, 0.55, two); face(0.8, 0.88, two); lip(0.985, 1, 'rgba(20,30,42,.3)');
      g.strokeStyle = 'rgba(40,56,74,.3)'; g.lineWidth = 0.035; g.beginPath(); for (const t of [0.27, 0.32, 0.64, 0.7]) { g.moveTo(...c(t, -1, 1)); g.lineTo(...c(t, 1, 1)); g.lineTo(...c(t, 1, -1)); } g.moveTo(...c(0, 0.62, 1)); g.lineTo(...c(1, 0.62, 1)); g.stroke();
    }
    const by = lean * 0.45, sz = lerp(3.9, 2.9, dn), hold = 1.75 - dn * 0.5, S0 = sd => P(0.06, by + sd * 0.95, sz), arm = (h, sd) => { const a = S0(sd), e = this.joint(a[0], a[1], h[0], h[1], 0.62, 0.6, -0.4, sd); this.limb(...a, ...e, 0.36, 0.31, K.body, 'rgba(255,255,255,.22)', 0.62); this.limb(...e, ...h, 0.31, 0.24, K.body, 'rgba(255,255,255,.22)', 0.62); g.strokeStyle = K.trim; g.lineWidth = 0.13; g.lineCap = 'butt'; const m = [lerp(e[0], h[0], 0.45), lerp(e[1], h[1], 0.45)], l = hyp(h[0] - e[0], h[1] - e[1]) || 1, nx = -(h[1] - e[1]) / l * 0.32, ny = (h[0] - e[0]) / l * 0.32; g.beginPath(); g.moveTo(m[0] - nx, m[1] - ny); g.lineTo(m[0] + nx, m[1] + ny); g.stroke(); g.lineCap = 'round'; };
    // hands: x, y and height. They go where the puck is going, as high as it is
    const bh = [0.86, -hs * (1.2 + dn * 0.22) + lean * 0.4, hold + 0.7], ch = [0.7 + dn * 0.1, hs * (1.28 + dn * 0.32) + lean * 0.4, hold + 1.1], vz = v && v.z !== undefined ? clamp(v.z, 1, 4.2) : 3;
    if (k === 'glove') { ch[0] = lerp(ch[0], 0.85, ex); ch[1] = lerp(ch[1], hs * Math.max(1.5, reach), ex); ch[2] = lerp(ch[2], vz, ex); } if (k === 'blocker') { bh[0] = lerp(bh[0], 0.95, ex); bh[1] = lerp(bh[1], -hs * Math.max(1.45, reach), ex); bh[2] = lerp(bh[2], vz, ex); }
    if (k === 'chest' || k === 'cover') { const f = k === 'cover' ? 1.35 : 0.72; ch[0] = lerp(ch[0], f, ex); ch[1] = lerp(ch[1], hs * 0.25, ex); ch[2] = lerp(ch[2], k === 'cover' ? 0.4 : 2.6, ex); bh[1] = lerp(bh[1], -hs * 0.85, ex); }
    // the big stick: shaft up behind the blocker, wide paddle, blade flat on the ice in front of the five-hole
    const B = P(...bh), C = P(...ch), sw = k === 'stick' ? clamp(v.off, -0.7, 0.7) * ex : 0, up = k === 'blocker' ? ex : 0, heel = up ? [bh[0] + 0.7, bh[1] + hs * 1.15, lerp(0.1, 1.8, ex)] : [1.42, -hs * 0.42 + sw, 0.1], H = P(...heel), mid = [lerp(B[0], H[0], 0.12), lerp(B[1], H[1], 0.12)], end = P(bh[0] - (heel[0] - bh[0]) * 0.85, bh[1] - (heel[1] - bh[1]) * 0.85, bh[2] + 1.7), toe = P(heel[0] + 0.16, heel[1] + hs * 0.98, heel[2]);
    const path = (L, w, c) => { g.beginPath(); for (const q of L) g.lineTo(...q); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }; { const a = [bh[0] + 0.2, bh[1]], q = [heel[0] + 0.06, heel[1] + hs * 0.05]; path([a, q, [q[0] + 0.12, q[1] + hs * 0.95]], 0.24, 'rgba(22,42,62,.2)'); }
    path([end, B], 0.23, EDGE); path([end, B], 0.15, '#eef1f3'); path([end, [lerp(end[0], B[0], 0.12), lerp(end[1], B[1], 0.12)]], 0.23, one);
    g.lineCap = 'butt'; path([mid, H], 0.42, EDGE); path([mid, H], 0.33, '#f6f8f9'); path([[lerp(mid[0], H[0], 0.2), lerp(mid[1], H[1], 0.2)], [lerp(mid[0], H[0], 0.72), lerp(mid[1], H[1], 0.72)]], 0.12, one); g.lineCap = 'round';
    { const n = [(toe[0] + H[0]) / 2 - 0.05, (toe[1] + H[1]) / 2], blade = (w, c) => { g.beginPath(); g.moveTo(...H); g.quadraticCurveTo(...n, ...toe); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }; blade(0.36, EDGE); blade(0.27, '#f3f5f6'); g.lineCap = 'butt'; g.setLineDash([0.07, 0.05]); blade(0.25, 'rgba(22,28,36,.85)'); g.setLineDash([]); g.lineCap = 'round'; }
    // blocker: a board on the back of the hand, fifteen inches by eight, its face to the shooter
    arm(B, -hs); { const t = hs * (0.2 + up * 0.35), w = 0.3, h = 0.5, c = (x, y) => [B[0] + x * Math.cos(t) - y * Math.sin(t), B[1] + x * Math.sin(t) + y * Math.cos(t)], lift = [u0 * 1.1, u1 * 1.1], F = [c(0.06, -h * 0.8), c(0.06, h * 0.8), c(w, h * 0.8), c(w, -h * 0.8)], T = F.map(q => [q[0] + lift[0], q[1] + lift[1]]); g.beginPath(); this.hull(F.concat(T)); g.strokeStyle = EDGE; g.lineWidth = 0.2; g.stroke(); g.strokeStyle = g.fillStyle = '#fafbfc'; g.lineWidth = 0.1; g.stroke(); g.fill(); quad([c(0.12, -h * 0.72), c(0.12, -h * 0.1), c(w * 0.9, -h * 0.1), c(w * 0.9, -h * 0.72)], one); quad([c(0.12, h * 0.05), c(0.12, h * 0.25), c(w * 0.9, h * 0.25), c(w * 0.9, h * 0.05)], two); g.save(); g.translate(...c(-0.12, 0)); g.rotate(t); g.fillStyle = K.white ? K.dark : K.glove; rr(g, -0.17, -0.26, 0.34, 0.52, 0.12); g.fill(); g.restore(); }
    const glove = () => { arm([C[0] - 0.3, C[1] - hs * 0.12], hs); const s = 1.12 + (k === 'glove' ? 0.08 * ex : 0); g.save(); g.translate(...C); g.rotate(hs * (0.5 - (k === 'glove' ? ex * 0.35 : 0))); g.scale(s, s * hs); g.drawImage(this.trapper(p), -0.8, -0.8, 1.6, 1.6); g.restore(); }; if (k !== 'chest') glove();
    const O = P(-0.2, by, sz * 0.92), hang = sad ? 0.35 : 0, N = P(0.36 + hang + dn * 0.12, lean * 0.6, sz + (sad ? 0.3 : 0.9)); g.save(); g.translate(...O); g.rotate(-lean * 0.22); g.scale(1, -1); g.drawImage(this.sprite(p), -2, -2, 4, 4); g.restore(); if (k === 'chest') glove();
    g.save(); g.translate(...N); { const a = sad ? 0 : clamp(angDiff(Math.atan2(M.puck.y - p.y, M.puck.x - p.x), p.face), -1, 1); g.rotate(a * 0.8); } g.scale(1.06, -1.06); g.drawImage(this.head(p), -0.9, -0.9, 1.8, 1.8); g.restore(); g.restore();
  }
}
root.HockeyView = View;
})(window);
