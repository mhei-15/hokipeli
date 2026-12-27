// Target practice: five pucks, each passed by a teammate, and one part of the net lit for each: the corners at the top, the corners along the ice, and between the legs. No goalie.
// A Match of its own, as the shootout is one: skating, passes, shots, one-timers and taps are those of the game, only who stands where and what counts is here. The engine knows nothing
// of it. It is seen from behind the shooter, by the camera of a breakaway (shotcam.js): stand() says where that is. light() draws what is lit, for both looks; the rest runs in Node. The person is
// always team 0 and attacks up.
(function (root) {
'use strict';
const { Match, BODY, clamp, lerp, hyp } = root.Hockey, { sin, cos, atan2 } = root.Hockey.maths;

// The parts of the net: x across, z up, in feet. A puck that touches one with its edge is in it (EDGE)
const SIDE = [1.3, 2.95], TOP = [2.3, 3.95], LOW = [0, 1.25], EDGE = 0.3;
const PARTS = [
  { name: 'Top left', x: [-SIDE[1], -SIDE[0]], z: TOP }, { name: 'Top right', x: SIDE, z: TOP }, { name: 'Low left', x: [-SIDE[1], -SIDE[0]], z: LOW }, { name: 'Low right', x: SIDE, z: LOW },
  { name: 'Between the legs', x: [-SIDE[0], SIDE[0]], z: LOW }];
// The five pucks: who shoots from where, and who passes from where. The two who pass are ahead of him, one on each side of the net, so that the puck is seen coming. First two passes from behind the
// goal line, with time to look, then harder ones to hit, up to one right across the front of the net. Every other round is the mirror image
const PUCKS = [
  { to: 'C', at: [4, 66], by: 'LD', from: [-10, 91.5] }, { to: 'LW', at: [-12, 69], by: 'RD', from: [11, 90] }, { to: 'RW', at: [12, 69], by: 'LD', from: [-11, 90] },
  { to: 'C', at: [-3, 70], by: 'RD', from: [11, 86] }, { to: 'LW', at: [-10, 73], by: 'RD', from: [12, 83] }];
// Whoever is not needed waits: the shooters where the camera does not see them, those who pass beside the net
const HOME = { LW: [-10, 46], C: [0, 42], RW: [10, 46], LD: [-11, 90], RD: [11, 90] }, FLIP = { LW: 'RW', RW: 'LW', LD: 'RD', RD: 'LD', C: 'C' };
// Seconds: LOOK from the moment a part lights up until the pass at the earliest, SHOW what came of a shot, and the whole of the last one, LIMIT to shoot once he has the puck
const FLY = 0.78; // every pass is as long under way, near or far, about so many seconds to where he hits it first time, a little less to his stick: time to see it coming, and a rhythm to learn
const LOOK = 2.6, FIRST = 3.2, SHOW = 1.4, LAST = 1.8, LIMIT = 4, SOON = 0.35; // SOON: a tap so shortly before the pass counts as one while it is on its way

class Target extends Match {
  constructor(o) {
    super({ teams: o.teams, user: 0, level: 1, seed: o.seed, period: 600, fouls: 0, auto: false }); this.ev.length = 0; const [T, O] = this.teams, r = () => this.rand();
    // pucks: what came of each so far, { part, hit, one, why, points }. parts: which one is lit for each. leg: 'set' they skate to their places and he has the next puck, 'go' it is on its way or
    // on the shooter's stick, 'after' it is settled, 'over'. legT: for how long
    this.pucks = []; this.parts = PARTS.map((_, i) => i); for (let i = 4; i > 0; i--) { const j = Math.floor(r() * (i + 1)), a = this.parts[i]; this.parts[i] = this.parts[j]; this.parts[j] = a; }
    this.flip = r() < 0.5; this.points = 0; this.spot = null; this.fired = null; this.ahead = null; this.want = null; // ahead: a tap from before the pass. want: the spot in the net he is to hit, [x, z], or null: he picks one
    // the engine always wants an opponent and a goalie: one man stands at the bench and the goalie on his line, but neither is among this.players, so nobody sees or touches them
    O.sk = [O.all[1]]; this.place(O.sk[0], -40, -60); O.g.x = 0; O.g.y = 89; O.g.reb = T.g.reb = 1e9; T.wasIn = T.has = true; this.roll(); this.state = 'play'; this.puck.hidden = false;
    for (const p of T.sk) { const [x, y] = this.home(p); this.place(p, x, y - 5); p.face = p.hip = atan2(89 - y, -x); } this.next(); this.emit('setup', {});
  }
  copy() { return Object.setPrototypeOf(super.copy(), Target.prototype); }
  roll() { this.players = this.teams[0].sk.slice(); }
  man(pos) { return this.teams[0].sk.find(p => p.pos === (this.flip ? FLIP[pos] : pos)); }
  mirror(q) { return this.flip ? [-q[0], q[1]] : q; }
  home(p) { return this.mirror(HOME[this.flip ? FLIP[p.pos] : p.pos]); }
  // the part that is lit
  get part() { return PARTS[this.parts[Math.min(this.pucks.length - (this.leg === 'after' || this.leg === 'over' ? 1 : 0), 4)]]; }
  // how long he still has, and all of it before he has the puck
  get left() { const c = this.puck.c; return this.leg === 'go' && c && c === this.spot.p ? Math.max(0, LIMIT - this.t + c.gotT) : LIMIT; }

  // the next puck, or the same one once more
  next() {
    const Q = PUCKS[this.pucks.length], pk = this.puck, by = this.man(Q.by), p = this.man(Q.to); this.leg = 'set'; this.legT = 0; this.fired = this.ahead = this.want = null; this.hush(); this.spot = { p, by, at: this.mirror(Q.at), from: this.mirror(Q.from) };
    Object.assign(pk, { x: by.x, y: by.y + 3, vx: 0, vy: 0, z: 0, vz: 0, wob: 0, c: by, pass: null, shot: null, last: by, lastT: this.t, from: null, inNet: false, dump: false }); by.gotT = this.t; by.dribble = 0; by.side = 0.8; by.rush = by.jam = by.lean = 0; this.touches = []; this.emit('puck', {});
  }

  step(dt) {
    this.t += dt; this.legT += dt; const pk = this.puck, T = this.teams[0], S = this.spot;
    for (const p of T.sk) {
      const [x, y] = p === S.p ? S.at : p === S.by && this.leg === 'set' ? S.from : this.leg === 'set' || p !== S.by ? this.home(p) : S.from;
      const to = this.leg === 'set' && (p === S.p || p === S.by); // he stops where he is to be, instead of gliding on past it
      p.tx = x; p.ty = y; p.urg = p === pk.c && p === S.p ? 0.3 : p === S.p ? 1 : 0.8; p.look = p === S.by && p === pk.c ? [S.p.x, S.p.y] : [pk.x, pk.y]; p.thru = false; p.role = ''; p.slot = to ? 'receiving' : null; p.shT = 0; p.gx = p.gy = 0;
      if (p === S.p && this.leg === 'go' && !pk.c && !this.fired) { // he steps to where the puck comes by, for a one-timer to have it beside him, else on his stick
        const o = p.one, v = hyp(pk.vx, pk.vy) || 1, ux = pk.vx / v, uy = pk.vy / v, off = (p.x - pk.x) * uy - (p.y - pk.y) * ux, far = Math.max(0, Math.abs(off) - 1.5) * (off < 0 ? 1 : -1); p.tx = p.x + (o ? o.ox : uy * far); p.ty = p.y + (o ? o.oy : -ux * far); p.slot = 'receiving'; p.urg = 0.9;
      }
    }
    if (this.leg === 'set') { const there = (p, q) => hyp(p.x - q[0], p.y - q[1]) < 4 && hyp(p.vx, p.vy) < 6; if (this.legT > (this.pucks.length ? LOOK : FIRST) && (there(S.p, S.at) && there(S.by, S.from) || this.legT > 4.5)) { this.pass(S.by, S.p); this.leg = 'go'; this.legT = 0; const q = this.ahead; if (q && this.t - q.t < SOON) { this.ahead = null; T.queue = { k: 'shoot', aim: 0, high: 0, until: this.t + 1.5 }; } } }
    this.arm(); for (const p of T.sk) this.move(p, dt); this.collide(dt); if (pk.c) this.carryPuck(dt); else this.freePuck(dt);
    if (this.leg === 'go') {
      if (!pk.c && !this.fired) this.pickups(dt); if (this.ahead && pk.c === S.p) { this.ahead = null; if (!T.queue) super.tapShoot(0, 0, false, 0); } this.runQueue(); if (pk.shot && !this.fired) this.fired = { t: this.t, one: pk.shot.one };
      const F = this.fired, c = pk.c;
      if (F) { if (pk.y > 89.3 || this.t - F.t > 2.5) this.settle(pk.x, pk.z); }
      else if (c === S.p) { if (!(c.wind > 0) && this.t - c.gotT > LIMIT) this.settle(0, 0, 'late'); }
      else if (c || this.legT > 2.5) this.next(); // the pass went astray, which is nobody's fault: once more
    } else { if (this.leg === 'after' && this.legT > (this.pucks.length > 4 ? LAST : SHOW)) { if (this.pucks.length > 4) { this.leg = 'over'; this.emit('done', { points: this.points }); } else this.next(); } }
  }

  pace(l) { return clamp(l / FLY + 3, 24, 64); }
  // A pass goes to where he would hit it first time, beside him, as a teammate does who knows what it is for (the place is that of arm() in the engine)
  lead(c, m, v) { const pk = this.puck, a = atan2(89 - m.y, -m.x), X = 0.55 * BODY, Y = 2.65 * BODY * (m.a.left ? 1 : -1), x = m.x + cos(a) * X - sin(a) * Y, y = m.y + sin(a) * X + cos(a) * Y; return [x, y, hyp(x - pk.x, y - pk.y) / v]; }

  // ---------- what came of it ----------
  goal(e, iron) { this.puck.inNet = true; if (this.fired) this.settle(this.puck.x, this.puck.z, iron ? 'in' : ''); }
  emit(k, o) { super.emit(k, o); if (k === 'post' && !o.in && this.fired) this.settle(this.puck.x, this.puck.z, o.bar ? 'bar' : 'post'); }
  shotPath() { return false; } // nobody is in the way
  // at x, z in the net, or past it. why: '' look and see, 'in' in off the iron, 'post' and 'bar' off it and out, 'late' he never shot
  settle(x, z, why) {
    if (this.leg !== 'go') return; const P = PARTS[this.parts[this.pucks.length]], inside = this.puck.inNet, hit = inside && x > P.x[0] - EDGE && x < P.x[1] + EDGE && z > P.z[0] - EDGE && z < P.z[1] + EDGE, one = !!(this.fired && this.fired.one), n = hit ? one ? 2 : 1 : 0, mid = P.x[0] < 0 && P.x[1] > 0;
    const say = why === 'late' ? 'Too late' : why === 'post' ? 'Off the post' : why === 'bar' ? 'Off the bar' : !inside ? z > 4 && Math.abs(x) < 3.3 ? 'Over the net' : 'Wide' : hit ? one ? 'One-timer' : 'Hit' : !mid && x * P.x[0] < 0 && Math.abs(x) > 0.6 ? 'Wrong side' : z < P.z[0] ? 'Too low' : z > P.z[1] ? 'Too high' : mid ? 'Not in the middle' : 'Not wide enough';
    const R = { part: this.parts[this.pucks.length], hit, one, say, points: n, x, z, shot: why !== 'late', iron: why === 'in' }; this.pucks.push(R); this.points += n; this.leg = 'after'; this.legT = 0; this.hush(); this.emit('mark', { r: R });
  }

  // ---------- taps ----------
  // Only the shot is the person's, the passes come by themselves. A tap while the pass is on its way is a one-timer, as in a game. One from before it is not lost: he takes the pass and then shoots there
  whose(u) { return u === 0 && this.leg === 'go' && !this.fired ? this.teams[0] : null; }
  tapPass() { return null; }
  swipe() { return null; } // here the net itself is large enough to aim at
  // the button: he picks the spot
  tapShoot(aim, high, held, u = this.user) { return this.order(null, u); }
  // a finger on the net: that spot, x across and z up in feet, as on a breakaway (solo.js)
  fire(x, z, u = this.user) { return !!this.order([clamp(x, -2.62, 2.62), clamp(z, 0, 3.6)], u); }
  order(want, u) {
    const T = this.teams[0], c = this.puck.c; if (u !== 0 || c && c === this.spot.p && c.wind > 0) return null; if (this.leg === 'set') { this.want = want; return this.ahead = { t: this.t }; } if (!this.whose(u)) return null;
    this.ahead = null; this.want = want; if (c === this.spot.p) return super.tapShoot(0, 0, false, u); return T.queue = { k: 'shoot', aim: 0, high: 0, until: this.t + 1.5 };
  }
  // the shot is the game's own, with its spread, only the spot is his: the engine reckons it across from the middle in 2.45 ft, and never 0, which would mean he picks
  release(c, slap, one) { if (this.want) { c.shotAim = this.want[0] / 2.45 || 1e-3; c.shotHigh = 1; } super.release(c, slap, one); }
  loft(z, l) { const s = this.puck.shot; super.loft(this.want ? Math.max(0, this.want[1] + this.gauss() * (0.28 + s.d * 0.018) * (2 - s.by.a.shot) * (s.slap ? 1.2 : 1)) : z, l); }
}

// ---------- the picture ----------
// Behind the shooter, turned so that he, the net and whoever passes are all in the picture from the start: nothing moves while somebody aims. As near as they allow, whatever the shape of the screen.
// Upright he is below the net in the picture, seen from higher up. Sideways there is no height for that, so the camera is lower and he stands beside the net.
// BACK: how far behind him, UP: how high, OFF: how far beside the net he is seen, on the side the pass does not come from (radians). One each for upright and sideways
const BACK = [24, 24], UP = [20, 12], OFF = [0, 0.57], WAY = 1.1; // WAY: seconds on the way to the next spot
// W, H: the size of the picture, top: how much of it the scoreboard takes. Returns a pose as shotcam.js knows it
const tan = a => sin(a) / cos(a);
function stand(M, W, H, top) {
  const { at, from } = M.spot, t = clamp((W / H - 0.7) / 0.8, 0, 1), D = lerp(...BACK, t), Z = lerp(...UP, t), a = atan2(at[0], 89 - at[1]) + Math.sign(from[0] - at[0]) * lerp(...OFF, Math.min(1, t * 2)), X = clamp(at[0] + sin(a) * D, -38, 38), Y = at[1] - cos(a) * D;
  let lo = 9, hi = -9; for (const [x, y, r] of [[...from, 2.6], [-3.2, 89, 0], [3.2, 89, 0], [...at, 4.6]]) { const m = atan2(x - X, y - Y), w = r / hyp(x - X, y - Y); lo = Math.min(lo, m - w); hi = Math.max(hi, m + w); }
  const up = atan2(Z - 5.2, hyp(X, 89 - Y)), low = atan2(Z, D - 1), end = H * 0.93; return { X, Y, Z, tilt: (up + low) / 2, yaw: Math.PI / 2 + (lo + hi) / 2, F: Math.min(W * 0.485 / tan((hi - lo) / 2), (end - top) / 2 / tan((low - up) / 2)), oy: (top + end) / 2 };
}
// what the camera of a breakaway asks for, as if it were one
const scene = M => ({ p: M.spot.p, g: null, e: 1, me: true, over: '', spot: M.spot, way: WAY, stand: (W, H, top) => stand(M, W, H, top) });
const INK = '#11161d', LIT = '255,198,41';
// What is lit, and what came of the shot, over the picture of either look. P(x, y, z): where a spot of the rink is in it, in pixels
function light(g, M, P) {
  if (!M.pucks || M.leg === 'over') return; const Q = M.part, R = M.leg === 'after' ? M.pucks[M.pucks.length - 1] : null, t = M.legT;
  const at = (x, z) => P(x, 89, z).slice(0, 2), box = m => { g.beginPath(); for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) g.lineTo(...at(Q.x[i] + (i ? m : -m), Q.z[j] + (j ? m : -m))); g.closePath(); };
  const line = (c, l) => { g.strokeStyle = c; g.lineWidth = l; g.stroke(); }; g.lineJoin = 'round';
  if (!R) { // it swells and fades slowly, and when it has just come up a frame closes in on it from around
    const u = 0.5 + 0.5 * sin(M.t * 6); box(0.12); g.fillStyle = `rgba(${LIT},${M.fired ? 0.25 : 0.62 + 0.3 * u})` /* once he has shot, the puck is to be seen in front of it */; g.fill(); line(INK, 4); line(`rgb(${LIT})`, 2); if (M.leg === 'set' && t < 0.6) { const f = 1 - t / 0.6; box(0.2 + f * f * 6); line(INK, 5.5); line(`rgb(${LIT})`, 3); }
    return;
  }
  const f = Math.max(0, 1 - t / 0.5); box(0.12); g.fillStyle = R.hit ? `rgba(255,255,255,${0.4 + 0.6 * f})` : 'rgba(17,22,29,.3)'; g.fill(); line(INK, 4); line(R.hit ? `rgb(${LIT})` : '#c3ccd3', 2); if (R.hit && f) for (const m of [1, 0.55]) { box((1 - f) * 5 * m); line(`rgba(${LIT},${f})`, 4); }
  if (R.shot) { const [x, y] = at(Math.max(-9, Math.min(9, R.x)), Math.min(7, R.z)), r = Math.max(5.5, 0.3 * P(0, 89, 0)[2]); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = INK; g.fill(); line('#fff', 2.2); } // where it went
}

root.HockeyTarget = { Target, PARTS, LIMIT, stand, scene, light };
})(typeof window !== 'undefined' ? window : globalThis);
