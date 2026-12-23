// The Shot Cam: the shootout seen from behind the shooter, or from behind your own net. It is the TV camera of side.js put down on the ice, so ice,
// boards, crowd, nets and players are the same ones. It always looks up the rink (+y), a little to either side, and never rolls.
(function (root) {
'use strict';
const { clamp, lerp, hyp, sgn } = root.Hockey, { TALL } = root.HockeyShootout, TAU = Math.PI * 2;
const near = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-dt * r));

class ShotCam extends root.HockeySide {
  constructor(view) { super(view); this.both = true; this.thin = 0.45; this.mark = null; this.X = 0; this.Z = 16; this.gap = 23; }
  emblem() { if (!this.logo) { this.logo = document.createElement('canvas'); this.logo.width = this.logo.height = 1; } } // painted on the ice the right way round for this camera already
  away(o) { return (this.X - o.x) * this.c + (o.y - this.Y) * this.n > 2.1; } // here everything in front is "the far side"
  bench() { if (this.Y < -32) super.bench(); }

  // Two things have to be in the picture, one above the other: for a shooter the net and his own skates, for your goalie the man coming and the
  // ice in front of the net. Tilt and zoom follow from that, whatever the shape of the screen
  follow(M, dt, snap) {
    const W = this.W = this.v.el.width, H = this.H = this.v.el.height, C = this.cam, me = M.side === M.user, k = snap ? 99 : 1; let lx, ly, up, low, most, a, b; dt = snap ? 1 : dt;
    if (me) {
      const p = M.p, live = M.phase !== 'after' && !M.puck.shot; if (snap || live) { this.Y = near(this.Y, p.y - 23, 7 * k, dt); this.X = near(this.X, p.x * (1 + 0.7 * 23 / Math.max(14, 89 - p.y)), 8 * k, dt); this.gap = p.y - this.Y; this.at = p.x; } // behind him, on the line from the net through him, so that both stay in the picture. Once he has shot it stays where it is
      this.Z = 16; const d = 89 - this.Y, A = Math.atan2(this.at - this.X, this.gap), N = Math.atan2(-this.X, d), z = lerp(A, N, 0.5); lx = this.X + Math.tan(z) * d; ly = 89; up = Math.atan2(this.Z - 5.2, d); low = Math.atan2(this.Z, this.gap || 23); most = Math.min(0.52 * W * hyp(d, 11) / 6, 0.78 * W * 27 / 7); a = 0.2; b = 0.83;
    } else {
      const D = 89 + M.p.y, far = clamp((D - 42) / 36, 0, 1); this.Y = -101.5; this.Z = 13.5; this.X = near(this.X, clamp(M.g.x, -3, 3) * 0.3, 3 * k, dt); lx = this.X * 0.6; ly = -60; up = lerp(Math.atan2(13.5, 54), Math.atan2(7, D + 12), far); low = Math.atan2(13.5, 10.4); most = 0.86 * W * 15.6 / 6; a = 0.2; b = 0.8;
    }
    const F = Math.min(H * (b - a) / 2 / Math.tan((low - up) / 2), most), tilt = (up + low) / 2, yaw = Math.atan2(ly - this.Y, -(lx - this.X)); // yaw as in Side: 90 degrees is straight up the rink
    C.f = snap ? F : near(C.f, F, 6, dt); C.t = snap ? tilt : near(C.t, tilt, 6, dt); this.F = C.f; this.cp = Math.cos(C.t); this.sp = Math.sin(C.t); this.c = Math.cos(yaw); this.n = Math.sin(yaw); this.ox = W / 2; this.oy = H * (a + b) / 2;
    if (!snap) { this.slow = lerp(this.slow, dt, 0.05); if (this.slow > 0.037) this.lite = true; }
  }
  // where a finger points: on the plane of the net the shot is going to, as x and z in the engine's feet, and on the ice
  point(sx, sy, e) {
    const u = (sx - this.ox) / this.F, w = (this.oy - sy) / this.F, d = this.cp + w * this.sp, h = -this.sp + w * this.cp, dx = -d * this.c + u * this.n, dy = d * this.n + u * this.c, t = (89 * e - this.Y) / dy, i = h < -0.01 ? this.Z / -h : 1e4; // a ray: d along the ice, h up, u to the right
    return { x: this.X + dx * t, z: (this.Z + h * t) / TALL, ix: this.X + dx * i, iy: this.Y + dy * i, px: this.P(0, 89 * e, 2)[2] };
  }

  frame(M, dt, fr, hot) {
    const v = this.v, g = this.g = v.g, W = this.W, H = this.H, pk = M.puck, me = M.side === M.user; this.time += dt; this.people(); this.emblem(); v.cam.x = this.X; v.cam.y = this.Y;
    v.shake = Math.max(0, v.shake - dt * 5); const j = v.shake * W * 0.004, ox = this.ox, oy = this.oy; this.ox += (Math.random() - 0.5) * j; this.oy += (Math.random() - 0.5) * j;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.lineJoin = g.lineCap = 'round'; g.fillStyle = '#12151a'; g.fillRect(0, 0, W, H);
    this.joy = 0; for (let i = 0; i < 2; i++) if (v.lamp[i] > 0) { v.lamp[i] -= dt; this.joy = v.crest && M.teams[i ? 0 : 1].def.name === v.crest.name ? 0.86 : 0.1; }
    const seen = p => this.P(p.x, p.y, 0)[3] > 5, men = v.men(M, dt).filter(p => p !== M.O.sk[0]); for (const p of men) if (p.pos !== 'G') v.rig(p, M, dt); if (dt > 0) for (const p of men) v.skates(p, dt); v.bottles(dt);
    this.k = this.P(0, 89 * M.e, 0)[2]; this.floor(); this.stands(true); this.boards(); this.glow();
    const z = pk.z * TALL; this.vz = z >= this.pz ? 0 : (this.vz || 0) - 32 * dt; this.pz = z >= this.pz ? z : Math.max(z, this.pz + this.vz * dt); if (pk.c) this.trail.length = 0; if (dt > 0) { this.trail.push([pk.x, pk.y, this.pz + 0.15]); while (this.trail.length > 12) this.trail.shift(); }
    const sh = v.shadow(), on = men.filter(seen); for (const p of on) { const q = v.rigs.get(p), r = p.pos === 'G' ? 3 : 2.5, s = this.P(p.x + p.vx * fr + (q ? q.ux * 0.6 : 0), p.y + p.vy * fr + (q ? q.uy * 0.6 : 0), 0), f = this.sp * r * s[2] * 1.05; g.drawImage(sh, s[0] - r * s[2] * 1.15, s[1] - f * 0.86, r * s[2] * 2.3, f * 2); }
    const L = on.map(p => ({ w: this.P(p.x, p.y, 0)[3], f: () => p.pos === 'G' ? this.goalie(p, M) : this.player(p, M, fr) })); for (const e of [-1, 1]) { const o = this.P(0, 89.4 * e, 0); if (o[3] > 5) L.push({ w: o[3], f: () => { this.k = o[2]; this.net(e, M, dt); } }); }
    if (!pk.inNet && seen(pk)) L.push({ w: this.P(pk.x, pk.y, 0)[3], f: () => this.puck(M) }); this.snow(dt, L); for (const o of L.sort((a, b) => b.w - a.w)) o.f();
    this.cues(M, dt);
    { const f = g.createLinearGradient(0, 0, 0, H * 0.2); f.addColorStop(0, 'rgba(10,12,16,.62)'); f.addColorStop(1, 'rgba(10,12,16,0)'); g.fillStyle = f; g.fillRect(0, 0, W, H * 0.2); }
    if (!me && v.lamp[0] > 0) { g.fillStyle = `rgba(226,30,42,${0.16 + 0.1 * Math.sin(this.time * 14)})`; g.fillRect(0, 0, W, H); } // their goal: the lamp behind you
    this.ox = ox; this.oy = oy;
  }

  // the ring that tells where their man is looking: wide and vague at first, then closing in on the spot; and a mark where your finger went
  cues(M, dt) {
    const g = this.g, c = M.cue, e = M.e, ring = (x, z, r, w, col) => { const p = this.P(x, 89 * e, z * TALL); g.beginPath(); g.arc(p[0], p[1], r * p[2], 0, TAU); g.lineWidth = w * p[2]; g.strokeStyle = col; g.stroke(); return p; };
    if (c && M.side !== M.user && M.phase === 'go') { const a = M.t - c.t0, u = Math.max(0, 1 - a / (c.len * 0.75)), al = clamp(a / 0.08, 0, 1), r = 0.5 + u * 1.3, x = c.x + c.ex * u, z = Math.max(0.35, c.z + c.ez * u); ring(x, z, r, 0.3, `rgba(16,20,26,${0.55 * al})`); const p = ring(x, z, r, 0.17, `rgba(255,214,64,${al})`); g.fillStyle = `rgba(255,214,64,${0.22 * al})`; g.beginPath(); g.arc(p[0], p[1], r * p[2], 0, TAU); g.fill(); }
    const m = this.mark; if (m && (m.t += dt) < 0.4) { const u = 1 - m.t / 0.4; if (m.z === undefined) { const p = this.P(m.x, m.y, 0); g.strokeStyle = `rgba(17,24,32,${u})`; g.lineWidth = 0.22 * p[2]; g.beginPath(); for (const o of [0, 0.9]) { g.moveTo(p[0] + (o - 0.5) * m.s * p[2], p[1] - 0.8 * p[2]); g.lineTo(p[0] + (o + 0.3) * m.s * p[2], p[1]); g.lineTo(p[0] + (o - 0.5) * m.s * p[2], p[1] + 0.8 * p[2]); } g.stroke(); } else { ring(m.x, m.z, 0.45 + u * 0.5, 0.26, `rgba(255,255,255,${u})`); ring(m.x, m.z, 0.45 + u * 0.5, 0.13, `rgba(208,32,46,${u})`); } } else this.mark = null;
  }
}
root.HockeyShotCam = ShotCam;
})(window);
