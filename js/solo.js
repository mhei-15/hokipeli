// One against one: a man alone with the goalie, in the shootout (shootout.js) and on breakaways in a game, where watch() finds them. While this.solo
// is there the shooter skates by drive(), the goalie by track(), and the person shoots with the button (tapShoot) and, unlike in play, a swipe from it to a corner of the net on it (swipe), or, in goal, sends the goalie to a spot.
// With two people only the shooter plays it: the goalie is the computer's, whoever's he is. s.me: a person shoots; whose breakaway it is says s.p.team.
// A shot is stopped when something of the goalie really is where the puck passes him: his body as he stands or kneels there, or the glove, blocker,
// pad or stick he has thrown out, as far as it has got. cover() has the measures, which are those of the drawn goalie.
// Whoever is brought down from behind on a breakaway gets a penalty shot (this.free): play stops, he starts from centre ice, and nobody else is there. That is an attempt of the
// shootout in the middle of a game, stepped by the same attempt() with the same goalie, and afterwards the game goes on with a faceoff.
(function (root) {
'use strict';
const { Match, G, CLIPS, PICK, clamp, lerp, hyp, sgn, angDiff, board } = root.Hockey, { sin, cos, atan2, exp } = root.Hockey.maths;
const TALL = 1.2; // the cameras draw nets and heights this much larger (UP in side.js), so what covers what is measured in drawn feet
const OUT = 0.15; // seconds for a glove or a pad to get all the way out, as in View.guard()
// easy, normal, hard
const LV = {
  lead: [0.72, 0.52, 0.41],  // how long before he shoots the computer's shooter gives away where
  fuzz: [0.9, 1.3, 1.7],     // how far off that first hint can be, in feet
  see: [0.1, 0.35, 0.6],     // how often he notices that your goalie has gone too early
  fake: [0, 0.22, 0.4],      // how often he shows one side and shoots at the other
  read: [0.37, 0.328, 0.262], // seconds from the start of your shot until their goalie moves for it, give or take
  miss: [0.85, 0.65, 0.42],  // how far beside it he can reach
  lag: [0.3, 0.23, 0.17], quick: [8, 10, 12], // how late he sees you move sideways, and how fast he pushes across
  late: [[0.3, 0.4], [0.25, 0.3], [0.12, 0.25]], // and how long he takes to push off once you have moved away from in front of him: at least, and up to so much more
  drop: [0.45, 0.35, 0.25],  // how often he goes down before you have shot
  poke: [1.2, 2.2, 3.4], wild: [0.75, 1, 1.15]
};

// the goalie against a man coming in from the side: so much nearer the goal line, and leaning to the near post; and how much less of the net the computer's goalie fills.
// A shot leaves the stick so far to the side he shoots from (hand), and against a man coming down the middle he stands ready for that, nearly (square), and not in front of the puck where it is while it is carried: without it that side of the net was open to whoever shot there every time, nine in ten
const SET = { flat: 0.7, post: 0.7, slim: 1.03, hand: 3.7, square: 0.9 };

// The way in. He picks a line by himself (line): a few places on the way, how far to one side at how many feet out, and between them he turns no harder than on a long curve. TURN: how fast he gets going sideways, in ft/s²,
// STEEP: how much sideways for every foot forward, at most, TIGHT: with somebody at his heels, that near (feet), he goes straighter. LINES: how often each
const WAY = { TURN: 17, STEEP: 0.52, TIGHT: 14 }, LINES = [['curve', 0.34], ['weave', 0.3], ['late', 0.26], ['straight', 0.1]];
// Their goalie follows in pushes, not on rails: he stands still until the man is so far (OFF, feet) from in front of him, takes a moment to push off (LV.late), gets there and stands again. Until he goes, the side the man is moving to is open:
// that is the gap to shoot into. GUESS: how often he goes too far, to where the man would be in AHEAD seconds, from and up to so much more: then it is the side the man comes from that is open for a moment, or always shooting at the other one would beat him. SET: so much sooner, in seconds, he reads a shot when he stands right in front of him, and less so up to WELL feet off. CREEP: how much of the man's way to the side he shuffles along with meanwhile, in ft/s. EYE: how far off, in feet, whoever shoots with a tap can be about where the goalie leaves more
const GAP = { OFF: 0.3, SET: 0.07, WELL: 1, CREEP: 1.5, EYE: 5, GUESS: 0.6, AHEAD: [0.5, 0.4] };

// A beaten man who is still within a stick's length behind him hooks him down now and then: how often a second, and how near (feet)
const HAUL = { often: 0.5, near: 6 }, TRIPS = ['Tripping', 'Hooking', 'Slashing'];

// Their goalie learns where a team likes to shoot when it is alone with him: part: how much the latest shot counts in that. side: how much it is worth to him to know only the side. Twice running to the same place, or three times to the same side, is a coincidence, after that he is so much quicker to read it (read, in seconds) and goes for it more exactly (miss)
const KNOWS = { part: 0.4, side: 0.8, read: 0.06, miss: 0.4 };

// Where a swipe at a corner of the net sends the puck: how far from the middle, how high at the top and along the ice, in feet
const SPOT = { X: 2.35, TOP: 3.2, LOW: 0.4 }, spot = (aim, high) => [aim * SPOT.X, aim ? high > 0 ? SPOT.TOP : SPOT.LOW : 0.1];

// how far to the side of him, across the rink, a shot leaves p's stick when he goes towards e
const stick = (p, e) => (p.a.left ? -1 : 1) * e * SET.hand;

const solo = {
  // sharp: in a game their goalie is a little better than in the shootout, or breakaways alone would add a goal a game
  level(n, sharp) { this.lvN = n; this.lv = {}; for (const k in LV) this.lv[k] = LV[k][n === undefined ? 1 : n]; this.lv.slim = sharp ? 1 : SET.slim; if (sharp) { this.lv.read *= 0.87; this.lv.miss *= 0.75; } },
  // p is alone with the other team's goalie
  alone(p) {
    const O = this.teams[1 - p.team], g = O.g, e = p.T.dir, me = p.T.person, D = 89 - p.y * e, r = () => this.rand();
    const s = this.solo = { p, g, e, me, over: '', wait: false, aim: null, cue: null, line: '', way: null, u: p.vx, set: null, push: false, guess: 0, slow: 0, off: 0, low: 0, dropped: false, readT: 0, dropAt: 0, plan: null, t0: this.t, held: 0, out: this.puck.y * e < 25 }; g.sv = null; g.slide = 0; g.post = 0; g.away = false;
    if (me) s.dropAt = r() < this.lv.drop ? 13 + r() * 7 : 0;
    else { const u = r(); s.plan = { at: Math.min(u < 0.35 ? 13 + r() * 4 : u < 0.7 ? 14 + r() * 9 : 20 + r() * 9, Math.max(12, D - 24)), fake: r() < this.lv.fake }; }
    this.line(s);
    return s;
  },
  leave(why) { const s = this.solo; if (!s) return; s.over = why; if (this.phase) { if (why === 'poke') this.done('poke'); return; } /* an attempt ends with done() */ this.solo = null; this.emit('solo', { on: false, why, me: s.me }); },
  // In a game, every step: is somebody through on goal, and is he still? It begins far enough out for the camera to get there
  watch(dt) {
    const pk = this.puck, c = pk.c; let s = this.solo; if (c && !this.duo && this.clear(c) && this.chased(c, dt)) return;
    if (!s) {
      if (!c || c.pos === 'G' || c.wind > 0 || c.about /* that shot is on its way as well */ || c.stun > 0 || !c.alone || c.T.offs || this.teams[1 - c.team].out || this.teams[1 - c.team].g.away) { this.freeT = 0; return; }
      const D = 89 - c.y * c.T.dir; if (D < (c.T.person ? 38 : 44) || D > 74 || Math.abs(c.x) > 30 || this.t - c.gotT < 0.12 || this.teams[1 - c.team].sk.some(o => hyp(o.x - c.x, o.y - c.y) < 7)) { this.freeT = 0; return; }
      if ((this.freeT = (this.freeT || 0) + dt) < 0.2) return; s = this.alone(c); this.emit('solo', { on: true, me: s.me });
    }
    const { p, g, e } = s, shot = pk.shot && pk.shot.solo; if (c === p) {
      let cut = false; if (!p.wind) for (const o of this.teams[1 - p.team].sk) { const up = (o.y - p.y) * e, x = lerp(p.x, 0, clamp(up / Math.max(1, 86 - p.y * e), 0, 1)); if (o.stun <= 0 && up > 1.5 && up < 16 && Math.abs(o.x - x) < 5) cut = true; } // one of them has got in front of him after all
      s.held = cut ? s.held + dt : 0; if (s.held > 0.2 && !s.aim) { this.leave('caught'); return; } this.drive(dt); this.minder(dt);
    } else if (!shot || pk.shot.done && pk.y * e > 90) this.leave(c ? 'lost' : 'loose'); else this.minder(dt);
  },

  // ---------- penalty shots ----------
  // Has p only the goalie left to beat? On a breakaway, and also when nobody made a breakaway of it, as somebody was at his heels from the start or he got the puck close in
  clear(p) {
    if (this.solo && this.solo.p === p) return true; const d = p.T.dir, y = p.y * d, O = this.teams[1 - p.team];
    return p.pos !== 'G' && !!p.alone && y > 0 && y < 80 && Math.abs(p.x) < 30 && this.t - p.gotT > 0.12 && !p.T.offs && !O.out && !O.g.away && !O.sk.some(o => !o.fell && o.y * d > y + 2);
  },
  // Somebody he has beaten, close behind him, may hook him down. Whoever is shooting gets his shot away
  chased(p, dt) {
    const d = p.T.dir; if (p.wind > 0 || p.stun > 0 || this.delayed) return false;
    for (const o of this.teams[1 - p.team].sk) { const l = hyp(o.x - p.x, o.y - p.y); if (o.fell || o.stun > 0 || l > HAUL.near || (o.y - p.y) * d > -0.4 * l || this.rand() >= HAUL.often * this.strict * dt) continue; o.clip = { k: 'poke', t0: this.t, x: p.x, y: p.y }; this.foul(o, TRIPS[Math.floor(this.rand() * TRIPS.length)], p); return true; }
    return false;
  },
  // o has fouled p from behind. Is that a penalty shot? Then down he goes, and nobody goes to the box. Not between two people: nobody would play the goalie
  hauled(o, p, kind) {
    const pk = this.puck, d = p.T.dir; if (!this.solos || this.duo || this.phase || pk.c !== p || p.wind > 0 || !this.clear(p)) return false;
    this.fall(p, hyp(p.vx, p.vy) > 1 ? atan2(p.vy, p.vx) : p.face, 0, false, board(p.x, p.y)); Object.assign(p.fell, { k: 'front', dur: 2 }); /* flat on his front, for all to see */ this.loosen(p, p.vx, p.vy, 9);
    this.free = { a: p.a, team: p.team, by: o.a, kind }; this.whistle('shot', sgn(pk.x || 1) * 22, 69 * d); this.stateT = 3; this.emit('award', { team: p.team, a: p.a, by: o.a, kind }); return true;
  },
  // everybody is on his feet again: he takes it himself
  award() {
    const F = this.free, T = this.teams[F.team], O = this.teams[1 - F.team]; O.out = 0; O.back = false; if (T.out === 1) T.out = 0; // their goalie is needed
    T.st.free = (T.st.free || 0) + 1; this.level(this.lvN); this.stage(T.sk.find(p => p.a === F.a) || T.sk[0], O.sk[0]); this.emit('setup', { free: true }); this.emit('solo', { on: true, me: this.solo.me, free: true });
  },
  // p at centre ice with the puck, the goalies in their nets. q only stands at the bench: the engine always wants an opponent
  stage(p, q) {
    const T = p.T, O = q.T, d = T.dir, pk = this.puck; Object.assign(pk, { x: 0, y: -1.5 * d, vx: 0, vy: 0, z: 0, vz: 0, wob: 0, c: null, pass: null, shot: null, last: null, from: null, hidden: false, inNet: false, dump: false }); T.sk = [p]; O.sk = [q]; this.place(p, 0, -6 * d); this.place(q, -40, -14 * d);
    for (const S of this.teams) { const g = S.g; Object.assign(g, { x: 0, y: -84.5 * S.dir, vx: 0, vy: 0, down: 0, face: S.dir * Math.PI / 2, hip: S.dir * Math.PI / 2, seen: [], sv: null, how: '', slide: 0, stun: 0, post: 0, away: false, clip: null, stride: 0, reb: 0 }); S.wasIn = true; S.offs = false; S.has = S === T; }
    this.roll(); this.delayed = this.ic = null; this.touches = []; this.endAfter = false; this.why = ''; this.offender = -1; this.hush(); Object.assign(this, { state: 'play', phase: 'ready', phT: 0, side: T.id, res: null });
    pk.c = p; pk.last = p; p.gotT = this.t; p.dribble = 0; p.side = 0.8; p.rush = p.jam = p.lean = 0; p.ice = false; /* nobody thinks for him meanwhile, and whoever was brought down on a rush would be faster than others */ const s = this.alone(p); s.wait = true;
  },
  // one step of an attempt, until something has come of it
  attempt(dt) {
    const pk = this.puck, s = this.solo, { p, g, e } = s;
    if (this.phase === 'ready') { p.tx = p.x; p.ty = p.y; p.urg = 0.1; if (this.phT > 1.2) { this.phase = 'go'; this.phT = 0; s.wait = false; this.emit('whistle', { why: 'start' }); } } else this.drive(dt);
    p.shT = 0; this.move(p, dt); this.track(g, dt); if (this.phase === 'ready') { this.carryPuck(dt); return; } this.minder(dt); if (this.res) return; if (pk.c) { this.carryPuck(dt); return; }
    this.freePuck(dt); if (this.res) return; const n = this.ev.length; if (this.state === 'dead' && this.why === 'goal') this.done('goal'); else if (!pk.shot) this.done(this.ev.slice(Math.max(0, n - 3)).some(x => x.k === 'post') ? 'post' : 'miss'); else if (pk.y * e > 89.4) this.done('miss');
  },
  // goal, save, post, miss or poke. After a goal the game goes on as after any other, otherwise with a faceoff in that zone (the shootout has a done() of its own)
  done(res) {
    if (this.res) return; const s = this.solo; s.over = this.res = res; this.phase = 'after'; this.phT = 0; if (res !== 'goal') { this.call({ team: this.side, a: s.p.a, shot: res }); this.state = 'dead'; this.why = res; this.stateT = 2.4; this.emit('whistle', { why: 'over' }); }
    this.solo = null; this.emit('solo', { on: false, why: res, me: s.me, free: true }); this.emit('done', { res, team: this.side });
  },
  settled() { if (this.phase) this.level(this.lvN, true); this.phase = ''; this.free = this.res = null; }, // back to the game

  // ---------- taps ----------
  // Just after a breakaway has begun outside their zone a press may still have been meant for the word that was on the button before, Dump: then it is no shot from out there. Between two people a tap counts later than it was made
  hasty() { const s = this.solo; return s.out && !this.phase && this.t - s.t0 < (this.duo ? 0.55 : 0.3); },
  // A swipe from the puck to shoot with, after the press that was a shot already (sense): that corner, or 0 and -1 between the legs. back: pulled back first, the stick waits for the corner, and so does their goalie. Only for whoever is alone with
  // the goalie as it counts: in play, seen from above, one only presses, and there it changes nothing on either of two phones
  swipe(aim, high, back, u = this.user) { const s = this.solo; return s && s.p === this.puck.c && s.p.team === u ? this.corner(aim, high, back) : null; },
  corner(aim, high, back) {
    const s = this.solo, p = s.p; if (!s.me || !s.aim || !(p.wind > 0)) return null; if (back) { p.load = this.t + PICK.LOAD; return { k: 'back' }; }
    s.aim = aim ? spot(aim, high) : [this.legs(), 0.1]; s.legs = !aim; p.load = 0; p.clip.a = atan2(89 * s.e - p.y, s.aim[0] - p.x); s.readT = this.reads(); p.T.held = false; return { k: 'shoot', aim, high };
  },
  // Which of the five s.aim is, seen from the shooter's stick: 0 and 1 the side he holds it on, top and low, 2 and 3 the other one, 4 between the legs. And how well their goalie knows by now that this team likes it, 0 to 1
  whither() { const { p, e, aim, legs } = this.solo; return legs || Math.abs(aim[0]) < 1 ? 4 : (aim[0] * e * (p.a.left ? -1 : 1) > 0 ? 0 : 2) + (aim[1] > 1.8 ? 0 : 1); },
  // the place itself, or a little less the side, or top and low in turn on one side would never be found out
  known() { const L = this.solo.p.T.likes; if (!L) return 0; const i = this.whither(), one = (v, p) => clamp((v - p) / (1 - p), 0, 1), p = KNOWS.part; return Math.max(one(L[i], p), i < 4 ? KNOWS.side * one(L[i] + L[i ^ 1], 1 - (1 - p) * (1 - p)) : 0); },
  // where on the goal line a shot between his legs, as he stands now, would go in
  legs() { const { g, e } = this.solo, pk = this.puck; return clamp(pk.x + (g.x - pk.x) * (89 * e - pk.y) / ((g.y - pk.y) || e), -2.62, 2.62); },
  // a match from a note of before 28 Dec 2026, when he did not find his own way yet
  renew() { if (!this.lv) return; if (!this.lv.late) this.level(this.lvN, !this.phase && !this.duo); const s = this.solo; if (s && !s.way) { Object.assign(s, { u: s.p.vx, set: null, push: false, guess: 0, slow: 0, off: 0 }); this.line(s); } },
  // your goalie goes for a spot in the net. Once he has gone it takes him a moment to get back
  stop(x, z) { const s = this.solo; if (!s || s.me || s.wait) return false; const v = s.g.sv; if (v && this.t - v.t0 < 0.5) return false; this.goFor(clamp(x, -3, 3), clamp(z, 0, 3.8)); return true; },
  // a tap on the puck: he picks the spot, on the side where the goalie leaves more, seen from where the shot will leave the stick
  sense(aim, high) { const s = this.solo, { p, g, e } = s, x = p.x + stick(p, e), a = aim || (x + (g.x - x) * (89 * e - p.y - 4 * e) / ((g.y - p.y - 4 * e) || e) + (this.rand() - 0.5) * GAP.EYE /* nor does he see it to the inch */ > 0 ? -1 : 1); s.aim = !aim && high < 0 ? [this.legs(), 0.1] : [a * (2.1 + this.rand() * 0.4), high > 0 || !high && this.rand() < 0.55 ? 3 + this.rand() * 0.4 : 0.3]; this.draw(); },

  // the wind-up of a wrist shot, as in Match.windUp()
  draw() { const s = this.solo, { p, g } = s; p.wind = CLIPS.snap.pre; p.deke = 0; p.load = 0; p.clip = { k: 'snap', t0: this.t + p.wind, a: atan2(89 * s.e - p.y, s.aim[0] - p.x) }; s.from = this.t; s.takes = this.lv.read * (2 - g.a.def) + this.gauss() * 0.045; s.readT = this.reads(); this.emit('wind', { snap: true, p }); },
  // when their goalie has read the shot: so long after it began (from), and later if he is caught going the wrong way
  reads() { const s = this.solo, g = s.g; s.known = this.known(); /* before this shot counts in it as well */ return s.from + s.takes - KNOWS.read * s.known + (g.vx * (s.aim[0] - g.x) < 0 ? Math.min(0.12, Math.abs(g.vx) * 0.018) : 0) - GAP.SET * clamp(1 - Math.abs(s.off) / GAP.WELL, 0, 1); },
  launch() {
    const s = this.solo, pk = this.puck, p = s.p, gy = 89 * s.e; if (s.legs) s.aim[0] = this.legs(); if (s.me) { const i = this.whither(), T = p.T; T.likes = (T.likes || [0, 0, 0, 0, 0]).map((v, k) => v * (1 - KNOWS.part) + (k === i ? KNOWS.part : 0)); } const d = hyp(pk.x, gy - pk.y), off = (2 - p.a.shot) * this.lv.wild * (0.65 + d * 0.02 + Math.abs(p.vx) * 0.02);
    const tx = s.aim[0] + this.gauss() * 0.24 * off, tz = Math.max(0, s.aim[1] + this.gauss() * 0.2 * off), a = atan2(gy - pk.y, tx - pk.x), v = G.wrist * (0.95 + this.rand() * 0.07) * (0.6 + 0.4 * p.a.shot);
    p.wind = 0; p.noTouch = 0.35; pk.c = pk.pass = null; pk.dump = false; pk.vx = cos(a) * v; pk.vy = sin(a) * v; pk.last = p; pk.lastT = this.t; pk.from = [pk.x, pk.y, p.team]; pk.shot = { solo: true, by: p, t0: this.t, d, slap: false, one: false, seen: new Set(), z: 0, delay: 0, counted: false, spot: '' };
    this.loft(tz, Math.abs(gy - pk.y) / Math.max(0.2, Math.abs(sin(a)))); p.T.st.att++; this.touch(p); this.emit('shot', { v, slap: false, one: false, p, d });
  },

  // ---------- the goalie ----------
  // Everything about him is measured across the way he faces, which is towards the puck: off is feet to his left of his middle
  goFor(x, z) { const s = this.solo, g = s.g; g.sv = { k: '', off: 0, z, to: [x, z], t0: this.t, hit: 0 }; this.reach(); g.sv.k = this.saveKind(g, g.sv.off, z); if (g.sv.k === 'pad' || g.sv.k === 'stick') g.down = 0.55; },
  // he reaches for where a shot at that spot will pass him
  reach() {
    const { g, e } = this.solo, v = g.sv, pk = this.puck; if (!v || !v.to) return; const n = cos(g.face), o = sin(g.face), a = (pk.x - g.x) * n + (pk.y - g.y) * o, b = (v.to[0] - g.x) * n + (89 * e - g.y) * o; if (a < 0.3 || b > -0.2) return;
    const q = a / (a - b), x = lerp(pk.x, v.to[0], q) - g.x, y = lerp(pk.y, 89 * e, q) - g.y; v.off = clamp(-x * o + y * n, -3.3, 3.3);
  },
  // where he should stand against a puck at sx, sy that leaves the stick at hx: [x, y], square to it and backing in as it comes
  post(sx, sy, hx, mine) {
    const e = this.solo.e, dy = Math.max(1, 89 - sy * e), wide = x => clamp((Math.abs(x) / hyp(x, dy) - 0.15) * 2, 0, 1), dx = mine ? sx : lerp(sx, hx, SET.square * (1 - wide(sx))), l = hyp(dx, dy), side = wide(dx), dep = clamp(1.4 + l * 0.085, 1.8, 5) * lerp(1, SET.flat, side);
    return [clamp(dx / l * dep + sgn(dx) * side * SET.post, -2.9, 2.9), (89 - Math.max(1, dy / l * dep)) * e];
  },
  // Your goalie follows the puck by himself, a step behind. Theirs does it in pushes (GAP), and s.off is how far he is from where he should be, to the side that is open (Match.moveGoalie() without the loose pucks and passes)
  track(g, dt) {
    const s = this.solo, pk = this.puck, e = s.e, mine = !s.me, now = [pk.x, pk.y, s.p.x + stick(s.p, e)]; g.down = Math.max(0, g.down - dt); if (g.arm) g.arm -= clamp(g.arm, -6 * dt, 6 * dt); /* hands that were after a shot in play come back in front of him, as in moveGoalie() */ (g.seen = g.seen || []).push(now); const lag = Math.round((mine ? 0.16 : this.lv.lag * (2 - g.a.def)) / dt); while (g.seen.length > lag) g.seen.shift();
    const busy = g.sv && this.t - g.sv.t0 < 0.6, [sx, sy, hx = sx + now[2] - pk.x /* seen before the breakaway began */] = g.seen[0], [px, ty] = this.post(sx, sy, hx, mine); let tx = px;
    if (!mine) {
      if (pk.c === s.p) s.off = this.post(...now)[0] - g.x; const S = s.set = s.set || [sx, hx]; // whom he has squared up to: somebody there, coming straight in
      const to = s.p.vx * s.guess, ahead = to && (S[0] - sx) * to > 0; if (s.push) { S[0] = sx + to; S[1] = hx + to; } // where he is, or where he is thought to be going
      else if (!ahead) { s.guess = 0; const c = GAP.CREEP * dt; S[0] += clamp(sx - S[0], -c, c); S[1] += clamp(hx - S[1], -c, c); }
      tx = this.post(S[0], sy, S[1])[0]; if (s.push) { if (Math.abs(tx - g.x) < 0.12) s.push = false; } // there he stands again, and waits for him if he has gone too far
      else if (!ahead) {
        if (Math.abs(px - tx) < GAP.OFF) s.slow = this.lv.late[0] + this.rand() * this.lv.late[1]; else if ((s.slow -= dt) <= 0 && !(s.aim && !this.waits())) { s.push = true; s.guess = this.rand() < GAP.GUESS ? GAP.AHEAD[0] + this.rand() * GAP.AHEAD[1] : 0; } // once a shot is on its way he stays where he is
      }
    }
    if (busy) tx = g.x;
    const wx = (tx - g.x) * 9, wy = (ty - g.y) * 9, sp = hyp(wx, wy), m = g.down > 0.15 ? 4 : mine ? 12 : this.lv.quick * g.a.speed, k = sp > m ? m / sp : 1, ac = 70 * dt;
    g.vx += clamp(wx * k - g.vx, -ac, ac); g.vy += clamp(wy * k - g.vy, -ac, ac); g.x += g.vx * dt; g.y += g.vy * dt; g.stride += hyp(g.vx, g.vy) * dt * 0.4;
    const f = -e * Math.PI / 2, to = f + clamp(angDiff(atan2(pk.y - g.y, pk.x - g.x), f), -1.15, 1.15); if (!(pk.shot && pk.shot.solo)) g.face += clamp(angDiff(to, g.face), -9 * dt, 9 * dt); s.low += ((g.down > 0.05 ? 1 : 0) - s.low) * (1 - exp(-dt * 20));
  },
  // the stick is back and waits for the finger: that is no shot yet
  waits() { const s = this.solo, p = s.p; return !!s.aim && this.puck.c === p && p.load > this.t && p.T.held; },
  // what of him is at (off, z)? Returns what the puck hits, or ''
  cover(off, z) {
    const s = this.solo, g = s.g, a = Math.abs(off) * (s.me ? this.lv.slim : 1) - 0.14, Z = z * TALL, dn = s.low, v = g.sv, age = v ? this.t - v.t0 : 9, left = 1 - clamp(age / OUT, 0, 1), ex = !v || age > 0.85 ? 0 : 1 - left * left;
    if (ex > 0) {
      const X = v.off * ex; if ((v.k === 'glove' || v.k === 'blocker') && hyp(off - X, (z - lerp(2.3, clamp(v.z, 1, 3.8), ex)) * 1.1) < (v.k === 'glove' ? 0.86 : 0.78)) return v.k;
      if (v.k === 'pad' && Z < 1.4 && off * v.off > 0 && a < lerp(1.4, Math.max(2.3, Math.abs(v.off) + 0.5), ex)) return 'pad'; if (v.k === 'stick' && Z < 1.2 && Math.abs(off - X) < 1) return 'stick'; if (v.k === 'chest' && a < 1.25 && Z < 4.2) return 'chest';
    }
    if (Z < 1.1) { const legs = lerp(0.36, 0, dn) + clamp(Math.abs(g.vx) - 3, 0, 8) * 0.03 * (1 - dn); return Math.abs(off) < legs ? '' : a < lerp(1.4, 2.3, dn) ? 'pad' : ''; }
    const w = Z < 2.2 ? 1.3 : Z < 3.6 ? lerp(1.7, 1.3, dn) : Z < 4.4 ? lerp(0.85, 0.7, dn) : lerp(0.5, 0.25, dn); return a < w ? this.saveKind(g, off, z) : '';
  },
  // called by the engine for every bit of the shot's way: has it just passed him?
  across(ox, oy) {
    const s = this.solo, pk = this.puck, S = pk.shot; if (S.done || !s) return false; const g = s.g, n = cos(g.face), o = sin(g.face), a = (ox - g.x) * n + (oy - g.y) * o, b = (pk.x - g.x) * n + (pk.y - g.y) * o; if (a <= 0 || b > 0) return false; S.done = true;
    const q = a / (a - b || 1), x = lerp(ox, pk.x, q) - g.x, y = lerp(oy, pk.y, q) - g.y, off = -x * o + y * n, hs = g.a.left ? 1 : -1, k = this.cover(off, pk.z); S.z = pk.z; S.spot = pk.z < 0.9 && Math.abs(off) < 0.6 ? 'Five-hole' : (pk.z > 2 ? 'Top shelf' : 'Low') + (off * hs > 0 ? ', glove side' : ', blocker side'); if (!k) return false;
    if (k === 'pad' || k === 'stick') g.down = 0.8; this.stopped(k, off, S, hyp(pk.vx, pk.vy)); return true;
  },
  stopped(k, off, S, v) {
    const { g, e } = this.solo; if (!this.phase) { this.leave('save'); this.save(g, S, off, v, k); return; }
    // no rebounds in an attempt: the puck stays in the glove or bounces away, and that is it
    const pk = this.puck, hold = { glove: 0.85, chest: 0.6 }[k] || 0; S.by.T.st.shots++; pk.shot = null; pk.last = g; if (!g.sv || !g.sv.to || this.t - g.sv.t0 > 0.85) g.sv = { k, off: clamp(off, -3.3, 3.3), z: pk.z, t0: this.t - 0.1 }; g.sv.hit = this.t; pk.y -= e; this.emit('save', { v, d: S.d, g, how: k, z: pk.z, free: !!this.free });
    if (this.rand() < hold) { g.sv.held = true; g.sv.z = pk.z; Object.assign(g, { how: 'glove', at: [0.9, k === 'glove' ? clamp(off, -2.6, 2.6) : 0], heldT: this.t }); pk.vx = pk.vy = pk.vz = 0; pk.c = g; }
    else { const a = g.face + (sgn(off) || 1) * (0.4 + this.rand() * 0.9), w = 14 + this.rand() * 22; pk.vx = cos(a) * w; pk.vy = sin(a) * w; pk.vz = { pad: 6, blocker: 10 }[k] * this.rand() || 2; pk.wob = 0.7; }
    this.done('save');
  },
  // their goalie goes for the shot once he has read it, sometimes goes down too early, and pokes at whoever comes too close. Yours only drops by himself
  minder(dt) {
    const s = this.solo, { p, g, e } = s, pk = this.puck, S = pk.shot; this.reach(); if (!s.me) { if (S && !g.sv && this.t - S.t0 > 0.1) g.down = Math.max(g.down, 0.4); return; }
    const back = this.waits(); if (back) { s.from = this.t + p.wind - CLIPS.snap.pre; s.readT = this.reads(); } /* and he can still poke at the puck */
    else if (s.aim) { if (this.t > s.readT && !g.sv && !(S && S.done)) { const m = this.lv.miss * (1 - KNOWS.miss * s.known); this.goFor(s.aim[0] + this.gauss() * m, s.aim[1] + this.gauss() * m * 0.8); } return; }
    if (!s.dropped && 89 - pk.y * e < s.dropAt) { s.dropped = true; g.down = 0.8; } if (pk.c !== p || p.wind > 0 && !back) return;
    const D = hyp(pk.x - g.x, pk.y - g.y); if (D > 3.2 && p.y * e < 82 && !(D < 6.5 && this.rand() < this.lv.poke * dt)) return;
    if (back) { p.wind = p.load = 0; p.clip = null; } const a = -e * Math.PI / 2 + (this.rand() - 0.5) * 2; pk.c = null; pk.last = g; pk.vx = cos(a) * 26; pk.vy = sin(a) * 26; p.noTouch = 0.6; g.reb = this.t + 0.5; g.sv = { k: 'stick', off: clamp((pk.y - g.y) * cos(g.face) - (pk.x - g.x) * sin(g.face), -1, 1), z: 0, t0: this.t, hit: this.t }; g.down = 0.6; this.emit('poke', { v: 30 }); this.leave('poke');
  },

  // ---------- the shooter ----------
  // Which way he goes in: s.way is a list of [x, feet out], the last one where he is to be when it gets too late to shoot. Somebody who starts far to one side comes in from there
  line(s) {
    const { p, e } = s, r = () => this.rand(), D = 89 - p.y * e, wide = Math.abs(p.x) > 12, k = wide ? sgn(p.x) : r() < 0.5 ? -1 : 1; let u = r(), i = 0, near = 99; for (const o of this.teams[1 - p.team].sk) near = Math.min(near, hyp(o.x - p.x, o.y - p.y));
    while (i < LINES.length - 1 && u >= LINES[i][1]) u -= LINES[i++][1]; s.line = wide ? 'curve' : LINES[i][0]; const n = near < WAY.TIGHT ? 0.5 : 1, end = 10 + r() * 3, W = [];
    if (s.line === 'curve') W.push([k * (9 + r() * 6), 54 + r() * 10], [-k * (2 + r() * 4), end]); // out to one side, and in from there in one long curve
    else if (s.line === 'weave') { const a = 4.5 + r() * 2, b = 54 + r() * 8, c = 20 + r() * 4; W.push([k * a, b], [-k * a, b - c], [k * a * 0.9, b - 2 * c], [-k * 2, 4]); } // from side to side, slowly
    else if (s.line === 'late') { const a = 4 + r() * 3, b = 32 + r() * 12; W.push([k * a, b + 16], [k * a, b], [-k * a, Math.max(end, b - 24)]); } // down one side, and across when he is nearly there
    else W.push([k * r() * 1.5, end]);
    s.way = W.map(([x, d]) => [x * n, d]).filter(([, d], j) => d < D - 8 || j === W.length - 1);
  },
  // He skates it: always forward, as fast as straight in or nearly, and never from one side to the other at once. The nearer somebody behind him, the harder
  drive(dt) {
    const s = this.solo, { p, e } = s, D = 89 - p.y * e, W = s.way; while (W.length > 1 && D < W[0][1] + 2) W.shift(); if (!s.me) this.scheme(D);
    let near = 99; for (const o of this.teams[1 - p.team].sk) near = Math.min(near, hyp(o.x - p.x, o.y - p.y)); const hurry = clamp((18 - near) / 8, 0, 1), urg = lerp(lerp(0.7, 0.95, clamp((D - 14) / 40, 0, 1)), 1, hurry), v = G.vmax * G.carry * p.a.speed * urg;
    const [x, d] = W[0], far = Math.min(1.3, (Math.abs(p.x) - 7) / Math.max(6, D - 14)) /* how steeply he has to come in to be in front of the net at last, from far to one side */, most = Math.max(WAY.STEEP, far) * v, turn = lerp(WAY.TURN, G.turn, clamp((far - 0.4) / 0.3, 0, 1)) * dt, to = clamp((D > d + 1 ? (x - p.x) / (D - d) : -p.x / Math.max(8, D)) * v, -most, most); s.u += clamp(to - s.u, -turn, turn);
    const q = clamp((D - 6) / v, 0.1, 1); p.tx = p.x + s.u * q; p.ty = Math.min(p.y * e + v * q, 86) * e; /* never a spot behind the net: route() would lead him round it */ p.urg = Math.min(1, urg * hyp(s.u, v) / v); p.thru = true; p.rest = false; p.role = 'puck: alone'; p.slot = 'puck carrier';
  },
  // when the computer's man shoots, and where. He gives his spot away a moment before
  scheme(D) {
    const s = this.solo, { p, g, plan: P } = s, v = Math.max(10, Math.abs(p.vy)), left = (D - P.at) / v, c = s.cue, lead = this.lv.lead;
    const show = (x, z, t) => { const f = this.lv.fuzz, a = this.rand() * 6.28; s.cue = { x, z, t0: this.t, at: this.t + t, len: t, ex: cos(a) * f, ez: sin(a) * f * 0.6 }; }, spot = k => { const u = this.rand(); return u < 0.12 ? [0, 0.1] : [k * (2.12 + this.rand() * 0.5), u < 0.58 ? 2.9 + this.rand() * 0.7 : 0.2 + this.rand() * 0.6]; };
    if (!c) { if (left < lead) show(...spot((this.rand() < 0.65 ? -sgn(g.x - this.puck.x * 0.12) : sgn(g.x)) || 1), Math.max(left, lead * 0.85)); return; }
    const rest = c.at - this.t, gone = g.sv && g.sv.to && g.sv.t0 > c.t0; if (p.wind > 0 || this.puck.c !== p) return;
    if (P.fake && this.t - c.t0 > lead * 0.55 && D > 11) { P.fake = false; show(...spot(-sgn(c.x || 1)), lead * 0.85); return; }
    if (gone && rest > CLIPS.snap.pre && !P.seen) { P.seen = true; if (this.rand() < this.lv.see) { const k = -sgn(g.sv.to[0] || c.x || 1); show(...spot(k), Math.max(rest, 0.34)); } return; }
    if (rest <= CLIPS.snap.pre || D < 9) { s.aim = [c.x, c.z]; this.draw(); }
  }
};
for (const k in solo) { if (k in Match.prototype) throw new Error('solo.js would replace Match.' + k); Match.prototype[k] = solo[k]; }
root.HockeySolo = { LV, SET, GAP, WAY, LINES, TALL, HAUL, at: spot };
})(typeof window !== 'undefined' ? window : globalThis);
