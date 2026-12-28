// The faceoff as the person sees it: a window at the bottom, under the thumb but clear of the edge of the glass, with the dot close up, two sticks and the linesman's hand. What a flick does is in engine.js (flick, face, drop);
// here it is only drawn, and nothing is kept but how often the words have been shown.
(function (root) {
'use strict';
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = q => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); }, FONT = '"Sofia Sans Extra Condensed","Arial Narrow",sans-serif';
const STAY = 0.6; // how long the window stays after the draw is decided: the Shoot button comes up there

class Draw {
  constructor(el, store) { this.el = el; this.g = el.getContext('2d'); this.store = store; this.told = +store.get('drawn', 0); this.on = false; this.was = null; this.men = []; }
  clear() { this.on = false; this.was = null; this.el.classList.remove('on'); } // another game
  // is there anything to show?
  live(M) { const D = M.faceoff; return !!D && M.user >= 0 && (M.state === 'faceoff' || M.state === 'play' && D.won >= 0 && M.t - D.over < STAY); }
  frame(M, dt) {
    const D = M.faceoff; if (D && D !== this.was) { this.was = D; this.time = 0; } const on = this.live(M);
    if (on !== this.on) { this.on = on; this.el.classList.toggle('on', on); if (!on && D && D.q[M.user] && this.told < 4) this.store.set('drawn', ++this.told); } if (!on) return;
    this.time = (this.time || 0) + dt; const d = Math.min(root.devicePixelRatio || 1, 2), W = this.el.clientWidth, H = this.el.clientHeight; if (!W) return; if (this.el.width !== Math.round(W * d)) { this.el.width = Math.round(W * d); this.el.height = Math.round(H * d); }
    this.g.setTransform(d, 0, 0, d, 0, 0); this.paint(M, D, W, H);
  }
  // A tap in the window means the man whose number is nearest, although he stands somewhere else on the ice: the way to him. null: not in the window, NaN: on the dot, which means nobody
  aim(x, y) {
    if (!this.on || !this.men.length) return null; const r = this.el.getBoundingClientRect(); if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
    const px = x - r.left - this.el.clientLeft, py = y - r.top - this.el.clientTop, W = this.el.clientWidth, H = this.el.clientHeight; if (Math.hypot(px - W / 2, py - H * 0.53) < 22 * H / 170) return NaN;
    return this.men.reduce((a, b) => Math.hypot(b.x - px, b.y - py) < Math.hypot(a.x - px, a.y - py) ? b : a).a;
  }
  paint(M, D, W, H) {
    const g = this.g, me = M.user, k = H / 170, cx = W / 2, cy = H * 0.53, [A, B] = [M.teams[me], M.teams[1 - me]], fell = D.down ? M.t - D.down : -1, q = D.q[me], foe = D.q[1 - me], won = D.won, since = won >= 0 ? M.t - D.over : -1;
    g.fillStyle = '#eef4f8'; g.fillRect(0, 0, W, H); g.lineCap = 'round';
    // decided: the ice turns a little green if it is ours, a little red if it is theirs. No words
    if (won >= 0) { const c = won === me ? '24,160,84' : '214,40,52', a = smooth(since / 0.12), w = g.createRadialGradient(cx, cy, 20 * k, cx, cy, W * 0.62); w.addColorStop(0, `rgba(${c},${0.1 * a})`); w.addColorStop(1, `rgba(${c},${0.42 * a})`); g.fillStyle = w; g.fillRect(0, 0, W, H); }
    g.strokeStyle = 'rgba(120,150,170,.28)'; g.lineWidth = 0.8; for (let i = 0; i < 9; i++) { const x = (i * 67 % 100) / 100 * W, y = (i * 41 % 100) / 100 * H; g.beginPath(); g.arc(x, y + 60 * k, 70 * k + i * 9, 4.2 + i * 0.13, 5.0 + i * 0.13); g.stroke(); }
    g.strokeStyle = '#c8323c'; g.lineWidth = 3.4 * k; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(cx + x * 50 * k, cy + y * 66 * k); g.lineTo(cx + x * 50 * k, cy + y * 30 * k); g.lineTo(cx + x * 96 * k, cy + y * 30 * k); g.stroke(); }
    g.fillStyle = '#c8323c'; g.beginPath(); g.arc(cx, cy, 25 * k, 0, TAU); g.fill(); g.fillStyle = '#eef4f8'; g.beginPath(); g.arc(cx, cy, 20 * k, 0, TAU); g.fill(); g.fillStyle = '#c8323c'; g.beginPath(); g.arc(cx, cy, 16 * k, 0, TAU); g.fill();
    // where the others are: a flick that way goes to them
    const c = A.sk.find(p => p.pos === 'C'), pk = M.fo; this.men = []; if (won < 0) for (const p of A.sk) if (p !== c) { const a = Math.atan2(p.y - pk[1], p.x - pk[0]), x = Math.sin(a) < -0.5 ? cx + (Math.cos(a) < 0 ? -1 : 1) * 92 * k : cx + Math.cos(a) * (W / 2 - 24), y = clamp(cy - Math.sin(a) * (H / 2 + 6), 40 * k, H - 15), hot = q && q.a !== null && Math.abs(Math.atan2(Math.sin(a - q.a), Math.cos(a - q.a))) < 0.5; this.men.push({ x, y, a }); g.save(); g.translate(x, y); g.rotate(-a); g.fillStyle = hot ? A.def.color : 'rgba(20,24,29,.3)'; g.beginPath(); g.moveTo(17, 0); g.lineTo(8, -7); g.lineTo(8, 7); g.fill(); g.rotate(a); g.fillStyle = hot ? A.def.color : 'rgba(20,24,29,.62)'; g.font = '800 17px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.a.num, 0, 1); g.restore(); }
    // the puck: in his hand, on its way down, on the dot, and off with whoever has won it
    let x = cx, y = cy, s = 1; const hand = smooth(1 - fell / 0.2), sway = Math.sin(this.time * 5.2) * 2.4 + Math.sin(this.time * 8.7) * 1.3; if (fell < 0) { x += sway; y += Math.cos(this.time * 4.1) * 1.6; s = 1.75; } else if (fell < 0.1) s = lerp(1.75, 1, fell / 0.1);
    let dir = null; if (won >= 0) { const P = M.puck, T = M.teams[won], mine = D.q[won]; dir = mine && mine.a !== null ? mine.a : P.pass && P.pass.to ? Math.atan2(P.pass.to.y - pk[1], P.pass.to.x - pk[0]) : -Math.PI / 2 * T.dir; const l = since * 620 * k; x += Math.cos(dir) * l; y -= Math.sin(dir) * l; }
    else if (fell > 0.1) { x += Math.sin(this.time * 41) * 1.7 * k; y += Math.cos(this.time * 37) * 1.4 * k; }
    // sticks: ours from below, theirs from above. They wait beside the dot and go for the puck
    const go = t => won >= 0 ? 1 : t < 0 ? 0 : smooth(t / 0.13), stick = (T, up, ang, t, won) => {
      const kit = T.def.kit || {}, m = go(t), side = up ? 1 : -1, rx = side * 27 * k, a = ang === null ? up * -0.3 : 0, sw = ang === null ? [side * -13 * m, 0] : [Math.cos(ang) * 30 * m, -Math.sin(ang) * 30 * m]; const bx = cx + lerp(rx, side * 9 * k, m) + sw[0] * k, by = cy + (up ? -5 : 5) * k + sw[1] * k, hx = cx + side * (58 + m * 9) * k, hy = up ? -6 * k : H + 6 * k, buzz = won === undefined && fell > 0.1 && fell < 0.9 ? Math.sin(this.time * 47 + side) * 1.8 * k : 0;
      const L = Math.atan2(by - hy, bx + buzz - hx); g.strokeStyle = 'rgba(20,30,40,.18)'; g.lineWidth = 9 * k; g.beginPath(); g.moveTo(hx + 7, hy + 7); g.lineTo(bx + 6 + buzz, by + 6); g.stroke(); g.strokeStyle = '#14181d'; g.lineWidth = 7.4 * k; g.beginPath(); g.moveTo(hx, hy); g.lineTo(bx + buzz, by); g.stroke(); g.strokeStyle = kit.trim || T.def.color; g.lineWidth = 2.6 * k; g.beginPath(); g.moveTo(lerp(hx, bx, 0.35), lerp(hy, by, 0.35)); g.lineTo(lerp(hx, bx, 0.62), lerp(hy, by, 0.62)); g.stroke();
      g.save(); g.translate(bx + buzz, by); g.rotate(L + side * (up ? 1 : 1) * (0.62 + a)); g.fillStyle = up ? '#f1f3f4' : '#0c0e11'; g.strokeStyle = '#0c0e11'; g.lineWidth = 1.6 * k; g.beginPath(); g.moveTo(-5 * k, -4.4 * k); g.quadraticCurveTo(22 * k, -9 * k, 42 * k, -2 * k); g.quadraticCurveTo(47 * k, 3 * k, 40 * k, 6.5 * k); g.quadraticCurveTo(18 * k, 3 * k, -5 * k, 5 * k); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = up ? 'rgba(20,28,38,.35)' : 'rgba(255,255,255,.28)'; g.lineWidth = 1.2 * k; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo((8 + i * 7) * k, -6.5 * k); g.lineTo((10 + i * 7) * k, 4.5 * k); g.stroke(); } g.restore();
      // glove and sleeve
      const gx = lerp(hx, bx, 0.2), gy = lerp(hy, by, 0.2); g.save(); g.translate(gx, gy); g.rotate(L); g.fillStyle = kit.glove || T.def.dark; g.strokeStyle = 'rgba(8,12,18,.7)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 0, 19 * k, 14 * k, 0, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.4; for (const o of [-6, 0, 6]) { g.beginPath(); g.moveTo(2 * k, o * k); g.lineTo(15 * k, o * k); g.stroke(); } g.fillStyle = kit.body || T.def.color; g.fillRect(-48 * k, -15 * k, 32 * k, 30 * k); g.fillStyle = kit.trim || '#fff'; g.fillRect(-29 * k, -15 * k, 7 * k, 30 * k); g.restore();
    };
    const off = won >= 0 ? null : 0; stick(B, 1, won === 1 - me ? dir : null, won >= 0 ? 1 : fell - (foe && foe.a !== null ? foe.r : 0.3), won >= 0 ? won : undefined); stick(A, 0, q && q.a !== null ? q.a : won === me ? dir : null, q && q.a !== null ? fell - q.r : won >= 0 ? 1 : -1, off === null ? won : undefined);
    g.fillStyle = `rgba(20,30,40,${s > 1 ? 0.2 : 0.3})`; g.beginPath(); g.ellipse(x + 9 * (s - 0.8), y + 11 * (s - 0.8), 12 * k * s, 12 * k * s, 0, 0, TAU); g.fill(); g.fillStyle = '#0d1014'; g.beginPath(); g.arc(x, y, 12 * k * s, 0, TAU); g.fill(); g.strokeStyle = '#3a4048'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 9.6 * k * s, 0, TAU); g.stroke();
    if (hand > 0) { const hx = lerp(W + 40, cx + 27 * k + sway, hand), hy = cy - 7 * k; g.fillStyle = '#f4f6f7'; g.fillRect(hx + 26 * k, hy - 13 * k, W, 27 * k); g.fillStyle = '#16191d'; for (let i = 0; i < 9; i++) g.fillRect(hx + (30 + i * 17) * k, hy - 13 * k, 8 * k, 27 * k); g.fillStyle = '#d9a98a'; g.strokeStyle = 'rgba(70,40,25,.55)'; g.lineWidth = 1.3; g.beginPath(); g.ellipse(hx + 17 * k, hy, 17 * k, 12 * k, 0, 0, TAU); g.fill(); g.stroke(); for (const o of [-7, 0, 7]) { g.beginPath(); g.ellipse(hx - 4 * k, hy + o * k, 13 * k, 4.3 * k, 0.1, 0, TAU); g.fill(); g.stroke(); } }
    // words, only until it is decided
    const say = won >= 0 ? '' : q && q.soon && q.a === null ? 'Too early' : q ? '' : this.told < 4 ? fell >= 0 ? 'Now!' : W < 260 ? 'Flick when it drops' : 'Flick to a teammate when the puck drops' : 'Faceoff';
    if (say) { let px = 21; do g.font = `800 ${px}px ` + FONT; while (g.measureText(say).width > W - 34 && --px > 11); g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(say).width + 20; g.fillStyle = q ? '#c8102e' : '#11161de6'; g.fillRect(cx - w / 2, 6, w, 26); g.fillStyle = '#fff'; g.fillText(say, cx, 20); }
  }
}
root.HockeyDraw = Draw;
})(window);
