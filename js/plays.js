// The playbook: what a team does with a man more once it is set up in their zone. A pass sets a play off, everybody moves at once, and the move opens the next pass. Where the ideas come from is in docs/playbook.md.
// Both teams play by it, a person's as well as the computer's. It only says who goes where: who gets the puck, and when, is up to the person's taps, or to work() in ai.js
//
// A play is written for the puck on the right side of the ice: x is feet from the middle, more than 0 on the side of the puck (near), less than 0 on the other one (far), y as everywhere up to their goal line at 89.
// The five: point, near (the flank on the side of the puck), far (the other flank), slot, net. Whoever has the puck, or is getting it, works from where he is.
//   on:   which pass sets it off, from whom to whom
//   for:  how good a moment it is, 0 to 1, by where the others stand. free(x, y): how far the nearest of them is from there
//   at:   where everybody goes, one step after the other. The pass named in then leads on to the next step
//   ends: whom the play is to open: once one of them gets the puck it has done its work
// Somebody always stays at the point, and whoever leaves the side of the puck or the slot is relieved. When nothing opens they drift back to where they were: that, and the point, is the way out
(function (root) {
'use strict';
const { clamp, hyp, sgn } = root.Hockey;
const LAST = 3, OPEN = 2, DONE = 0.8, REST = 0.35, HOLD = 1.8, HELP = 1.6, HOME = 30, AGAIN = 0.55, LUCK = 0.5, LEAST = 0.55; // in seconds, but for the last three. LAST: how long a step waits for its pass. OPEN: and how much longer while one of those it is for is free. DONE: how long after the last pass everybody still goes on. REST: so long after a play until the next one may begin. HOLD: so long somebody has the puck before a man comes to help him, HELP: and for how long. HOME: nobody may be further than this from his place, in feet, when a play begins. AGAIN: how much worse the play is that they have just had, LUCK: how much of the choice is chance

const PLAYS = {
  // The far flank fades to the back post while the eyes are on the puck. Whoever goes down with him leaves the slot, and the man in there steps into the room
  fade: { on: ['point near', 'net near', 'far near'], ends: ['far', 'slot'], for: free => clamp((free(-10, 77) - 3) / 9, 0, 1),
    at: [{ far: [-9, 79], net: [5, 82], slot: [-3, 60], point: [-9, 38] }] },
  // Down low: the man at the net slips out beside it and gets the puck. From there out to the slot, first time, or across to the far post
  low: { on: ['point near'], late: ['point net', 'slot net', 'far net', 'near net', 'hold net'], ends: ['slot', 'far'], for: free => clamp((free(16, 84) - 4) / 9, 0, 1),
    at: [{ net: [16, 84], far: [-15, 71], slot: [2, 62], point: [5, 36], then: { net: 1 } }, { near: [29, 60], far: [-9, 79], slot: [5, 68], point: [2, 38] }] },
  // Pass and go: whoever has given the puck away cuts through behind them to the net. The man in the slot steps out to the side he has left, and takes one of them with him
  go: { on: ['near point', 'near net', 'hold point'], ends: ['near', 'slot'], for: free => clamp((free(13, 71) - 2) / 8, 0, 1),
    at: [{ near: [9, 77], slot: [24, 58], net: [-5, 82], far: [-27, 61], point: [-12, 37], then: { far: 1 } }, { near: [9, 79], slot: [0, 62], net: [-15, 83], point: [0, 36], then: { net: 2 } }, { near: [9, 79], slot: [-3, 67], far: [-28, 60], point: [0, 37] }] },
  // The man in the slot goes down beside the net with whoever has him, and the far flank comes into the room he has left
  swing: { on: ['point near', 'far near', 'slot near', 'hold near'], ends: ['far', 'net', 'slot'], for: free => clamp((9 - free(0, 64)) / 7, 0, 1),
    at: [{ slot: [13, 78], far: [-3, 63], net: [-8.5, 80], point: [-10, 38] }] },
  // Two against one on the far side: the man in the slot draws his man up and out, and the far flank slides in above the one at the far post
  weak: { on: ['slot near', 'far near', 'hold near', 'net near'], ends: ['far', 'net'], for: free => clamp((free(-8, 70) - 3) / 8, 0, 1),
    at: [{ slot: [10, 56], far: [-8, 70], net: [-9, 80], point: [-9, 38] }] },
  // Into the middle, and all of them come at him: that leaves both sides of the net
  middle: { on: ['near slot', 'point slot', 'net slot', 'hold slot'], ends: ['far', 'near'], for: () => 0.6,
    at: [{ far: [-9, 78], near: [17, 70], net: [3, 82], point: [0, 36] }] }
};
const ROLES = ['point', 'near', 'far', 'slot', 'net'], NAME = { point: 'point', slot: 'bumper', net: 'net front' }; // NAME: what the same place is called in umbrella() in ai.js

const base = (r, s) => r === 'point' ? [0, 35] : r === 'near' ? [29 * s, 61] : r === 'far' ? [-26 * s, 63] : r === 'slot' ? [0, 64] : [0, 82];
// Which of the five somebody with the puck is: by where he is, whatever his place was a moment ago
const place = (x, y) => y < 48 ? 'point' : y > 75 ? 'net' : Math.abs(x) > 13 ? 'near' : 'slot';
// Who is who, with the puck at a, and b the man it came from: the others by who is nearest to what is left, a defenceman rather at the point
function cast(X, a, b, s, assign) {
  const { T, me } = X, men = {}, take = p => { const l = me(p), r = place(l.x, l.y); const q = p !== a && r === 'near' && l.x * s < 0 ? 'far' : r; if (!men[q]) men[q] = p; }; take(a); if (b) take(b);
  const rest = T.sk.filter(p => !Object.values(men).includes(p)), left = ROLES.filter(r => !men[r]), D = p => p.pos === 'LD' || p.pos === 'RD', at = assign(rest, left, (p, r) => { const l = me(p), z = base(r, s); return hyp(l.x + l.vx * 0.3 - z[0], l.y + l.vy * 0.3 - z[1]) + (r === 'point' ? D(p) ? -12 : 18 : 0); });
  rest.forEach((p, i) => { men[left[at[i]]] = p; }); return men;
}
const spot = (r, s) => NAME[r] || ((r === 'near') === s > 0 ? 'right' : 'left') + ' flank';
const over = (X, how) => { const T = X.T; if (T.set) { T.wasSet = [T.set.k, X.M.t]; T.lastSet = how; } T.set = null; };

// Every tick while the team is set up with a man more. T.set: { k: which play, s: the side it is for, men: who is who, n: at which step, at: since when, t0, pass: the pass that led here, end: when its last pass was given }.
// Returns where everybody goes, by role, or null when there is no play on
function step(X, lead, lane, assign) {
  const { M, T, me, O } = X, pk = M.puck, P = pk.pass && pk.pass.to && pk.pass.by.team === T.id && !pk.pass.fo ? pk.pass : null; let S = T.set;
  if (pk.shot || !pk.c && !P || lead.pos === 'G') { over(X, 'shot'); return null; }
  if (S && ROLES.some(r => !T.sk.includes(S.men[r]) || S.men[r].fell)) { over(X, 'broken up'); S = null; }
  if (P && P.t0 !== T.setP) { // somebody has just passed it
    T.setP = P.t0; if (S) { const L = PLAYS[S.k], r = ROLES.find(r => S.men[r] === P.to), then = L.at[S.n].then; if (then && then[r]) { S.n = then[r]; S.at = M.t; } else if (L.ends.includes(r)) { S.end = M.t + P.dur; S.to = r; } else { over(X, 'another way'); S = null; } }
    if (!S) S = begin(X, P.to, P.by, assign);
  }
  const c = pk.c;
  if (S && !S.end && M.t - S.at > LAST + (PLAYS[S.k].ends.some(r => S.men[r] !== c && lane(S.men[r]) > 0.6) ? OPEN : 0)) { over(X, 'nothing open'); S = null; }
  if (S && S.end && M.t > S.end + DONE) { over(X, 'to the ' + S.to); S = null; }
  if (!S && c === lead) { const on = M.t - Math.max(c.gotT, T.wasSet ? T.wasSet[1] : 0); if (on > HOLD && (on > HOLD + OPEN || !T.sk.some(p => p !== c && me(p).y > 60 && Math.abs(me(p).x) < 15 && lane(p) > 0.6))) S = begin(X, c, null, assign); } // not while somebody is waiting for it in a good place: he would be off just as he is tapped
  if (!S) return null;
  const A = PLAYS[S.k].at[S.n], W = {}; for (const r of ROLES) { S.men[r].spot = spot(r, S.s); W[r] = A[r] ? [A[r][0] * S.s, A[r][1], S.men[r].spot] : null; } return W;
}
// Which play is it to be? a has the puck, or is getting it from b. Without b he has had it for a while
function begin(X, a, b, assign) {
  const { M, T, me, O } = X, l = me(a), q = me(b || a), s = Math.abs(l.x) > 12 ? sgn(l.x) : Math.abs(q.x) > 12 ? sgn(q.x) : T.side, men = cast(X, a, b, s, assign), is = p => ROLES.find(r => men[r] === p), on = (b ? is(b) : 'hold') + ' ' + is(a);
  const free = (x, y) => { let d = 99; for (const o of O.sk) d = Math.min(d, hyp(me(o).x - x * s, me(o).y - y)); return d; }; let best = null, bv = b ? LEAST : -9, from = 0;
  for (const k in PLAYS) { const L = PLAYS[k], n = L.on.includes(on) ? 0 : L.late && L.late.includes(on) ? L.at.length - 1 : -1; if (n < 0 || L.ends.every(r => { const z = L.at[n][r]; return men[r] === a || hyp(me(men[r]).x - z[0] * s, me(men[r]).y - z[1]) > HOME; })) continue; const v = 0.05 + L.for(free) + M.rand() * LUCK - (T.wasSet && T.wasSet[0] === k ? AGAIN : 0); if (v > bv) { bv = v; best = k; from = n; } }
  return best ? T.set = { k: best, s, men, n: from, at: M.t, t0: M.t, end: 0, to: '' } : null;
}

root.HockeyPlays = { PLAYS, ROLES, step, over, spot };
})(typeof window !== 'undefined' ? window : globalThis);
