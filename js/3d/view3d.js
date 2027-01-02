// The game in 3D: the same three things js/main.js draws with in the classic look, a view, a TV camera and a camera for one against one. js/main.js makes them
// when the game opens. If that fails, main.js falls back to the classic look (plain()). The picture is on a canvas of its own underneath (#ice3d). The game's
// canvas (#rink) is see-through on top of it: it takes the taps, and shows what lies over the picture. How things are drawn is in scene.js and gl.js.
(function (root) {
'use strict';
const { Scene, Governor, copy, watch } = root.Scene3D, { rgb } = root.Stage3D, Flat = root.HockeyView, UP = root.HockeySolo.TALL, SIZE = 1.75, $ = id => document.getElementById(id), FOV = 0.8, TAN = Math.tan(FOV / 2);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, hyp = Math.hypot, store = { get(k, d) { try { const v = localStorage.getItem('kaukalo3d.' + k); return v === null ? d : +v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('kaukalo3d.' + k, v); } catch (e) { } }, drop(k) { try { localStorage.removeItem('kaukalo3d.' + k); } catch (e) { } } };
const LOOK = { angle: 40, wide: 70 }, LIT = [1, 0.776, 0.161], WORN = [[1, 0.5, 0.05], [0.93, 0.1, 0.08]]; // the camera behind the person's team: how steeply it looks down, and how many feet of ice it sees across
const PAN = { soon: 0.4, near: 16, full: 8, edge: 3.5, puck: 3, more: 3, k: 5 }; // it moves over for whoever can be passed to. soon: where they are in so many seconds, near, full: who counts, from so many feet behind the man with the puck a little, from there on wholly, edge, puck: how far inside the picture they and the puck stay, more: how much further to the side it may go than for the puck alone, k: how quickly it follows
// With the puck in their zone on an upright phone it looks down more steeply and hangs so that the zone fills the screen, or half of it would be empty ice below the play. steep, most: so many degrees more than otherwise, up to so many, net, line: at which height of the picture their goal line is, and
// their blue line at the lowest, 0 top to 1 bottom. It goes there once the person's team has had the puck so far in (y) for so long (s), sooner deep in than near the line, and back when the puck comes out (out), theirs a little before (soon, s), or they carry it out (from away on, as fast as run). k: how quickly, free: so many pixels below the score the goal line stays, whatever the screen and the slider
const DEEP = { steep: 16, most: 72, net: 0.4, line: 0.8, well: [35, 0.5], in: [27, 1], out: 23, soon: 0.5, away: 45, run: 6, k: 2.4, free: 64 }, RAD = Math.PI / 180;
// On a phone held sideways (from a picture 1.5 times as wide as high on, half of it at 1.25) it hangs lower and nearer, or half of the picture is spectators and the men are small. far: from how far away, top: with the slider at 70 degrees or more, as less of the ice behind and ahead of the puck is seen then, less: by so many degrees flatter than the slider says, but no flatter than least, up: the puck by so much of the height further up, or whoever is behind it is cut off below. low, window, off: while they line up for a faceoff the dot is lower instead, and to the right of its window, which ends so many pixels from the left, but no more than so many feet off the middle, or the centres stand in front of the puck
const SIDE = { far: 86, top: 125, less: 12, least: 22, up: 0.19, low: -0.06, window: 262, off: 7 };
// After a goal of the person's own it glides in on the scorer and whoever comes to him, above the banner. wait, in: so long it waits, and then takes, tilt: how steeply it looks down there, wide, tall: at least so many feet of ice across and of height, push: it moves in by so much more until time is up, near: who counts, wholly from so many feet
// away, and not at all from twice as far
const JOY = { wait: 0.1, in: 0.8, tilt: 20, wide: 40, tall: 55, push: 0.2, time: 2.6, near: 18 };

class View extends Flat {
  // The canvas on top is empty most of the time, and an empty one is hidden, or the phone lays it over the picture sixty times a second for nothing.
  // Whoever asks for its context means to paint on it
  get g() { if (!this.used) { this.used = true; if (this.blank) { this.blank = false; this.el.style.opacity = 1; } } return this.ctx; }
  set g(c) { this.ctx = c; }
  wipe() { const g = this.ctx; if (this.used) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, this.el.width, this.el.height); this.used = false; this.quiet = 0; } else if (!this.blank && ++this.quiet > 3) { this.blank = true; this.el.style.opacity = 0; } }
  constructor(el) {
    super(el); // asked for first, or it would not be see-through
    this.look = { angle: store.get('angle', LOOK.angle), wide: store.get('wide', LOOK.wide) }; this.cv3 = $('ice3d'); this.f = { x: 0, y: 0 }; this.vx = 0; this.gov = new Governor(() => this.sharpen()); this.idle = 0; this.stale = true;
    const beat = t => { this.beat = t; requestAnimationFrame(beat); }; this.beat = 0; requestAnimationFrame(beat); // when the screen shows the frames, however long the game takes over each
    this.set(); const on = () => document.body.classList.contains('d3'); watch(this.cv3, () => { // nobody can play without a picture. If the phone does not give the graphics back, say what helps
      this.scene = null; $('part').style.width = '0'; $('wait').hidden = false; if (!on()) return; if (!$('pause').hidden) $('pause').click(); let left = 6; clearInterval(this.hope); this.hope = setInterval(() => { if (on() && !$('pause').hidden) $('pause').click(); /* a replay has no pause button: then as soon as it is over */ if (!document.hidden && --left <= 0) { clearInterval(this.hope); if (this.fail) this.fail(true); } }, 1000); }, () => { this.set(); if (!this.scene && on() && this.fail) this.fail(true); });
    for (const [o, k] of [[document, 'visibilitychange'], [root, 'pageshow']]) o.addEventListener(k, () => { this.idle = 0; }); // a paused picture may be gone after a while in the background
  }
  set() { clearInterval(this.hope); $('wait').hidden = false; $('wait').firstChild.textContent = 'Building the players'; try { this.scene = new Scene(this.cv3, this); this.make = this.scene.make(); this.stale = true; this.idle = 0; } catch (e) { this.scene = null; $('wait').hidden = false; $('wait').firstChild.textContent = 'This phone could not start the 3D drawing: ' + e.message; } }
  resize() { const r = this.el.getBoundingClientRect(), d = Math.min(root.devicePixelRatio || 1, 2); this.w = r.width; this.h = r.height; this.d = d; this.el.width = Math.round(r.width * d); this.el.height = Math.round(r.height * d); this.k = Math.min(this.w / 75, this.h / 100); if (!this.ice) { this.q = 13; this.paintIce(); } this.sharpen(); }
  sharpen() { const d = this.d * this.gov.sharp; this.cv3.width = Math.round(this.w * d); this.cv3.height = Math.round(this.h * d); this.idle = 0; }
  // new ice or new teams: the pictures go to the graphics chip before the next frame. Skate marks would have to go there every frame, so there are none
  paintIce() { super.paintIce(); this.stale = true; this.mg = NONE; this.marks.width = this.marks.height = 0; }
  dress(home, teams) { super.dress(home, teams); this.stale = true; }
  zamboni() { }
  event(e, M) { super.event(e, M); if (this.scene) this.scene.hall.event(e, M); }

  // ---------- the camera ----------
  get level() { const a = this.look.angle; return Math.max(Math.min(a, SIDE.least), a - SIDE.less * this.broad) * RAD; } // how steeply it looks down when it goes along with the puck
  get tilt() { if (this.glad) return lerp(this.was.e, JOY.tilt * RAD, this.glad); return this.deep ? lerp(this.look.angle, this.steep, this.deep) * RAD : this.level; } // and just now
  get steep() { const a = this.look.angle; return Math.max(a, Math.min(a + DEEP.steep, DEEP.most)); }
  far() { if (this.glad) return this.was.D * Math.pow(this.joy.D / this.was.D, this.glad); return Math.max(this.look.wide / (2 * TAN * (this.w / this.h)), lerp(112, lerp(SIDE.far, SIDE.top, clamp((this.look.angle - LOOK.angle) / 30, 0, 1)) * this.look.wide / LOOK.wide, this.broad)) / this.zoom; }
  // how far ahead of the middle of the picture the ice is that shows at this height of the screen, 0 top to 1 bottom
  ahead(at, e = this.level, D = this.far()) { const a = e - Math.atan(TAN * (1 - 2 * at)); return a < 0.06 ? 400 : D * Math.sin(e) / Math.tan(a) - D * Math.cos(e); }
  // How far to the side the camera stands: where the puck wants it (at), but no further than lets teammates be seen who are level with the puck or ahead of it. That goes for a loose
  // puck and one on its way as well, so that they are in the picture before somebody has it. If two are too far apart for one picture, it stands between them
  across(M, at) {
    const T = M.teams[M.user], p = M.puck, c = p.c; if (!T || M.phase || this.zoom > 1.05 || c && c !== T.g && !T.sk.includes(c)) return at; const e = this.tilt, dir = M.user === 1 ? -1 : 1, D = this.far(), cy = c ? c.y : p.y, half = (y, z) => Math.max(1, D + (y - this.f.y) * Math.cos(e) - z * Math.sin(e)) * TAN * this.w / this.h; let lo = -99, hi = 99;
    for (const m of T.sk) { if (m === c) continue; const x = m.x + m.vx * PAN.soon, y = m.y + m.vy * PAN.soon, u = clamp(((y - cy) * dir + PAN.near) / (PAN.near - PAN.full), 0, 1); if (!u) continue; const h = half(y, 3) - PAN.edge + (1 - u) * 15; lo = Math.max(lo, x - h); hi = Math.min(hi, x + h); }
    const x = p.x + p.vx * 0.2, h = half(p.y, 0) - PAN.puck - Math.max(0, 70 - this.look.wide) * 0.4 /* with less ice in view they do not all fit, and the puck comes first */, l = Math.max(0, 47 - this.look.wide / 2 + PAN.more); return clamp(clamp(lo > hi ? (lo + hi) / 2 : clamp(at, lo, hi), x - h, x + h), -l, l);
  }
  // Is it to be over their zone, and how far on its way there is it (deep, 0 to 1)? It starts and stops gently, and does not turn back for a puck that only touches the line
  settle(M, dt, snap) {
    const p = M.puck, c = p.c, y = p.y, T = M.teams[0]; if (M.user !== 0 || this.rerun || this.zoom !== 1 || this.h < this.w * 1.2 || M.phase || M.pucks) { this.into = false; this.deep = this.vd = this.stay = 0; return; }
    if (M.state === 'faceoff') this.into = false; // its window lies over the bottom of the picture
    else if (M.state === 'play') {
      if (y < DEEP.out || !T.has && y + p.vy * DEEP.soon < DEEP.out || c && c.team === 1 && y < DEEP.away && c.vy < -DEEP.run) { this.into = false; this.stay = 0; }
      else if (!T.has) this.stay = 0; else { this.stay += y > DEEP.well[0] ? dt / DEEP.well[1] : y > DEEP.in[0] ? dt / DEEP.in[1] : 0; if (this.stay >= 1 || snap && y > DEEP.well[0]) this.into = true; }
    } else this.stay = 0;
    const to = this.into ? 1 : 0, k = DEEP.k; if (snap) { this.deep = to; this.vd = 0; return; } const o = this.deep - to, j = this.vd + k * o, q = Math.exp(-k * dt); this.deep = to + (o + j * dt) * q; this.vd = (this.vd - k * j * dt) * q; if (Math.abs(this.deep - to) < 0.0005 && Math.abs(this.vd) < 0.001) { this.deep = to; this.vd = 0; }
  }
  // After a goal of the person's team, for as long as the others skate to the scorer: how far on its way to them the camera is (glad, 0 to 1), and where it goes (joy). It sets off from where it was then (was), or is there at once (snap). foot: how much of the picture the banner covers below, main.js says so
  rejoice(M, dt, snap) {
    if (this.rerun || M.user !== 0 || M.why !== 'goal' || M.scored !== 0 || M.state !== 'dead' && !(M.state === 'over' && this.joy) /* the last goal of the game, not one before the horn, of which `why` still tells */ || !M.goals.length) { this.glad = 0; if (!this.rerun) this.joy = null; return false; }
    const T = M.teams[0], who = M.goals[M.goals.length - 1].who, star = T.sk.find(p => p.a === who) || T.sk[0], first = !this.joy; if (first) { this.glad = 0; this.was = { x: this.f.x, y: this.f.y, e: this.tilt, D: this.far() }; this.joy = { t: 0 }; } const J = this.joy, X = star.x + star.vx * 0.25, Y = star.y + star.vy * 0.25; let x = X * 1.5, y = Y * 1.5, n = 1.5;
    for (const p of T.sk) { if (p === star) continue; const u = clamp(2 - hyp(p.x - X, p.y - Y) / JOY.near, 0, 1); x += p.x * u; y += p.y * u; n += u; } J.t = snap ? Math.max(J.t + dt, JOY.wait + JOY.in) : J.t + dt; const k = first ? 1 : 1 - Math.exp(-dt * 5), at = (this.padT + 24 + this.h - this.foot) / 2 / this.h, e = JOY.tilt * RAD, u = clamp((J.t - JOY.wait) / JOY.in, 0, 1), foot = Math.min(this.w / JOY.wide, this.h / JOY.tall) * (1 + JOY.push * clamp(J.t / JOY.time, 0, 1)); // foot: so many pixels
    J.x = lerp(first ? 0 : J.x, x / n, k); J.y = lerp(first ? 0 : J.y, y / n, k); J.D = this.h / 2 / TAN / foot; this.glad = u * u * (3 - 2 * u); this.f.x = lerp(this.was.x, J.x, this.glad); this.f.y = lerp(this.was.y, J.y + 5 / Math.tan(e) - this.ahead(at, e, J.D), this.glad); this.cam.x = this.f.x; this.cam.y = this.f.y; return true;
  }
  camera(M, dt, snap) { if (snap && !(dt > 0)) this.cut = true; /* not while it is held where a breakaway comes back to, in every frame after a goal */ // narrower than 65 ft and teammates on the far side are off the screen too often to pass to
    this.broad = M.user < 0 ? 0 : clamp((this.w / this.h - 1) * 2, 0, 1); if (this.rejoice(M, dt, snap)) return; const draws = this.broad && M.state === 'faceoff' && M.faceoff && M.fo && this.h <= 480; /* on higher screens its window is at the bottom, as in the styles */ this.prep = lerp(this.prep, draws ? 1 : 0, snap ? 1 : 1 - Math.exp(-dt * 3)); // how far it has got ready for a faceoff
    const p = M.puck, dir = M.user === 1 ? -1 : 1, top = this.padT / this.h, bot = this.padB / this.h + lerp(SIDE.up, SIDE.low, this.prep) * this.broad, mid = this.ahead((1 + top - bot) / 2); let ty = p.y + clamp(p.vy * 0.25, -9, 9) * 0.6 + 6 - mid + (M.user >= 0 ? dir * clamp((p.y * dir - 4) * 0.4, 0, 10) : 0);
    const lo = -89 - this.ahead(0.84 - bot * 0.9), hi = 89 - this.ahead(0.2 + top * 0.9); ty = lo > hi ? (lo + hi) / 2 : clamp(ty, lo, hi); const lx = Math.max(0, 47 - this.look.wide / this.zoom / 2), k = snap ? 1 : 1 - Math.exp(-dt * 3.4); this.settle(M, dt, snap); if (snap) this.f.y = this.hang(ty); /* across() reckons with it */ let tx = this.across(M, clamp(p.x * (this.zoom > 1.05 ? 0.9 : 0.6), -lx, lx)); if (draws) tx = M.fo[0] - clamp((SIDE.window + (this.w - SIDE.window) * 0.4 - this.w / 2) * this.far() / (this.h / 2 / TAN), 0, SIDE.off); // to the right of the window
    if (snap) { this.f.x = tx; this.vx = 0; } else { const o = this.f.x - tx, j = this.vx + PAN.k * o, q = Math.exp(-PAN.k * dt); this.f.x = tx + (o + j * dt) * q; this.vx = (this.vx - PAN.k * j * dt) * q; } // to the side on a spring, which starts and stops gently, or it would jerk when somebody new counts
    this.fy = snap ? ty : lerp(this.fy, ty, k); this.f.y = this.hang(this.fy); this.cam.x = this.f.x; this.cam.y = this.f.y;
  }
  // y: where it looks when it goes along with the puck. How much of the way from there to over their zone it is
  hang(y) { if (!this.deep) return y; const e = this.steep * RAD; return lerp(y, Math.max(Math.min(89 - this.ahead(DEEP.net, e), 25 - this.ahead(DEEP.line, e)), 89 - this.ahead((this.padT + DEEP.free) / this.h, e)), this.deep); }
  // where the camera is, and which way is right, up and forward for it
  aim() { const e = this.tilt, D = this.far(), c = Math.cos(e), s = Math.sin(e), sh = this.shake, jx = (Math.random() - 0.5) * sh * 0.4, jy = (Math.random() - 0.5) * sh * 0.4, x = this.f.x + jx, y = this.f.y + jy; return { eye: [x, y - D * c, D * s], at: [x, y, 0], up: [0, s, c], fov: FOV, near: 12, D, e, reach: Math.min(56, this.look.wide * 0.85 + 8), reachY: 88, focus: [this.f.x * 0.4, y + 22, 0] }; }
  toScreen(x, y, z = 0) { const e = this.tilt, D = this.far(), c = Math.cos(e), s = Math.sin(e), dy = y - this.f.y, d = Math.max(1, D + dy * c - z * s), F = this.h / 2 / TAN; return [this.w / 2 + (x - this.f.x) * F / d, this.h / 2 - (dy * s + z * c) * F / d, F / d]; }
  ray(cx, cy) { const e = this.tilt, D = this.far(), c = Math.cos(e), s = Math.sin(e), F = this.h / 2 / TAN, u = (cx - this.w / 2) / F, v = (this.h / 2 - cy) / F; return { o: [this.f.x, this.f.y - D * c, D * s], d: [u, c + v * s, -s + v * c] }; }
  // What a finger means. The game asks for a spot on the ice, but a finger goes to what it sees: a man, who stands up from the ice, or the net
  toWorld(cx, cy) { return this.pick(cx, cy, this.ray(cx, cy), (x, y, z) => this.toScreen(x, y, z)); }
  // ray: from the camera through the finger. P: where a point of the rink is on the screen, and how large a foot is there
  pick(cx, cy, { o, d }, P) {
    const M = this.M, t0 = d[2] < -0.02 ? -o[2] / d[2] : 600, ice = [o[0] + d[0] * t0, Math.min(o[1] + d[1] * t0, 140)]; if (!M || M.user < 0) return ice; const T = M.teams[M.user], c = M.puck.c; let best = null, bd = 44;
    for (const p of c === T.g ? [...T.sk, T.g] : T.sk) { const a = P(p.x, p.y, 0), b = P(p.x, p.y, 7), vx = b[0] - a[0], vy = b[1] - a[1], u = clamp(((cx - a[0]) * vx + (cy - a[1]) * vy) / (vx * vx + vy * vy || 1), 0, 1); let l = hyp(cx - a[0] - vx * u, cy - a[1] - vy * u); if (p === c && c !== T.g) l += 14; if (l < bd) { bd = l; best = p; } }
    const t = (89 - o[1]) / d[1], x = o[0] + d[0] * t, z = (o[2] + d[2] * t) / UP, wide = 12 / P(0, 89, 0)[2]; // the net as it stands there: its upper half is high, its foot and the ice in front low
    if (T.dir > 0 && M.puck.y > -5 && Math.abs(x) < 3 + wide && z > -0.3 && z < 4 + wide && !(best && bd < 6)) return [clamp(x * 1.15, -5, 5), z > 2.3 ? 92 : z < 1.2 ? 88 : 89.7]; return best ? [best.x, best.y] : ice;
  }

  // ---------- one frame ----------
  // The screen behind their net is there only while nothing of the page lies over it: on an upright phone the strip with the score would cover half of it, and "Power play" what is left. It fades, and is there or gone at once after a cut.
  // y: how far down its upper edge is in the picture that is about to be drawn, on the way to a breakaway too. board: how much of it there is, 1 to 0. Once it is gone it needs a little more room to come back, or it would flicker at the edge
  sign(dt, y) { if (!(dt > 0)) return this.board; /* a paused picture stays as it is */ const e = [$('strip'), $('sog')].find(e => !e.hidden && !e.classList.contains('off')), free = !e || y > e.offsetTop + e.offsetHeight + (this.board > 0.5 ? 0 : 10), step = this.cut ? 1 : dt / 0.25; this.cut = false; return this.board = clamp(this.board + (free ? step : -step), 0, 1); }
  draw(M, dt, fr, ui) {
    if (this.padB > 100 && this.scene && this.scene.ready && dt > 0) { this.owed = (this.owed || 0) + dt; if (this.odd = !this.odd) return; dt = this.owed; this.owed = 0; } // the game behind the menu makes do with 30 frames
    const c = this.aim(), A = this.scene && this.scene.arena; this.show(M, dt, fr, c, { show: this.sign(dt, this.toScreen(...root.Hall3D.TOP)[1]), rings: ui ? this.marksOf(M) : null, props: A && [A.still, A.far, A.near, ...A.nets, ...A.above, ...A.upper.slice(0, 1)], panes: A && [A.glass] }); this.over(M, dt);
  }
  // an error in here must not leave a game nobody can see: classic then, and the error is still heard of
  show(M, dt, fr, cam, o) { try { this.shoot(M, dt, fr, cam, o); } catch (e) { this.scene = null; setTimeout(() => { throw e; }); if (this.fail) this.fail(); } }
  shoot(M, dt, fr, cam, o) {
    this.M = M; if (o.show === undefined) this.cut = true; /* a replay: what comes after it is a cut */ this.wipe(); if (!this.scene) return; if (!$('office').hidden || !$('career').hidden || this.scene.ready && !($('reel').hidden && $('logos').hidden && $('pick').hidden)) { this.gov.before = 0; return; } // these screens cover everything. Behind the last three the players are still made, as one is soon gone from there
    if (!this.scene.ready) { const s = this.make.next(); $('part').style.width = Math.round((s.value || 1) * 100) + '%'; if (this.scene.ready || s.done) $('wait').hidden = true; return; }
    if (!this.scene.whole) this.finer(M, dt);
    if (this.stale) { this.stale = false; this.scene.dress(this.crest); this.idle = 0; } { const kind = o.near ? 1 : cam.at[2] ? 2 : 3; if (kind !== this.kind) { this.kind = kind; this.idle = 0; } } if (dt === 0 && this.idle++ > 1) return; if (dt > 0) this.idle = 0; // a still picture need not be drawn again: the phone can cool down while the game is paused
    this.time = (this.time || 0) + dt; this.shake = Math.max(0, this.shake - dt * 5); for (let i = 0; i < 2; i++) { this.bulge[i] = Math.max(0, this.bulge[i] - dt * 1.6); this.lamp[i] = Math.max(0, this.lamp[i] - dt); } if (this.padB > 100) this.gov.before = 0; else if (dt > 0 && this.gov.count(this.beat)) figures(this); // the menu leaves out frames itself
    this.scene.paint(M, o.not ? this.men(M, dt).filter(p => p !== o.not) : this.men(M, dt), dt, fr, cam, Object.assign({ cs: SIZE, puck: 3.4, high: true }, o)); if (this.well && this.scene.whole && (this.shown = (this.shown || 0) + 1) > 90) { this.well(); this.well = null; }
  }
  // The finer models, one now and then. Each holds the picture up for a moment, so never while the puck is in play or a faceoff is on: behind the menu, at a pause or
  // a whistle, between two turns of a shootout, after a shot in target practice. At a whistle not so often, and without the two finest, which take the longest. Without them the game goes on with the rougher ones
  finer(M, dt) { const calm = this.padB > 100 || dt === 0; if (!calm && (this.scene.left < 3 || !(M.state === 'dead' || M.state === 'break' || M.phase === 'ready' || M.phase === 'after' || M.pucks && (M.leg === 'after' || M.leg === 'over'))) || (this.rest = (this.rest || 0) + 1) < (calm ? 8 : 40)) return; this.rest = 0; try { this.make.next(); } catch (e) { this.scene.whole = true; } this.idle = 0; }
  marksOf(M) {
    const L = [], u = M.user, T = M.teams[u], c = M.puck.c, live = M.state === 'play'; if (!T) return L; const C = this.col && this.col[0] === T.def.color ? this.col[1] : (this.col = [T.def.color, rgb(T.def.color).map(v => Math.pow(v, 1 / 2.2))])[1], INK = [0.07, 0.09, 0.12];
    const spent = (this.worn = this.worn || new root.HockeyTired.Rings()).look(M, T), own = new Map(spent.map(q => [q.p, q.k]));
    if (live) for (const p of T.sk) if (p !== c) L.push({ x: p.x, y: p.y, r: 2.8, w: 0.22, c: C, a: (T.has ? 0.6 : 0.3) * (1 - (own.get(p) || 0)) });
    // whoever is tired, of either team (tired.js). Between the two rings of the man of the task, if it is him, and thinner, or the three would be one in a red club
    for (const { p, k, red } of spent) { const his = this.hot && p.T === T && p.a.id === this.hot; L.push({ x: p.x, y: p.y, r: his ? 3.3 : 3, w: his ? 0.3 : 0.6, c: WORN[0].map((v, i) => lerp(v, WORN[1][i], red)), a: 0.9 * k * this.worn.loud }); }
    if ((live || M.state === 'faceoff') && this.hot) for (const p of T.sk) if (p !== c && p.a.id === this.hot) for (const r of [2.8, 3.8]) L.push({ x: p.x, y: p.y, r, w: 0.36, c: C, a: 0.95 }); // whom the task of the career is about: two rings
    // whoever has it stands in a yellow spot, over the rings of the others and in no club's colour: brighter when he has just won it, and a ring closes in on him from around
    const now = this.won(M); if (live && T.sk.includes(c)) { const R = 3.9, far = R + now * now * 13; L.push({ x: c.x, y: c.y, r: R / 2, w: R, c: LIT, a: 0.4 + 0.6 * Math.min(1, now * 2) }, { x: c.x, y: c.y, r: R, w: 0.75, c: LIT, a: 1 }, { x: c.x, y: c.y, r: R + 0.52, w: 0.3, c: INK, a: 0.9 }); if (now) L.push({ x: c.x, y: c.y, r: far, w: 1.1, c: LIT, a: 1 }, { x: c.x, y: c.y, r: far + 0.7, w: 0.3, c: INK, a: 0.9 }); }
    if (live && c === T.g && c.how !== 'cover') { const left = M.crease(c) ? clamp(1 - (M.t - c.heldT) / root.Hockey.G.hold, 0, 1) : 1; L.push({ x: c.x, y: c.y, r: 4.2, w: 0.75, c: LIT, a: 0.35 }, { x: c.x, y: c.y, r: 4.72, w: 0.3, c: INK, a: 0.9 }, { x: c.x, y: c.y, r: 4.2, w: 0.75, c: LIT, a: 1, part: left }); }
    const q = M.queue; if (q) { const pass = q.k === 'pass', r = 3.7 + Math.sin(this.time * 16) * 0.5; L.push({ x: pass ? q.to.x : 0, y: pass ? q.to.y : 89 * T.dir, r: pass ? r : r + 1.5, w: 0.45, c: INK, a: 1, dash: 12 }); }
    for (const f of this.fx) if (f.z === undefined) L.push({ x: f.p ? f.p.x : f.x, y: f.p ? f.p.y : f.y, r: 2.4 + f.t * 11, w: 0.4, c: INK, a: 1 - f.t / 0.32 }); return L;
  }
  // what lies over the picture: the spot aimed at, sparks off the iron, the red light
  over(M, dt) {
    if (!this.fx.some(f => f.z !== undefined) && !this.ring && !(this.lamp[0] > 0) && !(this.lamp[1] > 0)) { for (let i = this.fx.length - 1; i >= 0; i--) if ((this.fx[i].t += dt) > 0.32) this.fx.splice(i, 1); return; }
    const g = this.g, d = this.d; g.setTransform(d, 0, 0, d, 0, 0); for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += dt; if (f.t > 0.32) { this.fx.splice(i, 1); continue; } if (f.z === undefined) continue; const u = f.t / 0.32, [x, y, k] = this.toScreen(f.x, f.y, f.z * UP), r = (0.6 + (1 - u) * 0.8) * k; g.globalAlpha = Math.min(1, 1.6 * (1 - u)); for (const [c, w] of [['#fff', 4], ['#d0202e', 2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * r * 0.55, y + b * r * 0.55); g.lineTo(x + a * r * 1.5, y + b * r * 1.5); } g.stroke(); } g.globalAlpha = 1; }
    this.spark(dt, (x, y, z) => this.toScreen(x, y, z * UP), '214,120,20', 2);
    for (let i = 0; i < 2; i++) if (this.lamp[i] > 0) { const [x, y, k] = this.toScreen(0, i ? 97 : -97, 6), r = 34 * k, a = (0.3 + 0.2 * Math.sin(this.time * 14)) * (1 - 0.7 * this.glad) /* not over those who celebrate beside it */, s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(240,34,44,${a})`); s.addColorStop(1, 'rgba(240,34,44,0)'); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); }
  }
}
Object.assign(View.prototype, { broad: 0, prep: 0, glad: 0, joy: null, was: null, foot: 0, deep: 0, vd: 0, stay: 0, into: false, fy: 0, rerun: false, board: 1, cut: false });
// something to draw on that draws nothing
const NONE = new Proxy({}, { get: () => () => { }, set: () => true });

// ---------- goal replays, from the TV camera at centre ice, or from behind the net ----------
const MOST = 0.78, NET = { y: 112, z: 17 }; // where the camera behind each net stands: over the first rows, below the screen in the stand
const OPEN = { wide: 50, high: 26, from: 1.16, at: 0.6, near: 21 }; // the opening: at least so many feet across, and from top to bottom of what is seen of it, so much wider at first, and at which part of the height the faceoff is, or lower on a tall screen: no more than so many feet above the panels, or the near boards come into the picture. The cube over centre ice is left out, as only its lower edge would be seen
class Side {
  constructor(view) { this.v = view; this.trail = []; this.pz = 0; this.x = this.y = 0; this.w = 60; this.back = 0; this.yaw = this.turn = this.tilt = 0; this.half = 0.5; this.shift = 0; }
  // back: from behind the net at end e, instead of from the side
  // iron: a goal off the post or the bar is about to go in. Then it moves in on the net, as near as the puck lets it
  camera(M, dt, e, hot, snap, back, iron) { this.shift = 0; this.back = back ? e : 0; if (back) return this.behind(M, dt, e, hot, snap); const p = M.puck, k = snap ? 1 : 1 - Math.exp(-dt * 4.5), asp = this.v.w / this.v.h, want = hot ? lerp(30, 56, clamp(asp - 0.5, 0, 1)) : lerp(46, 84, clamp(asp - 0.5, 0, 1)); this.x = lerp(this.x, p.x * 0.75, k); this.y = lerp(this.y, clamp(p.y + clamp(p.vy * 0.12, -6, 6), -82, 82), k); this.w = lerp(this.w, want, snap ? 1 : 1 - Math.exp(-dt * 2.2)); if (iron) { const gap = Math.abs(89 * e - p.y), q = 1 - Math.exp(-dt * 4); this.w = lerp(this.w, Math.min(want, (12 + gap * 1.5) * clamp(asp, 1, 1.5)), q); this.x = lerp(this.x, 0, q); this.y = lerp(this.y, lerp(p.y, 89 * e, 0.6), q); } }
  // Before a game of the career (versus() in main.js): both teams at centre ice, in the upper part of the picture, which ends at `low` (0 top to 1 bottom). u: 0 to 1, it moves in on them a little meanwhile
  opening(M, low, u) { const v = this.v, h = v.h * low, foot = Math.min(v.w / OPEN.wide, h / OPEN.high) / lerp(OPEN.from, 1, u * (2 - u)); this.back = 0; this.x = this.y = 0; this.w = v.w / foot; this.shift = low * Math.max(OPEN.at, 1 - OPEN.near * foot / h) * 2 - 1; }
  // It stands still, turns no more than it has to and zooms. While the play comes nearer it goes along with the puck; for the shot (hot) it has puck and net in the picture, one above the other.
  // Angles: yaw to the side, tilt down from level, half of what the picture shows from top to bottom
  behind(M, dt, e, hot, snap) {
    const p = M.puck, asp = this.v.w / this.v.h, d = Math.max(8, NET.y - p.y * e), far = hyp(p.x, d), k = r => snap ? 1 : 1 - Math.exp(-dt * r), yp = Math.atan2(p.x + clamp(p.vx * 0.2, -10, 10), d), top = Math.atan2(NET.z - 8, far), low = Math.atan2(NET.z, hot ? 22 : far) + 0.05, side = h => Math.atan(Math.tan(h) * asp);
    const wide = hot ? Math.abs(yp) / 2 + 0.17 : Math.atan2(lerp(17, 30, clamp(asp - 0.5, 0, 1)), far), half = clamp(Math.max((low - top) / 1.6, Math.atan(Math.tan(wide) / asp)), 0.2, MOST), yaw = Math.sign(yp) * Math.max(hot ? Math.abs(yp) / 2 : 0, Math.abs(yp) - side(half) * (hot ? 0.7 : 0.6)); // on a narrow screen a puck far out on the wing and the net do not fit in one picture: then the puck comes first
    if (snap) { this.yaw = yaw; this.turn = 0; } else for (let t = Math.min(dt, 0.1); t > 0; t -= 1 / 120) { const u = Math.min(t, 1 / 120); this.turn += ((yaw - this.yaw) * 64 - this.turn * 16) * u; this.yaw += this.turn * u; } // on a spring, as a man at a camera sets off and stops
    this.tilt = lerp(this.tilt, (top + low) / 2, k(3)); this.half = lerp(this.half, half, k(2.6)); const out = Math.abs(Math.atan2(p.x, d) - this.yaw) + 0.05; if (out < 1.2) this.half = Math.max(this.half, Math.min(MOST, Math.atan(Math.tan(out) / asp))); // a pass across that is quicker than the camera: wider at once
  }
  draw(M, dt, fr) {
    const v = this.v, A = v.scene && v.scene.arena, e = this.back; if (!e) { const eye = [100, 0, 38], at = [this.x, this.y, 2.6], D = hyp(eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]); v.show(M, dt, fr, { eye, at, up: [0, 0, 1], fov: 2 * Math.atan(Math.min(this.w / 2 / D / (v.w / v.h), 0.9)), near: 12, reach: 42, reachY: 42, focus: [at[0], at[1], 0], shift: this.shift }, { cs: 1.38, puck: 2, rings: null, props: A && [A.still, A.far, ...A.nets, ...A.above, ...(this.shift || !A.tv ? [] : [A.tv]), ...A.upper], panes: null, cube: !this.shift, low: true, front: !!A && !!A.tv && !this.shift }); this.flash(dt, eye, at, 2 * Math.atan(Math.min(this.w / 2 / D / (v.w / v.h), 0.9))); return; }
    const c = Math.cos(this.tilt), eye = [0, NET.y * e, NET.z], at = [eye[0] + Math.sin(this.yaw) * c, eye[1] - e * Math.cos(this.yaw) * c, eye[2] - Math.sin(this.tilt)], y = clamp(M.puck.y * e, 40, 72) * e;
    v.show(M, dt, fr, { eye, at, up: [0, 0, 1], fov: 2 * this.half, near: 3, reach: 44, reachY: 44, focus: [0, y, 0] }, { cs: 1.3, puck: 2, rings: null, props: A && [A.still, A.far, A.near, ...A.nets, ...(A.fence ? [] : A.above), ...A.upper], panes: null, near: true, high: true, cube: true }); this.flash(dt, eye, at, 2 * this.half);
  }
  // the spark off the iron lies over the picture, so it has to be worked out where that is
  flash(dt, eye, at, fov) {
    const v = this.v; if (!v.ring || !v.scene || !v.scene.ready) return; const n = a => { const l = hyp(...a); return a.map(q => q / l); }, f = n(at.map((q, i) => q - eye[i])), r = n([f[1], -f[0], 0]), u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]], F = v.h / 2 / Math.tan(fov / 2);
    v.g.setTransform(v.d, 0, 0, v.d, 0, 0); v.g.globalAlpha = 1; v.spark(dt, (x, y, z) => { const p = [x - eye[0], y - eye[1], z * UP - eye[2]], w = Math.max(1, p[0] * f[0] + p[1] * f[1] + p[2] * f[2]), k = F / w; return [v.w / 2 + (p[0] * r[0] + p[1] * r[1]) * k, v.h / 2 - (p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) * k, k]; }, '214,120,20', 2.5);
  }
}

// ---------- one against one ----------
// Breakaways and the shootout. Where the camera stands, how it gets there and what a finger means are those of js/shotcam.js; it only starts from this view
// instead of from straight above, and the picture is this one
class ShotCam extends root.HockeyShotCam {
  high() { const v = this.v, e = v.tilt, D = v.far(); return { X: v.f.x, Y: v.f.y - D * Math.cos(e), Z: D * Math.sin(e), tilt: e, yaw: Math.PI / 2, F: this.H / 2 / TAN, oy: this.H / 2 }; }
  follow(s, dt, snap, u = 1) { super.follow(s, dt, snap, u); this.way = u * u * (3 - 2 * u); this.B = lerp(SIZE, 1.3, this.way); this.U = UP; this.lite = false; }
  // on its way back up a finger means what it means in the game: a man, the net, or a spot on the ice
  point(sx, sy, e) {
    const q = super.point(sx, sy, e), v = this.v, k = v.d, w = (this.oy - sy) / this.F, u = (sx - this.ox) / this.F, a = this.cp + w * this.sp, at = v.pick(sx / k, sy / k, { o: [this.X, this.Y, this.Z], d: [-a * this.c + u * this.n, a * this.n + u * this.c, -this.sp + w * this.cp] }, (x, y, z) => { const p = this.P(x, y, z); return [p[0] / k, p[1] / k, p[2] / k]; }); q.ix = at[0]; q.iy = at[1]; return q;
  }
  frame(M, s, dt, fr) {
    const v = this.v, A = v.scene && v.scene.arena, { X, Y, Z, W, H, F } = this, pk = M.puck, j = v.shake * 0.12, eye = [X + (Math.random() - 0.5) * j, Y, Z + (Math.random() - 0.5) * j], on = 1 - clamp(this.u * 2, 0, 1), idle = M.phase ? M.teams[1 - M.side].sk[0] : null, from = Math.min(s.p.y * s.e, 89) * s.e, mid = (Math.max(Y, s.me ? from - 12 : -100) + (s.me ? 95 : from + 12)) / 2;
    // whoever comes between the camera and the man with the puck is only hinted at
    const fade = p => { if (p === s.p || p === s.g || this.u < 0.5) return 1; const d = this.P(p.x, p.y, 0)[3]; return d < (s.me ? 17 : 9) ? clamp((d - 6) / 11, 0, 0.9) : 1; };
    v.show(M, dt, fr, { eye, at: [eye[0] - this.c * this.cp, eye[1] + this.n * this.cp, eye[2] - this.sp], up: [-this.c * this.sp, this.n * this.sp, this.cp], fov: 2 * Math.atan(H / 2 / F), shift: 2 * this.oy / H - 1, near: lerp(12, 1.5, this.way), reach: lerp(56, 30, this.way), reachY: lerp(88, Math.max(26, Math.abs((s.me ? 95 : -100) - mid) + 6), this.way), focus: [lerp(v.f.x * 0.4, s.p.x * 0.5, this.way), lerp(v.f.y + 22, mid, this.way), 0] },
      { cs: this.B, puck: lerp(3.4, 2, this.way), rings: on > 0 && v.M === M && !M.phase ? v.marksOf(M).map(q => Object.assign(q, { a: q.a * on })) : null, props: A && [A.still, A.far, A.near, ...A.nets, ...A.above, ...A.upper.slice(0, 1)], panes: A && [A.glass], fade, not: idle, near: true, show: M.pucks ? 1 : v.sign(dt, this.P(...root.Hall3D.TOP)[1] / v.d), cube: Z < 21 && this.way > 0.8 }); // the cube only once the camera is well below it
    if (!v.scene || !v.scene.ready) return; this.time += dt; const cue = s.cue && !s.me && !s.over, lamp = v.lamp[0] > 0 || v.lamp[1] > 0 || !!v.ring; if (pk.c || pk.hidden) this.trail.length = 0; else if (dt > 0) { this.trail.push([pk.x, pk.y, pk.z * UP + 0.1]); if (this.trail.length > 9) this.trail.shift(); }
    if (!cue && !this.mark && !lamp && this.trail.length < 2) return; const g = this.g = v.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.lineJoin = 'round'; g.lineCap = 'butt';
    for (let i = 1; i < this.trail.length; i++) { const a = this.P(...this.trail[i - 1]), b = this.P(...this.trail[i]); if (a[3] < 3 || b[3] < 3) continue; g.strokeStyle = `rgba(30,38,48,${0.3 * i / this.trail.length})`; g.lineWidth = 0.34 * b[2]; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } // the way of the shot, or it is hard to follow
    v.spark(dt, (x, y, z) => this.P(x, y, z * UP), '214,120,20', 2.5 * v.d); if (this.u > 0.3) this.cues(M, s, dt); if (v.lamp[1] > 0) { const o = this.P(0, 97, 6), r = 34 * o[2], a = (0.3 + 0.2 * Math.sin(this.time * 14)) * (1 - 0.7 * v.glad * (1 - this.way)), f = g.createRadialGradient(o[0], o[1], 0, o[0], o[1], r); f.addColorStop(0, `rgba(240,34,44,${a})`); f.addColorStop(1, 'rgba(240,34,44,0)'); g.fillStyle = f; g.fillRect(o[0] - r, o[1] - r, r * 2, r * 2); }
    if (v.lamp[0] > 0) { g.fillStyle = `rgba(226,30,42,${0.16 + 0.1 * Math.sin(this.time * 14)})`; g.fillRect(0, 0, W, H); } // the lamp behind your own net
  }
}

// ---------- the camera button ----------
function figures(v) { if ($('look').hidden) return; const G = v.gov; $('rate').textContent = G.now + ' frames a second, ' + G.lowest + `, sharpness ${Math.round(G.sharp * 100)}%`; }
function wire(v) {
  const show = () => { for (const k of ['angle', 'wide']) { $(k).value = v.look[k]; $(k + '-v').textContent = Math.round(v.look[k]) + (k === 'angle' ? '\u00b0' : ' ft'); } }; show();
  for (const k of ['angle', 'wide']) $(k).addEventListener('input', () => { v.look[k] = +$(k).value; store.set(k, v.look[k]); v.idle = 0; if (v.M) v.camera(v.M, 0, true); show(); });
  $('look-b').addEventListener('click', () => { const o = $('look').hidden; $('look').hidden = !o; $('look-b').setAttribute('aria-expanded', o); if (o) figures(v); }); $('look-0').addEventListener('click', () => { for (const k in LOOK) { v.look[k] = LOOK[k]; store.drop(k); /* the usual, whatever that is one day */ } if (v.M) v.camera(v.M, 0, true); v.idle = 0; show(); });
  $('copy').addEventListener('click', () => { if (v.scene) copy($('copy'), $('text'), v.gov.report(`Hoki Off! in 3D: angle ${v.look.angle}, ${v.look.wide} ft across`, v.scene)); });
}
root.Hockey3D = { View: class extends View { constructor(el) { super(el); wire(this); } }, Side, ShotCam };
})(window);
