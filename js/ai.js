// Hockey sense. Every tick each team reads the play (who has it, where, for how long) and gives its five skaters a role
// and a spot to skate to. All positions below are in the team's local frame: +y is up ice, own net at y=-89, left wing at -x.
(function (root) {
'use strict';
const { RINK, G, clamp, lerp, hyp, sgn, board, bounce, caged, segNear, angDiff, TIRED, heavy } = root.Hockey, { sin, cos, atan2, exp, pow } = root.Hockey.maths;
if (!root.HockeyPlays && typeof require === 'function') require('./plays.js'); const Plays = root.HockeyPlays; // in Node whoever loads this file gets the playbook with it
// Somebody who goes looking for hits (rough of a man, 0 to 1: only Jarkko Ruutu among the ringers of the career has it, and for everybody else nothing of this changes anything). FAR: from so far off he sets out for whoever has the puck, or is about to get it, in their end or along the boards, in feet, NEAR: and anywhere else, EAGER: how much keener he is to go for the body once he is on his way, FROM: and from how far off, in feet, HELD: once the man has had the puck for so many seconds (ROUGH in the engine has one of its own: before that he only bumps into him), OFF: and with the puck gone he lets him be from this far off, in feet: a quick pass is the way out
const ROUGH = { FAR: 34, NEAR: 22, EAGER: 20, FROM: 22, HELD: 0.45, OFF: 7 };
const BODY = 1.2; // how keen they are to hit, looked at ten times a second. A person takes his time with the puck, so the computer has far more chances to hit his men than the other way round: it is less keen, and both end up with about as many
const CREASE = 6.8; // ft from the middle of the goal line: the blue paint is 6, and a man takes some room
const WIDE = 6.5, AWARE = 1.2, GIVE = 48; // teammates: how far apart they like to be, how far ahead they look for it, in seconds, and how fast they step aside at most, in ft/s
const SLOW = 1.3, LATE = 0.5, OFF = 0.5, LOOSE = 0.4; // what a slack of 1 does (T.slack in engine.js): SLOW: so much longer until they see that the puck has changed hands. LATE: how far they fall behind what they mean to do. OFF: how much further off their man they stand. LOOSE: how much less they go by him at all, the more so the further out he is
const LANE = 19, GAP = 11, GROW = 0.2, SIDE = 15, CUT = 1.1; // a rush up the middle, see stand(). LANE: so far off the middle at most. GAP: how far in front of him the defenceman is at his own blue line, GROW: and how much more for every foot before it. SIDE: how far beside him the other one. CUT: how much of the gap he gives up to get into the lane, for every foot he is off it
const HIGH = 50, TOP = 10, WALL = 32, SEEN = 30, SAFE = 1; // the puck in the own zone, one forward goes high. HIGH: how far ahead of it, in feet, TOP: how far up at most (he waits well in front of their line: at it he got in behind), WALL: how far off the middle, SEEN: and how far off the middle of what an upright phone shows, or he cannot be seen on his way up: it follows the puck to the side, not all the way, and shows more the further up he is, SAFE: how long his team has to have had the puck first, in seconds, or he gets in behind defencemen who are only just turning back
const HOLD = 2.6, WIDER = 9, THIRD = 7, SHORT = 2.5, STAY = 8; // somebody keeps the puck: after HOLD seconds the next nearest comes at him as well, see second(). WIDER: from how much further away for every second more, in feet. THIRD: after so long whoever else is right there helps. SHORT: how much longer a team that is short of men leaves it at one. STAY: how much faster than he, in ft/s, they go once they have him, but never slower than half speed
const LAST = { FROM: 30, MEET: 34, LEAN: 4, WIDE: 20, OFF: 12 }; // the last man back, see only(). FROM: from so far up the ice on, a little before their blue line. MEET: so near to the net he goes at him. LEAN: how far over to the side of the mate. WIDE, OFF: to somebody who comes up the boards, further from the middle than that, he does not come across from the other side of the ice, unless he is that near to being in his way already
const CLOSE = { FROM: 22, TOP: -45, WIDE: 22, SET: 2.6, SEES: 0.2, FAR: 8, HELP: 17 }; // the man with the puck in the slot, see pressure() and dzone(). FROM: from how far off whoever goes at him goes all the way, in feet, without slowing down in front of him. TOP, WIDE: the slot and a little round it: not further up than this, nor further off the middle. SET: from so long after the puck came in, in seconds, whoever is between him and the net goes at him too, instead of backing off as on a rush. SEES: he sees it at once, but for so many seconds for a slack of 1, or for legs as heavy as they get. FAR: with the first man still so far from him, the next one within HELP comes too
const BEHIND = 0.5; // a puck they have dumped in, see follow(): with one of the others there so much sooner, in seconds, he goes for the man and not for the puck
const LATE_ON = [[0.33, 0.95], [0.15, 0.88]], SWAY = 0.35, CALM = 0.8, BRAVE = 0.25; // posture, see posture(). LATE_ON: a goal apart, or more: from which part of the game on it shows, and when it is all there. SWAY, CALM: how much the mood moves by itself whenever the puck changes hands, and how much of it is left each time. BRAVE: in the last part of the last period a team that is behind goes for it with a man less too
const DRIVE = 0.8, DEEP = 56, SIGHT = 7.6; // somebody in front of the net, see attack(). DRIVE: not before the puck has been in for so long, in seconds. DEEP: with the puck this far up on the side he is at the far post, or else in the goalie's eyes, SIGHT ft from the net
const POINT = 0.14, FEED = 0.12, FAR = 0.018, PATIENT = 2.4, CROWD = 0.72; // shots from the blue line, see decide(). POINT: what a man at the net and an open lane are worth to a defenceman, for the tip and the rebound, FEED: and to whoever can give him the puck there. FAR: what a forward minds shooting from out there. PATIENT: how long a defenceman waits for it, in seconds, with nobody near. CROWD: from here on, as a share of the way to the net, only somebody right in the lane closes it: there is always a crowd at the net
const ATONCE = 0.5; // how often the computer's man hits such a pass first time instead of stopping it: every one he goes for comes off, and with all of them its power plays scored a quarter more
const WORTH = 0.42, FADE = 0.4, LONG = 9, CHANCE = 0.15, AGAIN = 0.25, SHIFT = 0.035, FIRST = 0.04, ACROSS = 0.11, BOTH = 0.16, STALE = 0.05, RETURN = 0.012, PLAY = 0.05, RUN = 1.6, HURRY = 5, HORN = 14, STICKS = 5.6, DOT = [22, 69], NEARER = [26, 65], CLOSER = [17, 72]; // a man more and set, see work(). WORTH, CHANCE, FIRST, ACROSS, SHIFT, STALE and RETURN are chances of a goal. WORTH: what it is worth to have the puck in there: so a risky pass has to lead to something. FADE: how much of that is gone after LONG seconds, as nobody waits for ever. CHANCE: a shot that goes in as often as this is taken at once. AGAIN: how much of WORTH is left after any other shot, but for one of his own with two of theirs in the box, where he had better pass it. FIRST: how much better a shot is that is hit first time, ACROSS: and off a pass from the other side, BOTH: and in either case with two of theirs in the box, as measured (test/manup.js). SHIFT: what it is worth that all of them have to move over. STALE: what it costs to stand there with it, a second. RETURN: and to give it straight back. PLAY: what the puck is worth more while a play is on, for the first RUN seconds of each step of it: he waits for the men who are on their way. HURRY: with less time than this left until their last man is back, or until the horn, in seconds, the puck is worth less and less, and they shoot sooner; HORN: the horn counts from here on for all but a team that is ahead in the third. STICKS: how near to a man of the box a pass may not go, in feet. DOT: where the man on the far side waits for it, NEARER: and where one of a person's does, who has more use for the room, CLOSER: and with two of theirs in the box, when nobody is there to mind him
const ICE = { FROM: 12, HELD: 10, TOP: 63, DOT: [15, 69], HIGH: 40, BESIDE: 14, LAST: 45, URG: 0.85, MET: 0.8, OUT: 18 }; // set up, with a man more or five on five: whoever has the puck at the point takes the ice in front of him, see walk(). FROM: with nobody so near in front of him he sets off, in feet, HELD: and stops with somebody nearer than this. TOP: how far up he goes, where a shot is worth something. DOT: and where a man on the side goes, with two of theirs in the box. HIGH: where the last man waits meanwhile, BESIDE: and how far to the side of him, in feet, LAST: and with nobody of his further back than this he goes no further himself. URG: how hard he skates. MET: how much less it is worth to the computer to hold on to it once somebody comes at him. OUT: from how far off the men short go right at somebody who has set off, in feet, instead of waiting for him in the lane; not when there are three of them, see TRIO
const TRIO = { TOP: 54, SIDE: 59, LOW: 64, HOME: 71, NET: 17, PRESS: 10, AT: 20, KEEP: 1.5, RACE: 0.1, HELD: 56 }; // three against five, see trio(). TOP: nobody goes out further than this, the top of the circles (the net is at 89, their point man at 34), SIDE: a defenceman who is out at somebody, LOW: one who is not, HOME: and whoever is nearest to the net of those who are not, NET: who goes there first if nobody is so near to the middle of it, in feet. PRESS: from how near whoever is out goes right at the man, AT: and at one in the slot, or on the boards. KEEP: how much nearer another one has to be to take over from him, in feet, but hardly any once the puck is behind him. RACE: a loose puck out there is his only if he is there about as soon as they are, in seconds. HELD: from this far in the nearest one goes at somebody who keeps it, see second()
const SLIPS = { PASS: 0.03, QUICK: 0.045, RUSH: 1.3, WALK: 0.04, SLACK: 3.8, LEAST: 0.4, REST: 2.5, LEAN: 6, BITE: 6, FOR: { lean: [0.6, 1], bite: [0.55, 0.75], both: [0.35, 0.5], late: [0.3, 0.5] } }; // what a killer gets wrong now and then, see slip(). PASS: how often a pass brings it on, QUICK: and so much more for each quick one before it (up to three), RUSH: which is one less than so long after the last, in seconds, WALK: how often a man who sets off with it does. SLACK: how much more often for a slack of 1 (T.slack), LEAST: and how much of it stays with the best drilled. REST: never two of them within so long, in seconds. LEAN: how far too far towards the puck, BITE: and how far too far out, in feet. FOR: how long each lasts, from and to
const SHY = [12.5, 7, 2.1, 0.4]; // the same man with a checker near: from this far off he begins to turn his body between that man and the puck, and so near he has, in feet, how far round from him, in radians, and how much further he turns for it to have the puck on his forehand
const FORE = 0.25; // set up: how far to his forehand side of the middle of his mates he turns his chest, in radians. A pass across his body is a good one, one further out on the side of the puck is not, see TURNED in the engine
const EVEN = { FROM: 1.2, HOME: 53, LOOSE: 5, RUN: 9 }; // set up at even strength, see set(). FROM: so long after the puck came in, in seconds: before that it is a rush. HOME: with a lead to protect the third forward stays this far back
const BOLD = ['drive', 'cut inside', 'walk out']; // on these ways to the net he looks where he goes, not at his mates
const SETTLED = 1.6; // so long after the puck came in, in seconds, the men without it wait for a pass, see ready()
const WORN = [24, 10, 0.9]; // dump it in and change: from how long the five have been out on average it begins, in seconds, over how many more it grows, and how often at most
const GIFT = [66, 4]; // nobody gives a breakaway away: only from this deep may he pass back up the ice, and otherwise to nobody who is so much further back, or further from the net, in feet
const OWN = { CALM: 0.6, KEEP: 0.03, SHOOT: 0.03, FROM: 45, DUMP: 0.85, WARY: 0.5 }; // somebody who does more by himself (own of a man, 0 to 1: only the ringers of the career have it, and for everybody else nothing of this changes anything), see decide(). CALM: how much less he minds a man on him. KEEP, SHOOT: what it is worth to him to skate on with the puck, and to shoot, from FROM on. DUMP: how much more seldom he puts it in deep. WARY: how much less he minds being hit, see carry()
const TICK = 0.1, SEE = 13, TASTE = 0.02, HURT = 22, LEAD = 20; // for the carrier. SEE: how far ahead he tries out a way to go, in tenths of a second. TASTE: how much his mood counts. HURT: how much he minds being hit. LEAD: how far ahead he looks, in tenths of a second, for whether whoever is behind him gets to him, see bend()

// How dangerous it is to have the puck here (roughly: chance of scoring soon).
function xg(x, y) {
  if (y > 88) return 0.004;
  const dy = 89 - y, d = hyp(x, dy), c = dy / (d || 1);
  return 0.34 * exp(-d / 17) * pow(Math.max(0.05, c), 0.9);
}
function threat(x, y) {
  if (y < -25) return 0.004 + 0.012 * (y + 100) / 75;
  if (y < 25) return 0.017 + 0.018 * (y + 25) / 50;
  return 0.045 + 0.85 * xg(x, y) + (y > 88 ? 0.03 : 0);
}

// Where the puck will be, every 0.1 s, boards included.
const trace = M => path(M.puck);
function path(pk, len = 32) { // len: how far ahead, in tenths of a second
 
  const out = []; let { x, y, vx, vy, dump } = pk;
  for (let i = 0; i <= len; i++) {
    const v = hyp(vx, vy); out.push([x, y, v]); if (v < 0.5) continue;
    const n = board(x, y).d < v * 0.1 + 1 ? 5 : 1, h = 0.1 / n; // small steps near the boards, so the corners come out right
    for (let j = 0; j < n; j++) {
      const s = hyp(vx, vy) || 1, f = Math.max(0, s - (G.friction + s * G.drag) * h) / s; vx *= f; vy *= f; x += vx * h; y += vy * h;
      const b = board(x, y); if (b.d < 0.2) { const vn = vx * b.nx + vy * b.ny; x += b.nx * (0.2 - b.d); y += b.ny * (0.2 - b.d); if (vn < 0) { [vx, vy] = bounce(vx, vy, b.nx, b.ny, dump); if (dump === 3) dump = true; } }
    }
  }
  return out;
}
function reach(p, path) {
  for (let i = 0; i < path.length; i++) {
    const q = path[i], x = q[0], y = q[1], v = q[2], dx = x - p.x, dy = y - p.y, l = hyp(dx, dy), d = Math.max(0, l - 2.2), t = i * 0.1;
    const to = d > 0 ? (p.vx * dx + p.vy * dy) / l : 0, v0 = clamp(to, -8, 28), top = 25 * p.a.speed;
    // accelerate from the current closing speed up to top speed
    const ta = Math.max(0, (top - v0) / 13), dist = t < ta ? v0 * t + 6.5 * t * t : v0 * ta + 6.5 * ta * ta + top * (t - ta);
    if (dist >= d && v < 75) return [t + p.stun + Math.max(0, p.noTouch) * 0.5 + (caged(p.x, p.y, x, y) ? 0.6 : 0), x, y]; // round the net, not through it
  }
  const e = path[path.length - 1]; return [3.3 + hyp(e[0] - p.x, e[1] - p.y) / 24 + p.stun, e[0], e[1]];
}

// Chance that a puck sent from a to b gets there.
function lane(M, T, ax, ay, bx, by, v) {
  let P = 1; const L = hyp(bx - ax, by - ay); if (caged(ax, ay, bx, by)) return 0.05;
  for (const o of M.teams[1 - T.id].sk) {
    const [q, d] = segNear(ax, ay, bx, by, o.x + o.vx * 0.12, o.y + o.vy * 0.12), t = q * L / v;
    const r = 3.2 + Math.max(0, t - 0.22) * 10; if (d < r) P *= 1 - 0.72 * clamp((r - d) / 2.6, 0, 1) * (q < 0.05 ? 0.5 : 1);
  }
  return P;
}

// Best one-to-one assignment of players to spots.
function assign(ps, spots, cost) {
  let best = null, bc = 1e9; const n = ps.length, used = Array(spots.length).fill(false), cur = [];
  (function go(i, c) { if (c >= bc) return; if (i === n) { bc = c; best = cur.slice(); return; } for (let j = 0; j < spots.length; j++) if (!used[j]) { used[j] = true; cur[i] = j; go(i + 1, c + cost(ps[i], spots[j])); used[j] = false; } })(0, 0);
  return best || ps.map((_, i) => i);
}

// Measured spots for the four men off the puck, slid along with the puck inside each cell.
function spots(state, phase, byF, px, py, s) {
  const S = root.HockeySpots, R = S.T[state + ' ' + phase + ' ' + (byF ? 'F' : 'D')]; if (!R) return null;
  const ax = Math.abs(px); let i = 0, j = 0; while (i < 7 && py > S.Y[i + 1]) i++; while (j < 2 && ax > S.X[j + 1]) j++;
  const c = R[i * 3 + j]; if (!c) return null; const dy = (py - (S.Y[i] + S.Y[i + 1]) / 2) * (phase === 'set' ? 0.25 : 0.7), dx = (ax - (S.X[j] + S.X[j + 1]) / 2) * 0.3, m = sgn(px) === s ? 1 : ax < 5 ? 1 : -1;
  const z = c.map(([x, y]) => { const X = (x + dx) * m, Y = y + dy; return [X * s, Y, Math.abs(X) < 10 && Y > 73 ? 'net front' : Math.abs(X) < 9 && Y < -72 ? 'front' : (X > 9 ? 'strong ' : X < -9 ? 'weak ' : 'middle ') + (y > py + 12 ? 'ahead' : y < py - 12 ? 'behind' : 'level')]; }), nf = byF ? 2 : 3;
  return [z.slice(0, nf), z.slice(nf)];
}
const pad = (z, n, s, py) => { z = z.slice(0, Math.max(n, 0)); while (z.length < n) z.push([-s * (14 + z.length * 3), clamp(py - 22, -70, 46), 'extra']); return z; };
const offNet = (x, y) => Math.abs(x) >= 4.4 ? y : y > 87.5 && y < 94 ? (y < 90.5 ? 87.2 : 94.6) : y < -86.5 && y > -94 ? (y > -90.5 ? -85.8 : -94.6) : y; // a spot in a net goes in front of it or behind it, as seen by the team
const isF = p => p.pos === 'LW' || p.pos === 'C' || p.pos === 'RW' || p.pos === 'XF';
const side = p => p.pos === 'LW' || p.pos === 'LD' ? -1 : p.pos === 'RW' || p.pos === 'RD' ? 1 : 0;

// Places all round something, and the ways out for the man with the puck: their directions are always the same
const RING = Array.from({ length: 13 }, (_, i) => { const a = i * Math.PI / 3 + (i > 6 ? 0.5 : 0); return { cos: cos(a), sin: sin(a), out: i === 0 ? 0 : i > 6 ? 1.7 : 1 }; }), WAYS = Array.from({ length: 18 }, (_, i) => { const a = i * Math.PI / 9; return { a, cos: cos(a), sin: sin(a) }; });

const AI = {
  update(M, dt) {
    M.aiT = (M.aiT || 0) - dt;
    if (M.aiT <= 0) { M.aiT += TICK; this.read(M); for (const T of M.teams) this.team(M, T); }
    const c = M.puck.c;
    if (c && !c.T.person && M.t >= c.thinkT && c.wind <= 0 && !c.about && !(M.solo && M.solo.p === c)) { c.thinkT = M.t + 0.12 + M.rand() * 0.06; this.decide(M, c); }
  },

  // Who is in control, and who is first to a loose puck
  read(M) {
    const pk = M.puck; M.path = trace(M);
    for (const T of M.teams) { const was = T.sent; T.sent = !!pk.dump && !pk.c && !!pk.from && pk.from[2] === T.id && pk.from[1] * T.dir > 0 && pk.sentY < 28 /* he may have skated on over the line; further in it is a pass to an empty spot */ && !T.offs && M.up(T) >= 0 && M.path.some(q => q[1] * T.dir > 45); T.after = T.sent || was; } // their own dump is on its way in, and nobody has touched it yet
    for (const T of M.teams) {
      let b = null, bt = 1e9, sec = null, st = 1e9;
      for (const p of T.sk) { let [t, x, y] = reach(p, M.path); p.rt = [t, x, y]; const adj = t - (p === T.chaser ? 0.18 : 0); if (adj < bt) { sec = b; st = bt; bt = adj; b = p; } else if (adj < st) { st = adj; sec = p; } }
      T.chaser = b; T.second = sec; T.ct = b.rt[0];
    }
    const [A, B] = M.teams; let ctl;
    if (pk.c) ctl = pk.c.team; else if (pk.pass && pk.pass.to) ctl = pk.pass.by.team;
    else if (Math.abs(A.ct - B.ct) > 0.3) ctl = A.ct < B.ct ? 0 : 1; else ctl = M.ctl === undefined ? 0 : M.ctl;
    if (ctl !== M.ctl) { M.ctl = ctl; M.ctlT = M.t; for (const T of M.teams) for (const p of T.sk) { p.react = T.after ? 0 /* they have dumped it in, know where it goes and are on their way */ : Math.max(p.react, (0.1 + M.rand() * 0.22) * (1 + SLOW * T.slack + TIRED.LATE * heavy(p))); p.slot = null; } for (const T of M.teams) { T.nerve = M.rand(); T.mood = T.mood * CALM + (M.rand() - 0.5) * SWAY; } }
    for (const T of M.teams) this.posture(M, T);
    // the computer pulls its goalie when it has the puck late and is a goal or two down
    for (const T of M.teams) if (!T.person && !T.out && M.period === 3 && M.clock < M.periodLen * 0.17 && T.id === ctl && pk.y * T.dir > 0) { const dn = M.teams[1 - T.id].score - T.score; if (dn > 0 && dn < 3) M.pull(T, true); }
    for (const T of M.teams) { T.has = T.id === ctl; if (!T.has || !pk.last || pk.last.team !== T.id) T.hasT = M.t; if (T.variantT <= 0) { T.variant = Math.floor(M.rand() * 3); T.variantT = 3.5 + M.rand() * 3; } }
  },

  // How a team plays without the puck: T.post, from 0, sitting on a lead, by way of 1 to 2, pressing all over the ice. It starts from the way the club likes to play and sways a little by itself.
  // Then the score takes over, more and more the less time is left: nobody who is behind sits back at the end. Between two of them it is one or the other from play to play, the nearer the
  // oftener (T.nerve, thrown anew whenever the puck changes hands, and T.mood with it: in between only the clock and the score move anything, so nobody wavers): T.play is what they do right now, 0, 1 or 2. The same for everybody, whether a person plays the team or not
  posture(M, T) {
    const dn = M.teams[1 - T.id].score - T.score, base = T.def.tac === undefined ? 1 : T.def.tac;
    if (M.auto) { // auto: false, for measuring, leaves T.post to whoever has set it
      const [from, full] = LATE_ON[Math.abs(dn) > 1 ? 1 : 0], gone = Math.min(1, (M.period - M.clock / M.periodLen) / 3), k = dn ? clamp((gone - from) / (full - from), 0, 1) : 0;
      T.post = clamp(lerp(base + T.mood, dn > 0 ? 2 : 0, k * k), 0, 2);
    }
    T.play = T.post > 1 ? T.post - 1 > T.nerve ? 2 : 1 : 1 - T.post > T.nerve ? 0 : 1;
  },

  team(M, T) {
    const d = T.dir, pk = M.puck, px = pk.x * d, py = pk.y * d;
    if (Math.abs(px) > 5) T.side = sgn(px);
    // local copies
    for (const p of M.players) { p.l = p.l || [{}, {}]; const l = p.l[T.id]; l.x = p.x * d; l.y = p.y * d; l.vx = p.vx * d; l.vy = p.vy * d; }
    T.ctx = { M, T, d, slack: T.slack, px, py, s: T.side, me: p => p.l[T.id], O: M.teams[1 - T.id], up: M.up(T), was: T.lane, also: T.also, pp: T.sk.length > M.teams[1 - T.id].sk.length, two: T.sk.length > 4 && M.teams[1 - T.id].sk.length < 4 /* five on three */, three: T.sk.length === 3 && M.teams[1 - T.id].sk.length > 4 /* the other side of it */ };
    if (T.ctx.up < 0 && (T.has || py > -25) && M.period === 3 && M.clock < M.periodLen * BRAVE && M.teams[1 - T.id].score > T.score) T.ctx.up = 0; // behind, and hardly any time left: a man less or not, they go after it, and do not throw it away. Only in front of their own net they stay in their box
    T.ctx.push = T.ctx.up > 0 ? 2 : T.ctx.up < 0 ? 1 : T.play; // how hard they go after the puck. A man up they always do: a team that is short of men must not be let come
    let lead = pk.c && pk.c.team === T.id ? pk.c : pk.pass && pk.pass.to && pk.pass.by.team === T.id ? pk.pass.to : T.chaser;
    if (T.ctx.up < 0 && !pk.c && lead === T.chaser && py > 5 && !isF(lead)) lead = T.sk.filter(isF).reduce((a, b) => b.rt[0] < a.rt[0] ? b : a); // a man down the defencemen do not go hunting up the ice
    T.leadP = lead; T.hunt = false; T.lane = T.also = null;
    for (const p of T.sk) { p.thru = p.hunt = p.mark = false; p.lid = null; if (p.slip && M.t >= p.slip.till) p.slip = null; if (!pk.shot) p.jump = false; /* while a shot is on its way whoever was coming at the shooter is still that: shotPath() asks when the puck gets to him */ p.look = [pk.x, pk.y]; }
    if (T.set && !(T.has && py > 25.3 && T.entryT > EVEN.FROM)) Plays.over(T.ctx, 'lost'); if (!T.has) T.walk = null;
    if (T.sent) this.follow(T.ctx); else if (T.has) this.attack(T.ctx, lead); else this.defend(T.ctx, lead); if (pk.pass && pk.pass.firm && pk.pass.by.team !== T.id || pk.c && pk.c.team !== T.id && pk.c.wind > 0 && pk.c.fling && pk.c.fling.out) this.retreat(T.ctx);
    { const g = M.teams[1 - T.id].g, c = T.chaser; if (!pk.c && !pk.shot && c && !c.fell && M.lies(g) && g.sv.hit) { c.jump = true; c.react = 0; } } // their goalie lies there and the puck is loose: whoever is first to it goes for it as fast as their defenceman does (JUMP)
    this.ready(T.ctx, lead); this.prowl(T.ctx); this.bodies(T.ctx); this.apart(T.ctx); T.ctx.was = T.ctx.also = T.ctx.book = null; // a man left in here would drag the whole match he belongs to into a copy (freeze() in notes.js)
  },

  // Set up in their zone: whoever could be passed to for a shot (as arm() in the engine sees it) waits for it half turned to the net, see wait() there
  ready(X, lead) {
    const { M, T, py } = X, pk = M.puck, set = T.has && !T.sent && !pk.shot && py > 26 && T.wasIn && !T.offs && T.entryT > SETTLED && lead.pos !== 'G' && (pk.c || pk.pass && pk.pass.to);
    for (const p of T.sk) { const l = X.me(p); p.open = !!set && p !== pk.c && !p.sub && !p.fell && l.y > 29 && l.y < 86 && hyp(l.x, 89 - l.y) < 62; }
  },

  // Teammates keep out of each other's way. Spots that lie too close together move apart, and whoever is about to skate into one of his own gives way in time: p.gx, p.gy is how
  // fast and which way he steps aside, for move() in the engine. The man with the puck, the one a pass is going to and whoever is shooting do not give way at all, and those
  // who go for a loose puck or for a man only a little: the others clear out. Somebody who is down is skated round, but not by them: the puck may lie at his feet
  apart(X) {
    const { M, T, d } = X, S = T.sk, pk = M.puck, to = pk.pass && pk.pass.to, B = T.body && T.body.p; for (const p of S) p.gx = p.gy = 0;
    const own = p => p.fell || p === pk.c || p === to || p.one || p.wind > 0 || M.solo && M.solo.p === p ? 0 : p === B || !pk.c && p === T.chaser || T.press === p && !T.has ? 0.35 : 1; // how much of it is up to him
    const shift = (p, dx, dy) => { p.tx += dx; p.ty = offNet(p.tx * d, (p.ty + dy) * d) * d; };
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
      const a = S[i], b = S[j], oa = own(a), ob = own(b); if (!(oa + ob) || (a.fell || b.fell) && oa + ob < 1) continue; const wa = oa / (oa + ob), wb = 1 - wa;
      if (oa && ob && !a.sub && !b.sub) { // the spots; whoever goes for the puck or a man keeps his
        const dx = b.tx - a.tx, dy = b.ty - a.ty, l = hyp(dx, dy), n = (oa === 1) + (ob === 1); if (n && l < WIDE && l > 0.01) { const k = (WIDE - l) / l * 0.6 / n; if (oa === 1) shift(a, -dx * k, -dy * k); if (ob === 1) shift(b, dx * k, dy * k); }
      }
      const x = b.x - a.x, y = b.y - a.y; if (x * x + y * y > 900) continue; const vx = b.vx - a.vx, vy = b.vy - a.vy, vv = vx * vx + vy * vy, t = vv > 1 ? clamp(-(x * vx + y * vy) / vv, 0, AWARE) : 0;
      let mx = x + vx * t, my = y + vy * t, m = hyp(mx, my); if (m >= WIDE) continue; const k = GIVE * (1 - m / WIDE) * (1 - 0.6 * t / AWARE);
      if (m < 0.6) { const v = Math.sqrt(vv) || 1, c = x * vy - y * vx < 0 ? -1 : 1; mx = c * vy / v; my = -c * vx / v; if (vv <= 1) { mx = 1; my = 0; } m = 1; } // straight at each other: past on the side that is nearer
      a.gx -= mx / m * k * wa; a.gy -= my / m * k * wa; b.gx += mx / m * k * wb; b.gy += my / m * k * wb;
    }
  },

  // send p to a local spot
  go(X, p, x, y, urg, role, now) { // now: straight there, not a part of the way first
    if (p.react > 0 && p !== X.M.puck.c) return;
    const { T, d, py } = X;
    if (!(X.M.puck.c === p)) { if (T.offs) y = Math.min(y, 22); else if (py < 25.3 && !T.sent) y = Math.min(y, 23.8); }
    const b = board(x, y); if (b.d < 2) { x += b.nx * (2 - b.d); y += b.ny * (2 - b.d); }
    y = offNet(x, y);
    const out = !(X.M.puck.c === p) && X.me(p).y > 24.5 && (T.offs || py < 25.3) && T.has; if (out) { x = X.me(p).x; y = 20; urg = 1; p.rest = false; } // caught inside: straight out before anyone can go back in
    const k = now ? 1 : Math.min(1, (p.slot === role && urg < 1 ? 0.4 : 1) * (out ? 1 : (1 - LATE * T.slack) * (1 - TIRED.LAG * heavy(p)))); p.tx = lerp(p.tx, x * d, k); p.ty = lerp(p.ty, y * d, k); p.urg = urg < 1 ? urg * 0.93 : 0.97; p.role = role; p.slot = role;
  },

  // Whoever goes looking for hits (rough) is the one who goes at the man with the puck, or at the one who will have it before anybody else, whenever that is not too far for him and somebody stays between them and the net.
  // From there on it is a hit like any other (bodies()). After he has laid somebody out he has had enough for a while (REST in the engine), and then he plays like everybody else
  prowl(X) {
    const { M, T, O } = X, pk = M.puck, p = T.has || X.up < 0 || M.state !== 'play' || M.solo ? null : T.sk.find(p => p.a.rough > 0); if (!p || p.stun > 0 || p.fell || p.sub || p.hitCool > 0 || T.offs) return;
    const c = pk.c || pk.pass && pk.pass.to || (O.ct < T.ct - 0.1 ? O.chaser : null); if (!c || c.team === T.id || c.pos === 'G' || c.fell) return;
    const v = X.me(c), l = X.me(p), q = hyp(v.x - l.x, v.y - l.y); const good = v.y > 25 || board(c.x, c.y).d < 11; if (q > (good ? ROUGH.FAR : ROUGH.NEAR) * p.a.rough) return; let back = 0; for (const m of T.sk) if (m !== p && !m.fell && X.me(m).y < v.y - 1) back++; if (back < 2) return;
    this.shut(X, p, c, 0); p.role = 'looking for a hit';
  },

  // Playing the body. One man of a team at a time makes up his mind to run somebody over: the man with the puck, or the one who has just moved it on (he finishes his check).
  // Mostly along the boards, in the corners and behind the nets, where the other one has nowhere to go; in open ice when somebody comes at him with his head down. Never the last man back,
  // and never from far off: he only goes when he gets there. T.body: { p, to, t }, for the engine (contact, move)
  bodies(X) {
    const { M, T, O } = X, pk = M.puck, c = pk.c, P = pk.pass; let B = T.body; if (M.state !== 'play' || M.solo) { T.body = null; return; }
    const late = q => P && P.by === q ? M.t - P.t0 : pk.shot && pk.shot.by === q ? M.t - pk.shot.t0 : 9, fair = q => q.team !== T.id && q.pos !== 'G' && !q.fell && (q === c || late(q) < 0.5);
    if (B) { const l = hyp(B.to.x - B.p.x, B.to.y - B.p.y); if (!fair(B.to) || B.p.stun > 0 || B.p.hitCool > 0 || B.p === c || !T.sk.includes(B.p) || M.t - B.t > 1.5 || l > 24 || B.p.a.rough && B.to !== c && l > ROUGH.OFF || (B.near !== undefined && l > B.near + 5)) { B.p.hitCool = Math.max(B.p.hitCool, 0.5); B = T.body = null; } else B.near = Math.min(l, B.near === undefined ? l : B.near); }
    if (!B && !(X.up < 0)) {
      const to = c && fair(c) ? c : P && fair(P.by) ? P.by : pk.shot && fair(pk.shot.by) ? pk.shot.by : null; let best = null, bv = 0;
      if (to) {
        const v = X.me(to), b = board(to.x, to.y), wall = clamp((13 - b.d) / 6, 0, 1), net = Math.abs(v.y) > 87 && Math.abs(v.x) < 14 ? 0.7 : 0;
        for (const p of T.sk) {
          if (p.stun > 0 || p.fell || p.hitCool > 0 || p.sub || p.wind > 0) continue; const l = X.me(p), dx = v.x - l.x, dy = v.y - l.y, q = hyp(dx, dy) || 1; const rough = p.a.rough || 0; if (q < 4.5 || q > (rough ? ROUGH.FROM : 17)) continue;
          const s = hyp(p.vx, p.vy), on = (l.vx * dx + l.vy * dy) / q, shut = on - (v.vx * dx + v.vy * dy) / q; if (shut < 5 || on < 3.5 && s > 5) continue; // he has to be on his way to him already
          let back = 0; for (const m of T.sk) if (m !== p && !m.fell && X.me(m).y < v.y - 1) back++; if (back < (wall > 0.5 || v.y > 25 ? 1 : 2) || l.y > v.y + 3 && !wall && v.y < 20) continue;
          const push = wall ? -(b.nx * T.dir * dx + b.ny * T.dir * dy) / q : 0, open = clamp((shut - 17) / 14, 0, 1); // towards the boards, or head on
          const w = (0.015 + Math.max(wall * clamp(push + 0.5, 0, 1), net, open * 0.12)) * (to === c ? 1.1 : 0.32) * (0.55 + 0.45 * p.a.def) * (isF(p) ? 0.9 : 1.15) * [0.55, 1, 1.6][X.push] * (rough && to === c && M.t - c.gotT > ROUGH.HELD ? 1 + (ROUGH.EAGER - 1) * rough : 1); if (w > bv) { bv = w; best = p; }
        }
        if (best && M.rand() < bv * BODY * (T.person === O.person ? 1 : T.person ? 1.8 : 0.5)) B = T.body = { p: best, to, t: M.t };
      }
    }
    if (!B) return; const { p, to } = B, dx = to.x - p.x, dy = to.y - p.y, q = hyp(dx, dy), t = clamp(q / Math.max(14, hyp(p.vx, p.vy) + 6), 0, 0.7); // straight at where he will be
    p.tx = to.x + to.vx * t + dx / (q || 1) * 2; p.ty = to.y + to.vy * t + dy / (q || 1) * 2; p.urg = 1; p.thru = true; p.react = 0; p.role = 'body check'; p.slot = null; p.look = [to.x, to.y];
  },

  // ================= with the puck =================
  attack(X, lead) {
    const { M, T, px, py, s } = X, pk = M.puck;
    if (X.pp && py > 25.3 && T.entryT > 1.6) { this.umbrella(X, lead); return; } if (T.spot && !T.person) for (const p of T.sk) p.spot = null; T.spot = null; const E = this.settled(X, lead), walk = E && pk.c === lead ? this.walk(X, lead) : null; if (walk) T.spot = walk.to; else if (pk.c || !E) T.walk = null; // the next attack begins anew, or whoever brings the puck in is still the man at the net
    const G = lead.pos === 'G'; if (G) { } else if (pk.c === lead) this.carry(X, lead); else this.chase(X, lead);
    const F = T.sk.filter(p => isF(p) && p !== lead), D = T.sk.filter(p => !isF(p) && p !== lead), lf = isF(lead);
    let fs, ds, urg = 0.85, loose = 0;
    if (py < -24) { // ---- breakout
      const deep = py < -78;
      const W = [s * 37.5, clamp(py + 27, -63, 14), 'outlet wall'], C = [s * (deep ? 7 : 13), clamp(py + 17, -69, 6), 'low support'], X2 = [-s * 11, clamp(py + 47, -36, 23), 'stretch'];
      if (!lf) fs = [W, C, X2];
      else if (lead.pos === 'C') fs = [W, X2]; else fs = [C, Math.abs(px) > 12 ? X2 : W];
      ds = lf ? [[s * 20, clamp(py - 15, -84, -34), 'D support'], [-s * 15, clamp(py - 13, -80, -36), 'D safety']] : [[deep ? -s * 19 : -s * 17, clamp(py - 3, -86, -38), 'D to D']];
      if (G) { fs = [[-34, -57, 'outlet wall'], [34, -57, 'outlet wall'], [0, -46, 'stretch']]; ds = [[-23, -68, 'outlet'], [23, -68, 'outlet']]; } // the goalie has it: a man open on both sides
      urg = 0.9; loose = 5;
    } else if (py < 25.3 || T.entryT < 2.3) { // ---- rush: fill three lanes, one D joins, one stays home
      const inz = py >= 25.3, ln = px < -13 ? -1 : px > 13 ? 1 : 0, L = [-1, 0, 1].filter(v => v !== ln);
      const yF = inz ? 0 : clamp(py + 17, -20, 23.6);
      fs = L.map(v => v === 0 ? (inz ? [ln * -3, 81, 'net drive'] : [ln * -3, yF, 'middle lane']) : (inz ? [v * (T.entryT < 1 ? 24 : 13), T.entryT < 1 ? 58 : 73, 'far post'] : [v * 28, ln === 0 ? yF : yF - 3, 'wide lane']));
      if (!lf) fs.push(inz ? [s * 27, 48, 'high F'] : [s * 20, clamp(py + 4, -20, 22), 'support']);
      ds = inz ? [[-s * 9, 46, 'trailer'], [s * 13, 29, 'point']] : [[-s * 13, py - 15, 'trailer'], [s * 9, py - 30, 'D safety']];
      if (!lf) ds = inz ? [[-s * 8, 29, 'point']] : [[-s * 10, py - 20, 'D safety']];
      urg = inz ? 0.95 : 1; loose = inz ? 4 : 4;
    } else { // ---- set up in the zone
      const v = T.variant; loose = 7; urg = 0.8;
      if (lf) {
        if (py > 73) fs = [[-s * 2, 81, 'net front'], v === 0 ? [s * 29, 59, 'half wall'] : v === 1 ? [-s * 10, 63, 'high slot'] : [s * 15, 64, 'high slot']];
        else if (Math.abs(px) > 17) fs = [[-s * 1, 81.5, 'net front'], v === 0 ? [s * 21, 85, 'low support'] : v === 1 ? [-s * 16, 73, 'back door'] : [s * 6, 62, 'bumper']];
        else fs = [[-s * 3, 81, 'net front'], [-s * 21, 72, 'back door']];
        ds = [[s * 25, 31, 'strong point'], [-s * 10, 32, 'mid point']];
        if (py > 73 && v === 2) ds[1] = [-s * 11, 44, 'D activates'];
      } else {
        fs = [[s * 1.5, 81.5, 'net front'], [s * (Math.abs(px) < 9 ? 27 : 31), 60, 'half wall'], [-s * 19, v ? 68 : 60, 'weak side']];
        ds = [[Math.abs(px) < 9 ? -s * 23 : -s * 11, 31, 'point']];
      }
    }
    const Z = G ? null : spots('with', py < 25.3 ? 'mid' : T.entryT < 2.3 ? 'go' : 'set', lf, px, py, s);
    if (Z && Z[0].length === F.length && Z[1].length === D.length) { [fs, ds] = Z; if (py >= 25.3) loose = Math.min(loose, 5); else fs = fs.map(([x, y, r]) => [x, Math.max(y + 9, Math.min(py + 6, y + 18)), r]); } // a little further ahead than real forwards: passing up ice is all the player can do
    // Between the lines everybody has a lane of his own and somebody is well ahead of the puck, up to the line: whoever has it always looks at a man further up, and the other team has to spread out as well
    if (Z && py > -28 && py < 25.3 && !G && X.up >= 0) { const L = fs.map(z => z[0]), wide = Math.abs(px) > 12, up = Math.max(...F.map(p => X.me(p).y)), far = [-s * 25, clamp(Math.max(py + 22, Math.min(up, TOP)), -20, 23), 'wide lane'] /* whoever is further up already is not called back, or not further than TOP */, mid = [wide ? 0 : s * 27, clamp(py + (wide ? 15 : 12), -20, 23), wide ? 'middle lane' : 'strong lane']; fs = fs.length < 2 ? [far] : [far, mid, ...fs.slice(2).map(() => [s * 30, clamp(py + 25, -20, 23), 'strong lane'])]; }
    // While the puck is still in the own zone one forward is off already, once it is safely theirs, up the boards on the far side: there is somebody ahead to pass to, and their defencemen have to go back
    // with him. Once he is well ahead he stays on the side he is on, or he would cross the middle each time the puck changes sides. Not with a lead to protect, nor a man short
    if (py < -28 && !G && X.up >= 0 && X.push > 0 && fs.length > 1 && M.t - T.hasT > SAFE) {
      const h = F.find(p => p.slot === 'stretch'), e = h && X.me(h).y > py + 15 && Math.abs(X.me(h).x) > 5 ? sgn(X.me(h).x) : -s, i = fs.reduce((m, z, i) => z[1] > fs[m][1] ? i : m, 0), mid = clamp(px * 0.6, -13, 13), w = SEEN + 0.2 * Math.max(0, (h ? X.me(h).y : py) - py); fs = fs.slice(); fs[i] = [clamp(e * WALL, mid - w, mid + w), clamp(py + HIGH, -30, TOP), 'stretch'];
    }
    // with a lead to protect one forward stays high and the defencemen stay back; pressing, the far defenceman comes in from the line
    if (X.push === 0 && !G) { if (py < 25.3) ds = ds.map(([x, y, r]) => [x, y - 9, r]); else if (fs.length > 1) { const i = fs.reduce((m, z, i) => z[1] < fs[m][1] ? i : m, 0); fs = fs.map(([x, y, r]) => [x, Math.min(y, 62), r]); fs[i] = [-s * 7, 34, 'high F']; } }
    else if (X.push === 2 && X.up === 0 && py > 58 && ds.length > 1) { ds = ds.slice(); const i = Math.abs(ds[0][0] - px) > Math.abs(ds[1][0] - px) ? 0 : 1; ds[i] = [-s * 12, 48, 'D activates']; }
    if (py > 25.3) ds = ds.map(([x, y, r]) => [x, Math.max(y, py > 40 ? 30 : 27.5), r]); // once it is in, the defencemen hold the line from the inside: outside it nobody can pass to them
    // The cycle: while the puck is on the wall, one forward works low behind the carrier on the same side and one goes to the net
    T.cyc = null; let cy = null; if (py > 38 && lf && Math.abs(px) > 17 && T.entryT > 1 && F.length >= 1) { cy = [s * (py > 72 ? 24 : 35), clamp(py + 18, 68, 93), 'cycle low']; const b = F.length > 1 ? fs.reduce((m, z, i) => hyp(z[0] - cy[0], z[1] - cy[1]) < hyp(fs[m][0] - cy[0], fs[m][1] - cy[1]) ? i : m, 0) : 0; fs = fs.slice(); fs[b] = cy; if (fs.length > 1) fs[1 - b] = [-s * 2, 79, 'net front']; }
    if (X.up < 0 && py > -24) { // a man down: one forward goes along, everybody else stays behind the play
      T.cyc = cy = null; loose = 4; const back = clamp(py - 36, -34, 6); fs = [py > 25.3 ? [-s * 11, clamp(py + 8, 52, 76), 'back door'] : [-s * 17, py + 5, 'wide lane'], [0, back + 8, 'stay back']]; ds = lf ? [[-13, back, 'D safety'], [13, back, 'D stays']] : [[-s * 6, back, 'D safety']];
    }
    if (E) { if (this.set(X, lead, walk)) return; } else if (T.set) Plays.over(X, 'not set up');
    const cost = (p, z) => { const l = X.me(p); let c = hyp(l.x + l.vx * 0.4 - z[0], l.y + l.vy * 0.4 - z[1]); if (p.slot === z[2]) c -= z[2] === 'net front' ? 15 : 7; const sd = side(p); if (sd && Math.abs(z[0]) > 10 && sgn(z[0]) !== sd) c += 9; if (!sd && isF(p) && Math.abs(z[0]) > 24) c += 6; return c; };
    fs = fs.slice(); ds = ds.slice(); while (fs.length < F.length) fs.push([-s * 20, py < 25.3 ? Math.min(py + 6, 20) : 58, 'extra']); while (ds.length < D.length) ds.push([-s * 12, py - 14, 'extra']);
    // A defenceman has it in there: one forward goes to the net at once, into the goalie's eyes, for the tip and the rebound. Whoever is there first takes it and keeps it: off a faceoff that is won back
    // they are all still at the dot. Only then: with somebody there all the time, an ordinary person who puts it out in front from the side scored 0.7 goals a game more
    if (X.up === 0 && !lf && !G && py > 25.3 && T.entryT > DRIVE && F.length) {
      const l = hyp(px, 89 - py) || 1, at = Math.abs(px) > 16 && py > DEEP || py > 78 ? [-s * 5.5, 83, 'net front'] : [px / l * SIGHT, 89 - (89 - py) / l * SIGHT, 'net front'], far = p => { const q = X.me(p); return hyp(q.x + q.vx * 0.3 - at[0], q.y + q.vy * 0.3 - at[1]) - (p.slot === 'net front' ? 8 : 0); };
      const p = F.reduce((a, b) => far(b) < far(a) ? b : a), off = z => z[2] === 'net front' ? -1 : hyp(z[0], z[1] - 84); this.support(X, p, at, 1, 3, lead); F.splice(F.indexOf(p), 1); fs.splice(fs.reduce((m, z, i) => off(z) < off(fs[m]) ? i : m, 0), 1);
    }
    const af = assign(F, fs, cost), ad = assign(D, ds, cost);
    F.forEach((p, i) => { const z = fs[af[i]]; if (z === cy) { this.go(X, p, z[0], z[1], 0.95, z[2]); if (hyp(X.me(p).x - px, X.me(p).y - py) < 34) T.cyc = p; } else this.support(X, p, z, urg, loose, lead); }); D.forEach((p, i) => this.support(X, p, ds[ad[i]], urg, loose * 0.6, lead));
  },

  // Five on five and set up in there: the plays for even strength (plays.js). True: one is on, and everybody has his place by it
  settled(X, lead) { return X.T.sk.length === 5 && X.O.sk.length === 5 && !X.T.out && !X.O.out /* five with the goalie pulled are a man short */ && X.up === 0 && X.py > 28 && X.T.entryT > EVEN.FROM && lead.pos !== 'G' && !X.M.solo; },
  set(X, lead, walk) {
    const { T, py } = X;
    X.book = Plays.BOOKS.even; const book = Plays.step(X, lead, p => this.free(X, p), assign), S = T.set; if (!book) return false;
    T.cyc = null; for (const r in S.men) { const p = S.men[r]; let z = book[r]; if (p === lead || !z) continue; if (walk && walk.on && r === 'high') z = [18 * S.s, 42, 'last man']; /* the defenceman goes in, and he takes his place */ else if (X.push === 0 && r === 'high') z = [z[0] * 0.7, Math.min(z[1], EVEN.HOME), z[2]]; this.support(X, p, z, 1.2, z[2] === 'net front' || r === 'low' ? 3 : EVEN.LOOSE, lead); if (r !== 'point' && r !== 'back' && hyp(p.tx * X.d - X.me(p).x, p.ty * X.d - X.me(p).y) > EVEN.RUN) p.thru = true; if (r === 'low' && S.n === 0 && S.k === 'cycle' && hyp(X.me(p).x - X.px, X.me(p).y - py) < 34) T.cyc = p; }
    return true;
  },
  // Could he be passed to, and would he have room? 0 to 1
  free(X, p) { const l = X.me(p), pk = X.M.puck; let v = lane(X.M, X.T, pk.x, pk.y, p.x, p.y, 65); for (const o of X.O.sk) v *= clamp(hyp(X.me(o).x - l.x, X.me(o).y - l.y) / 7, 0, 1); return v; },

  // Man up and set: point, two flanks, a bumper in the middle and one at the net front (a diamond with four, two at the net with six).
  // Whoever has the puck works from the spot he is in; the others hold theirs and slide to be open.
  // Five on four they play by the book on top of that (plays.js): while a play is on it says who goes where. A person's men five on three as well. The computer's do not then: it knows by itself what to do with that much room, and scored less by the book
  umbrella(X, lead) {
    const { T, s, M } = X, n = T.sk.length, few = X.two, plays = (X.book = Plays.BOOKS.up, n === 5) && X.O.sk.length < 5 && !X.O.out && !(few && !T.person), Z = n >= 5 ? [[0, 34, 'point'], [-29, 61, 'left flank'], [29, 61, 'right flank'], [0, 64, 'bumper'], [0, 82, 'net front']] : n === 4 ? [[0, 34, 'point'], [-26, 61, 'left flank'], [26, 61, 'right flank'], [0, 80, 'net front']] : [[0, 38, 'point'], [-20, 66, 'left flank'], [20, 66, 'right flank']];
    if (n > 5) Z.push([s * 12, 76, 'back door']);
    // The computer's point man goes along with the puck, and the man on the far side waits further in, to hit it first time. A person's far man goes only half the way (NEARER), and the rest of his men stay where they have more room: he mostly has somebody else in mind
    for (const z of Z) if (z[2] === 'point' && n > 4 && !T.person) { z[0] = clamp(X.px * 0.3, -9, 9); z[1] = 36; } else if (z[2].includes('flank') && n > 3 && (plays || !T.person) && z[0] * X.px < 0 && (few || Math.abs(X.px) > 12)) { const w = T.person ? NEARER : few ? CLOSER : DOT; z[0] = sgn(z[0]) * w[0]; z[1] = w[1]; }
    { const z = Z.find(z => z[2] === 'net front'), { px, py } = X, l = hyp(px, 89 - py) || 1; if (z && py > 26) { if (Math.abs(px) > 16) { z[0] = -sgn(px) * (plays ? 9 : 5.5); z[1] = plays ? 79 : 83; } else { z[0] = px / l * 7.6; z[1] = 89 - (89 - py) / l * 7.6; } } } // puck on the side: at the far post, for the pass across. In the middle: between puck and goalie
    const cost = (p, z) => { const l = X.me(p); let c = hyp(l.x + l.vx * 0.3 - z[0], l.y + l.vy * 0.3 - z[1]); if (p.slot === z[2] || p.spot === z[2]) c -= 14; const b = z[2], inner = b === 'bumper' || b === 'net front' || b === 'back door'; if (p === lead && (plays || !T.person)) return hyp(l.x - z[0], l.y - z[1]) - (p.spot === b ? 5 : 0) + (inner && !(Math.abs(l.x) < 13 && l.y > 52) ? 60 : 0); /* the puck stays outside unless it is in the slot already: he takes the spot he is at, and the others the rest */ if (!isF(p)) c += b === 'point' ? -12 : b.includes('flank') ? 6 : 26; else if (b === 'point') c += 18; if (side(p) && b.includes('flank') && sgn(z[0]) !== side(p)) c += 5; return c; };
    const book = plays ? Plays.step(X, lead, p => this.free(X, p), assign) : Plays.over(X, 'other men');
    const walk = this.walk(X, lead), last = walk && walk.on && !walk.side && this.last(X, lead, walk); // the man at the point goes in, and somebody else is the last man meanwhile
    if (book) {
      for (const r in T.set.men) {
        const p = T.set.men[r], b = p.spot, z = book[r] || Z.find(z => z[2] === b); if (p === last) { this.support(X, p, walk.back, 1, 3, lead); continue; } if (p !== lead) { this.support(X, p, z, book[r] ? 1.2 : 0.85, book[r] ? 2 : 4, lead); continue; }
        const l = X.me(p); T.spot = walk ? walk.to : book[r] ? [...book[r], true] : b === 'point' ? [0, 35, b] : b === 'bumper' ? [0, 64, b] : b.includes('flank') ? [29 * sgn(l.x), 61, b] : [14 * sgn(l.x), 83, b]; if (M.puck.c === p) this.carry(X, p); else this.chase(X, p); // true: right there, not up and down his side
      } return;
    }
    if (last) { // he and the man behind him have places of their own, the rest share what is left, with room for him in the middle
      const sx = walk.e, W = Z.filter(z => z[2] !== 'point' && z[2] !== last.spot), R = T.sk.filter(p => p !== lead && p !== last); for (const z of W) if (z[2] === 'bumper') { z[0] = sx * 5; z[1] = 73; } else if (few && z[2].includes('flank')) { z[0] = sgn(z[0]) * CLOSER[0]; z[1] = CLOSER[1]; } T.spot = walk.to; this.support(X, last, walk.back, 1, 3, lead); this.carry(X, lead);
      while (W.length < R.length) W.push([sx * 24, 62, 'flank']); const a = assign(R, W, cost); R.forEach((p, i) => { p.spot = W[a[i]][2]; this.support(X, p, W[a[i]], 0.85, 4, lead); }); return;
    }
    const a = assign(T.sk, Z, cost); T.sk.forEach((p, i) => { const z = Z[a[i]]; p.spot = z[2]; if (p === lead) { T.spot = walk ? walk.to : z; if (M.puck.c === p) this.carry(X, p); else this.chase(X, p); } else this.support(X, p, z, 0.85, z[2] === 'point' ? 5 : 4, lead); });
  },

  // With the puck at the point and ice in front of him he takes it, until somebody comes at him or he is where a shot is worth something. Then he stays about there, for as long as he has the puck. T.walk: { t: since when he has it, on: has he set off, x: the lane he takes, at: where he was stopped, back: where the last man waits, e: on which side of him }
  walk(X, c) {
    const { M, T } = X, me = X.me(c), O = X.O.sk; if (M.puck.c !== c || T.walk && T.walk.t !== c.gotT) T.walk = null; if (M.puck.c !== c || M.solo || !T.walk && me.y > 48 && !(X.two && Math.abs(me.x) > 13 && me.y < 76)) return null;
    const W = T.walk || (T.walk = { t: c.gotT, on: false, side: me.y > 48 ? sgn(me.x) : 0, x: null, at: null, to: null, back: null, e: 0 }), near = (x, y) => { let d = 99; for (const o of O) { if (o.fell) continue; const l = X.me(o), q = hyp(l.x + l.vx * 0.3 - x, l.y + l.vy * 0.3 - y); d = Math.min(d, l.y < me.y - 1 ? q + 7 : q); } return d; }, room = near(me.x, me.y); // whoever is behind him is not in his way
    const free = room > (W.go ? ICE.HELD : ICE.FROM), covered = me.y < ICE.LAST || T.sk.some(p => p !== c && !p.fell && X.me(p).y < me.y - 6 && X.me(p).y < ICE.LAST + 4); W.go = free && (W.side ? Math.abs(me.x) > ICE.DOT[0] + 3 || me.y < ICE.DOT[1] - 3 : me.y < ICE.TOP - 3);
    if (W.side) { if (!W.go && !W.on) return null; W.on = true; W.to = [W.side * (W.go ? ICE.DOT[0] : Math.abs(me.x)), W.go ? ICE.DOT[1] : me.y, W.side > 0 ? 'right flank' : 'left flank', true]; return W; }
    if (W.go) { W.on = true; W.at = null; let bv = -1e9, bx = me.x; for (let x = -15; x <= 15; x += 5) { let v = Math.min(near(x, ICE.TOP), 14) + Math.min(near(lerp(me.x, x, 0.5), lerp(me.y, ICE.TOP, 0.5)), 14) - Math.abs(x - me.x) * 0.25 - Math.abs(x) * 0.15 + (x === W.x ? 3 : 0); if (v > bv) { bv = v; bx = x; } } W.x = bx; }
    if (!W.on) return null; if (!W.go && !W.at) W.at = [me.x, me.y];
    W.to = [W.go ? W.x : W.at[0], W.go ? covered ? ICE.TOP : ICE.LAST : W.at[1], 'point', true]; return W;
  },
  // Who is it that stays back for him? Whoever is there soonest, but not the man at the net, nor one the play is for, and rather a flank than the slot man, who would come out right past him
  last(X, c, W) {
    const { T } = X, S = T.set, L = T.sk.filter(p => p !== c && !p.fell && p.spot !== 'net front' && !(S && Plays.PLAYS[S.k].ends.some(r => S.men[r] === p) && T.sk.length > 4)); if (!L.length) return null;
    const me = X.me(c), side = p => p.role === 'last man' && W.back ? W.e : sgn(X.me(p).x - me.x) || 1, at = p => clamp(me.x + side(p) * ICE.BESIDE, -22, 22); // his place is on the side he comes from: across the ice he would have to go right past him, with nobody back meanwhile
    const far = p => { const l = X.me(p); return hyp(l.x + l.vx * 0.3 - at(p), l.y + l.vy * 0.3 - ICE.HIGH) - (p.role === 'last man' ? 12 : 0) + (p.spot === 'bumper' ? 18 : 0); }, p = L.reduce((a, b) => far(b) < far(a) ? b : a); W.e = side(p); W.back = [at(p), ICE.HIGH, 'last man']; return p;
  },

  // Take the spot, but drift around it to be a real passing option.
  // nobody waits in the crease (CREASE, engine units from the middle of the goal line): he takes the goalie's eyes from in front of it, or waits at the far post
  support(X, p, z, urg, loose, lead) {
    const { M, T, d } = X, pk = M.puck, me = X.me(p); let [x, y, role] = z;
    if (loose) {
      const net = role === 'net front', r = (net ? 3 : loose) * (1 - 0.4 * X.slack), ax = pk.x, ay = pk.y; let best = -1e9, bx = x, by = y;
      for (const D of RING) {
        const q = r * D.out, cx = x + D.cos * q, cy = y + D.sin * q;
        if (board(cx, cy).d < 2.5) continue; if (X.py > 25.3 && y > 26 && cy < 27.5) continue; if (hyp(cx, 89 - cy) < CREASE) continue;
        let sep = 99; for (const o of X.O.sk) { const l = X.me(o); sep = Math.min(sep, hyp(l.x + l.vx * 0.3 - cx, l.y + l.vy * 0.3 - cy)); }
        let v = lane(M, T, ax, ay, cx * d, cy * d, 65) * 1.1 + Math.min(sep, 13) * 0.055 - q * 0.028 - hyp(cx - me.x, cy - me.y) * 0.006;
        if (y > 26) v += xg(cx, cy) * 1.6;
        if (p.lastC && hyp(cx - p.lastC[0], cy - p.lastC[1]) < 3) v += 0.12;
        if (v > best) { best = v; bx = cx; by = cy; }
      }
      p.lastC = [bx, by]; x = bx; y = by;
    }
    const far = hyp(me.x - x, me.y - y); this.go(X, p, x, y, clamp(urg * (far > 14 || role === 'net front' ? 1.15 : 0.9) * (0.94 + 0.12 * (p.a.chem === undefined ? 0.5 : p.a.chem)), 0, 1), role); // linemates who know each other get there sooner
  },

  chase(X, p) {
    const pk = X.M.puck, P = pk.pass, me = X.me(p); let [t, x, y] = p.rt || [0, pk.x, pk.y];
    if (X.T.offs && y * X.d > 25) { this.go(X, p, me.x, 20, 1, 'tag up'); return; }
    if (hyp(pk.vx, pk.vy) < 22 && hyp(pk.x - p.x, pk.y - p.y) < 12) { x = pk.x + pk.vx * 0.2; y = pk.y + pk.vy * 0.2; }
    if (p.react > 0 && X.O.sent && X.M.t - pk.sentT < 0.3) return; // they have just put it in behind him: he has to see it and turn first, as everybody does
    p.react = 0; p.tx = x; p.ty = y; p.urg = 1; p.role = P && P.to === p ? 'receiving' : 'puck race'; p.slot = p.role;
    p.thru = !(P && P.to === p) || t < 0.5; if (p.one && P && P.to === p) { p.tx = p.x + p.one.ox; p.ty = p.y + p.one.oy; p.thru = false; p.urg = 0.9; return; } if (P && P.to === p && t > 0.35 && hyp(x - p.x, y - p.y) < 4) p.urg = 0.5;
  },

  // How far he can skate straight at the net before one of them can be in the way, in feet. 99: nobody gets there, they are all beaten.
  room(X, c) {
    const me = X.me(c), d = X.d, L = hyp(me.x, 81 - me.y) || 1, ux = -me.x / L, uy = (81 - me.y) / L, end = L - 9, line = [], S = []; let v = clamp(me.vx * ux + me.vy * uy, 6, 23), q = 0;
    for (let i = 0; i < 45 && q < end; i++) { line.push([(me.x + ux * q) * d, (me.y + uy * q) * d, 0]); S.push(q); v = Math.min(23, v + 1.2); q += v * 0.1; }
    let r = 99; if (line.length) for (const o of X.O.sk) { const l = X.me(o); if (l.y < me.y - 1.5) continue; const i = Math.round(reach(o, line)[0] * 10); if (i < S.length) r = Math.min(r, S[i]);
      const [k, w] = segNear(me.x, me.y, 0, 86, l.x, l.y); if (k > 0.05 && w < 5) r = Math.min(r, Math.max(0, k * L - 4)); } // and a body in front of the net is in the way, however little time he has
    return r;
  },

  // Nobody close in front of him, on the way to their net?
  clear(X, c) {
    const me = X.me(c), L = hyp(me.x, 89 - me.y) || 1;
    for (const o of X.O.sk) { const l = X.me(o), dx = l.x + l.vx * 0.2 - me.x - me.vx * 0.2, dy = l.y + l.vy * 0.2 - me.y - me.vy * 0.2, q = hyp(dx, dy) || 1; if (q < 8 || q < 17 && (dy * (89 - me.y) - dx * me.x) / (q * L) > 0.75) return false; }
    return true;
  },

  // Going that way at that speed (wx, wy), does somebody run into him? 0: no. 1: a big hit, right now. Everybody near is taken to come straight at him.
  bump(X, c, foes, wx, wy) {
    const me = X.me(c); let worst = 0;
    for (const o of foes) {
      const l = X.me(o); let x = me.x, y = me.y, vx = me.vx, vy = me.vy, ox = l.x, oy = l.y, ux = l.vx, uy = l.vy;
      for (let i = 1; i <= 9; i++) {
        let ax = wx - vx, ay = wy - vy, k = Math.min(1, 2.4 / (hyp(ax, ay) || 1)); vx += ax * k; vy += ay * k; x += vx * 0.1; y += vy * 0.1;
        let dx = x + vx * 0.15 - ox, dy = y + vy * 0.15 - oy, q = hyp(dx, dy) || 1; ax = dx / q * 23 - ux; ay = dy / q * 23 - uy; k = Math.min(1, 2 / (hyp(ax, ay) || 1)); ux += ax * k; uy += ay * k; ox += ux * 0.1; oy += uy * 0.1;
        dx = x - ox; dy = y - oy; q = hyp(dx, dy) || 1; if (q > 3.4) continue;
        const rv = ((ux - vx) * dx + (uy - vy) * dy) / q; worst = Math.max(worst, (1.1 - i * 0.1) * clamp((rv - 5) / 9, 0.15, 1)); break;
      }
    }
    return worst;
  },

  // Skate a second and a bit towards (gx, gy) in his head: where he is every tenth of a second, and where he ends up.
  skate(X, c, gx, gy, u, n) {
    const me = X.me(c), d = X.d, v = 24 * u, way = []; let x = me.x, y = me.y, vx = me.vx, vy = me.vy;
    for (let i = 0; i <= n; i++) {
      way.push([x * d, y * d, 0]); const dx = gx - x, dy = gy - y, l = hyp(dx, dy) || 1, w = Math.min(v, l * 2.5), ax = dx / l * w - vx, ay = dy / l * w - vy, a = hyp(ax, ay) || 1, k = Math.min(1, 2.2 / a);
      vx += ax * k; vy += ay * k; x += vx * 0.1; y += vy * 0.1; const b = board(x, y); if (b.d < 1.5) { x += b.nx * (1.5 - b.d); y += b.ny * (1.5 - b.d); }
    }
    return [way, x, y];
  },

  // Open ice ahead: how far in towards the net does he bend? As far as it does not cost him his lead on whoever is behind him: across the front of that man he would only give it away. Returns the x he makes for at y
  bend(X, c, y, most) {
    const me = X.me(c), w = Math.min(Math.abs(me.x), 33), on = clamp(me.x + (me.vy > 6 ? me.vx / me.vy : 0) * (y - me.y), -w, w) /* on the way he is going, but not further out */, in_ = me.x * most, O = X.O.sk.filter(o => { const l = X.me(o); return !o.fell && l.y < me.y + 1 && hyp(l.x - me.x, l.y - me.y) < 30; }); if (!O.length || on * me.x < 0 || Math.abs(on) < Math.abs(in_)) return in_;
    const lead = x => { const [way] = this.skate(X, c, x, y, 1, LEAD); let t = LEAD / 10; for (const o of O) t = Math.min(t, reach(o, way)[0]); return t; }, was = lead(on);
    for (const k of [1, 0.75, 0.5, 0.25]) { const x = lerp(on, in_, k); if (lead(x) >= was - 0.05) return x; }
    return on;
  },

  // What the puck is worth where he ends up, less what it costs if they get to him first.
  foresee(X, c, gx, gy, u) {
    const me = X.me(c), [way, x, y] = this.skate(X, c, gx, gy, u, SEE);
    let P = 1; for (const o of X.O.sk) { const t = reach(o, way)[0] * 10; if (t < SEE) P *= 1 - 0.5 * (1 - t / SEE); }
    const e = [x, y]; return P * (threat(e[0], e[1]) + (e[1] - me.y) * 0.0006) - (1 - P) * (0.03 + (me.y < -25 ? 1.1 : 0.7) * threat(-me.x, -me.y));
  },

  // Which way out? He looks again all the time, but only changes his mind for something clearly better. c.taste is what he feels like
  // this time, so that he does not do the same thing every time in the same place.
  plan(X, c, goals, urg, ox, near, ahead, hold) {
    const M = X.M, me = X.me(c), f = isF(c), ax = Math.abs(me.x), wx = ox * 35, W = []; const add = (k, x, y, u) => { if (!(ahead && y < me.y - 3)) W.push([k, x, y, u]); };
    if (me.y > 25.5 && f) {
      if (me.y > 84) { add('behind the net', -ox * 12, 95, 0.62); add('up the wall', wx, 60, 0.6); add('walk out', ox * 9, 80, 0.8); }
      else if (ax > 14) { add('cut inside', ox * 5, me.y > 50 ? 72 : 66, 0.88); if (me.y > 50) { add('cycle back', wx, me.y - 26, 0.62); add('down low', ox * 27, 91, 0.72); } else { add('pull up', wx, Math.max(33, me.y - 14), 0.55); add('wide', ox * 33, 74, 0.86); } }
      else { add('drive', ox * 3, 78, 0.9); add('kick wide', ox * 30, 74, 0.82); add('other side', -ox * 28, 72, 0.82); add('delay', ox * 16, me.y - 9, 0.5); }
    } else if (me.y > 25.5) { add('walk the line', -ox * 12, 36, 0.55); add('drag back', ox * 20, 33, 0.5); }
    else if (!hold) {
      if (me.y > -78 && me.y < 18) { if (!f && near < 21) add('regroup', -ox * 9, Math.max(-86, me.y - 24), 0.92); if (f && me.y > -40 && near < 16) add('turn back', ox * 30, me.y - 16, 0.72); }
      if (me.y > -40) { add('to the middle', ox * 2, me.y + 24, 0.95); add('to the wall', ox * 34, me.y + 24, 0.95); }
    }
    if (!c.taste || c.taste.t !== c.gotT) c.taste = { t: c.gotT, a: M.rand(), b: 1 + Math.floor(M.rand() * 5) };
    let bv = -1e9, best = null, now = -1e9; const was = c.plan;
    for (const g of goals) bv = Math.max(bv, this.foresee(X, c, g[0], g[1], urg) + g[2] * 0.0008); bv += 0.004; if (was && !was.g) now = bv;
    W.forEach(([k, x, y, u], i) => { const v = this.foresee(X, c, x, y, u) + TASTE * ((c.taste.a + i * c.taste.b * 0.37) % 1 - 0.5); if (was && was.k === k) { if (hyp(was.g[0] - me.x, was.g[1] - me.y) > 5 && !(ahead && was.g[1] < me.y - 3)) now = this.foresee(X, c, was.g[0], was.g[1], u); } if (v > bv) { bv = v; best = [k, x, y, u]; } });
    if (was && now > -1e9 && bv < now + (M.t - was.t < 0.5 ? 0.02 : 0.008)) return;
    c.plan = best ? { k: best[0], g: [best[1], best[2]], u: best[3], t: M.t } : { k: '', g: null, u: 0, t: M.t };
  },

  // Skating with the puck: look at 18 headings, take the one that gains most and risks least.
  carry(X, c) {
    const { M, T, d, s } = X, me = X.me(c), O = X.O.sk, f = isF(c), held = M.t - c.gotT, sp = hyp(me.vx, me.vy);
    let near = 99; for (const o of O) { const l = X.me(o); near = Math.min(near, hyp(l.x - me.x, l.y - me.y)); }
    let goals, urg = 1; const ox = Math.abs(me.x) > 6 ? sgn(me.x) : s, waiting = T.sk.some(p => p !== c && X.me(p).y > 25), out = me.y < 24.5 || waiting && !T.wasIn; // out: the puck is still outside, although he may have slid over the line himself
    if (me.y < -25) { goals = [[ox * 24, 5, 0], [0, 0, -4], [-ox * 24, 0, -9]]; if (me.y < -80 && near > 28) urg = 0.55; else if (near > 34) urg = 0.8; }
    else if (out) {
      if (T.offs || (waiting && me.y > 8)) { goals = [[-ox * 24, me.y - 9, 0], [ox * 34, me.y - 11, 1]]; urg = 0.75; }
      else goals = [[ox * 31, 60, 0], [ox * 8, 60, -3], [-ox * 20, 60, -8]];
    } else if (f) {
      if (T.entryT < 2.2 && me.y < 66) goals = me.vx * ox < -1 ? [[ox * 4, 78, 0], [-ox * 16, 74, -3], [ox * 32, 70, -6]] /* he has cut inside and goes on that way */ : [[ox * 32, 70, 0], [ox * 6, 78, -4]];
      else if (me.y > 74) goals = [[ox * 32, 58, -4], [ox * 8, 80, 1], [-ox * 13, 95, -2], [ox * 24, 93, -6]];
      else goals = [[ox * 33, 78, 0], [ox * 5, 74, -4], [ox * 31, 56, -2]];
      urg = T.entryT < 2.2 && me.y < 58 && sp > 18 ? 0.98 : 0.9; // whoever comes in with speed keeps it as far as the circles
    } else { goals = me.y > 48 ? [[ox * 10, 70, 0], [ox * 20, 32, -6]] : [[-ox * 5, 37, 0], [ox * 25, 33, -2], [ox * 14, 52, -3]]; urg = near > 14 ? 0.55 : 0.75; }
    const work = T.spot && me.y > 26 && (X.pp || !!T.walk); if (work) { // man up: work the spot, drifting up and down it, no rushing
      const z = T.spot, w = sin(M.t * 1.3 + c.seed); goals = z[3] ? [[z[0], z[1], 0]] : z[2].includes('flank') ? [[z[0] * (0.9 + 0.1 * w), 60 + 9 * w, 0]] : z[2] === 'point' ? [[14 * w, 35, 0]] : [[z[0], z[1], 0]]; urg = T.walk && T.walk.go ? ICE.URG : near < 8 ? 0.8 : 0.45; }
    const calm = !work && this.settled(X, c) && !(c.plan && BOLD.includes(c.plan.k)); c.eyes = null; if ((work || calm) && !M.solo) { let x = 0, y = 0; const L = T.sk.filter(p => p !== c); for (const p of L) { x += me.x - X.me(p).x; y += me.y - X.me(p).y; } let a = atan2(-y, -x) + FORE * (c.a.left ? 1 : -1), q = 99, k = 0; for (const o of O) { if (o.fell) continue; const l = X.me(o), e = hyp(l.x + l.vx * 0.2 - me.x, l.y + l.vy * 0.2 - me.y); if (e < q) { q = e; k = atan2(l.y - me.y, l.x - me.x); } } const w = SHY[2] * clamp((SHY[0] - q) / (SHY[0] - SHY[1]), 0, 1), r = angDiff(a, k), hs = c.a.left ? 1 : -1; if (Math.abs(r) < w) a = k + (w - r * hs < w + r * hs + SHY[3] ? hs : -hs) * w; c.eyes = [(me.x + cos(a) * 30) * d, (me.y + sin(a) * 30) * d]; } // his chest to his mates, see move() in the engine. With a checker near, only as far as his body is still between that man and the puck
    // Clear path: nobody can get between him and the net any more. Then there is only one place to go. With open ice in front of him
    // but somebody still back, he takes that ice, straight up the middle or, with somebody behind him, on his side (bend()), and only decides what to do when he meets the man.
    const may = !T.offs && !(waiting && out), legal = may && me.y > -30 && me.y < 80, room = may && me.y > -50 && me.y < 80 ? this.room(X, c) : 0, open = legal && room > 98, drive = !open && !work && me.y > -12 && me.y < 72 && room > (c.driving ? 12 : 17); c.driving = open || drive;
    c.alone = open; c.ice = (me.y < 25 || T.entryT < 2.2 && me.y < 58) && (open || drive || me.y <= -12 && room > (c.ice ? 12 : 17)); // open ice before him on a rush, from his own zone to their circles: then the puck slows him less, see laden() in the engine
    if (open) { c.eyes = null; // straighten out towards the slot, then cut across the goalie to the forehand
      const hand = c.a.left ? -1 : 1, near2 = me.y > 62; goals = [[near2 ? hand * -4 : this.bend(X, c, 74, 0.25), near2 ? 82 : 74, 0]]; urg = me.y > 58 ? 0.86 : 1;
    } else if (drive) { const y = Math.min(80, me.y + 40); goals = [[this.bend(X, c, y, 0.2), y, 0]]; urg = 1; if (calm) c.eyes = null; }
    // No clear path: do what real carriers do with that ice. Each way out is tried in his head first, against where they can get to, and
    // the best one is taken: see plan(). With nobody in front of him he never turns back, unless a teammate has to get onside first.
    let back = false; const ahead = legal && !waiting && this.clear(X, c);
    if (open || work || drive) c.plan = null;
    else {
      if (ahead) { const on = goals.filter(g => g[1] > me.y - 3); if (on.length) goals = on; }
      this.plan(X, c, goals, urg, ox, near, ahead, T.offs || waiting);
      if (c.plan.g) { goals = [[c.plan.g[0], c.plan.g[1], 0]]; urg = c.plan.u; back = c.plan.g[1] < me.y - 3; }
      else if (me.y < -72) urg = Math.min(urg, 0.62); else if (me.y < -25 && !c.ice) urg = Math.min(urg, 0.9);
    }
    const stiff = c.plan && c.plan.g ? 0.35 : 1; // on a decided route he is willing to turn hard
    const wary = HURT * (T.person ? 1 : T.bite * T.bite) * (1 - OWN.WARY * (c.a.own || 0)); // the computer's carriers see a hit coming less well on the easier levels
    let best = -1e9, ba = null; const foes = O.filter(o => { const l = X.me(o); return o.stun <= 0 && hyp(l.x - me.x, l.y - me.y) < 26; });
    const v = 24 * urg, look = 0.75, on = sp > 6 ? atan2(me.vy, me.vx) : 0; // on: the way he is going
    for (const W of WAYS) {
      const a = W.a, wx = W.cos * v, wy = W.sin * v, nx = me.x + me.vx * 0.3 + wx * (look - 0.25), ny = me.y + me.vy * 0.3 + wy * (look - 0.25);
      const b = board(nx, ny).d; if (b < 0.5) continue; if (Math.abs(nx) < 5 && ny > 85 && ny < 95) continue; if (Math.abs(nx) < 6 && ny < -84 && ny > -95) continue;
      let q = -1e9; for (const g of goals) q = Math.max(q, g[2] - hyp(nx - g[0], ny - g[1]) * 0.42);
      for (const o of O) { const l = X.me(o), ex = l.x + l.vx * 0.4, ey = l.y + l.vy * 0.4, dd = hyp(ex - nx, ey - ny), path = segNear(me.x, me.y, nx, ny, ex, ey)[1]; if (dd < 14 && !(c.driving && l.y < me.y - 1)) q -= ((14 - dd) / 14) * ((14 - dd) / 14) * 13; if (path < 5) q -= (5 - path) * 1.5; }
      if (b < 5) q -= (5 - b) * 0.7;
      if (foes.length) q -= this.bump(X, c, foes, wx, wy) * wary;
      if (!out && me.y > 25.5 && ny < 31) q -= 6 + (31 - ny) * 1.6 + (ny < 26.5 ? 12 : 0); if (out && (T.offs || waiting) && ny > 23) q -= 14;
      if (me.y > -25 && ny < me.y - 4 && me.y < 25 && !back) q -= 2;
      if (sp > 6) q -= Math.abs(angDiff(a, on)) * 1.5 * stiff; if (c.carryA !== null && c.carryA !== undefined) q -= Math.abs(angDiff(a, c.carryA)) * 0.7 * stiff;
      if (q > best) { best = q; ba = a; }
    }
    if (ba === null) ba = atan2(-me.y, -me.x);
    if (c.carryA !== null && c.carryA !== undefined) ba = c.carryA + clamp(angDiff(ba, c.carryA), -0.55, 0.55); // steer, don't snap
    c.carryA = ba; c.tx = c.x + cos(ba) * 18 * d; c.ty = c.y + sin(ba) * 18 * d; c.thru = true; c.urg = near < 6 ? Math.max(urg, 0.85) : urg; c.role = 'puck: ' + (open ? 'clear path' : drive ? 'up the middle' : c.plan && c.plan.k || 'carry'); c.slot = 'puck carrier';
  },

  // ================= without the puck =================
  defend(X, first) {
    const { M, T, px, py, s, O } = X, pk = M.puck, c = pk.c, carried = c && c.team !== T.id;
    const F = T.sk.filter(isF), D = T.sk.filter(p => !isF(p));
    if (!carried && !(pk.pass && pk.pass.to) && (X.up < 0 && py > 5 ? first.rt[0] < O.ct - 0.15 : T.ct < O.ct + (X.three && py < -25 && py > -TRIO.TOP ? TRIO.RACE : X.push === 2 ? py > -25 ? 0.9 : 0.7 : X.push ? 0.55 : py > -25 ? 0.3 : 0.5))) { this.chase(X, first); first.busy = true; } else first.busy = false;
    const free = T.sk.filter(p => !(p === first && first.busy)), fF = free.filter(isF), fD = free.filter(p => !isF(p));
    if (X.three && py < -25) this.trio(X, free, first.busy ? first : null);
    else if (X.up < 0 && py < -25) this.box(X, free, first.busy ? first : null);
    else if (py < -25) this.dzone(X, free, first.busy ? first : null);
    else if (X.up < 0) this.wait(X, fF, fD, first.busy ? first : null);
    else if (py > 27 && !(O.sk.some(p => p === c && X.me(p).vy < -17) && py < 45)) this.forecheck(X, fF, fD, first.busy ? first : null);
    else this.neutral(X, fF, fD, first.busy ? first : null);
    if (carried) { this.second(X, c); this.only(X, c); }
  },
  // One man left between somebody who comes up the ice and the net, as a rule in overtime: he stays in his way, a little to the side of the mate who could get the pass, and backs off with him until they are close to the net.
  // For a rush only: once they are set, everybody has a man (dzone()). Not a man short (wait(), box())
  only(X, c) {
    const { M, T, O } = X, me = X.me, l = me(c), dn = hyp(l.x, l.y + 89); if (c.pos === 'G' || X.up < 0 || M.solo || l.vy > -8 || l.y > LAST.FROM || l.y < -25 && O.entryT > CLOSE.SET) return;
    const L = T.sk.filter(p => !p.fell && !p.sub && hyp(me(p).x, me(p).y + 89) < dn - 1), p = L[0]; if (L.length !== 1 || p.role === 'step up') return;
    const q = me(p); if (Math.abs(l.x) > LAST.WIDE && segNear(l.x, l.y, 0, -89, q.x, q.y)[1] > LAST.OFF) return; if (hyp(q.x - l.x, q.y - l.y) < 6 || dn < LAST.MEET) { this.pressure(X, p, true, 'last man'); return; }
    const mate = O.sk.filter(o => o !== c && !o.fell && me(o).y < l.y + 15).sort((a, b) => me(a).y - me(b).y)[0], lean = mate ? clamp((me(mate).x - l.x) * 0.2, -LAST.LEAN, LAST.LEAN) : 0;
    const go = 0.4 + hyp(l.vx, l.vy) / 52, gap = clamp((dn - 26) * 0.32, 2, 14), x = l.x + l.vx * 0.6 - l.x / dn * gap + lean, y = Math.max(-80, l.y + l.vy * go + (-89 - l.y) / dn * gap); // so far ahead, as move() slows down towards a spot
    const late = Math.abs(q.x - x) > 6; p.react = 0; this.go(X, p, x, Math.min(y, q.y + 2), late ? 1 : 0.98, 'last man'); p.thru = late; /* first into the lane, without slowing down for it; then he may skate backwards */ p.mark = true; p.look = [c.x, c.y];
  },

  // He has had the puck for a while and nobody has got it off him: now a second man leaves his own and comes too. The nearest one goes right at him, the second gets in front of him, where he is about
  // to be: between the two he has nowhere to go (JAM in the engine). Whoever he leaves is free for as long as that lasts, and a pass to him is the way out. Short of men they wait longer
  second(X, c) {
    const { M, T } = X, me = X.me, was = X.also, held = M.t - c.gotT - (X.up < 0 ? SHORT : 0); if (held < HOLD || c.pos === 'G' || M.solo) return;
    const l = me(c), S = T.sk.filter(p => !p.fell && !(p.stun > 0)).map(p => [hyp(me(p).x - l.x, me(p).y - l.y), p]).sort((a, b) => a[0] - b[0]); if (S.length < 3) return;
    if (X.three && X.py < -25) { if (l.y < -TRIO.HELD && T.press && !T.press.fell) this.shut(X, T.press, c, 0); return; } // three do not leave the front of the net to him because he waits
    const go = [S[0][1]], may = p => l.y <= -60 || T.sk.some(q => q !== p && !go.includes(q) && !q.fell && me(q).y < l.y + 2); // somebody stays home
    this.shut(X, go[0], c, 0); let b = 14 + (held - HOLD) * WIDER, two = null;
    for (const [d, p] of S) { if (go.includes(p) || !may(p)) continue; const q = d - (p === was ? 5 : 0); if (q < b) { b = q; two = p; } }
    if (!two) return; T.also = two; go.push(two); this.shut(X, two, c, 1);
    if (held > THIRD && X.up >= 0) for (const [d, p] of S) if (!go.includes(p) && d < 12 && may(p)) { this.shut(X, p, c, 1); break; }
  },
  // They have dumped it in: after it, all of them at once, without waiting to see who gets it. The forward who can be there soonest goes for the puck (a defenceman only when he is much sooner), or, if one of them will have it well before him,
  // for the place where that man picks it up, not after the puck round the boards: he is on him when he turns. The others go by that place too
  follow(X) {
    const { T, O, d } = X, F = T.sk.filter(isF), D = T.sk.filter(p => !isF(p)), min = q => F.reduce((a, b) => q(b) + (b.sub || b.fell ? 9 : 0) - (b === T.press ? 0.2 : 0) < q(a) + (a.sub || a.fell ? 9 : 0) - (a === T.press ? 0.2 : 0) ? b : a);
    let f = min(p => p.rt[0]), [t, x, y] = f.rt; if (D.includes(T.chaser) && T.ct < Math.min(t - BEHIND, O.ct) && !T.chaser.fell && !T.chaser.sub) [t, x, y] = (f = T.chaser).rt; /* it comes round to a defenceman */ const race = t < O.ct + BEHIND; if (!race) { [t, x, y] = O.chaser.rt; f = min(p => hyp(p.x + p.vx * 0.4 - x, p.y + p.vy * 0.4 - y) / 25); }
    T.press = f; f.busy = true; f.react = 0; if (race) this.chase(X, f); else { this.go(X, f, x * d, y * d, 1, 'F1 forecheck', true); f.thru = true; }
    const { px, py, s } = X; X.px = x * d; X.py = Math.max(y * d, 30); if (Math.abs(X.px) > 5) X.s = sgn(X.px); X.after = true; this.forecheck(X, F.filter(p => p !== f), D.filter(p => p !== f), f); X.px = px; X.py = py; X.s = s;
  },
  // straight at the place where he will be when he gets there; ahead: rather in front of him than behind
  shut(X, p, c, ahead) {
    const l = X.me(c), q = X.me(p), d = hyp(l.x - q.x, l.y - q.y), t = clamp(d / 25, 0, 1) + (ahead && d > 5 ? 0.15 : 0), sp = hyp(l.vx, l.vy), wx = c.tx * X.d - l.x, wy = c.ty * X.d - l.y, w = hyp(wx, wy) || 1, k = 0.55 * clamp(t / 0.5, 0, 1); // k: by the way he is about to turn, not only by the way he is going, or a man who skates in circles is never caught
    p.react = 0; p.slot = null; p.mark = false; this.go(X, p, l.x + lerp(l.vx, wx / w * sp, k) * t, l.y + lerp(l.vy, wy / w * sp, k) * t, 1, ahead ? 'second man' : 'on him', true); p.thru = true; if (d < 5) p.urg = clamp((sp + STAY) / 27, 0.5, 1); /* there he goes along with him, not past him */ p.look = [X.M.puck.x, X.M.puck.y];
  },

  // angle the carrier: skate to where he will be, from the goal side. At a man who has the puck in the slot, or is getting it there, he goes all the way and at once, off the mark like a sprinter (p.jump, JUMP in the engine):
  // whoever is 11 ft off when the puck gets there, as the nearest man mostly is, was still on his way when the shot went. At a loose puck in there as well, which one of them is about to have, but not at a shot on its way; not a man short (the box stays as it is) nor on a breakaway
  pressure(X, p, tight, role) {
    const pk = X.M.puck, c = pk.c || (pk.pass && pk.pass.to) || pk, me = X.me(p), d = X.d;
    const cx = c.x * d, cy = c.y * d, vx = (c.vx || 0) * d, vy = (c.vy || 0) * d, dist = hyp(cx - me.x, cy - me.y), t = clamp(dist / 34, 0, 0.9);
    let x = cx + vx * t, y = cy + vy * t; const nx = -x, ny = -89 - y, l = hyp(nx, ny) || 1, goalSide = ((me.x - cx) * (0 - cx) + (me.y - cy) * (-89 - cy)) / l > 1.5, off = Math.min(l * 0.6, !goalSide && cy < 20 ? clamp(dist * 0.6, 4, 13) : tight ? clamp(dist * 0.22, 0.6, 4) : clamp(dist * 0.4, 3, 8));
    x += nx / l * off; y += ny / l * off; const slot = tight && !(c === pk && pk.shot) && X.up >= 0 && !X.M.solo && dist < CLOSE.FROM && cy < CLOSE.TOP && cy > -86 && Math.abs(cx) < CLOSE.WIDE; if (slot) { p.react = Math.min(p.react, Math.max(0, CLOSE.SEES * (SLOW * X.T.slack + TIRED.LATE * heavy(p)))); p.jump = true; }
    this.go(X, p, x, y, 1, role || 'pressure'); p.thru = tight && dist < 9 || slot;
  },

  // Blend a zone spot with the opponent standing in it. Goal side, stick in the lane.
  cover(X, p, z, k, taken, urg) {
    const { px, py, O, M } = X; let [x, y, role] = z, best = null, bd = role === 'front' ? 10 : k > 0.5 ? 15 : 12;
    for (const o of O.sk) { if (o === M.puck.c || taken.has(o)) continue; const l = X.me(o), q = hyp(l.x - x, l.y - y) - xg(-l.x, -l.y) * 12; if (q < bd) { bd = q; best = o; } }
    if (best) {
      taken.add(best); const l = X.me(best), gx = -l.x, gy = -89 - l.y, gl = hyp(gx, gy) || 1, hx = px - l.x, hy = py - l.y, hl = hyp(hx, hy) || 1, off = Math.min(3, gl * 0.3);
      const mx = l.x + l.vx * 0.25 + gx / gl * off + hx / hl * 1.8, my = l.y + l.vy * 0.25 + gy / gl * off + hy / hl * 1.8; k = Math.min(0.9, k * (1 - 0.6 * LOOSE * X.slack)); x = lerp(x, mx, k); y = lerp(y, my, k); if (role === 'front') { x = clamp(x, -9, 9); y = Math.min(y, -74); }
    }
    const me = X.me(p), far = hyp(me.x - x, me.y - y); this.go(X, p, x, y, far > 18 ? 1 : far > 7 ? 0.9 : 0.75, role);
  },

  // Take a man: stand between him and the net with the stick in the passing lane. Tight in front of the net, looser the further out he
  // is, so nobody gets dragged away from the house by a man who cannot hurt from where he is.
  mark(X, p, o, z) {
    const { px, py } = X, l = X.me(o), gx = -l.x, gy = -89 - l.y, gl = hyp(gx, gy) || 1, hx = px - l.x, hy = py - l.y, hl = hyp(hx, hy) || 1, off = Math.min(3.2, gl * 0.3) * (1 + OFF * X.slack), lead = 0.3 * (1 - 0.6 * X.slack);
    const k = Math.min(0.9, clamp(1.12 - (gl - 16) / (X.push === 0 ? 30 : X.push === 2 ? 54 : 42), X.push === 0 ? 0.12 : 0.3, 0.88) * (!isF(p) && gl > 34 ? 0.6 : 1) * (1 - LOOSE * X.slack * clamp((gl - 10) / 20, 0, 1))), x = lerp(z[0], l.x + l.vx * lead + gx / gl * off + hx / hl * 1.8, k), y = lerp(z[1], l.y + l.vy * lead + gy / gl * off + hy / hl * 1.8, k);
    const me = X.me(p), far = hyp(me.x - x, me.y - y); p.man = o; this.go(X, p, x, y, far > 11 ? 1 : far > 5 ? 0.92 : 0.78, z[2]); p.mark = k > 0.6;
  },

  // Meet the carrier from the front: back off with him while he has speed and room, close the distance as he gets near the net, then take him.
  meet(X, p) {
    const pk = X.M.puck, c = pk.c, me = X.me(p); if (!c) { this.pressure(X, p, true, 'pressure'); return; }
    const l = X.me(c), gx = -l.x, gy = -89 - l.y, gl = hyp(gx, gy) || 1, dist = hyp(me.x - l.x, me.y - l.y), gap = clamp((gl - 26) * 0.32, 0, 11);
    if (gap < 2.5 || dist < 6 || l.vy > -8) { this.pressure(X, p, true, 'pressure'); return; }
    this.go(X, p, l.x + l.vx * 0.4 + gx / gl * gap, l.y + l.vy * 0.4 + gy / gl * gap, 1, 'gap'); p.mark = true;
  },

  // Own zone: box plus one. Strong-side D and the center work low, wingers have the points, weak-side D owns the net front.
  dzone(X, free, busy) {
    const { M, T, px, py, s, O } = X, me = X.me;
    const sD = s < 0 ? 'LD' : 'RD', wD = s < 0 ? 'RD' : 'LD', sW = s < 0 ? 'LW' : 'RW', wW = s < 0 ? 'RW' : 'LW';
    const low = py < -68, high = py > -44, mid = Math.abs(px) < 16; let cand, spots;
    if (low) { cand = [sD, 'C', wD]; spots = { [sD]: [lerp(px, 0, 0.4), lerp(py, -78, 0.6), 'low support'], C: [s * 9, -74, 'low support'], [wD]: [-s * 3.5, -81, 'front'], [sW]: [s * 21, -52, 'strong point'], [wW]: [-s * 6, -61, 'slot'] }; }
    else if (high) { cand = [sW, mid ? wW : 'C']; spots = { [sD]: [s * 7, -78, 'front'], C: [s * 3, -62, 'slot'], [wD]: [-s * 6, -79, 'front'], [sW]: [lerp(px, 0, 0.2), py - 12, 'block'], [wW]: [-s * 15, -50, 'weak point'] }; }
    else if (mid) { cand = ['C', sD, sW, wW]; spots = { [sD]: [s * 5, -79, 'front'], C: [px * 0.5, -70, 'slot'], [wD]: [-s * 6, -79, 'front'], [sW]: [s * 13, -56, 'slot'], [wW]: [-s * 12, -57, 'slot'] }; }
    else { cand = [sW, sD, 'C']; spots = { [sD]: [s * 14, -77, 'low support'], C: [s * 9, -65, 'slot'], [wD]: [-s * 3.5, -81, 'front'], [sW]: [s * 26, -48, 'strong point'], [wW]: [-s * 7, -56, 'slot'] }; }
    // Who takes the man with the puck: normally the nearest of those whose job it is. In front of the net, and while they are still coming in
    // on a rush, it is whoever stands between him and the net, spot or no spot: the closest one steps out to him and the others shift behind.
    // With a pass on its way it is the man it is going to who counts.
    const to = M.puck.pass && M.puck.pass.to, [cx, cy] = to ? [me(to).x, me(to).y] : [px, py], dn = hyp(cx, cy + 89), hot = cy > -86 && (dn < 44 && Math.abs(cx) < 24 || O.entryT < 2.6), inner = l => hyp(l.x, l.y + 89) < dn - 1; let pr = null;
    if (!busy) {
      let b = 1e9; for (const p of free) { const i = cand.indexOf(p.pos), l = me(p), d = hyp(l.x - cx, l.y - cy); let q = hot ? d + (inner(l) ? 0 : 5 + Math.min(d, 14) * 0.6) + (i < 0 ? 2 : 0) : d + (i < 0 ? 13 : i * 2.5) + (l.y > cy + 3 ? 5 : 0); if (T.press === p) q -= 4; if (q < b) { b = q; pr = p; } }
      T.press = pr; const step = hot && inner(me(pr)); if (step && O.entryT < CLOSE.SET) this.meet(X, pr); /* backing off in front of him is for a rush: once they are set, whoever is between him and the net goes at him */ else { const near = hyp(me(pr).x - cx, me(pr).y - cy); if (X.push === 0 && high && near > 6 && !step) { const gx = -cx, gy = -89 - cy, g = hyp(gx, gy) || 1; this.go(X, pr, cx + gx / g * 11, cy + gy / g * 11, 0.95, 'block'); } /* in the lane, not out at the point */ else this.pressure(X, pr, step || X.push === 2 || !(high && Math.abs(px) < 30) || near < 9, high && X.push < 2 && !step ? 'block' : 'pressure'); if (X.push === 2) { pr.hunt = true; if (T.play === 2) T.hunt = true; } }
    }
    // right in front of the net one is not enough: the next nearest comes at him as well, from the side he is on. Anywhere else in the slot the next one comes while the first is still on his way, rather one who is between him and the net
    let aid = null; if (pr && Math.abs(cx) < 14 && cy > -86 && dn < 24) { let b = 13; for (const p of free) { if (p === pr) continue; const l = me(p), d = hyp(l.x - cx, l.y - cy); if (d < b) { b = d; aid = p; } } }
    if (!aid && pr && !M.puck.shot && Math.abs(cx) < 18 && cy > -86 && cy < -50 && hyp(me(pr).x - cx, me(pr).y - cy) > CLOSE.FAR) { let b = CLOSE.HELP; for (const p of free) { if (p === pr || p.fell || p.stun > 0 || p.sub) continue; const l = me(p), d = hyp(l.x - cx, l.y - cy) + (inner(l) ? 0 : 5); if (d < b) { b = d; aid = p; } } }
    if (aid) this.pressure(X, aid, true, 'pressure');
    const rest = free.filter(p => p !== pr && p !== aid), gone = pr || busy, Z = Object.assign({}, spots);
    if (gone) { // someone fills in for the man who left his spot, the least important one stays empty
      const own = Z[gone.pos]; delete Z[gone.pos];
      if (own && gone.pos === wD) { const f = rest.find(p => p.pos === sD) ? sD : 'C'; Z[f] = [-s * 3.5, -81, 'front']; }
      if (gone.pos === 'C' && low) Z[sD] = [s * 6, -79, 'front'];
    }
    // Everybody else has a man. Who takes whom: near to him and near to the man's own spot, defencemen low, wingers high, and the most dangerous first
    const tgt = M.puck.c || (M.puck.pass && M.puck.pass.to), men = O.sk.filter(o => o !== tgt), spot = p => Z[p.pos] || spots[p.pos] || [0, -72, 'slot']; while (men.length < rest.length) men.push(null);
    const a = assign(rest, men, (p, o) => { if (!o) return 16; const l = me(p), m = me(o), z = spot(p); return hyp(l.x - m.x, l.y - m.y) * 0.6 + hyp(z[0] - m.x, z[1] - m.y) * 0.6 - xg(-m.x, -m.y) * 60 - (p.man === o ? 6 : 0) + (!isF(p) && m.y > -50 ? 20 : 0) + (side(p) && isF(p) && m.y < -74 ? 7 : 0); });
    rest.forEach((p, i) => { const o = men[a[i]]; if (o) this.mark(X, p, o, spot(p)); else { const z = spot(p); p.man = null; this.go(X, p, z[0], z[1], 0.85, z[2]); } });
  },

  // A man down: a tight box in front of the net, a triangle with three against four (three against five: trio()). Sticks in the lanes, and only the nearest man steps out,
  // hard when the puck is loose or stuck on the boards, otherwise just into the shooting lane. At a man who has come in from the point they go from further off (OUT).
  box(X, free, busy) {
    const { M, px, py, s } = X, me = X.me, taken = new Set(), F = free.filter(isF), D = free.filter(p => !isF(p)), low = py < -72, high = py > -48;
    const fs = F.length + (busy && isF(busy) ? 1 : 0) > 1 ? [[s * (high ? 8 : 11) + px * 0.14, low ? -65 : high ? -55 : -60, 'high'], [-s * 7 + px * 0.1, low ? -69 : -59, 'high']] : [[px * 0.35, -57, 'high']];
    const ds = [[s * (low ? 9 : 7) + px * 0.12, low ? -81 : -76, 'front'], [-s * 3, low ? -80 : -78, 'front']] /* the far one: further over, and the back door closes. 5 until the attack waited open to the net, which takes the puck half a foot nearer to these sticks (round 83) */;
    const dist = (p, z) => { const l = me(p); return hyp(l.x - z[0], l.y - z[1]); }, af = assign(F, fs, dist), ad = assign(D, ds, dist), sp = new Map(); F.forEach((p, i) => sp.set(p, fs[af[i]])); D.forEach((p, i) => sp.set(p, ds[ad[i]]));
    const to = M.puck.pass && M.puck.pass.to, [cx, cy] = to ? [me(to).x, me(to).y] : [px, py], slot = Math.abs(cx) < 15 && cy < -50 && cy > -84; // a pass into the slot: the man it is going to is met there, not looked at
    let st = null; if (!busy) { let b = 1e9; for (const p of free) { const l = me(p), q = dist(p, [cx, cy]) - (X.T.press === p ? 4 : 0) + (slot ? (hyp(l.x, l.y + 89) < hyp(cx, cy + 89) ? 0 : 5) : isF(p) ? (low && Math.abs(px) > 14 ? 9 : 0) : py > -62 ? 14 : 0); if (q < b) { b = q; st = p; } } X.T.press = st; const wall = Math.abs(px) > 31 || py < -86, l = dist(st, [cx, cy]); if ((wall && l < 20) || l < (slot ? 22 : X.O.walk && X.O.walk.on ? ICE.OUT : 10)) this.pressure(X, st, true, 'pressure'); else { const gx = -px, gy = -89 - py, g = hyp(gx, gy) || 1, o = Math.min(8, g * 0.3); this.go(X, st, px + gx / g * o, py + gy / g * o, 0.95, 'block'); } }
    // the man in front of the net: one defenceman stands between him and the puck, a stick's length away
    const nt = X.O.sk.filter(o => o !== M.puck.c && me(o).y < -72 && Math.abs(me(o).x) < 11).sort((a, b) => me(a).y - me(b).y)[0], g = nt && D.filter(p => p !== st).sort((a, b) => hyp(me(a).x - me(nt).x, me(a).y - me(nt).y) - hyp(me(b).x - me(nt).x, me(b).y - me(nt).y))[0];
    if (g) { const q = me(nt), qx = q.x + q.vx * 0.25, qy = q.y + q.vy * 0.25, l = hyp(px - qx, py - qy) || 1, k = Math.min(3.2, l * 0.3); taken.add(nt); this.go(X, g, qx + (px - qx) / l * k, qy + (py - qy) / l * k, 1, 'front'); }
    for (const p of [...D, ...F]) if (p !== st && p !== g) { this.cover(X, p, sp.get(p), isF(p) ? 0.8 : 0.85, taken); p.mark = true; }
  },

  // Three against five: a triangle between the puck and the net. One of them is out at a time, whichever is nearest, no further than the top of the circles (TRIO.TOP): out there he stands in the lane and lets the man come.
  // As soon as the puck is behind him, or a mate is nearer to it, he is back in the triangle. Of the others one is at the net. What they get wrong now and then says slip()
  trio(X, free, busy) {
    const { M, T, px, py, s } = X, me = X.me, taken = new Set(), low = py < -72, dist = (p, x, y) => { const l = me(p); return hyp(l.x - x, l.y - y); }, cap = (p, top) => { const y = this.wrong(M, p, 'bite') ? SLIPS.BITE - top : -top; p.lid = y; if (p.ty * X.d > y) { p.ty = y * X.d; p.thru = false; } }; // p.lid: move() in the engine brakes for it
    const to = M.puck.pass && M.puck.pass.to, [cx, cy] = to ? [me(to).x, me(to).y] : [px, py], slot = Math.abs(cx) < 15 && cy < -50 && cy > -84, wall = Math.abs(px) > 31 || py < -86;
    let st = null; if (!busy) {
      let b = 1e9; const up = free.filter(p => !p.fell); for (const p of up.length ? up : free) { const l = me(p), q = dist(p, cx, cy) - (T.press === p ? TRIO.KEEP : 0) + (slot ? (hyp(l.x, l.y + 89) < hyp(cx, cy + 89) ? 0 : 5) : isF(p) ? (low && Math.abs(px) > 14 ? 9 : 0) : py > -62 ? 14 : 0) + (slot ? 0 : clamp(l.y - cy - 2, 0, 6)); if (q < b) { b = q; st = p; } }
      T.press = st; this.slip(X, st, free);
      if (!this.wrong(M, st, 'both')) {
        const l = dist(st, cx, cy), bite = this.wrong(M, st, 'bite'), lean = this.wrong(M, st, 'lean') ? st.slip.side * SLIPS.LEAN : 0;
        if (l < (wall || slot ? TRIO.AT : TRIO.PRESS) && cy < 6 - TRIO.TOP || bite) this.pressure(X, st, true, 'pressure'); else { const gx = -px, gy = -89 - py, g = hyp(gx, gy) || 1, y0 = py + gy / g * Math.min(8, g * 0.3), y = Math.min(y0, -TRIO.TOP), k = clamp((py - y) / Math.max(1, py + 89), 0, 1); this.go(X, st, px * (1 - k) + lean, y, 0.95, 'block'); }
        if (st.slip) st.slip.on = 0; cap(st, isF(st) ? TRIO.TOP : TRIO.SIDE);
      }
    }
    // the other two: one at the net, and one in the middle in front of him, or both down low while the puck is up at the top
    const R = free.filter(p => p !== st || this.wrong(M, p, 'both')), D = R.filter(p => !isF(p)), Z = [[-s * 3, low ? -80 : -78, 'front'], [s * (low ? 9 : 7) + px * 0.12, low ? -81 : -76, 'front'], [px * 0.35, low ? -65 : -57, 'high']];
    const nt = X.O.sk.filter(o => o !== M.puck.c && me(o).y < -72 && Math.abs(me(o).x) < 11).sort((a, b) => me(a).y - me(b).y)[0], g = nt && D.slice().sort((a, b) => dist(a, me(nt).x, me(nt).y) - dist(b, me(nt).x, me(nt).y))[0];
    if (g) { const q = me(nt), qx = q.x + q.vx * 0.25, qy = q.y + q.vy * 0.25, l = hyp(px - qx, py - qy) || 1, k = Math.min(3.2, l * 0.3); taken.add(nt); this.go(X, g, qx + (px - qx) / l * k, qy + (py - qy) / l * k, 1, 'front'); }
    const L = R.filter(p => p !== g), P = L.some(isF) ? [Z[2], Z[0], Z[1]].slice(0, L.length || 1) : Z.slice(0, Math.max(2, L.length)), a = assign(L, P, (p, z) => dist(p, z[0], z[1]) + (isF(p) === (z[2] === 'high') ? 0 : 12));
    L.forEach((p, i) => { const S = p.slip; if (S && S.on) p.tx -= S.on * X.d; this.cover(X, p, P[a[i]], isF(p) ? 0.8 : 0.85, taken); if (this.wrong(M, p, 'lean')) p.tx += (S.on = S.side * SLIPS.LEAN) * X.d; /* on top of his place, not on top of that again the next time */ cap(p, isF(p) ? TRIO.TOP : TRIO.LOW); p.mark = true; });
    const home = R.length > 0 && R.reduce((a, b) => dist(b, 0, -89) < dist(a, 0, -89) ? b : a); if (home && !free.some(p => dist(p, 0, -89) < TRIO.NET) && !(busy && dist(busy, 0, -89) < TRIO.NET)) this.go(X, home, clamp(me(home).x, -5, 5), -80, 1, 'front', true); /* the others are away, after a loose puck for instance: first of all somebody is there */ if (home) cap(home, TRIO.HOME); if (g && g !== home) cap(g, TRIO.LOW);
  },
  wrong(M, p, k) { return !!p.slip && p.slip.k === k && M.t < p.slip.till; },
  // Nobody is a machine: now and then one of the three gets something a little wrong, more often the less drilled they are, and above all when the puck goes round quickly. It begins with the right idea and he puts it right at once.
  // lean: he goes too far over with the puck, and the way back through the middle is open. bite: he goes out at a man who walks in, a stride too far. both: two of them look at each other, and nobody goes. late: he sees a pass to the other side a moment late
  slip(X, st, free) {
    const { M, T } = X, P = M.puck.pass, W = X.O.walk && X.O.walk.on ? X.O.walk : null, S = T.saw || (T.saw = { pass: -9, quick: 0, walk: -9, t: -9 }); let k = null, q = 0, p = st;
    const top = free.find(isF) || st;
    if (P && P.to && P.by.team !== T.id && P.t0 !== S.pass) {
      S.quick = P.t0 - S.pass < SLIPS.RUSH ? Math.min(3, S.quick + 1) : 0; S.pass = P.t0; q = SLIPS.PASS + SLIPS.QUICK * S.quick; const a = X.me(P.by), b = X.me(P.to), over = Math.abs(b.x - a.x) > 18; k = b.y < -50 && Math.abs(b.x) < 16 ? 'both' : over && M.rand() < 0.5 ? 'late' : Math.abs(b.x) > 14 ? 'lean' : 'late'; if (k === 'lean') p = top; S.side = sgn(b.x);
    } else if (W && W.t !== S.walk && !W.side) { S.walk = W.t; q = SLIPS.WALK + SLIPS.QUICK * S.quick * 0.5; k = 'bite'; }
    if (!k || M.rand() >= q * Math.max(SLIPS.LEAST, 1 + SLIPS.SLACK * X.slack) || M.t - S.t < SLIPS.REST) return;
    const [a, b] = SLIPS.FOR[k], len = lerp(a, b, M.rand()); S.t = M.t; p.slip = { k, t0: M.t, till: M.t + len, side: S.side || 1 }; if (k === 'late') p.react = Math.max(p.react, len);
  },

  // Nobody gets in behind the defencemen: whoever is furthest up the ice, or will be in a moment, has one of them between himself and the net, whatever the puck does. The
  // one nearest to him takes him, a stick's length inside; the other one stays level at least
  behind(X, D, st) { // st: the one in the lane of the man with the puck. He stays there, unless the other one is beaten
    const { M, O } = X, me = X.me, c = M.puck.c, run = O.sk.filter(o => o !== c && !o.fell).map(o => { const l = me(o); return { x: l.x + l.vx * 0.5, y: Math.max(-27, l.y + Math.min(0, l.vy) * 0.9), o }; }).sort((a, b) => a.y - b.y)[0]; if (!run || !D.length) return;
    const L = D.filter(p => !p.fell).sort((a, b) => hyp(me(a).x - run.x, me(a).y - run.y) - hyp(me(b).x - run.x, me(b).y - run.y)); if (st && L.length > 1 && L[0] === st) L.reverse(); L.forEach((p, i) => {
      if (p === st && i && me(L[0]).y < run.y + 2) return;
      const most = run.y - (i ? 3 : 6), y = p.ty * X.d, l = me(p); if (i && y <= most || !i && y <= most && l.y <= most + 3) return; if (p.role === 'step up' && i === 0 && L.length > 1 && me(L[1]).y < run.y) return; p.react = 0;
      this.go(X, p, i ? p.tx * X.d : lerp(p.tx * X.d, run.x * 0.85, l.y > most - 4 ? 0.7 : 0.45), Math.min(y, most), l.y > most ? 1 : 0.9, 'gap'); if (l.y > most) p.thru = true;
    });
  },

  // Somebody comes up the middle: one defenceman gets into his lane and backs off in front of him, the gap getting smaller up to his own blue line. The other one is beside him and a little
  // deeper, for the pass and for whoever gets by. Returns the one in the lane, or null when there is no such rush, or nobody to spare
  stand(X, D) {
    const { M, T } = X, me = X.me, pk = M.puck, q = pk.c || pk.pass && pk.pass.to, was = X.was; if (!q || q.team === T.id || q.pos === 'G' || D.length !== 2 || D.some(p => p.fell)) return null;
    const l = me(q), gap = GAP + GROW * clamp(l.y + 25, 0, 50), wide = LANE + (was ? 5 : 0); if (Math.abs(l.x) > wide || l.vy > 4) return null;
    const go = hyp(l.vx, l.vy) / 26, x = clamp(l.x + l.vx * 0.15, -22, 22), y = l.y - gap, late = p => me(p).y > l.y - 3; if (late(D[0]) && late(D[1])) return null;
    const far = p => Math.abs(me(p).x + me(p).vx * 0.3 - x) + Math.max(0, me(p).y + me(p).vy * 0.3 - y) * 0.7 + (late(p) ? 40 : 0) - (p === was ? 5 : 0), st = far(D[0]) <= far(D[1]) ? D[0] : D[1], o = st === D[0] ? D[1] : D[0], e = Math.abs(me(o).x - x) > 4 ? sgn(me(o).x - x) : side(o) || 1;
    this.go(X, st, clamp(x + l.vx * go, -26, 26), clamp(l.y - clamp(l.y - me(st).y + 4 - Math.abs(me(st).x - x) * CUT, 6, gap) + Math.min(0, l.vy) * go, -74, me(st).y), 0.99, 'in his lane'); st.mark = true; // so far ahead of the place he is to be in: move() slows down towards a spot, and this one moves. First into the lane, even if the gap gets smaller by it, and never up the ice at him: too far back, he lets him come
    st.urg = Math.abs(me(st).x - x) > 5 ? 1 : 0.98; st.look = [q.x, q.y]; // 1: he turns and skates there. Less: he may skate backwards (move() in the engine)
    this.cover(X, o, [clamp(x + e * SIDE, -30, 30), Math.min(y - 5 + Math.min(0, l.vy) * go * 0.7, Math.max(me(o).y, y - 5)), 'beside'], 0.45, new Set()); if (late(o)) o.urg = 0.97;
    return T.lane = st;
  },

  // Between the blue lines: D hold the gap and give up the outside, forwards track back through the middle.
  neutral(X, F, D, busy) {
    const { M, T, px, py, s, O } = X, me = X.me, taken = new Set(), c = M.puck.c, cv = c ? me(c).vy : 0;
    const hard = X.push === 2, soft = X.push === 0, gap = clamp(13 + Math.max(0, py) * 0.75 + (cv < -20 ? 3 : 0), 9, 36) * (hard ? 0.7 : soft ? 1.3 : 1), y1 = clamp(py - gap, -72, 22);
    const sd = [...D].sort((a, b) => Math.abs(me(a).x - px) - Math.abs(me(b).x - px));
    const near = p => { const l = me(p); return p === sd[0] && l.y <= py - 4 && (hard ? hyp(l.x - px, l.y - py) < 23 : Math.abs(px) > 20 && py < -12 && hyp(l.x - px, l.y - py) < 14); }, st = sd.some(near) ? null : this.stand(X, D);
    if (!st) sd.forEach((p, i) => {
      const l = me(p), late = l.y > py - 4; let x = i === 0 ? px * 0.72 : -s * 9, y = i === 0 ? y1 : y1 - 4; if (Math.abs(px) < 9) x = i === 0 ? px + side(p) * 4 : side(p) * 11;
      if (late) { x = lerp(x, 0, 0.4); y = Math.min(y, py - 18); }
      if (near(p)) { this.pressure(X, p, true, 'step up'); return; }
      if (i === 0) this.go(X, p, x, y, late ? 1 : 0.92, 'gap'); else this.cover(X, p, [x, y, 'gap'], 0.45, taken);
    });
    const Z = st ? null : spots('without', 'mid', true, px, py, s);
    if (Z && Z[1].length === D.length) { const ad = assign(sd, Z[1], (p, z) => { const l = me(p); return hyp(l.x - z[0], l.y - z[1]); }); sd.forEach((p, i) => { if (p.role === 'step up') return; const z = Z[1][ad[i]], l = me(p), late = l.y > py - 6; if (late) this.go(X, p, lerp(z[0], 0, 0.3), Math.min(z[1], py - 18), 1, 'gap'); else this.go(X, p, z[0], Math.min(z[1], py - gap * 0.8), 0.95, 'gap'); }); }
    this.behind(X, sd, st);
    const ff = [...F]; let f1 = null;
    if (!busy) { ff.sort((a, b) => { const q = p => { const l = me(p); return hyp(l.x - px, l.y - (py - 5)) - (T.press === p ? 5 : 0); }; return q(a) - q(b); }); f1 = ff.shift(); T.press = f1; if (X.up < 0 && py > 30) this.go(X, f1, px * 0.5, Math.min(py - 16, 46), 0.9, 'contain'); else if (soft && py > -8) this.go(X, f1, px * 0.7, py - 11, 1, 'contain'); /* steers him, and does not get beaten */ else this.pressure(X, f1, true, 'backcheck'); }
    if (hard) { // two men on him, and quick about it
      if (f1) f1.hunt = true; if (busy) busy.hunt = true; if (T.play === 2) T.hunt = true;
      if (c && ff.length > 1 && X.up >= 0) { const f2 = ff[0], l = me(f2); if (hyp(l.x - px, l.y - py) < 26) { ff.shift(); f2.hunt = true; const q = me(c); this.go(X, f2, q.x + q.vx * 0.7, q.y + q.vy * 0.7 - 5, 1, 'F2 press'); f2.thru = hyp(l.x - px, l.y - py) < 9; } }
    }
    // The others come back in lanes of their own, goal side of the puck: one through the middle, one on the far side. Nobody joins the queue behind the carrier.
    const wide = Math.abs(px) > 9, zs = wide ? [[s * 2, py - 19, 'mid lane'], [-s * 20, py - 13, 'weak lane'], [s * 24, py - 24, 'strong lane']] : [[-17, py - 14, 'left lane'], [17, py - 14, 'right lane'], [0, py - 24, 'mid lane']]; for (const z of zs) z[1] += soft ? -9 : hard && X.up === 0 ? 9 : 0;
    const P = pad(zs, Math.max(2, ff.length), s, py), a = assign(ff, ff.length < 3 ? P.slice(0, 2) : P, (p, z) => { const l = me(p); return Math.abs(l.x - z[0]) * 1.6 + Math.abs(l.y - z[1]) * 0.4 + (side(p) && Math.abs(z[0]) > 9 && sgn(z[0]) !== side(p) ? 8 : 0) - (p.slot === z[2] ? 6 : 0); });
    ff.forEach((p, i) => { const z = P[a[i]], l = me(p); if (l.y > py - 4) this.go(X, p, z[0], z[1] - 6, 1, z[2]); else this.cover(X, p, z, 0.5, taken); if (l.y > py) p.urg = 1; });
  },

  // A man down with the puck anywhere but in the own zone. At most one man goes after it, and never deep: he steers them to one side.
  // The next waits at centre ice and the defencemen at their own blue line, where they stand up as the rush comes.
  wait(X, F, D, busy) {
    const { T, px, py, s, O, M } = X, me = X.me, taken = new Set(), c = M.puck.c, cv = c ? me(c).vy : 0, ff = [...F].sort((a, b) => { const q = p => hyp(me(p).x - px, me(p).y - py) - (T.press === p ? 9 : 0); return q(a) - q(b); });
    if (!busy && ff.length) { const f1 = ff.shift(); T.press = f1; const lone = !ff.length, y = py > 25 ? clamp(py - 24, 14, lone ? 24 : 42) : py - (lone ? 16 : 11); if (hyp(me(f1).x - px, me(f1).y - py) < 9 && me(f1).y < py && py < 50) this.pressure(X, f1, true, 'steer'); else this.go(X, f1, px * 0.6, y, me(f1).y > py ? 1 : 0.9, 'steer'); }
    ff.forEach(p => { const z = py > 25 ? [-s * 5, clamp(py - 50, -8, 8), 'centre'] : [-s * 8, py - 17, 'centre']; if (me(p).y > py - 4) this.go(X, p, z[0], z[1] - 5, 1, z[2]); else this.cover(X, p, z, 0.3, taken); });
    const y = py > 25 ? clamp(py - 72, -30, -14) : clamp(py - (cv < -14 ? 21 : 17), -58, -18), L = [...D].sort((a, b) => me(a).x - me(b).x);
    L.forEach((p, i) => { const e = L.length < 2 ? 0 : i ? 1 : -1, l = me(p), x = clamp(px * 0.45 + e * 11, -26, 26), near = sgn(px) === e || L.length < 2; if (near && py < 0 && l.y < py && hyp(l.x - px, l.y - py) < 9) { this.pressure(X, p, true, 'step up'); return; } this.go(X, p, x, near ? y : y - 3, l.y > py - 6 ? 1 : 0.9, 'hold line'); });
  },

  // A clear is on its way out past them (firm in engine.js): defencemen at the line who will not get to it first turn at once and go back with whoever will, or he is alone with their goalie
  retreat(X) {
    const { M, T, O, d } = X, me = X.me, o = O.chaser; if (!o || !T.chaser || X.up > 0 /* a man more, they hold the line */) return; const x = o.rt[1] * d, y = o.rt[2] * d, up = Math.min(...O.sk.map(q => me(q).y)); if (!M.puck.c && O.ct > T.ct + 0.25 && !isF(T.chaser)) return;
    const back = Math.max(-60, Math.min(y, up, 12) - 12); for (const p of T.sk) if (!isF(p) && !p.fell && !p.sub && !(p === T.chaser && T.ct < O.ct - 0.2) && me(p).y > back - 4) { p.react = 0; this.go(X, p, lerp(p.tx * d, clamp(x * 0.6, -16, 16) + side(p) * 6, 0.7), Math.min(p.ty * d, back), 1, 'gap', true); p.thru = true; }
  },

  // Deep in their end: 1-2-2. F1 hunts, F2 takes the strong wall, F3 stays high in the middle, D hold the line. Trailing late: 2-1-2.
  forecheck(X, F, D, busy) {
    const hold = !X.M.puck.c && !(X.M.puck.pass && X.M.puck.pass.to) && X.M.puck.last && X.M.puck.last.team === X.T.id && !X.M.puck.dump && X.T.wasIn; // loose, but theirs a moment ago: no backing out before the others really have it
    const { M, T, px, py, s, O } = X, me = X.me, taken = new Set(), tac = X.push, push = tac === 1 && T.post > 1.2 /* on the way to it */, trap = tac === 0;
    const ff = [...F], g = M.puck.c, wait = g && g.pos === 'G' && M.crease(g) && M.t - g.heldT < (tac === 2 ? 1.2 : 2.6); // running at a goalie in his crease only makes him cover it, so they hang back at first
    if (!busy) { ff.sort((a, b) => { const q = p => hyp(me(p).x - px, me(p).y - py) - (T.press === p ? 6 : 0) + clamp((p.shT - 24) * 0.8, 0, 16) + (p.sub ? 30 : 0); /* rather somebody rested, so that the others can change */ return q(a) - q(b); }); const f1 = ff.shift(); T.press = f1;
      if (wait) { const l = me(f1), q = me(g), dx = l.x - q.x, dy = Math.min(l.y - q.y, -6), w = hyp(dx, dy); this.go(X, f1, q.x + dx / w * 20, q.y + dy / w * 20, 0.75, 'stand off'); }
      else this.pressure(X, f1, true, 'F1 forecheck'); }
    if (tac === 2) { T.hunt = T.play === 2; for (const p of F) p.hunt = true; if (busy) busy.hunt = true; }
    if (tac === 2 && ff.length > 1 && py > 34) { // pressing, 2-1-2: the second man sits on the best way out, the third stays above it all and takes the next one
      const c = X.M.puck.c, L = o => { const l = me(o), q = hyp(l.x - px, l.y - py); return q < 7 ? -1 : lane(M, O, X.M.puck.x, X.M.puck.y, o.x, o.y, 65) * 0.4 - q * 0.011 + (py - l.y) * 0.004 + (T.outlet === o ? 0.12 : 0); };
      const outs = O.sk.filter(q => q !== c).sort((a, b) => L(b) - L(a)), o = outs[0]; T.outlet = o;
      if (o) { const q = me(o), qx = q.x + q.vx * 0.3, qy = q.y + q.vy * 0.3; ff.sort((a, b) => hyp(me(a).x - qx, me(a).y - qy) - hyp(me(b).x - qx, me(b).y - qy)); const f2 = ff.shift(), l = hyp(px - qx, py - qy) || 1, k = Math.min(5, l * 0.3); taken.add(o); this.go(X, f2, qx + (px - qx) / l * k, qy + (py - qy) / l * k - 1.5, 1, 'F2 press'); }
      if (ff.length) { const f3 = ff.shift(); this.cover(X, f3, [px * 0.35, clamp(py - 26, 30, 58), 'F3 high'], 0.6, taken, 1); }
    }
    const strong = [s * 31, clamp(py - 24, 30, 62), 'F2 wall'], mid = [-s * 5, clamp(py - 32, 24, 54), 'F3 high'], Z = spots('without', 'mid', true, px, py, s), zs = wait || X.after && tac === 1 && !push ? [strong, mid] : Z && !push && !trap && ff.length <= 2 ? Z[0]
      : trap ? [[s * 24, clamp(py - 40, 12, 46), 'F2 trap'], [-s * 12, clamp(py - 44, 10, 44), 'F3 trap'], [0, 14, 'F3 trap']] : push ? [[-s * 18, clamp(py - 4, 40, 86), 'F2 forecheck'], [s * 10, 48, 'F3 high'], strong] : [strong, mid, [-s * 24, 44, 'F2 wall']];
    const a = assign(ff, pad(zs, Math.max(2, ff.length), s, py), (p, z) => { const l = me(p); return hyp(l.x - z[0], l.y - z[1]) + (side(p) && sgn(z[0]) !== side(p) ? 5 : 0) - (p.slot === z[2] ? 6 : 0); });
    ff.forEach((p, i) => this.cover(X, p, pad(zs, 4, s, py)[a[i]], 0.35, taken)); const dz = Z && D.length === 2 ? assign(D, Z[1], (p, z) => { const l = me(p); return hyp(l.x - z[0], l.y - z[1]); }) : null;
    const pinch = !trap && Math.abs(px) > 27 && py > (tac === 2 ? 26 : 30) && py < (tac === 2 ? 68 : 58);
    // pressing: when the carrier gets moving, the nearer defenceman meets him before the line, as long as a forward is back to cover
    const cc = M.puck.c, step = tac === 2 && !busy && cc && py > 29 && py < 66 && me(cc).vy < -7 && (T.play === 2 || F.some(f => me(f).y < py - 6)) ? D.slice().sort((a, b) => hyp(me(a).x - px, me(a).y - py) - hyp(me(b).x - px, me(b).y - py))[0] : null;
    D.forEach((p, i) => {
      const strongSide = side(p) === s, l = me(p);
      if (p === step && l.y < py && hyp(l.x - px, l.y - py) < 30) { this.pressure(X, p, true, 'pinch'); return; }
      if (strongSide && pinch && !busy && F.some(f => me(f).y < 45) && hyp(l.x - px, l.y - py) < 20) { this.pressure(X, p, true, 'pinch'); return; }
      if (hold && l.y > 25) { const z = dz ? Z[1][dz[i]] : [strongSide ? s * 22 : -s * 11, 28]; this.go(X, p, z[0], Math.max(27.5, Math.min(z[1], py - 12)), 0.88, 'hold line'); return; }
      if (dz && !trap) { const z = Z[1][dz[i]]; this.go(X, p, z[0], Math.min(z[1], py - 12), 0.88, 'hold line'); return; }
      this.go(X, p, strongSide ? s * 22 : -s * 11, strongSide ? clamp(py - (trap ? 62 : 50), trap ? -8 : 6, 27.5) : clamp(py - (trap ? 70 : 58), trap ? -16 : -2, 24), 0.85, 'hold line');
    });
    const cm = M.puck.c || M.puck.pass && M.puck.pass.to, st = cm && O.has && !step && !trap && X.up >= 0 && py < 62 && me(cm).vy < -8 && !D.some(p => p.role === 'pinch') ? this.stand(X, D) : null; // he is on his way up the middle already
    if (O.has && cm) this.behind(X, D.filter(p => p.role !== 'pinch'), st);
  },

  // The way out of the own zone with the most room, for a clear: a spot between the lines that nobody of his own is near, or null if there is no real gap
  gap(X, c) {
    const { M, T, d } = X, pk = M.puck, me = X.me(c); let at = null, bv = 0.5; for (let x = -36; x <= 36; x += 8) for (const y of [-20, -8]) { if (y < me.y + 14 || T.sk.some(p => p !== c && hyp(X.me(p).x - x, X.me(p).y - y) < 10)) continue; const v = lane(M, T, pk.x, pk.y, x * d, y * d, 58) + (Math.abs(x) > 24 ? 0.05 : 0); if (v > bv) { bv = v; at = [x * d, y * d]; } } return at;
  },

  // ================= decisions (for the computer's carrier) =================
  // The goalie: a short, safe one to a free man, a defenceman if he can. With nobody open he holds on to it.
  keeper(M, g) {
    const T = g.T, d = T.dir, pk = M.puck, home = M.crease(g); if (g.how === 'cover' || M.t - g.heldT < (home ? 0.7 : 0.25)) return;
    let m = null, bv = home ? 0.6 : 0.35; for (const q of T.sk) { const L = hyp(q.x - pk.x, q.y - pk.y); if (q.y * d > -28 || L < 8 || L > 58 || M.netWay(g, q.x, q.y)) continue; let sep = 99; for (const o of M.teams[1 - T.id].sk) sep = Math.min(sep, hyp(o.x - q.x, o.y - q.y)); const w = lane(M, T, pk.x, pk.y, q.x, q.y, 42) - Math.max(0, L - 20) * 0.012 + (q.pos[1] === 'D' ? 0.08 : 0) - clamp(12 - sep, 0, 12) * 0.05; if (w > bv) { bv = w; m = q; } }
    if (m) M.pass(g, m, null, clamp(27 + hyp(m.x - pk.x, m.y - pk.y) * 0.42, 31, 50));
  },

  // Is one of his mates in front of the net? c: the man with the puck, who does not count
  there(X, c) { return X.T.sk.some(p => p !== c && X.me(p).y > 74 && X.me(p).y < 88 && Math.abs(X.me(p).x) < 9); },
  // Is it worth shooting from out there: a mate in front of the net, and nobody in the lane?
  sight(X, c, x, y) {
    const { O, me } = X; if (!this.there(X, c)) return false;
    for (const o of O.sk) { const l = me(o), [q, d] = segNear(x, y, 0, 89, l.x, l.y); if (q > 0.04 && q < 0.9 && d < (q > CROWD ? 1.2 : 2.2)) return false; } return true;
  },

  // A man more and set up in their zone: the puck goes round until there is a real chance, a pass through the seam to a man who hits it first time, one to the back door, or a shot from the slot.
  // Everything is reckoned as the chance of a goal: having the puck in there is worth something too, so it is not thrown at the net from the outside, nor into a crowd
  work(X, c, near, press) {
    const { M, T, d } = X, O = X.O.sk, me = X.me(c), pk = M.puck, held = M.t - c.gotT, noise = () => M.gauss() * 0.009 * M.fuzz, box = X.O.box, back = box.length ? Math.max(...box.map(b => b.t)) : 99, lead = M.period === 3 && T.score > X.O.score,
      W = WORTH * clamp(back / HURRY, 0.2, 1) * clamp(M.clock / (lead ? HURRY : HORN), 0, 1) * (1 - FADE * clamp(Math.min(M.t - T.hasT, T.entryT) / LONG, 0, 1));
    const shot = (x, y, px, py, sep, more) => { const g = xg(x, y); let v = g * lerp(1.4, 2.35, clamp((g - 0.045) / 0.025, 0, 1)) + more; for (const o of O) { const l = X.me(o), [q, e] = segNear(px, py, 0, 89, l.x + l.vx * 0.15, l.y + l.vy * 0.15); if (q > 0.04 && q < 0.92 && e < 2.2) v *= 0.45; } if (sep < 4.5) v *= 0.7; return v; }; // as often as they go in (test/manup.js). A real chance is taken, however good it is to have the puck
    const S = T.set, going = T.walk && T.walk.go && near > ICE.FROM, wait = S && !S.end && M.t - S.at < RUN || going ? 1 : 0; // the others are on their way: he gives them the time
    const two = X.two, met = T.walk && T.walk.on && !going && near < ICE.FROM; // he has walked in and somebody comes at him: that man has left something open, and now is the time for the pass
    let best = { k: '', v: (W + (two ? 0 : PLAY * wait) /* with two men more there is no need to wait for anybody */) * (met ? ICE.MET : 1) * (1 - 0.6 * press * press) - STALE * Math.max(0, held - 0.5) * (1 - wait) };
    if (me.y < 87.5) { const q = shot(me.x, me.y, pk.x * d, pk.y * d, near, 0) + noise(), v = q > CHANCE ? 1 + q : q + (two ? 0 : W * AGAIN); if (v > best.v) best = { k: 'shoot', v }; }
    for (const m of T.sk) {
      if (m === c || m.stun > 0 || m.fell) continue; const l = X.me(m), [tx, ty] = M.lead(c, m, 65), lx = tx * d, ly = ty * d, L = hyp(tx - pk.x, ty - pk.y), u = M.awkward(c, atan2(ty - pk.y, tx - pk.x)); if (L < 9 || L > 75 || l.y < 27.5 || ly < 27.5) continue;
      let P = 0.97 * (1 - L * 0.001) * (1 - u * (0.12 + L * 0.006)), sep = 99; const v0 = M.pace(L, u); if (caged(pk.x, pk.y, tx, ty) || M.clock < L / v0 + 0.5) continue; // no way through, or no time left to do anything with it
      for (const o of O) { // stricter than lane(): a man in a box stands still, faces the puck and has his stick down
        const q = X.me(o), [k, e] = segNear(pk.x, pk.y, tx, ty, o.x + o.vx * 0.12, o.y + o.vy * 0.12); sep = Math.min(sep, hyp(q.x + q.vx * 0.3 - lx, q.y + q.vy * 0.3 - ly)); P *= 1 - 0.7 * clamp((STICKS + Math.max(0, k * L / v0 - 0.15) * 12 - e) / 2.2, 0, 1) * (k < 0.05 ? 0.4 : 1);
      }
      const over = lx * me.x < 0 && Math.abs(lx - me.x) > 24, round = M.round(m, L / v0) /* or he has to stop it and turn first */, g = ly > 48 && ly < 86 ? shot(lx, ly, lx, ly, sep, round ? (over ? ACROSS : FIRST) + (two ? BOTH : 0) : 0) : 0, one = round && g > CHANCE, v = P * Math.max(W, g + W * AGAIN) + noise() + (over ? SHIFT : 0) - (pk.lastPasser === m && held < 1 ? RETURN : 0);
      if (v > best.v) best = { k: 'pass', v, m, one };
    }
    if (best.k === 'shoot') M.shoot(c, 0); else if (best.k === 'pass') { pk.lastPasser = c; M.pass(c, best.m); if (pk.pass) pk.pass.one = best.one && M.rand() < ATONCE; }
  },

  decide(M, c) {
    if (c.pos === 'G') { this.keeper(M, c); return; }
    const T = c.T, X = T.ctx, me = X.me(c), d = X.d, pk = M.puck, O = X.O.sk, held = M.t - c.gotT, noise = () => M.gauss() * 0.009 * (T.person ? 1 : M.fuzz);
    let near = 99, ahead = 0; for (const o of O) { const l = X.me(o), q = hyp(l.x - me.x, l.y - me.y); near = Math.min(near, q); if (l.y > me.y - 2 && q < 24) ahead++; }
    const own = c.a.own || 0, press = clamp(1 - (near - 3) / 11, 0, 1) * (1 - OWN.CALM * own);
    // Between the blue lines the puck goes forward or it goes deep. Only now and then, with nobody near, does he turn it back for a new start, more often with a man more; and he has to when a teammate is still offside
    if (c.dumpT !== c.gotT) { c.dumpT = c.gotT; c.dumpQ = M.rand(); c.backQ = M.rand(); }
    const mid = me.y > -25 && (me.y < 25.3 || !T.wasIn), inside = T.offs || T.sk.some(p => p !== c && X.me(p).y > 26), few = T.sk.length < 4 && M.up(T) === 0, /* 3 on 3: there is room to circle back, and nobody gives the puck away */ back = inside || few || near > 15 && c.backQ < (X.pp ? 0.4 : 0.12);
    if (T.spot && X.pp && me.y > 26 && !c.alone && !X.O.out) { this.work(X, c, near, press); return; }
    // carry on
    const fx = clamp(me.x + me.vx * 0.8, -40, 40), fy = clamp(me.y + me.vy * 0.8, -98, 98), keep = 1 - 0.42 * press * press, cost = (x, y) => 0.02 + 1.1 * threat(-x, -y) * (y < -25 ? 1 : 0.7);
    let best = { k: 'carry', v: keep * Math.max(threat(fx, fy), threat(me.x, me.y)) - (1 - keep) * cost(me.x, me.y) + (held < 1.1 ? 0.02 : 0.008) - Math.max(0, held - 2.6) * 0.012 * (1 - own * 0.5) + OWN.KEEP * own + (near > 10 ? 0.008 : 0) + (!isF(c) && me.y > 26 && me.y < 52 && near > 7 && held < PATIENT && X.up === 0 && !X.pp /* with a man more, or the goalie pulled, the puck has to move */ && T.sk.some(p => p !== c && p.role === 'net front') ? POINT / 2 : 0) }; // out at the point he waits a moment for the man on his way to the net, and for a lane
    // shoot
    if (me.y > 26 && me.y < 87.5) {
      let q = xg(me.x, me.y); const g = X.O.g, gl = X.me(g), ang = hyp(0 - me.x, 89 - me.y) || 1, ideal = [me.x / ang * -0, 0];
      let blk = 1; const soon = isF(c) ? 0 : 0.3 /* where they are once a shot from the point gets there */; for (const o of O) { const n = segNear(pk.x, pk.y, 0, 89 * d, o.x + o.vx * soon, o.y + o.vy * soon); if (n[0] > 0.04 && n[0] < 0.9 && n[1] < (soon && n[0] > CROWD ? 1.2 : 2.2)) blk *= 0.6; }
      const cutx = me.x * (1 - 0), gx = gl.x, want = me.x / ang * 4, out = Math.abs(gx - want); q *= 1 + clamp(out - 0.8, 0, 2.5) * 0.7;
      const front = this.there(X, c), v = 1.25 * q * blk + 0.03 + (front ? 0.018 : 0) + (press > 0.5 ? 0.01 : 0) + (me.y < 52 ? (blk > 0.9 ? (front ? isF(c) ? 0.006 - FAR : POINT : -0.012) : -0.03) - (isF(c) && !front ? FAR : 0) : 0) + (held < 0.3 && me.y < 60 ? -0.01 : 0) + (me.y > OWN.FROM ? OWN.SHOOT * own : 0) + noise();
      if (v > best.v) best = { k: 'shoot', v };
    }
    const cyc = me.y > 38 && Math.abs(me.x) > 18 && held > 0.3 && T.cyc; // the low man is right behind him on the wall
    if (X.O.out && me.y > -20) { let clear = 1; for (const o of O) { const n = segNear(pk.x, pk.y, 0, 89 * d, o.x, o.y); if (n[0] > 0.02 && n[1] < 3.5) clear = 0; } if (clear || me.y > 40) best = { k: 'shoot', v: 0.5 }; }
    if (X.up < 0 && me.y < 24 && !c.alone && (held > 0.25 || press > 0.2) && near < 26) best = { k: 'ice', v: 1 }; // man down: get it out, all the way
    // their net is empty: with room he goes for it, from his own half only when he has to, as a miss is icing
    if (X.O.out && best.k !== 'shoot' && me.y < 25 && me.y > -86 && held > 0.25 && !M.crowded(c, 9) && (me.y > 0.5 || press > 0.25 || M.rand() < 0.05)) { M.hurl(c); return; }
    // pass
    for (const m of T.sk) {
      if (m === c || m.stun > 0) continue; const l = X.me(m), [tx, ty] = M.lead(c, m, 65), lx = tx * d, ly = ty * d, L = hyp(tx - pk.x, ty - pk.y), u = M.awkward(c, atan2(ty - pk.y, tx - pk.x)); // behind his back it is soft and goes wide
      if (me.y > 26 && (l.y < 27.5 || ly < 27)) continue; // once in, it stays in
      if (c.alone && (c.y * d < 27.5 || ly < 27.5 || c.y * d < GIFT[0] && ly < c.y * d - GIFT[1] || hyp(lx, 89 - ly) > hyp(c.x, 89 - c.y * d) + GIFT[1])) continue; // alone with the goalie: he skates it in himself, and in there it goes neither to somebody further from the net nor back up the ice, but from deep in there, as out of the corner to the slot
      if (mid && ly < me.y - 5 && !back) continue; if (L < 7 || L > 105) continue; if (ly > 25 && (T.offs || ((me.y < 25.3 || !T.wasIn) && T.sk.some(p => p !== c && X.me(p).y > 26)))) continue; if (me.y < 0 && ly > 24 && L > 70) continue;
      let P = lane(M, T, pk.x, pk.y, tx, ty, M.pace(L, u)) * (1 - L * 0.0016) * (1 - u * (0.12 + L * 0.006)); let sep = 99; for (const o of O) { const q = X.me(o); sep = Math.min(sep, hyp(q.x + q.vx * 0.3 - lx, q.y + q.vy * 0.3 - ly)); }
      P *= clamp(0.62 + sep * 0.045, 0.6, 1);
      if (me.y < -60 && Math.abs(pk.x) < 40 && ly < -62 && Math.abs(lx) < 18 && Math.abs(me.x) > 18 && ly > -86) P *= 0.75; // no pucks through your own slot
      let val = threat(lx, ly) * (0.8 + Math.min(sep, 14) * 0.028); if (ly > 50 && xg(lx, ly) > 0.07 && Math.abs(lx - me.x) > 14) val += 0.03; // cross-ice, goalie has to move
      if (ly < 52 && ly > 26 && !isF(m) && me.y > 26 && this.sight(X, c, lx, ly)) val += FEED; // out to the point, for the shot
      const mx = (pk.x + tx) * d / 2, my = (pk.y + ty) * d / 2, v = P * val - (1 - P) * cost(lerp(mx, lx, 0.4), lerp(my, ly, 0.4)) + noise() + (press > 0.4 ? 0.012 : 0) + (mid && ly > me.y + 6 ? 0.006 : 0) - (ly < me.y - 6 && me.y < 25 ? mid ? 0.01 : 0.008 + 0.01 * clamp((me.y + 75) / 40, 0, 1) : 0) + (cyc && m === T.cyc ? 0.055 : 0) + (me.y > 30 && ly > 84 && Math.abs(lx) > 8 ? 0.02 : 0) - (c.viaPass && held < 0.4 && pk.lastPasser === m ? 0.01 : 0);
      if (v > best.v) best = { k: 'pass', v, m, on: ly - me.y };
    }
    // dump it in, or clear it
    if (me.y > 0.5 && me.y < 25 && isF(c) && !c.alone) { // two or more standing up at the line: put it behind them
      const wall = X.pp && press < 0.6 ? 0 : O.filter(o => { const l = X.me(o); return l.y > me.y - 1 && l.y < me.y + 34 && Math.abs(l.x - me.x) < 22; }).length;
      const want = wall >= 3 ? 0.62 : c.driving ? 0 /* the ice before him is open, and whoever is there is beside him: he skates in */ : wall === 2 ? 0.36 : X.pp ? 0 : 0.1; // with forwards coming back in their lanes there is nearly always somebody ahead
      if (c.dumpQ < want * (1 - OWN.DUMP * own) && (me.y > 11 || press > 0.3) && !inside) best = { k: 'dump', v: 1 };
    }
    // a man on him and nobody to give it to further up: he does not wait to lose it, but puts it in deep, or before centre off the boards to where a forward gets to it
    if (mid && !few && best.k === 'carry' && press > (me.y > 0.5 ? 0.45 : 0.68) && ahead > 0 && held > 0.35 && !c.alone && !c.driving && !inside && c.dumpQ < (X.pp ? 0.3 : 0.7) * (1 - OWN.DUMP * own)) best = { k: 'dump', v: 1, soft: true };
    // his mates have been out for long and there is nobody further up to give it to: he puts it deep from centre, and they change (change() in engine.js). Not with open ice, nor when they have a goal to make up for late
    if (me.y > 0.5 && me.y < 25 && X.up === 0 && !few && !c.alone && !c.driving && !inside && !T.thin && best.k !== 'dump' && !(best.k === 'pass' && best.on > 8) && c.dumpQ < WORN[2] * clamp((T.lineT - WORN[0]) / WORN[1], 0, 1) * clamp(2 - T.post, 0, 1)) best = { k: 'dump', v: 1 };
    if (me.y < -30 && press > 0.6 && ahead >= 1) { const v = -0.012 + noise(); if (v > best.v) best = { k: 'clear', v }; }
    if (me.y < -30 && me.y > -84 && press > 0.5 && ahead > 0 && best.k === 'pass' && best.on < -6 && c.dumpQ < 0.6) best = { k: 'clear', v: 0 }; // rather out than further back with a man on him
    // hemmed in on tired legs, or hanging on to a lead: any way out will do, even all the way down
    if (me.y < -45 && press > 0.45 && X.up >= 0 && !X.O.out) { const tired = clamp((T.lineT - 26) / 20, 0, 1); if (best.k !== 'shoot' && M.rand() < 0.05 + (T.score > X.O.score ? 0.25 * clamp(1 - T.post, 0, 1) : 0) + tired * 0.18) { M.dumpIn(c, true); return; } }
    if (best.k === 'shoot') M.shoot(c, 0);
    else if (best.k === 'pass') { pk.lastPasser = c; M.pass(c, best.m); }
    else if (best.k === 'dump' || best.k === 'ice' || best.k === 'clear') { if (best.k !== 'dump' && X.up < 0 && !M.crowded(c, 10)) M.hurl(c); else { const at = best.k === 'dump' || me.y > -25 ? null : this.gap(X, c); if (at) M.aimed(c, at); else M.dumpIn(c, false, best.soft); } } // with room a slap shot, when it cannot be icing or the net is empty
  }
};

root.HockeyAI = AI; AI.xg = xg; AI.lane = lane; AI.path = path; AI.reach = reach;
})(typeof window !== 'undefined' ? window : globalThis);
