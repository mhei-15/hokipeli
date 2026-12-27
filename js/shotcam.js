// The Shot Cam: one against one seen from behind the shooter, or from behind your own net. It is the TV camera of side.js put down on the ice, so
// ice, boards, crowd, nets and players are the same ones. It always looks up the rink (+y), a little to either side, and never rolls.
// On a breakaway it comes down from where the top-down view hangs, and goes back up there afterwards: `u` is how far down it is, 0 to 1.
(function (root) {
'use strict';
const { clamp, lerp, hyp } = root.Hockey, { TALL } = root.HockeySolo, V = root.HockeyView, TAU = Math.PI * 2, SIZE = 1.3;
const near = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-dt * r)), smooth = q => q * q * q * (q * (6 * q - 15) + 10);
// a pose: X, Y, Z where it stands, tilt down from level, yaw (90 degrees: up the rink), F zoom, oy the row it looks at. Where does a point come out, and how deep?
const spot = (q, W, x, y, z) => { const c = Math.cos(q.yaw), n = Math.sin(q.yaw), dx = q.X - x, dy = y - q.Y, d = dx * c + dy * n, a = dy * c - dx * n, h = z - q.Z, w = Math.max(1, d * Math.cos(q.tilt) - h * Math.sin(q.tilt)); return [W / 2 + a * q.F / w, q.oy - (d * Math.sin(q.tilt) + h * Math.cos(q.tilt)) * q.F / w, w]; };

class ShotCam extends root.HockeySide {
  constructor(view) { super(view); this.both = true; this.thin = 0.45; this.mark = null; this.X = 0; this.Z = 16; this.u = 1; this.rise = 1; this.at = { X: 0, Y: 0 }; }
  emblem() { if (!this.logo) { this.logo = document.createElement('canvas'); this.logo.width = this.logo.height = 1; } } // painted on the ice the right way round for this camera already
  away(o) { return (this.X - o.x) * this.c + (o.y - this.Y) * this.n > 2.1; } // here everything in front is "the far side"
  bench() { if (this.Y < -32) super.bench(); }

  // Two things have to be in the picture, one above the other: for a shooter the net and his own skates, for your goalie the man coming and the
  // ice in front of the net. Tilt and zoom follow from that, whatever the shape of the screen
  low(s, dt, snap) {
    if (s.stand) return Object.assign(this.at, this.still(s));
    const W = this.W, H = this.H, q = this.at, k = snap ? 99 : 1, p = s.p; let up, low, most, yaw, a = 0.2, b; dt = snap ? 1 : dt; q.Z = s.me ? 16 : 13.5;
    if (s.me) {
      if (this.cur !== s) { this.cur = s; this.sent = false; } if (s.aim && !(p.wind > 0)) this.sent = true; if (snap || !s.over && !this.sent) { // behind him, on the line from the net through him, so that both stay in the picture. Once he has shot it stays where it is
        const D = Math.max(12, 89 - p.y), t = Math.atan2(p.x, D) * 0.85, x = clamp(p.x + Math.sin(t) * 23, -38, 38); q.Y = near(q.Y, p.y - Math.cos(t) * 23, 7 * k, dt); q.X = near(q.X, x, 8 * k, dt); q.px = p.x; q.py = p.y; }
      const d = 89 - q.Y, gap = Math.max(12, q.py - q.Y); yaw = Math.PI / 2 + lerp(Math.atan2(q.px - q.X, gap), Math.atan2(-q.X, d), 0.5); up = Math.atan2(q.Z - 5.2, hyp(d, q.X)); low = Math.atan2(q.Z, hyp(gap, q.px - q.X)); most = Math.min(0.52 * W * hyp(d, q.X, 11) / 6, 0.78 * W * 27 / 7); const B = this.box(); b = Math.abs(B.x - W / 2) < 0.18 * H ? Math.min(0.83, (B.y - 10 * this.v.d) / H) : 0.83; // on an upright phone the puck to shoot with and its net would lie over him: he stands above them
    } else { // turned a little towards a man coming in from the side
      const D = 89 + p.y, far = clamp((D - 42) / 36, 0, 1); q.Y = -101.5; q.X = near(q.X, clamp(s.g.x, -3, 3) * 0.3 - clamp(p.x, -25, 25) * 0.14, 3 * k, dt); if (snap || !s.over) q.to = near(q.to || 0, Math.atan2(p.x - q.X, D + 12.5) * 0.55, snap ? 99 : 4, dt);
      yaw = Math.PI / 2 + q.to; up = lerp(Math.atan2(13.5, 54), Math.atan2(7, Math.max(14, D + 12)), far); low = Math.atan2(13.5, 10.4); most = 0.86 * W * 15.6 / 6; b = 0.8;
    }
    const F = Math.min(H * (b - a) / 2 / Math.tan((low - up) / 2), most), tilt = (up + low) / 2; q.F = snap ? F : near(q.F, F, 6, dt); q.tilt = snap ? tilt : near(q.tilt, tilt, 6, dt); q.yaw = yaw; q.oy = H * (a + b) / 2; return q;
  }
  // Where the puck to shoot with and the net on it begin, in pixels of the picture: the edge towards the middle and the upper one. main.js has it measured (view.box, in those of the page), as it hangs on the phone's insets
  box() { const b = this.v.box, d = this.v.d; return b ? { x: b.x * d, y: b.y * d, left: b.left } : { x: this.W - 168 * d, y: this.H - 201 * d, left: false }; }
  // Target practice (target.js) says itself where the camera stands, and there it stays: worked out once for each shape of the picture
  still(s) { const W = this.W, H = this.H, top = (this.v.padT + 12) * this.v.d, b = this.box(), k = [W, H, top, b.x, b.y].join(); if (this.seen !== k) { this.seen = k; this.pose = s.stand(W, H, top, b); } return this.pose; }
  // the top-down view as a pose of this camera: straight down, with a lens shifted by its TIP
  high() { const v = this.v, k = v.k * v.d * v.zoom, h = V.HC / v.zoom; return { X: v.cam.x, Y: v.cam.y - V.TIP * h, Z: h, tilt: Math.PI / 2, yaw: Math.PI / 2, F: h * k, oy: this.H / 2 + V.TIP * h * k }; }

  // s: who is alone with whom (Match.solo). u: 1 down on the ice, 0 up where the top-down view is
  follow(s, dt, snap, u = 1) {
    const W = this.W = this.v.el.width, H = this.H = this.v.el.height, A = this.at; if (!s.over || A.of !== s) { A.of = s; A.mx = s.p.x; A.my = s.me ? Math.min(82, s.p.y) : Math.max(-78, s.p.y); } const E = s.me ? [[0, 89, 5], [A.mx, A.my, 0]] : [[A.mx, A.my, 3], [0, -89.5, 0]]; let q = this.low(s, dt, snap); this.u = u; const e = smooth(u); this.H = H;
    if (u < 1) { // on the way: the man and the net move evenly from where they were in one picture to where they are in the other, and the camera has to follow
      const h = this.high(), A0 = spot(h, W, ...E[0]), A1 = spot(q, W, ...E[0]), B0 = spot(h, W, ...E[1]), B1 = spot(q, W, ...E[1]), ya = lerp(A0[1], A1[1], e), yb = lerp(B0[1], B1[1], e), xb = lerp(B0[0], B1[0], e), m = { X: lerp(h.X, q.X, e), Y: lerp(h.Y, q.Y, e), Z: h.Z * Math.pow(q.Z / h.Z, e), tilt: lerp(h.tilt, q.tilt, e), yaw: lerp(h.yaw, q.yaw, e) };
      const c = Math.cos(m.yaw), n = Math.sin(m.yaw), down = ([x, y, z]) => Math.tan(clamp(Math.atan2(m.Z - z, (m.X - x) * c + (y - m.Y) * n) - m.tilt, -1.4, 1.4)), ta = down(E[0]), tb = down(E[1]); m.F = Math.max(0.2 * W, (yb - ya) / Math.max(0.05, tb - ta)); m.oy = ya - m.F * ta;
      for (let i = 0; i < 3; i++) { const o = spot(m, W, ...E[1]); m.X += (o[0] - xb) * o[2] / m.F / n; } q = m;
    }
    this.X = q.X; this.Y = q.Y; this.Z = q.Z; this.F = q.F; this.oy = q.oy; this.ox = W / 2; this.cp = Math.cos(q.tilt); this.sp = Math.sin(q.tilt); this.c = Math.cos(q.yaw); this.n = Math.sin(q.yaw);
    this.B = lerp(V.SIZE, SIZE, e); this.U = lerp(1, TALL, e); this.rise = clamp((e - 0.3) / 0.4, 0, 1); this.open = this.rise < 1; // players shrink to their size down here; stands and boards come up out of the painted ones
    if (!snap) { this.slow = lerp(this.slow, dt, 0.05); if (this.slow > 0.037) this.lite = true; }
  }
  // where a finger points: on the plane of the net the shot is going to, as x and z in the engine's feet, and on the ice
  point(sx, sy, e) {
    const u = (sx - this.ox) / this.F, w = (this.oy - sy) / this.F, d = this.cp + w * this.sp, h = -this.sp + w * this.cp, dx = -d * this.c + u * this.n, dy = d * this.n + u * this.c, t = (89 * e - this.Y) / dy, i = h < -0.01 ? this.Z / -h : 1e4; // a ray: d along the ice, h up, u to the right
    return { x: this.X + dx * t, z: (this.Z + h * t) / this.U, ix: this.X + dx * i, iy: this.Y + dy * i, px: this.P(0, 89 * e, 2)[2] };
  }

  frame(M, s, dt, fr) {
    const v = this.v, g = this.g = v.g, W = this.W, H = this.H, pk = M.puck; this.time += dt; this.people(); this.emblem();
    v.shake = Math.max(0, v.shake - dt * 5); const j = v.shake * W * 0.004, ox = this.ox, oy = this.oy; this.ox += (Math.random() - 0.5) * j; this.oy += (Math.random() - 0.5) * j;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.lineJoin = g.lineCap = 'round'; g.fillStyle = '#12151a'; g.fillRect(0, 0, W, H);
    this.joy = 0; for (let i = 0; i < 2; i++) if (v.lamp[i] > 0) { v.lamp[i] -= dt; this.joy = v.crest && M.teams[i ? 0 : 1].def.name === v.crest.name ? 0.86 : 0.1; }
    const deep = p => this.P(p.x, p.y, 0)[3], seen = p => deep(p) > 5, idle = M.phase ? M.teams[1 - M.side].sk[0] : null, men = v.men(M, dt).filter(p => p !== idle); for (const p of men) if (p.pos !== 'G') v.rig(p, M, dt); if (dt > 0) for (const p of men) v.skates(p, dt); v.bottles(dt);
    this.k = this.P(0, 89 * s.e, 0)[2]; this.floor(); if (this.rise > 0) { for (const f of [() => this.stands(true), () => this.boards(), () => this.glow()]) { g.globalAlpha = this.rise; f(); } g.globalAlpha = 1; }
    const z = pk.z * this.U; this.vz = z >= this.pz ? 0 : Math.min((this.vz || 0) - 32 * dt, pk.vz * this.U); this.pz = z >= this.pz ? z : Math.max(z, this.pz + this.vz * dt); if (pk.c) this.trail.length = 0; if (dt > 0) { this.trail.push([pk.x, pk.y, this.pz + 0.15]); while (this.trail.length > 12) this.trail.shift(); }
    // whoever comes between the camera and the man with the puck is only hinted at
    const thin = p => p !== s.p && p !== s.g && this.u > 0.5 && deep(p) < (s.me ? 17 : 9) ? clamp((deep(p) - 6) / 11, 0.1, 1) : 1;
    const sh = v.shadow(), on = men.filter(seen); for (const p of on) { const q = v.rigs.get(p), r = (p.pos === 'G' ? 3 : 2.5) * this.B / SIZE, o = this.P(p.x + p.vx * fr + (q ? q.ux * 0.6 : 0), p.y + p.vy * fr + (q ? q.uy * 0.6 : 0), 0), f = this.sp * r * o[2] * 1.05; g.drawImage(sh, o[0] - r * o[2] * 1.15, o[1] - f * 0.86, r * o[2] * 2.3, f * 2); }
    const L = on.map(p => ({ w: deep(p), f: () => { g.globalAlpha = thin(p); p.pos === 'G' ? this.goalie(p, M) : this.player(p, M, fr); g.globalAlpha = 1; } })); for (const e of [-1, 1]) { const o = this.P(0, 89.4 * e, 0); if (o[3] > 5) L.push({ w: o[3], f: () => { this.k = o[2]; this.net(e, M, dt); } }); }
    if (!pk.hidden && !pk.inNet && seen(pk)) L.push({ w: deep(pk), f: () => this.puck(M) }); this.snow(dt, L); for (const o of L.sort((a, b) => b.w - a.w)) o.f();
    v.spark(dt, (x, y, z) => this.P(x, y, z * this.U), '255,236,190', 2.5 * v.d); if (this.u > 0.3) this.cues(M, s, dt);
    { const a = 0.62 * this.rise; if (a > 0) { const f = g.createLinearGradient(0, 0, 0, H * 0.2); f.addColorStop(0, `rgba(10,12,16,${a})`); f.addColorStop(1, 'rgba(10,12,16,0)'); g.fillStyle = f; g.fillRect(0, 0, W, H * 0.2); } }
    if (!s.me && v.lamp[0] > 0) { g.fillStyle = `rgba(226,30,42,${0.16 + 0.1 * Math.sin(this.time * 14)})`; g.fillRect(0, 0, W, H); } // their goal: the lamp behind you
    this.ox = ox; this.oy = oy;
  }

  // the ring that tells where their man is looking: wide and vague at first, then closing in on the spot; and a mark where your finger went
  cues(M, s, dt) {
    const g = this.g, c = s.cue, e = s.e, ring = (x, z, r, w, col) => { const p = this.P(x, 89 * e, z * this.U); g.beginPath(); g.arc(p[0], p[1], r * p[2], 0, TAU); g.lineWidth = w * p[2]; g.strokeStyle = col; g.stroke(); return p; };
    if (c && !s.me && !s.over) { const a = M.t - c.t0, u = Math.max(0, 1 - a / (c.len * 0.75)), al = clamp(a / 0.08, 0, 1), r = 0.5 + u * 1.3, x = c.x + c.ex * u, z = Math.max(0.35, c.z + c.ez * u); ring(x, z, r, 0.3, `rgba(16,20,26,${0.55 * al})`); const p = ring(x, z, r, 0.17, `rgba(255,214,64,${al})`); g.fillStyle = `rgba(255,214,64,${0.22 * al})`; g.beginPath(); g.arc(p[0], p[1], r * p[2], 0, TAU); g.fill(); }
    const m = this.mark; if (m && (m.t += dt) < 0.4) { const u = 1 - m.t / 0.4; if (m.z === undefined) { const p = this.P(m.x, m.y, 0); g.strokeStyle = `rgba(17,24,32,${u})`; g.lineWidth = 0.22 * p[2]; g.beginPath(); for (const o of [0, 0.9]) { g.moveTo(p[0] + (o - 0.5) * m.s * p[2], p[1] - 0.8 * p[2]); g.lineTo(p[0] + (o + 0.3) * m.s * p[2], p[1]); g.lineTo(p[0] + (o - 0.5) * m.s * p[2], p[1] + 0.8 * p[2]); } g.stroke(); } else { ring(m.x, m.z, 0.45 + u * 0.5, 0.26, `rgba(255,255,255,${u})`); ring(m.x, m.z, 0.45 + u * 0.5, 0.13, `rgba(208,32,46,${u})`); } } else this.mark = null;
  }
}
root.HockeyShotCam = ShotCam;
})(window);
