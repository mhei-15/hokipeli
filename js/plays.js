// The playbook: what a team does once it is set up in their zone, with a man more (PLAYS) and five on five (EVEN). A pass sets a play off, everybody moves at once, and the move opens the next pass. Where the ideas come from is in docs/playbook.md.
// Both teams play by it, a person's as well as the computer's. It only says who goes where: who gets the puck, and when, is up to the person's taps, or to work() in ai.js
//
// A play is written for the puck on the right side of the ice: x is feet from the middle, more than 0 on the side of the puck (near), less than 0 on the other one (far), y as everywhere up to their goal line at 89.
// With a man more the five are: point, near (the flank on the side of the puck), far (the other flank), slot, net. Whoever has the puck, or is getting it, works from where he is.
//   on:   which pass sets it off, from whom to whom
//   for:  how good a moment it is, 0 to 1, by where the others stand. free(x, y): how far the nearest of them is from there
//   at:   where everybody goes, one step after the other. The pass named in then leads on to the next step
//   ends: whom the play is to open: once one of them gets the puck it has done its work
//   late: passes after which it begins with its last step
// Somebody always stays at the point, and whoever leaves the side of the puck or the slot is relieved. When nothing opens they drift back to where they were: that, and the point, is the way out
(function (root) {
'use strict';
const { clamp, hyp, sgn } = root.Hockey;
const LAST = 3, OPEN = 2, MOVED = 0.7, DONE = 0.8, HOLD = 1.8, HOME = 30, AGAIN = 0.55, SOON = 10, LUCK = 0.5, LEAST = 0.55; // LAST: how long a step waits for its pass, in seconds. OPEN: and how much longer while one of those it is for is free; so much longer they also wait before they do something without a pass, while a mate is free. DONE: how long after the last pass everybody still goes on. HOLD: so long somebody has the puck before the others do something without a pass. HOME: with all of those it is for further than this from where they are to be, in feet, it does not begin. For the choice: AGAIN: how much worse the play is that they have just had, less than SOON seconds ago, LUCK: how much is chance, LEAST: with nothing as good as this they keep their places, as they do after some passes in real games too

const PLAYS = {
  // The far flank fades to the back post while the eyes are on the puck. Whoever goes down with him leaves the slot, and the man in there steps into the room
  fade: { on: ['point near', 'net near', 'far near'], ends: ['far', 'slot'], for: free => clamp((free(-10, 77) - 3) / 9, 0, 1),
    at: [{ far: [-9, 79], net: [5, 82], slot: [-3, 60], point: [-9, 38] }] },
  // Down low: the man at the net slips out beside it and gets the puck. From there out to the slot, first time, or across to the far post
  low: { on: ['point near'], late: ['point net', 'slot net', 'far net', 'near net', 'hold net'], ends: ['slot', 'far'], for: free => clamp((free(16, 84) - 4) / 9, 0, 1),
    at: [{ net: [16, 84], far: [-11, 75], slot: [2, 62], point: [5, 36], then: { net: 1 } }, { net: [14, 83], near: [29, 60], far: [-9, 79], slot: [5, 68], point: [2, 38] }] },
  // Pass and go: whoever has given the puck away cuts through behind them to the net. The man in the slot steps out to the side he has left, and takes one of them with him
  go: { on: ['near point', 'near net', 'hold point'], ends: ['near', 'slot'], for: free => 0.6 * clamp((free(13, 71) - 2) / 8, 0, 1),
    at: [{ near: [9, 77], slot: [24, 58], net: [-5, 82], far: [-23, 67], point: [-12, 37], then: { far: 1 } }, { near: [9, 79], slot: [0, 62], net: [-15, 83], point: [0, 36], then: { net: 2 } }, { net: [-14, 83], near: [9, 79], slot: [-3, 67], far: [-28, 60], point: [0, 37] }] },
  // The man in the slot goes down beside the net with whoever has him, and the far flank comes into the room he has left
  swing: { on: ['point near', 'far near', 'slot near', 'hold near'], ends: ['net', 'far', 'slot'], for: free => clamp((9 - free(0, 64)) / 7, 0, 1),
    at: [{ slot: [13, 78], far: [-3, 63], net: [-8.5, 80], point: [-10, 38] }] },
  // Two against one on the far side: the man in the slot draws his man up and out, and the far flank slides in above the one at the far post
  weak: { on: ['slot near', 'far near', 'hold near', 'net near'], ends: ['far', 'net'], for: free => clamp((free(-8, 70) - 3) / 8, 0, 1),
    at: [{ slot: [10, 56], far: [-8, 70], net: [-9, 80], point: [-9, 38] }] },
  // Into the middle, and all of them come at him: that leaves both sides of the net
  middle: { on: ['near slot', 'point slot', 'net slot', 'hold slot'], ends: ['far', 'near'], for: () => 0.6,
    at: [{ far: [-9, 78], near: [17, 70], net: [3, 82], point: [0, 36] }] }
};

// Even strength, five against five and set up in there: three forwards in a triangle and two defencemen above them. Another five parts, and the puck on the right again:
// point (the defenceman on the side of the puck), back (the other one), wall (whoever is at the boards on the side of the puck), low (down there beside the net or behind it), high (the third forward).
// Two always stay above it, so that a lost puck is no rush the other way: when the back goes, the high man takes his place in the same moment. The old cycle, somebody low behind the man on the wall, is the first of them.
// A place may be a function of where the puck is (below), and with the puck at the boards the low man is below it in every play, also when somebody has skated there with it. risk: not with a lead to protect
const below = (x, y) => [clamp(x - 9, 16, 24), clamp(y + 22, 80, 85)], above = (x, y) => [clamp(x + 12, 26, 36), clamp(y - 15, 60, 70)], beside = (x, y) => [clamp(x - 16, -4, 16), clamp(y + 2, 54, 70)], outside = (x, y) => [clamp(x + 17, 18, 33), clamp(y + 3, 56, 72)];
const EVEN = {
  // The cycle: somebody comes in low behind him and gets it back down the wall, he himself loops into the slot, and the third waits on the empty side for the pass across
  cycle: { on: ['point wall', 'back wall', 'high wall', 'low wall', 'hold wall'], late: ['wall low'], ends: ['wall', 'high'], for: free => clamp((free(30, 80) - 3) / 9, 0, 1),
    at: [{ low: below, high: [-20, 63], point: [20, 33], back: [-11, 34], then: { low: 1 } }, { wall: [8, 66], high: [-15, 79], point: [33, 54], back: [2, 36] }] },
  // He turns back up the wall, and one comes close for the bump into the middle
  cut: { on: ['low wall', 'point wall', 'hold wall', 'high wall'], ends: ['high'], for: free => clamp((free(9, 63) - 3) / 9, 0, 1),
    at: [{ high: beside, low: below, point: [22, 36], back: [-14, 38] }] },
  // Low, high, low: up to the defenceman, one goes to the net, one stays at the boards for the pass straight back down, and one is on the empty side
  up: { on: ['wall point', 'low point', 'high point', 'back point', 'hold point'], ends: ['high', 'low'], for: () => 0.6,
    at: [{ low: [5, 82, 'net front'], wall: [34, 54], high: [-20, 62], back: [-13, 33] }] },
  // The same, but the high man takes the net, and the low one stays in the corner under him at the boards
  down: { on: ['wall point', 'low point', 'high point', 'back point', 'hold point'], ends: ['high'], risk: true, for: free => 0.9 * clamp((free(20, 80) - 2) / 8, 0, 1),
    at: [{ high: [0, 81, 'net front'], low: [19, 81], wall: [34, 54], back: [-13, 33] }] },
  // The far defenceman to the back door, behind the back of whoever watches the puck. The high man is back at the line for him
  door: { on: ['point wall', 'high wall', 'wall low', 'point low', 'hold wall', 'hold low'], ends: ['back'], risk: true, for: free => clamp((free(-12, 74) - 4) / 10, 0, 1),
    at: [{ back: [-14, 76], high: [-7, 40], low: below, wall: [32, 67], point: [18, 35] }] },
  // Round behind the net: one up the wall and one at the far post, so that somebody is open on whichever side he comes out
  round: { on: ['wall low', 'point low', 'high low', 'hold low'], ends: ['high'], for: free => clamp((free(-14, 80) - 3) / 9, 0, 1),
    at: [{ wall: above, high: [-12, 83.5], point: [33, 53], back: [-4, 36] }] },
  // Into the middle, and they come at him: that leaves both sides
  wide: { on: ['point high', 'wall high', 'low high', 'back high', 'hold high'], ends: ['low'], for: () => 0.6,
    at: [{ low: [-16, 78], wall: outside, point: [18, 36], back: [-14, 38] }] }
};
const ROLES = ['point', 'near', 'far', 'slot', 'net'], NAME = { point: 'point', slot: 'bumper', net: 'net front' }; // NAME: what the same place is called in umbrella() in ai.js

const base = (r, s) => r === 'point' ? [0, 35] : r === 'near' ? [29 * s, 61] : r === 'far' ? [-26 * s, 63] : r === 'slot' ? [0, 64] : [0, 82];
const spot = (r, s) => NAME[r] || ((r === 'near') === s > 0 ? 'right' : 'left') + ' flank';
// Which of the five somebody with the puck is: by where he is, whatever his place was a moment ago
const place = (x, y) => y < 48 ? 'point' : y > 75 ? 'net' : Math.abs(x) > 13 ? 'near' : 'slot';

// The two books: which plays, which parts, where each of them is at home, and which one somebody with the puck has. other: the same place on the other side of the ice is this part. dmen: what a part costs a defenceman and a forward, in feet
const BOOKS = {
  up: { way: 0, hold: HOLD, open: OPEN, least: LEAST, again: AGAIN, home: HOME, plays: PLAYS, roles: ROLES, base, place, other: { near: 'far' }, dmen: { point: [-12, 18] } },
  even: { hold: 0.1, open: 0, way: 0.008, least: 0.3, again: 0.3, home: 50, plays: EVEN, roles: ['point', 'back', 'wall', 'low', 'high'], base: (r, s) => r === 'point' ? [20 * s, 33] : r === 'back' ? [-11 * s, 33] : r === 'wall' ? [30 * s, 60] : r === 'low' ? [18 * s, 82] : [-8 * s, 63],
    place: (x, y) => y < 48 ? 'point' : y > 74 ? 'low' : Math.abs(x) > 13 ? 'wall' : 'high', moved: (r, x, y) => r === 'point' || r === 'back' ? y > 57 : r === 'wall' ? y > 81 || y < 42 || x < 4 : r === 'low' ? y < 69 : Math.abs(x) > 23 || y > 80 || y < 42, other: { point: 'back', wall: 'high' }, dmen: { point: [-12, 18], back: [-12, 18], wall: [12, 0], low: [16, 0], high: [8, 0] } }
};

// Who is who, with the puck at a, and b the man it came from: the others by who is nearest to what is left, a defenceman rather at the point
function cast(X, a, b, s, assign) {
  const { T, me, book: K } = X, men = {}, take = p => { const l = me(p), r = K.place(l.x, l.y), q = p !== a && K.other[r] && l.x * s < 0 ? K.other[r] : r; if (!men[q]) men[q] = p; }; take(a); if (b) take(b);
  const has = Object.values(men), rest = T.sk.filter(p => !has.includes(p)), left = K.roles.filter(r => !men[r]);
  const at = assign(rest, left, (p, r) => { const l = me(p), z = K.base(r, s), q = K.dmen[r]; return hyp(l.x + l.vx * 0.3 - z[0], l.y + l.vy * 0.3 - z[1]) + (q ? q[p.pos === 'LD' || p.pos === 'RD' ? 0 : 1] : 0); });
  rest.forEach((p, i) => { men[left[at[i]]] = p; }); return men;
}

// Which play is it to be? a has the puck, or is getting it from b. Without b he has had it for a while. T.set: { k: which play, s: the side it is for, men: who is who, n: at which step, at: since when, t0: since when the whole play, end: when its last pass gets there, to: and to whom }
function begin(X, a, b, assign) {
  const { M, T, me, O, book: K } = X, l = me(a), q = me(b || a), s = Math.abs(l.x) > 12 ? sgn(l.x) : Math.abs(q.x) > 12 ? sgn(q.x) : T.side, men = cast(X, a, b, s, assign), who = p => K.roles.find(r => men[r] === p), on = (b ? who(b) : 'hold') + ' ' + who(a);
  const free = (x, y) => { let d = 99; for (const o of O.sk) d = Math.min(d, hyp(me(o).x - x * s, me(o).y - y)); return d; }; let best = null, bv = b ? K.least : -9, n = 0;
  for (const k in K.plays) {
    const L = K.plays[k], i = L.on.includes(on) ? 0 : L.late && L.late.includes(on) ? L.at.length - 1 : -1; if (i < 0 || L.risk && X.push === 0) continue;
    if (L.ends.every(r => { const z = put(L.at[i][r], X, s), p = men[r]; return !z || p === a || hyp(me(p).x - z[0] * s, me(p).y - z[1]) > K.home; })) continue; // they are not there yet
    let way = 0; if (K.way) for (const r of K.roles) { const z = men[r] !== a && put(L.at[i][r], X, s), p = z && me(men[r]); if (z) way += hyp(p.x + p.vx * 0.3 - z[0] * s, p.y + p.vy * 0.3 - z[1]); } // how far they all have to go for it
    const v = 0.05 + L.for(free) - way * K.way + M.rand() * LUCK - (T.wasSet && T.wasSet[0] === k && M.t - T.wasSet[1] < SOON ? K.again : 0); if (v > bv) { bv = v; best = k; n = i; }
  }
  return T.set = best ? { k: best, s, men, n, at: M.t, t0: M.t, end: 0, to: '' } : null;
}
// It is over, and how it went, for the tests
function over(X, how) { const T = X.T; if (T.set) T.wasSet = [T.set.k, X.M.t, how]; T.set = null; return null; }

const put = (z, X, s) => typeof z === 'function' ? z(X.px * s, X.py) : z; // a place that goes by where the puck is

// Every tick while they are set up, X.book: by which book. lead has the puck or is getting it, open(p) says from 0 to 1 how free somebody is for a pass, assign is the one of ai.js.
// Returns where everybody goes, by role, or null for one who keeps his place, or null altogether when there is no play on
function step(X, lead, open, assign) {
  const { M, T, me, book: K } = X, pk = M.puck, c = pk.c, P = pk.pass && pk.pass.to && pk.pass.by.team === T.id && !pk.pass.fo ? pk.pass : null; let S = T.set; if (S && !K.plays[S.k]) S = over(X, 'other men');
  if (pk.shot || !c && !P || lead.pos === 'G') return over(X, 'shot'); if (S && K.roles.some(r => !T.sk.includes(S.men[r]) || S.men[r].fell)) S = over(X, 'broken up');
  if (P && P.t0 !== T.setP) { // somebody has just passed it: on to the next step, the last pass of the play, or something else altogether
    T.setP = P.t0; if (S) { const L = K.plays[S.k], r = K.roles.find(r => S.men[r] === P.to), then = L.at[S.n].then; if (then && then[r]) { S.n = then[r]; S.at = M.t; S.end = 0; S.to = ''; } else if (L.ends.includes(r)) { S.end = M.t + P.dur; S.to = r; } else S = over(X, 'another way'); }
    if (!S) S = begin(X, P.to, P.by, assign);
  }
  if (S && !S.end && M.t - S.at > LAST + (K.plays[S.k].ends.some(r => S.men[r] !== c && open(S.men[r]) > 0.6) ? OPEN : 0)) S = over(X, 'nothing open');
  if (S && S.end && M.t > S.end + DONE) S = over(X, 'to the ' + S.to);
  if (S && K.moved && c === lead && M.t - Math.max(S.at, c.gotT) > MOVED) { const l = me(c), r = K.roles.find(r => S.men[r] === c); if (r !== K.place(l.x, l.y) && K.moved(r, l.x * S.s, l.y)) S = over(X, 'moved on'); } // he has skated somewhere else with it, and what they do there is another matter
  if (!S && c === lead) { // he has had it for a while: those who are still coming in behind him go straight to where the play wants them. Not while somebody is free for a pass: he would be off just as he is tapped
    const on = M.t - Math.max(c.gotT, T.wasSet ? T.wasSet[1] : 0) - K.hold; if (Math.min(on, T.entryT - 1.6) > K.open || on > 0 && !T.sk.some(p => p !== c && me(p).y > 55 && open(p) > 0.6)) S = begin(X, c, null, assign);
  }
  if (!S) return null; const A = K.plays[S.k].at[S.n], W = {}, even = K === BOOKS.even, under = even && c && c !== S.men.low && X.px * S.s > 18 && X.py > 50 && X.py < 74; for (const r of K.roles) { let z = put(r === 'low' && under ? below : A[r], X, S.s); if (!z && even) z = K.base(r, 1); /* whoever has just passed it on goes back to where his part is at home: on the power play umbrella() sees to that */ if (!even) S.men[r].spot = spot(r, S.s); W[r] = z ? [z[0] * S.s, z[1], z[2] || (even ? S.k + ' ' + r : S.men[r].spot)] : null; } return W;
}

root.HockeyPlays = { PLAYS, EVEN, BOOKS, ROLES, put, step, begin, cast, over };
})(typeof window !== 'undefined' ? window : globalThis);
