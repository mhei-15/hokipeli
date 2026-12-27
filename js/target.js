// Target practice: five pucks, each passed by a teammate, and one part of the net lit for each: the corners at the top, the corners along the ice, and between the legs. No goalie.
// A Match of its own, as the shootout is one: skating, passes, shots, one-timers and taps are those of the game, only who stands where and what counts is here. The engine knows nothing
// of it. One part, light(), draws what is lit, for both looks; the rest runs in Node. The person is always team 0 and attacks up.
(function (root) {
'use strict';
const { Match, BODY, clamp, hyp } = root.Hockey, { sin, cos, atan2 } = root.Hockey.maths;

// The parts of the net, as wide and as high as a finger can aim at them from above (pick() in view3d.js): x across, z up, in feet. A puck that touches one with its edge is in it (EDGE)
const SIDE = [1.3, 2.95], TOP = [2.3, 3.95], LOW = [0, 1.25], EDGE = 0.3;
const PARTS = [
  { name: 'Top left', x: [-SIDE[1], -SIDE[0]], z: TOP }, { name: 'Top right', x: SIDE, z: TOP }, { name: 'Low left', x: [-SIDE[1], -SIDE[0]], z: LOW }, { name: 'Low right', x: SIDE, z: LOW },
  { name: 'Between the legs', x: [-SIDE[0], SIDE[0]], z: LOW }];
// The five pucks: who shoots from where, and who passes from where. Two are passes up from the point, with time to look, then come passes across, closer to the net, which are there to be hit first time.
// Every other round is the mirror image
const PUCKS = [
  { to: 'C', at: [5, 67], by: 'LD', from: [-14, 51] }, { to: 'LW', at: [-16, 69], by: 'RD', from: [14, 51] }, { to: 'RW', at: [16, 69], by: 'LD', from: [-14, 51] },
  { to: 'C', at: [-3, 70], by: 'RW', from: [18, 80] }, { to: 'LW', at: [-12, 74], by: 'RW', from: [16, 72] }];
const HOME = { LW: [-20, 66], C: [0, 58], RW: [20, 66], LD: [-14, 51], RD: [14, 51] }, FLIP = { LW: 'RW', RW: 'LW', LD: 'RD', RD: 'LD', C: 'C' };
// Seconds: LOOK from the moment a part lights up until the pass at the earliest, SHOW what came of a shot, and the whole of the last one, LIMIT to shoot once he has the puck
const FLY = 0.72; // every pass takes about so many seconds, near or far: time to see it coming, and a rhythm to learn
const LOOK = 2.6, FIRST = 3.2, SHOW = 1.4, LAST = 1.8, LIMIT = 4, SOON = 0.35; // SOON: a tap so shortly before the pass counts as one while it is on its way

class Target extends Match {
  constructor(o) {
    super({ teams: o.teams, user: 0, level: 1, seed: o.seed, period: 600, fouls: 0, auto: false }); this.ev.length = 0; const [T, O] = this.teams, r = () => this.rand();
    // pucks: what came of each so far, { part, hit, one, why, points }. parts: which one is lit for each. leg: 'set' they skate to their places and he has the next puck, 'go' it is on its way or
    // on the shooter's stick, 'after' it is settled, 'over'. legT: for how long
    this.pucks = []; this.parts = PARTS.map((_, i) => i); for (let i = 4; i > 0; i--) { const j = Math.floor(r() * (i + 1)), a = this.parts[i]; this.parts[i] = this.parts[j]; this.parts[j] = a; }
    this.flip = r() < 0.5; this.points = 0; this.spot = null; this.fired = null; this.ahead = null; // ahead: a tap from before the pass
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
    const Q = PUCKS[this.pucks.length], pk = this.puck, by = this.man(Q.by), p = this.man(Q.to); this.leg = 'set'; this.legT = 0; this.fired = this.ahead = null; this.hush(); this.spot = { p, by, at: this.mirror(Q.at), from: this.mirror(Q.from) };
    Object.assign(pk, { x: by.x, y: by.y + 3, vx: 0, vy: 0, z: 0, vz: 0, wob: 0, c: by, pass: null, shot: null, last: by, lastT: this.t, from: null, inNet: false, dump: false }); by.gotT = this.t; by.dribble = 0; by.side = 0.8; by.rush = by.jam = by.lean = 0; this.touches = []; this.emit('puck', {});
  }

  step(dt) {
    this.t += dt; this.legT += dt; const pk = this.puck, T = this.teams[0], S = this.spot;
    for (const p of T.sk) {
      let [x, y] = p === S.p ? S.at : p === S.by && this.leg === 'set' ? S.from : this.leg === 'set' || p !== S.by ? this.home(p) : S.from; if (p === pk.c && p === S.p) { x *= 0.85; y += 6; } // with the puck he comes in a little
      const to = this.leg === 'set' && (p === S.p || p === S.by); // he stops where he is to be, instead of gliding on past it
      p.tx = x; p.ty = y; p.urg = p === pk.c && p === S.p ? 0.3 : 0.8; p.look = [pk.x, pk.y]; p.thru = false; p.role = ''; p.slot = to ? 'receiving' : null; p.shT = 0; p.gx = p.gy = 0;
      if (p === S.p && this.leg === 'go' && !pk.c && !this.fired) { // he steps to where the puck comes by, for a one-timer to have it beside him, else on his stick
        const o = p.one, v = hyp(pk.vx, pk.vy) || 1, ux = pk.vx / v, uy = pk.vy / v, off = (p.x - pk.x) * uy - (p.y - pk.y) * ux, far = Math.max(0, Math.abs(off) - 1.5) * (off < 0 ? 1 : -1); p.tx = p.x + (o ? o.ox : uy * far); p.ty = p.y + (o ? o.oy : -ux * far); p.slot = 'receiving'; p.urg = 0.9;
      }
    }
    if (this.leg === 'set') { const there = (p, q) => hyp(p.x - q[0], p.y - q[1]) < 4 && hyp(p.vx, p.vy) < 6; if (this.legT > (this.pucks.length ? LOOK : FIRST) && (there(S.p, S.at) && there(S.by, S.from) || this.legT > 4.5)) { this.pass(S.by, S.p); this.leg = 'go'; this.legT = 0; const q = this.ahead; if (q && this.t - q.t < SOON) { this.ahead = null; T.queue = { k: 'shoot', aim: q.aim, high: q.high, until: this.t + 1.5 }; } } }
    this.arm(); for (const p of T.sk) this.move(p, dt); this.collide(dt); if (pk.c) this.carryPuck(dt); else this.freePuck(dt);
    if (this.leg === 'go') {
      if (!pk.c && !this.fired) this.pickups(dt); if (this.ahead && pk.c === S.p) { const q = this.ahead; this.ahead = null; if (!T.queue) super.tapShoot(q.aim, q.high, false, 0); } this.runQueue(); if (pk.shot && !this.fired) this.fired = { t: this.t, one: pk.shot.one };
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
  tapShoot(aim, high, held, u = this.user) { const T = this.teams[0], c = this.puck.c; if (u === 0 && this.leg === 'set') return this.ahead = { aim, high, t: this.t }; if (!this.whose(u)) return null; this.ahead = null; if (c === this.spot.p) return super.tapShoot(aim, high, held, u); return T.queue = { k: 'shoot', aim, high, until: this.t + 1.5 }; }
}

// ---------- the picture ----------
// What the cameras go by: nearer than in a game, and quieter than the puck, as everything is in their zone and the net has to stay in the picture, and whoever passes and shoots as well
// v: the view. On its side the zone is as high as the screen, and seen from straight above higher still. Somebody who has set his camera to less ice (look.wide) is as near already: 48 ft across is the least
const zoom = (v, flat) => flat ? v.w > v.h ? 1.15 : 1.3 : v.w > v.h ? 1.32 : clamp(v.look.wide / 48, 1, 1.45), eye = M => { const p = M.puck; return Object.create(M, { puck: { value: { x: p.x * 0.3, y: clamp(p.y, 56, 68), vx: 0, vy: 0, z: 0, c: p.c } } }); };
// What is lit, and what came of the shot, over the picture of either look. P(x, y, z): where a spot of the rink is in it, k: how large a foot is there. flat: seen from straight above, where the net has hardly
// any height, so what is lit is where a finger aims at that part: behind the goal line for the top, in front of it for the ice. lies(): x across and z up in a part, as a spot of the rink
const lies = (Q, x, z, flat) => flat ? [x * 1.2, Q.z === TOP ? 91.2 + (z - TOP[0]) * 1.5 : 85.4 + z * 2.2, 0] : [x, 89, z];
const INK = '#11161d', LIT = '255,198,41';
function light(g, M, P, k, flat) {
  if (!M.pucks || M.leg === 'over') return; const Q = M.part, R = M.leg === 'after' ? M.pucks[M.pucks.length - 1] : null, out = 1 / k, t = M.legT; // out: a pixel
  const at = (x, z) => P(...lies(Q, x, z, flat)), box = m => { g.beginPath(); for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) g.lineTo(...at(Q.x[i] + (i ? m : -m), Q.z[j] + (j ? m : -m))); g.closePath(); };
  const line = (c, l) => { g.strokeStyle = c; g.lineWidth = l * out; g.stroke(); }; g.lineJoin = 'round';
  if (!R) { // it swells and fades slowly, and when it has just come up a frame closes in on it from around
    const u = 0.5 + 0.5 * sin(M.t * 6); box(0.12); g.fillStyle = `rgba(${LIT},${0.62 + 0.3 * u})`; g.fill(); line(INK, 4); line(`rgb(${LIT})`, 2); if (M.leg === 'set' && t < 0.6) { const f = 1 - t / 0.6; box(0.2 + f * f * 6); line(INK, 5.5); line(`rgb(${LIT})`, 3); }
    return;
  }
  const f = Math.max(0, 1 - t / 0.5); box(0.12); g.fillStyle = R.hit ? `rgba(255,255,255,${0.4 + 0.6 * f})` : 'rgba(17,22,29,.3)'; g.fill(); line(INK, 4); line(R.hit ? `rgb(${LIT})` : '#c3ccd3', 2); if (R.hit && f) for (const m of [1, 0.55]) { box((1 - f) * 5 * m); line(`rgba(${LIT},${f})`, 4); }
  if (R.shot) { const [x, y] = at(Math.max(-9, Math.min(9, R.x)), Math.min(7, R.z)), r = Math.max(5.5 * out, 0.42); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = INK; g.fill(); line('#fff', 2.2); } // where it went
}

root.HockeyTarget = { Target, PARTS, LIMIT, zoom, eye, lies, light };
})(typeof window !== 'undefined' ? window : globalThis);
