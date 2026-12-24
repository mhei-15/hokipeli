// The shootout: a Match of its own, one shooter against one goalie in turns. How they play is in solo.js; here are the turns, the marks and the end.
(function (root) {
'use strict';
const { Match, hyp, sgn, clamp, maths: { sin, cos } } = root.Hockey;

// Is it decided? marks: for each team a list of 1 (goal) and 0. Best of `rounds`, then one each until somebody is ahead
function winner(marks, rounds) {
  const [a, b] = marks, s = L => L.reduce((x, y) => x + y, 0), d = s(a) - s(b), la = Math.max(0, rounds - a.length), lb = Math.max(0, rounds - b.length);
  if (a.length >= rounds && b.length >= rounds) return a.length === b.length && d ? (d > 0 ? 0 : 1) : -1; return d > lb ? 0 : -d > la ? 1 : -1;
}

class Shootout extends Match {
  constructor(o) {
    super({ teams: o.teams, user: 0, level: o.level, seed: o.seed, period: 600, fouls: 0 }); this.ev.length = 0; this.rounds = o.rounds || 5; this.marks = [[], []]; this.log = []; this.win = -1; this.level(o.level);
    // the best hands and shots go first; everybody has been once before anybody goes twice
    this.order = this.teams.map(T => [...T.def.lines.flat(), ...T.def.pairs.flat()].sort((a, b) => b.shot + b.hand - a.shot - a.hand)); this.begin(0);
  }
  copy() { return Object.setPrototypeOf(super.copy(), Shootout.prototype); }

  begin(team) {
    const T = this.teams[team], O = this.teams[1 - team], d = T.dir, L = this.order[team], pk = this.puck, p = T.all[1], q = O.all[1];
    Object.assign(pk, { x: 0, y: -1.5 * d, vx: 0, vy: 0, z: 0, vz: 0, wob: 0, c: null, pass: null, shot: null, last: null, from: null, hidden: false, inNet: false, dump: false });
    p.a = L[this.marks[team].length % L.length]; q.a = this.order[1 - team][0]; T.sk = [p]; O.sk = [q]; this.place(p, 0, -6 * d); this.place(q, -40, -14 * d); // the other one only stands at the bench: the engine always wants an opponent
    for (const S of this.teams) { const g = S.g; Object.assign(g, { x: 0, y: -84.5 * S.dir, vx: 0, vy: 0, down: 0, face: S.dir * Math.PI / 2, hip: S.dir * Math.PI / 2, seen: [], sv: null, how: '', slide: 0, stun: 0, post: 0, away: false, clip: null, stride: 0, reb: 0 }); S.wasIn = true; S.offs = false; S.out = 0; S.has = S === T; }
    this.roll(); this.delayed = null; this.touches = []; this.endAfter = false; this.why = ''; this.offender = -1; this.queue = null; Object.assign(this, { state: 'play', phase: 'ready', phT: 0, side: team, res: null });
    pk.c = p; pk.last = p; p.gotT = this.t; p.dribble = 0; p.side = 0.8; p.rush = 0; const s = this.alone(p); s.wait = true; if (s.me) s.lane = (this.rand() < 0.5 ? -1 : 1) * (3 + this.rand() * 17); // he swings out to one side by himself, sometimes far, unless told otherwise
    this.emit('setup', {});
  }
  // the next man, or false when it is over
  another() { if (this.win >= 0) return false; this.begin(this.marks[0].length > this.marks[1].length ? 1 : 0); return true; }

  leave(why) { this.solo.over = why; if (why === 'poke') this.done('poke'); }
  // no rebounds here: the puck stays in the glove or bounces away, and that is it
  stopped(k, off, S, v) {
    const { g, e } = this.solo, pk = this.puck, hold = { glove: 0.85, chest: 0.6 }[k] || 0; S.by.T.st.shots++; pk.shot = null; pk.last = g; if (!g.sv || !g.sv.to || this.t - g.sv.t0 > 0.85) g.sv = { k, off: clamp(off, -3.3, 3.3), z: pk.z, t0: this.t - 0.1 }; g.sv.hit = this.t; pk.y -= e; this.emit('save', { v, d: S.d, g, how: k, z: pk.z });
    if (this.rand() < hold) { g.sv.held = true; g.sv.z = pk.z; Object.assign(g, { how: 'glove', at: [0.9, k === 'glove' ? clamp(off, -2.6, 2.6) : 0], heldT: this.t }); pk.vx = pk.vy = pk.vz = 0; pk.c = g; }
    else { const a = g.face + (sgn(off) || 1) * (0.4 + this.rand() * 0.9), w = 14 + this.rand() * 22; pk.vx = cos(a) * w; pk.vy = sin(a) * w; pk.vz = { pad: 6, blocker: 10 }[k] * this.rand() || 2; pk.wob = 0.7; }
    this.done('save');
  }
  done(res) { if (this.res) return; const p = this.solo.p; this.solo.over = this.res = res; this.marks[this.side].push(res === 'goal' ? 1 : 0); this.log.push({ team: this.side, a: p.a, res }); this.win = winner(this.marks, this.rounds); this.phase = 'after'; this.phT = 0; if (this.state === 'play') { this.state = 'dead'; this.why = res; this.stateT = 99; } this.emit('done', { res, team: this.side }); }

  step(dt) {
    this.t += dt; this.phT += dt; const pk = this.puck, s = this.solo, { p, g, e } = s;
    if (this.phase === 'after') { this.glide(dt); if (pk.c && pk.c.pos === 'G') this.carryPuck(dt); else { pk.c = null; this.freePuck(dt); } return; }
    if (this.phase === 'ready') { p.tx = p.x; p.ty = p.y; p.urg = 0.1; if (this.phT > 1.2) { this.phase = 'go'; this.phT = 0; s.wait = false; this.emit('whistle', { why: 'start' }); } } else this.drive(dt);
    p.shT = 0; this.move(p, dt); this.track(g, dt); if (this.phase === 'ready') { this.carryPuck(dt); return; } this.minder(dt); if (this.res) return; if (pk.c) { this.carryPuck(dt); return; }
    this.freePuck(dt); if (this.res) return; const n = this.ev.length; if (this.state === 'dead' && this.why === 'goal') this.done('goal'); else if (!pk.shot) this.done(this.ev.slice(Math.max(0, n - 3)).some(x => x.k === 'post') ? 'post' : 'miss'); else if (pk.y * e > 89.4) this.done('miss');
  }
}
root.HockeyShootout = { Shootout, winner };
})(typeof window !== 'undefined' ? window : globalThis);
