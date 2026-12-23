// The TV camera: the same match seen from the side, used for goal replays. It borrows the ice, the skate marks and the poses of the top-down view
// and gives them height. Position, tilt and zoom were measured from real broadcasts: the camera stands at centre ice and turns, it never slides along.
// World is the engine's: x across the rink (the camera side is +x), y along it, z up. On the screen +y is to the right.
(function (root) {
'use strict';
const { RINK, clamp, lerp, hyp, sgn, BODY } = root.Hockey, TAU = Math.PI * 2;
const B = 1.3;      // players are drawn a little larger than life, but less than from above, where they are BODY times life size
const UP = 1.2;     // heights of the net and the puck, to match
const BOARD = 3.9, GLASS = 10.4, ROWS = 21, FONT = '"Sofia Sans Extra Condensed","Arial Narrow",sans-serif';
const rot = (a, x, y) => { const c = Math.cos(a), n = Math.sin(a); return [x * c - y * n, x * n + y * c]; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const smooth = q => q * q * (3 - 2 * q);

class Side {
  constructor(view) { this.v = view; this.cam = { tx: 0, ty: 0, wd: 60 }; this.trail = []; this.pz = 0; this.near = 1; this.time = 0; this.slow = 0; this.lite = false; this.outline(); this.people(); }

  // ---------- camera ----------
  // hot: the shot is close, so the camera closes in and keeps both the puck and the net at end e in the picture
  camera(M, dt, e, hot, snap) {
    const p = M.puck, W = this.v.el.width, H = this.v.el.height, C = this.cam, t = clamp((W / H - 0.6) / 0.9, 0, 1), k = r => snap ? 1 : 1 - Math.exp(-dt * r);
    const gap = Math.abs(89 * e - p.y), wide = lerp(50, 84, t), close = clamp(gap * 0.8 + 15, lerp(34, 52, t), wide);
    const tx = p.x * (hot ? 0.42 : 0.6), ty = clamp(hot ? lerp(p.y, 88 * e, 0.42) : p.y + clamp(p.vy * 0.3, -10, 10), -84, 84);
    C.tx = lerp(C.tx, tx, k(3)); C.ty = lerp(C.ty, ty, k(3.2)); C.wd = lerp(C.wd, hot ? close : wide, k(2.2));
    // a phone that cannot keep up gets fewer rows of people and coarser ice
    if (!snap) { this.slow = lerp(this.slow, dt, 0.05); if (this.slow > 0.037) this.lite = true; }
    // sideways: the real camera. Upright there is no room for that flat an angle, so it moves up to the top rows
    this.X = lerp(100, 106, t); this.Z = lerp(62, 38, t); this.t = t; this.aim(W, H);
  }
  aim(W, H) {
    const C = this.cam, dx = this.X - C.tx, D = hyp(dx, C.ty), yaw = Math.atan2(C.ty, dx), tilt = Math.atan2(this.Z, D); this.W = W; this.H = H;
    this.c = Math.cos(yaw); this.n = Math.sin(yaw); this.cp = Math.cos(tilt); this.sp = Math.sin(tilt); this.F = W * hyp(D, this.Z) / C.wd; this.ox = W / 2; this.oy = H * lerp(0.6, 0.58, this.t);
  }
  // world to screen: x, y, pixels per foot there, distance from the camera
  P(x, y, z) {
    const dx = this.X - x, d = dx * this.c + y * this.n, a = y * this.c - dx * this.n, h = z - this.Z, w = Math.max(1, d * this.cp - h * this.sp), s = this.F / w;
    return [this.ox + a * s, this.oy - (d * this.sp + h * this.cp) * s, s, w];
  }
  // distance over the ice for a row of pixels
  row(sy) { const r = (this.oy - sy) / this.F; return (this.Z * this.cp + r * this.Z * this.sp) / (this.sp - r * this.cp); }
  away(o) { return (this.X - o.x) * o.nx - o.y * o.ny < 0; } // is this bit of the boards on the far side, its inside facing us?

  // ---------- things made once ----------
  // the boards as posts and the seats behind them, all the way round
  outline() {
    const R = RINK.CR, cx = RINK.W - R, cy = RINK.H - R, run = (o, step) => {
      const r = R + o, A = r * Math.PI / 2, L = [[cx + r, -cy, 0, 1, 1, 0, 2 * cy], [cx, cy, 0], [cx, cy + r, -1, 0, 0, 1, 2 * cx], [-cx, cy, 1], [-cx - r, cy, 0, -1, -1, 0, 2 * cy], [-cx, -cy, 2], [-cx, -cy - r, 1, 0, 0, -1, 2 * cx], [cx, -cy, 3]], all = 4 * (cx + cy) + 4 * A, n = Math.round(all / step), out = [];
      for (let i = 0; i < n; i++) { let d = i / n * all; for (const q of L) { const l = q.length > 3 ? q[6] : A; if (d >= l) { d -= l; continue; } if (q.length > 3) out.push({ x: q[0] + q[2] * d, y: q[1] + q[3] * d, nx: q[4], ny: q[5] }); else { const a = q[2] * Math.PI / 2 + d / r; out.push({ x: q[0] + Math.cos(a) * r, y: q[1] + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a) }); } break; } }
      return out;
    };
    this.wall = run(0, 2); let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.rows = []; this.stairs = [];
    for (let r = 0; r < ROWS; r++) {
      const o = (r ? 3.6 : 3.2) + r * 2.5, z = 1.5 + r * 1.25, row = [];
      for (const s of run(o, 1.72)) {
        // stairs run straight up from the ice, so they are placed by where they meet the boards
        const bx = s.x - s.nx * o, by = s.y - s.ny * o, along = Math.abs(s.nx) > 0.99 ? by : Math.abs(s.ny) > 0.99 ? bx : 0, corner = !along ? Math.atan2(s.ny, s.nx) * 4 / Math.PI : 0;
        const gap = along ? Math.abs(((Math.abs(along) + 18) % 36) - 18) < 1.9 && Math.abs(along) > 30 : Math.abs(corner - Math.round(corner)) * R < 2.2 && Math.round(corner) % 2 !== 0;
        if (gap) { if (r > 0) this.stairs.push({ x: s.x, y: s.y, z, nx: s.nx, ny: s.ny, r }); continue; }
        if (Math.abs(bx) > 42 && Math.abs(by) < (bx < 0 ? 31 : 18) && r < 3) continue; // benches and penalty boxes
        if (rnd() < 0.05) continue; row.push({ x: s.x + (rnd() - 0.5) * 0.3, y: s.y + (rnd() - 0.5) * 0.3, z: z + (rnd() - 0.5) * 0.3, nx: s.nx, ny: s.ny, i: Math.floor(rnd() * 48), up: rnd(), ph: rnd() * TAU });
      }
      this.rows.push(row);
    }
  }
  // spectators: 48 of them from the front, sitting and cheering, and from behind. Repainted for each home club's colours
  people() {
    const cr = this.v.crest || { color: '#24324a', trim: '#ffffff' }, key = cr.color + cr.trim; if (key === this.pk) return; this.pk = key;
    const w = 40, h = 56, c = this.crowd = cv(w * 48, h * 4), g = c.getContext('2d'); let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
    const COAT = ['#20252b', '#2b3138', '#171b20', '#3a4048', '#4b443d', '#5c6670', '#262c3a', '#6d6051', '#8a9199', '#a8a7a2', '#31404f', '#54303a'], HAIR = ['#2a1f19', '#4b3626', '#6d5236', '#a58458', '#191513', '#85827e', '#3a2a20'], SKIN = ['#d9ac8d', '#c99877', '#e3bb9e', '#8d6248'];
    for (let i = 0; i < 48; i++) {
      const fan = rnd() < 0.34, coat = fan ? pick([cr.color, cr.color, cr.trim]) : pick(COAT), hair = pick(HAIR), skin = pick(SKIN), cap = rnd() < 0.22 ? (rnd() < 0.6 ? cr.color : pick(COAT)) : 0;
      for (let k = 0; k < 4; k++) { // 0 sitting, 1 arms up, 2 from behind, 3 from behind with arms up
        g.save(); g.beginPath(); g.rect(i * w + 1, k * h + 2, w - 2, h - 4); g.clip(); g.translate(i * w + w / 2, k * h + h); const back = k > 1, up = k % 2;
        if (up) { g.strokeStyle = coat; g.lineWidth = 6; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 10, -20); g.lineTo(s * (13 + rnd() * 3), -44 + rnd() * 5); g.stroke(); } g.fillStyle = skin; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 15, -47, 3, 0, TAU); g.fill(); } }
        g.fillStyle = coat; g.beginPath(); g.moveTo(-15, 2); g.quadraticCurveTo(-16, -21, -7, -24); g.lineTo(7, -24); g.quadraticCurveTo(16, -21, 15, 2); g.fill(); g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(-16, -9, 32, 12); if (fan && !back) { g.fillStyle = cr.trim; g.globalAlpha = 0.7; g.fillRect(-7, -22, 14, 4); g.globalAlpha = 1; }
        g.fillStyle = back ? hair : skin; g.beginPath(); g.ellipse(0, -30, 6.2, 7.4, 0, 0, TAU); g.fill();
        g.fillStyle = cap || hair; g.beginPath(); g.ellipse(0, back ? -31.5 : -33.5, 6.9, back ? 6.8 : 5.2, 0, back ? 0 : Math.PI, TAU); g.fill(); if (cap && !back) g.fillRect(-7, -34, 14, 2.4);
        g.restore();
      }
    }
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(12,15,20,.3)'; g.fillRect(0, 0, c.width, h * 2); g.fillStyle = 'rgba(12,15,20,.12)'; g.fillRect(0, h * 2, c.width, h * 2); g.globalCompositeOperation = 'source-over'; // the far stands lie in the dark
  }
  // the centre circle again, turned so that it reads from this side
  emblem() {
    const v = this.v, key = v.crestKey + v.q; if (key === this.ek) return; this.ek = key; const q = v.q, c = this.logo = cv(26 * q, 26 * q), g = c.getContext('2d'); g.setTransform(q, 0, 0, q, 13 * q, 13 * q); g.rotate(-Math.PI / 2); v.emblem(g);
  }

  // ---------- small tools ----------
  // two rows of screen points joined into one band; the boards come round as one run, which may start anywhere in the list
  fan(a, b) { const g = this.g; let i0 = 0, gap = 0; for (let i = 0; i < a.length; i++) { const p = a[i], q = a[(i + 1) % a.length], d = hyp(p[0] - q[0], p[1] - q[1]); if (d > gap) { gap = d; i0 = i + 1; } } const n = a.length; for (let i = 0; i < n; i++) { const p = a[(i0 + i) % n]; g.lineTo(p[0], p[1]); } for (let i = n - 1; i >= 0; i--) { const p = b[(i0 + i) % n]; g.lineTo(p[0], p[1]); } g.closePath(); }
  // a rounded limb between two points in the world
  cap(a, b, ra, rb, col, hi) {
    const g = this.g, p = this.P(...a), q = this.P(...b), r = ra * p[2], s = rb * q[2], t = Math.atan2(q[1] - p[1], q[0] - p[0]);
    g.beginPath(); g.arc(p[0], p[1], r, t + Math.PI / 2, t - Math.PI / 2); g.arc(q[0], q[1], s, t - Math.PI / 2, t + Math.PI / 2); g.closePath(); g.strokeStyle = 'rgba(14,20,30,.62)'; g.lineWidth = 0.1 * p[2]; g.stroke(); g.fillStyle = col; g.fill();
    if (hi) { g.strokeStyle = hi; g.lineWidth = Math.min(r, s) * 0.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0] - r * 0.3, p[1] - r * 0.32); g.lineTo(q[0] - s * 0.3, q[1] - s * 0.32); g.stroke(); }
  }
  line(a, b, w, col) { const g = this.g, p = this.P(...a), q = this.P(...b); g.strokeStyle = col; g.lineWidth = w * (p[2] + q[2]) / 2; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
  // outline round a cloud of screen points, added to the current path
  hull(L) { this.v.hull(L); }
  solid(pts, col, edge) { const g = this.g; g.beginPath(); this.hull(pts.map(p => this.P(...p))); if (edge) { g.strokeStyle = 'rgba(14,20,30,.62)'; g.lineWidth = edge * this.k; g.stroke(); } g.fillStyle = col; g.fill(); }
  quad(L, col) { const g = this.g; g.beginPath(); for (const p of L) { const q = this.P(...p); g.lineTo(q[0], q[1]); } g.closePath(); g.fillStyle = col; g.fill(); }
  // knee or elbow: two bones between two points, bending towards o
  joint(a, b, l1, l2, o) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.max(0.01, hyp(d[0], d[1], d[2])), k = Math.max(1, l / (l1 + l2) * 1.005); l1 *= k; l2 *= k; const m = (l * l + l1 * l1 - l2 * l2) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - m * m)), u = d.map(x => x / l), j = o[0] * u[0] + o[1] * u[1] + o[2] * u[2], n = [o[0] - u[0] * j, o[1] - u[1] * j, o[2] - u[2] * j], nl = hyp(n[0], n[1], n[2]) || 1;
    return [0, 1, 2].map(i => a[i] + u[i] * m + n[i] / nl * h);
  }
  // paint flat things (numbers, words) on a surface: r and d are the directions of "right" and "down", one foot long
  decal(o, r, d, fn) { const g = this.g, p = this.P(...o), a = this.P(o[0] + r[0], o[1] + r[1], o[2] + r[2]), b = this.P(o[0] + d[0], o[1] + d[1], o[2] + d[2]); g.save(); g.setTransform(a[0] - p[0], a[1] - p[1], b[0] - p[0], b[1] - p[1], p[0], p[1]); fn(g); g.restore(); }

  // ---------- one frame ----------
  draw(M, dt, fr) {
    const v = this.v, g = this.g = v.g, W = this.W, H = this.H, pk = M.puck; this.time += dt; this.people(); this.emblem();
    v.shake = Math.max(0, v.shake - dt * 5); const j = v.shake * W * 0.004, ox = this.ox, oy = this.oy; this.ox += (Math.random() - 0.5) * j; this.oy += (Math.random() - 0.5) * j; this.k = this.F / hyp(this.X - this.cam.tx, this.cam.ty, this.Z);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.lineJoin = 'round'; g.lineCap = 'round'; g.fillStyle = '#12151a'; g.fillRect(0, 0, W, H);
    // how much of the hall is on its feet: everyone at home, a handful for the visitors
    this.joy = 0; for (let i = 0; i < 2; i++) if (v.lamp[i] > 0) { v.lamp[i] -= dt; this.joy = v.crest && M.teams[i ? 0 : 1].def.name === v.crest.name ? 0.86 : 0.1; }
    const men = v.men(M, dt); for (const p of men) if (p.pos !== 'G') v.rig(p, M, dt); if (dt > 0) for (const p of men) v.skates(p, dt); v.bottles(dt);
    this.floor(); this.stands(true); this.boards(); this.glow();

    // the puck keeps falling for a moment where the engine puts it straight down on the ice
    const z = pk.z * UP; this.vz = z >= this.pz ? 0 : (this.vz || 0) - 32 * dt; this.pz = z >= this.pz ? z : Math.max(z, this.pz + this.vz * dt); if (dt > 0) { this.trail.push([pk.x, pk.y, this.pz + 0.15]); while (this.trail.length > 12) this.trail.shift(); }
    const sh = v.shadow(); for (const p of men) { const q = v.rigs.get(p), G = p.pos === 'G', r = G ? 3 : 2.5, s = this.P(p.x + p.vx * fr + (q ? q.ux * 0.6 : 0), p.y + p.vy * fr + (q ? q.uy * 0.6 : 0), 0), f = this.sp * r * s[2] * 1.05; g.drawImage(sh, s[0] - r * s[2] * 1.15, s[1] - f * 0.86, r * s[2] * 2.3, f * 2); }
    const L = men.map(p => ({ w: this.P(p.x, p.y, 0)[3], f: () => p.pos === 'G' ? this.goalie(p, M) : this.player(p, M, fr) }));
    for (const e of [-1, 1]) L.push({ w: this.P(0, 89.4 * e, 0)[3], f: () => this.net(e, M, dt) }); if (!pk.hidden && !pk.inNet) L.push({ w: this.P(pk.x, pk.y, 0)[3], f: () => this.puck(M) });
    if (pk.hidden && M.state === 'faceoff') L.push({ w: this.P(pk.x, pk.y, 0)[3], f: () => this.disc(pk.x, pk.y, 0) }); this.snow(dt, L);
    for (const o of L.sort((a, b) => b.w - a.w)) o.f();
    this.near = lerp(this.near, pk.x > 33 ? 0.3 : 1, 1 - Math.exp(-dt * 6)); this.front(); this.stands(false);
    { const f = g.createLinearGradient(0, 0, 0, H * 0.3); f.addColorStop(0, 'rgba(10,12,16,.62)'); f.addColorStop(1, 'rgba(10,12,16,0)'); g.fillStyle = f; g.fillRect(0, 0, W, H * 0.3); }
    this.ox = ox; this.oy = oy;
  }

  // The ice: every row of pixels is one line on the ice at one distance, so the sheet is first turned to face the camera and then laid out row by row
  floor() {
    const v = this.v, g = this.g, q = v.q, W = this.W, H = this.H, F = this.F, X0 = RINK.W + 10, Y0 = RINK.H + 17; // the painted sheets reach this far
    let far = 0, nr = 1e9; for (const o of this.wall) { const d = (this.X - o.x) * this.c + o.y * this.n; if (d > far) far = d; if (d < nr) nr = d; } far += 0.5; nr -= 0.5; nr = Math.max(nr, this.row(H)); const wide = (far * this.cp + this.Z * this.sp) * W / F / 2 + 1, rb = Math.min(q, this.k) * (this.lite ? 0.7 : 1), bw = Math.ceil(wide * 2 * rb), bh = Math.ceil((far - nr) * rb) + 2;
    let b = this.buf; if (!b || b.width < bw || b.height < bh) { b = this.buf = cv(Math.max(bw, b ? b.width : 0), Math.max(bh, b ? b.height : 0)); this.bg = b.getContext('2d', { alpha: false }); } const t = this.bg, e = rb / q, sheet = (c, x0, y0) => { t.setTransform(this.n * e, this.c * e, -this.c * e, this.n * e, ((-x0 - this.X) * this.n + y0 * this.c + wide) * rb, (far - (this.X + x0) * this.c - y0 * this.n) * rb); t.drawImage(c, 0, 0); };
    t.setTransform(1, 0, 0, 1, 0, 0); t.fillStyle = '#12151a'; t.fillRect(0, 0, bw, bh); t.save(); t.beginPath(); for (const o of this.wall) { const x = o.x + o.nx * 0.4, y = o.y + o.ny * 0.4; t.lineTo(((x - this.X) * this.n + y * this.c + wide) * rb, (far - (this.X - x) * this.c - y * this.n) * rb); } t.closePath(); t.clip();
    sheet(v.ice, X0, Y0); sheet(this.logo, 13, 13); sheet(v.marks, X0, Y0); t.restore();
    const top = Math.max(0, Math.floor(this.oy - (far * this.sp - this.Z * this.cp) * F / (far * this.cp + this.Z * this.sp))), bot = Math.min(H, Math.ceil(this.oy - (nr * this.sp - this.Z * this.cp) * F / (nr * this.cp + this.Z * this.sp))), st = this.lite ? 8 : 4;
    for (let y = top; y < bot; y += st) { const y1 = Math.min(bot, y + st), d0 = this.row(y), d1 = this.row(y1), h = (this.row((y + y1) / 2) * this.cp + this.Z * this.sp) * W / F / 2; g.drawImage(b, (wide - h) * rb, (far - d0) * rb, h * 2 * rb, Math.max(0.5, (d0 - d1) * rb), 0, y, W, y1 - y); }
  }

  // crowd on the far side, or the backs of the heads on ours
  stands(far) {
    const g = this.g, w = 40, h = 56, k = 2.3 / w, t = this.time * 9; g.lineCap = 'butt';
    if (far) { const up = [], lo = []; for (const o of this.wall) if (this.away(o)) { const p = this.P(o.x + o.nx * 2, o.y + o.ny * 2, 2), q = this.P(o.x + o.nx * 56, o.y + o.ny * 56, 27); lo.push(p); up.push(q); } g.beginPath(); this.fan(lo, up); g.fillStyle = '#161a20'; g.fill(); }
    if (far) for (const s of this.stairs) { if (!this.away(s)) continue; const p = this.P(s.x, s.y, s.z - 0.7); if (p[0] < -80 || p[0] > this.W + 80 || p[1] < -60) continue; const a = this.P(s.x - s.ny * 1.5, s.y + s.nx * 1.5, s.z - 0.7), b = this.P(s.x + s.ny * 1.5, s.y - s.nx * 1.5, s.z - 0.7); for (const [z, c, l] of [[0, '#383c43', 0.55], [0.75, '#2a2e35', 0.5]]) { g.strokeStyle = c; g.lineWidth = l * p[2]; g.beginPath(); g.moveTo(a[0], a[1] - z * p[2]); g.lineTo(b[0], b[1] - z * p[2]); g.stroke(); } }
    else g.globalAlpha = this.near;
    const rows = this.lite ? 12 : ROWS; for (let i = 0; i < rows; i++) for (const s of this.rows[far ? rows - 1 - i : i]) {
      if (this.away(s) !== far) continue; const p = this.P(s.x, s.y, s.z), z = p[2] * k; if (p[3] < 9 || p[0] < -w * z || p[0] > this.W + w * z || p[1] < 0 || p[1] - h * z > this.H) continue;
      const up = s.up < this.joy, y = p[1] - (up ? Math.abs(Math.sin(t + s.ph)) * 0.5 * p[2] : 0); g.drawImage(this.crowd, s.i * w, ((far ? 0 : 2) + (up ? 1 : 0)) * h + 1, w, h - 2, p[0] - w * z / 2, y - h * z, w * z, h * z);
    }
    g.globalAlpha = 1; g.lineCap = 'round'; if (far) this.bench();
  }
  // both benches across the ice: helmets and shoulders over the boards, and the coaches standing behind
  bench() {
    const K = this.v.kits; if (!K) return; const x = -RINK.W - 2.6; for (const e of [-1, 1]) {
      const T = K[e < 0 ? 0 : 1], y = i => e * (4.3 + i * 2.65); this.quad([[x - 5, e * 2, 0], [x - 5, e * 29, 0], [x - 5, e * 29, 6.2], [x - 5, e * 2, 6.2]], '#262c34');
      for (const i of [2.2, 5.6]) { this.cap([x - 3.4, y(i), 3.5], [x - 3.4, y(i), 6.6], 0.85, 0.72, '#1a1e25'); this.cap([x - 3.4, y(i), 7.9], [x - 3.4, y(i), 8], 0.46, 0.46, '#d2a688'); }
      for (let i = 0; i < 9; i++) { const b = Math.sin(this.time * 1.3 + i * 2) * 0.06; for (const s of [-1, 1]) this.cap([x, y(i) + s * 0.72, 4.6 + b], [x + 0.5, y(i) + s * 0.95, 3], 0.36, 0.32, T.body); this.cap([x, y(i), 3], [x, y(i), 4.7 + b], 0.82, 0.62, T.body, T.white ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.14)'); this.cap([x + 0.3, y(i) - 0.3, 4.95 + b], [x + 0.3, y(i) + 0.3, 4.95 + b], 0.14, 0.14, T.trim); this.cap([x + 0.1, y(i), 5.62 + b], [x + 0.1, y(i), 5.8 + b], 0.36, 0.4, '#c99877'); this.cap([x, y(i), 6.16 + b], [x, y(i), 6.2 + b], 0.45, 0.43, T.helmet, 'rgba(255,255,255,.3)'); }
    }
  }
  // the far boards: glass with its posts, cap rail in the club's colour, white face with the club's name, yellow kick plate
  boards() {
    const g = this.g, L = this.wall, n = L.length, cr = this.v.crest || { color: '#24324a', name: '' }; let i0 = 0; while (i0 < n && this.away(L[i0])) i0++; while (i0 < 2 * n && !this.away(L[i0 % n])) i0++; const S = []; for (let i = i0; i < i0 + n && this.away(L[i % n]); i++) S.push(L[i % n]); if (S.length < 2) return; S.push(L[(i0 + S.length) % n]);
    const band = (z0, z1, col, A = S) => { g.beginPath(); for (const o of A) { const p = this.P(o.x, o.y, z1); g.lineTo(p[0], p[1]); } for (let i = A.length - 1; i >= 0; i--) { const p = this.P(A[i].x, A[i].y, z0); g.lineTo(p[0], p[1]); } g.closePath(); g.fillStyle = col; g.fill(); };
    const open = o => o.x < -RINK.W + 0.1 && Math.abs(o.y) < 29 && Math.abs(o.y) > 2, parts = []; let a = []; for (const o of S) { if (open(o)) { if (a.length > 1) parts.push(a); a = []; } else a.push(o); } if (a.length > 1) parts.push(a);
    for (const A of parts) { band(BOARD, GLASS, 'rgba(176,196,208,.2)', A); g.strokeStyle = 'rgba(226,238,245,.62)'; g.lineWidth = 0.1 * this.k; g.beginPath(); for (const o of A) { const p = this.P(o.x, o.y, GLASS); g.lineTo(p[0], p[1]); } g.stroke(); g.lineCap = 'butt'; A.forEach((o, i) => { if (i % 3 && i !== A.length - 1) return; const p = this.P(o.x, o.y, BOARD), q = this.P(o.x, o.y, GLASS); g.strokeStyle = 'rgba(206,220,229,.6)'; g.lineWidth = 0.17 * p[2]; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }); }
    band(-2.6, 0, 'rgba(250,252,254,.22)'); band(-1.5, 0, 'rgba(250,252,254,.2)'); band(-0.72, 0, 'rgba(214,170,48,.24)'); band(0, BOARD, '#f4f6f8'); band(0, 0.72, '#e3b322'); band(0.72, 0.84, 'rgba(110,82,0,.35)'); band(BOARD - 0.36, BOARD, cr.color); band(-0.22, 0, 'rgba(40,62,84,.2)');
    // a mark where the lines meet the boards, and words between them
    for (const [y, w, c] of [[-25.5, 0.5, '#1c4c9c'], [25.5, 0.5, '#1c4c9c'], [0, 0.5, '#c8202f']]) this.quad([[-RINK.W, y - w, 0], [-RINK.W, y + w, 0], [-RINK.W, y + w, BOARD - 0.36], [-RINK.W, y - w, BOARD - 0.36]], c);
    if (!cr.name) return; const word = (T, o, col) => { const r = [o.ny, -o.nx, 0]; this.decal([o.x, o.y, 2.14], r, [0, 0, -1], g => { g.font = '800 2.15px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(T, 0, 0.08); }); };
    for (let i = 6; i < n; i += 9) { const o = L[i]; if (!this.away(o) || Math.abs(o.nx) > 0.99 && Math.min(Math.abs(o.y), Math.abs(Math.abs(o.y) - 25.5)) < 5) continue; const p = this.P(o.x, o.y, 2); if (p[0] < -200 || p[0] > this.W + 200) continue; const face = ((o.x - this.X) * o.nx + o.y * o.ny) / hyp(o.x - this.X, o.y); if (face < 0.2) continue; (i / 3) % 2 ? word(cr.name.toUpperCase(), o, cr.color) : word('KAUKALO', o, '#59656f'); }
  }
  // red light on the ice and the glass behind a net that has just been scored on
  glow() {
    const g = this.g; for (const e of [-1, 1]) { const on = this.v.lamp[e > 0 ? 1 : 0] > 0, p = this.P(0, e * 101.4, GLASS + 0.7), r = 0.55 * p[2]; g.fillStyle = on ? '#ff3b45' : '#5e1118'; g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.fill(); if (!on) continue;
      const a = 0.5 + 0.3 * Math.sin(this.time * 14), R = 24 * p[2], s = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], R); s.addColorStop(0, `rgba(255,60,66,${a})`); s.addColorStop(0.2, `rgba(240,40,50,${a * 0.4})`); s.addColorStop(1, 'rgba(232,38,48,0)'); g.fillStyle = s; g.fillRect(p[0] - R, p[1] - R, R * 2, R * 2); }
  }
  // the boards on our side: only the rail and thin glass, so the puck still shows through
  front() {
    const g = this.g, L = this.wall, n = L.length, cr = this.v.crest || { color: '#24324a' }; g.lineCap = 'butt'; const each = f => { for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n]; if (!this.away(a) || !this.away(b)) f(this.P(a.x, a.y, 0), this.P(b.x, b.y, 0), a, b, i); } };
    g.globalAlpha = this.near; { const hi = [], lo = []; for (const o of L) if (!this.away(o)) { hi.push(this.P(o.x, o.y, BOARD)); lo.push(this.P(o.x + o.nx * 2.4, o.y + o.ny * 2.4, 0)); } g.beginPath(); this.fan(hi, lo); g.fillStyle = '#232932'; g.fill(); } g.globalAlpha = 1;
    each((_, __, a, b, i) => { const p = this.P(a.x, a.y, GLASS), q = this.P(b.x, b.y, GLASS), u = this.P(a.x, a.y, BOARD), w = this.P(b.x, b.y, BOARD); if (u[1] < -50 || p[0] < -200 || p[0] > this.W + 200) return; g.strokeStyle = 'rgba(120,138,150,.5)'; g.lineWidth = 0.07 * p[2]; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); if (i % 4 === 0) { g.strokeStyle = 'rgba(120,136,148,.55)'; g.lineWidth = 0.16 * p[2]; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(u[0], u[1]); g.stroke(); } g.strokeStyle = cr.color; g.lineWidth = 0.42 * u[2]; g.beginPath(); g.moveTo(u[0], u[1]); g.lineTo(w[0], w[1]); g.stroke(); });
    g.lineCap = 'round';
  }

  disc(x, y, z) { const g = this.g, p = this.P(x, y, z), r = 0.4 * p[2], f = r * this.sp; g.fillStyle = '#07080a'; g.beginPath(); g.ellipse(p[0], p[1], r, f, 0, 0, TAU); g.ellipse(p[0], p[1] - 0.2 * p[2], r, f, 0, 0, TAU); g.fill(); g.fillRect(p[0] - r, p[1] - 0.2 * p[2], r * 2, 0.2 * p[2]); g.fillStyle = '#343a41'; g.beginPath(); g.ellipse(p[0], p[1] - 0.2 * p[2], r * 0.8, f * 0.75, 0, 0, TAU); g.fill(); }
  puck(M) {
    const g = this.g, p = M.puck, v = hyp(p.vx, p.vy), T = this.trail, hot = p.shot && v > 100; if (!p.c && v > 42) { g.lineCap = 'butt'; for (let i = hot ? 1 : 4; i < T.length; i++) { const q = i / T.length; this.line(T[i - 1], T[i], (hot ? 0.62 : 0.45) * q, `rgba(24,30,38,${q * (hot ? 0.45 : 0.26)})`); } g.lineCap = 'round'; }
    if (this.pz > 0.15) { const s = this.P(p.x, p.y, 0); g.fillStyle = 'rgba(22,42,62,.36)'; g.beginPath(); g.ellipse(s[0], s[1], 0.42 * s[2], 0.42 * s[2] * this.sp, 0, 0, TAU); g.fill(); } this.disc(p.x, p.y, this.pz);
  }
  snow(dt, L) { const g = this.g; this.v.drift(dt, q => { const u = q.t / q.l, p = this.P(q.x, q.y, 4 * u * (1 - u) * (0.3 + q.r * 3)), r = q.r * (0.7 + u * 1.3) * p[2]; L.push({ w: p[3], f: () => { g.fillStyle = `rgba(150,178,200,${(1 - u) * 0.22})`; g.beginPath(); g.arc(p[0] + r * 0.15, p[1] + r * 0.25, r * 0.75, 0, TAU); g.fill(); g.fillStyle = `rgba(255,255,255,${(1 - u) * 0.7})`; g.beginPath(); g.arc(p[0], p[1], r * 0.66, 0, TAU); g.fill(); } }); }); }

  // ---------- the net ----------
  // the same cage as from above (View.cage), with its height
  net(e, M, dt) {
    const g = this.g, v = this.v, i = e > 0 ? 1 : 0, h = 4 * UP; v.bulge[i] = Math.max(0, v.bulge[i] - dt * 1.6); const C = v.cage(i), n = C.roof.length - 1, near = this.X > 0 ? 1 : -1, m = n / 2;
    const W = (x, d, z) => [x, e * (89 + d), z], pt = (x, d, z) => this.P(...W(x, d, z)), line = (L, w, c, dark) => { g.beginPath(); for (const p of L) g.lineTo(p[0], p[1]); if (dark) { g.strokeStyle = dark; g.lineWidth = (w + 0.09) * this.k; g.stroke(); } g.strokeStyle = c; g.lineWidth = w * this.k; g.stroke(); };
    // a point on the back of the net: j along it, t up it. It hangs a little and gives way to the puck
    const at = (j, t) => { const a = C.base[j], b = C.roof[j], x = lerp(a[0], b[0], t), z = t * h; return pt(x, lerp(a[1], b[1], t) + C.push(x, z / UP) + Math.sin(t * Math.PI) * 0.1, z); }, mesh = (j0, j1, al) => { g.beginPath(); for (let j = j0; j <= j1; j++) for (const o of [-1, 1]) for (let t = 0; t < 8; t++) { const a = j + o * (t % 2), b = j + o * ((t + 1) % 2); if (a < j0 || a > j1 || b < j0 || b > j1) continue; const p = at(a, t / 8), q = at(b, (t + 1) / 8); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } g.strokeStyle = `rgba(84,106,124,${al * 0.5})`; g.lineWidth = Math.max(1, 0.055 * this.k); g.stroke(); g.strokeStyle = `rgba(255,255,255,${al})`; g.lineWidth = Math.max(0.8, 0.038 * this.k); g.stroke(); };
    const base = C.base.map(p => pt(p[0], p[1], 0.1)), roof = C.roof.map(p => pt(p[0], p[1], h)), RED = '#cf2230', PIPE = 'rgba(40,54,68,.5)'; g.beginPath(); for (const p of base) g.lineTo(p[0], p[1]); g.closePath(); g.fillStyle = 'rgba(200,215,226,.72)'; g.fill();
    // far half, the padding round the foot and the post up the back, then the puck, then our half
    const farL = near > 0 ? [0, m] : [m, n], nearL = near > 0 ? [m, n] : [0, m]; mesh(...farL, 0.72); line(base, 0.42, '#eef2f5', PIPE); line(C.base.map(p => pt(p[0], p[1], 0.36)), 0.12, '#ffffff'); line([base[m], at(m, 0.5), roof[m]], 0.17, '#e9eef2', PIPE);
    if (M.puck.inNet && M.puck.y * e > 0) this.disc(M.puck.x, M.puck.y, this.pz); mesh(...nearL, 0.6);
    g.beginPath(); for (let x = -2.6; x < 2.7; x += 0.65) for (const o of [-0.9, 0.9]) { const p = pt(x, 0, h), q = pt(clamp(x + o, -2.8, 2.8), 1.62, h); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(0.8, 0.04 * this.k); g.stroke(); line(roof, 0.17, '#f1f5f7', PIPE);
    { const b = v.bottle[i], c = b ? W(b.x, b.y, b.z * UP) : W(0.4, 1.1, h), a = b ? b.a : 0, d = [0, Math.sin(a) * 0.62, Math.cos(a) * 0.62]; this.cap(c, [c[0], c[1] + d[1], c[2] + Math.max(0, d[2])], 0.17, 0.17, '#f7fafb'); this.cap([c[0], c[1] + d[1] * 1.15, c[2] + Math.max(0, d[2]) * 1.15], [c[0], c[1] + d[1] * 1.4, c[2] + Math.max(0, d[2]) * 1.4], 0.12, 0.07, '#2f7d4a'); }
    const w = 3.05, posts = x => { line([pt(x, 0, 0), pt(x, 0, h)], 0.24, RED, 'rgba(60,8,14,.6)'); line([pt(x + 0.05 * near, 0, 0.1), pt(x + 0.05 * near, 0, h)], 0.06, 'rgba(255,190,190,.6)'); }; posts(-near * w); line([pt(-w, 0, h), pt(w, 0, h)], 0.24, RED, 'rgba(60,8,14,.6)'); line([pt(-w, 0, h + 0.06), pt(w, 0, h + 0.06)], 0.07, 'rgba(255,220,220,.75)'); posts(near * w);
  }

  // ---------- players ----------
  // jersey: rings from the hem to the neck round a leaning spine from a to b. T is where the chest faces, wide makes a goalie of him
  jersey(p, a, b, T, wide) {
    const g = this.g, K = p.T.def.kit, ax = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hyp(ax[0], ax[1], ax[2]), u = ax.map(x => x / l), s = [-Math.sin(T), Math.cos(T), 0], f0 = [Math.cos(T), Math.sin(T), 0]; // s points to his left
    { const d = s[0] * u[0] + s[1] * u[1]; s[0] -= u[0] * d; s[1] -= u[1] * d; s[2] -= u[2] * d; const n = hyp(s[0], s[1], s[2]); for (let i = 0; i < 3; i++) s[i] /= n; } const f = [s[1] * u[2] - s[2] * u[1], s[2] * u[0] - s[0] * u[2], s[0] * u[1] - s[1] * u[0]]; if (f[0] * f0[0] + f[1] * f0[1] < 0) for (let i = 0; i < 3; i++) f[i] = -f[i];
    const at = (t, x, y) => [0, 1, 2].map(i => a[i] + ax[i] * t + s[i] * x * B + f[i] * y * B), ring = (t, rx, ry) => { const o = []; for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; o.push(this.P(...at(t, Math.cos(q) * rx * wide, Math.sin(q) * ry * (wide > 1 ? 1.12 : 1)))); } return o; };
    const R = [[-0.22, 0.6, 0.45], [0.18, 0.54, 0.42], [0.62, 0.65, 0.45], [0.86, 0.68, 0.36], [0.97, 0.46, 0.27], [1.05, 0.2, 0.18]], size = t => { let i = 0; while (i < R.length - 2 && t > R[i + 1][0]) i++; const q = (t - R[i][0]) / (R[i + 1][0] - R[i][0]); return [t, lerp(R[i][1], R[i + 1][1], q), lerp(R[i][2], R[i + 1][2], q)]; }, belt = (t0, t1, c) => { g.beginPath(); this.hull(ring(...size(t0)).concat(ring(...size(t1)))); g.fillStyle = c; g.fill(); };
    const O = R.map(r => ring(...r)), shape = () => { g.beginPath(); for (let i = 0; i < O.length - 1; i++) this.hull(O[i].concat(O[i + 1])); }; shape(); g.strokeStyle = 'rgba(14,20,30,.62)'; g.lineWidth = 0.13 * this.k; g.stroke(); g.fillStyle = K.body; g.fill();
    g.save(); g.clip(); belt(-0.22, -0.13, K.body); belt(-0.13, -0.03, K.trim); belt(0, 0.05, K.white ? K.trim : K.light); belt(0.05, 0.86, K.body); belt(0.73, 1.05, this.v.yoke(K)); if (K.zebra) { g.strokeStyle = '#16191d'; g.lineWidth = 0.085 * B * this.k; const mid = this.P(...at(0.4, 0, 0))[3]; for (let i = 0; i < 16; i++) { const q = i / 16 * TAU; if (this.P(...at(0.4, Math.cos(q) * 0.6, Math.sin(q) * 0.45))[3] > mid) continue; const a = this.P(...at(-0.22, Math.cos(q) * 0.6, Math.sin(q) * 0.45)), b = this.P(...at(1, Math.cos(q) * 0.55, Math.sin(q) * 0.33)); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
    // light from the roof: brighter shoulders, darker sides and hem
    const c = this.P(...at(0.45, 0, 0)), r = 0.72 * B * wide * c[2], L = g.createLinearGradient(c[0] - r, 0, c[0] + r, 0); L.addColorStop(0, 'rgba(0,0,0,.1)'); L.addColorStop(0.35, 'rgba(255,255,255,.14)'); L.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = L; g.fillRect(c[0] - r * 2, c[1] - r * 4, r * 4, r * 8); g.restore();
    // number on the back, the club's short name on the chest
    const cam = [this.X - a[0], -a[1], this.Z - a[2]], fc = (f[0] * cam[0] + f[1] * cam[1] + f[2] * cam[2]) / hyp(cam[0], cam[1], cam[2]), m = x => x.map(q => q * B), dn = u.map(x => -x); g.textAlign = 'center'; g.textBaseline = 'middle'; if (K.zebra) return { u, f }; // folds where the cloth hangs from the shoulders
    g.strokeStyle = K.white ? 'rgba(60,78,98,.22)' : 'rgba(0,0,0,.2)'; g.lineWidth = 0.05 * this.k; for (const [x, y] of [[-0.34, 0.2], [0.36, 0.26], [-0.12, 0.12]]) { const d = fc < 0 ? -0.43 : 0.43, a = this.P(...at(0.72, x * 1.3, d)), b = this.P(...at(y, x, d)); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    const nm = String(p.a.name || '').split(' ').pop().toUpperCase();
    if (fc < -0.12) this.decal(at(0.36, 0, -0.42 * wide), m(s.map(x => -x)), m(dn), g => { g.fillStyle = K.num; if (nm) { g.font = '800 0.22px ' + FONT; const l = g.measureText(nm).width; g.save(); g.translate(0, -0.5); g.scale(Math.min(1, 0.95 / l), 1); g.fillText(nm, 0, 0); g.restore(); } g.font = '800 0.86px ' + FONT; g.lineWidth = 0.12; g.lineJoin = 'round'; g.strokeStyle = K.num === '#ffffff' ? K.dark : K.white || K.num === K.trim ? K.body : K.trim; g.strokeText(p.a.num, 0, 0); g.fillStyle = K.num; g.fillText(p.a.num, 0, 0); });
    else if (fc > 0.2) this.decal(at(0.42, 0, 0.42 * wide), m(s), m(dn), g => { g.font = '800 0.46px ' + FONT; g.lineWidth = 0.06; g.strokeStyle = K.dark; if (!K.white) g.strokeText(p.T.def.short, 0, 0); g.fillStyle = K.white ? K.num : K.trim; g.fillText(p.T.def.short, 0, 0); });
    return { u, f };
  }
  // head: a helmet all round with the face let into the front of it
  head(p, c, yaw, nod) {
    const g = this.g, K = p.T.def.kit, G = p.pos === 'G', r = (G ? 0.41 : 0.37) * B, o = this.P(...c), R = r * o[2], dx = this.X - c[0], dy = -c[1], dz = this.Z - c[2], dl = hyp(dx, dy, dz), E = [dx / dl, dy / dl, dz / dl], cn = Math.cos(nod), sn = Math.sin(nod);
    // a point on the head by its angle to the side and up; what is round the back is moved to the rim
    const pt = (az, el, k = 1) => { const x = Math.cos(el) * Math.cos(az), y = Math.cos(el) * Math.sin(az), z = Math.sin(el), X = x * cn + z * sn, Z = z * cn - x * sn, q = rot(yaw, X, y); let n = [q[0], q[1], Z]; const d = n[0] * E[0] + n[1] * E[1] + n[2] * E[2]; if (d < 0) { n = [n[0] - E[0] * d, n[1] - E[1] * d, n[2] - E[2] * d]; const l = hyp(n[0], n[1], n[2]) || 1; n = n.map(v => v / l); } return this.P(c[0] + n[0] * r * k, c[1] + n[1] * r * k, c[2] + n[2] * r * k); };
    const patch = (L, k) => { g.beginPath(); for (const [a, e] of L) { const q = pt(a, e, k); g.lineTo(q[0], q[1]); } g.closePath(); }, fw = rot(yaw, 1, 0), toUs = fw[0] * E[0] + fw[1] * E[1];
    this.cap([c[0] - fw[0] * 0.1 * B, c[1] - fw[1] * 0.1 * B, c[2] - 0.42 * B], [c[0] - fw[0] * 0.04 * B, c[1] - fw[1] * 0.04 * B, c[2] - 0.2 * B], 0.17 * B, 0.17 * B, G ? K.body : '#c99877'); g.beginPath(); g.ellipse(o[0], o[1] - R * 0.03, R * 0.97, R * 1.06, 0, 0, TAU); g.strokeStyle = 'rgba(12,18,26,.62)'; g.lineWidth = 0.09 * this.k; g.stroke(); const H = g.createRadialGradient(o[0] - R * 0.3, o[1] - R * 0.45, R * 0.05, o[0], o[1], R * 1.05); H.addColorStop(0, '#fff'); H.addColorStop(0.28, K.helmet); H.addColorStop(0.75, K.helmet); H.addColorStop(1, K.dark); g.fillStyle = H; g.fill();
    if (!G) { g.strokeStyle = 'rgba(12,18,26,.42)'; g.lineWidth = 0.055 * this.k; for (const a of [-0.55, 0, 0.55]) { g.beginPath(); for (const e of [0.75, 1.15, 1.57, 2.0, 2.45]) { const q = pt(a, e); g.lineTo(q[0], q[1]); } g.stroke(); } patch([[2.3, -0.42], [3.14, -0.5], [-2.3, -0.42], [-2.5, -1.0], [3.14, -1.15], [2.5, -1.0]], 1); g.fillStyle = 'rgba(12,16,22,.34)'; g.fill(); for (const s of [-1, 1]) { patch([[s * 1.45, 0], [s * 1.75, 0.02], [s * 1.75, -0.4], [s * 1.45, -0.42]], 1); g.fillStyle = 'rgba(10,14,20,.6)'; g.fill(); } }
    if (toUs < -0.72) return;
    if (G) { for (const e of [-1, 1]) { patch([[e * 0.9, 0.5], [e * 1.5, 0.95], [e * 2.4, 0.7], [e * 2.2, 0.1], [e * 1.5, 0], [e * 1.0, -0.4]], 1.01); g.fillStyle = K.white ? K.trim : K.body; g.fill(); } patch([[-0.95, 0.35], [0, 0.5], [0.95, 0.35], [0.9, -0.6], [0, -0.95], [-0.9, -0.6]], 1.03); g.fillStyle = '#1b2027'; g.fill(); g.strokeStyle = 'rgba(225,232,238,.95)'; g.lineWidth = 0.055 * this.k; for (const e of [0.28, 0, -0.28, -0.56]) { g.beginPath(); for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) { const q = pt(a, e, 1.06); g.lineTo(q[0], q[1]); } g.stroke(); } for (const a of [-0.5, 0, 0.5]) { g.beginPath(); for (const e of [0.42, 0, -0.4, -0.8]) { const q = pt(a, e, 1.06); g.lineTo(q[0], q[1]); } g.stroke(); } return; }
    patch([[-1.05, 0.12], [0, 0.22], [1.05, 0.12], [1.0, -0.55], [0.5, -1.0], [0, -1.12], [-0.5, -1.0], [-1.0, -0.55]], 1.0); g.fillStyle = '#d9a98a'; g.fill(); patch([[-0.6, -0.72], [0, -0.66], [0.6, -0.72], [0.4, -1.05], [0, -1.12], [-0.4, -1.05]], 1.01); g.fillStyle = 'rgba(96,58,38,.34)'; g.fill();
    patch([[-1.15, 0.26], [0, 0.36], [1.15, 0.26], [1.1, -0.22], [0, -0.32], [-1.1, -0.22]], 1.12); g.fillStyle = 'rgba(176,206,224,.34)'; g.fill(); g.strokeStyle = 'rgba(24,36,48,.45)'; g.lineWidth = 0.025 * this.k; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 0.04 * this.k; g.beginPath(); for (const a of [-0.9, -0.5, -0.1]) { const q = pt(a, 0.16, 1.13); g.lineTo(q[0], q[1]); } g.stroke();
  }
  arm(p, a, h, out, big) {
    const K = p.T.def.kit, lit = K.white ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.15)', e = this.joint(a, h, 1.12 * B, 1.08 * B, out), r = B * (big ? 1.2 : 1), m = mix(e, h, 0.78);
    this.cap(a, e, 0.25 * r, 0.2 * r, K.body, lit); if (K.zebra) { const s = this.g; this.cap(e, m, 0.19 * r, 0.16 * r, K.body, lit); s.lineCap = 'butt'; for (const [u, w, t] of [[a, e, 0.3], [a, e, 0.75], [e, h, 0.15], [e, h, 0.5]]) this.line(mix(u, w, t), mix(u, w, t + 0.12), 0.38 * r, '#16191d'); if (K.arm) this.line(mix(a, e, 0.45), mix(a, e, 0.68), 0.45 * r, K.arm); s.lineCap = 'round'; return m; } this.cap(e, m, 0.2 * r, 0.17 * r, K.body, lit); const s = this.g; s.lineCap = 'butt'; this.line(mix(e, h, 0.3), mix(e, h, 0.46), 0.375 * r, K.trim); this.line(mix(e, h, 0.52), mix(e, h, 0.58), 0.36 * r, K.white ? K.light : '#fff'); s.lineCap = 'round'; return m;
  }

  player(p, M, fr) {
    const q = this.v.rigs.get(p); if (!q) return; const g = this.g, K = p.T.def.kit, hs = q.hs, lit = K.white ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.16)', px = p.x + p.vx * fr, py = p.y + p.vy * fr, k = B / BODY, low = clamp((q.cr - 0.8) / 0.2, 0, 1), at = (x, y, z) => [px + x, py + y, z];
    const hz = (2.95 - 0.52 * low - 0.9 * q.kn) * B, hb = rot(p.hip, -0.34 * low * B, 0), hip = at(hb[0] + q.ux * k * 0.5, hb[1] + q.uy * k * 0.5, hz), lean = 0.24 + 0.52 * low + 0.12 * q.w, fw = rot(q.T, Math.sin(lean) * 1.72 * B, 0), neck = [hip[0] + fw[0] + q.ux * k * 0.55, hip[1] + fw[1] + q.uy * k * 0.55, hz + Math.cos(lean) * 1.72 * B];
    // stick: the blade is where the engine needs it, by the puck; the hands are up by the hip
    const bz = 0.1 + q.z * q.z * (5.6 + q.yay * 2.6), hand = at(q.hx * k, q.hy * k, (2.62 - 0.2 * low + q.z * 0.75 + q.yay * 1.5) * B), bl = at(q.bx, q.by, bz), len = hyp(bl[0] - hand[0], bl[1] - hand[1], bl[2] - hand[2]) || 1, grip = mix(hand, bl, clamp(1.75 / len, 0.2, 0.42));
    const free = q.one, lx = (q.lx - lerp(q.hx, q.bx, 0.36) * (1 - free)) / Math.max(free, 0.01), ly = (q.ly - lerp(q.hy, q.by, 0.36) * (1 - free)) / Math.max(free, 0.01), low2 = free > 0.02 ? mix(grip, at(lx * k, ly * k, (2.75 + q.yay * 2.3) * B), free) : grip;
    const stick = () => {
      const d = [(bl[0] - hand[0]) / len, (bl[1] - hand[1]) / len, (bl[2] - hand[2]) / len], heel = [bl[0] - d[0] * 0.3, bl[1] - d[1] * 0.3, bl[2] + 0.05], butt = [hand[0] - d[0] * 0.5, hand[1] - d[1] * 0.5, hand[2] - d[2] * 0.5]; { if (K.zebra) return; const G = this.v.gear(p), f = q.fx, bow = t => { const o = mix(butt, heel, t), b = 4 * t * (1 - t) * 0.75; return [o[0] + f[0] * b, o[1] + f[1] * b, o[2]]; }, run = (a, b, w, c) => { g.lineCap = 'butt'; g.beginPath(); let s = 0; for (let i = 0; i <= 6; i++) { const o = this.P(...bow(lerp(a, b, i / 6))); s += o[2] / 7; g.lineTo(o[0], o[1]); } g.strokeStyle = c; g.lineWidth = w * s; g.stroke(); g.lineCap = 'round'; }; run(0, 1, 0.21, 'rgba(8,10,14,.62)'); run(0, 1, 0.145, G.shaft); run(0.52, 0.86, 0.08, G.brand); run(0, 1, 0.03, 'rgba(255,255,255,.35)'); run(0, 0.08, 0.2, '#f1f4f5'); }
      const a = Math.atan2(d[1], d[0]), c = a - hs * 0.55, m = [heel[0] + Math.cos(a) * 0.45, heel[1] + Math.sin(a) * 0.45], t = [m[0] + Math.cos(c) * 0.75, m[1] + Math.sin(c) * 0.75], z = bl[2]; g.beginPath(); for (const o of [[heel[0], heel[1], z], [m[0], m[1], z - 0.02], [t[0], t[1], z + 0.06], [t[0], t[1], z + 0.26], [m[0], m[1], z + 0.28], [heel[0], heel[1], z + 0.34]]) { const s = this.P(...o); g.lineTo(s[0], s[1]); } g.closePath(); g.lineJoin = 'round'; const tp = this.v.gear(p).tape; g.strokeStyle = 'rgba(8,10,14,.85)'; g.lineWidth = 0.1 * this.k; g.stroke(); g.fillStyle = tp; g.fill(); for (const u of [0.2, 0.42, 0.64, 0.86]) this.line([lerp(m[0], t[0], u), lerp(m[1], t[1], u), z + 0.02], [lerp(m[0], t[0], u + 0.05), lerp(m[1], t[1], u + 0.05), z + 0.26], 0.03, tp === '#0c0e11' ? 'rgba(255,255,255,.3)' : 'rgba(20,28,38,.45)');
    };
    const behind = this.P(...bl)[3] > this.P(px, py, 0)[3] + 0.5 && this.P(...hand)[3] > this.P(...neck)[3] - 0.4; if (behind) stick();
    // legs: skate, striped sock, pants to the knee
    const legs = [0, 1].map(i => { const f = q.ft[i], n = Math.cos(f[2]), o = Math.sin(f[2]), x = f[0] * k, y = f[1] * k, z = f[3] * 1.1 * B; return { i, x, y, z, n, o, w: this.P(px + x, py + y, 0)[3] }; }).sort((a, b) => b.w - a.w), fwd = rot(p.hip, 1, 0);
    for (const { i, x, y, z, n, o } of legs) {
      const sd = i ? -1 : 1, s = rot(p.hip, 0, sd * 0.25 * B), h = [hip[0] + s[0], hip[1] + s[1], hz], S = (u, v, e) => at(x + (n * u - o * v) * B, y + (o * u + n * v) * B, z + e * B), an = S(-0.2, 0, 0.55); let kn = this.joint(h, an, 1.42 * B, 1.38 * B, [fwd[0] + s[0] * 0.3, fwd[1] + s[1] * 0.3, 0.1]);
      if (q.kn > 0 && sd === hs) kn = mix(kn, at(q.kx[0] * k, q.kx[1] * k, 0.24 * B), q.kn);
      this.line(S(-0.5, 0, 0.04), S(0.62, 0, 0.04), 0.09, '#8d99a3'); this.solid([S(-0.44, 0, 0.08), S(0.5, 0, 0.08), S(-0.46, 0.08, 0.24), S(0.5, 0.08, 0.24), S(-0.46, -0.08, 0.24), S(0.5, -0.08, 0.24)], '#f1f4f6');
      this.solid([S(-0.46, 0.13, 0.22), S(-0.46, -0.13, 0.22), S(0.56, 0.12, 0.22), S(0.56, -0.12, 0.22), S(0.6, 0, 0.36), S(0.3, 0.13, 0.46), S(0.3, -0.13, 0.46), S(-0.46, 0.13, 0.78), S(-0.46, -0.13, 0.78), S(-0.02, 0.13, 0.8), S(-0.02, -0.13, 0.8)], '#14171b', 0.05); this.line(S(0.02, 0, 0.74), S(0.34, 0, 0.47), 0.07, 'rgba(255,255,255,.65)');
      this.cap(kn, an, 0.215 * B, 0.165 * B, K.sock || K.body, K.sock ? '' : lit); g.lineCap = 'butt'; this.line(mix(kn, an, 0.4), mix(kn, an, 0.58), 0.37 * B, K.trim); this.line(mix(kn, an, 0.64), mix(kn, an, 0.72), 0.355 * B, K.white ? K.light : '#fff'); g.lineCap = 'round';
      this.cap(h, kn, 0.37 * B, 0.265 * B, K.pants, 'rgba(255,255,255,.13)'); { const w = rot(p.hip, 0, sd), a = [h[0] + w[0] * 0.3 * B, h[1] + w[1] * 0.3 * B, h[2] - 0.1], b = [kn[0] + w[0] * 0.2 * B, kn[1] + w[1] * 0.2 * B, kn[2]]; if (w[0] * this.c - w[1] * this.n > -0.25) this.line(a, b, 0.12, K.trim === K.pants ? K.body : K.trim); }
    }
    // hands, stick, jersey and head, whichever is furthest away first
    let J; const D = [], add = (w, f) => D.push([w, f]), sho = sd => { const v = rot(q.T, 0, sd * 0.6 * B); return [lerp(hip[0], neck[0], 0.84) + v[0], lerp(hip[1], neck[1], 0.84) + v[1], lerp(hip[2], neck[2], 0.84)]; }, chest = mix(hip, neck, 0.6);
    const glove = (h, m) => this.cap(m, h, 0.185 * B, 0.2 * B, K.glove, 'rgba(255,255,255,.2)'), arm = (sd, h) => { const o = rot(q.T, -0.35, sd), a = sho(sd); add((this.P(...a)[3] + this.P(...h)[3]) / 2 + (sd === hs ? 0 : 0.01), () => glove(h, this.arm(p, a, h, [o[0], o[1], -0.7]))); };
    add(this.P(...chest)[3], () => { J = this.jersey(p, hip, neck, q.T, 1); }); arm(-hs, hand); arm(hs, low2); const hd = rot(q.T, 0.2 * B, 0); add(this.P(neck[0] + hd[0], neck[1] + hd[1], neck[2])[3] - 0.5, () => this.head(p, [neck[0] + hd[0], neck[1] + hd[1], neck[2] + 0.36 * B], q.head, 0.12 + 0.1 * low));
    if (!behind) add(Math.min(this.P(...mix(hand, bl, 0.3))[3], this.P(...chest)[3] - 0.01), stick); for (const [, f] of D.sort((a, b) => b[0] - a[0])) f();
  }

  goalie(p, M) {
    const g = this.g, K = p.T.def.kit, hs = p.a.left ? 1 : -1, { v, ex, k, dn, sh, kick, reach, lean, sad } = this.v.guard(p, M), T = p.face, at = (x, y, z) => { const q = rot(T, x, y); return [p.x + q[0], p.y + q[1], z]; };
    const side = lean * BODY * 0.55, hz = lerp(2.05, 1.3, dn) * B, bend = lerp(0.74, sad ? 0.75 : 0.38, dn), hip = at(-0.3 * B, side * 0.35, hz), neck = at(-0.3 * B + Math.sin(bend) * 1.66 * B, side, hz + Math.cos(bend) * 1.66 * B), D = [], add = (o, f, b = 0) => D.push([this.P(...o)[3] + b, f]);
    // pads: upright in the stance, flat along the ice in the butterfly with the face still to the shooter
    for (const sd of [1, -1]) {
      const kk = Math.max(0, kick * sd), ext = k === 'pad' ? clamp(reach - 1.3, 0, 0.7) * BODY * kk : 0.3 * kk, post = Math.max(0, p.pz * sd), w = dn * (1 - post * 0.25), a = [lerp(0.34, 0.42, w) * B, sd * (lerp(0.4, 0.2, w) * B + ext * 0.6 + sh * sd), lerp(2.05, 0.44, w) * B], b = [lerp(0.3, 0.16, w) * B, sd * (lerp(0.66, 1.72, w) * B + ext + sh * sd), lerp(0.22, 0.44, w) * B];
      const wy = (1 - w) * 0.42 * B, wz = w * 0.42 * B, th = 0.21 * B, box = (t0, t1, f0, f1) => { const o = []; for (const t of [t0, t1]) for (const s of [-1, 1]) for (const f of [f0, f1]) o.push(at(lerp(a[0], b[0], t) + f * th, lerp(a[1], b[1], t) + s * wy, Math.max(0.02, lerp(a[2], b[2], t) + s * wz))); return o; };
      const mid = at(b[0], b[1] * 0.7, 0); if (dn < 0.95) add(mid, () => { this.cap(at(-0.25 * B, sd * 0.28 * B, hz), at(a[0] - 0.2 * B, a[1], a[2]), 0.4 * B, 0.34 * B, K.pants, 'rgba(255,255,255,.1)'); }, 0.6);
      add(mid, () => { this.solid(box(0, 1, -1, 1), '#d9e0e5', 0.12); this.solid(box(0, 1, 0.6, 1), '#fafbfc'); const one = K.white ? K.trim : K.body, two = K.white ? K.dark : K.trim; this.solid(box(0.08, 0.17, 0.7, 1.02), one); this.solid(box(0.36, 0.5, 0.7, 1.02), one); this.solid(box(0.5, 0.55, 0.7, 1.02), two); this.solid(box(0.8, 0.88, 0.7, 1.02), two); for (const t of [0.27, 0.32, 0.64, 0.7]) this.solid(box(t, t + 0.012, 0.8, 1.02), 'rgba(40,56,74,.4)'); const o = at(b[0], b[1] + sd * 0.12 * B * w, 0.2 * B); this.solid([[-0.3, 0.02], [0.3, 0.02], [0.3, 0.34], [-0.3, 0.4]].map(([x, z]) => [o[0] + Math.cos(T) * x * B, o[1] + Math.sin(T) * x * B, z * B]), '#14171b', 0.04); });
    }
    // blocker with the big stick, and the catching glove
    const zb = lerp(1.95, 1.7, dn) * B, bh = [0.85 * B, -hs * (1.0 + dn * 0.12) * B + side * 0.5, zb], ch = [0.72 * B, hs * (1.12 + dn * 0.2) * B + side * 0.5, zb + 0.25 * B], far = Math.max(1.4, reach) * BODY;
    const high = (v && v.z !== undefined ? clamp(v.z, 1, 4.3) : 3) * UP; if (k === 'glove') { ch[1] = lerp(ch[1], hs * far, ex); ch[2] = lerp(ch[2], high, ex); } if (k === 'blocker') { bh[1] = lerp(bh[1], -hs * far, ex); bh[2] = lerp(bh[2], high, ex); }
    if (k === 'chest' || k === 'cover') { const z = k === 'cover' ? 0.45 * B : 2.6 * B; ch[0] = lerp(ch[0], (k === 'cover' ? 1.6 : 0.95) * B, ex); ch[1] = lerp(ch[1], hs * 0.2 * B, ex); ch[2] = lerp(ch[2], z, ex); bh[1] = lerp(bh[1], -hs * 0.8 * B, ex); }
    const BH = at(...bh), CH = at(...ch), sw = k === 'stick' ? clamp(v.off, -0.7, 0.7) * ex * BODY : 0, tip = k === 'blocker' ? at(bh[0] + 0.8 * B, bh[1] + hs * 1.2 * B, lerp(0.1, 1.6, ex)) : at(1.5 * B, -hs * 0.3 * B + sw, 0.1), sho = sd => { const q = rot(T, 0, sd * 0.68 * B), c = mix(hip, neck, 0.84); return [c[0] + q[0], c[1] + q[1], c[2]]; }, out = sd => { const q = rot(T, -0.3, sd); return [q[0], q[1], -0.5]; };
    add(mix(hip, neck, 0.6), () => this.jersey(p, hip, neck, T, 1.2));
    add(mix(BH, tip, 0.4), () => { const m = mix(BH, tip, 0.42), t = [tip[0] + (at(0, hs, 0)[0] - p.x) * 0.95, tip[1] + (at(0, hs, 0)[1] - p.y) * 0.95, tip[2]]; this.line(BH, m, 0.18, '#dfe5e9'); this.line(m, tip, 0.44, 'rgba(14,20,30,.5)'); this.line(m, tip, 0.36, '#f2f5f7'); this.line(tip, t, 0.34, '#14171b'); }, -0.2);
    add(mix(sho(-hs), BH, 0.7), () => { this.arm(p, sho(-hs), BH, out(-hs), 1); const o = []; for (const y of [-0.3, 0.3]) for (const z of [-0.52, 0.52]) for (const x of [0.02, 0.24]) o.push(at(bh[0] + x * B, bh[1] + y * B, bh[2] + z * B)); this.solid(o, '#f4f6f8', 0.1); this.solid(o.filter((_, i) => i % 2).map((q, i) => mix(q, at(bh[0] + 0.24 * B, bh[1], bh[2]), 0.45)), K.white ? K.trim : K.body); }, -0.3);
    add(mix(sho(hs), CH, 0.7), () => { this.arm(p, sho(hs), CH, out(hs), 1); const c = this.P(...CH), r = 1.62 * B * 0.5 * c[2], f = this.P(...at(ch[0], ch[1] + hs, ch[2]))[0] < c[0] ? -1 : 1; g.save(); g.translate(c[0], c[1]); g.scale(f, 1); g.rotate(-1.15); g.drawImage(this.v.trapper(p), -r, -r, r * 2, r * 2); g.restore(); }, -0.3);
    const hd = rot(T, (0.22 + (sad ? 0.2 : 0)) * B, 0), h = [neck[0] + hd[0], neck[1] + hd[1], neck[2] + (sad ? 0.2 : 0.34) * B], pk = M.puck; add(h, () => this.head(p, h, sad ? T : T + clamp(root.Hockey.angDiff(Math.atan2(pk.y - p.y, pk.x - p.x), T), -1, 1), sad ? 0.6 : 0.16), -0.5);
    for (const [, f] of D.sort((a, b) => b[0] - a[0])) f();
  }
}
root.HockeySide = Side;
})(window);
