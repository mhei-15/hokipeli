// The game in 3D: takes the place of HockeyView and HockeySide before js/main.js starts, so that the game itself, its taps, sounds and screens are the same.
// The picture is on a canvas of its own underneath (#ice3d). The game's canvas (#rink) is see-through on top of it: it takes the taps, and shows what lies over
// the picture. The shootout still draws itself there the old way and covers everything.
(function (root) {
'use strict';
const { Scene, Governor, copy } = root.Scene3D, { rgb } = root.Stage3D, Flat = root.HockeyView, UP = root.HockeySolo.TALL, { Match } = root.Hockey, $ = id => document.getElementById(id), FOV = 0.8, TAN = Math.tan(FOV / 2);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, hyp = Math.hypot, store = { get(k, d) { try { const v = localStorage.getItem('kaukalo3d.' + k); return v === null ? d : +v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('kaukalo3d.' + k, v); } catch (e) { } } };
const LOOK = { angle: 40, wide: 67 }; // the camera behind the person's team: how steeply it looks down, and how many feet of ice it sees across
// breakaways have a camera of their own, drawn the old way: here they are played like any other attack
root.Hockey.Match = class extends Match { constructor(o) { super(Object.assign({}, o, { solos: false })); } };

class View extends Flat {
  constructor(el) {
    el.getContext('2d'); super(el); // asked for first, or it would not be see-through
    this.look = { angle: store.get('angle', LOOK.angle), wide: store.get('wide', LOOK.wide) }; this.cv3 = $('ice3d'); this.f = { x: 0, y: 0 }; this.gov = new Governor(() => this.sharpen()); this.idle = 0; this.stale = true;
    try { this.scene = new Scene(this.cv3, this); this.make = this.scene.make(); } catch (e) { $('wait').firstChild.textContent = 'This phone could not start the 3D drawing: ' + e.message; }
  }
  resize() { const r = this.el.getBoundingClientRect(), d = Math.min(root.devicePixelRatio || 1, 2); this.w = r.width; this.h = r.height; this.d = d; this.el.width = Math.round(r.width * d); this.el.height = Math.round(r.height * d); this.k = Math.min(this.w / 75, this.h / 100); if (!this.ice) { this.q = 13; this.paintIce(); } this.sharpen(); }
  sharpen() { const d = this.d * this.gov.sharp; this.cv3.width = Math.round(this.w * d); this.cv3.height = Math.round(this.h * d); this.idle = 0; }
  // new ice or new teams: the pictures go to the graphics chip before the next frame. Skate marks would have to go there every frame, so there are none
  paintIce() { super.paintIce(); this.stale = true; this.mg = NONE; }
  dress(home, teams) { super.dress(home, teams); this.stale = true; }
  zamboni() { }

  // ---------- the camera ----------
  far() { return Math.max(this.look.wide / (2 * TAN * (this.w / this.h)), 112) / this.zoom; }
  // how far ahead of the middle of the picture the ice is that shows at this height of the screen, 0 top to 1 bottom
  ahead(at) { const e = this.look.angle * Math.PI / 180, D = this.far(), a = e - Math.atan(TAN * (1 - 2 * at)); return a < 0.06 ? 400 : D * Math.sin(e) / Math.tan(a) - D * Math.cos(e); }
  camera(M, dt, snap) { // narrower than 65 ft and teammates on the far side are off the screen too often to pass to
    const p = M.puck, dir = M.user === 1 ? -1 : 1, top = this.padT / this.h, bot = this.padB / this.h, mid = this.ahead((1 + top - bot) / 2); let ty = p.y + clamp(p.vy * 0.25, -9, 9) * 0.6 + 6 - mid + (M.user >= 0 ? dir * clamp((p.y * dir - 4) * 0.4, 0, 10) : 0);
    const lo = -89 - this.ahead(0.84 - bot * 0.9), hi = 89 - this.ahead(0.2 + top * 0.9); ty = lo > hi ? (lo + hi) / 2 : clamp(ty, lo, hi); const lx = Math.max(0, 47 - this.look.wide / this.zoom / 2), tx = clamp(p.x * (this.zoom > 1.05 ? 0.9 : 0.6), -lx, lx), k = snap ? 1 : 1 - Math.exp(-dt * 3.4);
    this.f.x = lerp(this.f.x, tx, k); this.f.y = lerp(this.f.y, ty, k); this.cam.x = this.f.x; this.cam.y = this.f.y;
  }
  // where the camera is, and which way is right, up and forward for it
  aim() { const e = this.look.angle * Math.PI / 180, D = this.far(), c = Math.cos(e), s = Math.sin(e), sh = this.shake, jx = (Math.random() - 0.5) * sh * 0.4, jy = (Math.random() - 0.5) * sh * 0.4, x = this.f.x + jx, y = this.f.y + jy; return { eye: [x, y - D * c, D * s], at: [x, y, 0], up: [0, s, c], fov: FOV, near: 12, D, e, reach: Math.min(56, this.look.wide * 0.85 + 8), reachY: 88, focus: [this.f.x * 0.4, y + 22, 0] }; }
  toScreen(x, y, z = 0) { const e = this.look.angle * Math.PI / 180, D = this.far(), c = Math.cos(e), s = Math.sin(e), dy = y - this.f.y, d = Math.max(1, D + dy * c - z * s), F = this.h / 2 / TAN; return [this.w / 2 + (x - this.f.x) * F / d, this.h / 2 - (dy * s + z * c) * F / d, F / d]; }
  ray(cx, cy) { const e = this.look.angle * Math.PI / 180, D = this.far(), c = Math.cos(e), s = Math.sin(e), F = this.h / 2 / TAN, u = (cx - this.w / 2) / F, v = (this.h / 2 - cy) / F; return { o: [this.f.x, this.f.y - D * c, D * s], d: [u, c + v * s, -s + v * c] }; }
  ground(cx, cy) { const { o, d } = this.ray(cx, cy), t = d[2] < -0.02 ? -o[2] / d[2] : 600; return [o[0] + d[0] * t, Math.min(o[1] + d[1] * t, 140)]; }
  // What a finger means. The game asks for a spot on the ice, but a finger goes to what it sees: a man, who stands up from the ice, or the net
  toWorld(cx, cy) {
    const M = this.M, P = this.ground(cx, cy); if (!M || M.user < 0) return P; const T = M.teams[M.user], c = M.puck.c, { o, d } = this.ray(cx, cy); let best = null, bd = 44;
    for (const p of c === T.g ? [...T.sk, T.g] : T.sk) { const a = this.toScreen(p.x, p.y), b = this.toScreen(p.x, p.y, 7), vx = b[0] - a[0], vy = b[1] - a[1], u = clamp(((cx - a[0]) * vx + (cy - a[1]) * vy) / (vx * vx + vy * vy || 1), 0, 1); let l = hyp(cx - a[0] - vx * u, cy - a[1] - vy * u); if (p === c && c !== T.g) l += 14; if (l < bd) { bd = l; best = p; } }
    const t = (89 - o[1]) / d[1], x = o[0] + d[0] * t, z = (o[2] + d[2] * t) / UP, wide = 12 / this.toScreen(0, 89)[2]; // the net as it stands there: its upper half is high, its foot and the ice in front low
    if (T.dir > 0 && M.puck.y > -5 && Math.abs(x) < 3 + wide && z > -0.3 && z < 4 + wide && !(best && bd < 6)) return [clamp(x * 1.15, -5, 5), z > 2.3 ? 92 : z < 1.2 ? 88 : 89.7]; return best ? [best.x, best.y] : P;
  }

  // ---------- one frame ----------
  draw(M, dt, fr, ui) { const c = this.aim(), A = this.scene && this.scene.arena; this.show(M, dt, fr, c, { rings: ui ? this.marksOf(M) : null, props: A && [A.still, A.far, A.near, A.nets], panes: A && [A.glass] }); this.over(M, dt); }
  show(M, dt, fr, cam, o) {
    this.M = M; const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.el.width, this.el.height); if (!this.scene) return; if (!this.scene.ready) { const s = this.make.next(); $('part').style.width = Math.round((s.value || 1) * 100) + '%'; if (s.done) $('wait').hidden = true; return; }
    if (this.stale) { this.stale = false; this.scene.dress(this.crest); this.idle = 0; } if (dt === 0 && this.idle++ > 1) return; if (dt > 0) this.idle = 0; // a still picture need not be drawn again: the phone can cool down while the game is paused
    this.time = (this.time || 0) + dt; this.shake = Math.max(0, this.shake - dt * 5); for (let i = 0; i < 2; i++) { this.bulge[i] = Math.max(0, this.bulge[i] - dt * 1.6); this.lamp[i] = Math.max(0, this.lamp[i] - dt); } if (dt > 0 && this.gov.count(performance.now())) figures(this);
    this.scene.paint(M, this.men(M, dt), dt, fr, cam, Object.assign({ cs: 1.75, puck: 3.4, high: true }, o));
  }
  marksOf(M) {
    const L = [], u = M.user, T = M.teams[u], c = M.puck.c, live = M.state === 'play'; if (!T) return L; const C = this.col && this.col[0] === T.def.color ? this.col[1] : (this.col = [T.def.color, rgb(T.def.color).map(v => Math.pow(v, 1 / 2.2))])[1], INK = [0.07, 0.09, 0.12];
    if (live) for (const p of T.sk) { const on = p === c; L.push({ x: p.x, y: p.y, r: on ? 3.2 + Math.sin(this.time * 7) * 0.1 : 2.8, w: on ? 0.55 : 0.22, c: C, a: on ? 0.95 : T.has ? 0.6 : 0.3 }); }
    if (live && c === T.g && c.how !== 'cover') { const left = M.crease(c) ? clamp(1 - (M.t - c.heldT) / root.Hockey.G.hold, 0, 1) : 1; L.push({ x: c.x, y: c.y, r: 4.2, w: 0.2, c: C, a: 0.4 }, { x: c.x, y: c.y, r: 4.2, w: 0.6, c: C, a: 0.95, part: left }); }
    const q = M.queue; if (q) { const pass = q.k === 'pass', r = 3.7 + Math.sin(this.time * 16) * 0.5; L.push({ x: pass ? q.to.x : 0, y: pass ? q.to.y : 89 * T.dir, r: pass ? r : r + 1.5, w: 0.45, c: INK, a: 1, dash: 12 }); }
    for (const f of this.fx) if (f.z === undefined) L.push({ x: f.p ? f.p.x : f.x, y: f.p ? f.p.y : f.y, r: 2.4 + f.t * 11, w: 0.4, c: INK, a: 1 - f.t / 0.32 }); return L;
  }
  // what lies over the picture: the spot aimed at, sparks off the iron, the red light
  over(M, dt) {
    const g = this.g, d = this.d; g.setTransform(d, 0, 0, d, 0, 0); for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += dt; if (f.t > 0.32) { this.fx.splice(i, 1); continue; } if (f.z === undefined) continue; const u = f.t / 0.32, [x, y, k] = this.toScreen(f.x, f.y, f.z * UP), r = (0.6 + (1 - u) * 0.8) * k; g.globalAlpha = Math.min(1, 1.6 * (1 - u)); for (const [c, w] of [['#fff', 4], ['#d0202e', 2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * r * 0.55, y + b * r * 0.55); g.lineTo(x + a * r * 1.5, y + b * r * 1.5); } g.stroke(); } g.globalAlpha = 1; }
    const q = this.ring; if (q && (q.t += dt) < 0.22) { const [x, y, k] = this.toScreen(q.x, q.y, q.z * UP), u = 1 - q.t / 0.22; g.strokeStyle = `rgba(214,120,20,${u})`; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, r = (0.5 + (1 - u) * 2) * k; g.moveTo(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); } else this.ring = null;
    for (let i = 0; i < 2; i++) if (this.lamp[i] > 0) { const [x, y, k] = this.toScreen(0, i ? 97 : -97, 6), r = 34 * k, a = 0.3 + 0.2 * Math.sin(this.time * 14), s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(240,34,44,${a})`); s.addColorStop(1, 'rgba(240,34,44,0)'); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); }
  }
}
// something to draw on that draws nothing
const NONE = new Proxy({}, { get: () => () => { }, set: () => true });

// ---------- goal replays, from the TV camera at centre ice ----------
class Side {
  constructor(view) { this.v = view; this.trail = []; this.pz = 0; this.x = this.y = 0; this.w = 60; }
  camera(M, dt, e, hot, snap) { const p = M.puck, k = snap ? 1 : 1 - Math.exp(-dt * 4.5), asp = this.v.w / this.v.h, want = hot ? lerp(30, 56, clamp(asp - 0.5, 0, 1)) : lerp(46, 84, clamp(asp - 0.5, 0, 1)); this.x = lerp(this.x, p.x * 0.75, k); this.y = lerp(this.y, clamp(p.y + clamp(p.vy * 0.12, -6, 6), -82, 82), k); this.w = lerp(this.w, want, snap ? 1 : 1 - Math.exp(-dt * 2.2)); }
  draw(M, dt, fr) { const v = this.v, A = v.scene && v.scene.arena, eye = [100, 0, 38], at = [this.x, this.y, 2.6], D = hyp(eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]); v.show(M, dt, fr, { eye, at, up: [0, 0, 1], fov: 2 * Math.atan(Math.min(this.w / 2 / D / (v.w / v.h), 0.9)), near: 12, reach: 42, reachY: 42, focus: [at[0], at[1], 0] }, { cs: 1.38, puck: 2, rings: null, props: A && [A.still, A.far, A.nets], panes: null }); }
}

// ---------- the camera button ----------
function figures(v) { if ($('look').hidden) return; const G = v.gov; $('rate').textContent = G.now + ' frames a second, ' + G.lowest + `, sharpness ${Math.round(G.sharp * 100)}%`; }
function wire(v) {
  const show = () => { for (const k of ['angle', 'wide']) { $(k).value = v.look[k]; $(k + '-v').textContent = Math.round(v.look[k]) + (k === 'angle' ? '\u00b0' : ' ft'); } }; show();
  for (const k of ['angle', 'wide']) $(k).addEventListener('input', () => { v.look[k] = +$(k).value; store.set(k, v.look[k]); v.idle = 0; if (v.M) v.camera(v.M, 0, true); show(); });
  $('look-b').addEventListener('click', () => { const o = $('look').hidden; $('look').hidden = !o; $('look-b').setAttribute('aria-expanded', o); if (o) figures(v); }); $('look-0').addEventListener('click', () => { for (const k in LOOK) { v.look[k] = LOOK[k]; store.set(k, LOOK[k]); } if (v.M) v.camera(v.M, 0, true); v.idle = 0; show(); });
  $('copy').addEventListener('click', () => { if (v.scene) copy($('copy'), $('text'), v.gov.report(`Kaukalo in 3D: angle ${v.look.angle}, ${v.look.wide} ft across`, v.scene)); });
}
root.HockeyView = class extends View { constructor(el) { super(el); wire(this); } }; root.HockeySide = Side; root.HockeyView3D = View;
})(window);
