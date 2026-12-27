// The puck to shoot with: what a finger that slides off it means (Thumb), and when the ghost of the net that stands on it is there (Net). What a swipe does is in engine.js (swipe). Runs in Node, but for Net
(function (root) {
'use strict';
// In pixels of the page and seconds. FAR: so far a finger has to get within IN to be a swipe and no tap: the skin of a thumb that only taps rolls a few pixels, and one that rests creeps. HIGH: from so many degrees up it
// is a top corner, on the side where the net reaches further out and on the other one, where its corners are steeper above the puck, and LOWER: so many more for every pixel a finger was pulled back, as it starts from further down. BACK: from so many degrees down it is pulled back. UP: so many degrees past straight up it is still that, between the legs: past the middle of the net's bar, which stands a little to the side of the puck, and on the other side past plain up. After a pull back so many fewer (the third), as the top corners are steeper from down there. SURE, SOON: until it has come so far, or for so long, the way it goes may still change the corner
// SIDE: outside their zone there are only two sides, for a clear or a dump. What parts them is the middle of the drawing, that many degrees from plain up for every pixel it stands to the side, and so close to it no side is meant (FREE)
const SWIPE = { FAR: 18, IN: 0.15, HIGH: [31, 36], LOWER: 0.13, BACK: 40, UP: [13.5, 11, 2.5], SURE: 60, SOON: 0.09, SIDE: 0.42, FREE: 4 };
class Thumb {
  // lean: how far the net stands to the side of the puck, in pixels. Straight up is anything from there, the middle of its bar, to plain up
  constructor(x, y, t, lean = 0) { this.L = [[x, y, t]]; this.y = y; this.lean = lean; this.back = false; this.from = null; this.was = ''; }
  // the finger has moved. sides: only a side is wanted, not a corner, then high is 0, and so is aim when he is to pick. { back: true } it is being pulled back, { aim, high } a corner, or 0 and -1, between the legs, null nothing new
  move(x, y, t, sides) {
    const L = this.L; let q = this.from;
    if (this.back && !q && y - L[0][1] >= Math.abs(x - L[0][0]) * 0.8) { this.L = [[x, y, t]]; return null; } // still on its way back
    if (q) { if (t - q[2] > SWIPE.SOON || q[3]) return null; } else { L.push([x, y, t]); while (L.length > 2 && t - L[0][2] > SWIPE.IN) L.shift(); q = L.find(p => t - p[2] <= SWIPE.IN && Math.hypot(x - p[0], y - p[1]) >= SWIPE.FAR); if (!q) return null; }
    const dx = x - q[0], up = q[1] - y, a = Math.atan2(up, Math.abs(dx)) * 180 / Math.PI;
    if (!this.from) { if (a < -SWIPE.BACK) { if (this.back) return null; this.back = true; this.L = [[x, y, t]]; return { back: true }; } this.from = q = [q[0], q[1], t, false]; }
    if (Math.hypot(dx, up) > SWIPE.SURE) q[3] = true;
    if (sides) { const w = Math.atan2(dx, up) * 180 / Math.PI - this.lean * SWIPE.SIDE * (this.back ? 0.75 : 1), aim = Math.abs(w) < SWIPE.FREE ? 0 : w < 0 && w > -180 ? -1 : 1, k = 'side ' + aim; if (k === this.was) return null; this.was = k; return { aim, high: 0 }; }
    const m = this.lean < 0 ? -1 : 1, off = Math.atan2(dx * m, up) * 180 / Math.PI /* from plain up, towards the net */, bar = Math.atan2(this.lean * m, 112 + (this.back ? q[1] - this.y : 0)) * 180 / Math.PI /* its middle. 112: how high over the puck it is */, less = this.back ? SWIPE.UP[2] : 0, legs = off < bar + SWIPE.UP[0] - less && off > less - SWIPE.UP[1]; const high = legs ? -1 : a >= SWIPE.HIGH[dx * this.lean < 0 ? 1 : 0] + (this.back ? (q[1] - this.y) * SWIPE.LOWER : 0) ? 1 : -1, aim = legs ? 0 : dx < 0 ? -1 : 1, k = aim + ' ' + high;
    if (k === this.was) return null; this.was = k; return { aim, high };
  }
}

// Who would shoot, if a finger went now: the man with the puck, or the one a pass is on its way to, in front of the net in their zone; alone with the goalie, from wherever he is; the one man of target practice, from before the pass. M as it is on this phone (turn.js)
function shooter(M) {
  if (M.user < 0 || M.state !== 'play') return null; const s = M.solo; if (s) return s.me && s.p.team === M.user && !s.over && M.puck.c === s.p ? s.p : null; if (M.phase) return null; if (M.pucks) return (M.leg === 'set' || M.leg === 'go') && !M.fired ? M.spot.p : null;
  const T = M.teams[M.user], pk = M.puck, P = pk.pass, p = pk.c || P && P.to; if (!p || p.team !== T.id || p.pos === 'G' || pk.y * T.dir < 25 && pk.c) return null;
  const y = M.eye(p)[1] * T.dir; return y > 27 && y < 87.5 ? p : null;
}

// Does a swipe mean a side now? Wherever the button says Clear or Dump, also while nobody has the puck, as a press then waits for whoever wins it
function sided(M) {
  if (M.user < 0 || M.state !== 'play' || M.solo || M.phase || M.pucks || shooter(M)) return false; const T = M.teams[M.user], up = M.puck.y * T.dir; return up <= 25 && !(M.teams[1 - M.user].out && up > -8) && M.puck.c !== T.g;
}
// and is there somebody to do it: one of his men has the puck, or a pass is on its way to one
const ready = M => { const pk = M.puck, p = pk.c || pk.pass && pk.pass.to; return !!p && p.team === M.teams[M.user].id && p.pos !== 'G'; };

// The net itself is a drawing in index.html that never changes: it is there to aim at, and where the goalie leaves room is seen on the ice. Outside their zone the end of a rink stands there instead, with an arrow up either side of it: as simple, and never different either
class Net {
  constructor(el) { this.el = el; this.dot = el.querySelector('circle'); this.on = this.sides = false; this.clear(); }
  put(sides) { if (sides !== this.sides) { this.sides = sides; this.el.classList.toggle('sides', sides); } }
  clear() { this.mark = null; this.stay = 0; this.show(false); }
  show(on) { if (on !== this.on) { this.on = on; this.el.classList.toggle('on', on); } }
  // the corner a swipe has picked lights up, and the net stays a moment although the puck is gone
  lit(aim, high) { this.put(false); this.mark = { aim, high }; this.stay = 0.5; this.dot.setAttribute('cx', 88 + aim * 61); this.dot.setAttribute('cy', high > 0 ? 37 : 106); /* 0 and -1: low in the middle, between the legs */ this.dot.classList.add('on'); }
  // the same for a side
  side(aim) { this.put(true); this.mark = { aim, high: 0 }; this.stay = 0.5; this.dot.setAttribute('cx', 88 + aim * 50); this.dot.setAttribute('cy', 47); this.dot.classList.add('on'); }
  // live: may it be there at all just now?
  frame(M, dt, live) { if (this.stay > 0 && (this.stay -= dt) <= 0) { this.mark = null; this.dot.classList.remove('on'); } const net = live && !!shooter(M), way = live && !net && sided(M) && ready(M); if (!(this.stay > 0)) { if (net) this.put(false); else if (way) this.put(true); } this.show(live && (this.stay > 0 || net || way)); }
}
root.HockeyGhost = { SWIPE, Thumb, Net, shooter, sided };
})(typeof window !== 'undefined' ? window : globalThis);
