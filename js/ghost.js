// The puck to shoot with: what a finger that slides off it means (Thumb), and when the ghost of the net that stands on it is there (Net). What a swipe does is in engine.js (swipe). Runs in Node, but for Net
(function (root) {
'use strict';
// In pixels of the page and seconds. FAR: so far a finger has to get within IN to be a swipe and no tap: the skin of a thumb that only taps rolls a few pixels, and one that rests creeps. HIGH: from so many degrees up it
// is a top corner, on the side where the net reaches further out and on the other one, where its corners are steeper above the puck, and LOWER: so many more for every pixel a finger was pulled back, as it starts from further down. BACK: from so many degrees down it is pulled back. UP: so many degrees to either side of straight up he picks the side himself. SURE, SOON: until it has come so far, or for so long, the way it goes may still change the corner
const SWIPE = { FAR: 18, IN: 0.15, HIGH: [33, 38], LOWER: 0.13, BACK: 40, UP: 7, SURE: 60, SOON: 0.09 };
class Thumb {
  // lean: how far the net stands to the side of the puck, in pixels: straight up is towards the middle of its bar
  constructor(x, y, t, lean = 0) { this.L = [[x, y, t]]; this.y = y; this.lean = lean; this.back = false; this.from = null; this.was = ''; }
  // the finger has moved. { back: true } it is being pulled back, { aim, high } a corner, null nothing new
  move(x, y, t) {
    const L = this.L; let q = this.from;
    if (this.back && !q && y - L[0][1] >= Math.abs(x - L[0][0]) * 0.8) { this.L = [[x, y, t]]; return null; } // still on its way back
    if (q) { if (t - q[2] > SWIPE.SOON || q[3]) return null; } else { L.push([x, y, t]); while (L.length > 2 && t - L[0][2] > SWIPE.IN) L.shift(); q = L.find(p => t - p[2] <= SWIPE.IN && Math.hypot(x - p[0], y - p[1]) >= SWIPE.FAR); if (!q) return null; }
    const dx = x - q[0], up = q[1] - y, a = Math.atan2(up, Math.abs(dx)) * 180 / Math.PI;
    if (!this.from) { if (a < -SWIPE.BACK) { if (this.back) return null; this.back = true; this.L = [[x, y, t]]; return { back: true }; } this.from = q = [q[0], q[1], t, false]; }
    if (Math.hypot(dx, up) > SWIPE.SURE) q[3] = true;
    const mid = Math.atan2(dx - this.lean * up / 140, up) * 180 / Math.PI, high = a >= SWIPE.HIGH[dx * this.lean < 0 ? 1 : 0] + (this.back ? (q[1] - this.y) * SWIPE.LOWER : 0) ? 1 : -1, aim = high > 0 && Math.abs(mid) < SWIPE.UP ? 0 : mid < 0 ? -1 : 1, k = aim + ' ' + high; // 140: how high over the puck the bar is
    if (k === this.was) return null; this.was = k; return { aim, high };
  }
}

// Who would shoot, if a finger went now: the man with the puck, or the one a pass is on its way to, in front of the net in their zone. M as it is on this phone (turn.js)
function shooter(M) {
  if (M.user < 0 || M.state !== 'play' || M.phase || M.pucks || M.marks || M.solo) return null; const T = M.teams[M.user], pk = M.puck, P = pk.pass, p = pk.c || P && P.to; if (!p || p.team !== T.id || p.pos === 'G' || pk.y * T.dir < 25 && pk.c) return null;
  const y = M.eye(p)[1] * T.dir; return y > 27 && y < 87.5 ? p : null;
}

// The net itself is a drawing in index.html that never changes: it is there to aim at, and where the goalie leaves room is seen on the ice
class Net {
  constructor(el) { this.el = el; this.dot = el.querySelector('circle'); this.on = false; this.clear(); }
  clear() { this.mark = null; this.stay = 0; this.show(false); }
  show(on) { if (on !== this.on) { this.on = on; this.el.classList.toggle('on', on); } }
  // the corner a swipe has picked lights up, and the net stays a moment although the puck is gone
  lit(aim, high) { this.mark = { aim, high }; this.stay = 0.5; this.dot.setAttribute('cx', 88 + aim * 64); this.dot.setAttribute('cy', high > 0 ? 20 : 111); this.dot.classList.add('on'); }
  // live: may it be there at all just now?
  frame(M, dt, live) { if (this.stay > 0 && (this.stay -= dt) <= 0) { this.mark = null; this.dot.classList.remove('on'); } this.show(live && (this.stay > 0 || !!shooter(M))); }
}
root.HockeyGhost = { SWIPE, Thumb, Net, shooter };
})(typeof window !== 'undefined' ? window : globalThis);
