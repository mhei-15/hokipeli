// The shootout: one shooter against one goalie, in turns. It is a Match of its own that borrows the engine's skating, puck and nets and leaves out
// everything else (no HockeyAI, no rules, no dice in the saves), so nothing in here can upset a normal game.
// A shot is stopped when something of the goalie really is where the puck passes him: his body as he stands or kneels there, or the glove, blocker,
// pad or stick he has thrown out, as far as it has got. cover() has the measures, which are those of the drawn goalie.
(function (root) {
'use strict';
const { Match, G, CLIPS, clamp, lerp, hyp, sgn, angDiff } = root.Hockey;
const TALL = 1.2; // the cameras draw nets and heights this much larger (UP in side.js), so what covers what is measured in drawn feet
const OUT = 0.15; // seconds for a glove or a pad to get all the way out, as in View.guard()
// easy, normal, hard
const LV = {
  lead: [0.72, 0.52, 0.41],  // how long before he shoots the computer's shooter gives away where
  fuzz: [0.9, 1.3, 1.7],     // how far off that first hint can be, in feet
  see: [0.1, 0.35, 0.6],     // how often he notices that your goalie has gone too early
  fake: [0, 0.22, 0.4],      // how often he shows one side and shoots at the other
  read: [0.33, 0.285, 0.23], // seconds from the start of your shot until their goalie moves for it, give or take
  miss: [0.85, 0.65, 0.42],    // how far beside it he can reach
  cheat: [0.1, 0.085, 0.065], // how much he leans the way you are skating
  lag: [0.3, 0.23, 0.17], quick: [8, 10, 12], // how late and how fast he follows you sideways
  drop: [0.45, 0.35, 0.25],  // how often he goes down before you have shot
  poke: [1.2, 2.2, 3.4], wild: [0.75, 1, 1.15]
};

// Is it decided? marks: for each team a list of 1 (goal) and 0. Best of `rounds`, then one each until somebody is ahead
function winner(marks, rounds) {
  const [a, b] = marks, s = L => L.reduce((x, y) => x + y, 0), d = s(a) - s(b), la = Math.max(0, rounds - a.length), lb = Math.max(0, rounds - b.length);
  if (a.length >= rounds && b.length >= rounds) return a.length === b.length && d ? (d > 0 ? 0 : 1) : -1; return d > lb ? 0 : -d > la ? 1 : -1;
}

class Shootout extends Match {
  constructor(o) {
    super({ teams: o.teams, user: 0, level: o.level, seed: o.seed, period: 600, fouls: 0 }); this.ev.length = 0; this.rounds = o.rounds || 5; this.marks = [[], []]; this.log = []; this.win = -1;
    const pick = k => LV[k][o.level === undefined ? 1 : o.level]; this.lv = {}; for (const k in LV) this.lv[k] = pick(k);
    // the best hands and shots go first; everybody has been once before anybody goes twice
    this.order = this.teams.map(T => [...T.def.lines.flat(), ...T.def.pairs.flat()].sort((a, b) => b.shot + b.hand - a.shot - a.hand)); this.begin(0);
  }
  get round() { return Math.max(this.marks[0].length, this.marks[1].length) + (this.phase === 'after' && this.marks[0].length === this.marks[1].length ? 0 : this.marks[0].length === this.marks[1].length ? 1 : 0); }

  begin(team) {
    const T = this.teams[team], O = this.teams[1 - team], d = T.dir, L = this.order[team], pk = this.puck, p = T.all[1], q = O.all[1];
    Object.assign(pk, { x: 0, y: -1.5 * d, vx: 0, vy: 0, z: 0, vz: 0, wob: 0, c: null, pass: null, shot: null, last: null, from: null, hidden: false, inNet: false, dump: false });
    p.a = L[this.marks[team].length % L.length]; q.a = this.order[1 - team][0]; T.sk = [p]; O.sk = [q]; this.place(p, 0, -6 * d); this.place(q, -40, -14 * d); // the other one only stands at the bench: the engine always wants an opponent
    for (const S of this.teams) { const g = S.g; Object.assign(g, { x: 0, y: -84.5 * S.dir, vx: 0, vy: 0, down: 0, face: S.dir * Math.PI / 2, hip: S.dir * Math.PI / 2, seen: [], sv: null, how: '', slide: 0, stun: 0, post: 0, away: false, clip: null, stride: 0, reb: 0 }); S.wasIn = true; S.offs = false; S.out = 0; S.has = S === T; }
    this.roll(); this.delayed = null; this.touches = []; this.endAfter = false; this.why = ''; this.offender = -1; this.queue = null;
    Object.assign(this, { state: 'play', phase: 'ready', phT: 0, side: team, T, O, p, g: O.g, e: d, res: null, aim: null, cue: null, lane: null, low: 0, sway: this.rand() * 6.28, dropped: false, readT: 0 });
    pk.c = p; pk.last = p; p.gotT = this.t; p.dribble = 0; p.side = 0.8; p.rush = 0;
    if (team !== this.user) { const s = this.rand() < 0.5 ? -1 : 1, deke = this.rand() < 0.55; this.plan = { s, deke, at: deke ? 13 + this.rand() * 4 : 20 + this.rand() * 9, fake: this.rand() < this.lv.fake, lane: (this.rand() - 0.5) * 8 }; } else this.dropAt = this.rand() < this.lv.drop ? 13 + this.rand() * 7 : 0;
    this.emit('setup', {});
  }
  // the next man, or false when it is over
  another() { if (this.win >= 0) return false; this.begin(this.marks[0].length > this.marks[1].length ? 1 : 0); return true; }

  // ---------- taps ----------
  // where in the net, x across (as the camera sees it) and z up, both in feet
  fire(x, z) { const p = this.p; if (this.side !== this.user || this.phase !== 'go' || p.wind > 0 || this.puck.c !== p) return false; this.aim = [clamp(x, -2.62, 2.62), clamp(z, 0, 3.6)]; this.draw(); return true; }
  // across the ice, to the left (-1) or the right of the picture
  cut(s) { const p = this.p; if (this.side !== this.user || this.phase !== 'go' || p.wind > 0) return false; this.lane = clamp(p.x + s * 9, -13, 13); p.deke = 0; return true; }
  // your goalie goes for a spot in the net. Once he has gone it takes him a moment to get back
  stop(x, z) { const g = this.g, v = g.sv; if (this.side === this.user || this.phase !== 'go' || v && this.t - v.t0 < 0.5) return false; this.go(clamp(x, -3, 3), clamp(z, 0, 3.8)); return true; }

  // the wind-up of a wrist shot, as in Match.windUp()
  draw() { const p = this.p; p.wind = CLIPS.snap.pre; p.deke = 0; p.clip = { k: 'snap', t0: this.t + p.wind, a: Math.atan2(89 * this.e - p.y, this.aim[0] - p.x) }; const w = this.g.vx * (this.aim[0] - this.g.x); this.readT = this.t + this.lv.read * (2 - this.g.a.def) + this.gauss() * 0.045 + (w < 0 ? Math.min(0.12, Math.abs(this.g.vx) * 0.018) : 0); this.emit('wind', { snap: true, p }); }
  launch() {
    const pk = this.puck, p = this.p, gy = 89 * this.e, d = hyp(pk.x, gy - pk.y), side = Math.abs(p.vx), off = (2 - p.a.shot) * this.lv.wild * (0.65 + d * 0.02 + side * 0.02);
    const tx = this.aim[0] + this.gauss() * 0.24 * off, tz = Math.max(0, this.aim[1] + this.gauss() * 0.2 * off), a = Math.atan2(gy - pk.y, tx - pk.x), v = G.wrist * (0.95 + this.rand() * 0.07) * (0.6 + 0.4 * p.a.shot);
    p.noTouch = 9; pk.c = null; pk.vx = Math.cos(a) * v; pk.vy = Math.sin(a) * v; pk.last = p; pk.shot = { by: p, t0: this.t, d, slap: false, one: false, seen: new Set(), z: 0, delay: 0, counted: false, spot: '' };
    this.loft(tz, Math.abs(gy - pk.y) / Math.max(0.2, Math.abs(Math.sin(a)))); this.T.st.att++; this.touch(p); this.emit('shot', { v, slap: false, one: false, p, d });
  }

  // ---------- the goalie ----------
  // goes for a spot in the net: he reaches for where a shot at it will pass him
  go(x, z) { const g = this.g; g.sv = { k: '', off: 0, z, to: [x, z], t0: this.t, hit: 0 }; this.reach(); g.sv.k = this.saveKind(g, g.sv.off, z); if (g.sv.k === 'pad' || g.sv.k === 'stick') g.down = 0.55; }
  reach() { const g = this.g, v = g.sv, pk = this.puck, q = clamp((g.y - pk.y) / ((89 * this.e - pk.y) || 1e-6), 0, 1); if (v && v.to && (g.y - pk.y) * this.e > 0.3) v.off = clamp(this.e * (lerp(pk.x, v.to[0], q) - g.x), -3.3, 3.3); }
  // follows the puck from side to side and backs in as it comes, a step behind (Match.moveGoalie() without the loose pucks and passes)
  track(g, dt) {
    const pk = this.puck, e = this.e, mine = g.team === this.user; g.down = Math.max(0, g.down - dt); (g.seen = g.seen || []).push([pk.x, pk.y]); const lag = Math.round((mine ? 0.16 : this.lv.lag * (2 - g.a.def)) / dt); while (g.seen.length > lag) g.seen.shift();
    const [sx, sy] = g.seen[0], dx = sx, dy = 89 - sy * e, l = hyp(dx, dy) || 1, dep = clamp(1.4 + l * 0.085, 1.8, 5), busy = g.sv && this.t - g.sv.t0 < 0.6, tx = busy ? g.x : dx / l * dep + (mine ? 0 : clamp(this.p.vx * this.lv.cheat, -1.1, 1.1) * clamp((60 - l) / 25, 0, 1)), ty = (89 - Math.max(1, dy / l * dep)) * e, wx = (tx - g.x) * 9, wy = (ty - g.y) * 9, sp = hyp(wx, wy), m = g.down > 0.15 ? 4 : mine ? 12 : this.lv.quick * g.a.speed, k = sp > m ? m / sp : 1, ac = 70 * dt;
    g.vx += clamp(wx * k - g.vx, -ac, ac); g.vy += clamp(wy * k - g.vy, -ac, ac); g.x += g.vx * dt; g.y += g.vy * dt; g.stride += hyp(g.vx, g.vy) * dt * 0.4;
    const f = -e * Math.PI / 2, to = f + clamp(angDiff(Math.atan2(pk.y - g.y, pk.x - g.x), f), -0.7, 0.7); g.face += clamp(angDiff(to, g.face), -9 * dt, 9 * dt); this.low += ((g.down > 0.05 ? 1 : 0) - this.low) * (1 - Math.exp(-dt * 20));
  }
  // what of him is at (off, z)? off: feet to his left of his middle. Returns what the puck hits, or ''
  cover(off, z) {
    const g = this.g, a = Math.abs(off) - 0.14, Z = z * TALL, dn = this.low, v = g.sv, age = v ? this.t - v.t0 : 9, ex = !v || age > 0.85 ? 0 : 1 - (1 - clamp(age / OUT, 0, 1)) ** 2;
    if (ex > 0) {
      const X = v.off * ex; if ((v.k === 'glove' || v.k === 'blocker') && hyp(off - X, (z - lerp(2.3, clamp(v.z, 1, 3.8), ex)) * 1.1) < (v.k === 'glove' ? 0.86 : 0.78)) return v.k;
      if (v.k === 'pad' && Z < 1.4 && off * v.off > 0 && a < lerp(1.4, Math.max(2.3, Math.abs(v.off) + 0.5), ex)) return 'pad'; if (v.k === 'stick' && Z < 1.2 && Math.abs(off - X) < 1) return 'stick'; if (v.k === 'chest' && a < 1.25 && Z < 4.2) return 'chest';
    }
    if (Z < 1.1) { const legs = lerp(0.36, 0, dn) + clamp(Math.abs(g.vx) - 3, 0, 8) * 0.03 * (1 - dn); return Math.abs(off) < legs ? '' : a < lerp(1.4, 2.3, dn) ? 'pad' : ''; }
    const w = Z < 2.2 ? 1.3 : Z < 3.6 ? lerp(1.7, 1.3, dn) : Z < 4.4 ? lerp(0.85, 0.7, dn) : lerp(0.5, 0.25, dn); return a < w ? this.saveKind(g, off, z) : '';
  }
  // called by the engine for every bit of the shot's way: has it just passed him?
  shotPath(ox, oy) {
    const pk = this.puck, S = pk.shot, g = this.g, e = this.e, y0 = oy * e, y1 = pk.y * e, gy = g.y * e; if (S.done || y0 > gy || y1 <= gy) return false; S.done = true;
    const q = (gy - y0) / (y1 - y0 || 1), off = e * (lerp(ox, pk.x, q) - g.x), hs = g.a.left ? 1 : -1, k = this.cover(off, pk.z); S.spot = pk.z < 0.9 && Math.abs(off) < 0.6 ? 'Five-hole' : (pk.z > 2 ? 'Top shelf' : 'Low') + (off * hs > 0 ? ', glove side' : ', blocker side'); if (!k) return false;
    const v = hyp(pk.vx, pk.vy), hold = { glove: 0.85, chest: 0.6 }[k] || 0; this.T.st.shots++; pk.shot = null; pk.last = g; if (!g.sv || !g.sv.to || this.t - g.sv.t0 > 0.85) g.sv = { k, off: clamp(off, -3.3, 3.3), z: pk.z, t0: this.t - 0.1 }; g.sv.hit = this.t; if (k === 'pad' || k === 'stick') g.down = 0.8;
    pk.y = (gy - 1) * e; this.emit('save', { v, d: S.d, g, how: k, z: pk.z });
    if (this.rand() < hold) { g.sv.held = true; g.sv.z = pk.z; Object.assign(g, { how: 'glove', at: [0.9, k === 'glove' ? clamp(off, -2.6, 2.6) : 0], heldT: this.t }); pk.vx = pk.vy = pk.vz = 0; pk.c = g; }
    else { const a = -e * Math.PI / 2 + (sgn(off) || 1) * (0.4 + this.rand() * 0.9), w = 14 + this.rand() * 22; pk.vx = Math.cos(a) * w; pk.vy = Math.sin(a) * w; pk.vz = { pad: 6, blocker: 10 }[k] * this.rand() || 2; pk.wob = 0.7; }
    this.done('save'); return true;
  }

  // ---------- the shooter ----------
  drive(dt) {
    const p = this.p, e = this.e, D = 89 - p.y * e, me = this.side === this.user; if (!p.wind) this.sway += dt * 1.5; let lane = this.lane;
    if (me) { if (lane === null) lane = Math.sin(this.sway) * 4.5; else if (Math.abs(p.x - lane) < 1.2) { this.lane = null; this.sway = Math.asin(clamp(p.x / 4.5, -1, 1)) + (p.x > 0 ? 2.2 : 0); } }
    else lane = this.scheme(D, dt);
    p.tx = lane; p.ty = (p.y * e + (D < 45 ? 11 : 22)) * e; p.urg = lerp(0.7, 0.95, clamp((D - 14) / 40, 0, 1)); p.thru = true; p.shT = 0;
  }
  // the computer's man: a shot from further out, or one way and then the other. He gives his spot away a moment before he shoots
  scheme(D, dt) {
    const P = this.plan, g = this.g, e = this.e, v = Math.max(10, Math.abs(this.p.vy)), left = (D - P.at) / v, c = this.cue, lead = this.lv.lead; let lane = P.lane + Math.sin(this.sway) * 2.5;
    if (P.deke) lane = D > 46 ? P.s * 2 : D > P.at + 12 ? P.s * 8 : -P.s * 6; if (P.flip) lane = P.flip * 7;
    const show = (x, z, t) => { const f = this.lv.fuzz, a = this.rand() * 6.28; this.cue = { x, z, t0: this.t, at: this.t + t, len: t, ex: Math.cos(a) * f, ez: Math.sin(a) * f * 0.6 }; }, spot = s => { const u = this.rand(); return u < 0.12 ? [0, 0.1] : [s * (2 + this.rand() * 0.6), u < 0.58 ? 2.9 + this.rand() * 0.7 : 0.2 + this.rand() * 0.6]; };
    if (!c) { if (left < lead) show(...spot((this.rand() < 0.65 ? -sgn(g.x - this.puck.x * 0.12) : sgn(g.x)) || 1), Math.max(left, lead * 0.85)); return lane; }
    const rest = c.at - this.t, gone = g.sv && g.sv.to && g.sv.t0 > c.t0; if (this.p.wind > 0 || this.puck.c !== this.p) return lane;
    if (P.fake && this.t - c.t0 > lead * 0.55 && D > 11) { P.fake = false; P.flip = -sgn(c.x || 1); show(...spot(P.flip), lead * 0.85); return lane; }
    if (gone && rest > CLIPS.snap.pre && !P.seen) { P.seen = true; if (this.rand() < this.lv.see) { const s = -sgn(g.sv.to[0] || c.x || 1); show(...spot(s), Math.max(rest, 0.34)); } return lane; }
    if (rest <= CLIPS.snap.pre || D < 9) { this.aim = [c.x, c.z]; this.draw(); } return lane;
  }

  // ---------- one step ----------
  done(res) { if (this.res) return; this.res = res; this.marks[this.side].push(res === 'goal' ? 1 : 0); this.log.push({ team: this.side, a: this.p.a, res }); this.win = winner(this.marks, this.rounds); this.phase = 'after'; this.phT = 0; if (this.state === 'play') { this.state = 'dead'; this.why = res; this.stateT = 99; } this.emit('done', { res, team: this.side }); }
  step(dt) {
    this.t += dt; this.phT += dt; const pk = this.puck, p = this.p, g = this.g, e = this.e, me = this.side === this.user;
    if (this.phase === 'after') { this.glide(dt); for (const S of this.teams) S.g.sv && this.reach(); if (pk.c && pk.c.pos === 'G') this.carryPuck(dt); else { pk.c = null; this.freePuck(dt); } return; }
    if (this.phase === 'ready') { p.tx = p.x; p.ty = p.y; p.urg = 0.1; if (this.phT > 1.2) { this.phase = 'go'; this.phT = 0; this.emit('whistle', { why: 'start' }); } } else this.drive(dt);
    if (p.wind > 0 && p.wind - dt <= 0) { p.wind = 0; this.launch(); }
    this.move(p, dt); this.track(g, dt); this.reach();
    if (this.phase === 'ready') { this.carryPuck(dt); return; }
    // their goalie: goes for the shot once he has read it, sometimes goes down too early, and pokes at whoever comes too close
    if (!me) { if (pk.shot && !g.sv && this.t - pk.shot.t0 > 0.1) g.down = Math.max(g.down, 0.4); }
    else if (this.aim && this.t > this.readT && !g.sv && !(pk.shot && pk.shot.done)) this.go(this.aim[0] + this.gauss() * this.lv.miss, this.aim[1] + this.gauss() * this.lv.miss * 0.8); else if (!this.aim && !this.dropped && 89 - pk.y * e < this.dropAt) { this.dropped = true; g.down = 0.8; }
    if (pk.c) { const D = hyp(pk.x - g.x, pk.y - g.y); this.carryPuck(dt); if (!p.wind && (D < 3.2 || p.y * e > 82 || D < 6.5 && this.rand() < this.lv.poke * dt)) { const a = e * -Math.PI / 2 + (this.rand() - 0.5) * 2; pk.c = null; pk.vx = Math.cos(a) * 26; pk.vy = Math.sin(a) * 26; g.sv = { k: 'stick', off: clamp(e * (pk.x - g.x), -1, 1), z: 0, t0: this.t, hit: this.t }; g.down = 0.6; this.emit('poke', { v: 30 }); this.done('poke'); } return; }
    this.freePuck(dt); if (this.res) return; const n = this.ev.length; if (this.state === 'dead' && this.why === 'goal') this.done('goal'); else if (!pk.shot) this.done(this.ev.slice(Math.max(0, n - 3)).some(x => x.k === 'post') ? 'post' : 'miss'); else if (pk.y * e > 89.4) this.done('miss');
  }
}
root.HockeyShootout = { Shootout, winner, LV, TALL };
})(typeof window !== 'undefined' ? window : globalThis);
