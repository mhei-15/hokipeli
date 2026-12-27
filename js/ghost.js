// The puck to shoot with: what a finger that slides off it means (Thumb), and the ghost of the net that stands on it (Net), with the goalie as whoever shoots sees him. Where he is and how much of the net shows beside him
// comes from the engine (eye, sight and gap in engine.js), which counts a swiped shot by the same numbers. What a swipe does is in the engine as well (swipe). Runs in Node, but for paint().
(function (root) {
'use strict';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;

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

const MID = 88, TALL = 1.2, LOW = 1.2; // heights are drawn that much larger, as everywhere; LOW: how high the eye is, in feet, so that whoever is nearer than the net stands a little lower
class Net {
  constructor(el) { this.el = el; this.on = false; this.clear(); }
  clear() { this.who = null; this.at = null; this.off = [0, 0]; this.down = 0; this.mark = null; this.stay = 0; this.key = ''; this.show(false); }
  show(on) { if (on !== this.on) { this.on = on; this.el.classList.toggle('on', on); } }
  // the corner a swipe has picked lights up, and the net stays a moment although the puck is gone
  lit(aim, high) { this.mark = { aim, high, t: 0 }; this.stay = 0.4; this.key = ''; }
  // live: may it be there at all just now?
  frame(M, dt, live) {
    const p = live ? shooter(M) : null; if (this.stay > 0) this.stay -= dt; if (this.mark && (this.mark.t += dt) > 0.7) this.mark = null;
    if (!live || !p && !(this.stay > 0)) { this.who = null; this.show(false); return; }
    // From one man to the next it goes over quickly, instead of jumping
    if (p) { const e = M.eye(p); if (this.who && this.who !== p) this.off = [this.at[0] - e[0], this.at[1] - e[1]]; else if (!this.who) this.off = [0, 0]; this.who = p; const k = Math.exp(-dt / 0.05); this.off = this.off.map(v => Math.abs(v) < 0.05 ? 0 : v * k); this.at = [e[0] + this.off[0], e[1] + this.off[1]]; }
    if (!this.at) return; const T = M.teams[M.user], D = M.teams[1 - M.user], fresh = !this.on; this.see(M, D); this.down = fresh ? this.S.down : lerp(this.down, this.S.down, 1 - Math.exp(-dt / 0.05)); this.show(true); this.paint(D.out ? null : D.g, T);
  }
  see(M, D) { return this.S = M.sight(this.at[0], this.at[1], D.g); }
  // The canvas reaches further towards the middle of the screen than the net does, for a goalie who is caught out there. MID: the middle of the net, in pixels from the side of the screen the puck is on
  get mid() { return document.body.classList.contains('lefty') ? MID : this.el.clientWidth - MID; }
  // where things are on the canvas, in its own pixels: feet across from the middle of the net, height in feet, and how much larger it looks than at the net
  spot(x, z, q) { const k = this.k; return [this.mid + x * k, this.H - 20 - (LOW + (z * TALL - LOW) * q) * k]; }
  paint(g, T) {
    const el = this.el, d = Math.min(root.devicePixelRatio || 1, 2), W = this.W = el.clientWidth, H = this.H = el.clientHeight; if (!W) return; const S = this.S; this.k = 25.5 * Math.min(1, 3.2 / Math.max(...S.posts.map(p => Math.abs(p[0]))), 1.13 / Math.max(...S.posts.map(p => p[1])), g ? Math.max(0.7, 1.4 / S.g[1]) : 1); /* from close in, all of it a little smaller, or there would be no room for him */ const m = this.mark, key = [W, d, g ? S.g.map(v => v.toFixed(2)) : '', S.posts.map(p => p.map(v => v.toFixed(2))), this.down.toFixed(2), m ? m.t : '', this.mid].join(); if (key === this.key) return; this.key = key;
    if (el.width !== Math.round(W * d)) { el.width = Math.round(W * d); el.height = Math.round(H * d); } const c = el.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.lineJoin = c.lineCap = 'round';
    const line = (L, w, s, close) => { c.beginPath(); for (const p of L) c.lineTo(...p); if (close) c.closePath(); c.lineWidth = w; c.strokeStyle = s; c.stroke(); };
    // the net: two posts and the bar
    const [a, b] = S.posts, N = [this.spot(a[0], 0, a[1]), this.spot(a[0], 4, a[1]), this.spot(b[0], 4, b[1]), this.spot(b[0], 0, b[1])]; line(N, 6, 'rgba(255,255,255,.55)'); line(N, 3, 'rgba(200,16,46,.85)');
    if (g) { const low = Math.max(0, this.spot(0, 0, S.g[1])[1] - H + 4) /* right in front of him his feet would be below the canvas */, O = outline(this.down, g.a.left ? 1 : -1).map(([x, z]) => { const q = this.spot(S.g[0] + x * S.g[1], z / TALL, S.g[1]); return [q[0], q[1] - low]; }); c.beginPath(); const n = O.length; for (let i = 0; i <= n; i++) { const p = O[i % n], q = O[(i + 1) % n], x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2; i ? c.quadraticCurveTo(p[0], p[1], x, y) : c.moveTo(x, y); } c.closePath(); c.fillStyle = 'rgba(13,30,56,.2)'; c.fill(); c.lineWidth = 4.5; c.strokeStyle = 'rgba(255,255,255,.6)'; c.stroke(); c.lineWidth = 2; c.strokeStyle = 'rgba(13,30,56,.9)'; c.stroke(); }
    if (m) { const side = m.aim || 0, p = side ? S.posts[(side > 0) === (b[0] > a[0]) ? 1 : 0] : [(a[0] + b[0]) / 2, 1], [x, y] = this.spot(p[0] - side * 0.55, m.high > 0 ? 3.4 : 0.45, p[1]), f = 1 - clamp((m.t - 0.45) / 0.25, 0, 1); c.globalAlpha = f; c.beginPath(); c.arc(x, y, lerp(17, 9, clamp(m.t / 0.12, 0, 1)), 0, 7); c.fillStyle = '#ffc629'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#11161d'; c.stroke(); c.globalAlpha = 1; }
    // what reaches beyond it fades out instead of being cut off
    if (g) { const l = this.mid === MID, x = l ? W : 0, f = c.createLinearGradient(x, 0, l ? W - 34 : 34, 0); f.addColorStop(0, '#000'); f.addColorStop(1, '#0000'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = f; c.fillRect(l ? W - 34 : 0, 0, 34, H); c.globalCompositeOperation = 'source-over'; }
  }
}
// The goalie from in front, in feet from his middle and as high as he is drawn, on his feet and down on his pads (dn 0 to 1): as wide as PICK.WIDE in the engine says he looks. hs: the side of the picture his glove is on
const UP = [[0.12, 0.5], [0.3, 0], [1.4, 0], [1.6, 0.5], [1.3, 1.5], [1.0, 2.2], [1.25, 2.35], [1.7, 2.5], [1.75, 3.3], [1.35, 3.55], [1.2, 3.75], [0.95, 4.1], [0.3, 4.1], [0.5, 4.3], [0.42, 4.85], [0.12, 4.95]];
const DOWN = [[0.05, 0.3], [0.3, 0], [2.2, 0], [2.5, 0.4], [2.2, 1.05], [1.0, 1.05], [1.15, 1.35], [1.5, 1.5], [1.5, 2.3], [1.15, 2.6], [1.1, 2.85], [1.05, 3.2], [0.45, 3.3], [0.55, 3.5], [0.45, 3.9], [0.12, 4]];
function outline(dn, hs) { const half = s => UP.map(([x, z], i) => { const hand = i > 5 && i < 12 && s === hs ? 0.1 : 0; return [s * (lerp(x, DOWN[i][0], dn) - hand), lerp(z, DOWN[i][1], dn) - hand]; }); return [...half(-1), ...half(1).reverse()]; }
root.HockeyGhost = { SWIPE, Thumb, Net, shooter, outline };
})(typeof window !== 'undefined' ? window : globalThis);
