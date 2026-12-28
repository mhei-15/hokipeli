// Target practice: five pucks for one shooter, who stays in front of the net, from two others, one on each side of it, and one part of the net lit for each: the corners at the top, the corners along the ice,
// and between the legs. No goalie. He shoots as in a game, with the puck and the net on it: a swipe at a corner, straight up for between the legs, during the pass for a one-timer (swipe).
// A Match of its own, as the shootout is one: skating, passes, shots, one-timers and taps are those of the game, only who stands where and what counts is here. The engine knows nothing
// of it. It is seen from behind the shooter, by the camera of a breakaway (shotcam.js): stand() says where that is, and there it stays. light() draws what is lit, for both looks; the rest runs in Node. The person is
// always team 0 and attacks up.
(function (root) {
'use strict';
const { Match, BODY, PICK, clamp, hyp } = root.Hockey, { TALL } = root.HockeySolo, { sin, cos, atan2 } = root.Hockey.maths;

// The parts of the net: x across, z up, in feet. A puck that touches one with its edge is in it (EDGE)
const SIDE = [1.3, 2.95], TOP = [2.3, 3.95], LOW = [0, 1.25], EDGE = 0.3;
const PARTS = [
  { name: 'Top left', x: [-SIDE[1], -SIDE[0]], z: TOP }, { name: 'Top right', x: SIDE, z: TOP }, { name: 'Low left', x: [-SIDE[1], -SIDE[0]], z: LOW }, { name: 'Low right', x: SIDE, z: LOW },
  { name: 'Between the legs', x: [-SIDE[0], SIDE[0]], z: LOW }];
// Where the one who shoots stands, and the two who pass to him, beside the net, so that the puck is seen coming. SIDES: who passes, for the five pucks; every other round is the mirror image
const AT = [0, 67], FROM = { LD: [-9.5, 88], RD: [9.5, 88] }, SIDES = ['LD', 'RD', 'RD', 'LD', 'RD'];
// Seconds: LOOK from the moment a part lights up until the pass at the earliest, SHOW what came of a shot, and the whole of the last one, LIMIT to shoot once he has the puck
const FLY = 0.78; // every pass is as long under way, near or far, about so many seconds to where he hits it first time, a little less to his stick: time to see it coming, and a rhythm to learn
const LOOK = 2.2, FIRST = 3.2, SHOW = 1.4, LAST = 1.8, LIMIT = 4, SOON = 0.35; // SOON: a press so shortly before the pass counts as one while it is on its way

class Target extends Match {
  constructor(o) {
    super({ teams: o.teams, user: 0, level: 1, seed: o.seed, period: 600, fouls: 0, auto: false }); this.ev.length = 0; const [T, O] = this.teams, r = () => this.rand();
    // pucks: what came of each so far, { part, hit, one, why, points }. parts: which one is lit for each. leg: 'set' they skate to their places and he has the next puck, 'go' it is on its way or
    // on the shooter's stick, 'after' it is settled, 'over'. legT: for how long
    this.pucks = []; this.parts = PARTS.map((_, i) => i); for (let i = 4; i > 0; i--) { const j = Math.floor(r() * (i + 1)), a = this.parts[i]; this.parts[i] = this.parts[j]; this.parts[j] = a; }
    this.flip = r() < 0.5; this.points = 0; this.spot = null; this.fired = null; this.ahead = null; // ahead: a press from before the pass, with the corner that was swiped after it, as the engine keeps one in its queue
    // the engine always wants an opponent and a goalie: one man stands at the bench and the goalie on his line, but neither is among this.players, so nobody sees or touches them
    O.sk = [O.all[1]]; this.place(O.sk[0], -40, -60); O.g.x = 0; O.g.y = 89; O.g.reb = T.g.reb = 1e9; T.wasIn = T.has = true; this.roll(); this.state = 'play'; this.puck.hidden = false;
    T.sk = ['C', 'LD', 'RD'].map(k => T.sk.find(p => p.pos === k)); this.roll(); for (const p of T.sk) { const [x, y] = this.home(p); this.place(p, x, y); p.face = p.hip = p.pos === 'C' ? Math.PI / 2 : atan2(AT[1] - y, AT[0] - x); } this.next(); this.emit('setup', {});
  }
  copy() { return Object.setPrototypeOf(super.copy(), Target.prototype); }
  roll() { this.players = this.teams[0].sk.slice(); }
  man(pos) { return this.teams[0].sk.find(p => p.pos === pos); }
  home(p) { return p.pos === 'C' ? AT : FROM[p.pos]; }
  // the part that is lit
  get part() { return PARTS[this.parts[Math.min(this.pucks.length - (this.leg === 'after' || this.leg === 'over' ? 1 : 0), 4)]]; }
  // how long he still has, and all of it before he has the puck
  get left() { const c = this.puck.c; return this.leg === 'go' && c && c === this.spot.p ? Math.max(0, LIMIT - this.t + c.gotT) : LIMIT; }

  // the next puck, or the same one once more
  next() {
    const pk = this.puck, right = SIDES[this.pucks.length] === 'RD', by = this.man(right !== this.flip ? 'RD' : 'LD'), p = this.man('C'); this.leg = 'set'; this.legT = 0; this.fired = this.ahead = null; this.hush(); this.spot = { p, by };
    Object.assign(pk, { x: by.x + (AT[0] - by.x) * 0.1, y: by.y - 3, vx: 0, vy: 0, z: 0, vz: 0, wob: 0, c: by, pass: null, shot: null, last: by, lastT: this.t, from: null, inNet: false, dump: false }); by.gotT = this.t; by.dribble = 0; by.side = 0.8; by.rush = by.jam = by.lean = 0; this.touches = []; this.emit('puck', {});
  }

  step(dt) {
    this.t += dt; this.legT += dt; const pk = this.puck, T = this.teams[0], S = this.spot;
    for (const p of T.sk) {
      const [x, y] = this.home(p);
      const to = this.leg === 'set' && (p === S.p || p === S.by); // he stops where he is to be, instead of gliding on past it
      p.tx = x; p.ty = y; p.urg = p === pk.c && p === S.p ? 0.3 : p === S.p ? 1 : 0.8; p.look = p === S.by && p === pk.c ? [S.p.x, S.p.y] : [pk.x, pk.y]; p.thru = false; p.role = ''; p.slot = to ? 'receiving' : null; p.shT = 0; p.gx = p.gy = 0;
      if (p === S.p && this.leg === 'go' && !pk.c && !this.fired) { // he steps to where the puck comes by, for a one-timer to have it beside him, else on his stick
        const o = p.one, v = hyp(pk.vx, pk.vy) || 1, ux = pk.vx / v, uy = pk.vy / v, off = (p.x - pk.x) * uy - (p.y - pk.y) * ux, far = Math.max(0, Math.abs(off) - 1.5) * (off < 0 ? 1 : -1); p.tx = p.x + (o ? o.ox : uy * far); p.ty = p.y + (o ? o.oy : -ux * far); p.slot = 'receiving'; p.urg = 0.9;
      }
    }
    if (this.leg === 'set') { const there = p => hyp(p.x - this.home(p)[0], p.y - this.home(p)[1]) < 4 && hyp(p.vx, p.vy) < 6; if (this.legT > (this.pucks.length ? LOOK : FIRST) && (there(S.p) && there(S.by) || this.legT > 4.5)) { this.pass(S.by, S.p); this.leg = 'go'; this.legT = 0; const q = this.ahead; if (q && this.t - q.t < SOON) { this.ahead = null; T.queue = { ...q, until: this.t + 1.5 }; } } }
    this.arm(); for (const p of T.sk) this.move(p, dt); this.collide(dt); if (pk.c) this.carryPuck(dt); else this.freePuck(dt);
    if (this.leg === 'go') {
      if (!pk.c && !this.fired) this.pickups(dt); if (this.ahead && pk.c === S.p) { const q = this.ahead; this.ahead = null; if (!T.queue) this.exec(S.p, q); } this.runQueue(); if (pk.shot && !this.fired) this.fired = { t: this.t, one: pk.shot.one };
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
  // the puck to shoot with: a tap on it, and he picks the spot
  tapShoot(aim, high, held, u = this.user) {
    const T = this.teams[0], c = this.puck.c; if (u !== 0 || c && c === this.spot.p && c.wind > 0) return null; if (this.leg === 'set') { T.held = !!held; return this.ahead = { k: 'shoot', aim, high, t: this.t }; } if (!this.whose(u)) return null;
    this.ahead = null; return super.tapShoot(aim, high, held, u);
  }
  // and what the finger did then: that corner, aim and high as with tapShoot, for the shot that is being wound up, or for the press that waits for the puck. back: the finger has gone back instead, and the stick with it, and waits a moment for the corner.
  // One that comes too late changes nothing: then it was a tap
  swipe(aim, high, back, u = this.user) {
    if (u !== 0) return null; const T = this.teams[0], c = this.puck.c, q = this.ahead || !c && this.whose(u) && T.queue;
    if (q) { if (back) { q.back = true; return { k: 'back' }; } Object.assign(q, { aim, high, pick: true, back: false }); }
    else { if (!this.whose(u) || !c || c !== this.spot.p || !(c.wind > 0) || !c.clip) return null; if (back) { c.load = this.t + PICK.LOAD; return { k: 'back' }; } c.shotAim = aim; c.shotHigh = high; c.pick = true; c.load = 0; }
    T.held = false; return { k: 'shoot', aim, high }; // the finger is on its way over the glass: it does not hold the shot any more
  }
  exec(c, q, quick) { super.exec(c, q, quick); if (q.back && !quick && c.wind > 0 && c.T.held) c.load = this.t + PICK.LOAD; } // he has the puck now, and the finger is still back
}

// ---------- the picture ----------
// Behind the shooter, and it never moves while the practice lasts: he, the net and both who pass are in the picture all the time, none of them behind the puck to shoot with and the net on it, and he never in front of the others or the net.
// Which way that shows the net largest hangs on the shape of the screen, so a few hundred ways are tried, once: OFF how far beside the net he is seen (radians), UP how high the camera is, BACK how far behind him.
// Upright it comes out higher up, with him below the net, sideways lower, with him beside it, on the side away from the puck
const OFF = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6], UP = [10, 13, 16, 20, 24], BACK = [20, 25, 31];
// who and what has to be seen: from x0 to x1 (across, about the middle of it), y, up to z. LD and RD, the net, the shooter with his stick and the steps he takes, and his body alone
const SEE = [[...FROM.LD, 2.8, 7.5], [...FROM.RD, 2.8, 7.5], [0, 89, 3.2, 4.2], [AT[0], AT[1] - 1.8, 4.6, 7.5], [...AT, 3.2, 7]];
// W, H: the size of the picture, top: how much of it the scoreboard takes, box: where the puck and its net begin, { x, y, left }, x the edge towards the middle, y the upper one. Returns a pose as shotcam.js knows it
function stand(W, H, top, box) {
  const L = W * 0.01, R = W * 0.99, E = H * 0.95, free = [[L, R, E], [L, R, Math.min(E, box.y)], box.left ? [box.x, R, E] : [L, box.x, E]]; let best = null, any = null, most = 0;
  for (const off of OFF) for (const Z of UP) for (const D of BACK) {
    const a = box.left ? -off : off, X = AT[0] + sin(a) * D, Y = AT[1] - cos(a) * D, tilt = (atan2(Z - 5, hyp(X, 89 - Y)) + atan2(Z, D)) / 2, ct = cos(tilt), st = sin(tilt);
    for (const [x0, x1, end] of free) { // the part of the picture it is to fill
      let yaw = atan2(80 - Y, -X), F = 1, oy = 0, B; const mid = (x0 + x1 - W) / 2;
      for (let i = 0; i < 6; i++) { // how it all comes out for F = 1, as [left, right, top, bottom], then as large as fits, and turned so that it is in the middle of that part
        const c = cos(yaw), n = sin(yaw); B = SEE.map(([x, y, w, z]) => { const dx = X - x, dy = y - Y, far = dx * c + dy * n, across = dy * c - dx * n, v = h => { const q = far * ct - (h - Z) * st; return [q, -(far * st + (h - Z) * ct) / q]; }, [q, lo] = v(0), [p, hi] = v(z * TALL); return [(across - w) / Math.min(p, q), (across + w) / Math.min(p, q), hi, lo].map(u => Math.max(-9, Math.min(9, u))); });
        const l = Math.min(...B.map(b => b[0])), r = Math.max(...B.map(b => b[1])), u = Math.min(...B.map(b => b[2])), d = Math.max(...B.map(b => b[3])); F = Math.min((x1 - x0) / (r - l), (end - top) / (d - u)); oy = (top + end) / 2 - (u + d) / 2 * F; yaw += (l + r) / 2 - mid / F;
      }
      const [LD, RD, net, he, body] = B.map(b => [b[0] * F + W / 2, b[1] * F + W / 2, b[2] * F + oy, b[3] * F + oy]), under = b => (box.left ? b[0] < box.x : b[1] > box.x) && b[3] > box.y + 1, hides = b => body[0] < b[1] && body[1] > b[0] && body[2] < b[3], size = (net[1] - net[0]) * (net[3] - net[2]);
      any = any || { X, Y, Z, tilt, yaw, F, oy }; if (size > most && ![LD, RD, he].some(under) && ![LD, RD, net].some(hides)) { most = size; best = { X, Y, Z, tilt, yaw, F, oy }; }
    }
  }
  return best || any; // any: on a screen of no shape a phone has
}
// what the camera of a breakaway asks for, as if it were one
const scene = M => ({ p: M.spot.p, g: null, e: 1, me: true, over: '', stand });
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
