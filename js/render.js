// Drawing. The ice is painted once, skate marks pile up on their own layer, and players are posed every frame.
(function (root) {
'use strict';
const { RINK, clamp, lerp, hyp, sgn, angDiff, board, CLIPS, clipAt, BODY } = root.Hockey;
const TAU = Math.PI * 2, PADX = 10, PADY = 17, S = BODY; // players are drawn larger than life so they read on a phone
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const smooth = q => q * q * (3 - 2 * q), rot = (a, x, y) => { const c = Math.cos(a), n = Math.sin(a); return [x * c - y * n, x * n + y * c]; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

class View {
  constructor(el) { this.el = el; this.zoom = 1; this.g = el.getContext('2d', { alpha: false }); this.cam = { x: 0, y: 0 }; this.parts = []; this.fx = []; this.feet = new Map(); this.rigs = new Map(); this.sprites = {}; this.trail = []; this.shake = 0; this.lamp = [0, 0]; this.bulge = [0, 0]; this.tactics = false; this.dim = 0; }

  resize() {
    const r = this.el.getBoundingClientRect(), d = Math.min(root.devicePixelRatio || 1, 2.5); this.w = r.width; this.h = r.height; this.d = d;
    this.el.width = Math.round(r.width * d); this.el.height = Math.round(r.height * d);
    this.k = Math.min(this.w / 75, this.h / 100);
    const q = clamp(this.k * d, 6, 13); if (!this.ice || Math.abs(q - this.q) > 0.6) { this.q = q; this.paintIce(); }
  }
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
    for (const e of [-1, 1]) { g.globalAlpha = 0.8; g.fillStyle = '#7fbde6'; g.beginPath(); g.arc(0, e * 89, 6, e > 0 ? Math.PI : 0, e > 0 ? TAU : Math.PI); g.closePath(); g.fill(); g.globalAlpha = 1; line(RED, 0.17, () => ring(0, e * 89, 6, e > 0 ? Math.PI : 0, e > 0 ? TAU : Math.PI)); line(RED, 0.17, () => { for (const a of [-1, 1]) { g.moveTo(a * 4, e * 85); g.lineTo(a * 4, e * 84.6); g.moveTo(a * 4, e * 85); g.lineTo(a * 3.6, e * 85); } }); line(RED, 0.17, () => seg(-6.2, e * 89, 6.2, e * 89)); }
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

  // ---------- jerseys ----------
  sprite(p) {
    const T = p.T.def, key = T.short + p.a.num + (p.pos === 'G' ? 'G' : ''); if (this.sprites[key]) return this.sprites[key];
    const K = T.kit, u = 34, c = cv(4.4 * u, 4.4 * u), g = c.getContext('2d'); g.setTransform(u, 0, 0, u, 2.2 * u, 2.2 * u); const G = p.pos === 'G';
    // x forward, y to the player's right
    const body = () => {
      const w = G ? 1.18 : 1, h = G ? 1.12 : 1; g.beginPath(); g.moveTo(0.5, -0.42 * w); g.bezierCurveTo(0.5, -0.92 * w, 0.32, -1.24 * w, 0, -1.24 * w); g.bezierCurveTo(-0.32, -1.24 * w, -0.44, -1.04 * w, -0.64, -0.84 * w);
      g.bezierCurveTo(-0.86, -0.66 * h, -1.12, -0.68 * h, -1.26, -0.5 * h); g.bezierCurveTo(-1.42, -0.28, -1.42, 0.28, -1.26, 0.5 * h); g.bezierCurveTo(-1.12, 0.68 * h, -0.86, 0.66 * h, -0.64, 0.84 * w); g.bezierCurveTo(-0.44, 1.04 * w, -0.32, 1.24 * w, 0, 1.24 * w); g.bezierCurveTo(0.32, 1.24 * w, 0.5, 0.92 * w, 0.5, 0.42 * w); g.closePath();
    };
    body(); const bg = g.createRadialGradient(0.05, -0.35, 0.1, -0.2, 0, 1.7); bg.addColorStop(0, K.body); bg.addColorStop(0.55, K.body); bg.addColorStop(1, K.dark); g.fillStyle = bg; g.fill();
    g.save(); body(); g.clip();
    g.fillStyle = K.trim; g.fillRect(-1.22, -2, 0.15, 4); g.fillStyle = K.light; g.fillRect(-1.05, -2, 0.07, 4); // hem stripes
    g.strokeStyle = K.trim; g.lineWidth = 0.15; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0.5, s * 0.62); g.quadraticCurveTo(-0.1, s * 0.72, -0.22, s * 1.4); g.stroke(); }
    const hl = g.createLinearGradient(0.5, 0, -1.3, 0); hl.addColorStop(0, 'rgba(255,255,255,.22)'); hl.addColorStop(0.35, 'rgba(255,255,255,0)'); hl.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = hl; g.fillRect(-2, -2, 4, 4); g.restore();
    body(); g.strokeStyle = 'rgba(18,24,34,.55)'; g.lineWidth = 0.07; g.stroke();
    g.save(); g.translate(-0.5, 0); g.rotate(Math.PI / 2); g.font = '800 0.98px "Sofia Sans Extra Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 0.1; g.strokeStyle = K.trim; g.fillStyle = K.num; if (K.num === '#ffffff') g.strokeStyle = K.dark; g.strokeText(p.a.num, 0, 0.05); g.fillText(p.a.num, 0, 0.05); g.restore();
    return this.sprites[key] = c;
  }
  head(p) {
    const K = p.T.def.kit, G = p.pos === 'G', key = p.T.def.short + (G ? 'mask' : 'lid'); if (this.sprites[key]) return this.sprites[key];
    const u = 60, c = cv(1.8 * u, 1.8 * u), g = c.getContext('2d'); g.setTransform(u, 0, 0, u, 0.9 * u, 0.9 * u);
    g.fillStyle = 'rgba(10,14,22,.38)'; g.beginPath(); g.ellipse(-0.07, 0.06, 0.58, 0.52, 0, 0, TAU); g.fill();
    if (!G) { g.fillStyle = '#d9a98a'; g.beginPath(); g.ellipse(0.26, 0, 0.3, 0.27, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(30,44,58,.72)'; g.beginPath(); g.ellipse(0.23, 0, 0.39, 0.36, 0, -1.25, 1.25); g.quadraticCurveTo(0.25, 0, 0.35, -0.34); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 0.035; g.beginPath(); g.ellipse(0.23, 0, 0.36, 0.33, 0, -0.9, -0.1); g.stroke(); }
    const hg = g.createRadialGradient(0.08, -0.15, 0.02, 0, 0, 0.58); hg.addColorStop(0, '#fff'); hg.addColorStop(0.25, K.helmet); hg.addColorStop(0.75, K.helmet); hg.addColorStop(1, K.dark); g.fillStyle = hg; g.beginPath(); g.ellipse(-0.02, 0, 0.47, 0.41, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(12,18,26,.55)'; g.lineWidth = 0.05; g.stroke();
    g.strokeStyle = 'rgba(12,18,26,.42)'; g.lineWidth = 0.055; for (const y of [-0.2, 0, 0.2]) { g.beginPath(); g.moveTo(-0.3, y); g.quadraticCurveTo(0, y * 1.2, 0.26, y * 0.8); g.stroke(); } g.fillStyle = 'rgba(12,18,26,.4)'; for (const y of [-0.31, 0.31]) { g.beginPath(); g.ellipse(-0.04, y, 0.14, 0.05, 0, 0, TAU); g.fill(); }
    if (G) { g.strokeStyle = 'rgba(40,50,60,.9)'; g.lineWidth = 0.05; for (const y of [-0.22, 0, 0.22]) { g.beginPath(); g.moveTo(0.3, y); g.lineTo(0.62, y * 0.8); g.stroke(); } g.beginPath(); g.arc(0.16, 0, 0.45, -0.8, 0.8); g.stroke(); }
    return this.sprites[key] = c;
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
    if (e.k === 'shot' && e.slap) { this.burst(e.x, e.y, 0, 0, 12, 13); this.shake = Math.max(this.shake, 0.4); } if (e.k === 'block') { this.burst(e.x, e.y, 0, 0, e.hard ? 9 : 5, 9); if (e.hard) this.shake = 0.5; } if (e.k === 'shot' && e.one) this.burst(e.x, e.y, 0, 0, 9, 9); if (e.k === 'goal') { this.lamp[e.team ? 0 : 1] = 3.4; this.bulge[e.team ? 0 : 1] = 1; this.shake = 0.5; }
    if (e.k === 'save') this.burst(e.x, e.y, 0, 0, 6, 8); if (e.k === 'setup') { this.trail.length = 0; this.feet.clear(); this.rigs.clear(); this.parts.length = 0; } if (e.k === 'period') this.zamboni();
  }
  burst(x, y, vx, vy, n, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = Math.random() * sp; this.parts.push({ x, y, vx: vx + Math.cos(a) * s, vy: vy + Math.sin(a) * s, t: 0, l: 0.25 + Math.random() * 0.35, r: 0.18 + Math.random() * 0.3 }); } }

  draw(M, dt, fr, ui) {
    const g = this.g, k = this.k * this.d * this.zoom, W = RINK.W + PADX, H = RINK.H + PADY, pk = M.puck; this.time = (this.time || 0) + dt;
    this.shake = Math.max(0, this.shake - dt * 5); const jx = (Math.random() - 0.5) * this.shake * 0.5, jy = (Math.random() - 0.5) * this.shake * 0.5;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#12161b'; g.fillRect(0, 0, this.el.width, this.el.height);
    const base = () => g.setTransform(k, 0, 0, -k, this.el.width / 2 - (this.cam.x + jx) * k, this.el.height / 2 + (this.cam.y + jy) * k);
    const layer = c => { g.setTransform(k / this.q, 0, 0, k / this.q, this.el.width / 2 - (this.cam.x + jx + W) * k, this.el.height / 2 + (this.cam.y + jy - H) * k); g.drawImage(c, 0, 0); };
    layer(this.ice); layer(this.marks); base();
    for (let i = 0; i < 2; i++) if (this.lamp[i] > 0) { this.lamp[i] -= dt; const y = i ? 89 : -89, a = 0.22 + 0.16 * Math.sin(this.time * 14); const s = g.createRadialGradient(0, y + sgn(y) * 10, 0, 0, y, 42); s.addColorStop(0, `rgba(232,38,48,${a * 1.7})`); s.addColorStop(1, 'rgba(232,38,48,0)'); g.fillStyle = s; g.fillRect(-W, y - 45, W * 2, 90); }

    this.rings(M, ui); if (this.tactics) this.plan(M);
    // soft shadows, thrown a little down and right
    for (const p of M.players) { const G = p.pos === 'G', q = G ? null : this.rig(p, M, dt), r = G ? 3.6 : 2.9 + q.kn * 0.5, ux = q ? q.ux : 0, uy = q ? q.uy : 0; g.drawImage(this.shadow(), p.x + 0.6 + ux - r, p.y - 0.75 + uy - r, r * 2, r * 2); }
    if (dt > 0) for (const p of M.players) this.skates(p, dt);
    this.nets(M, dt, false);
    if (!pk.hidden && pk.z < 0.5) this.drawPuck(M, dt);
    this.snow(dt); for (const p of M.players) this.player(p, M, fr);
    this.nets(M, dt, true);
    if (!pk.hidden && pk.z >= 0.5) this.drawPuck(M, dt);
    if (pk.hidden && M.state === 'faceoff') { g.fillStyle = '#14171b'; g.beginPath(); g.arc(pk.x, pk.y, 0.5, 0, TAU); g.fill(); }
    if (this.tactics) this.labels(M);
  }

  shadow() { if (this.sh) return this.sh; const c = this.sh = cv(96, 96), g = c.getContext('2d'), s = g.createRadialGradient(48, 48, 4, 48, 48, 48); s.addColorStop(0, 'rgba(22,42,62,.52)'); s.addColorStop(0.45, 'rgba(22,42,62,.3)'); s.addColorStop(1, 'rgba(22,42,62,0)'); g.fillStyle = s; g.fillRect(0, 0, 96, 96); return c; }

  skates(p, dt) {
    const s = hyp(p.vx, p.vy), m = this.mg, a = s > 1 ? Math.atan2(p.vy, p.vx) : p.face, nx = -Math.sin(a), ny = Math.cos(a), ph = Math.sin(p.stride), q = this.rigs.get(p), F = q ? q.ft.map(f => [p.x + f[0], p.y + f[1]]) : [[p.x + nx * 0.6, p.y + ny * 0.6], [p.x - nx * 0.6, p.y - ny * 0.6]], L = this.feet.get(p);
    if (q && q.kn > 0.6 && dt > 0) { const kx = p.x + q.kx[0], ky = p.y + q.kx[1]; if (q.lk && s > 1) { m.strokeStyle = 'rgba(255,255,255,.4)'; m.lineWidth = 0.9; m.beginPath(); m.moveTo(...q.lk); m.lineTo(kx, ky); m.stroke(); } else if (!q.lk) this.burst(kx, ky, p.vx * 0.5, p.vy * 0.5, 7, 6); q.lk = [kx, ky]; } else if (q) q.lk = null;
    if (L && s > 3 && hyp(L[0][0] - F[0][0], L[0][1] - F[0][1]) < 3) {
      if (p.brake > 0.25) { m.strokeStyle = `rgba(255,255,255,${0.32 * p.brake})`; m.lineWidth = 0.85; for (let i = 0; i < 2; i++) { m.beginPath(); m.moveTo(...L[i]); m.lineTo(...F[i]); m.stroke(); } m.strokeStyle = `rgba(92,124,150,${0.2 * p.brake})`; m.lineWidth = 0.1; for (let i = 0; i < 2; i++) for (const o of [-0.38, 0.38]) { m.beginPath(); m.moveTo(L[i][0] + nx * o, L[i][1] + ny * o); m.lineTo(F[i][0] + nx * o, F[i][1] + ny * o); m.stroke(); }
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
    const g = this.g; this.drift(dt, q => { const u = q.t / q.l, r = q.r * (0.7 + u * 1.5), a = 1 - u; g.fillStyle = `rgba(146,174,196,${a * 0.5})`; g.beginPath(); g.arc(q.x + 0.08, q.y - 0.12, r, 0, TAU); g.fill(); g.fillStyle = `rgba(255,255,255,${a * 0.92})`; g.beginPath(); g.arc(q.x, q.y, r * 0.86, 0, TAU); g.fill(); });
  }

  drawPuck(M, dt) {
    const g = this.g, p = M.puck, v = hyp(p.vx, p.vy), T = this.trail; T.push([p.x, p.y]); const hot = p.shot && v > 100; while (T.length > (hot ? 13 : 9)) T.shift();
    if (!p.c && v > 42 && T.length > 2) { const n = T.length; for (let i = 1; i < n; i++) { const q = i / n; g.strokeStyle = `rgba(24,30,38,${q * (hot ? 0.5 : 0.3)})`; g.lineWidth = (hot ? 1.05 : 0.75) * q; g.lineCap = 'round'; g.beginPath(); g.moveTo(...T[i - 1]); g.lineTo(...T[i]); g.stroke(); } }
    const z = p.z; if (z > 0.1) { g.fillStyle = 'rgba(22,42,62,.35)'; g.beginPath(); g.arc(p.x + 0.3 + z * 0.4, p.y - 0.35 - z * 0.5, 0.55, 0, TAU); g.fill(); }
    const r = 0.56 + z * 0.09; g.fillStyle = 'rgba(22,42,62,.4)'; g.beginPath(); g.arc(p.x + 0.13, p.y - 0.17, r, 0, TAU); g.fill(); g.fillStyle = '#0c0e11'; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill(); g.fillStyle = '#3b4148'; g.beginPath(); g.arc(p.x - 0.09, p.y + 0.11, r * 0.58, 0, TAU); g.fill();
  }

  rings(M, ui) {
    const g = this.g, u = M.user; if (u < 0 || !ui) return; const T = M.teams[u], c = M.puck.c, live = M.state === 'play';
    for (const p of T.sk) { if (!live) break; const on = p === c; g.lineWidth = on ? 0.42 : 0.16; g.globalAlpha = on ? 0.95 : T.has ? 0.5 : 0.22; g.strokeStyle = T.def.color; g.beginPath(); g.arc(p.x, p.y, on ? 3.3 + Math.sin(this.time * 7) * 0.1 : 2.9, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    // your goalie has the puck: the ring runs out like a clock, and then he covers it
    if (live && c === T.g && c.how !== 'cover') { const left = M.crease(c) ? clamp(1 - (M.t - c.heldT) / root.Hockey.G.hold, 0, 1) : 1; g.lineWidth = 0.16; g.globalAlpha = 0.4; g.strokeStyle = T.def.color; g.beginPath(); g.arc(c.x, c.y, 4.2, 0, TAU); g.stroke(); g.globalAlpha = 0.95; g.lineWidth = 0.5; g.beginPath(); g.arc(c.x, c.y, 4.2, Math.PI / 2, Math.PI / 2 + TAU * left); g.stroke(); g.globalAlpha = 1; }
    const q = M.queue; if (q) { const x = q.k === 'pass' ? q.to.x : 0, y = q.k === 'pass' ? q.to.y : 89 * T.dir, r = 3.7 + Math.sin(this.time * 16) * 0.5; g.setLineDash([1.1, 0.8]); g.lineWidth = 0.4; g.strokeStyle = '#111820'; g.beginPath(); g.arc(x, y, q.k === 'pass' ? r : r + 1.5, 0, TAU); g.stroke(); g.setLineDash([]); }
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += 1 / 60; if (f.t > 0.32) { this.fx.splice(i, 1); continue; } const x = f.p ? f.p.x : f.x, y = f.p ? f.p.y : f.y; g.strokeStyle = `rgba(17,24,32,${1 - f.t / 0.32})`; g.lineWidth = 0.36; g.beginPath(); g.arc(x, y, 2.4 + f.t * 11, 0, TAU); g.stroke(); }
  }

  plan(M) { const g = this.g; g.lineWidth = 0.22; for (const T of M.teams) for (const p of T.sk) { g.strokeStyle = T.def.color; const d = hyp(p.tx - p.x, p.ty - p.y), q = Math.min(1, 14 / (d || 1)), x = p.x + (p.tx - p.x) * q, y = p.y + (p.ty - p.y) * q; if (d < 2) continue; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(x, y); g.stroke(); g.beginPath(); g.arc(x, y, 0.45, 0, TAU); g.stroke(); } }
  labels(M) { const g = this.g, d = this.d; g.setTransform(d, 0, 0, d, 0, 0); g.font = '700 11px "Sofia Sans Extra Condensed",sans-serif'; g.textAlign = 'center'; for (const T of M.teams) for (const p of T.sk) { const [x, y] = this.toScreen(p.x, p.y), t = p.pos + ' ' + (p.role || ''); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.85)'; g.strokeText(t, x, y + 23); g.fillStyle = T.def.dark; g.fillText(t, x, y + 23); } }

  nets(M, dt, top) {
    const g = this.g; for (let i = 0; i < 2; i++) {
      const e = i ? 1 : -1; g.save(); g.translate(0, 89 * e); g.scale(1, e); if (!top) this.bulge[i] = Math.max(0, this.bulge[i] - dt * 1.6); const b = Math.sin(this.bulge[i] * 9) * this.bulge[i] * 0.7;
      const shape = () => { g.beginPath(); g.moveTo(-3.1, 0); g.bezierCurveTo(-3.5, 1.2, -3.4, 3.2, -2.2, 3.6 + b * 0.5); g.quadraticCurveTo(0, 3.95 + b, 2.2, 3.6 + b * 0.5); g.bezierCurveTo(3.4, 3.2, 3.5, 1.2, 3.1, 0); };
      if (!top) { g.save(); g.translate(0.4, -0.45 * e + 0.2); shape(); g.fillStyle = 'rgba(22,42,62,.22)'; g.fill(); g.restore(); shape(); g.fillStyle = 'rgba(214,226,234,.75)'; g.fill(); }
      else {
        g.save(); shape(); g.lineTo(-3.1, 0); g.clip(); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 0.1; g.beginPath(); for (let x = -7; x < 8; x += 0.52) { g.moveTo(x, -0.2); g.lineTo(x + 3 + b * 0.4, 4.6); g.moveTo(x, -0.2); g.lineTo(x - 3 + b * 0.4, 4.6); } g.stroke(); g.strokeStyle = 'rgba(70,92,110,.32)'; g.lineWidth = 0.045; g.stroke(); g.restore();
        g.lineCap = 'round'; shape(); g.strokeStyle = '#a81f2c'; g.lineWidth = 0.3; g.stroke(); g.beginPath(); g.moveTo(-3.08, 0); g.lineTo(3.08, 0); g.strokeStyle = '#d3303d'; g.lineWidth = 0.42; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 0.11; g.beginPath(); g.moveTo(-3, 0.07); g.lineTo(3, 0.07); g.stroke();
      }
      g.restore();
    }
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
      if (K && w) { const front = sd === -hs, V = front ? aim(K[9], K[10]) : aim(K[11], K[12]), a2 = front ? A + hs * 0.25 : A + hs * (0.35 + K[16] * 0.55); W = [lerp(W[0], V[0], w), lerp(W[1], V[1], w)]; ang += angDiff(a2, ang) * w; z = lerp(z, front ? 0 : K[13], w); }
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
    const kb = ease(rate); if (fresh) { q.bx = tb[0]; q.by = tb[1]; } else { q.bx += (tb[0] - q.bx) * kb; q.by += (tb[1] - q.by) * kb; }
    if (K) { const V = aim(K[2], K[3]), e = Math.max(w, wind ? 1 : 0) * (ct > C.post - 0.3 ? w : 1); q.bx = lerp(q.bx, V[0], e); q.by = lerp(q.by, V[1], e); z = lerp(z, K[4], w); solo = 0; }
    q.z += (z - q.z) * ease(30); q.one += (solo - q.one) * ease(9);
    // ---- hands: top hand by the hip, bottom hand down the shaft or swinging free
    const n = rot(-q.T, q.bx - q.ux, q.by - q.uy), bl = clamp(n[1] / S, -3, 3); let th = Q(0.98 - Math.abs(bl) * 0.07, -hs * 0.52 + bl * 0.16); if (K) { const V = aim(K[7], K[8]); th = [lerp(th[0], V[0], w), lerp(th[1], V[1], w)]; }
    if (fresh) { q.hx = th[0]; q.hy = th[1]; } const kh = ease(w ? 60 : 26); q.hx += (th[0] - q.hx) * kh; q.hy += (th[1] - q.hy) * kh;
    const lo = [lerp(q.hx, q.bx, 0.36), lerp(q.hy, q.by, 0.36)], fr = Q(0.35 + 0.75 * roll * amp * hs, hs * 1.12); q.lx = lerp(lo[0], fr[0], q.one); q.ly = lerp(lo[1], fr[1], q.one); q.hs = hs; return q;
  }

  // tapered limb with a dark edge, base colour and a lit side
  limb(ax, ay, bx, by, ra, rb, col, hi) {
    const g = this.g, a = Math.atan2(by - ay, bx - ax); g.beginPath(); g.arc(ax, ay, ra, a + Math.PI / 2, a - Math.PI / 2); g.arc(bx, by, rb, a - Math.PI / 2, a + Math.PI / 2); g.closePath(); g.strokeStyle = 'rgba(14,20,30,.6)'; g.lineWidth = 0.17; g.stroke(); g.fillStyle = col; g.fill();
    if (hi) { g.strokeStyle = hi; g.lineWidth = Math.min(ra, rb) * 0.55; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax - ra * 0.25, ay + ra * 0.3); g.lineTo(bx - rb * 0.25, by + rb * 0.3); g.stroke(); }
  }
  joint(ax, ay, bx, by, l1, l2, px, py) { // two-bone reach, bending towards (px, py)
    const dx = bx - ax, dy = by - ay, d = Math.max(0.01, hyp(dx, dy)), k = Math.max(1, d / (l1 + l2) * 1.02); l1 *= k; l2 *= k; const m = clamp((d * d + l1 * l1 - l2 * l2) / (2 * d), 0, l1), h = Math.min(0.62 * S, Math.sqrt(Math.max(0, l1 * l1 - m * m))), nx = -dy / d, ny = dx / d, sg = nx * px + ny * py > 0 ? 1 : -1; return [ax + dx / d * m + nx * h * sg, ay + dy / d * m + ny * h * sg];
  }

  player(p, M, fr) {
    if (p.pos === 'G') return this.goalie(p, M);
    const q = this.rigs.get(p); if (!q) return; const g = this.g, K = p.T.def.kit, hs = q.hs, white = !!K.white, sock = K.body, lit = white ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.16)';
    g.save(); g.translate(p.x + p.vx * fr, p.y + p.vy * fr); g.lineJoin = 'round';
    const hip = rot(p.hip, -0.42 * S * q.cr, 0); hip[0] += q.ux * 0.45; hip[1] += q.uy * 0.45; const fwd = rot(p.hip, 1, 0);
    // legs: pants to the knee, striped sock and skate; a dropped knee puts the shin flat on the ice
    for (let i = 0; i < 2; i++) {
      const sd = i ? -1 : 1, f = q.ft[i], j = rot(p.hip, 0, sd * 0.36 * S), a = [hip[0] + j[0], hip[1] + j[1]], back = sd === hs; let kn = this.joint(a[0], a[1], f[0], f[1], 0.8 * S, 0.78 * S, fwd[0] + j[0] * 0.25, fwd[1] + j[1] * 0.25);
      if (q.kn > 0 && back) kn = [lerp(kn[0], q.kx[0], q.kn), lerp(kn[1], q.kx[1], q.kn)];
      const n = Math.cos(f[2]), o = Math.sin(f[2]), z = f[3]; if (z > 0.05) { g.fillStyle = 'rgba(22,42,62,.2)'; g.beginPath(); g.ellipse(f[0] + 0.5 * z, f[1] - 0.6 * z, 0.75, 0.32, f[2], 0, TAU); g.fill(); }
      g.save(); g.translate(f[0], f[1]); g.rotate(f[2]); g.scale(S, S); g.fillStyle = '#e6ecf0'; rr(g, -0.62, -0.055, 1.32, 0.11, 0.05); g.fill(); g.strokeStyle = 'rgba(20,28,38,.5)'; g.lineWidth = 0.03; g.stroke(); g.fillStyle = '#121519'; g.beginPath(); g.moveTo(-0.5, -0.15); g.quadraticCurveTo(-0.58, 0, -0.5, 0.15); g.lineTo(0.2, 0.19); g.quadraticCurveTo(0.6, 0.15, 0.6, 0); g.quadraticCurveTo(0.6, -0.15, 0.2, -0.19); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 0.035; for (const x of [0.02, 0.14, 0.26]) { g.beginPath(); g.moveTo(x, -0.09); g.lineTo(x, 0.09); g.stroke(); } g.restore();
      const ax = f[0] - n * 0.28 * S, ay = f[1] - o * 0.28 * S; this.limb(kn[0], kn[1], ax, ay, 0.27 * S, 0.2 * S, sock, lit);
      const L = hyp(ax - kn[0], ay - kn[1]); if (L > 0.5) { const ux = (ax - kn[0]) / L, uy = (ay - kn[1]) / L; g.lineCap = 'butt'; for (const [q0, w0, c0] of [[0.42, 0.34, K.trim], [0.62, 0.17, white ? K.light : '#fff']]) { const x = kn[0] + (ax - kn[0]) * q0, y = kn[1] + (ay - kn[1]) * q0, r = lerp(0.27, 0.2, q0) * S; g.strokeStyle = c0; g.lineWidth = w0; g.beginPath(); g.moveTo(x - uy * r, y + ux * r); g.lineTo(x + uy * r, y - ux * r); g.stroke(); } }
      this.limb(a[0], a[1], kn[0], kn[1], 0.42 * S, 0.33 * S, K.pants, 'rgba(255,255,255,.1)');
    }
    g.fillStyle = K.pants; g.beginPath(); g.ellipse(hip[0], hip[1], 0.5 * S, 0.72 * S, p.hip, 0, TAU); g.fill();
    const high = q.z > 0.55, sh = rot(q.T, 0.1 * S, 0); sh[0] += q.ux; sh[1] += q.uy;
    const stick = () => {
      const ba = Math.atan2(q.by - q.hy, q.bx - q.hx), n = Math.cos(ba), o = Math.sin(ba);
      if (q.z > 0.08) { g.strokeStyle = 'rgba(22,42,62,.22)'; g.lineCap = 'round'; g.lineWidth = 0.24; g.beginPath(); g.moveTo(lerp(q.hx, q.bx, 0.4) + 0.4 * q.z, lerp(q.hy, q.by, 0.4) - 0.5 * q.z); g.lineTo(q.bx + 1 * q.z + n * 0.9, q.by - 1.2 * q.z + o * 0.9); g.stroke(); }
      g.lineCap = 'round'; g.strokeStyle = '#17191d'; g.lineWidth = 0.27; g.beginPath(); g.moveTo(q.hx - n * 0.45, q.hy - o * 0.45); g.lineTo(q.bx - n * 0.35, q.by - o * 0.35); g.stroke(); g.strokeStyle = K.trim; g.lineWidth = 0.1; g.beginPath(); g.moveTo(lerp(q.hx, q.bx, 0.45), lerp(q.hy, q.by, 0.45)); g.lineTo(lerp(q.hx, q.bx, 0.75), lerp(q.hy, q.by, 0.75)); g.stroke(); g.strokeStyle = '#f2f4f5'; g.lineWidth = 0.3; g.beginPath(); g.moveTo(q.hx - n * 0.5, q.hy - o * 0.5); g.lineTo(q.hx - n * 0.3, q.hy - o * 0.3); g.stroke();
      // the blade carries on in line with the shaft and curves to the forehand
      const e = ba - hs * 0.32, x0 = q.bx - n * 0.45, y0 = q.by - o * 0.45, x1 = q.bx + n * 0.35, y1 = q.by + o * 0.35, x2 = x1 + Math.cos(e) * 0.72, y2 = y1 + Math.sin(e) * 0.72; g.lineCap = 'round'; g.strokeStyle = '#0c0e11'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 0.07; g.stroke();
    };
    const arm = (sd, hx, hy) => {
      const a = rot(q.T, 0.06 * S, sd * 0.93 * S); a[0] += q.ux; a[1] += q.uy; const out = rot(q.T, -0.2, sd), e = this.joint(a[0], a[1], hx, hy, 0.82 * S, 0.8 * S, out[0], out[1]), f = Math.atan2(hy - e[1], hx - e[0]), n = Math.cos(f), o = Math.sin(f);
      this.limb(a[0], a[1], e[0], e[1], 0.42 * S, 0.33 * S, K.body, lit); this.limb(e[0], e[1], hx - n * 0.3, hy - o * 0.3, 0.33 * S, 0.26 * S, K.body, lit);
      g.lineCap = 'butt'; for (const [d, w, c] of [[0.95, 0.24, K.trim], [0.7, 0.12, white ? K.light : '#fff']]) { const x = hx - n * d, y = hy - o * d, r = 0.28 * S; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - o * r, y + n * r); g.lineTo(x + o * r, y - n * r); g.stroke(); }
      g.save(); g.translate(hx, hy); g.rotate(f); g.scale(S, S); g.fillStyle = 'rgba(12,16,24,.55)'; rr(g, -0.33, -0.27, 0.66, 0.54, 0.17); g.fill(); g.fillStyle = K.glove; rr(g, -0.3, -0.24, 0.6, 0.48, 0.15); g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 0.035; for (const x of [0.0, 0.13]) { g.beginPath(); g.moveTo(x, -0.18); g.lineTo(x, 0.18); g.stroke(); } g.fillStyle = K.trim; g.fillRect(-0.3, -0.2, 0.07, 0.4); g.restore();
    };
    const torso = () => { g.save(); g.translate(sh[0], sh[1]); g.rotate(q.T); g.scale(S * q.cr, -S); g.drawImage(this.sprite(p), -2.2, -2.2, 4.4, 4.4); g.restore(); };
    const upper = () => { stick(); arm(-hs, q.hx, q.hy); arm(hs, q.lx, q.ly); };
    if (high) { torso(); upper(); } else { upper(); torso(); }
    const hd = rot(q.T, 0.5 * S * q.cr, 0); g.save(); g.translate(sh[0] + hd[0] + q.ux * 0.25, sh[1] + hd[1] + q.uy * 0.25); g.rotate(q.head); g.scale(S, -S); g.drawImage(this.head(p), -0.9, -0.9, 1.8, 1.8); g.restore(); g.restore();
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
  goalie(p, M) {
    const g = this.g, K = p.T.def.kit, hs = p.a.left ? 1 : -1, { v, ex, k, dn, sh, kick, reach, lean, sad } = this.guard(p, M);
    g.save(); g.translate(p.x, p.y); g.rotate(p.face); g.scale(S, S);
    // pads: upright and narrow, spread in the butterfly, one kicked out to the shot, or flat along the post
    for (const sd of [1, -1]) {
      const kk = Math.max(0, kick * sd), at = Math.max(0, p.pz * sd), w = dn * (1 - at * 0.35);
      const L = 0.95 + w * 1.15 + kk * 0.2, W = 0.78 - w * 0.12; // from above an upright pad is short, a flat one shows its whole length
      g.save(); g.translate(0.5 - w * 0.12 - kk * 0.05, sd * (0.5 + w * 0.42 + sh * sd + kk * (k === 'pad' ? clamp(reach - 1.3, 0, 0.7) : 0.3))); g.rotate(sd * (w * 1.36 + kk * 0.14 - at * 0.3)); const x0 = -0.46 - w * 0.12;
      g.fillStyle = 'rgba(18,24,34,.5)'; rr(g, x0 - 0.05, -W / 2 - 0.05, L + 0.1, W + 0.1, 0.24); g.fill(); g.fillStyle = '#f7f9fa'; rr(g, x0, -W / 2, L, W, 0.21); g.fill();
      g.fillStyle = K.trim; g.fillRect(x0 + L * 0.34, -W / 2, 0.15, W); g.fillStyle = K.pants; g.fillRect(x0 + L * 0.52, -W / 2, 0.13, W); g.strokeStyle = 'rgba(18,24,34,.28)'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(x0 + 0.15, W * 0.2 * sd); g.lineTo(x0 + L - 0.2, W * 0.2 * sd); g.stroke();
      if (w > 0.4) { g.fillStyle = '#121519'; rr(g, x0 + L - 0.12, -0.17, 0.3, 0.34, 0.1); g.fill(); } g.restore();
    }
    const sho = [0.1, lean * 0.5], arm = (h, sd) => { g.lineCap = 'round'; g.strokeStyle = 'rgba(18,24,34,.5)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(sho[0], sho[1] + sd * 0.72); g.lineTo(h[0] - 0.1, h[1]); g.stroke(); g.strokeStyle = K.body; g.lineWidth = 0.5; g.stroke(); };
    // paddle, blocker, trapper
    const bh = [0.78, -hs * (1.18 + dn * 0.2) + lean * 0.4], ch = [0.62 + dn * 0.1, hs * (1.3 + dn * 0.35) + lean * 0.4];
    if (k === 'glove') { ch[0] = lerp(ch[0], 0.72, ex); ch[1] = lerp(ch[1], hs * Math.max(1.5, reach), ex); } if (k === 'blocker') { bh[0] = lerp(bh[0], 0.85, ex); bh[1] = lerp(bh[1], -hs * Math.max(1.45, reach), ex); }
    if (k === 'chest' || k === 'cover') { const f = k === 'cover' ? 1.35 : 0.72; ch[0] = lerp(ch[0], f, ex); ch[1] = lerp(ch[1], hs * 0.25, ex); bh[1] = lerp(bh[1], -hs * 0.85, ex); }
    arm(bh, -hs); const sw = k === 'stick' ? clamp(v.off, -0.7, 0.7) * ex : 0, tip = k === 'blocker' ? [bh[0] + 1, bh[1] + hs * 1.1] : [1.5, -hs * 0.25 + sw];
    g.strokeStyle = '#e8ecef'; g.lineWidth = 0.27; g.beginPath(); g.moveTo(...bh); g.lineTo(...tip); g.stroke(); g.strokeStyle = '#15181c'; g.lineWidth = 0.2; g.beginPath(); g.moveTo(...tip); g.lineTo(tip[0] + 0.12, tip[1] + hs * 0.8); g.stroke();
    g.fillStyle = K.pants; g.save(); g.translate(...bh); g.rotate(-hs * (0.3 + (k === 'blocker' ? ex * 0.5 : 0))); rr(g, -0.24, -0.4, 0.5, 0.8, 0.1); g.fill(); g.fillStyle = '#f4f6f8'; rr(g, 0.02, -0.36, 0.2, 0.72, 0.06); g.fill(); g.restore();
    const glove = () => { arm(ch, hs); g.fillStyle = 'rgba(18,24,34,.4)'; g.beginPath(); g.arc(ch[0], ch[1], 0.52, 0, TAU); g.fill(); g.fillStyle = K.white ? K.trim : K.body; g.beginPath(); g.arc(ch[0], ch[1], 0.47, 0, TAU); g.fill(); g.strokeStyle = '#f4f6f8'; g.lineWidth = 0.1; g.beginPath(); g.arc(ch[0] + 0.04, ch[1], 0.3, 0, TAU); g.stroke(); }; if (k !== 'chest') glove();
    const hang = sad ? 0.35 : 0; g.rotate(-lean * 0.22); g.scale(1, -1); g.drawImage(this.sprite(p), -2.2, -1.98 - lean * 0.45, 3.96, 3.96); if (k === 'chest') { g.scale(1, -1); glove(); g.scale(1, -1); } g.drawImage(this.head(p), -0.55 + hang + dn * 0.12, -0.9 - lean * 0.6, 1.8, 1.8); g.restore();
  }
}
root.HockeyView = View;
})(window);
