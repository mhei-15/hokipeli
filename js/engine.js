// Match engine: rink, skating, puck, rules. No drawing and no sound in here, so it also runs headless.
// Units are feet and seconds. World frame: x -42.5..42.5, y -100..100. Team 0 attacks +y, team 1 attacks -y.
// A team's local frame is world * team.dir, so "up ice" is always +y and the left wing is always -x.
(function (root) {
'use strict';

const RINK = { W: 42.5, H: 100, CR: 28, GL: 89, BL: 25, NW: 3, ND: 3.7, NH: 4 };
const G = {
  passMin: 50, passMax: 86, wrist: 119, slap: 154, friction: 5.2, drag: 0.06,
  accel: 21, brake: 27, turn: 30, vmax: 27, carry: 0.86, // carry: top speed with the puck, as a share of without it. On open ice see laden()
  poke: 0.2, pickup: 3.1, period: 120, fall: 32, hop: 0.4, // hop: how much of its fall a frozen puck bounces back with
  hold: 3.5 // how long a goalie may stand with the puck before he covers it
};

// ---------- maths ----------
// Browsers may round Math.sin and the like as they please, and Safari and Chrome do differ in the last digit. That is enough for two phones with the same
// taps to be playing different games within seconds. + - * / and Math.sqrt are the same everywhere, so everything the match needs is worked out from those.
// Use these in engine.js, ai.js, solo.js and shootout.js, never Math.sin, cos, atan2, exp, log, pow, hypot or ** (test/same.js looks for them)
const HALF = 1.57079632673412561417, REST = 6.07710050650619224932e-11, LN2 = 0.693147180369123816490, LNR = 1.90821492927058770002e-10; // a quarter turn and ln 2, each in two parts
const wave = (r, odd) => { const z = r * r; return odd
  ? 1 - z * (0.5 - z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 - z * 1.13596475577881948265e-11))))))
  : r + r * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10))))); };
const turn = (a, q) => { const n = Math.floor(a / (Math.PI / 2) + 0.5), k = n + q & 3, v = wave(a - n * HALF - n * REST, k & 1); return k > 1 ? -v : v; };
const sin = a => turn(a, 0), cos = a => turn(a, 1);
const arc = q => { // atan for q >= 0
  let b = 0; if (q > 2.4375) { b = 1.57079632679489655800; q = -1 / q; } else if (q > 1.1875) { b = 9.82793723247329054082e-1; q = (q - 1.5) / (1 + 1.5 * q); } else if (q > 0.6875) { b = 7.85398163397448278999e-1; q = (q - 1) / (q + 1); } else if (q > 0.4375) { b = 4.63647609000806093515e-1; q = (2 * q - 1) / (2 + q); }
  const z = q * q; return b + (q - q * z * (3.33333333333329318027e-1 + z * (-1.99999999998764832476e-1 + z * (1.42857142725034663711e-1 + z * (-1.11111104054623557880e-1 + z * (9.09088713343650656196e-2 + z * (-7.69187620504482999495e-2 + z * (6.66107313738753120669e-2 + z * (-5.83357013379057348645e-2 + z * (4.97687799461593236017e-2 + z * (-3.65315727442169155270e-2 + z * 1.62858201153657823623e-2)))))))))));
};
const atan2 = (y, x) => { if (y === 0) return x < 0 ? Math.PI : 0; const a = x === 0 ? Math.PI / 2 : arc(Math.abs(y / x)), b = x < 0 ? Math.PI - a : a; return y < 0 ? -b : b; };
const exp = v => { if (v < -700) return 0; const n = Math.floor(v / LN2 + 0.5), r = v - n * LN2 - n * LNR; let s = 1; for (let i = 13; i > 0; i--) s = 1 + s * r / i; for (let i = n; i > 0; i--) s *= 2; for (let i = n; i < 0; i++) s *= 0.5; return s; };
const log = v => { let n = 0; while (v > 1.4142135623730951) { v /= 2; n++; } while (v < 0.7071067811865476) { v *= 2; n--; } const s = (v - 1) / (v + 1), z = s * s; let t = 0; for (let i = 23; i > 0; i -= 2) t = t * z + 1 / i; return n * LN2 + (2 * s * t + n * LNR); }; // for v > 0
const pow = (v, e) => v > 0 ? exp(e * log(v)) : 0; // for v >= 0
const hyp = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// Something that follows something else, and has most of the way behind it after s seconds: how much of what is left it makes up in a step of dt. A step is always as long as the last one, so this is worked out once
const easing = s => { let at = 0, k = 0; return dt => { if (dt !== at) { at = dt; k = 1 - exp(-dt / s); } return k; }; };
const EASE_ONE = easing(0.04), EASE_AT = easing(0.08), EASE_SPOT = easing(0.22), EASE_LEAN = easing(0.1), EASE_PUSH = easing(0.12), EASE_GLIDE = easing(0.2); // in move()
const lerp = (a, b, t) => a + (b - a) * t;
const sgn = v => v < 0 ? -1 : 1;
const angDiff = (a, b) => { let d = a - b; if (d >= Math.PI * 2 || d <= -Math.PI * 2) d %= Math.PI * 2; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// Distance to the boards (positive inside) and the inward normal there.
function board(x, y) {
  const ax = Math.abs(x), ay = Math.abs(y), cx = RINK.W - RINK.CR, cy = RINK.H - RINK.CR;
  if (ax > cx && ay > cy) {
    const dx = ax - cx, dy = ay - cy, l = hyp(dx, dy) || 1e-6;
    return { d: RINK.CR - l, nx: -sgn(x) * dx / l, ny: -sgn(y) * dy / l };
  }
  const dx = RINK.W - ax, dy = RINK.H - ay;
  return dx < dy ? { d: dx, nx: -sgn(x), ny: 0 } : { d: dy, nx: 0, ny: -sgn(y) };
}


// Boards slow a puck by how hard it is pressed against them, so one that meets them at a shallow angle slides on round the corner
const rub = (tx, ty, vn, e) => { const t = Math.sqrt(tx * tx + ty * ty); return t > 0.01 ? Math.max(0, 1 + vn * (1 + e) * 0.1 / t) : 1; };
// Speed after meeting the boards. The harder it hits, the more of it the boards swallow. The AI uses this too when it looks ahead.
function bounce(vx, vy, nx, ny, dump) { const vn = vx * nx + vy * ny, tx = vx - vn * nx, ty = vy - vn * ny, e = dump === 2 ? 0.27 : dump ? 0.42 : clamp(0.55 + vn * 0.0035, 0.24, 0.52), q = rub(tx, ty, vn, e) * (dump === 2 && vn < -14 ? 0.9 : dump === 3 ? GLASS : 1); /* 2: a slap dump comes in high, meets the glass and drops. 3: a clear up on the glass, which takes the more of it as it is meant to. */ return [tx * q - vn * e * nx, ty * q - vn * e * ny]; }
const GLASS = 0.69; // how much of its speed along the boards a clear keeps when it meets the glass, the first time only: it is to get out, not all the way down
// Is a net in the way between two points? Nobody reaches the puck through it.
const caged = (x0, y0, x1, y1) => { for (const e of [-1, 1]) if ((y0 * e > 86 || y1 * e > 86) && segBox(x0, y0 * e, x1, y1 * e, 3.05, 89.2, 92.8)) return true; return false; };

const SHIFT = { LONG: 20, WHISTLE: 20, WORN: 35, DEEP: 30, NEAR: 20, ROOM: 3, SOON: 0.4, FAR: 90, FREE: 14, QUICK: 26 }; // line changes in play, see change(). LONG: nobody goes sooner than this, in seconds, WHISTLE: and at a whistle they all go after this, WORN: who has been out for longer takes a little more risk. DEEP: how far up the ice the puck is to be, in feet. NEAR, ROOM: how far from the bench whoever changes may be when they have the puck: this far, and so much more for every foot it is beyond their line; SOON: by where it will be in so many seconds. FAR: and never further than this. With the puck on its way up the ice, their nearest man FREE ft from it: only who is QUICK ft away, or nearer
// Tired legs. p.shT is how long somebody has been out, in seconds, and how tired that has made him. A team stuck in its own zone at even strength tires faster: STUCK so many seconds more every second, all of it once the puck has
// been in there for SOON seconds (T.pin), but not while it has the puck itself. On the bench REST of them go away every second (T.rest), so nobody is fresh after a short rest, and in play nobody comes on for a man unless he is FRESH seconds less tired than that one (at a whistle nobody who is clearly more tired: dress()). FROM, PER, MOST: from when on he skates slower, one part in PER for
// every second more, and how much at most, KILL: a man short. HEAVY: between these two he gets dull as well: he sees later that the puck has changed hands (LATE), is slower to follow the play (LAG), and his stick (STICK) and his body (BODY) find the puck less often. NET: and how much their goalie lacks by then, in feet of reach (sees()), SET: against so much more while they are rested, so that there are no more goals in all. BAR: between these two the bar on the scoreboard runs out. Nobody decides anything worse for it
const TIRED = { STUCK: 3, SOON: 4, REST: 2.5, FRESH: 15, FROM: 24, PER: 260, MOST: 0.16, KILL: 0.09, HEAVY: [30, 60], LATE: 1, LAG: 0.65, STICK: 0.45, BODY: 0.45, NET: 0.5, SET: 0.17, BAR: [16, 66] };
// A team that has only five skaters (T.thin: one line and one pair, in the career now and then in beer league) has nobody to change with. They know it and save their legs: they tire only PACE times as fast as anybody else, and rest as slowly, but neither a break nor overtime makes them fresh again. So they begin as ever and have nothing left in the third
const THIN = { PACE: 0.45 };
const LADEN = [0.07, 0.55], laden = p => p.ice ? 1 - clamp(LADEN[0] + LADEN[1] * (p.a.speed - 1), LADEN[0], 1 - G.carry) : G.carry; // his top speed with the puck, as a share of without it. With open ice before him (p.ice, carry() in ai.js) it costs an ordinary man 7%, and more the faster he is, as it has to be kept up with, but never more than with somebody in his way
const weary = p => clamp((p.shT - TIRED.FROM) / TIRED.PER, 0, p.T.box.length ? TIRED.KILL : TIRED.MOST), dull = t => clamp((t - TIRED.HEAVY[0]) / (TIRED.HEAVY[1] - TIRED.HEAVY[0]), 0, 1), heavy = p => p.T.box.length ? 0 : dull(p.shT); // how much of his speed is gone, and how dull he is, 0 to 1. A man short only the speed counts, and less of it: power plays score often enough
const POS = ['LW', 'C', 'RW', 'LD', 'RD'], ALL = [...POS, 'XF']; // XF: the extra attacker when the goalie is pulled
const FOULS = ['Tripping', 'Hooking', 'Slashing', 'Holding', 'Interference'];

// Bodies are drawn BODY times life size; clip coordinates are in those body units.
const BODY = 1.62;
// Shooting motions, for a left shot, in the "aim frame": x points at the target, y to the shooter's left. t = 0 is contact. Feet, on a man of six feet.
// A key: t, turn [chest, hips] from the target, blade [x, y, lift], hips [x, y, height], top hand [x, y, height over the hips], front foot [x, y, lift], back foot [x, y, lift],
// back knee [x, y, on the ice 0..1], trunk [lean the way he faces, lean at the target], shaft [how far down it the lower hand is, how much it bows]. A blade's height is 3.5 times its lift squared
const AT = { turn: 1, blade: 3, hips: 6, hand: 9, front: 12, back: 15, knee: 18, trunk: 21, shaft: 23 }, clip = (pre, post, keys) => ({ pre, post, keys: keys.map(k => k.flat()) });
const CLIPS = {
  // the wrist shot, keyed from slow motion of a real one: the puck is dragged out behind the hip, he stands on the stick-side leg and tucks the
  // other skate up behind him, the top hand pulls high and away, and the stick ends up wrapped round his far side
  snap: clip(0.18, 0.72, [
    [-0.18, [0.45, 0.3], [1.6, 1.75, 0], [-0.2, 0.04, 2.72], [0.8, -0.25, 0.28], [0.4, -0.5, 0], [-0.25, 0.42, 0], [0, 0.45, 0], [0.5, 0], [1.6, 0]],
    [-0.08, [1.0, 0.45], [-0.3, 2.7, 0], [-0.3, 0.22, 2.66], [0.62, -0.42, 0.3], [0.5, -0.56, 0], [-0.2, 0.34, 0], [0, 0.4, 0], [0.5, 0], [1.7, 0.15]],
    [0, [0.62, 0.35], [1.75, 2.25, 0], [0.02, 0.24, 2.66], [0.52, -0.55, 0.4], [0.1, -0.58, 0.35], [-0.02, 0.26, 0], [0.1, 0.35, 0], [0.5, 0], [1.7, 0.62]],
    [0.05, [0.16, 0.2], [2.95, 1.2, 0.18], [0.24, 0.12, 2.72], [0.7, -0.98, 0.5], [-0.5, -0.52, 0.95], [0.04, 0.2, 0], [0.2, 0.3, 0], [0.48, 0], [1.6, 0.2]],
    [0.13, [-0.36, 0], [2.8, -0.3, 0.78], [0.34, 0.02, 2.76], [0.98, -0.9, 0.84], [-0.78, -0.42, 1.2], [0.06, 0.18, 0], [0.2, 0.3, 0], [0.45, 0], [1.6, 0]],
    [0.32, [-0.42, -0.05], [2.45, -1.0, 0.98], [0.3, 0, 2.76], [0.95, -0.76, 0.98], [-0.66, -0.44, 1.05], [0.04, 0.2, 0], [0.2, 0.3, 0], [0.45, 0], [1.6, 0]],
    [0.5, [-0.2, 0], [2.5, -0.35, 0.46], [0.08, 0, 2.74], [0.92, -0.52, 0.6], [0.05, -0.5, 0.4], [-0.05, 0.3, 0], [0.1, 0.35, 0], [0.48, 0], [1.5, 0]],
    [0.72, [0, 0], [2.6, 0.7, 0], [-0.4, 0, 2.86], [0.9, -0.3, 0.2], [0.3, -0.4, 0], [-0.3, 0.45, 0], [0, 0.45, 0], [0.74, 0], [1.4, 0]]]),
  // the wrist shot on the move from his strong side, from slow motion: the puck far out on the forehand, a long push off the stick-side leg until it trails straight
  // behind him on its toe, his chest well over the other skate, and the stick out at the target
  drive: clip(0.18, 0.72, [
    [-0.18, [0.35, 0.3], [1.5, 2.4, 0], [-0.2, 0.1, 2.62], [0.85, 0.1, 0.25], [0.25, -0.35, 0], [-0.1, 0.5, 0], [0, 0.45, 0], [0.58, 0], [1.9, 0]],
    [-0.08, [0.8, 0.45], [0, 2.85, 0], [-0.15, 0.15, 2.56], [0.6, 0.1, 0.3], [0.65, -0.35, 0], [-0.75, 0.5, 0], [0, 0.4, 0], [0.62, 0.08], [2.0, 0.2]],
    [0, [0.48, 0.3], [1.75, 2.3, 0], [0.05, 0.05, 2.5], [0.95, -0.1, 0.7], [0.95, -0.35, 0], [-1.4, 0.45, 0], [0, 0.4, 0], [0.6, 0.2], [1.9, 0.6]],
    [0.05, [0.2, 0.2], [3.4, 1.5, 0.3], [0.2, 0, 2.44], [1.25, -0.1, 0.75], [1.05, -0.35, 0], [-1.62, 0.42, 0], [0, 0.4, 0], [0.58, 0.26], [2.0, 0.15]],
    [0.12, [0, 0.1], [5.0, 0.6, 0.88], [0.3, -0.05, 2.4], [1.45, -0.1, 0.72], [1.1, -0.35, 0], [-1.85, 0.4, 0.08], [0, 0.4, 0], [0.56, 0.3], [2.1, 0]],
    [0.28, [-0.15, 0.05], [5.1, 0.1, 1.1], [0.35, -0.05, 2.42], [1.45, -0.1, 0.78], [1.05, -0.35, 0], [-1.88, 0.38, 0.12], [0, 0.4, 0], [0.55, 0.28], [2.1, 0]],
    [0.46, [-0.1, 0], [4.4, 0.3, 0.8], [0.2, 0, 2.62], [1.2, -0.2, 0.6], [0.7, -0.38, 0], [-1.25, 0.42, 0.1], [0, 0.45, 0], [0.52, 0.12], [1.8, 0]],
    [0.72, [0, 0], [2.6, 0.7, 0], [-0.4, 0, 2.86], [0.9, -0.3, 0.2], [0.3, -0.4, 0], [-0.3, 0.45, 0], [0, 0.45, 0], [0.74, 0], [1.4, 0]]]),
  // the snapshot, from slow motion as well: puck back behind the skates, then he drops into a lunge on the other leg, the back knee close to the ice,
  // drives the top hand forward and cuts the stick short in front of his chest, blade up
  quick: clip(0.18, 0.72, [
    [-0.18, [0.4, 0.3], [0.9, 2.05, 0], [-0.15, 0, 2.62], [0.75, -0.2, 0.25], [0.5, -0.45, 0], [-0.6, 0.15, 0], [-0.4, 0.05, 0], [0.45, 0], [1.8, 0]],
    [-0.09, [0.9, 0.5], [-0.85, 2.45, 0], [-0.1, -0.05, 2.36], [0.55, -0.05, 0.35], [1.05, -0.45, 0], [-1.45, 0.1, 0], [-0.45, 0.05, 0.15], [0.45, 0.05], [2.0, 0.2]],
    [0, [0.45, 0.35], [1.75, 2.25, 0], [0.05, -0.1, 2.1], [1.15, -0.25, 1.0], [1.5, -0.45, 0], [-2.0, 0.1, 0], [-0.5, 0.05, 0.6], [0.32, 0.1], [1.7, 0.8]],
    [0.04, [0.1, 0.2], [3.3, 1.3, 0.4], [0.1, -0.1, 2.0], [1.3, -0.3, 0.95], [1.55, -0.45, 0], [-2.05, 0.1, 0], [-0.5, 0.05, 0.8], [0.28, 0.08], [1.4, 0.3]],
    [0.09, [-0.15, 0.1], [4.5, 0.3, 0.98], [0.12, -0.1, 1.96], [1.3, -0.3, 0.8], [1.6, -0.45, 0], [-2.05, 0.1, 0], [-0.5, 0.05, 0.85], [0.26, 0.05], [1.15, 0]],
    [0.22, [-0.2, 0.05], [4.6, -0.1, 1.1], [0.12, -0.1, 1.96], [1.25, -0.3, 0.78], [1.6, -0.45, 0], [-2.0, 0.1, 0], [-0.5, 0.05, 0.85], [0.25, 0.03], [1.1, 0]],
    [0.42, [-0.1, 0], [4.3, 0.1, 0.92], [0.05, -0.05, 2.2], [1.15, -0.3, 0.6], [1.2, -0.45, 0], [-1.5, 0.15, 0], [-0.4, 0.1, 0.4], [0.35, 0], [1.2, 0]],
    [0.72, [0, 0], [2.6, 0.7, 0], [-0.4, 0, 2.86], [0.9, -0.3, 0.2], [0.3, -0.4, 0], [-0.3, 0.45, 0], [0, 0.45, 0], [0.74, 0], [1.4, 0]]]),
  // the one-timer, from film too: stick up behind him and the top hand down at his hip, a long step at the target, and the puck is hit back between
  // his skates while the back knee goes down. The top hand ends beside his ear, the lower arm straight at the target
  one: clip(0.44, 1.0, [
    [-0.44, [1.1, 0.8], [-1.2, 1.7, 0.6], [0, 0, 2.8], [0.1, 0.7, 0.1], [0.5, -0.3, 0], [-0.6, -0.2, 0], [0.2, -0.1, 0], [0.35, 0], [2.0, 0]],
    [-0.28, [1.5, 1.05], [-3.2, 0.6, 1.35], [0, 0, 2.7], [-0.5, 0.6, 0.05], [0.9, -0.3, 0], [-0.8, -0.2, 0], [0.2, -0.1, 0], [0.4, 0], [2.4, 0]],
    [-0.15, [1.55, 1.0], [-3.4, 1.3, 1.12], [0.2, 0, 2.45], [-0.2, 0.7, 0.1], [1.75, -0.25, 0], [-0.95, -0.2, 0], [0.3, -0.1, 0], [0.5, 0], [2.4, 0]],
    [-0.07, [1.3, 0.85], [-2.7, 2.2, 0.5], [0.45, 0, 2.25], [0.75, 0.85, 0.5], [2.35, -0.25, 0], [-1.1, -0.2, 0], [0.4, -0.1, 0.15], [0.5, 0], [2.2, 0]],
    [0, [0.8, 0.55], [0.55, 2.65, 0], [0.6, 0, 2.1], [1.55, 1.05, 1.45], [2.65, -0.2, 0], [-1.1, -0.2, 0], [0.35, -0.05, 0.5], [0.36, 0], [2.1, 0.9]],
    [0.04, [0.45, 0.4], [2.6, 2.0, 0.08], [0.62, 0, 1.96], [1.5, 0.8, 1.5], [2.75, -0.2, 0], [-1.1, -0.2, 0], [0.4, -0.05, 0.8], [0.3, -0.04], [2.1, 0.6]],
    [0.08, [0.15, 0.25], [3.9, 1.1, 0.38], [0.62, 0, 1.86], [1.35, 0.5, 1.45], [2.75, -0.2, 0], [-1.1, -0.2, 0], [0.4, -0.05, 1], [0.22, -0.08], [2.2, 0.1]],
    [0.16, [-0.2, 0.1], [5.0, 0.4, 0.95], [0.6, 0, 1.8], [1.1, 0.1, 1.4], [2.75, -0.2, 0], [-1.1, -0.2, 0], [0.4, -0.05, 1], [0.16, -0.12], [2.3, 0]],
    [0.34, [-0.3, 0.05], [4.9, 0, 1.16], [0.6, 0, 1.8], [1.0, -0.1, 1.4], [2.65, -0.2, 0], [-1.1, -0.2, 0], [0.4, -0.05, 1], [0.16, -0.12], [2.3, 0]],
    [0.6, [-0.2, 0.05], [4.6, 0.2, 0.95], [0.55, 0, 1.85], [1.05, -0.1, 1.1], [2.4, -0.25, 0], [-1.0, -0.15, 0], [0.5, 0, 0.9], [0.22, -0.05], [2.1, 0]],
    [0.82, [0, 0], [3.2, 0.5, 0.2], [0.2, 0, 2.3], [0.9, -0.2, 0.5], [1.1, -0.35, 0], [-0.65, 0.1, 0], [0.1, 0.2, 0.3], [0.4, 0], [1.7, 0]],
    [1.0, [0, 0], [2.6, 0.7, 0], [-0.4, 0, 2.86], [0.9, -0.3, 0.2], [0.3, -0.4, 0], [-0.3, 0.45, 0], [0, 0.45, 0], [0.74, 0], [1.4, 0]]]),
  // the slap shot, from film: the lower arm straight back at the height of his shoulder, the blade over his head and the top hand down at the hip. Then the top hand comes up to
  // his chin and everything goes over the front skate, the back leg straight behind him and off the ice, and the stick ends up pointing at the target, not round his back
  slap: clip(0.38, 0.7, [
    [-0.38, [0.6, 0.5], [1.5, 1.9, 0], [-0.15, 0, 2.75], [0.8, 0.1, 0.25], [0.45, -0.35, 0], [-0.5, 0.1, 0], [-0.1, 0.1, 0], [0.45, 0], [1.8, 0]],
    [-0.2, [1.5, 1.0], [-3.3, 0.5, 1.34], [-0.35, 0, 2.72], [-0.8, 0.55, 0.05], [0.8, -0.25, 0], [-1.0, -0.1, 0], [0, 0, 0], [0.36, 0.05], [2.4, 0]],
    [-0.11, [1.5, 0.95], [-3.5, 1.7, 0.95], [-0.25, 0, 2.56], [-0.1, 0.7, 0.15], [1.45, -0.2, 0], [-1.25, -0.1, 0], [0, 0, 0], [0.42, 0.18], [2.3, 0]],
    [-0.05, [1.2, 0.75], [-1.8, 2.6, 0.12], [-0.15, 0.05, 2.5], [1.0, 0.8, 0.9], [1.8, -0.2, 0], [-1.7, -0.1, 0], [0, 0, 0], [0.46, 0.38], [2.1, 0.15]],
    [0, [0.85, 0.5], [0.55, 2.7, 0], [-0.05, 0.05, 2.55], [1.7, 0.95, 1.3], [1.9, -0.2, 0], [-2.15, -0.1, 0], [0, 0, 0], [0.46, 0.55], [2.1, 0.85]],
    [0.04, [0.45, 0.4], [2.7, 1.9, 0.1], [0.1, 0, 2.58], [1.75, 0.8, 1.2], [1.9, -0.2, 0], [-2.35, -0.1, 0.1], [0, 0, 0], [0.46, 0.58], [2.1, 0.5]],
    [0.08, [0.2, 0.3], [4.2, 1.0, 0.45], [0.25, 0, 2.6], [1.75, 0.5, 1.0], [1.85, -0.2, 0], [-2.35, -0.1, 0.42], [0, 0, 0], [0.46, 0.55], [2.2, 0.1]],
    [0.16, [-0.05, 0.15], [5.6, 0.3, 1.0], [0.45, 0, 2.62], [1.75, 0.2, 0.9], [1.7, -0.2, 0], [-2.1, -0.05, 0.7], [0, 0, 0], [0.44, 0.46], [2.2, 0]],
    [0.3, [-0.15, 0.05], [5.5, 0, 1.2], [0.5, 0, 2.66], [1.6, 0, 0.9], [1.4, -0.2, 0], [-1.6, 0, 0.6], [0, 0, 0], [0.42, 0.32], [2.2, 0]],
    [0.46, [-0.1, 0], [4.8, 0.2, 0.9], [0.3, 0, 2.62], [1.3, -0.1, 0.7], [0.9, -0.3, 0], [-0.9, 0.15, 0.25], [0, 0, 0], [0.44, 0.14], [1.9, 0]],
    [0.7, [0, 0], [2.6, 0.7, 0], [-0.4, 0, 2.86], [0.9, -0.3, 0.2], [0.3, -0.4, 0], [-0.3, 0.45, 0], [0, 0.45, 0], [0.74, 0], [1.4, 0]]])
};
// Smooth curve through the keys (cubic Hermite)
function clipAt(c, t) {
  const K = c.keys, n = K.length; if (t <= K[0][0]) return K[0]; if (t >= K[n - 1][0]) return K[n - 1];
  let i = 0; while (K[i + 1][0] < t) i++; const a = K[i], b = K[i + 1], z = K[Math.max(0, i - 1)], d = K[Math.min(n - 1, i + 2)], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u, o = [t];
  for (let j = 1; j < a.length; j++) { const m0 = i ? (b[j] - z[j]) / (b[0] - z[0]) : (b[j] - a[j]) / h, m1 = i < n - 2 ? (d[j] - a[j]) / (d[0] - a[0]) : 0; o[j] = (2 * u3 - 3 * u2 + 1) * a[j] + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * b[j] + (u3 - u2) * h * m1; }
  return o;
}

// Two people against each other, the same for both: halfway between what one person has against the computer on Normal (then 0.68, 0.7, -0.6)
// and no help at all (1, 1, 0). Goals for each in SOLO=0 test/two.js (without breakaways), ordinary players and very good ones: 1.3 and 6; on Normal's numbers 1.9 and 7, with no help 0.7 and 4
const BITS = new Float64Array(1), WORD = new Uint32Array(BITS.buffer), STATES = ['faceoff', 'play', 'dead', 'break', 'over']; // for sum()
const ROOM = 8; // feet of room needed to start a slap shot out of the own zone or into theirs
// A pass out from down low or from a sharp angle to somebody in front of the net (sharp). It was a sure goal every time: whoever makes it is no danger himself, so the defence can wait for it.
// READ: seconds until the goalie sets off for the man it is going to. SET: how much it helps him to have seen a one-timer coming, in feet of reach (sees()). POKE: how often he gets his stick on one that goes across his crease.
// LONG, THICK: how much further the sticks of the others reach into its way, in feet, and how much more often they get it
const LOW = { READ: 0.1, SET: 0.55, POKE: 0.6, LONG: 1.2, THICK: 1.25 };
// A goalie sees a pass leave the stick only so long after it has, and until then he stays with where the puck was. SEE: seconds, with nothing in the way. HID: and so much later for each body right on the line from him to the stick,
// fewer and fewer out to WIDE feet from it. QUICK: and when it is passed on at once, all of it after FAST[0] seconds, none of it any more after FAST[1]. ODD: give or take. KEEN: a better goalie so much sooner, for all of able(). TURN: how far round
// his net a pass has to go, in radians, for him to leave the puck and push off for the man it is on its way to: not at all up to the first, and all the way from the second on. ON: how fast he gets back from a push the wrong way, in ft/s² (on his pads he slides on)
// OUT, MOST: how far out of his net he stands, for every foot the puck is away and at most. PUSH: how fast he gets across on his pads, in ft/s, BEST: a better goalie so much faster, for all of able(). SIDE: how far round his body turns from straight up the ice, in radians, with the puck in front and behind his net
// Throwing himself across, throws(). NEAR: from so many feet at most, FRONT: not against somebody further to the side than this. SOON: so many seconds before the puck gets there at most, GAP: when he is so many feet off the line to the middle of his net, less MAKE of what he still gets on his way, PAST: and a shot on its way comes past him by so many feet.
// BUSY: not while he is so far into another save. WRONG, ARM: only an arm and a pad when he is on his way to the other side this fast, or with no more time than this. SHOVE: how fast he goes, ROUND: how fast he turns to the shooter meanwhile, in radians a second, FLY: how long until he lies there, LIE: how long he does, with the way there, SKID: how soon he stops sliding, in ft/s²
// LINE, LONG: he lies so that no part of him, LONG feet to either side, gets nearer to the goal line than LINE, in feet. What comes off him then: HOLD: he keeps so much of what he would keep on his feet, BACK, WAYS: it goes back to where it came from, give or take so many radians, on the best of so many ways for the attackers, OFF: how fast, from and up to so much more, GAPE: and the defenders near him need so many seconds, as they were watching
const LATE = { SEE: 0.26, HID: 0.28, WIDE: [0.8, 1.8], QUICK: 0.22, FAST: [0.35, 0.75], ODD: 0.045, KEEN: 0.21, TURN: [0.4, 0.8], ON: 35, OUT: 0.13, MOST: 6, PUSH: 13.5, BEST: 0.16, SIDE: [1.2, 0.75], NEAR: 45, FRONT: 0.5, SOON: 0.38, GAP: 1.35, PAST: 1.8, MAKE: 0.5, WRONG: -3, ARM: 0.1, SHOVE: 13, FLY: 0.22, HOLD: 0.1, BACK: 0.9, WAYS: 6, GAPE: 0.4, OFF: [8, 9], LIE: 0.7, BUSY: 0.3, SKID: 26, ROUND: 12, LINE: 1.6, LONG: 4.6 };
// He cannot see through bodies: peer(), hidden(). With somebody between him and the puck he leans out to look past him. WIDE: a man hides it all up to so many feet from the line from his eyes to the puck, and nothing any more at so many. EYE: how far to one side his eyes get by leaning, in feet, SHIFT: and he steps that way by so much, TILT: how far over his chest goes, RISE: how much lower or taller he makes himself for it, in body units, SLIT: and sees so much more that way, past legs or shoulders
// NEAR, FAR: only with the puck between so many feet from him. MIND: what is hidden of it before he does anything, HOLD: he stays on a side for so many seconds at least, SEEK: and tries the other one, and up instead of down or the other way round, when he has not had the puck in sight for so long. RATE: how quickly he leans, BACK: and straightens up again, BEST: a better goalie so much quicker, for all of able(). LOW: past somebody nearer than this, in feet, he looks from below, past anybody else he makes himself tall
// LOST: with more than this hidden he has lost the puck (g.lost: for how long), GONE: after so many seconds he still thinks it where it was, FIND: and until so many, when he can tell by what the others do. KNOWN: a shot he has seen already and that goes behind somebody on its way costs him only so much of that time, PICK: a shot he has not seen leave takes him so many seconds longer to pick up once it comes into sight, and one he has only half seen as much less as he has seen of it
const PEER = { WIDE: [0.55, 1.45], EYE: 1.1, SHIFT: 0.5, TILT: 0.5, RISE: 0.3, SLIT: 0.2, NEAR: 21, FAR: 70, MIND: 0.4, HOLD: 0.7, SEEK: 0.6, RATE: 7, BACK: 14, BEST: 0.3, LOW: 11, LOST: 0.5, GONE: 0.15, FIND: 0.9, KNOWN: 0.5, PICK: 0.3 };
const WITH = 0.8; // how much of the way of a carrier close to the net the goalie goes along with, instead of following the puck a moment late
// How often a shot does not come off with a checker right on the shooter: a one-timer in front of the net, any other from the doorstep (DOOR: that many feet out).
// MILD: so much of it when a person's man checks one of the computer's. In full it took a third of the computer's goals on Hard
const TIED = { ONE: 0.9, SHOT: 0.6, DOOR: 16, MILD: 0.35 };
// A pass from an awkward position (awkward()), as seen from his chest and from the side the puck is on. ACROSS, OUT: how far round he passes as well as straight ahead, across his body and away from it, in radians, and
// over how much more it gets as bad as it can be. BACKHAND: what the other side of the blade costs. SOFT: how much of its speed the worst one loses, WIDE: how far off it goes (radians, one sigma)
// Whoever has the puck in a power play that is set up skates with his chest to his mates, see move(). KEEP: how much he minds turning his hips round, against skating backwards. CHEST: how far his chest turns from the line he skates along, SLOW, FAST: and his hips, standing nearly still and at speed, in radians.
// GUARD: a checker this near, in feet, makes him take the puck to the other side of him: later than elsewhere, as he keeps it on his forehand for the pass. SIDE: how far out on that side, in feet
const OPEN = { KEEP: 0.7, CHEST: 1.35, SLOW: 0.8, FAST: 0.45, GUARD: 5.5, SIDE: 1 };
// Ready for the pass. In their zone whoever could be passed to for a shot waits half turned, between the net and the puck (p.open, from ready() in ai.js), and skates to his place sideways or backwards, see wait(). HALF: how much of the way from the net to the puck he turns, FORE, BACK: at most so far on his forehand side and on the other one,
// in radians, TOP, FAR: over this speed, in ft/s, or with further than this to go, in feet, he skates there forwards, hips half open, CHEST: and his chest turns less and less from the way he goes, in the end only so far, in radians, STAY: how much less he has to turn for it, in radians, before he changes from forwards to backwards. Whether he gets round for a one-timer, see round(): HIT: how far round from the net his hips are to be, in radians, LEAST: how far off that they may be with the puck already there, WIND, RATE: how much further for every second he winds up, and for every second before that.
// Whoever does not stops the puck and turns first (p.about), and so does whoever gets a pass and is to shoot at once (SOON, seconds) with his hips more than OFF from where the shot has them (AIM). DONE: near enough to shoot, MOST: and so long after he has got it he shoots anyway, or whoever presses later would shoot sooner, SLOW: how fast he may still skate meanwhile, as a share, SPIN: how fast he turns, in radians a second, LAG: and how long the picture is behind that, in seconds
const TURN = { HALF: 0.5, FORE: 1, BACK: 0.35, TOP: 16, FAR: 12, CHEST: 0.6, STAY: 0.4, HIT: 0.8, LEAST: 0.95, WIND: 2.8, RATE: 5, SOON: 0.5, OFF: 1.05, AIM: 0.3, DONE: 0.5, MOST: 0.6, SLOW: 0.5, SPIN: 6.5, LAG: 0.12 };
// A one-timer: the puck leaves where the blade meets it, and nowhere else, see arm(). X, Y: where he hits it best, ahead of him towards the net and out on his forehand, in feet. REACH: how far from there his stick still gets to it, IN: but nearer to him he only has to pull his hands in, so there it counts for so much of it, PUSH: how hard he steps to where it
// comes by, in ft/s², QUICK: so much quicker he is on his feet for it than when he just skates, LAG: seconds until he does. What is too far for that he stops first. SPARE: how much further off it may turn out once the stick is on its way. LATE: with less time than that left there is no swing.
// EASY: so near to that place, in feet, he comes before anybody has asked for a shot, but only with nobody of theirs as near to him as NEAR. WANT: how often the computer goes for one where it could, but for power plays, which have ATONCE in ai.js.
// LEAD: how much of the way from him to that place a pass is aimed, FREER: unless the way to his front is so much freer, ROUND: how far his chest may turn back for the swing, in radians, SHORT: but whoever stands with it the other way still winds up at least so much of the whole (wide)
const ONE = { X: 0.55 * BODY, Y: 2.65 * BODY, REACH: 1.9, PUSH: 31, QUICK: 1.3, LAG: 0.05, SPARE: 0.25, LATE: 0.08, EASY: 1, NEAR: 12, WANT: 0.3, IN: 0.65, LEAD: 0.8, FREER: 0.05, ROUND: 1.1, SHORT: 0.5 }, steps = t => { t = Math.max(0, t - ONE.LAG); return ONE.PUSH / 2 * t * t; }; // steps(): how far he gets to one side in t seconds
const TURNED = { ACROSS: [1.75, 1.2], OUT: [1.15, 1.3], BACKHAND: 0.15, SOFT: 0.37, WIDE: 0.1 };
const rushed = (p, c) => p.jump ? lerp(1, RUSHED, clamp((((p.vx - c.vx) * (c.x - p.x) + (p.vy - c.vy) * (c.y - p.y)) / (hyp(c.x - p.x, c.y - p.y) || 1) - 6) / 8, 0, 1)) : 1; // c: the man he comes at, and how fast the two get nearer is what counts. Skating along with him, or once he is there, he is as good as set
const ROUGH = { HARD: 11, HELD: 0.5, REST: 12, MISS: 6 }; // somebody who goes looking for hits (rough of a man, see ROUGH in ai.js): HARD: how much harder he hits the one he went for, on a scale where 15 may knock a man down, HELD: he only bumps into a man who got the puck less than so many seconds ago, or nobody would see him coming, REST: after he has, he hits nobody for so many seconds, MISS: and so many after a hit the other one stood up to
const JUMP = 1.5, RUSHED = 0.4; // Whoever goes at the man with the puck in the slot (p.jump, from pressure() in ai.js). JUMP: how much quicker he is off the mark, in turning and in stopping: about 31 ft/s² from a standing start, a good skater's first strides. RUSHED: how much of the usual his stick, his body in the way of a shot and his check on a shooter are worth while he comes at him like that, the two getting nearer by 14 ft/s or more (rushed(); all of it again from 6 ft/s down, as a man who stands there or skates along with him): he is there sooner, to be in the way, but is not set, and takes the puck no more often than before. Nor does he run the man over: running into him is no hit, unless he is the one who meant to hit (contact())
const STICK = 0.2, grip = p => (1 - STICK * p.T.slack) * (1 - TIRED.STICK * heavy(p)); // how much less often the sticks of a team with a slack of 1 get to a pass or to the puck of a man, and those of somebody who is tired
// Two men on whoever has the puck: one leans on him, the other goes for the puck, and he is not to get away with it for long. NEAR: how close both have to be, in feet. FROM: seconds until it tells.
// SLOW: how much of his speed it costs him in the end. BEAT: how often a stick tries, in seconds. TAKE, MORE: how likely the first try gets the puck, and how much likelier for every second after it.
// LONG, LEAN: whoever has had it for that long is leaned on by one man alone as well, and slowed by up to so much. That is how the second one catches up with him; it never costs him the puck.
// CLOSE: only the time with one of them this near counts for it, in feet, and it runs down again while he has open ice ahead and skates up it (c.kept)
// PAST: how fast he goes by them, in ft/s, for the time to count less than half
const JAM = { NEAR: 4.3, FROM: 0.2, SLOW: 0.55, BEAT: 0.12, TAKE: 0.35, MORE: 0.9, LONG: 2.5, LEAN: 0.34, CLOSE: 12, PAST: 18 };
// A puck that was dumped or cleared, and somebody at the boards it slides along (rim). MAN, PUCK: how close to them both have to be, in feet, HIGH: over that it flies past him on the glass.
// STOP: how often it dies at his feet when it comes at 46 ft/s, as seen from him, LESS: so much less for every ft/s more, SLAP: a slapped one. Else it gets past him with a knock, and KEEP to
// KEEP + VARY of its speed. SET: how long before it gets there he gets down for it, in seconds. OUT: so much of that against a clear on its way out, or the button would hardly get it out of the own zone
// A clear with the button (clearOut, outlet): hard off the glass, on the side where the fewest are in its way. V: how hard, in ft/s, FAR: when he does not mind an icing, ICED: how much he minds one otherwise.
// GLASS: how high up he puts it, PRESS: how often he does not get it off the ice with a man on top of him. OFF, HASTE: how far off it goes, in radians (one sigma), and how much more with that man there.
// What can go wrong: OPEN: how much easier the puck is to get at while he winds up. TIE: how often a man within REACH ft gets his stick under his, SHORT: and so much oftener when his team is a man short, as they come at him harder.
// BODY, STICK, HIGH: how often a body (half as often when it comes at the height of his chest or over it), a stick, and a hand or a stick under one that flies stop it on its way. NEAR, CLOSE: how far, in feet, and how well the one right in front of him reaches, just as it leaves. LINE: how well those at the boards keep it in (as RIM.OUT)
// RASH: how much easier all of that is on a clear straight after another one (AGAIN), or from a man who has only just got the puck (FRESH, both in seconds), with somebody on him
const CLEAR = { V: [56, 63, 71], FAR: [84], ICED: 0.6, GLASS: 4.6, PRESS: 0.8, OFF: 0.01, HASTE: 0.035, OPEN: 1.6, TIE: 0.38, REACH: 8.5, SHORT: 1.15, BODY: 0.85, STICK: 0.45, HIGH: 0.07, NEAR: 6, CLOSE: 1.1, LINE: 0.8, RASH: 1, AGAIN: 3.5, FRESH: 0.5 };
const RIM = { MAN: 5, PUCK: 3.5, HIGH: 4, STOP: 0.8, LESS: 0.02, SLAP: 0.5, KEEP: 0.45, VARY: 0.3, SET: 0.3, OUT: 0.45 };
// The pipes of the net: how far the posts stand from the middle and how high the crossbar is, each to the middle of the pipe and as they are drawn; how near the puck gets to the middle of a post (R)
// and of the bar (H: it seldom lies flat in the air); how much of its speed it comes back with (BACK)
const IRON = { POST: 3.05, BAR: 4, R: 0.2, H: 0.225, BACK: 0.2 };
// something at x, y that moves by dx, dy, and a pipe of radius r round 0, 0: how much of the move it takes to get there, at most far. 9: it does not
const meet = (x, y, dx, dy, r, far) => { const a = dx * dx + dy * dy, b = x * dx + y * dy, c = x * x + y * y - r * r, q = b * b - a * c; if (b >= 0 || q < 0) return 9; const t = c <= 0 ? 0 : (-b - Math.sqrt(q)) / a; return t <= far ? t : 9; };
// A swipe from the puck picks the corner: on breakaways, penalty shots, in the shootout (solo.js) and in target practice (target.js), nowhere else. SURE: how far off such a shot goes, against a tapped one. LOAD: how long the stick stays back at most while the finger is, in seconds, WRIST: and how long before the shot it waits there
const PICK = { SURE: 0.75, LOAD: 0.6, WRIST: 0.1 };
const FETCHED = 1, BLOCKED = 1; // somebody dumps the puck in: how much he minds, in seconds, that their goalie gets to it, and that a stick is in the way at the line
const DUEL = { bite: 0.84, stray: 0.85, reach: -0.3 };

// A real game that was taken over (option real): LAST: its last minute, in seconds, in which the clock runs as fast as the play. CALLS: how many of the fouls are called in its overtime, against the rest of the game: a power play lasts two whole minutes there, and referees let more go; in the last minute of a level third as well, see strict()
const REAL = { LAST: 60, CALLS: 0.4 };

// The goalie in numbers: where each part of him is at a moment, as he is drawn (keeper() in js/3d/model.js works out the same joints; whoever changes one changes the other, test/through.js compares them). A puck that is
// shot in play is stopped by one of these, or it goes in. BULK: how much larger than life, between how he is drawn from behind the net and from the side; TALL: how much the cameras stretch heights; DROP: how fast he goes down, a second
const BULK = 1.18, TALL = 1.2, DROP = 21.4, OUT = 0.13;
// how far he is into a save (ex, 0 to 1) and which (k), the pad that goes out (kick), how far he leans; sh: his feet as he shuffles. For every view as well (View.guard)
function guarding(g, t) {
  const v = g.sv, age = v ? t - v.t0 : 9, out = v && v.out || OUT, keep = v && (v.held ? 3.2 : v.keep || 0.5), dn = g.dn || 0, ex = !v || age < 0 || age > keep + 0.35 ? 0 : age < out ? 1 - (1 - age / out) * (1 - age / out) : age < keep ? 1 : 1 - (age - keep) / 0.35, k = ex > 0 ? v.k : '';
  const up = (1 - ex) * (1 - dn * 0.35), peek = (g.peek || 0) * up, rise = (g.rise || 0) * up * PEER.RISE; if (k && v.wild) return { v, ex, k, dn, sh: 0, kick: 0, lean: 0, peek, rise, wild: { k, ex, sd: v.sd } };
  return { v, ex, k, dn, peek, rise, wild: null, sh: sin(g.stride * 2.2) * clamp(hyp(g.vx, g.vy) / 9, 0, 1) * 0.13 * (1 - dn), kick: k === 'pad' ? sgn(v.off) * ex : g.slide > 0 ? -g.slideX * sgn(sin(g.face) || 1) * -0.75 : 0, lean: ex > 0 ? clamp(v.off / BODY, -1, 1) * ex * (k === 'chest' || k === 'cover' ? 0.2 : 0.75) : 0 };
}
// He is too late and throws himself across (throws()). The pose is that of somebody who stands, and is then laid over to one side as a whole (lay), for what stops the puck and for what is drawn alike. In body units: x ahead of him, y to his left, z up
// roll: how far, in radians, with his head to where he goes, or his feet if it is below 0; rest: how high his hips are then; hip, tilt: hips and how far he leans forward; kn, an: knees and ankles, near and far: of the leg and the arm on the side he goes to, and the others, y counted towards that side; hand as well; tip: where the blade of his stick is
const WILD = {
  stack: { roll: -1.42, rest: 0.82, hip: [-0.1, 0, 2.9], tilt: 0.3, near: { kn: [0.12, 0.3, 1.62], an: [0.3, 0.34, 0.26], hand: [0.85, 0.95, 3.5] }, far: { kn: [0.05, -0.28, 1.62], an: [0.1, -0.32, 0.26], hand: [0.6, -0.55, 5.3] }, tip: { near: [1.5, 0.5, 2.1], far: [1.3, -0.5, 3.6] } },
  dive: { roll: 1.42, rest: 0.82, hip: [-0.1, 0, 2.8], tilt: 0.25, near: { kn: [0.1, 0.3, 1.5], an: [-0.25, 0.3, 0.3], hand: [0.5, 0.35, 6.1] }, far: { kn: [0.55, -0.4, 1.75], an: [0.1, -0.75, 0.6], hand: [1, -0.35, 4.5] }, tip: { near: [0.75, 0.2, 7.9], far: [1.55, 0.1, 3.3] } },
  reach: { roll: 0.5, rest: 1.35, hip: [-0.5, 0, 1.9], tilt: 0.45, near: { kn: [0.55, 0.7, 1.4], an: [0.3, 1.95, 1.95], hand: [0.75, 2.5, 3.1] }, far: { kn: [0.65, -0.35, 0.7], an: [0.3, -1.5, 0.1], hand: [0.95, -0.95, 2.1] }, tip: { near: [1, 4, 2.3], far: [1.5, -0.4, 0.2] } }
};
function sprawl(w) {
  const Q = WILD[w.k], sd = w.sd, e = w.ex, r = Q.roll * sd * e, c = cos(r), n = sin(r), flip = a => [a[0], a[1] * sd, a[2]], of = q => q === sd ? Q.near : Q.far, hz = lerp(2.42, Q.hip[2], e), to = lerp(2.42, Q.rest, e);
  return { e, hip: Q.hip, tilt: Q.tilt, kn: q => flip(of(q).kn), an: q => flip(of(q).an), hand: q => flip(of(q).hand), tip: q => flip(Q.tip[q === sd ? 'near' : 'far']), turn: a => [a[0], a[1] * c + a[2] * n, a[2] * c - a[1] * n], lay: a => [a[0], a[1] * c + (a[2] - hz) * n, to + (a[2] - hz) * c - a[1] * n + (w.up || 0)] };
}
const SINK = 0.2; // the rods of parts() are round, and go so far under the ice where he lies flat on it. What would go further lifts all of him: parts() says by how much (up), so whoever draws him asks it first
const mid = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
// How he meets a shot in play (meet()). READ: so many seconds after it has left the stick he goes for it, from 20 ft, DIST: and so much later for every foot further, EASE: but what makes a worse goalie slower counts less and less from 20 ft on, and from 30 ft by so much (over 1: he is sooner than others), GAIN: and what makes a better one, or one with everybody back to protect a lead, quicker so many times more, EYES: but sooner than this, in seconds, nobody reads a shot from 30 ft on, as he sees it come all the way (if he does see it: PEER), ONE: for a one-timer, LATE: give or take; FOOT: so much sooner for every foot of what helps him, see sees().
// HAND, PAD: how long a hand or a pad takes to get out there, FAR: and so much longer for every foot beyond where it waits. LEG: up to what height, in feet, he takes a pad to it. OFF, LOW: how far beside it he goes with a hand or low down, in feet, MEND: how much of that he puts right in a second, all but a third at most.
// From close in there is no time to read it, and he guesses, wrongly so often (FOOL): down at once for a high one, STAY: later by so many times LATE for a low one. NEAR: from further out he never does, EASY: and within so many feet less it grows to all of it. SHARP: nor from the side, where he only has to hold his post: from about 66 degrees off the middle on not at all, and more and more down to 41. POST: and there he has so many feet of help in reading it. CORNER: how much nearer to the post, in feet, the shooters aim from close in, where he fills more of the net. What a better goalie is better at, for all of able(): GOOD: he guesses wrongly so much less often, SKILL: so many feet of help in reading it, LAG: he follows the play so many seconds sooner, BOLD: he comes so much further out.
// LEGS: how much further beside a shot between his legs goes than any other, as the gap is small. KNEES: for shots from nearer than that he goes down whatever their height, and the top of the net opens.
const SAVE = { READ: 0.106, DIST: 0.0033, EASE: 0.75, GAIN: 5, EYES: 0.08, ONE: 0.16, LATE: 0.04, FOOT: 0.17, HAND: 0.2, PAD: 0.1, LEG: 0.75, FAR: 0.11, OFF: 0.6, LOW: 0.6, KNEES: 36, NEAR: 24, EASY: 8, SHARP: 0.4, POST: 0.6, CORNER: 0.15, FOOL: 0.58, GOOD: 0.55, STAY: 3, SKILL: 0.42, MEND: 4.5, LAG: 0.07, BOLD: 0.05, LEGS: 2.7 };
// How good a goalie is, 0 for an average one: what he can (def), and what his level gives or takes (reach of his team, in feet that he used to reach further)
const able = g => clamp(g.a.def - 1 + g.T.reach / 0.48, -1.7, 1);
// Each part a rod with round ends: what it counts as, from where to where, how thick, in body units: x ahead of him, y to his left, z up
function parts(g, S) {
  const { v, ex, k, dn, sh, kick, lean, peek = 0, rise = 0 } = S, hs = g.a.left ? 1 : -1, Z = S.wild && sprawl(S.wild), side = lean * 0.62, far = Math.max(1.4, v ? Math.min(Math.abs(v.off), 3.6) : 0) / BULK, high = (v && v.z !== undefined ? clamp(v.z, 0.9, 4.2) : 3) * TALL / BULK, L = [];
  const at = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], unit = a => { const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let hip = [-0.72 + dn * 0.34, side * 0.55 + (k === 'pad' ? kick * 0.25 : 0), lerp(2.42, 1.5, dn) + rise], tilt = lerp(0.88, 0.42, dn) - rise * 0.6; if (Z) { hip = mid(hip, Z.hip, Z.e); tilt = lerp(tilt, Z.tilt, Z.e); } const u = unit([sin(tilt), side * 0.42 + peek * PEER.TILT, cos(tilt)]), s = unit([-u[1] * u[0], 1 - u[1] * u[1], -u[1] * u[2]]), neck = at(hip, u, 1.62);
  for (const [up, w, r] of TRUNK) L.push(['chest', at(at(hip, u, up), s, w), at(at(hip, u, up), s, -w), r]); { const h = [neck[0] + u[0] * 0.2 + 0.13, neck[1] + u[1] * 0.2, neck[2] + u[2] * 0.2 + 0.18]; L.push(['chest', h, h, HEAD]); }
  const zb = lerp(2.15, 1.75, dn); let bh = [0.95, -hs * (0.98 + dn * 0.1) + side * 0.5 + peek * 0.3, zb + rise * 0.5], ch = [0.85, hs * (1.12 + dn * 0.18) + side * 0.5 + peek * 0.3, zb + 0.22 + rise * 0.5];
  if (k === 'glove') { ch[1] = lerp(ch[1], hs * far, ex); ch[2] = lerp(ch[2], high, ex); } if (k === 'blocker') { bh[1] = lerp(bh[1], -hs * far, ex); bh[2] = lerp(bh[2], high, ex); } if (k === 'chest' || k === 'cover') { ch[0] = lerp(ch[0], k === 'cover' ? 1.7 : 1, ex); ch[1] = lerp(ch[1], hs * 0.15, ex); ch[2] = lerp(ch[2], k === 'cover' ? 0.35 : 2.2, ex); bh[1] = lerp(bh[1], -hs * 0.8, ex); }
  if (Z) { bh = mid(bh, Z.hand(-hs), Z.e); ch = mid(ch, Z.hand(hs), Z.e); } let grip = bh; for (const [name, h, sd] of [['glove', ch, hs], ['blocker', bh, -hs]]) { // shoulder, elbow, hand
    const a = at(at(hip, u, 1.27), s, sd * 0.66), o = [-0.45, sd, -0.55]; let d = [h[0] - a[0], h[1] - a[1], h[2] - a[2]], l = Math.sqrt(dot(d, d)); if (l > 2.18) { d = d.map(q => q * 2.18 / l); l = 2.18; } const w = unit(d), m = (l * l + 1.08 * 1.08 - 1.12 * 1.12) / (2 * l), n = unit(at(o, w, -dot(o, w))), e = at(at(a, w, m), n, Math.sqrt(Math.max(0, 1.08 * 1.08 - m * m))), q = at(a, w, l);
    L.push(['chest', a, at(a, [e[0] - a[0], e[1] - a[1], e[2] - a[2]], 0.5), ARM[2]], ['chest', a, e, ARM[0]], ['chest', e, at(q, [e[0] - q[0], e[1] - q[1], e[2] - q[2]], 0.15), ARM[1]]); if (sd === hs) for (const [y, lo, hi, r] of GLOVE) L.push([name, [q[0] + 0.24, q[1] + hs * y, q[2] + lo], [q[0] + 0.24, q[1] + hs * y, q[2] + hi], r]); else { grip = q; for (const y of [-1, 1]) L.push([name, [q[0] + 0.34, q[1] + y * BLOCK[0], q[2] + BLOCK[1]], [q[0] + 0.34, q[1] + y * BLOCK[0], q[2] + BLOCK[2]], BLOCK[3]]); }
  }
  { const sw = k === 'stick' ? clamp(v.off, -0.9, 0.9) * ex / BULK : 0, tip = k === 'blocker' ? [bh[0] + 0.8, bh[1] + hs * 1.2, lerp(0.06, 1.3, ex)] : Z ? mid([1.62, -hs * 0.32, 0.06], Z.tip(-hs), Z.e) : [1.62, -hs * 0.32 + sw, 0.06], d = unit([tip[0] - grip[0], tip[1] - grip[1], tip[2] - grip[2]]); L.push(['stick', [tip[0], tip[1], tip[2] + 0.16], [tip[0] + 0.11, tip[1] + hs * 0.9, tip[2] + 0.16], BLADE], ['stick', [tip[0], tip[1], tip[2] + 0.12], at(tip, d, -2.1), SHAFT]); }
  for (const sd of [1, -1]) {
    const kk = Math.max(0, kick * sd), ext = k === 'pad' ? clamp(far - 1.35, 0, 1) * kk : 0.35 * kk, w = dn * (1 - Math.max(0, (g.pz || 0) * sd) * 0.25), h = [hip[0], hip[1] + sd * 0.31, hip[2] - 0.02], kn = [lerp(0.5, 0.6, w), sd * (lerp(0.5, 0.36, w) + ext * 0.7), lerp(1.9, 0.45, w)], an = [lerp(0.16, 0.28, w), sd * (lerp(1.02, 1.77, w) + ext) + sh * 1.5, lerp(0.56, 0.42, w)]; if (Z) { const a = mid(kn, Z.kn(sd), Z.e), b = mid(an, Z.an(sd), Z.e); for (const i of [0, 1, 2]) { kn[i] = a[i]; an[i] = b[i]; } }
    const l = unit([an[0] - kn[0], an[1] - kn[1], an[2] - kn[2]]), out = Math.abs(l[1]), y = Z ? 0 : sd * Math.max(0, 0.38 * out + 0.44 * Math.sqrt(Math.max(0, 1 - out * out)) + 0.04 - (lerp(0.46, 0.36, w) + ext * 0.7)); kn[1] += y; an[1] += y;
    const x = unit([an[0] - kn[0], an[1] - kn[1], an[2] - kn[2]]), f = [1, sd * 0.1 * (1 - w), 0], z = unit(at(f, x, -dot(f, x))), across = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], a = at(at(kn, z, PAD.out), x, PAD.from), b = at(at(kn, z, PAD.out), x, PAD.to); L.push(['pad', at(a, across, PAD.wide), at(b, across, PAD.wide), PAD.thick], ['pad', at(a, across, -PAD.wide), at(b, across, -PAD.wide), PAD.thick], ['pad', a, b, PAD.thick], ['chest', h, kn, THIGH], ['pad', at(kn, x, 1.42), at(kn, x, 1.95), BOOT]);
  } if (Z) { S.wild.up = 0; let low = 0; for (const q of L) { q[1] = Z.lay(q[1]); q[2] = Z.lay(q[2]); low = Math.min(low, Math.min(q[1][2], q[2][2]) - q[3] + SINK); } if (low < 0) { S.wild.up = -low; for (const q of L) for (const i of [1, 2]) q[i][2] -= low; } } return L;
}
const TRUNK = [[-0.15, 0.36, 0.53], [0.4, 0.22, 0.58], [0.9, 0.3, 0.6], [1.3, 0.52, 0.48]], HEAD = 0.5, ARM = [0.4, 0.34, 0.5], GLOVE = [[0.34, -0.28, 0.42, 0.39], [-0.06, -0.38, 0.32, 0.38]], BLOCK = [0.16, -0.4, 0.52, 0.27], BLADE = 0.15, SHAFT = 0.15, PAD = { out: 0.38, from: -0.45, to: 1.7, wide: 0.27, thick: 0.34 }, THIGH = 0.44, BOOT = 0.18;
// Does the way from a along d (from 0 to 1 of it) come within r of the rod from p to q? How much of it until it is nearest, or 9
function passes(a, d, p, q, r) {
  const e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], w = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9, ee = e[0] * e[0] + e[1] * e[1] + e[2] * e[2], de = d[0] * e[0] + d[1] * e[1] + d[2] * e[2], dw = d[0] * w[0] + d[1] * w[1] + d[2] * w[2], ew = e[0] * w[0] + e[1] * w[1] + e[2] * w[2], n = dd * ee - de * de;
  let s = n > 1e-9 ? clamp((de * ew - ee * dw) / n, 0, 1) : clamp(-dw / dd, 0, 1), t = ee > 1e-9 ? clamp((de * s + ew) / ee, 0, 1) : 0; s = clamp((de * t - dw) / dd, 0, 1); if (ee > 1e-9) t = clamp((de * s + ew) / ee, 0, 1);
  const x = w[0] + d[0] * s - e[0] * t, y = w[1] + d[1] * s - e[1] * t, z = w[2] + d[2] * s - e[2] * t; return x * x + y * y + z * z < r * r ? s : 9;
}

class Match {
  constructor(opts) {
    this.rs = (opts.seed || (Math.random() * 1e9)) >>> 0; // the dice live in the match itself, so a copy of it plays out the same way
    // Whose phone this is: the team its person plays, or -1. Only for the picture, the sound and as the team a tap belongs to if none is named. Play itself must
    // never depend on it, or two phones playing each other would work out two different games: ask T.person instead
    this.user = opts.user === undefined ? 0 : opts.user; const people = opts.people || (this.user < 0 ? [] : [this.user]), two = people.length > 1; // people: the teams played by somebody
    if (two && !opts.seed) throw new Error('Two people need the same seed, and not 0, or each phone throws dice of its own'); this.periodLen = opts.period || G.period;
    this.real = opts.real; // the clock is that of a real game, see span(). 2: whoever shows it lets it run down
    // the computer side: slower reads and softer sticks on easy, sharper on hard
    const L = [[0.5, 0.5, 2.4, 1.1], [0.2, 0.67, 1.5, 0.54], [0.06, 0.81, 1.1, 0.37]][!people.length || opts.level === undefined ? 2 : opts.level], soft = people.length ? L[3] : 0; this.lag = L[0]; this.fuzz = L[2];
    this.t = 0; this.clock = this.periodLen; this.period = 1;
    this.ev = [];
    this.why = this.next = this.touches = this.scored = this.endAfter = this.battleT = this.freeT = this.aiT = this.path = this.ctl = this.ctlT = this.freed = undefined; // these come later, see mk()
    this.teams = opts.teams.map((d, i) => ({
      id: i, dir: i ? -1 : 1, def: d, score: 0, line: 0, pair: 0, lineT: 0, /* the lines and the pairs take turns by themselves: see change() */ offs: false, wasIn: false, entryT: 99, side: 1,
      variant: 0, variantT: 0, walk: null, chaser: null, lane: null, also: null, has: false, hasT: 0, sent: false, after: false, // sent: they have dumped it in and nobody has touched it yet, HockeyAI.read(), after: or a tenth of a second ago. hasT: since when the puck has been safely theirs: they have it and touched it last, HockeyAI.read()
      thin: d.lines.length < 2 && d.pairs.length < 2 || undefined, /* nobody on the bench: see THIN */ slack: d.slack || 0, // how loosely the team is drilled: 0 everywhere but in the career, where 1 is a team nobody coaches, and a little below 0 a team with a better coach than anybody needs. Slower to react, looser on its men, sticks that find the puck less often, longer shifts (here and in ai.js), but nobody decides anything worse for it
      second: undefined, ct: undefined, ctx: undefined, leadP: undefined, hunt: undefined, press: undefined, spot: undefined, cyc: undefined, set: undefined, setP: undefined, wasSet: undefined, outlet: undefined, clearT: undefined, offsT: undefined, saw: undefined, back: undefined, likes: undefined, // these come later, see mk()
      person: people.includes(i), post: d.tac === undefined ? 1 : d.tac, play: 1, mood: 0, nerve: 0.5, /* how they play without the puck: HockeyAI.posture() */ queue: null, held: false, // queue: what its person has tapped ahead of time. held: the finger is still down on a shot
      // how well sticks take pucks, how far shots stray, how much better or worse the goalie is (reach, in feet: sees(), and moveGoalie()). Against each other both people have the same
      ...(two ? DUEL : people.includes(i) ? { bite: 1, stray: 1 - soft * 0.5, reach: soft * 0.22 } : { bite: people.length ? L[1] : 1, stray: 1 + soft * 0.6, reach: -soft }),
      st: { shots: 0, att: 0, hits: 0, fo: 0, pass: 0, passOk: 0, poss: 0, oz: 0, blocks: 0, take: 0, pp: 0, ppG: 0, pim: 0 }
    }));
    // Goals come about as fast per second whatever the period length, so a minor lasts nearly the same too: about 25 s, or power plays score far too often
    this.minor = clamp(20 + this.periodLen * 0.04, 22, 30); this.foulRate = pow(120 / this.periodLen, 0.6) * (opts.fouls === undefined ? 1 : opts.fouls); this.delayed = null;
    for (const T of this.teams) { T.all = ALL.map(pos => this.mk(T, pos)); T.g = this.mk(T, 'G'); T.box = []; T.out = 0; T.body = null; T.pin = 0; T.rest = []; T.sk = T.all.slice(0, 5); }
    for (const T of this.teams) { this.refit(T); this.dress(T); }
    this.puck = { x: 0, y: 0, vx: 0, vy: 0, z: 0, c: null, vz: 0, wob: 0, pass: null, shot: null, last: null, lastT: 0, from: null, spin: 0, sentT: undefined, sentY: undefined, lastPasser: undefined }; // wob: how badly it wobbles, 0 flat on the ice to 1 rolling on its edge
    this.solo = null; this.solos = !!opts.solos && people.length > 0; if (this.solos) this.level(two ? 1 : opts.level, !two); /* two people: the goalie of the shootout on Normal, whatever is set on either phone. An ordinary shot beats him half the time, the sharp one a third */ // breakaways are played one against one (solo.js)
    this.ends = opts.ends || 0; // a game still level after overtime: 0 plays on, 1 stops there for a shootout
    this.auto = opts.auto !== false; // teams change their posture with the score and the clock
    this.draws = !!opts.draws && people.length > 0; this.duo = two; this.brisk = !people.length || opts.level === undefined ? 0 : [-0.05, 0, 0.04][two ? 1 : opts.level]; this.faceoff = null; // faceoffs are fought for: see face()
    this.wins = opts.wins === undefined ? -1 : opts.wins; // a team that wins every faceoff, for practice
    this.free = null; this.phase = ''; this.phT = 0; this.side = 0; this.res = null; // a penalty shot (solo.js): who takes it, for what, and where the game goes on after a miss. phase: '' nothing, 'ready', 'go', 'after', as in the shootout; how long that has lasted; whose attempt it is, and what came of it
    this.goals = []; this.calls = []; // calls: penalties, and penalty shots that were no goal, for the summary
    this.setupFaceoff(0, 0);
  }

  mk(T, pos) {
    const _ = undefined; return { T, team: T.id, pos, x: 0, y: 0, vx: 0, vy: 0, face: T.dir > 0 ? Math.PI / 2 : -Math.PI / 2, tx: 0, ty: 0, urg: 0.6, look: null, eyes: null,
      stun: 0, cool: 0, hitCool: 0, noTouch: 0, stride: this.rand() * 6, brake: 0, stopCool: 0, side: 1, swing: 0, wind: 0, gotT: 0, thinkT: 0,
      role: '', slot: null, down: 0, react: 0, a: null, shT: 0, sub: null, subT: 0, pushing: 0, dribble: 0, wx: 0, wy: 0, gx: 0, gy: 0, ax: 0, ay: 0, hip: 0, hv: 0, fv: 0, bk: false, rest: false, clip: null, one: null, open: false, about: null, slipT: -9 /* when a pass last jumped off his stick */, kneel: 0, rush: 0, jam: 0, lean: 0, kept: 0, fling: null, fell: null, deke: 0, dekeCool: 0, seed: this.rand() * 10,
      // What they get only later on. It is named here all the same: a browser finds a field quickly only while everybody has the same ones, in the same order. Without this here and in the constructor a game takes about twice as long. A new field of a man belongs here too (test/same.js looks)
      l: _, rt: _, plan: _, mark: _, hunt: _, thru: _, jump: _, lid: _, slip: _, busy: _, lastC: _, viaPass: _, carryA: _, oneHit: _, driving: _, alone: _, ice: _, taste: _, dumpT: _, dumpQ: _, backQ: _, spot: _, shotAim: _, shotHigh: _, pick: _, load: _, man: _, dekeDir: _, rim: _, turnT: _,
      seen: _, sv: _, how: _, slide: _, slideX: _, away: _, post: _, savT: _, reb: _, at: _, heldT: _, why: _, coverT: _, roamT: _, roam: _, ahead: _, sad: _, wrap: _, playT: _, dn: 0, pz: 0, peek: 0, peekTo: 0, peekT: 0, rise: 0, riseTo: 0, lost: 0 }; // these are the goalie's
  }

  // ---------- who is on the ice ----------
  // T.out: 0 goalie in net, 1 on his way to the bench, 2 off for an extra attacker
  // Overtime of a real game: whose penalty is over comes back at once (this.freed: how many have), so it is four on four until the next whistle, and then three on three again. In any other game he waits for the whistle, and they are a man short until then
  refit(T) {
    const O = this.teams[1 - T.id], n = this.period > 3 ? Math.min(T.thin ? 5 - T.box.length : 5 /* no more than there are */, 3 + Math.min(2, O.box.length) + (this.freed || 0)) : 5 - Math.min(2, T.box.length);
    const want = n === 5 ? POS : n === 4 ? this.freed && T.sk.some(p => p.pos === 'RW') ? ['C', 'RW', 'LD', 'RD'] /* one more beside the three who are out */ : ['LW', 'C', 'LD', 'RD'] : this.period > 3 ? ['C', 'RW', 'LD'] : ['C', 'LD', 'RD'];
    T.sk = T.all.filter(p => want.includes(p.pos) || (p.pos === 'XF' && T.out === 2)); this.roll();
  }
  roll() { this.players = []; for (const T of this.teams) { this.players.push(...T.sk); if (T.out !== 2) this.players.push(T.g); } }
  up(T) { const O = this.teams[1 - T.id]; return Math.min(5, T.sk.length) - Math.min(5, O.sk.length); } // man advantage, extra attacker not counted

  // Changing on the fly, the way a bench does it: only while the puck is no danger, and never both defencemen. With the puck far down the ice, loose or theirs, nearly everybody who has been out for long goes, but not whoever
  // is after it; otherwise one or two at a time. The next line comes on man by man over a few such moments. safe: how far from the bench somebody may be for the puck to be far enough away: as they
  // bring it up the ice, whoever is not nearly there turns back. A whistle finishes a change that is half done. A defenceman never leaves the other end while his team has the puck there or
  // is still fighting for it: he goes from outside the line or right at it, once the puck is deep and not his team's, and comes back if his team wins it, or from behind the play while they bring it up the ice.
  nextUp(T, p) {
    const i = ALL.indexOf(p.pos), L = T.def.lines, R = T.def.pairs; if (T.box.length && i < 5) { // a man short whoever is rested, in his own place if there is one, the lesser lines first
      const no = new Set(T.sk.flatMap(q => [q.a, q.sub]).concat(T.box.map(b => b.a))), k = i < 3 ? i : i - 3; for (const c of [k, 0, 1, 2]) for (const u of [...(i < 3 ? L : R)].reverse()) if (u[c] && !no.has(u[c]) && this.fresher(T, u[c], p.shT)) return u[c]; return null; }
    if (i > 4) return null; const rows = i < 3 ? L : R, at = i < 3 ? T.line : T.pair, a = rows[(at + 1) % rows.length][i % 3]; if (p.shT < SHIFT.WORN || !T.sk.some(q => q.a === a)) return a;
    for (let k = 2; k <= rows.length; k++) { const b = rows[(at + k) % rows.length][i % 3]; if (!T.sk.some(q => q.a === b)) return b; } return a; // he has come on with the next line and is worn out himself, while somebody of the last one is still out: he does not wait for that
  }
  // which line and which pair most of those on the ice belong to: after a penalty, when the best ones or the killers are out, whoever's turn it was
  turns(T) { for (const D of [false, true]) { const rows = D ? T.def.pairs : T.def.lines, n = r => rows[r].filter(a => T.sk.some(p => p.a === a)).length; let at = (D ? T.pair : T.line) % rows.length; for (let r = 0; r < rows.length; r++) if (n(r) > n(at)) at = r; if (D) T.pair = at; else T.line = at; } T.subs = null; }
  change(T) {
    const pk = this.puck, d = T.dir, py = pk.y * d, O = this.teams[1 - T.id], short = T.box.length > 0, may = !O.box.length && !T.out && this.period <= 3 && !this.delayed && this.state === 'play';
    const theirs = O.has && (pk.c || pk.pass && pk.pass.to), spot = p => -9 * d + (POS.indexOf(p.pos) - 2) * 3.2, far = p => hyp(-40 - p.x, spot(p) - p.y), isD = p => p.pos[1] === 'D';
    const safe = SHIFT.NEAR + Math.max(0, py + Math.min(0, pk.vy * d) * SHIFT.SOON - 25) * SHIFT.ROOM;
    for (const p of T.sk) {
      if (!p.sub || p.fell) continue; const D = far(p);
      if (D < 3.4) { const f = p.face; this.place(p, -39.8, p.y); p.face = p.hip = f; p.a = p.sub; p.sub = null; p.shT = this.unrested(T, p.a); if (T.slack > 0) p.react = 0.8 * T.slack; /* nobody has told him where to go */ if (!short) { T.subs = T.subs || [0, 0]; T.subs[isD(p) ? 1 : 0]++; } this.emit('change', { team: T.id, x: -40, y: p.y }); continue; }
      if (!may || pk.c === p || (pk.pass && pk.pass.to === p) || (theirs && D > safe) || (isD(p) && T.has && (pk.c || pk.pass && pk.pass.to) && py > 25 && D > 12) || this.t - p.subT > 5) { p.sub = null; p.subT = this.t + 1; continue; }
      p.tx = -40; p.ty = spot(p); p.urg = 1; p.thru = D > 9; p.rest = false; p.slot = null; p.role = 'line change';
    }
    if (T.subs && !short) { [false, true].forEach((D, k) => { if (T.subs[k] && T.sk.every(p => isD(p) !== D || (D ? T.def.pairs[(T.pair + 1) % T.def.pairs.length] : T.def.lines[(T.line + 1) % T.def.lines.length]).includes(p.a))) { if (D) T.pair++; else T.line++; T.subs[k] = 0; } }); if (!T.subs[0] && !T.subs[1]) T.subs = null; }
    const most = SHIFT.LONG + 10 * T.slack; /* without a coach everybody thinks he can stay a little longer */ if (!may || !T.sk.some(p => p.shT >= most && !p.sub && !p.fell)) return; // nobody who could go: the usual case
    const off = T.sk.filter(p => p.sub), ours = T.has && pk.c, deep = (py > SHIFT.DEEP || py > 0 && pk.vy * d > -12) && !ours && !(pk.pass && pk.pass.to && !theirs); if ((theirs || short) && !deep || off.length > (deep && !short ? 2 : 1)) return;
    const room = ours ? Math.min(...O.sk.map(o => hyp(o.x - pk.x, o.y - pk.y))) : 0, worn = T.sk.some(p => p.shT > SHIFT.WORN) ? 5 : 0, regroup = ours && py < -20 && room > SHIFT.FREE + 6 - worn, up = ours && py >= -20 && py < 25 && room > SHIFT.FREE - worn; if (!deep && !regroup && !up) return;
    const near = T.sk.reduce((a, b) => hyp(a.x - pk.x, a.y - pk.y) < hyp(b.x - pk.x, b.y - pk.y) ? a : b), on = new Set(T.sk.flatMap(p => [p.a, p.sub])); let pick = null, best = most;
    for (const p of T.sk) {
      const a = this.nextUp(T, p), D = far(p); if (p === near || deep && (p === T.press || p === T.chaser) || p.sub || p.fell || !a || on.has(a) || !this.fresher(T, a, p.shT) || p.shT < best || this.t < (p.subT || 0)) continue;
      if (deep ? D > Math.min(SHIFT.FAR, safe - (p.shT > SHIFT.WORN ? 2 : 8)) : up ? D > SHIFT.QUICK + clamp((p.shT - 30) * 1.2, 0, 24) || p.y * d > py + (p.shT > SHIFT.WORN ? 4 : -4) : D > 72) continue; // on the way up the ice only somebody behind the play who is at the bench in a moment
      if (isD(p) && (!deep && !up || p.y * d > 36 || off.some(isD))) continue;
      best = p.shT; pick = p;
    }
    if (pick) { pick.sub = this.nextUp(T, pick); pick.subT = this.t; }
  }

  // Three on three a team without a bench has two men to spare after all: whoever of a line is least tired plays, the centre in the middle if he is one of them. n: how many of them are wanted
  freshest(T, row, n) {
    const A = row.filter(a => !T.box.some(b => b.a === a)); const L = A.map(a => [a, this.unrested(T, a)]).sort((a, b) => a[1] - b[1]).slice(0, n).map(a => a[0]), at = row.map(a => L.includes(a) ? a : null);
    if (row.length === 3 && !at[1]) { const k = at[0] ? 0 : 2; at[1] = at[k]; at[k] = null; } if (row.length === 3 && !at[0] && T.sk.some(p => p.pos === 'LW')) { at[0] = at[2]; at[2] = null; } /* four of them: the one wing there is plays on the left, or the centre would */ return at;
  }
  dress(T) {
    const few = T.thin && this.period > 3, on = D => T.sk.filter(p => (p.pos[1] === 'D') === D).length, d = few ? { lines: [this.freshest(T, T.def.lines[0], on(false))], pairs: [this.freshest(T, T.def.pairs[0], on(true))], goalie: T.def.goalie } : T.def, up = this.period > 3 ? 0 : this.up(T), fit = (L, i, e) => { for (const j of [i, i + e]) if (L[j] && !T.sk.some(p => L[j].includes(p.a) && p.shT > SHIFT.WHISTLE) && !L[j].some(a => this.unrested(T, a) > SHIFT.WORN)) return j; return i; }, // a man more or less: the best ones, or the killers, unless they have only just been out for long
      f = up > 0 ? fit(d.lines, 0, 1) : up < 0 ? fit(d.lines, d.lines.length - 1, -1) : T.line % d.lines.length, q = up ? fit(d.pairs, 0, 1) : T.pair % d.pairs.length;
    const used = new Set(T.box.map(b => b.a)), take = (rows, i, col) => { for (let k = 0; k < rows.length; k++) for (const c of [col, 0, 1, 2]) { const a = rows[(i + k) % rows.length][c]; if (a && !used.has(a)) { used.add(a); return a; } } const b = T.thin && [...T.def.lines[0], ...T.def.pairs[0]].find(a => !used.has(a)); if (b) { used.add(b); return b; } /* nobody left of his kind: a forward helps out at the back */ return rows[i][col]; };
    const old = []; for (const p of T.all) { const i = ALL.indexOf(p.pos); if (!T.sk.includes(p)) continue; const was = p.a; p.a = i < 3 ? take(d.lines, f, i) : i < 5 ? take(d.pairs, q, i - 3) : take(d.lines, 0, 1); p.shT = p.a === was && p.shT || 0; if (p.a !== was) old.push([p, was]); }
    if (!up && T.sk.length === 5) for (const [p, was] of old) if (was && !T.box.some(b => b.a === was) && !T.sk.some(q => q.a === was) && this.unrested(T, p.a) > this.unrested(T, was) + 5) p.a = was; // whoever is more tired than the man he comes on for stays on the bench
    for (const p of T.sk) p.shT = p.shT || this.unrested(T, p.a);
    T.g.a = d.goalie;
  }

  // Can being stuck wear this team out? Not with anybody in the box, on either side, nor in overtime or with its goalie pulled: a man short they are stuck all the time, and in the others nobody can change
  wears(T) { return this.period <= 3 && !T.out && !this.teams.some(q => q.box.length); }
  // How much a team that is stuck has left, from 1 down to 0, for the bar on the scoreboard. Null while it is not stuck, or not for long enough to feel it
  stamina(T) { if (this.state !== 'play' || this.phase || !(T.pin > TIRED.SOON) || !this.wears(T)) return null; const v = clamp(1 - (T.lineT - TIRED.BAR[0]) / (TIRED.BAR[1] - TIRED.BAR[0]), 0, 1); return v < 0.85 ? v : null; }

  // how tired somebody still is who comes on now. T.rest: everybody who has played in this period, how tired he was when he was last out, and when that was
  fresher(T, a, than) { return this.unrested(T, a) <= than - TIRED.FRESH; }
  rested(T, a) { for (const r of T.rest) if (r.a === a) return r; return null; }
  unrested(T, a) { const r = this.rested(T, a); return r ? Math.max(0, r.w - (this.t - r.t) * TIRED.REST * (T.thin ? THIN.PACE : 1)) : 0; }

  // someone joins a live game: from the box, or over the boards as the extra attacker
  join(T, x, y, a) {
    const had = new Set(T.sk); this.refit(T);
    for (const p of T.sk) if (!had.has(p)) { this.place(p, x, y); if (a) p.a = a; else { const on = new Set(T.sk.filter(q => q !== p).map(q => q.a).concat(T.box.map(b => b.a))); p.a = T.def.lines.flat().find(q => !on.has(q)) || T.def.lines[0][0]; } p.shT = this.unrested(T, p.a); p.l = null; }
    for (const q of this.players) if (!q.l) q.l = [{}, {}]; for (const p of T.sk) for (const D of this.teams) { const l = p.l[D.id]; l.x = p.x * D.dir; l.y = p.y * D.dir; l.vx = l.vy = 0; }
  }

  place(p, x, y) {
    Object.assign(p, { x, y, tx: x, ty: y, vx: 0, vy: 0, stun: 0, cool: 0, hitCool: 0, noTouch: 0, wind: 0, slot: null, down: 0, brake: 0, wx: 0, wy: 0, gx: 0, gy: 0, ax: 0, ay: 0, fv: 0, hv: 0, bk: false, rest: false, clip: null, one: null, open: false, about: null, kneel: 0, pushing: 0, deke: 0, plan: null, fling: null, fell: null, role: '' });
    p.face = p.hip = atan2(this.puck.y - y, this.puck.x - x);
  }

  // ---------- penalties ----------
  // v: the man with the puck, if he was fouled from behind. Alone with the goalie that is a penalty shot instead
  foul(p, kind, v) {
    if (this.delayed || this.state !== 'play' || v && this.solos && this.hauled(p, v, kind) || p.T.box.length > 1) return;
    this.delayed = { p: p.a, T: p.T, kind, t: this.t }; this.emit('arm', { team: p.team });
    const c = this.puck.c; if (c && c.team === p.team || !c && p.T.has) this.penalise();
  }
  // In the overtime of a real game fewer of them are called, and in the last minute of a level third, as those go on into it
  get strict() { return this.real && (this.period > 3 || this.clock < REAL.LAST && this.teams[0].score === this.teams[1].score) ? this.foulRate * REAL.CALLS : this.foulRate; }
  penalise() { const T = this.delayed.T; this.whistle('penalty', sgn(this.puck.x || 1) * 22, -69 * T.dir); }
  book() { const { p, T, kind } = this.delayed; this.delayed = null; T.box.push({ a: p, kind, t: this.real ? this.lasts(120) : this.minor }); T.st.pim += 2; this.teams[1 - T.id].st.pp++; this.call({ team: T.id, a: p, kind }); this.emit('penalty', { team: T.id, a: p, kind }); }

  // clock and period as for goals. In the break the next period has been counted already
  call(c) { (this.calls = this.calls || []).push(Object.assign(c, { period: this.period - (this.state === 'break' ? 1 : 0), clock: this.clock })); }

  // ---------- the clock of a real game ----------
  // One that was taken over (this.real) has the twenty minutes of a real period on its clock, which runs that much faster than the play, but not in the last of them: there a second is a second, so the period takes longer than periodLen. The five
  // minutes of an overtime with a shootout after it are played as they are. this.clock is in seconds of play all the same, and so is what is left of a penalty: HockeyReel.real() and penalty() make of them what is shown
  // span(p): how long a period is, in seconds of play
  span(p) { const n = p > 3 ? Math.max(120, this.periodLen) : this.periodLen; return this.real && !(p > 3 && this.ends) ? n + REAL.LAST * (1 - n / 1200) : n; }
  // What is still to come of this period, and the one after it: [seconds of play, how many times as fast the clock runs]
  stretches() {
    const of = (c, p) => p > 3 && this.ends ? [[c, 1]] : [[Math.max(0, c - REAL.LAST), 1200 / this.periodLen], [Math.min(c, REAL.LAST), 1]], next = this.state === 'break' ? this.period : this.period + 1; return [...(next > this.period ? of(this.clock, this.period) : []), ...of(this.span(next), next)];
  }
  // how long it is, in seconds of play, until so many seconds have gone on that clock, on into the next period if need be: a penalty has its two minutes wherever it is called
  lasts(n) { let t = 0; for (const [s, k] of this.stretches()) { if (n <= s * k) return t + n / k; t += s; n -= s * k; } return t + n; }

  // ---------- pulling the goalie ----------
  pullUser(on, u = this.user) { this.pull(this.teams[u], on); }
  pull(T, on) { if (on && T.out === 0 && !T.thin /* there is nobody to come on for him */ && (this.state === 'play' || this.state === 'faceoff') && !this.phase) T.out = 1; else if (!on && T.out === 1) T.out = 0; else if (!on && T.out) T.back = true; }

  rand() { this.rs = (this.rs + 0x6D2B79F5) | 0; const a = this.rs; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  // A full copy of this moment. Stepping the copy with the same taps gives the same play again, which is what the goal replays are.
  copy() {
    const ctx = this.teams.map(T => T.ctx); for (const T of this.teams) T.ctx = null; let c; try { c = Object.setPrototypeOf(structuredClone(Object.assign({}, this, { ev: [] })), Match.prototype); } finally { this.teams.forEach((T, i) => { T.ctx = ctx[i]; }); }
    c.teams.forEach((T, i) => { const x = ctx[i]; T.ctx = x && Object.assign({}, x, { M: c, T, O: c.teams[1 - i], me: p => p.l[i] }); }); return c;
  }
  gauss() { return (this.rand() + this.rand() + this.rand() + this.rand() - 2) * 1.22; }
  // The state of play in one number, for two phones to compare at the same step. The last bit of any place or speed changes it, and so does a waiting tap that only one
  // of them knows of. Not everything is in it (small timers, how tired the men on the bench are): such a difference shows a little later, when it moves somebody or the dice
  sum() {
    let h = this.rs; const put = v => { BITS[0] = v === undefined ? -1e9 : +v + 0; /* + 0: minus nothing is nothing */ h = Math.imul(h ^ WORD[0], 0x5BD1E995); h = Math.imul(h ^ h >>> 15 ^ WORD[1], 0x1B873593); h ^= h >>> 13; }, pk = this.puck;
    for (const v of [this.t, this.clock, this.period, pk.x, pk.y, pk.z, pk.vx, pk.vy, pk.vz, pk.wob, pk.inNet, STATES.indexOf(this.state), this.stateT, pk.c ? this.players.indexOf(pk.c) : -1]) put(v);
    { const D = this.faceoff; for (const v of D ? [D.down, D.won, ...D.q.flatMap(q => q ? [q.a, q.r, q.soon] : [-1])] : [0]) put(v); }
    if (this.phase) { put(this.phase.length); put(this.phT); put(this.side); }
    { const s = this.solo; for (const v of s ? [1 + this.players.indexOf(s.p), s.u, s.off, s.aim && s.aim[0], s.aim && s.aim[1], s.readT] : [0]) put(v); }
    for (const T of this.teams) { const q = T.queue; for (const v of [T.score, T.line, T.pair, T.lineT, T.out, T.post, T.nerve, T.held, T.box.length, T.box.length ? T.box[0].t : 0, q ? 1 + ['pass', 'space', 'shoot'].indexOf(q.k) : 0, q ? q.until : 0, q && q.to ? this.players.indexOf(q.to) : -1, q && q.aim, q && q.high, q && q.then]) put(v); } for (const p of this.players) for (const v of [p.x, p.y, p.vx, p.vy, p.face, p.hip, p.stun, p.tx, p.ty, p.wind, p.cool, p.noTouch, p.shT, p.stride]) put(v); return h >>> 0;
  }
  emit(k, o) { this.ev.push(Object.assign({ k, x: this.puck.x, y: this.puck.y }, o)); }

  // ---------- stoppages ----------
  whistle(why, fx, fy, o) {
    if (this.state !== 'play') return;
    if (this.solo) this.leave(why); for (const T of this.teams) T.body = null; this.state = 'dead'; this.stateT = why === 'goal' ? 3.6 : 1.7; this.why = why; this.next = [fx, fy]; this.hush();
    this.offender = o && o.offender !== undefined ? o.offender : -1;
    if (this.delayed) { if (why === 'goal' && this.scored !== this.delayed.T.id) this.delayed = null; else { const T = this.delayed.T; if (why !== 'goal') { this.why = why = 'penalty'; this.next = [sgn(this.puck.x || 1) * 22, -69 * T.dir]; this.offender = -1; } this.book(); } }
    if (why !== 'goal') this.emit('whistle', { why });
  }

  setupFaceoff(fx, fy) {
    if (this.free) this.settled(); const pk = this.puck;
    Object.assign(pk, { x: fx, y: fy, vx: 0, vy: 0, z: 0, vz: 0, wob: 0, c: null, pass: null, shot: null, last: null, from: null, hidden: true, inNet: false, dump: false }); this.ic = null;
    this.fo = [fx, fy]; this.state = 'faceoff'; this.stateT = 1.25; this.hush(); this.faceoff = this.draws ? { down: 0, q: [null, null], won: -1, over: 0 } : null; if (this.draws) this.stateT = 1.15 + this.rand() * 1.15; // nobody can count on when it falls
    for (const T of this.teams) { // the forwards and the defencemen each by how long they have been out; a change that is half done is finished
      const five = T.sk.length > 2, most = (this.why === 'icing' ? 10 : SHIFT.WHISTLE + 10 * T.slack); // not five after a penalty shot: then as long as all of them had been out before it
      if (this.offender !== T.id) for (const D of [false, true]) {
        const L = T.sk.filter(p => (p.pos[1] === 'D') === D), rows = D ? T.def.pairs : T.def.lines, tired = (five ? L.reduce((a, p) => a + p.shT, 0) / L.length : T.lineT) > most, half = five && T.subs && T.subs[D ? 1 : 0] >= L.length / 2; if (!tired && !half) continue;
        let at = (D ? T.pair : T.line) + 1; if (tired && five) for (let k = 0; k < rows.length; k++) if (!L.some(p => p.shT > most && rows[(at + k) % rows.length].includes(p.a))) { at += k; break; } if (!half && five && this.why !== 'icing' && !rows[at % rows.length].some(a => this.fresher(T, a, L.reduce((s, p) => s + p.shT, 0) / L.length))) continue; /* those on the bench are no better off */ if (D) T.pair = at; else T.line = at; // nobody who has been out for long goes out again, whoever's turn it is
      }
      if (five) for (const p of T.all) if (!T.sk.includes(p)) p.shT = 0;
      if (T.back || T.out === 1) { T.out = 0; T.back = false; }
    }
    for (const T of this.teams) { T.subs = null; T.pin = 0; for (const p of T.all) { p.sub = null; p.jump = false; } }
    if (this.freed) this.freed = 0; const were = this.teams.map(T => T.sk); for (const T of this.teams) this.refit(T); for (const T of this.teams) if (!(this.why === 'icing' && this.offender === T.id && (T.thin && this.period > 3 ? T.sk.length === were[T.id].length && T.sk.every(p => were[T.id].includes(p)) : T.sk.length === 5 && !T.box.length) && T.sk.every(p => p.a))) this.dress(T); // after an icing the tired five stay out, and in overtime those of a team without a bench, unless there are to be more or fewer of them now
    for (const T of this.teams) {
      T.body = null; T.offs = false; T.wasIn = fy * T.dir > 25; T.entryT = 99; T.chaser = T.lane = null;
      const x = fx * T.dir, y = fy * T.dir, s = sgn(x), z = y > 30 ? 1 : y < -30 ? -1 : 0;
      let P;
      const inx = x - s * 16.5, out = x + s * 15.5;
      const L = s < 0 ? out : inx, Rr = s < 0 ? inx : out;
      if (z === 0) P = [[x - 17, y - 3], [x, y - 2.9], [x + 17, y - 3], [x - 11, y - 19], [x + 11, y - 19]];
      else if (z === 1) P = [[L, y - 3], [x, y - 2.9], [Rr, y - 3], s < 0 ? [-25, 33] : [-5, 34], s < 0 ? [5, 34] : [25, 33]];
      else P = [[L, y - 3], [x, y - 2.9], [Rr, y - 3], s < 0 ? [x - 1, y - 16] : [-3, -80], s < 0 ? [3, -80] : [x + 1, y - 16]];
      P.push([x - s * 9, y - 17]);
      for (const p of T.sk) { const b = P[ALL.indexOf(p.pos)]; this.place(p, clamp(b[0], -39.5, 39.5) * T.dir, b[1] * T.dir); p.face = p.hip = atan2(fy - p.y, fx - p.x); }
      const g = T.g; g.x = 0; g.y = -85.5 * T.dir; g.vx = g.vy = 0; g.tx = g.x; g.ty = g.y; g.down = 0; g.face = atan2(fy - g.y, fx - g.x); g.seen = []; g.sv = null; g.how = ''; g.slide = 0;
    }
    this.offender = -1;
    this.emit('setup', {});
  }

  // ---------- faceoffs ----------
  // Played by a person: the linesman drops the puck at a moment nobody knows, and then the quicker stick has the better odds. The flick also says where it is to go. Whoever does
  // nothing has the odds the two centres have by themselves; going too soon costs some. draw: { down: when the puck fell or 0, q: what each team did { a: which way, r: how long
  // after the drop, soon: he went too early }, won }. at: when the finger moved, by the clock of the match on that phone, as a tap from the other phone counts a little later
  flick(a, at, u = this.user) {
    const D = this.faceoff, T = this.teams[u]; if (!D || this.state !== 'faceoff' || !T || !T.person || !Number.isFinite(a) || !Number.isFinite(at)) return null; const t = clamp(at, this.t - 0.8, this.t), q = D.q[u];
    if (q && q.a !== null) return null; if (!D.down || t < D.down) { if (!q) { D.q[u] = { a: null, r: 0, soon: true }; this.emit('soon', { team: u }); } return D.q[u]; }
    D.q[u] = { a, r: t - D.down, soon: !!q }; return D.q[u];
  }
  // what a flick is worth: a third for a very quick one, nothing for an ordinary one, a little less than nothing for a late one
  quick(q) { return !q ? 0 : q.a === null ? -0.22 : clamp(0.36 * (1 - (q.r + this.brisk - 0.2) / 0.27), -0.1, 0.36) * (q.soon ? 0.2 : 1) - (q.soon ? 0.16 : 0); }
  face() { // the puck is about to fall, or is lying there
    const D = this.faceoff; if (!D) { this.drop(); return; } if (!D.down) { D.down = this.t; this.puck.hidden = false; this.emit('down', {}); return; }
    const on = this.t - D.down, all = this.teams.every(T => !T.person || D.q[T.id] && D.q[T.id].a !== null); if (all ? on > 0.12 : on > (this.duo ? 1.05 : 0.62)) this.drop();
  }

  drop() {
    const pk = this.puck, [A, B] = this.teams, ctr = T => T.sk.find(p => p.pos === 'C'), ca = ctr(A), cb = ctr(B), D = this.faceoff;
    const pa = D ? clamp(0.5 + (ca.a.hand - cb.a.hand) * 0.8 + this.quick(D.q[0]) - this.quick(D.q[1]), 0.08, 0.92) : clamp(0.5 + (ca.a.hand - cb.a.hand) * 0.8, 0.25, 0.75);
    const r = this.rand(), W = this.wins >= 0 ? this.teams[this.wins] : r < pa ? A : B; W.st.fo++; this.touches = [ctr(W)]; /* winning it can be an assist, and what was before the whistle cannot */ if (D) { D.won = W.id; D.over = this.t; }
    this.state = 'play'; pk.hidden = false; pk.last = ctr(W); pk.from = [pk.x, pk.y, W.id];
    const s = sgn(pk.x * W.dir), near = this.rand() < 0.7 ? s : -s, at = this.rand() < 0.8 ? (near < 0 ? 'LD' : 'RD') : near < 0 ? 'LW' : 'RW', put = D && D.q[W.id] && D.q[W.id].a !== null ? D.q[W.id].a : null; let to = W.sk.find(p => p.pos === at) || W.sk.find(p => p.pos !== 'C');
    if (put !== null) to = W.sk.filter(p => p !== ctr(W)).reduce((m, p) => { const f = q => Math.abs(angDiff(atan2(q.y - pk.y, q.x - pk.x), put)); return f(p) < f(m) ? p : m; }); // the way he flicked it
    const dx = to.x - pk.x, dy = to.y - pk.y, d = hyp(dx, dy) || 1;
    const v = 34 + this.rand() * 10;
    pk.vx = dx / d * v + this.gauss() * 2; pk.vy = dy / d * v + this.gauss() * 2;
    pk.pass = { by: ctr(W), to, t0: this.t, tried: new Set(this.players.filter(p => p.team !== W.id && p.pos !== 'G' && hyp(p.x - pk.x, p.y - pk.y) < 20)), fo: true, sauce: false, len: d };
    ca.noTouch = cb.noTouch = 0.5;
    for (const T of this.teams) { T.hasT = this.t; for (const p of T.sk) p.react = (T === W ? 0.1 : 0.25) * (1 + T.slack); }
    this.emit('faceoff', { team: W.id });
  }

  // ---------- main step ----------
  step(dt) {
    this.t += dt; for (const T of this.teams) this.crouch(T.g, dt);
    const pk = this.puck; if (this.phase) { this.phT += dt; if (this.phase !== 'after') { this.attempt(dt); return; } }
    if (this.state === 'over') { this.glide(dt); return; }
    if (this.state === 'faceoff') { this.stateT -= dt; if (this.stateT <= 0) this.face(); return; }
    if (this.state === 'dead') {
      this.stateT -= dt; this.glide(dt); if (this.phase && pk.c) this.carryPuck(dt); /* their goalie has caught it */ else this.freePuck(dt);
      if (this.stateT <= 0) {
        if (this.endAfter) { this.endAfter = false; this.finish(); }
        else if (this.free && !this.phase) this.award(); else this.setupFaceoff(this.next[0], this.next[1]);
      }
      return;
    }
    if (this.state === 'break') { this.stateT -= dt; this.glide(dt); if (this.stateT <= 0) { this.clock = this.span(this.period); this.setupFaceoff(0, 0); } return; }

    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0; this.emit('buzzer', {}); this.hush();
      if (this.solo) this.leave('time'); if (this.period >= 3 && this.teams[0].score !== this.teams[1].score) this.finish(); else if (this.period > 3 && this.ends) { this.state = 'over'; this.emit('level', {}); }
      else { this.period++; for (const T of this.teams) if (T.out) T.back = true; this.state = 'break'; this.stateT = 4; for (const T of this.teams) { T.line = T.pair = 0; T.subs = null; T.pin = 0; if (T.thin) continue; T.rest = []; for (const p of T.all) p.shT = 0; } this.emit('period', { period: this.period }); if (this.delayed) this.book(); /* a foul still waiting for the whistle is called at the horn: the next period begins a man short */ }
      this.delayed = null; return;
    }
    for (const T of this.teams) { T.lineT = 0; T.pin = pk.y * T.dir < -25 ? T.pin + dt : 0; const stuck = T.pin && !T.has && this.wears(T) ? TIRED.STUCK * Math.min(1, T.pin / TIRED.SOON) : 0; for (const p of T.sk) { p.shT += dt * ((T.hunt ? 1.7 : 1) /* pressing wears a line out */ + stuck) * (T.thin ? THIN.PACE : 1); if (this.period > 3 && !T.thin) p.shT = Math.min(p.shT, TIRED.HEAVY[0]); T.lineT += p.shT / T.sk.length; const r = this.rested(T, p.a); if (r) { r.w = p.shT; r.t = this.t; } else T.rest.push({ a: p.a, w: p.shT, t: this.t }); } T.variantT -= dt; T.entryT += dt; if (T.has) { T.st.poss += dt; if (pk.y * T.dir > 25) T.st.oz += dt; } }

    for (const T of this.teams) if (T.box.length) for (const b of [...T.box]) { b.t -= dt; if (b.t <= 0) { T.box.splice(T.box.indexOf(b), 1); this.emit('release', { team: T.id }); if (this.period <= 3 || this.real) { if (this.period > 3) this.freed = (this.freed || 0) + 1; this.join(T, 40, 7 * T.dir, b.a); } if (!this.teams.some(q => q.box.length)) for (const q of this.teams) this.turns(q); } }
    root.HockeyAI.update(this, dt); if (this.solos) this.watch(dt);
    for (const T of this.teams) this.change(T);
    this.arm();
    for (const p of this.players) p.pos === 'G' ? (this.solo && this.solo.g === p ? this.track(p, dt) : this.moveGoalie(p, dt)) : this.move(p, dt);
    this.collide(dt);
    if (pk.c) this.carryPuck(dt); else this.freePuck(dt);
    if (this.state === 'play') this.rules(dt);
    if (this.state === 'play' && !pk.c) this.pickups(dt);
    if (this.state === 'play' && pk.c) this.checks(dt);
    if (this.delayed && this.state === 'play' && this.t - this.delayed.t > 9) this.penalise();
    this.runQueue();
  }

  finish() { if (this.free) this.settled(); this.state = 'over'; this.emit('final', {}); }

  glide(dt) {
    // after a goal the scorer peels off towards the corner with his arms up and the others skate to him
    const W = this.state === 'dead' && this.why === 'goal' ? this.teams[this.scored] : null, who = W && this.goals[this.goals.length - 1].who, star = W && (W.sk.find(p => p.a === who) || W.sk[0]); if (W) this.collide(dt);
    for (const p of this.players) {
      if (p.fell) { this.down(p, dt); continue; }
      if (W && p.team === W.id && p.pos !== 'G') {
        const x = p === star ? sgn(p.x || 1) * 31 : star.x, y = p === star ? 68 * W.dir : star.y, dx = x - p.x, dy = y - p.y, d = hyp(dx, dy) || 1, top = p === star ? Math.min(13, d) : d < 5 ? 0 : Math.min(22, 6 + d * 0.8), ac = 22 * dt, ux = clamp(dx / d * top - p.vx, -ac, ac), uy = clamp(dy / d * top - p.vy, -ac, ac), s = hyp(p.vx, p.vy); p.vx += ux; p.vy += uy; p.x += p.vx * dt; p.y += p.vy * dt; p.wind = 0; p.one = p.about = null; p.open = false; p.bk = false; p.brake = Math.max(0, p.brake - dt * 4); p.kneel = Math.max(0, p.kneel - dt); if (p.clip && this.t - p.clip.t0 > 1) p.clip = null;
        p.pushing += ((top > 5 && s > 2 ? 0.7 : 0) - p.pushing) * Math.min(1, dt * 6); p.stride += dt * 8 * Math.min(1, p.pushing * 2); const k = Math.min(1, dt * 8), wf = s > 3 ? atan2(p.vy, p.vx) : p === star ? p.face : atan2(dy, dx); p.ax += (ux / dt - p.ax) * k; p.ay += (uy / dt - p.ay) * k; if (!p.clip || this.t - p.clip.t0 > 0.35) { p.hip += clamp(angDiff(wf, p.hip), -6 * dt, 6 * dt); p.face += clamp(angDiff(wf, p.face), -6 * dt, 6 * dt); }
        const b = board(p.x, p.y); if (b.d < 1.6) { p.x += b.nx * (1.6 - b.d); p.y += b.ny * (1.6 - b.d); } this.netPush(p); continue;
      }
      if (p.pos === 'G' && this.lies(p)) { this.skid(p, dt); this.netPush(p); continue; } const f = exp(-1.1 * dt); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.brake = Math.max(0, p.brake - dt * 4); p.wind = 0; p.one = p.about = null; p.open = false; p.pushing *= exp(-dt * 5); p.ax *= exp(-dt * 6); p.ay *= exp(-dt * 6); p.wx = p.vx; p.wy = p.vy; p.kneel = Math.max(0, p.kneel - dt);
      p.down = Math.max(0, p.down - dt); if (p.pos === 'G') p.stride += hyp(p.vx, p.vy) * dt * 0.1;
      const b = board(p.x, p.y); if (b.d < 1.6) { p.x += b.nx * (1.6 - b.d); p.y += b.ny * (1.6 - b.d); }
      this.netPush(p);
    }
  }

  // ---------- skating ----------
  move(p, dt) {
    const pk = this.puck, mine = pk.c === p, dir = p.T.dir; if (!mine) p.eyes = p.about = null;
    p.stun = Math.max(0, p.stun - dt); p.cool -= dt; p.hitCool -= dt; p.noTouch -= dt; p.stopCool -= dt; p.react = Math.max(0, p.react - dt); p.kneel = Math.max(0, p.kneel - dt); p.dekeCool -= dt;
    if (p.fell) { this.down(p, dt); return; }
    if (p.wind > 0) { if (p.load > this.t && mine && p.T.held && p.clip && p.wind <= PICK.WRIST) p.clip.t0 = this.t + p.wind; /* the stick is back and waits for the finger */ else p.wind -= dt; if (p.wind <= 0) { if (mine && p.fling) this.flung(p); else if (mine && p.T.held && !this.solo && p.clip && p.clip.k !== 'slap' && this.bomb(p)) this.windUp(p, 'slap', p.clip.a); else { if (mine) this.release(p, p.clip && p.clip.k === 'slap'); p.wind = 0; } } }
    if (p.about && (this.off(p) < TURN.DONE || this.t - p.gotT > TURN.MOST)) this.shoot(p, p.about.aim, false, p.about.high); // he has turned to the net
    const ct = p.clip ? this.t - p.clip.t0 : 9; if (p.clip && ct > (CLIPS[p.clip.k] ? CLIPS[p.clip.k].post : p.clip.k === 'check' || p.clip.k === 'stagger' || p.clip.k === 'rim' ? 0.62 : 0.34)) p.clip = null;
    if (p.clip && p.clip.k === 'rim' && p.rim !== pk.sentT && (pk.c || !pk.dump)) p.clip = null; // somebody else has it: up and on
    const s = hyp(p.vx, p.vy), hx = s > 1.5 ? p.vx / s : cos(p.hip), hy = s > 1.5 ? p.vy / s : sin(p.hip), va = s > 1.5 ? atan2(p.vy, p.vx) : p.hip;
    const past = !mine && pk.c && pk.c.team !== p.team && p.y * dir > pk.c.y * dir; // the man with the puck has got past him: from behind nobody is quicker for pressing, nor for going at the man as long as that one has open ice
    let max = G.vmax * p.a.speed * (1 - weary(p)) * (mine ? laden(p) : past && pk.c.ice ? 1 : p.T.body && p.T.body.p === p || p.T.also === p ? 1.1 : p.hunt && !past ? 1.07 : 1);
    if (p.bk && !p.open) max *= 0.82; /* not on the few feet to where he waits for a pass: he would be late, and somebody was at the back door a tenth less often */ if (p.stun > 0) max *= 0.3; if (p.wind > 0) max *= p.clip && p.clip.k === 'slap' ? 0.5 : 0.8; if (p.kneel > 0) max *= 0.25; if (p.clip && p.clip.k === 'rim') max *= 0.45; if (mine && (p.jam > 0 || p.lean > 0)) max *= 1 - Math.max(JAM.SLOW * clamp(p.jam / 0.8, 0, 1), p.lean || 0); if (p.one) max *= 0.6; if (p.about) max *= TURN.SLOW;

    // where to: a settled player drifts in his spot instead of chasing every small change of it
    const [tx, ty, thru] = this.route(p), dx = tx - p.x, dy = ty - p.y, d = hyp(dx, dy), direct = mine || thru || p.thru || p.slot === 'receiving' || p.slot === 'puck race';
    if (direct) p.rest = false; else if (p.rest ? d > (p.mark ? 2.8 : 6.5) : d < (p.mark ? 1.2 : 2.2)) p.rest = !p.rest; // a man who is marking somebody moves with him
    let wx, wy;
    if (p.rest) { const k = Math.max(0, s - 7 * dt * 8) / (s || 1); wx = p.vx * k + dx * 0.25; wy = p.vy * k + dy * 0.25; }
    else { let sp = max * p.urg; if (!thru && !p.thru) sp = Math.min(sp, Math.sqrt(2 * (direct ? 18 : 13) * Math.max(0, d - 0.8))); wx = d > 0.01 ? dx / d * sp : 0; wy = d > 0.01 ? dy / d * sp : 0; }
    const by = p.one || this.awaits(p); if (by) { const t = Math.max(by.eta, 0.06); wx = p.vx + by.ox / t * 1.15; wy = p.vy + by.oy / t * 1.15; /* his own top speed, without what p.one takes off it above */ const v = hyp(wx, wy), top = Math.max(p.one ? max / 0.6 : max, hyp(p.vx, p.vy) - 0.1); if (v > top) { wx *= top / v; wy *= top / v; } } // he glides on, and steps to where the pass comes by
    else if (p.gx || p.gy) { wx += p.gx; wy += p.gy; const v = hyp(wx, wy); if (v > max) { wx *= max / v; wy *= max / v; } } // out of a teammate's way, see HockeyAI.apart
    const kf = (by ? EASE_ONE : direct ? EASE_AT : EASE_SPOT)(dt); p.wx += (wx - p.wx) * kf; p.wy += (wy - p.wy) * kf; wx = p.wx; wy = p.wy;

    // stay onside: never glide over the attacking blue line before the puck
    const ly = p.y * dir;
    if (!mine && pk.y * dir < 25.3 && ly < 26) { const lim = Math.sqrt(2 * 20 * Math.max(0, 24.4 - ly)); if (wy * dir > lim) wy = lim * dir; if (p.vy * dir > lim + 3) wy = Math.min(wy * dir, lim * 0.5) * dir; }

    if (!mine && p.lid) { const lim = Math.sqrt(2 * 15 * Math.max(0, p.lid - ly)); if (wy * dir > lim) wy = lim * dir; } // three against five: not further out than this (trio() in ai.js)
    if (mine && !p.T.wasIn && ly > 0 && this.inside(p)) { const lim = ly > 24.5 ? -Math.min(9, (ly - 24.5) * 4) : Math.sqrt(2 * 22 * Math.max(0, 18.5 - ly)); if (wy * dir > lim) wy = lim * dir; } // a mate is still in there: hold up at the line, and whoever came too fast for that turns back to the puck, which stays outside (carryPuck)

    // edges: strong push at low speed, little left at the top, hard braking, limited turning
    const ax = wx - p.vx, ay = wy - p.vy; let al = ax * hx + ay * hy, at = -ax * hy + ay * hx; const want = al, dsp = hyp(wx, wy);
    const quick = p.jump && !mine ? JUMP : by ? ONE.QUICK : 1; al = clamp(al, -G.brake * quick * dt, G.accel * quick * p.a.speed * (1 - 0.55 * clamp(s / max, 0, 1)) * dt); at = clamp(at, -G.turn * quick * dt, G.turn * quick * dt);
    if (want < -7.5 && s > 11) {
      if (p.brake < 0.3 && p.stopCool <= 0) { p.stopCool = 0.9; if (s > 14) this.emit('stop', { x: p.x, y: p.y, v: s, p }); }
      p.brake = Math.min(1, p.brake + dt * 7);
    } else p.brake = Math.max(0, p.brake - dt * 4);
    const ox = p.vx, oy = p.vy; p.vx += al * hx - at * hy; p.vy += al * hy + at * hx; p.x += p.vx * dt; p.y += p.vy * dt;
    const ka = EASE_LEAN(dt); p.ax += ((p.vx - ox) / dt - p.ax) * ka; p.ay += ((p.vy - oy) / dt - p.ay) * ka;

    // strides: push while there is speed to gain, then glide for a moment once up to pace. In his spot he stands, unless he is getting out of somebody's way
    let eff = p.rest && hyp(p.gx, p.gy) < 3 || p.brake > 0.15 || p.kneel > 0 || p.one || p.wind > 0 || p.clip && ct < 0.4 && p.clip.k !== 'poke' || dsp < 4 || dsp < s - 2.5 ? 0 : clamp(0.4 + dsp / max * 0.6, 0, 1);
    if (eff && p.urg < 0.97 && s > dsp - 1.5 && sin(this.t * 1.9 + p.seed) > 0.05 - 0.75 * heavy(p)) eff = 0; // tired, he glides more
    p.pushing += (eff - p.pushing) * (eff > p.pushing ? EASE_PUSH : EASE_GLIDE)(dt);
    const ns = hyp(p.vx, p.vy), old = Math.floor(p.stride / Math.PI);
    if (p.pushing > 0.05) p.stride += dt * lerp(10.5, 7.4, clamp(ns / 22, 0, 1));
    if (Math.floor(p.stride / Math.PI) !== old && ns > 4 && p.pushing > 0.3) this.emit('stride', { x: p.x, y: p.y, v: ns, p, push: p.pushing });

    // shoulders: eyes on the puck, but the chest mostly follows the skates; skate backwards only when defending
    // Set up in their zone, whoever has the puck keeps his chest to his mates (p.eyes, from carry() in ai.js) whichever way he goes: forwards, backwards, or along the line with his hips half open
    let wf, open = null; const C = p.clip && CLIPS[p.clip.k];
    if (mine && p.eyes) { const la = atan2(p.eyes[1] - p.y, p.eyes[0] - p.x), far = b => Math.abs(angDiff(la, va + b)) + OPEN.KEEP * Math.abs(angDiff(p.hip, va + b)); if (s > 2) p.bk = far(Math.PI) < far(0); const on = s > 2 ? va + (p.bk ? Math.PI : 0) : la, r = angDiff(la, on); open = [on + clamp(r, -OPEN.CHEST, OPEN.CHEST), on + clamp(r, -1, 1) * lerp(OPEN.SLOW, OPEN.FAST, clamp((s - 4) / 9, 0, 1))]; }
    else if (mine) p.bk = false;
    else if (p.open) open = this.wait(p, s, va);
    if (p.about) open = [this.sight(p, 0.45), this.sight(p, TURN.AIM)]; else if (p.one && !this.pucks) open = [this.sight(p, 1.1 * p.one.wide), this.sight(p, TURN.HIT * p.one.wide)]; // he turns to the net, for the shot
    if (C && ct > -C.pre) wf = p.clip.a + (p.a.left ? 1 : -1) * clipAt(C, ct)[AT.turn] * (p.clip.wide || 1);
    else if (open) wf = open[0];
    else if (mine) wf = ns > 4 ? va : atan2(89 * dir - p.y, -p.x);
    else {
      const la = p.look ? atan2(p.look[1] - p.y, p.look[0] - p.x) : va, rel = angDiff(la, va), can = !p.T.has && !direct && p.urg < 0.99;
      if (!p.bk && can && Math.abs(rel) > 1.95 && ns > 3 && ns < 21) p.bk = true; else if (p.bk && (!can || Math.abs(rel) < 1.25 || ns > 25 || ns < 1.2)) p.bk = false;
      wf = ns < 4.5 ? la : p.bk ? va + Math.PI + clamp(angDiff(la, va + Math.PI), -0.7, 0.7) : va + clamp(rel, -1, 1) * (ns < 14 ? 0.75 : 0.45);
    }
    if (p.brake > 0.25 && !C && !p.about) wf += angDiff(p.hip, wf) * 0.4 * p.brake; // shoulders open up in a stop
    const kw = C && ct > -C.pre && ct < 0.25 ? 900 : 130; p.fv += (kw * angDiff(wf, p.face) - 2 * Math.sqrt(kw) * p.fv) * dt; p.fv = clamp(p.fv, kw > 200 ? -17 : -7, kw > 200 ? 17 : 7); p.face += p.fv * dt;
    // hips: along the travel, across it in a hockey stop, around in one pivot when going from forward to backward
    let wh = p.face; if (C && ct > -C.pre && ct < C.post * 0.7) wh = p.clip.a + (p.a.left ? 1 : -1) * clipAt(C, ct)[AT.turn + 1] * (p.clip.wide || 1); else if (p.brake > 0.25 && ns > 3 && !p.about) wh = va + (angDiff(p.hip, va) > 0 ? 1 : -1) * 1.45; else if (open) wh = open[1]; else if (ns > 3) wh = p.bk ? va + Math.PI : va;
    p.hv += (110 * angDiff(wh, p.hip) - 21 * p.hv) * dt; { const m = p.about ? TURN.SPIN : 8; p.hv = clamp(p.hv, -m, m); } p.hip += p.hv * dt;
    const tw = angDiff(p.face, p.hip); if (Math.abs(tw) > 1.45) p.hip += (Math.abs(tw) - 1.45) * sgn(tw) * Math.min(1, dt * 14);

    const b = board(p.x, p.y);
    if (b.d < 1.5) {
      const vn = p.vx * b.nx + p.vy * b.ny;
      p.x += b.nx * (1.5 - b.d); p.y += b.ny * (1.5 - b.d);
      if (vn < 0) { p.vx -= vn * b.nx; p.vy -= vn * b.ny; if (vn < -13) this.emit('boards', { x: p.x, y: p.y, v: -vn * 2.2, body: true }); }
    }
    this.netPush(p);
  }

  // so far round from the net on his forehand side, as an angle on the rink
  sight(p, r) { return atan2(89 * p.T.dir - p.y, -p.x) + (p.a.left ? r : -r); }
  // How far is his body from where a shot has it? By where his hips are seen: in a fast turn that is a moment behind (pose() in body.js)
  off(p) { return Math.abs(angDiff(this.sight(p, TURN.AIM), p.hip - p.hv * TURN.LAG)); }
  // How somebody waits for a pass he could shoot: [chest, hips]. Between the net and the puck, and with the puck behind him sideways, on his forehand. He skates to his place forwards or backwards, whichever turns him less, but forwards when it is far, with his hips half open, so that the skates still go the way he does
  wait(p, s, va) {
    const pk = this.puck, hs = p.a.left ? 1 : -1, n = this.sight(p, 0), k = angDiff(atan2(pk.y - p.y, pk.x - p.x), n) * hs, la = n + hs * (k > 2 || k < -2 ? TURN.FORE : clamp(k * TURN.HALF, -TURN.BACK, TURN.FORE)); if (s < 2) return [la, la];
    const far = b => Math.abs(angDiff(la, va + b)) + OPEN.KEEP * Math.abs(angDiff(p.hip, va + b)); if (s > TURN.TOP || hyp(p.tx - p.x, p.ty - p.y) > TURN.FAR) p.bk = false; else if (far(p.bk ? 0 : Math.PI) < far(p.bk ? Math.PI : 0) - TURN.STAY) p.bk = !p.bk; const on = va + (p.bk ? Math.PI : 0), r = angDiff(la, on); const c = lerp(OPEN.CHEST, TURN.CHEST, clamp((s - TURN.TOP) / 6, 0, 1)); return [on + clamp(r, -c, c), on + clamp(r, -1, 1) * lerp(OPEN.SLOW, OPEN.FAST, clamp((s - 4) / 9, 0, 1))];
  }
  // Does he get round to a one-timer, with the puck there in eta seconds? Target practice and breakaways know nothing of it
  round(p, eta) { return !!this.pucks || !!this.solo || Math.abs(angDiff(this.sight(p, TURN.HIT), p.hip)) <= TURN.LEAST + TURN.WIND * Math.min(eta, CLIPS.one.pre) + TURN.RATE * Math.max(0, eta - CLIPS.one.pre); }

  // Knocked off his feet: he slides on, along the boards or into them, and gets up when his time is over. fell: { t0, dur, a the way he was sent, k how he lies (body.js), h the way he faces }
  down(p, dt) {
    const F = p.fell, s = hyp(p.vx, p.vy), f = Math.max(0, s - 11 * dt) / (s || 1); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.wx = p.vx; p.wy = p.vy; p.ax = p.ay = 0; p.pushing = p.brake = p.fv = p.hv = 0; p.bk = p.rest = false;
    const k = Math.min(1, dt * 9); p.hip += angDiff(F.h, p.hip) * k; p.face += angDiff(F.h, p.face) * k;
    const b = board(p.x, p.y), m = F.k === 'wall' ? 1.9 : 1.6 + 2.3 * Math.max(0, -(b.nx * cos(F.h) + b.ny * sin(F.h)) * (F.k === 'back' ? -1 : 1)); if (b.d < m) { const vn = p.vx * b.nx + p.vy * b.ny, q = b.d < 1.5 ? m - b.d : Math.min(m - b.d, 9 * dt); /* his head and arms stay inside the boards */ p.x += b.nx * q; p.y += b.ny * q; if (vn < 0) { p.vx -= vn * b.nx * 1.15; p.vy -= vn * b.ny * 1.15; } }
    this.netPush(p); if (this.t - F.t0 > F.dur) { p.fell = null; p.stun = 0; }
  }

  netPush(p) {
    for (const e of [-1, 1]) {
      const y = p.y * e, m = 1.2;
      if (Math.abs(p.x) < RINK.NW + m && y > RINK.GL - (p.pos === 'G' ? -0.2 : 0.3) && y < RINK.GL + RINK.ND + m) {
        const a = RINK.NW + m - Math.abs(p.x), f = y - (RINK.GL - 0.3), k = RINK.GL + RINK.ND + m - y;
        if (a < f && a < k) { p.x += sgn(p.x) * a; p.vx = 0; } else if (f < k) { p.y -= e * f; if (p.vy * e > 0) p.vy = 0; } else { p.y += e * k; if (p.vy * e < 0) p.vy = 0; }
      }
    }
  }

  // Is a teammate of p still over the attacking blue line?
  inside(p) { return p.T.sk.some(q => q !== p && q.y * p.T.dir > 25.6); }

  // Go around the net rather than through it.
  route(p) {
    for (const e of [-1, 1]) {
      const x0 = p.x, y0 = p.y * e, x1 = p.tx, y1 = p.ty * e;
      if (y0 < 78 && y1 < 88) continue;
      const bx = 4.4, by0 = 87.2, by1 = 94;
      if (!segBox(x0, y0, x1, y1, bx, by0, by1)) continue;
      let best = null, bd = 1e9;
      for (const cx of [-6, 6]) for (const cy of [86.4, 95.2]) {
        if (segBox(x0, y0, cx, cy, bx, by0, by1)) continue;
        const d = hyp(cx - x0, cy - y0) + hyp(x1 - cx, y1 - cy) + (segBox(cx, cy, x1, y1, bx, by0, by1) ? 8 : 0);
        if (hyp(cx - x0, cy - y0) < 1.4) continue;
        if (d < bd) { bd = d; best = [cx, cy * e, true]; }
      }
      if (best) return best;
    }
    return [p.tx, p.ty, false];
  }

  // is a defender of T winning the race back to the dots?
  homeFirst(T) { const e = S => Math.min(...S.sk.map(p => Math.max(0, p.y * T.dir + 69) / Math.max(14, -p.vy * T.dir))); return e(T) <= e(this.teams[1 - T.id]); }

  // Where a goalie can meet a loose puck: the first place on its way that he reaches before it has gone past, near enough to his net, and well before any opponent. Null if there is none
  fetch(g, P = root.HockeyAI.path(this.puck)) {
    const T = g.T, d = T.dir, AI = root.HockeyAI, out = g.away, spare = out ? 0.7 : 1.1;
    const skate = (x, y) => { let l = hyp(x - g.x, y - g.y); if (segBox(g.x, -g.y * d, x, -y * d, 4.4, 87.2, 94)) l = 1e9; for (const cx of l > 1e8 ? [-6, 6] : []) for (const cy of [-86.4, -95.2]) { const q = hyp(cx - g.x, cy * d - g.y) + hyp(x - cx, y - cy * d) + (segBox(cx, -cy, x, -y * d, 4.4, 87.2, 94) ? 9 : 0) + (segBox(g.x, -g.y * d, cx, -cy, 4.4, 87.2, 94) ? 9 : 0); if (q < l) l = q; } return (out ? 0.1 : 0.3) + Math.max(0, l - 2.5) / 18; };
    const first = S => { let t = 9; for (const o of S.sk) t = Math.min(t, AI.reach(o, P)[0]); return t; }; // how soon one of them has it
    for (let i = 0; i < P.length; i++) {
      const [x, y, v] = P[i], t = i * 0.1, ly = y * d; if (v > 48 || ly > -62 || Math.abs(x) > (ly < -89 ? 15 : 20)) continue; // the corners are not his
      const s = skate(x, y); if (s > t + (v < 4 ? 9 : 0)) continue; const at = Math.max(s, t);
      return first(this.teams[1 - T.id]) > at + spare && (out || first(T) > at + 0.35) ? [x, y] : null;
    }
    return null;
  }

  moveGoalie(g, dt) {
    const pk = this.puck, T = g.T, d = T.dir; g.stun = Math.max(0, g.stun - dt); if (g.clip && this.t - g.clip.t0 > 0.4) g.clip = null;
    if (pk.c === g) { this.mind(g, dt); return; }
    if (this.lies(g)) { const v = g.sv; if (v.a !== undefined && this.t - v.t0 < 0.25) g.face += clamp(angDiff(v.a, g.face), -LATE.ROUND * dt, LATE.ROUND * dt); this.skid(g, dt); this.netPush(g); g.seen = [[pk.x, pk.y]]; return; } // he lies there, and has to get up first
    if (T.out === 1) { // sprint for the bench, the extra man jumps on when he gets there
      const bx = -40.5, by = -9 * d, dx = bx - g.x, dy = by - g.y, l = hyp(dx, dy) || 1, ac = 30 * dt; g.vx += clamp(dx / l * 23 - g.vx, -ac, ac); g.vy += clamp(dy / l * 23 - g.vy, -ac, ac); g.x += g.vx * dt; g.y += g.vy * dt; g.stride += 9 * dt; g.face += clamp(angDiff(atan2(g.vy, g.vx), g.face), -9 * dt, 9 * dt);
      if (l < 6) { T.out = 2; this.emit('pulled', { team: T.id }); this.join(T, -39.5, by); } return;
    }
    g.down = Math.max(0, g.down - dt);
    // a loose puck on its way into the net, off the boards or a skate: he stays home and gets in front of it
    let home = null; if (!pk.c && !pk.shot && !pk.inNet && pk.y * d < 0 && pk.vy * d < -4) { const P = root.HockeyAI.path(pk); for (let i = 1; i < P.length; i++) { const y0 = P[i - 1][1] * d, y1 = P[i][1] * d; if (y0 > -88 && y1 <= -88) { const x = lerp(P[i - 1][0], P[i][0], (y0 + 88) / (y0 - y1)); if (Math.abs(x) < 5) home = clamp(x, -2.8, 2.8) * d; break; } } }
    // a loose puck deep with nobody on it: come out, stop it and move it up. Only for one he gets to in good time, and as soon as he sees that he will not, he turns back
    if (home === null && !pk.c && !pk.shot && !pk.inNet && pk.y * d < -58 && !(this.ic && this.ic.team !== T.id && this.homeFirst(T)) && this.t > Math.max(g.playT || 0, (g.reb || 0) + 0.7) && !(pk.pass && pk.pass.to)) {
      if (this.t >= (g.roamT || 0) || !g.away) { g.roamT = this.t + 0.1; g.roam = this.fetch(g); }
      if (g.roam) {
        g.tx = g.roam[0]; g.ty = g.roam[1]; const [rx, ry] = this.route(g), dx = rx - g.x, dy = ry - g.y, l = hyp(dx, dy) || 1, ac = 60 * dt, sp = Math.min(20, l * 7); g.vx += clamp(dx / l * sp - g.vx, -ac, ac); g.vy += clamp(dy / l * sp - g.vy, -ac, ac); g.x += g.vx * dt; g.y += g.vy * dt; g.stride += 7 * dt; g.face += clamp(angDiff(l > 2 ? atan2(dy, dx) : atan2(pk.y - g.y, pk.x - g.x), g.face), -9 * dt, 9 * dt); g.away = true;
        const b = board(g.x, g.y); if (b.d < 1.6) { g.x += b.nx * (1.6 - b.d); g.y += b.ny * (1.6 - b.d); } this.netPush(g);
        if (hyp(pk.x - g.x, pk.y - g.y) < 4 && hyp(pk.vx, pk.vy) < 50 && !caged(g.x, g.y, pk.x, pk.y)) this.take(g, 'stick'); return;
      }
    }
    if (g.away) g.playT = Math.max(g.playT || 0, this.t + 1.2); // he has given it up: home, and no second thoughts
    g.away = false;
    // tracks the puck with a small reaction delay
    const P = pk.pass, to = P && P.to && P.to.team !== g.team && P.by.pos !== 'G' ? P.to : null; if (to && P.seenT === undefined && P.tx !== undefined) P.seenT = P.t0 + (P.sharp || pk.y * d > -25 ? 0 : this.notice(g, P)); const blind = to ? !P.sharp && this.t < P.seenT : g.lost > PEER.GONE && g.lost < PEER.FIND;
    g.seen = g.seen || []; if (!blind || !g.seen.length) g.seen.push([pk.x, pk.y]); const good = able(g), lag = Math.round((0.15 - SAVE.LAG * good) / dt); /* a better one follows sooner, and comes further out */ while (g.seen.length > lag) g.seen.shift();
    let [sx, sy] = g.seen[0];
    const c = pk.c; if (c && c.team !== g.team) { const near = clamp((32 - hyp(pk.x, pk.y + 89 * d)) / 10, 0, 1) * WITH * lag * dt; sx += c.vx * near; sy += c.vy * near; } // close to the net he moves along with whoever has the puck, instead of after him: only a sudden turn leaves him behind
    // a pass out from beside or behind his net: once he has seen it leave the stick he goes for the man it is on its way to, not after the puck, or he would still be at his post when the shot comes
    if (to && P.sharp && this.t - P.t0 > LOW.READ) { g.ahead = this.t; const t = clamp(P.t0 + P.dur - this.t, 0, 1) * 0.9, o = to.one; sx = o ? (to.x + o.cx) / 2 : to.x + to.vx * t + cos(to.face) * 2.2; sy = o ? (to.y + o.cy) / 2 : to.y + to.vy * t + sin(to.face) * 2.2; }
    // any other pass he sees sooner or later (notice()), and one to the other side he goes after the man at once, or he would trail behind the puck all the way
    else if (to && !blind && P.tx !== undefined) { const k = clamp((Math.abs(angDiff(atan2(P.ty + 89 * d, P.tx), atan2(pk.from[1] + 89 * d, pk.from[0]))) - LATE.TURN[0]) / (LATE.TURN[1] - LATE.TURN[0]), 0, 1); sx = lerp(sx, P.tx, k); sy = lerp(sy, P.ty, k); }
    const px = sx * d, py = sy * d;
    let tx, ty; g.post = 0;
    if (py < -83.5 && Math.abs(px) < 40 && (py < -88 || Math.abs(px) / (py + 90) > 2.4)) { tx = sgn(px) * 2.5; ty = -88; if (hyp(px, py + 89) < 26 && Math.abs(tx * d - g.x) < 1.2) g.post = sgn(px) * d; } // seals the post
    else {
      const dx = px, dy = py + 89, l = hyp(dx, dy) || 1, dep = clamp(1.1 + l * LATE.OUT, 1.5, LATE.MOST) * (1 + SAVE.BOLD * good);
      tx = dx / l * dep; ty = -89 + Math.max(1, dy / l * dep);
      if (Math.abs(dx / l) > 0.9) { tx = clamp(tx, -2.7, 2.7); ty = -87.6; }
    }
    if (g.peek && !g.post) { const l = hyp(px, py + 89) || 1; tx -= (py + 89) / l * g.peek * PEER.SHIFT; } // a step to the side he looks past somebody on
    if (home !== null) { tx = home; ty = -87.4; g.post = 0; }
    this.throws(g, blind); if (this.lies(g)) return;
    if (g.slide > 0 && sgn(tx * d - g.x) !== g.slideX) tx = g.x * d;
    const wx = (tx * d - g.x) * 9, wy = (ty * d - g.y) * 9, sp = hyp(wx, wy), far = hyp(tx * d - g.x, ty * d - g.y) > 6, across = pk.pass && pk.pass.by.team !== g.team && !pk.dump && hyp(px, py + 89) < 40;
    // small adjustments are shuffles, step and set; a pass across in close makes him push off and slide on his pads, and then he cannot turn back at once
    if (across && !(g.slide > 0) && Math.abs(tx * d - g.x) > 2.2) { g.slide = 0.42; g.slideX = sgn(tx * d - g.x); }
    if (g.slide > 0) { g.slide -= dt; if (g.slide <= 0) g.down = Math.max(g.down, 0.22); }
    const step = sp / 9 < 2.4 && !(g.slide > 0) ? 0.62 + 0.62 * Math.max(0, sin(g.stride * 2.2)) : 1; if (step !== 1) g.stride += dt * 5 * clamp(sp / 9, 0, 1);
    const m = g.slide > 0 ? LATE.PUSH * g.a.speed * (1 + LATE.BEST * good) : g.down > 0.15 ? 7 : far ? 21 : 13.5 * g.a.speed, k = (sp > m ? m / sp : 1) * step;
    const ac = (g.slide > 0 && g.vx * wx <= 0 ? LATE.ON : 70) * dt; g.vx += clamp(wx * k - g.vx, -ac, ac); g.vy += clamp(wy * k - g.vy, -ac, ac);
    g.x += g.vx * dt; g.y += g.vy * dt; g.stride += hyp(g.vx, g.vy) * dt * 0.4;
    // He faces whoever has the puck, and while a shot is on its way the place it came from: after the puck go only his head, his hands and his pads. With the puck behind the net he looks over his shoulder
    const shot = pk.shot && pk.shot.by.team !== g.team && pk.from, [fx, fy] = shot ? pk.from : blind ? g.seen[g.seen.length - 1] || g.seen[0] : [pk.x, pk.y], up = d > 0 ? Math.PI / 2 : -Math.PI / 2, far2 = lerp(LATE.SIDE[0], LATE.SIDE[1], clamp((-84 - pk.y * d) / 8, 0, 1));
    g.face += clamp(angDiff(up + clamp(angDiff(atan2(fy - g.y, fx - g.x), up), -far2, far2), g.face), -9 * dt, 9 * dt);
  }

  // Too late to get there on his feet: does he throw himself across? Asked while a one-timer is coming, while somebody is drawing his shot back, and with a shot on its way. gap: how far it is from him to the line from there to the middle of his net, in feet, on which side says sd
  throws(g, blind) {
    const pk = this.puck, S = pk.shot, d = g.T.dir, P = pk.pass, o = P && P.to && P.to.team !== g.team && P.to.one, c = pk.c; let x = pk.x, y = pk.y, eta = 0; if (blind || S && !(S.saw >= 0) || this.lies(g) || guarding(g, this.t).ex > LATE.BUSY || g.away || this.solo || pk.y * d > -25) return;
    if (S) { if (S.by.team === g.team || S.solo || S.done || Math.abs(pk.x + pk.vx * (-89 * d - pk.y) / (pk.vy || 1e-6)) > 3.3 || Math.abs(this.comes(g)[0]) < LATE.PAST) return; } /* only after one that is on its way in, and past him */ else if (o) { x = o.cx; y = o.cy; eta = o.eta; } else if (c && c.team !== g.team && c.wind > 0 && !c.fling) eta = c.wind; else return;
    const ux = -x, uy = -89 * d - y, l = hyp(ux, uy) || 1, far = hyp(x - g.x, y - g.y); if (far > LATE.NEAR || far < 5 || g.post || g.y * d < LATE.LINE / 2 - 89 || Math.abs(uy) < l * LATE.FRONT) return; /* against somebody beside the net he holds his post, and on his way home from behind it he just hurries */ eta += far / 125; if (eta > LATE.SOON) return;
    const off = ((x - g.x) * uy - (y - g.y) * ux) / l, gap = Math.abs(off), nx = uy / l * sgn(off), ny = -ux / l * sgn(off), go = g.vx * nx + g.vy * ny; /* how fast he is on his way there already */ if (gap - Math.max(0, go) * eta * LATE.MAKE < LATE.GAP) return;
    const a = atan2(y - g.y, x - g.x), sd = nx * -sin(a) + ny * cos(a) < 0 ? -1 : 1 /* he may still look at whoever had it, and turns to the shooter as he goes */, k = go < LATE.WRONG || eta < LATE.ARM ? 'reach' : this.rand() < (gap > 3.4 ? 0.65 : 0.35) ? 'dive' : 'stack', v = k === 'reach' ? 5 : Math.max(go, LATE.SHOVE * g.a.speed);
    // he lies across the way of the shot, but never through his net: near it he lies more along the goal line, and slides that way
    const up = d > 0 ? Math.PI / 2 : -Math.PI / 2, far2 = Math.max(0.1, Math.min(1, (89 + g.y * d - LATE.LINE) / LATE.LONG)), b = up + clamp(angDiff(a, up), -far2, far2), lx = -sin(b) * sd, ly = cos(b) * sd;
    const on = k !== 'reach' || go > 0 ? v : g.vx * lx + g.vy * ly; g.vx = lx * on; g.vy = ly * on; /* never back into his net */ g.slide = g.down = 0; g.sv = { k, wild: true, sd, off: sd * gap, z: 0, t0: this.t, hit: 0, a: b, out: k === 'reach' ? 0.14 : LATE.FLY, keep: LATE.LIE }; this.emit('dive', { g, how: k });
  }
  lies(g) { const v = g.sv; return !!v && !!v.wild && this.t - v.t0 < (v.held ? 3.2 : v.keep) + 0.35; }

  // Which way does the puck go off a goalie who lies there? Back to where it came from, more or less: of a few ways the one where the others are soonest at it, or hardly any of these would ever be a race
  spills(g, T) {
    const pk = this.puck, from = pk.from || [0, 0], a = atan2(from[1] - g.y, from[0] - g.x), up = g.T.dir > 0 ? Math.PI / 2 : -Math.PI / 2; let best = a, bv = -1e9; for (let i = 0; i < LATE.WAYS; i++) { const b = up + clamp(angDiff(a, up) + this.gauss() * LATE.BACK, -1.3, 1.3), x = g.x + cos(b) * 9, y = g.y + sin(b) * 9, near = S => { let m = 30; for (const p of S.sk) if (!p.fell) m = Math.min(m, hyp(p.x + p.vx * 0.3 - x, p.y + p.vy * 0.3 - y)); return m; }, v = near(g.T) - near(T); if (v > bv) { bv = v; best = b; } } return best;
  }
  skid(g, dt) { const s = hyp(g.vx, g.vy), f = Math.max(0, s - LATE.SKID * dt) / (s || 1); g.vx *= f; g.vy *= f; g.x += g.vx * dt; g.y += g.vy * dt; } // on the ice he slides on, and not far
  // How long after a pass has left the stick does he see it? By what stood in the way of his eyes at that moment, and by how soon after the last one it came
  notice(g, P) {
    const [x, y] = this.puck.from, dx = x - g.x, dy = y - g.y, l = hyp(dx, dy) || 1; let hid = 0; for (const p of this.players) { if (p === P.by || p === g || p.fell) continue; const a = ((p.x - g.x) * dx + (p.y - g.y) * dy) / l; if (a < 3 || a > l - 1) continue; hid += clamp((LATE.WIDE[1] - Math.abs((p.y - g.y) * dx - (p.x - g.x) * dy) / l) / (LATE.WIDE[1] - LATE.WIDE[0]), 0, 1); }
    const quick = P.by.viaPass ? 1 - clamp((P.t0 - P.by.gotT - LATE.FAST[0]) / (LATE.FAST[1] - LATE.FAST[0]), 0, 1) : 0; return Math.max(0.1, LATE.SEE + LATE.HID * Math.min(hid, 1.5) + LATE.QUICK * quick + LATE.ODD * this.gauss() - LATE.KEEN * able(g));
  }

  // How much of the puck is hidden from him, 0 to 1, with his eyes s (-1 to 1) of all he can lean to his left? By whoever stands in between, his own men too
  hidden(g, s) {
    const pk = this.puck, by = pk.c || pk.shot && !pk.shot.tip && pk.shot.by, X = pk.x - g.x, Y = pk.y - g.y, L = hyp(X, Y) || 1, ex = g.x - Y / L * s * PEER.EYE, ey = g.y + X / L * s * PEER.EYE, dx = pk.x - ex, dy = pk.y - ey, l = hyp(dx, dy) || 1, [w, W] = PEER.WIDE; let hid = 0;
    for (const p of this.players) { if (p === g || p === by || p.fell) continue; const a = ((p.x - ex) * dx + (p.y - ey) * dy) / l; if (a < 1.5 || a > l - 1) continue; const b = Math.abs((p.y - ey) * dx - (p.x - ex) * dy) / l; if (b < W) hid += clamp((W - b) / (W - w), 0, 1); }
    return Math.min(hid, 1) * (1 - PEER.SLIT * Math.abs(g.rise));
  }
  // He works to see: which way he leans (g.peek, to his left), how low or tall he makes himself for it (g.rise), and for how long he has not had the puck in sight (g.lost)
  peer(g, dt) {
    if (g.peek === undefined) g.peek = g.peekTo = g.peekT = g.rise = g.riseTo = g.lost = 0; // a note from before he could
    const pk = this.puck, T = g.T, d = T.dir, c = pk.c, S = pk.shot, l = hyp(pk.x - g.x, pk.y - g.y), on = this.state === 'play' && !this.solo && !this.phase && !this.pucks && !T.out && !g.away && !this.lies(g) && pk.y * d < -25 && (S || l > PEER.NEAR) /* while a shot is on its way he stays as he is */ && l < PEER.FAR && !(c ? c.team === g.team : pk.last && pk.last.team === g.team);
    if (!on) { g.lost = 0; if (!g.peekTo && !g.peek && !g.rise) return; g.peekTo = 0; }
    else {
      if (!S && this.t >= g.peekT) { // once it is on its way there is no time for that any more
        const h = this.hidden(g, 0); if (h <= (g.peekTo ? PEER.MIND / 2 : PEER.MIND)) g.peekTo = 0;
        else if (!g.peekTo) { // where he sees it sooner, and if it is all the same, towards the middle
          const a = this.hidden(g, 1), b = this.hidden(g, -1), dx = pk.x - g.x, dy = pk.y - g.y; let near = 99; for (const p of this.players) { if (p === g || p === c) continue; const q = ((p.x - g.x) * dx + (p.y - g.y) * dy) / l; if (q > 1.5 && q < near && Math.abs((p.y - g.y) * dx - (p.x - g.x) * dy) / l < PEER.WIDE[1]) near = q; }
          g.peekTo = Math.abs(a - b) > 0.08 ? a < b ? 1 : -1 : sgn(pk.x * d) || 1; g.riseTo = near < PEER.LOW ? -1 : 1; g.peekT = this.t + PEER.HOLD;
        } else if (g.lost > PEER.SEEK) { g.peekTo = -g.peekTo; g.riseTo = -g.riseTo; g.peekT = this.t + PEER.HOLD; } // still nothing: round the other side, and up instead of down or the other way round
      }
      g.lost = this.hidden(g, g.peek) > PEER.LOST ? g.lost + dt : 0;
    }
    const k = 1 - exp(-(g.peekTo ? PEER.RATE : PEER.BACK) * (1 + PEER.BEST * able(g)) * dt), to = (v, w) => Math.abs(w - v) < 1e-4 ? w : v + (w - v) * k; g.peek = to(g.peek, g.peekTo); g.rise = to(g.rise, g.peekTo ? g.riseTo : 0);
  }

  // ---------- what of a goalie is where ----------
  // How low he is (dn, 0 to 1) and how far over against a post (pz, -1 to 1): it takes him a moment, the same in every way of drawing and at every speed of a replay
  crouch(g, dt) {
    this.peer(g, dt);
    const v = g.sv, age = v ? this.t - v.t0 : 9, on = v && age > 0 && age < (v.held ? 3.2 : v.keep || 0.5) + 0.35, k = on ? v.k : '', post = g.post ? sgn(-g.post * sin(g.face)) || 1 : 0; if (post || g.pz !== 0) g.pz = (g.pz || 0) + (post - (g.pz || 0)) * (1 - exp(-13.4 * dt)); /* as guarding() has it, but this is asked in every step */
    const to = v && v.wild && on ? 0 : g.down > 0.05 || g.slide > 0 || k === 'pad' || k === 'stick' || k === 'cover' ? 1 : on ? 0.62 : Math.abs(g.pz || 0) * 0.55; if (to !== g.dn) g.dn = Math.abs(to - (g.dn || 0)) < 1e-4 ? to : (g.dn || 0) + (to - (g.dn || 0)) * (1 - exp(-DROP * dt)); if (Math.abs(g.pz) < 1e-4 && !post) g.pz = 0;
  }
  // What the puck hits of him at time t on its way from p, in feet on the rink, along d: 'pad', 'glove', 'blocker', 'chest' (his arms and his head too) or 'stick', the first one it gets to, or '' when it goes past him
  hits(g, t, p, d) {
    const c = cos(g.face), n = sin(g.face), k = 1 / BULK, x = p[0] - g.x, y = p[1] - g.y, A = [(x * c + y * n) * k, (y * c - x * n) * k, (p[2] * TALL + 0.1) * k], D = [(d[0] * c + d[1] * n) * k, (d[1] * c - d[0] * n) * k, d[2] * TALL * k]; let first = 9, what = '';
    for (const [name, a, b, r] of parts(g, guarding(g, t))) { const s = passes(A, D, a, b, r); if (s < first) { first = s; what = name; } } return what;
  }

  // ---------- the goalie with the puck ----------
  // g.how: 'glove' he has caught it, 'stick' it is down on his stick, 'cover' he is on it and the whistle comes in a moment.
  // With an opponent on top of him he covers it. Otherwise he has a few seconds to play it: the person's taps decide for the person's
  // goalie, HockeyAI.keeper() for the computer's. Outside the crease he may not cover it: he walks it home and can lose it on the way.
  crease(g) { const y = g.y * g.T.dir; return y > -89.6 && y < -78 && Math.abs(g.x) < 8; }
  rushed(g) { return this.teams[1 - g.team].sk.some(o => { const dx = g.x - o.x, dy = g.y - o.y, d = hyp(dx, dy) || 1; return d < 8.5 || d - (o.vx * dx + o.vy * dy) / d * 0.45 < 5; }); }
  // Is the other team after the puck he has got? After a save anybody within 40 ft is, as they are all on their way to the net for the rebound: he covers it at once. A puck that was sent in, or that he
  // found lying there, he may play as long as nobody is near or coming at speed
  pressed(g) {
    const after = this.t - (g.savT === undefined ? -9 : g.savT) < 3; return this.rushed(g) || this.teams[1 - g.team].sk.some(o => { if (o.fell) return false; const dx = g.x - o.x, dy = g.y - o.y, d = hyp(dx, dy) || 1; return d < (after ? 40 : 15) || d - Math.max(0, o.vx * dx + o.vy * dy) / d < 13; });
  }
  smothers(g) { if (g.how !== 'cover' && !(this.crease(g) && this.pressed(g))) return false; this.freeze(g, g.how === 'glove' ? 'save' : 'cover'); return true; } // then it stays covered, whatever is tapped
  take(g, how, at) {
    this.gain(g, how === 'stick' ? '' : 'quiet'); if (this.puck.c !== g) return; // the arm was up against his team: play is dead
    Object.assign(g, { how, at, heldT: this.t, slide: 0, seen: [], away: !this.crease(g) }); if (how === 'cover') { g.how = ''; this.freeze(g, 'cover'); }
  }
  freeze(g, why) {
    if (g.how === 'cover') return; const hs = g.a.left ? 1 : -1; g.how = 'cover'; g.why = why; g.coverT = this.t + 0.6 + this.rand() * 0.35;
    if (this.lies(g)) { const c = cos(g.face), n = sin(g.face), x = this.puck.x - g.x, y = this.puck.y - g.y; g.at = [x * c + y * n, y * c - x * n]; const v = g.sv, ex = guarding(g, this.t).ex; v.held = true; v.t0 = this.t - v.out * (1 - Math.sqrt(1 - ex)); if (why === 'cover') this.emit('pad', { v: 12 }); } // he lies there and stays down on it, or goes down again if he was on his way up
    else if (why === 'cover') { g.at = [2.2, hs * 0.4]; g.sv = { k: 'cover', off: 0, t0: this.t, hit: this.t, held: true }; this.emit('pad', { v: 12 }); }
  }
  letGo(g) { if (g.sv && g.sv.held) { g.sv.held = false; g.sv.keep = this.t - g.sv.t0; } }
  mind(g, dt) {
    const pk = this.puck, T = g.T, d = T.dir, home = this.crease(g), up = d > 0 ? Math.PI / 2 : -Math.PI / 2; let wx = 0, wy = 0, face = up;
    if (home && g.away) g.heldT = Math.max(g.heldT, this.t - G.hold * 0.4); g.away = !home; g.post = 0; g.down = Math.max(0, g.down - dt);
    if (g.how === 'cover') {
      if (g.why === 'cover') g.down = 0.3;
      if (this.t > g.coverT) { pk.c = null; pk.vx = pk.vy = 0; this.whistle(g.why, sgn(pk.x || this.rand() - 0.5) * 22, -69 * d); return; }
    } else if (this.smothers(g)) { }
    else if (g.how === 'glove') { if (this.t - g.heldT > 0.5) { g.how = 'stick'; this.letGo(g); } }
    else if (home && this.t - g.heldT > G.hold) this.freeze(g, 'cover');
    else { // on his stick: back to the front of the net with it, in no hurry unless somebody is coming
      let near = 99; for (const o of this.teams[1 - T.id].sk) near = Math.min(near, hyp(o.x - g.x, o.y - g.y));
      const behind = g.y * d < -88; if (!behind) g.wrap = 0; else if (!g.wrap) g.wrap = sgn(g.vx || g.x || 1); // from behind the net he picks one way round and sticks to it
      g.tx = home ? clamp(g.x, -2, 2) : behind ? g.wrap * 6 : 0; g.ty = -85.3 * d; const [rx, ry] = this.route(g), dx = rx - g.x, dy = ry - g.y, l = hyp(dx, dy) || 1, sp = home ? Math.min(7, l * 3) : T.queue ? 16 : lerp(17, 7, clamp((near - 14) / 24, 0, 1)); wx = dx / l * sp; wy = dy / l * sp; if (!home) face = atan2(dy, dx);
    }
    const ac = 50 * dt; g.vx += clamp(wx - g.vx, -ac, ac); g.vy += clamp(wy - g.vy, -ac, ac); g.x += g.vx * dt; g.y += g.vy * dt; g.stride += hyp(g.vx, g.vy) * dt * 0.4; if (!this.lies(g)) g.face += clamp(angDiff(face, g.face), -6 * dt, 6 * dt);
    const b = board(g.x, g.y); if (b.d < 1.6) { g.x += b.nx * (1.6 - b.d); g.y += b.ny * (1.6 - b.d); } this.netPush(g);
  }

  collide(dt) {
    const P = this.players, pk = this.puck;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy; if (d2 >= 3.7 * 3.7) continue; // nearly all of them
      const R = a.pos === 'G' || b.pos === 'G' ? 3.7 : 2.7; if (d2 >= R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = R - d, wa = a.pos === 'G' ? 0.1 : b.pos === 'G' ? 0.9 : 0.5;
      a.x -= nx * ov * wa; a.y -= ny * ov * wa; b.x += nx * ov * (1 - wa); b.y += ny * ov * (1 - wa);
      const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rv > 0) {
        const k = 0.55; a.vx -= nx * rv * wa * k * 1.4; a.vy -= ny * rv * wa * k * 1.4; b.vx += nx * rv * (1 - wa) * k * 1.4; b.vy += ny * rv * (1 - wa) * k * 1.4;
        if (a.team !== b.team && a.pos !== 'G' && b.pos !== 'G') this.contact(a, b, rv, nx, ny);
      }
    }
  }

  // Two opponents run into each other. It is a hit if one of them drives into the man with the puck, or into the one he was going for (T.body, see HockeyAI.bodies), who may just have
  // passed it on. How hard it is decides whether the puck comes loose and whether he stays on his feet
  contact(a, b, rv, nx, ny) {
    const c = this.puck.c, meant = (h, v) => !!h.T.body && h.T.body.p === h && h.T.body.to === v, h = meant(a, b) ? a : meant(b, a) ? b : c === a ? b : c === b ? a : null; if (!h) return;
    const v = h === a ? b : a, dir = h === a ? 1 : -1, dx = nx * dir, dy = ny * dir, go = meant(h, v), T = h.T; // dx, dy: from hitter to victim
    if (v.fell || h.fell || h === c || h.hitCool > 0 || h.stun > 0 || rv < (go ? 7 : board(v.x, v.y).d < 9 ? 9.5 : h.hunt ? 12.5 : 15)) return; // in open ice two men who meet mostly only bump
    if (h.vx * dx + h.vy * dy < (go ? 4.5 : 6.5) || h.jump && !go || h.a.rough && this.t - v.gotT < ROUGH.HELD) return; // the hitter has to be the one driving in. Whoever only comes at the puck in his own slot as fast as he can (p.jump) bumps into him: at that speed every one of them would be a hit
    h.hitCool = 2.2; T.st.hits++; T.body = null; const had = c === v, bd = board(v.x, v.y), into = -(bd.nx * dx + bd.ny * dy), slam = bd.d < 7 && into > 0.3, a0 = atan2(dy, dx), rel = Math.abs(angDiff(v.face, a0)); // rel: 0 hit from behind, a half turn from in front
    const power = rv + (h.a.def - v.a.def) * 9 + (slam ? 3 : 0) + (go ? 2 + ROUGH.HARD * (h.a.rough || 0) : 0) + this.gauss() * 3, behind = rel < 0.7, big = power > 15 && this.rand() < clamp((power - 13.5) / 17, 0.08, 0.7);
    if (h.a.rough) h.hitCool = big ? ROUGH.REST : ROUGH.MISS;
    const push = big ? 0.85 : 0.6; if (!big && !(v.wind > 0)) { v.clip = { k: 'stagger', t0: this.t, a: a0 }; if (v.one) { v.one = null; if (this.puck.pass && this.puck.pass.to === v) this.puck.pass.slow = true; } } // a man who is shooting gets his shot away, if he keeps the puck, but one who is still waiting for it with his stick back does not get to swing
    v.vx += dx * rv * push; v.vy += dy * rv * push; v.ax += dx * 50; v.ay += dy * 50; h.vx -= dx * rv * 0.25; h.vy -= dy * rv * 0.25; h.noTouch = Math.max(h.noTouch, 0.18); if (!(h.wind > 0)) h.clip = { k: 'check', t0: this.t, a: a0 };
    this.emit('hit', { x: v.x, y: v.y, v: rv, boards: slam, big, by: h, p: v, a: a0 });
    if (this.rand() < (slam && behind ? 0.05 : had ? 0.012 : 0.02) * this.strict) { this.foul(h, slam && behind ? 'Boarding' : !had ? 'Interference' : this.rand() < 0.5 ? 'Roughing' : 'Charging', behind && had && v); if (this.state !== 'play') { if (big && !v.fell) this.fall(v, a0, rel, slam, bd); return; } }
    if (big) this.fall(v, a0, rel, slam, bd);
    if (had && (big || this.rand() < clamp(0.36 + rv * 0.016 + (h.a.def - v.a.hand) * 0.5, 0.25, 0.85))) {
      if (!big) { v.stun = 0.5 + rv * 0.012; v.noTouch = 0.7; }
      this.loosen(v, dx * 0.4 + this.gauss() * 0.6, dy * 0.4 + this.gauss() * 0.6, 9 + this.rand() * 9);
    } else if (!had && !big) v.stun = Math.max(v.stun, 0.35);
  }
  fall(v, a, rel, slam, b) {
    const back = rel > 1.57, k = slam ? back ? 'wall' : 'knees' : back ? 'back' : this.rand() < 0.35 ? 'knees' : 'front', dur = { wall: 1.6, knees: 1.25, back: 1.75, front: 1.65 }[k] + this.rand() * 0.4;
    v.fell = { t0: this.t, dur, a, k, h: k === 'wall' ? atan2(b.ny, b.nx) : k === 'back' ? atan2(-sin(a), -cos(a)) : a }; v.stun = v.noTouch = dur; v.wind = 0; v.clip = v.one = v.fling = v.about = null; v.kneel = v.deke = 0; if (v.sub) v.sub = null;
  }

  loosen(c, dx, dy, v) {
    const pk = this.puck, l = hyp(dx, dy) || 1; if (c.pos === 'G') c.reb = this.t + 0.5; pk.z = pk.vz = 0; pk.wob = Math.max(pk.wob, 0.4);
    pk.c = null; pk.pass = pk.shot = null; pk.last = c; pk.from = null; if (c.wind > 0) c.clip = null; c.wind = 0;
    pk.vx = dx / l * v + c.vx * 0.3; pk.vy = dy / l * v + c.vy * 0.3;
  }

  // ---------- puck ----------
  carryPuck(dt) {
    const pk = this.puck, c = pk.c, cs = cos(c.face), sn = sin(c.face), hs = c.a.left ? 1 : -1;
    let bx, by, stiff = 24; const sp = hyp(c.vx, c.vy);
    if (c.wind > 0 && c.clip) { // the puck follows the blade through the shot; for a slap shot it is teed up
      const q = clipAt(CLIPS[c.clip.k], c.clip.k === 'slap' ? 0 : this.t - c.clip.t0), ca = cos(c.clip.a), sa = sin(c.clip.a), X = q[AT.blade] * BODY + 0.35, Y = q[AT.blade + 1] * BODY * hs; bx = c.x + ca * X - sa * Y; by = c.y + sa * X + ca * Y; stiff = 42;
    } else if (c.pos === 'G') { // in the glove, under him, or on the blade of the big stick
      const on = c.how === 'stick'; c.dribble += dt * 5; const [f, l] = on ? [3.1, hs * 0.25 + sin(c.dribble) * 0.3] : c.at; bx = c.x + cs * f - sn * l; by = c.y + sn * f + cs * l; stiff = on ? 14 : 30;
    } else {
      let near = null, nd = 1e9; for (const o of this.teams[1 - c.team].sk) { const d = hyp(o.x - c.x, o.y - c.y); if (d < nd) { nd = d; near = o; } }
      const fx = near.x - c.x, fy = near.y - c.y, ahead = fx * cs + fy * sn, lat = -fx * sn + fy * cs, guard = nd < (c.eyes ? OPEN.GUARD : 9) && Math.abs(lat) > 1.2 && ahead < 6;
      // three ways to handle it: pushed ahead in open ice, soft hands side to side, or kept on the far side of a check
      c.rush += ((nd > 13 && sp > 17 ? 1 : 0) - c.rush) * Math.min(1, dt * 5);
      c.side = lerp(c.side, guard ? -sgn(lat) * 1.9 : hs * (c.eyes ? OPEN.SIDE : 0.7), Math.min(1, dt * (c.eyes && !guard ? 9 : 5)));
      if (c.deke > 0) c.deke -= dt; else if (!guard && near && ahead > 3 && ahead < 10 && Math.abs(lat) < 4 && c.dekeCool <= 0 && this.rand() < dt * 5 * (c.a.hand * 3 - 2.2)) { c.deke = 0.62; c.dekeDir = lat > 0 ? -1 : 1; c.dekeCool = 2.4; near.cool = Math.max(near.cool, 0.38); }
      const beat = Math.floor(c.dribble / Math.PI - 0.5); c.dribble += dt * lerp(12.5, 6, c.rush); if (Math.floor(c.dribble / Math.PI - 0.5) !== beat) this.emit('tap', { v: guard ? 0.4 : lerp(1, 0.3, c.rush), p: c });
      const q = sin(c.dribble), amp = guard ? 0.55 : lerp(1.45, 0.55, c.rush); let l = c.side + (q * 1.1 - sin(c.dribble * 3) * 0.1) * amp, f = lerp(4.1, 5.1, c.rush) + cos(c.dribble) * 0.45 * c.rush;
      if (c.deke > 0) { const u = 1 - c.deke / 0.62; l = c.dekeDir * (u < 0.35 ? -2.1 * sin(u / 0.35 * Math.PI / 2) : lerp(-2.1, 2.9, 0.5 - 0.5 * cos(Math.min(1, (u - 0.35) / 0.35) * Math.PI))); f = 4 - sin(u * Math.PI) * 0.9; stiff = 30; }
      f -= Math.abs(l) * 0.22; bx = c.x + cs * f - sn * l; by = c.y + sn * f + cs * l;
    }
    const b = board(bx, by); if (b.d < 0.4) { bx += b.nx * (0.4 - b.d); by += b.ny * (0.4 - b.d); }
    for (const e of [-1, 1]) if (Math.abs(bx) < 3.35 && by * e > 88.6 && by * e < 93.1) { if (c.y * e < 89) by = 88.6 * e; else if (c.y * e > 92.7) by = 93.1 * e; else bx = sgn(c.x) * 3.35; }
    const D = c.T.dir; if (c.T.wasIn && c.y * D > 24) by = D * Math.max(by * D, 25.6); else if (!c.T.wasIn && by * D > 24.2 && this.inside(c)) by = D * 24.2; // keep it in, or keep it out
    const k = 1 - exp(-dt * stiff);
    pk.vx = (bx - pk.x) * k / dt; pk.vy = (by - pk.y) * k / dt;
    pk.x += (bx - pk.x) * k; pk.y += (by - pk.y) * k; pk.z = c.pos === 'G' && c.sv && c.sv.held && c.sv.k === 'glove' ? clamp(c.sv.z || 1, 1, 3.4) : 0; // a caught puck shows in the trapper
    const ne = sgn(pk.y), nx = 3.3 - Math.abs(pk.x), nf = pk.y * ne - 88.65, nb = 93.05 - pk.y * ne; if (nx > 0 && nf > 0 && nb > 0) { if (nx < nf && nx < nb) pk.x = sgn(pk.x) * 3.3; else pk.y = ne * (nf < nb ? 88.65 : 93.05); } // round the cage with it, not through a corner
    pk.last = c; pk.lastT = this.t; pk.from = [pk.x, pk.y, c.team];
  }

  freePuck(dt) {
    const pk = this.puck, v0 = hyp(pk.vx, pk.vy), n = v0 > 60 ? 3 : 1, h = dt / n;
    for (let i = 0; i < n; i++) {
      const v = hyp(pk.vx, pk.vy); if (v < 0.2) { pk.vx = pk.vy = 0; if (pk.z <= 0 && pk.vz <= 0) return; }
      const f = Math.max(0, v - (G.friction + v * G.drag) * h) / (v || 1); pk.vx *= f; pk.vy *= f; pk.spin += v * h * 0.2; pk.wob = Math.max(0, pk.wob - h * 0.9);
      const ox = pk.x, oy = pk.y, oz = pk.z; pk.x += pk.vx * h; pk.y += pk.vy * h;
      if (pk.pass && pk.pass.sauce) { const q = (this.t - pk.pass.t0) / Math.max(0.1, pk.pass.dur); if (q < 1) pk.z = sin(Math.PI * q) * 1.6; else if (oz > 0) { pk.z = pk.vz = 0; pk.wob = Math.max(pk.wob, 0.35); } }
      else if (pk.z > 0 || pk.vz > 0) { // it flies, falls and hops
        pk.vz -= G.fall * h; pk.z += pk.vz * h;
        if (pk.z <= 0) { pk.z = 0; if (pk.vz < -5) { pk.wob = clamp(pk.wob - pk.vz * 0.02, 0, 1); pk.vz *= -G.hop; } else pk.vz = 0; }
      }
      if (pk.inNet) { // rattling around in the twine
        const e = sgn(pk.y), back = 92.4 - 0.42 * pk.z; if (pk.z > 3.8) { pk.z = 3.8; pk.vz = Math.min(0, pk.vz); } if (Math.abs(pk.x) > 2.7 && pk.x * pk.vx > 0) pk.vx *= -0.2; if (Math.abs(pk.x) > 2.9) pk.x = sgn(pk.x) * 2.9; if (pk.y * e > back) { if (pk.vy * e > 12) this.emit('twine', { v: pk.vy * e, z: pk.z }); pk.y = back * e; pk.vy *= -0.12; pk.vz *= 0.3; } if (pk.y * e < 89.6) { if (pk.y * e > oy * e) pk.vy = Math.max(pk.vy * e, 8) * e; else { pk.y = Math.max(pk.y * e, Math.min(oy * e, 89.6)) * e; pk.vy = 0; } } pk.vx *= 0.93; pk.vy *= 0.93; continue;
      }
      if (this.state === 'play' && pk.shot && this.shotPath(ox, oy, oz)) return;
      if (this.netHit(ox, oy, oz)) return;
      const b = board(pk.x, pk.y);
      if (b.d < 0.2) {
        const vn = pk.vx * b.nx + pk.vy * b.ny; pk.x += b.nx * (0.2 - b.d); pk.y += b.ny * (0.2 - b.d);
        if (vn < 0) {
          [pk.vx, pk.vy] = bounce(pk.vx, pk.vy, b.nx, b.ny, pk.dump); if (pk.dump === 3) pk.dump = true;
          const glass = pk.z > 3.6; if (vn < -3) this.emit('boards', { v: -vn, glass, z: pk.z }); if (vn < -14) { pk.wob = clamp(pk.wob - vn * 0.008, 0, 1); pk.vz = glass ? pk.vz * 0.3 : Math.max(pk.vz * 0.4, -vn * 0.07 * this.rand()); } pk.shot = null; if (pk.pass && vn < -14) { pk.pass.to = null; }
        }
      }
    }
  }

  netHit(ox, oy, oz) {
    const pk = this.puck;
    for (const e of [-1, 1]) {
      const y = pk.y * e, y0 = oy * e, ax = Math.abs(pk.x);
      if (y < 88 || y > 94) continue;
      if (y0 <= 89) {
        if (this.iron(e, ox, y0, oz)) return true;
        if (y > 89) {
          const q = (89 - y0) / (y - y0), a = Math.abs(ox + (pk.x - ox) * q), z = lerp(oz, pk.z, q);
          if (z > IRON.BAR) return false; // over the net
          if (a < IRON.POST) { if (this.state === 'play') { this.goal(e); return true; } return false; }
        }
      }
      if (ax < 3.25 && y > 89 && y < 92.9 && Math.max(oz, pk.z) >= 4) { // on top of the net or over it: it slides off the back
        if (pk.z < 4) { pk.z = 4; pk.vz = Math.max(0, -pk.vz * 0.25); if (pk.vy * e < 8) pk.vy = 8 * e; } continue;
      }
      if (ax < 3.25 && y > 89 && y < 92.9 && !(y0 <= 89 && ax < 2.92)) {
        // outside of the cage
        if (Math.abs(ox) >= 3.25) { pk.x = sgn(ox) * 3.3; pk.vx *= -0.3; } else if (y0 >= 92.9) { pk.y = 93 * e; pk.vy *= -0.3; } else { pk.y = 88.8 * e; pk.vy *= -0.3; }
        pk.vx *= 0.7; pk.vy *= 0.7; this.emit('net', { v: hyp(pk.vx, pk.vy) }); pk.shot = null; pk.vz *= 0.3;
      }
    }
    return false;
  }

  // Posts and crossbar are round pipes, and the puck comes off them as off any other: by where it hits and at what angle. So the inside of a post or the underside of the bar can send it in,
  // the front and the outside never do. The way it was going in this step is followed a little past the goal line, as it may only meet the inside of a post there. True when it has hit
  iron(e, ox, oy, oz) {
    const pk = this.puck, dx = pk.x - ox, dy = pk.y * e - oy, dz = pk.z - oz; if (dy <= 0 || pk.y * e < 89 - IRON.R) return false;
    const far = dy + oy > 89 ? clamp((89 + IRON.R - oy) / dy, 1, 1 + 0.4 / hyp(dx, dy)) : 1, s = sgn(ox + dx * clamp((89 - oy) / dy, 0, far)); // which post
    const p = meet(ox - s * IRON.POST, oy - 89, dx, dy, IRON.R, far), b = meet(oz - IRON.BAR, oy - 89, dz, dy, IRON.H, far), post = p < 9 && oz + dz * p < IRON.BAR, bar = b < 9 && Math.abs(ox + dx * b) < IRON.POST; if (!post && !bar) return false;
    const up = bar && !(post && p <= b), t = up ? b : p, x = ox + dx * t, y = oy + dy * t, z = Math.max(0, oz + dz * t), q = up ? z - IRON.BAR : x - s * IRON.POST, l = hyp(q, y - 89) || 1, m = q / l, n = (y - 89) / l; // m, n: from the middle of the pipe to the puck, across and along the ice
    const v = hyp(pk.vx, pk.vy), va = up ? pk.vz : pk.vx, vy = pk.vy * e, k = (1 + IRON.BACK) * (va * m + vy * n), wa = va - k * m, inner = up ? m < 0 : m * s < 0; let wy = vy - k * n; const goes = inner && wy > 0.1 * Math.abs(wa); if (inner && !goes) wy = Math.min(wy, -3); // along the goal line and no further is not in
    pk.x = x; pk.y = y * e; pk.z = z; pk.vy = wy * e; if (up) { pk.vz = goes ? clamp(wa, -28, -16) : clamp(wa, -40, 22); /* faster, and it would hop back up to the bar */ pk.vx = pk.vx * 0.7 + this.gauss() * 3; } else { pk.vx = wa; pk.vz *= 0.5; } pk.wob = Math.max(pk.wob, up ? 1 : 0.7);
    if (wy > 0 && !inner) { if (up) { pk.z = Math.max(pk.z, IRON.BAR + IRON.H); pk.y = Math.max(y, 89.25) * e; } else pk.x = s * Math.max(x * s, 3.26); } // past the outside of it
    const goal = goes && this.state === 'play'; const rang = k < -3; if (rang) this.emit('post', { v, z, bar: up, in: goal }); /* one that only brushes it is not heard, and no goal off it either */ if (goal) { pk.y = Math.max(y, 89.02) * e; this.goal(e, !rang ? '' : up ? 'bar' : 'post'); } else pk.shot = null; return true;
  }

  goal(e, iron) {
    const pk = this.puck, T = this.teams[e > 0 ? 0 : 1], last = pk.last;
    const spot = pk.shot && pk.shot.spot; T.score++; pk.inNet = true; pk.pass = null;
    let sc = pk.shot && pk.shot.by.team === T.id ? pk.shot.by : (last && last.team === T.id ? last : null);
    if (!sc) sc = T.sk.reduce((a, b) => hyp(a.x - pk.x, a.y - pk.y) < hyp(b.x - pk.x, b.y - pk.y) ? a : b);
    if (pk.shot && !pk.shot.counted) { T.st.shots++; pk.shot.counted = true; } else if (!pk.shot) T.st.shots++;
    pk.shot = null; this.scored = T.id; const opp = this.teams[1 - T.id], pp = this.up(T) > 0 && opp.box.length > 0, sh = this.up(T) < 0 && T.box.length > 0; /* sh: the mirror of pp, a delayed penalty has nobody in the box yet */ if (this.period <= 3 && pp) { opp.box.shift(); T.st.ppG++; } for (const S of this.teams) if (S.out && (S === opp || this.teams[0].score === this.teams[1].score)) S.back = true;
    const as = (this.touches || []).filter(p => p.team === T.id && p.a !== sc.a).slice(-2).reverse().map(p => p.a);
    const g = { team: T.id, period: this.period, clock: this.clock, who: sc.a, as: [...new Set(as)], x: pk.x * e, z: pk.z, spot: spot || '', en: !!opp.out }; if (this.phase && this.free) g.free = true; /* off a penalty shot */ if (pp) g.pp = true; if (sh) g.sh = true; if (iron) g.iron = iron; /* in off the post or the bar */ this.goals.push(g); // en: into an empty net, or one the goalie was already leaving
    this.whistle('goal', 0, 0); this.teams[1 - T.id].g.sad = this.t; this.emit('goal', { team: T.id, g });
    if (this.period > 3) this.endAfter = true;
  }

  // ---------- shooting ----------
  // aim: -1 or +1 is the side of the net with that sign of x on the rink, 0 picks the open side. Seen by team 0 that is left and right; turn.js swaps them for team 1. high: 1 top of the net, -1 along the ice, 0 he picks. 0 and -1 is between the legs. pick: that corner was picked with a swipe
  shoot(c, aim, once, high, pick) {
    const gy = 89 * c.T.dir; if (c.wind > 0) return; if (this.solo && this.solo.p === c && !once) { this.sense(aim, high); return; }
    if (!once && !c.about && !this.solo && !this.pucks && c.y * c.T.dir > 25 && !this.teams[1 - c.team].out && (c.viaPass || this.t - c.slipT < 1) && this.t - c.gotT < TURN.SOON && this.off(c) > TURN.OFF) { c.about = { aim, high }; c.deke = 0; return; } // he has just got it, with his back to the net: he turns first
    if (c.about && this.off(c) >= TURN.DONE && this.t - c.gotT <= TURN.MOST) { c.about.aim = aim; c.about.high = high; return; } /* pressed again meanwhile */ if (c.about) c.turnT = c.gotT; c.about = null;
    c.shotAim = aim; c.shotHigh = high; c.pick = !!pick; c.load = 0; c.deke = 0; c.fling = null; const a = atan2(gy - c.y, -c.x);
    if (once) { { const W = c.clip && c.clip.k === 'one', b = W ? c.clip.a : a; c.clip = { k: 'one', t0: this.t, a: b, at: this.from(c, b), wide: W ? c.clip.wide : 1 }; } c.kneel = 0.62; this.release(c, true, true); return; }
    // the person always starts a wrist shot, so a tap is quick from anywhere; if the finger is still down when it would go, move() makes it a slap shot
    // Further out, or straight after he got the puck, it is a snapshot, and on the move down his strong side a wrist shot off the long push. All three leave just as soon and from about the same place.
    // With the time for a slap shot a person gets the plain wrist shot: held, it turns into one
    const bomb = this.bomb(c), quick = hyp(c.x, gy - c.y) > 36 || this.t - c.gotT < 0.35, strong = c.x * c.T.dir * (c.a.left ? -1 : 1) > 4 && hyp(c.vx, c.vy) > 8;
    this.windUp(c, bomb ? c.T.person ? 'snap' : this.crowded(c, 13) ? 'quick' : 'slap' : quick ? 'quick' : strong ? 'drive' : 'snap', a);
  }
  windUp(c, k, a) { c.load = 0; c.wind = CLIPS[k].pre; c.clip = { k, t0: this.t + c.wind, a }; this.emit('wind', { snap: k !== 'slap', p: c }); }
  // far enough out, and with the time, for a slap shot?
  bomb(c) { const y = c.y * c.T.dir; return y > 20 && hyp(c.x, 89 - y) > 36 && !this.crowded(c); }

  // A one-timer starts before the puck gets there: the shooter opens up, cocks the stick and drops to a knee.
  arm() {
    const pk = this.puck, P = pk.pass, m = P && !P.fo ? P.to : null;
    for (const T of this.teams) for (const p of T.sk) if (p.one && p !== m) { p.one = null; if (p.clip && p.clip.k === 'one' && p.clip.t0 > this.t) p.clip = null; }
    if (!m) return; const want = m.T.person ? m.T.queue && m.T.queue.k === 'shoot' : P.one;
    if (!want || m.stun > 0 /* somebody has run into him: that is the end of the swing */ || !this.ripe(m)) { if (m.one) { m.one = null; if (m.clip && m.clip.k === 'one') m.clip = null; } return; }
    if (P.slow) return; const W = m.clip && m.clip.k === 'one', o = m.one || {}, near = this.meets(m, W ? m.clip.a : this.goalward(m)), a = W ? m.clip.a : atan2(89 * m.T.dir - m.y - m.vy * Math.max(0, near.eta), -m.x - m.vx * Math.max(0, near.eta)), S = this.meets(m, a), eta = Math.max(0, S.eta);
    // he does not get round in time, or not to where it comes by: he stops it, turns, and then he shoots
    if (S.eta < (m.one ? -0.02 : ONE.LATE) || S.off > ONE.REACH + (W ? ONE.SPARE : 0) + steps(eta) || !W && !this.round(m, eta)) { P.slow = true; m.one = null; if (W) m.clip = null; return; }
    m.one = { a, eta, cx: S.cx, cy: S.cy, ox: S.ox, oy: S.oy, wide: o.wide || clamp((angDiff(m.face - m.fv * TURN.LAG, a) * (m.a.left ? 1 : -1) + ONE.ROUND) / 1.55, ONE.SHORT, 1) };
    if (eta < 0.44) { if (!W) m.clip = { k: 'one', t0: this.t + eta, a, wide: m.one.wide }; const k = Math.min(1, ONE.REACH / (S.off || 1)), n = cos(a), q = sin(a); m.clip.t0 = lerp(m.clip.t0, this.t + eta, 0.25); m.clip.at = [(S.ox * n + S.oy * q) * k, (S.oy * n - S.ox * q) * k * (m.a.left ? 1 : -1)]; } // at: how far from there, towards the net and out on his forehand, for the picture
  }
  // A pass is on its way to somebody who waits for it in there, and nobody has asked for a shot yet: he steps to it all the same, but only so near that he could still hit it. Then he can shoot or stop it, however late he is asked. What he could not get to he fetches like any other, and so does the computer, who knows as the pass leaves whether it is to be a shot: going to meet it gets more of them than waiting. So does anybody with one of theirs within NEAR of him, whose stick would be there first
  awaits(p) {
    const P = this.puck.pass; if (!P || P.to !== p || P.fo || P.slow || !(p.open && p.T.person && !this.crowded(p, ONE.NEAR) || this.pucks) || p.stun > 0 || !this.ripe(p)) return null; const S = this.meets(p, this.goalward(p)); if (S.eta < 0.02 || S.off > ONE.REACH + steps(S.eta)) return null;
    const k = Math.max(0, 1 - ONE.EASY / (S.off || 1)); return { eta: S.eta, ox: S.ox * k, oy: S.oy * k };
  }
  goalward(p) { return atan2(89 * p.T.dir - p.y, -p.x); } // which way the net is
  // could he hit one first time from where he is?
  ripe(m) { const y = m.y * m.T.dir; return this.puck.y * m.T.dir >= 25 && y >= 29 && y <= 86 && hyp(m.x, 89 - y) <= 62; }
  // how far the puck is from the place he hits it at, as he sees it: towards the net, and out on his forehand
  from(p, a) { const x = this.puck.x - p.x, y = this.puck.y - p.y, n = cos(a), q = sin(a); return [x * n + y * q - ONE.X, (y * n - x * q) * (p.a.left ? 1 : -1) - ONE.Y]; }
  // Where and when the puck comes nearest to the place he hits it at, if he glides on as he does now and shoots at a. cx, cy: that place, ox, oy: from there to the puck then, off: how far that is for his stick, eta: in how many seconds
  meets(p, a) {
    const pk = this.puck, Y = p.a.left ? ONE.Y : -ONE.Y, cx = p.x + cos(a) * ONE.X - sin(a) * Y, cy = p.y + sin(a) * ONE.X + cos(a) * Y, wx = pk.vx - p.vx, wy = pk.vy - p.vy, eta = ((cx - pk.x) * wx + (cy - pk.y) * wy) / (wx * wx + wy * wy || 1), ox = pk.x + wx * eta - cx, oy = pk.y + wy * eta - cy;
    const out = (oy * cos(a) - ox * sin(a)) * (p.a.left ? 1 : -1); return { cx, cy, ox, oy, off: hyp(ox * cos(a) + oy * sin(a), out < 0 ? out * ONE.IN : out), eta };
  }

  release(c, slap, one) {
    if (this.solo && this.solo.p === c && this.solo.aim) { this.launch(); return; }
    if (!one && this.tied(c)) return;
    const pk = this.puck, T = c.T, opp = this.teams[1 - c.team], g = opp.g, gy = 89 * T.dir, aim = c.shotAim;
    c.wind = 0; c.noTouch = 0.35;
    const d = hyp(pk.x, gy - pk.y) || 1;
    let side = aim;
    if (opp.out) side = side ? side * 0.3 : (this.rand() - 0.5) * 0.6; else if (!side) { // the bigger hole beside the goalie, seen from the puck
      const q = d > 0 ? clamp((gy - pk.y) / ((g.y - pk.y) || 1), 0, 3) : 1, gx = pk.x + (g.x - pk.x) * q; side = gx > 0 ? -1 : 1; if (Math.abs(gx) < 0.35) side = this.rand() < 0.5 ? -1 : 1;
    }
    let near = 99; for (const o of opp.sk) near = Math.min(near, hyp(o.x - c.x, o.y - c.y));
    // top corner, bottom corner, or through his legs, more so when he is on the move
    const high = c.shotHigh, legs = !opp.out && !aim && (high ? high < 0 : this.rand() < 0.13 + clamp(Math.abs(g.vx) - 3, 0, 8) * 0.03), up = !legs && !opp.out && (high ? high > 0 : this.rand() < (slap && !one ? 0.42 : d < 16 ? 0.64 : 0.54));
    if (legs) side = clamp((pk.x + (g.x - pk.x) * clamp((gy - pk.y) / ((g.y - pk.y) || 1), 0, 3)) / 2.45, -0.9, 0.9);
    const tx = side * (opp.out || legs || this.pucks ? 2.45 : 2.45 + SAVE.CORNER * clamp((26 - d) / 8, 0, 1)) /* target practice is played as it was */, tz = legs ? this.pucks ? 0 : 0.4 + this.rand() * 0.4 /* just over the blade of his stick */ : up ? 3 + this.rand() * 0.65 : opp.out ? this.rand() * 1.5 : this.rand() * 0.7, sig = (0.034 + (slap ? 0.012 : 0) + (one ? 0.004 : 0) + (near < 5 ? 0.014 : 0)) * (2 - c.a.shot) * T.stray * (c.pick ? PICK.SURE : 1) * (legs && !this.pucks ? SAVE.LEGS : 1);
    const a = atan2(gy - pk.y, tx - pk.x) + this.gauss() * sig, v = (slap ? G.slap : G.wrist) * (0.93 + this.rand() * 0.1) * (0.6 + 0.4 * c.a.shot) * (one ? 1.04 : 1);
    pk.c = null; pk.pass = null; pk.vx = cos(a) * v; pk.vy = sin(a) * v; pk.last = c; pk.lastT = this.t; pk.from = [pk.x, pk.y, c.team]; pk.dump = false;
    pk.shot = { by: c, t0: this.t, d, slap, one, seen: new Set(), z: 0, delay: 0, saw: undefined, hid: 0, at: undefined, counted: false };
    c.pick = false;
    this.loft(Math.max(0, tz + this.gauss() * (0.28 + d * 0.018) * (2 - c.a.shot) * (slap ? 1.2 : 1)), Math.abs(gy - pk.y) / Math.max(0.2, Math.abs(sin(a)))); pk.wob = slap ? 0.5 * this.rand() : 0;
    T.st.att++; this.touch(c);
    this.emit('shot', { v, slap: !!slap, one: !!one, p: c, d });
  }

  // sends the shot up so that it comes down to height z after l feet: it rises off the ice and drops again on the way
  loft(z, l) { const pk = this.puck, v = hyp(pk.vx, pk.vy), t = Math.max(0.03, l / v * (1 + l / v * (G.drag + G.friction / v) / 2)); if (z < 0.25 && pk.z < 0.25) { pk.shot.z = pk.vz = 0; return; }
    pk.vz = clamp((z - pk.z) / t + G.fall / 2 * t, -40, Math.min(28, v * 0.42)); pk.shot.z = Math.max(0, pk.z + pk.vz * t - G.fall / 2 * t * t); } // from the doorstep nobody gets it all the way up

  shotPath(ox, oy, oz) {
    const pk = this.puck, S = pk.shot, T = S.by.T, D = this.teams[1 - T.id], g = D.g, v = hyp(pk.vx, pk.vy), ux = pk.vx / v, uy = pk.vy / v;
    const kill = this.up(D) < 0, low = !kill && D.play === 0, far = !kill && D.play === 2; // a man down they go down in front of everything; with a lead to protect they get in the way more than usual, and a team that presses is not there
    const left = 89 - pk.y * T.dir;
    if (left < -1) return false;
    for (const p of this.players) {
      if (p === S.by || p.pos === 'G' || S.seen.has(p)) continue;
      const rx = p.x - pk.x, ry = p.y - pk.y, al = rx * ux + ry * uy; if (al > 0.6 || al < -2.5) continue;
      S.seen.add(p); const off = Math.abs(-rx * uy + ry * ux);
      if (p.team === D.id) {
        if (off < (kill || low ? 1.75 : 1.35) && this.rand() < (1 - TIRED.BODY * heavy(p)) * (kill ? 0.75 : (p.role === 'block' || p.role === 'front' ? 0.62 : 0.5) * (low ? 1.3 : far ? 0.6 : 1) * rushed(p, S.by))) {
          D.st.blocks++; this.emit('block', { v, hard: S.slap }); pk.shot = null; pk.last = p; pk.from = null;
          // it comes off him hard and anywhere but onto his stick; a slap shot also costs him a moment
          const a = atan2(pk.vy, pk.vx) + Math.PI + (this.rand() < 0.5 ? -1 : 1) * (0.5 + this.rand() * 1.3), w = v * (0.2 + this.rand() * 0.2); pk.x += cos(a) * 1.2; pk.y += sin(a) * 1.2; pk.vx = cos(a) * w; pk.vy = sin(a) * w; pk.vz = this.rand() * 7; pk.wob = 1;
          p.noTouch = S.slap ? 1 : 0.6; p.stun = Math.max(p.stun, S.slap ? 0.5 : 0.15); for (const o of D.sk) if (o !== p && hyp(o.x - pk.x, o.y - pk.y) < 9) o.noTouch = Math.max(o.noTouch, 0.3); return true;
        }
      } else if (off < 3 && left < 22 && left > 2) {
        if (this.rand() < 0.24) { // tip
          const tx = (this.rand() * 2 - 1) * 3.6, a = atan2(89 * T.dir - pk.y, tx - pk.x), w = v * 0.8; pk.vx = cos(a) * w; pk.vy = sin(a) * w; S.t0 = this.t - 0.03; S.tip = p; S.read = false; S.late = undefined; /* he has to read it again */ S.by = p; S.d = Math.max(4, left); this.loft(this.rand() * 3.4, left / Math.max(0.3, Math.abs(sin(a)))); pk.wob = 0.8; this.touch(p); this.emit('tip', { v }); return true;
        }
      } else if (off < 1.2 && this.rand() < 0.2) { pk.shot = null; pk.vx *= 0.2; pk.vy *= 0.2; pk.vz = 0; pk.wob = 0.8; this.emit('block', { v }); return true; }
    }
    if (S.solo) return this.across(ox, oy);
    return !D.out && this.meet(g, S, v, ux, uy, ox, oy, oz);
  }

  // The goalie against a shot in play. He reads it, so long after it has left the stick (sees()), goes for it with a glove, the blocker or a pad and down with the rest, and then the puck hits something of him that
  // is there (hits()), or it goes in. The dice only say how soon he reads it and how exactly he goes for it. ox, oy, oz: where the puck was a moment ago: every bit of its way is looked at, with him as he is at that moment
  meet(g, S, v, ux, uy, ox, oy, oz) {
    const pk = this.puck, D = g.T, t = this.t - S.t0; if (S.done) return false; if (S.late === undefined) { S.flank = 1 - clamp((Math.abs(89 * -D.dir - pk.y) / S.d - SAVE.SHARP) / 0.35, 0, 1); /* 1: from far out on the side */ S.saw = -1; S.at = this.t; S.hid = this.hidden(g, g.peek); S.delay = PEER.PICK * (S.hid > PEER.LOST ? 1 : S.hid); S.late = this.gauss(); S.ox = this.gauss(); S.oz = this.gauss(); if (this.rand() < (SAVE.FOOL - SAVE.GOOD * able(g)) * clamp((SAVE.NEAR - S.d) / SAVE.EASY, 0, 1) * (1 - S.flank) && !this.lies(g)) S.z > 1.6 ? g.down = 0.5 : S.late += SAVE.STAY; } // from close in he has to guess, and mostly he is wrong: down on his knees already for a high one, still up for a low one
    const rx = g.x - pk.x, ry = g.y - pk.y, al = rx * ux + ry * uy, off = rx * -uy + ry * ux, q = (89 * -D.dir - pk.y) / (pk.vy || 1e-6), xg = pk.x + pk.vx * q;
    // he cannot read what he does not see: as long as it is hidden from him, the time does not count. Once he has seen where it is going half of it does, when it goes behind somebody on its way
    if (!S.read && !S.done) { const h = this.hidden(g, g.peek); if (h > PEER.LOST) S.delay += (S.saw < 0 ? 1 : PEER.KNOWN) * (S.at === undefined ? 0 : this.t - S.at); else if (S.saw < 0) S.saw = this.t; S.at = this.t; } // by the clock, as a fast puck is asked about more than once a step
    if (!S.read && !this.lies(g) && al > 0 && t > this.sees(g, S) && Math.abs(xg) < 5.5) {
      S.read = true; const [y, z] = this.comes(g), a = Math.abs(y), high = z > (a < 1.2 ? 1.1 : SAVE.LEG); g.sv = { k: high ? a < 0.7 ? 'chest' : y * (g.a.left ? 1 : -1) > 0 ? 'glove' : 'blocker' : a < 0.7 ? 'stick' : 'pad', off: y, z, t0: this.t, hit: 0, out: (high ? SAVE.HAND : SAVE.PAD) + SAVE.FAR * Math.max(0, a - 1.4) }; if (!high || S.d < SAVE.KNEES) g.down = 0.55;
    }
    if (S.read && g.sv && !g.sv.wild && al > 1) { const [y, z] = this.comes(g), G = g.sv, n = (G.k === 'pad' || G.k === 'stick' ? SAVE.LOW : SAVE.OFF) * (2 - g.a.def) * Math.max(0.3, 1 - SAVE.MEND * (this.t - G.t0)); G.off = clamp(y + S.ox * n, -3.4, 3.4); G.z = Math.max(0, z + S.oz * n * 0.8); }
    if (al > 3.5) return false; if (al < -3) { S.done = true; return false; }
    const k = this.hits(g, this.t, [ox, oy, oz], [pk.x - ox, pk.y - oy, pk.z - oz]), gl = off * (g.a.left ? 1 : -1) > 0; if (al > 0) S.spot = pk.z < 0.9 && Math.abs(off) < 0.6 ? 'Five-hole' : (S.z > 2 ? 'Top shelf' : 'Low') + (gl ? ', glove side' : ', blocker side'); if (!k) { if (al < 0 && Math.abs(xg) < 3.6) g.down = Math.max(g.down, 0.4); return false; }
    this.save(g, S, off, v, k, Math.abs(xg) > 3.6 || S.z > 4.3); return true;
  }
  // how long after it has left the stick he reads a shot, in seconds
  sees(g, S) {
    const D = g.T; let r = SAVE.SKILL * able(g) + (this.up(D) ? 0 : D.play === 0 ? 0.13 : D.play === 2 ? -0.19 : 0); // in feet, as he used to be measured by how far he gets. With everybody back they only get to shoot from bad places; behind a team that presses he is on his own
    r *= 1 + clamp((S.d - 20) / 10, 0, 1) * (r < 0 ? -SAVE.EASE : SAVE.GAIN); // a shot from far out gives a weaker one the time as well, and a good one more of it
    if (S.one && this.t - (g.ahead === undefined ? -9 : g.ahead) < 0.4) r += LOW.SET; // he has seen this one coming
    r += SAVE.POST * (S.flank || 0); // from the side he sees it all the way, and has only one post to look after
    if (this.wears(D)) r += TIRED.SET - TIRED.NET * dull(D.lineT); // he has been up and down all that time as well
    const far = clamp((S.d - 20) / 10, 0, 1), read = SAVE.READ + (S.one ? SAVE.ONE : 0) + S.late * SAVE.LATE - r * SAVE.FOOT + (S.d - 20) * SAVE.DIST; return Math.max(0.01, (far ? Math.max(SAVE.EYES * far, read) : read) + S.delay); // nobody reads a shot from far out before he can have seen where it goes
  }
  // where the puck will come past him: how far to his left, and how high, where his hands are
  comes(g) {
    const pk = this.puck, c = cos(g.face), n = sin(g.face), x = (pk.x - g.x) * c + (pk.y - g.y) * n - 1.1, y = (pk.y - g.y) * c - (pk.x - g.x) * n, vx = pk.vx * c + pk.vy * n, vy = pk.vy * c - pk.vx * n, t = vx < -1 ? clamp(-x / vx, 0, 1) : 0; return [clamp(y + (vy - (g.vy * c - g.vx * n)) * t, -3.4, 3.4), Math.max(0, pk.z + pk.vz * t - G.fall / 2 * t * t)];
  }

  // what he stops it with: trapper or blocker up high, chest or stick in the middle, a pad down low
  saveKind(g, off, z) { const a = Math.abs(off), hs = g.a.left ? 1 : -1; return z > 1.6 || z > 1.1 && a < 1 ? (a < 1.15 ? 'chest' : off * hs > 0 ? 'glove' : 'blocker') : a < 1 ? 'stick' : 'pad'; }

  save(g, S, off, v, how, wide) { // wide: it would have missed the net, so it is no shot on goal
    const pk = this.puck, T = S.by.T, D = g.T, k = how || this.saveKind(g, off, S.z), side = off < 0 ? -1 : 1;
    if (!wide) T.st.shots++; S.counted = true; g.savT = this.t; pk.shot = null; pk.last = g; pk.z = Math.min(S.solo ? S.z : pk.z, 3); pk.vz = 0; this.touches = []; const wild = !S.solo && this.lies(g) ? g.sv : null; if (g.sv && !S.solo && (S.read || wild)) g.sv.hit = this.t; else g.sv = { k, off: clamp(off, -3.4, 3.4), z: S.solo ? S.z : pk.z, t0: g.sv && S.solo ? g.sv.t0 : this.t, hit: this.t };
    const out = D.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    if (wide) this.emit('pad', { v }); else this.emit('save', { v, d: S.d, g, how: k, z: S.z, off, one: !!S.one, solo: !!S.solo, by: S.by, wild: wild ? wild.k : '' });
    // only the trapper and the chest really hold on to a puck; what hits stick, pads or blocker mostly comes back out
    const hold = { glove: 0.8, chest: 0.5, stick: 0.12, pad: 0.05, blocker: 0 }[k] - (S.slap ? 0.18 : 0) + (S.d > 38 ? 0.06 : 0), q = T.queue; this.hush(); if (q && q.k === 'shoot') T.queue = Object.assign(q, { until: this.t + 1.5 }); // pressed again while the shot was on its way: that is for the rebound
    if (this.rand() < hold * (wild ? LATE.HOLD : 1)) {
      if (wild) { const c = cos(g.face), n = sin(g.face), x = (pk.x - g.x) * c + (pk.y - g.y) * n, y = (pk.y - g.y) * c - (pk.x - g.x) * n; wild.held = true; pk.vx = pk.vy = 0; this.take(g, 'glove', [x, y]); return; } // he has it under him
      const x = k === 'glove' ? 0.9 : 0.8, y = k === 'glove' ? clamp(off, -2.6, 2.6) : 0; pk.x = g.x + cos(g.face) * x - sin(g.face) * y; pk.y = g.y + sin(g.face) * x + cos(g.face) * y; pk.vx = pk.vy = 0;
      if (g.sv.k !== k) g.sv = { k, off: y, z: pk.z, t0: this.t - 0.06, hit: this.t }; g.sv.held = true; this.take(g, 'glove', [x, y]); return;
    }
    // rebounds: he steers what he can to the corner on that side, but some come back out in front
    const r = this.rand(), bad = !!wild || r < { glove: 0.8, chest: 0.85, stick: 0.45, pad: 0.46, blocker: 0.32 }[k], sd = Math.abs(off) > 0.3 ? side : r * 50 % 1 < 0.5 ? -1 : 1, a = wild ? this.spills(g, T) : out + sd * (bad ? this.rand() * 0.95 - 0.15 : 1.05 + this.rand() * 0.5);
    const w = (wild ? LATE.OFF[0] + this.rand() * LATE.OFF[1] /* off whatever he has got in its way, back to where it came from, more or less */ : bad ? 13 + this.rand() * 18 : 20 + this.rand() * 24) * (S.slap ? 1.35 : 1); for (const o of D.sk) if ((S.slap || wild) && hyp(o.x - g.x, o.y - g.y) < 14) o.noTouch = Math.max(o.noTouch, wild ? LATE.GAPE : 0.2);
    g.reb = this.t + (wild ? 0.5 : 0.8); if (S.solo) { pk.x = g.x + cos(a) * 2.1; pk.y = g.y + sin(a) * 2.1; } else if (pk.y * D.dir < -88.5) pk.y = -88.5 * D.dir; /* it comes back from where it has hit him */ pk.vx = cos(a) * w; pk.vy = sin(a) * w; pk.wob = 0.3 + r * 0.6; pk.vz = { glove: 1, chest: 1, stick: 3, pad: 5, blocker: 9 }[k] * r; // off a pad it hops, off the blocker it can go up in the air
  }

  // ---------- passing ----------
  lead(c, m, v) {
    const pk = this.puck, to = (fx, fy) => {
      let tx = m.x, ty = m.y, t = 0; for (let i = 0; i < 4; i++) { t = hyp(tx - pk.x, ty - pk.y) / v; const k = Math.min(t, 1) * 0.9; tx = m.x + fx + m.vx * k; ty = m.y + fy + m.vy * k; }
      const b = board(tx, ty); if (b.d < 2) { tx += b.nx * (2 - b.d); ty += b.ny * (2 - b.d); }
      return [tx, ty, t];
    }, x = cos(m.face) * 2.2, y = sin(m.face) * 2.2, front = to(x, y); if (!m.open || !this.ripe(m)) return front; // on the rush he wants it in front of him
    // set up in there it goes out to his stick, where he could shoot it, not at his skates, unless the way to his front is freer
    const a = this.goalward(m), n = cos(a), q = sin(a), Y = m.a.left ? ONE.Y : -ONE.Y, out = to(lerp(x, n * ONE.X - q * Y, ONE.LEAD), lerp(y, q * ONE.X + n * Y, ONE.LEAD)), free = p => root.HockeyAI.lane(this, m.T, pk.x, pk.y, p[0], p[1], v);
    return free(out) < free(front) - ONE.FREER ? front : out;
  }

  // How awkward is a pass that way for him, 0 to 1? Straight ahead and across his body it is not, out to the side the puck is on a little, behind his back it is
  awkward(c, a) {
    const pk = this.puck, hs = c.a.left ? 1 : -1, fore = ((pk.y - c.y) * cos(c.face) - (pk.x - c.x) * sin(c.face)) * hs > -0.8, r = angDiff(a, c.face) * (fore ? hs : -hs), [from, over] = r < 0 ? TURNED.ACROSS : TURNED.OUT;
    return clamp(clamp((Math.abs(r) - from) / over, 0, 1) + (fore ? 0 : TURNED.BACKHAND), 0, 1);
  }
  // how hard a pass over l feet comes off his stick
  pace(l, u) { return clamp(44 + l * 0.62, G.passMin, G.passMax) * (1 - TURNED.SOFT * u); }

  pass(c, m, pt, sp) {
    const pk = this.puck, T = c.T, opp = this.teams[1 - c.team];
    if (c.wind > 0) c.wind = 0; c.deke = 0; c.fling = c.about = null; if (c.pos === 'G') { this.letGo(c); c.how = ''; c.reb = this.t + 0.6; c.playT = this.t + 3; }
    const d0 = hyp((pt ? pt[0] : m.x) - pk.x, (pt ? pt[1] : m.y) - pk.y);
    const [wx, wy] = pt || this.lead(c, m, 65), u = sp || c.pos === 'G' ? 0 : this.awkward(c, atan2(wy - pk.y, wx - pk.x)); // by the way it goes, not by where the man is now, and as decide() reckons it. Clears and dumps come with a speed of their own, and the goalie turns to where he plays it
    let v = this.pace(d0, u); if (pt) v = clamp(26 + d0 * 0.55, 30, 84) * (1 - TURNED.SOFT * u); if (sp) v = sp;
    const [tx, ty] = pt || this.lead(c, m, v);
    let near = 99, hunt = 0; for (const o of opp.sk) { const q = hyp(o.x - c.x, o.y - c.y); near = Math.min(near, q); if (o.hunt) hunt = Math.max(hunt, clamp((14 - q) / 7, 0, 1)); } // hunted by a pressing team, the pass is hurried
    const a = atan2(ty - pk.y, tx - pk.x) + this.gauss() * 0.017 * (1.35 - 0.7 * (m && m.a.chem !== undefined && c.a.chem !== undefined ? Math.min(c.a.chem, m.a.chem) : 0.5)) * (2.1 - c.a.pass) * Math.max(near < 5 ? 1.8 : 1, 1 + hunt * 7) + (u ? this.gauss() * TURNED.WIDE * u * (2 - c.a.pass) : 0), d = hyp(tx - pk.x, ty - pk.y);
    // lift it over a stick in the middle of the lane
    let sauce = false; if (d > 16 && d < 75) for (const o of opp.sk) { const q = segNear(pk.x, pk.y, tx, ty, o.x, o.y); if (q[1] < 4 && q[0] > 0.2 && q[0] < 0.72) sauce = this.rand() < (0.3 + (c.a.pass - 1) * 2) * (1 - u); }
    pk.c = null; pk.shot = null; pk.dump = !!pt; pk.sentT = this.t; pk.sentY = c.y * T.dir; /* how far up he was, not the puck */ pk.z = pk.vz = pk.wob = 0; pk.vx = cos(a) * v; pk.vy = sin(a) * v; pk.last = c; pk.lastT = this.t; pk.from = [pk.x, pk.y, c.team];
    pk.pass = { by: c, to: pt ? null : m, t0: this.t, dur: d / v, tried: new Set(), sauce, len: d, tx, ty, seenT: undefined, one: undefined, slow: undefined, sharp: !pt && pk.y * T.dir > 50 && (pk.y * T.dir > 78 || 89 - pk.y * T.dir < Math.abs(pk.x)) && Math.abs(tx) < 18 && ty * T.dir > 55 && ty * T.dir < 87 };
    c.noTouch = pt ? 0.6 : 0.4; c.clip = { k: 'pass', t0: this.t, a };
    if (!pt && !T.person) { const lx = tx * T.dir, ly = ty * T.dir; pk.pass.one = ly > 32 && ly < 85 && d > 12 && root.HockeyAI.xg(lx, ly) > 0.05 && this.rand() < ONE.WANT && this.round(m, d / v); }
    this.touch(c); if (!pt) T.st.pass++;
    this.emit('pass', { v, d, sauce, p: c }); if (c.pos === 'G') this.emit('gplay', { team: T.id });
  }

  touch(p) { const L = this.touches = this.touches || []; if (L[L.length - 1] !== p) L.push(p); if (L.length > 4) L.shift(); }

  // how: 'quiet' it is not heard, 'hit' he hits it first time, with his stick at the puck: nobody who gets it any other way does
  gain(p, how) {
    const pk = this.puck, T = p.T, O = this.teams[1 - p.team];
    if (this.delayed && this.delayed.T === T && this.state === 'play') { pk.last = p; this.penalise(); return; }
    if (T.offs && pk.y * T.dir > 25) { this.whistle('offside', sgn(pk.x) * 22, 20 * T.dir); return; }
    const from = pk.pass;
    if (from && from.by.team === p.team && from.by !== p && !from.fo) T.st.passOk++;
    if (from && from.by.team !== p.team) { T.st.take++; this.emit('steal', { p }); }
    if (this.touches && this.touches.length && this.touches[this.touches.length - 1].team !== p.team) this.touches = [];
    pk.c = p; pk.pass = pk.shot = null; pk.dump = false; pk.z = pk.vz = pk.wob = 0; pk.last = p; pk.from = [pk.x, pk.y, p.team]; p.gotT = this.t; p.thinkT = this.t + 0.12 + this.rand() * 0.3 + (T.person ? 0 : this.lag); p.viaPass = !!from; p.carryA = null; p.plan = null; p.oneHit = how === 'hit'; p.one = null; if (!p.oneHit) p.clip = null; p.wind = 0; p.rush = 0; p.jam = p.lean = p.kept = 0; p.deke = 0; p.fling = null;
    const hs = -(pk.x - p.x) * sin(p.face) + (pk.y - p.y) * cos(p.face); p.side = clamp(hs, -2, 2); p.dribble = 0; p.about = null;
    this.touch(p);
    for (const o of O.sk) o.cool = Math.max(o.cool, 0.28);
    if (how !== 'quiet' && how !== 'hit') this.emit('catch', { v: hyp(pk.vx, pk.vy), p });
  }

  // At the boards nobody is air for a puck that was dumped in or cleared. Whoever is there gets down with his body, a skate and his stick against them (clip 'rim'), and it dies at his feet, the more often
  // the slower it comes and the better he is, or gets by him with a knock. It counts once for each man and dump (p.rim). Not for those who sent it while it is still on its way in, they let it go by, nor for
  // men who are offside, nor in the moment it leaves the stick: a checker on the man who sends it has only his stick, as before. Reaching for it from further out on the ice is as hard as ever: that is in pickups(). True when somebody has touched it
  rimmed(p) { const pk = this.puck, T = p.T; return p.pos !== 'G' && p.rim !== pk.sentT && this.t - pk.sentT > 0.16 && !p.fell && !(p.stun > 0.25) && !(p.noTouch > 0) && !(T.offs && pk.y * T.dir > 25) && (!pk.from || pk.from[2] !== p.team || pk.y * T.dir > 26) && board(p.x, p.y).d < RIM.MAN; }
  rim(v) {
    const pk = this.puck; if (!pk.dump || pk.z > RIM.HIGH || v < 20) return false; const b = board(pk.x, pk.y); if (b.d > RIM.PUCK) return false; const ux = pk.vx / v, uy = pk.vy / v; let m = null, md = 1e9, W = [];
    for (const p of this.players) {
      if (!this.rimmed(p) || caged(p.x, p.y, pk.x, pk.y)) continue; const rx = p.x - pk.x, ry = p.y - pk.y, wx = pk.vx - p.vx, wy = pk.vy - p.vy, rv = hyp(wx, wy), al = rx * ux + ry * uy, d = hyp(rx, ry); if (rv < 30) continue; // that one he just picks up
      const set = p.clip && p.clip.k === 'rim'; if (al > 0 && d < 2 + rv * RIM.SET) W.push(p);
      if (d < md && (al > 0 ? d < 2.4 : set && d < 3.4)) { md = d; m = p; }
    }
    if (!m && W.length && !W.some(p => p.clip && p.clip.k === 'rim')) { // only the one it gets to first gets down for it, if it really comes past him, boards and corners reckoned in
      const P = root.HockeyAI.path(pk, 4); let f = null; for (let i = 0; i < P.length && !f; i++) f = W.find(p => hyp(p.x + p.vx * i * 0.1 - P[i][0], p.y + p.vy * i * 0.1 - P[i][1]) < 3.4);
      if (f && !f.clip && !(f.wind > 0)) { const e = board(f.x, f.y); f.clip = { k: 'rim', t0: this.t, a: atan2(-e.ny, -e.nx), x: f.x - e.nx * (e.d - 0.8), y: f.y - e.ny * (e.d - 0.8) }; }
    }
    if (!m) return false; const p = m, rv = hyp(pk.vx - p.vx, pk.vy - p.vy), sees = Math.abs(angDiff(atan2(-uy, -ux), p.face)) < 1.9, out = pk.from && pk.from[2] !== p.team && pk.y * p.T.dir > 5; p.rim = pk.sentT;
    const q = sees ? (RIM.STOP - (rv - 46) * RIM.LESS) * (p.a.def + p.a.hand) / 2 * (0.5 + 0.5 * p.T.bite) * grip(p) * (pk.dump === 2 ? RIM.SLAP : 1) * (out ? pk.pass && pk.pass.firm ? CLEAR.LINE : RIM.OUT : 1) : 0, stop = this.rand() < clamp(q, 0, 0.92);
    if (stop) { pk.vx = p.vx * 0.5 + this.gauss() * 2.5; pk.vy = p.vy * 0.5 + this.gauss() * 2.5; pk.dump = false; pk.z = pk.vz = 0; p.noTouch = 0.18; }
    else { const w = v * (RIM.KEEP + (out ? 0.15 : 0) + this.rand() * RIM.VARY), a = atan2(pk.vy, pk.vx) + this.gauss() * 0.3; pk.vx = cos(a) * w; pk.vy = sin(a) * w; pk.vz = this.rand() * 5; p.noTouch = 0.35; }
    pk.pass = pk.shot = pk.from = null; pk.last = p; pk.wob = Math.max(pk.wob, 0.5); if (stop) this.touch(p); this.emit('rim', { v: rv, p, stop }); return true;
  }

  pickups(dt) {
    const pk = this.puck, v = hyp(pk.vx, pk.vy); if (this.rim(v)) return;
    if (pk.pass && (v < 16 || this.t - pk.pass.t0 > (pk.pass.dur || 1) + 0.9)) pk.pass = null; // a pass that has died is anybody's puck
    const P = pk.pass;
    if (pk.inNet || !P && pk.z > 2.4) return; // in the net, or over everybody's stick
    if (pk.shot && this.t - pk.shot.t0 < 1.2 && v > 55) return;
    const ce = sgn(pk.y), ci = pk.y * ce; if (Math.abs(pk.x) < 3 && ci > 89 && ci < 92.9) { pk.y = 88.6 * ce; pk.vx = pk.vy = 0; } // squeezed in under the side of the net without crossing the line in front: nobody could reach it there
    // goalie smothers or stops slow pucks at the crease
    for (const T of this.teams) {
      const g = T.g; if (!T.out && !P && !pk.shot && pk.vy * T.dir < -3 && hyp(g.x - pk.x, g.y - pk.y) < 5 && pk.y * T.dir > -89 && !this.solo && this.hits(g, this.t, [pk.x - pk.vx * dt, pk.y - pk.vy * dt, pk.z], [pk.vx * dt, pk.vy * dt, 0])) { // a loose puck on its way in does not go through him either, also just after a save
        if (pk.vy * T.dir < -8) this.emit('pad', { v: -pk.vy * T.dir }); pk.vy *= -0.35; pk.vx *= 0.6; pk.last = g; continue; }
      if (T.out || this.t < (g.reb || 0) || pk.pass && (pk.pass.by === g || (pk.pass.hard && pk.vy * T.dir > 0 || pk.pass.firm) && pk.pass.by.team === T.id)) continue; /* a slap shot of his own men up the ice is none of his business */ const d = hyp(g.x - pk.x, g.y - pk.y);
      if (P && P.sharp && P.by.team !== T.id && d < 4.4 && !this.lies(g) && pk.z < 0.8 && !P.tried.has(g) && this.t - P.t0 > 0.06 && !(g.stun > 0) && !caged(g.x, g.y, pk.x, pk.y)) { // across his crease from the side or from behind his net: his stick is down there
        P.tried.add(g); if (this.rand() < Math.min(LOW.POKE * g.a.def * T.bite, 0.85)) { const off = clamp((pk.y - g.y) * cos(g.face) - (pk.x - g.x) * sin(g.face), -2.4, 2.4), a = (T.dir > 0 ? Math.PI / 2 : -Math.PI / 2) + (this.rand() < 0.5 ? -1 : 1) * (0.5 + this.rand() * 0.9), w = 16 + this.rand() * 20;
          g.sv = { k: this.saveKind(g, off, 0), off, z: 0, t0: this.t, hit: this.t }; g.reb = this.t + 0.5; pk.pass = null; pk.last = g; pk.from = null; pk.vx = cos(a) * w; pk.vy = sin(a) * w; pk.wob = 0.4; this.emit('deflect', { v }); return; }
      }
      if (d < 2 && (v < 62 || !(pk.pass && pk.pass.to)) && !caged(g.x, g.y, pk.x, pk.y)) {
        const press = this.rushed(g) || this.lies(g); // in a scramble he does not always get on top of it
        if (press ? this.rand() < 0.7 : v < 30) { this.take(g, press ? 'cover' : 'stick'); return; } if (press) g.reb = this.t + 0.4;
        const a = atan2(pk.y - g.y, pk.x - g.x); pk.x = g.x + cos(a) * 2.05; pk.y = g.y + sin(a) * 2.05; if (Math.abs(pk.x) < 3.25 && pk.y * ce > 88.6 && pk.y * ce < 92.9) pk.y = 88.6 * ce; /* out from under him, but never into his own net */ const vn = pk.vx * cos(a) + pk.vy * sin(a); if (vn < 0) { pk.vx -= 1.3 * vn * cos(a); pk.vy -= 1.3 * vn * sin(a); pk.vx *= 0.35; pk.vy *= 0.35; pk.last = g; pk.pass = null; if (vn < -8) this.emit('pad', { v: -vn }); }
      }
    }
    let best = null, bd = 1e9;
    for (const p of this.players) {
      if (p.pos === 'G' || p.noTouch > 0 || p.stun > 0.25 || caged(p.x, p.y, pk.x, pk.y)) continue;
      const bx = p.x + cos(p.face) * 3, by = p.y + sin(p.face) * 3, one = P && P.to === p && p.one; let d = Math.min(hyp(bx - pk.x, by - pk.y), hyp(p.x - pk.x, p.y - pk.y) + 0.5); if (P && P.to === p && p.open) { const S = this.meets(p, this.goalward(p)); d = Math.min(d, hyp(S.cx - pk.x, S.cy - pk.y)); } // and out to his stick, where passes go in there
      if (one) { // it leaves when the blade is there, at the place it has come to
        const S = this.meets(p, p.one.a); if (S.eta > dt / 2) continue; if (S.eta > -2 * dt && S.off < ONE.REACH + ONE.SPARE) { if (this.tied(p, true)) return; this.gain(p, 'hit'); if (!p.T.person && pk.c === p) this.shoot(p, 0, true); return; } P.slow = true; p.one = p.clip = null; }
      if (P && P.firm) { // a clear: his own men let it go by until it is out. Whoever of theirs stands in its way stops it with his body, or gets a stick on it if it is low
        if (p.team === P.by.team) { if (pk.y * p.T.dir < -23 && v > 24) continue; }
        else if (v > 40 && pk.z < 6.5) {
          if (P.tried.has(p)) continue; const ux = pk.vx / v, uy = pk.vy / v, rx = p.x - pk.x, ry = p.y - pk.y, al = rx * ux + ry * uy; if (al > 0.6 || al < -2.5) continue; const off = Math.abs(ry * ux - rx * uy), young = this.t - P.t0 < 0.12, rash = young ? P.rash : 0; if (off > (young ? CLEAR.NEAR : 3.2) + rash) continue; P.tried.add(p);
          const body = off < 1.6, q = (body ? CLEAR.BODY * (pk.z > 3.5 ? 0.5 : 1) : pk.z < 1.5 || young ? (young ? CLEAR.CLOSE : CLEAR.STICK) * p.a.def * Math.min(p.T.bite, P.by.T.bite) * grip(p) : CLEAR.HIGH) * (1 + CLEAR.RASH * rash); if (this.rand() > Math.min(q, 0.95)) continue;
          const a = atan2(pk.vy, pk.vx) + Math.PI + (this.rand() < 0.5 ? -1 : 1) * (0.4 + this.rand() * 1.4), w = v * (0.12 + this.rand() * 0.2); if (body) p.T.st.blocks++; this.emit(body ? 'block' : 'deflect', { v, clear: true });
          pk.pass = null; pk.dump = false; pk.last = p; pk.from = null; pk.vx = cos(a) * w; pk.vy = sin(a) * w; pk.vz = this.rand() * 5; pk.wob = 1; p.noTouch = 0.3; return;
        }
      }
      if (P && P.firm && pk.z > 2.4) continue; // over everybody's stick
      if (P && P.hard && v > 48) { // off a slap shot: his own men let it go by, nobody catches it, but a body in the way stops it, and now and then a stick
        if (p.team === P.by.team || P.tried.has(p)) continue; const ux = pk.vx / v, uy = pk.vy / v, rx = p.x - pk.x, ry = p.y - pk.y, al = rx * ux + ry * uy; if (al > 0.6 || al < -2.5) continue; const off = Math.abs(ry * ux - rx * uy); if (off > 3) continue; P.tried.add(p);
        if (this.rand() > (off < 1.6 ? 0.85 : pk.z < 1.5 ? 0.3 : 0.04)) continue; p.T.st.blocks++; this.emit('block', { v, hard: true }); const a = atan2(pk.vy, pk.vx) + Math.PI + (this.rand() < 0.5 ? -1 : 1) * (0.4 + this.rand() * 1.4), w = v * (0.12 + this.rand() * 0.2);
        pk.pass = null; pk.dump = false; pk.last = p; pk.from = null; pk.vx = cos(a) * w; pk.vy = sin(a) * w; pk.vz = this.rand() * 6; pk.wob = 1; p.noTouch = 0.5; if (!p.fell) p.stun = Math.max(p.stun, 0.4); return;
      }
      if (P && P.by !== p) {
        const foe = p.team !== P.by.team, reach = foe ? (P.sauce && pk.z > 0.5 ? 1.2 : P.sharp ? 2.9 + LOW.LONG : 2.9) : P.to === p ? 3.5 : 2.6;
        if (d > reach || P.tried.has(p)) continue;
        if (foe) {
          if (pk.dump && v > 20 && board(pk.x, pk.y).d < RIM.PUCK && this.rimmed(p) && hyp(pk.vx - p.vx, pk.vy - p.vy) > 30) continue; // his body will be in its way: rim()
          P.tried.add(p); const age = this.t - P.t0;
          const pr = clamp((0.78 - (v - 40) * 0.005) * p.a.def * p.T.bite * grip(p) * Math.sqrt(this.tight(p.T)) * (age < 0.16 ? 0.45 : 1) * (d < 1.6 ? 1.15 : 0.85) * (p.react > 0 ? 0.6 : 1) * (P.sharp ? LOW.THICK : 1), 0.1, 0.88);
          if (this.rand() > pr) continue;
          if (this.rand() < 0.55 || v < 34) { this.gain(p); return; }
          const a = atan2(pk.vy, pk.vx) + this.gauss() * 1.2, w = v * (0.2 + this.rand() * 0.25); pk.vx = cos(a) * w; pk.vy = sin(a) * w; pk.pass = null; pk.z = 0; pk.last = p; pk.from = null; this.emit('deflect', { v }); return;
        }
        if (P.to !== p) { if (P.to && v > 35 && this.t - P.t0 < P.dur) continue; }
        P.tried.add(p);
        const rv = hyp(pk.vx - p.vx, pk.vy - p.vy);
        if (this.rand() < clamp(1.03 - Math.max(0, rv - 45) * 0.0028 * (2 - p.a.hand) + (p.a.chem !== undefined ? (p.a.chem - 0.5) * 0.05 : 0), 0.6, 0.985)) { this.gain(p); if (P.slow && P.one && !p.T.person && pk.c === p) this.shoot(p, 0); return; }
        pk.vx *= 0.25; pk.vy *= 0.25; pk.pass = null; pk.z = 0; p.slipT = this.t; this.emit('deflect', { v: v * 0.5 }); return;
      }
      if (P && P.by === p) continue;
      const rv = hyp(pk.vx - p.vx, pk.vy - p.vy);
      if (rv > 46) { if (d < 2 && !pk.dump) { const a = atan2(pk.vy, pk.vx) + this.gauss() * 1.1, w = v * (0.3 + this.rand() * 0.25); pk.vx = cos(a) * w; pk.vy = sin(a) * w; pk.last = p; pk.from = null; p.noTouch = 0.35; this.emit('deflect', { v }); return; } continue; } // too hot to handle: it only gets knocked down
      if (d < G.pickup && d < bd) { bd = d; best = p; }
    }
    if (!best) return;
    const T = best.T; if (T.offs && pk.y * T.dir > 25) { if (this.t - (T.offsT || 0) > 0.5) this.whistle('offside', sgn(pk.x) * 22, 20 * T.dir); return; }
    const foe = this.teams[1 - best.team].sk.find(o => o.noTouch <= 0 && o.stun <= 0 && hyp(o.x - pk.x, o.y - pk.y) < 3.4 && !caged(o.x, o.y, pk.x, pk.y));
    if (foe) { // stick battle
      if ((this.battleT || 0) > this.t) return; this.battleT = this.t + 0.16;
      this.emit('battle', { v: 20 });
      const pw = 0.5 + (best.a.def + best.a.hand - foe.a.def - foe.a.hand) * 0.35;
      if (this.rand() < 0.5) { this.gain(this.rand() < pw ? best : foe); return; }
      const a = this.rand() * 6.283, w = 7 + this.rand() * 9; pk.vx = cos(a) * w; pk.vy = sin(a) * w; pk.pass = null; pk.from = null; pk.last = this.rand() < 0.5 ? best : foe; return;
    }
    this.gain(best, v < 10 ? 'quiet' : '');
  }

  // A shooter in front of the net with a checker right on him often does not get it away: a stick under his, or somebody leaning on it. A one-timer (one: the puck is just getting to him) slides on
  // past him, any other shot, from the doorstep only, trickles off. Not on a breakaway, which is between him and the goalie, and not at an empty net
  tied(p, one) {
    const pk = this.puck, dir = p.T.dir, foes = this.teams[1 - p.team]; if (this.solo || foes.out || hyp(p.x, 89 * dir - p.y) > (one ? 30 : TIED.DOOR)) return false; let by = null, q = 0;
    for (const o of foes.sk) { const l = hyp(o.x - p.x, o.y - p.y); if (l > 6 || o.stun > 0 || o.fell || Math.abs(angDiff(atan2(p.y - o.y, p.x - o.x), o.face)) > 1.8 || caged(o.x, o.y, p.x, p.y)) continue; const v = (one ? TIED.ONE : TIED.SHOT) * (o.T.person && !p.T.person ? TIED.MILD : 1) * clamp((6 - l) / 2.5, 0, 1) * o.a.def / p.a.hand * o.T.bite * grip(o) * rushed(o, p); if (v > q) { q = v; by = o; } }
    if (!by || this.rand() >= Math.min(q, 0.9)) return false;
    const a = one ? atan2(pk.vy, pk.vx) + this.gauss() * 0.5 : atan2(89 * dir - p.y, -p.x) + this.gauss() * 0.9, w = one ? hyp(pk.vx, pk.vy) * (0.25 + this.rand() * 0.4) : 10 + this.rand() * 14; if (one && p.T.queue && p.T.queue.k === 'shoot') p.T.queue = null; // that was his shot: nobody else takes it for him
    pk.c = pk.pass = pk.from = null; pk.dump = false; pk.vx = cos(a) * w; pk.vy = sin(a) * w; pk.last = p; pk.lastT = this.t; p.noTouch = 0.5; p.one = null; p.wind = 0; if (!by.clip) by.clip = { k: 'poke', t0: this.t, x: pk.x, y: pk.y }; this.emit('battle', { v: 20, p }); return true;
  }

  // In their own end, men with a lead to protect all stay on the right side of the puck and get their sticks in; a team that presses is caught up the ice and has fewer there
  tight(T) { return this.puck.y * T.dir < -25 && this.up(T) === 0 ? T.play === 0 ? 1.35 : T.play === 2 ? 0.65 : 1 : 1; }

  // Two of them on the man with the puck (JAM). c.jam: how long that has lasted. Whoever is nearer to the puck gets a stick on it, whichever way he looks and whatever side it is on, while the
  // other one has the body. One man alone never gets it this way, he only slows down somebody who has had it for long (c.lean), and two whom he gets past quickly do not either. True when he has lost it
  squeeze(dt) {
    const pk = this.puck, c = pk.c; let a = null, b = null, da = JAM.NEAR, db = JAM.NEAR; // a: for the puck, b: for the body
    if (!this.solo && c.pos !== 'G') for (const o of this.teams[1 - c.team].sk) { if (o.fell || o.stun > 0 || hyp(o.x - c.x, o.y - c.y) > JAM.NEAR || caged(o.x, o.y, c.x, c.y)) continue; const d = hyp(o.x - pk.x, o.y - pk.y); if (!a || d < da) { b = a; db = da; a = o; da = d; } else if (!b || d < db) { b = o; db = d; } }
    if (c.driving) c.kept = Math.max(0, (c.kept || 0) - dt); else for (const o of this.teams[1 - c.team].sk) if (!o.fell && hyp(o.x - c.x, o.y - c.y) < JAM.CLOSE) { c.kept = (c.kept || 0) + dt; break; }
    c.lean = a && !c.driving && c.kept > JAM.LONG ? Math.min(JAM.LEAN, (c.lean || 0) + dt * 0.7) : Math.max(0, (c.lean || 0) - dt);
    if (!b) { c.jam = Math.max(0, (c.jam || 0) - dt * 1.5); return false; }
    const by = o => hyp(o.vx - c.vx, o.vy - c.vy), was = c.jam || 0; c.jam = was + dt * clamp(1.45 - Math.min(by(a), by(b)) / JAM.PAST, 0.25, 1); /* two he flies past have hardly a chance, with one who goes along with him they do */ if (c.jam < JAM.FROM || c.wind > 0 || Math.floor((was - JAM.FROM) / JAM.BEAT) === Math.floor((c.jam - JAM.FROM) / JAM.BEAT)) return false;
    if (!a.clip) a.clip = { k: 'poke', t0: this.t, x: pk.x, y: pk.y };
    if (this.rand() >= clamp((JAM.TAKE + JAM.MORE * (c.jam - JAM.FROM)) * a.T.bite * grip(a) * a.a.def / c.a.hand, 0.05, 0.8)) { this.emit('battle', { v: 12 }); return false; }
    const at = atan2(c.y - b.y, c.x - b.x); a.T.st.take++; if (!(b.wind > 0)) b.clip = { k: 'check', t0: this.t, a: at }; c.clip = { k: 'stagger', t0: this.t, a: at }; c.vx += cos(at) * 4; c.vy += sin(at) * 4; c.stun = Math.max(c.stun, 0.35); c.cool = 0.6;
    this.emit('poke', { v: 30, p: c, two: true });
    if (this.rand() < 0.5) this.gain(a); else this.loosen(c, pk.x - c.x + this.gauss() * 1.5, pk.y - c.y + this.gauss() * 1.5, 9 + this.rand() * 9);
    c.noTouch = 0.7; return true;
  }

  // stick checks on the carrier
  checks(dt) {
    const pk = this.puck, c = pk.c; if (!c || c.pos === 'G' && c.how !== 'stick' || this.squeeze(dt)) return;
    for (const o of this.teams[1 - c.team].sk) {
      if (o.cool > 0 || o.stun > 0) continue;
      const d = hyp(o.x - pk.x, o.y - pk.y); if (d > 4.3 || caged(o.x, o.y, pk.x, pk.y)) continue;
      const af = Math.abs(angDiff(atan2(pk.y - o.y, pk.x - o.x), o.face)); if (af > 1.5) continue;
      o.cool = 0.42 + this.rand() * 0.25; if (!o.clip) o.clip = { k: 'poke', t0: this.t, x: pk.x, y: pk.y };
      const ang = Math.abs(angDiff(atan2(o.y - c.y, o.x - c.x), c.face)), front = ang < 1 ? 1.25 : ang < 2 ? 0.9 : 0.55;
      const pr = clamp(G.poke * (o.hunt ? 2.1 : 1) * o.T.bite * grip(o) * this.tight(o.T) * o.a.def / c.a.hand * front * (d < 2.6 ? 1.3 : 1) * (this.t - c.gotT < 0.35 ? 0.5 : 1) * rushed(o, c) * (c.wind > 0 && c.fling && c.fling.out ? Math.max(1, CLEAR.OPEN * Math.min(1, c.T.bite / o.T.bite)) * (1 + CLEAR.RASH * c.fling.rash) : 1), 0.04, 0.6);
      if (this.rand() < pr) {
        c.cool = 0.5; o.T.st.take++;
        if (this.rand() < 0.35) { this.gain(o); c.noTouch = 0.45; }
        else { this.loosen(c, (pk.x - c.x) + (pk.x - o.x) * 0.5 + this.gauss() * 2, (pk.y - c.y) + (pk.y - o.y) * 0.5 + this.gauss() * 2, 12 + this.rand() * 12); c.noTouch = 0.4; o.noTouch = 0.12; this.emit('poke', { v: 30 }); }
        return;
      }
      this.emit('battle', { v: 12 });
      // the ones that miss the puck sometimes find the man
      if (this.rand() < 0.085 * this.strict * (front < 0.9 ? 1.5 : 1)) { c.stun = Math.max(c.stun, 0.35); this.foul(o, FOULS[Math.floor(this.rand() * FOULS.length)], ang >= 2 && c); if (this.state !== 'play') return; }
    }
  }

  // ---------- rules ----------
  rules(dt) {
    const pk = this.puck;
    for (const T of this.teams) {
      const y = pk.y * T.dir, isIn = y > (T.wasIn ? 24.6 : 25.4);
      if (isIn && !T.wasIn) {
        T.entryT = 0;
        if (pk.last && pk.last.team === T.id) { const c = pk.c; if (T.sk.some(p => p !== c && p.y * T.dir > 26.8)) { T.offs = true; T.offsT = this.t; if (c && c.team === T.id) { this.whistle('offside', sgn(pk.x) * 22, 20 * T.dir); return; } } }
      }
      if (!isIn) T.offs = false;
      else if (T.offs && !T.sk.some(p => p.y * T.dir > 25)) T.offs = false;
      T.wasIn = isIn;
    }
    this.icing(dt);
  }

  // Hybrid icing, the way the linesmen call it. Sent from the own half and on its way over the far goal line with nobody touching
  // it: the arm goes up. Once it is over the line the first man level with the faceoff dots decides: a defender and it is icing, a
  // chasing forward and it is waved off. If both are past the dots by then, it is whoever gets to the puck first. So is anything the goalie plays, anything that dies short, and any puck from a team a man down.
  icing(dt) {
    const pk = this.puck, I = this.ic, F = pk.from;
    if (!I) {
      if (pk.c || !F || F[3] || pk.inNet || (pk.shot && !pk.shot.wide && this.teams[1 - F[2]].out)) return; const T = this.teams[F[2]], d = T.dir; if (F[1] * d >= 0 || pk.y * d < 30) return;
      F[3] = 1; if (this.up(T) < 0 || !pk.last || pk.last.team !== T.id) return;
      if (root.HockeyAI.path(pk).some(q => q[1] * d > 89)) { this.ic = { team: T.id, x: F[0], over: 0 }; this.emit('iceup', { team: T.id }); } return;
    }
    const T = this.teams[I.team], D = this.teams[1 - T.id], d = T.dir, call = () => { this.ic = null; this.whistle('icing', sgn(I.x || 1) * 22, -69 * d, { offender: T.id }); }, wave = why => { this.ic = null; this.emit('waved', { team: T.id, why }); };
    if (pk.inNet) { this.ic = null; return; }
    if (pk.c || pk.from !== F || !F || F[2] !== T.id || pk.last.team !== T.id) { if (I.over && pk.c && pk.c.team === D.id && pk.c.pos !== 'G') return call(); return wave(pk.last && pk.last.pos === 'G' ? 'goalie' : 'touch'); }
    if (!I.over) { if (pk.y * d > 89) I.over = 1e-6; else { if (hyp(pk.vx, pk.vy) < 6) wave('short'); return; } }
    I.over += dt; const eta = S => Math.min(...S.sk.map(p => Math.max(0, 69 - p.y * d) / Math.max(14, p.vy * d))), a = eta(D), b = eta(T);
    if (Math.min(a, b) >= 0.05 && I.over <= 2.5) return; let first = a <= b + 0.02;
    if (!a && !b) { const P = root.HockeyAI.path(pk), soon = S => Math.min(...S.sk.map(p => root.HockeyAI.reach(p, P)[0])); first = soon(D) <= soon(T); } // both were past the dots before the puck was over the line: the one who gets to it first
    first ? call() : wave('race');
  }

  // ---------- the person's taps ----------
  // Each team has a queue and a held finger of its own; u says whose tap it is. M.queue and M.held are those of the person on this phone.
  get queue() { const T = this.teams[this.user]; return T ? T.queue : null; } set queue(q) { const T = this.teams[this.user]; if (T) T.queue = q; }
  get held() { const T = this.teams[this.user]; return !!T && T.held; } set held(on) { const T = this.teams[this.user]; if (T) T.held = on; }
  hush() { for (const T of this.teams) T.queue = null; }
  // the team a tap is for, or null when it cannot count now
  whose(u) { const T = this.teams[u]; return T && T.person && this.state === 'play' && !this.phase ? T : null; }

  // Tap near a teammate: pass. Tap at open ice: play it into space, but never back out of their zone. Returns what it did, for feedback.
  tapPass(x, y, u = this.user) {
    const T = this.whose(u); if (!T) return null;
    const pk = this.puck, c = pk.c && pk.c.team === T.id ? pk.c : null;
    let best = null, bd = 13;
    for (const p of T.sk) {
      if (p === c) continue; if (!c && pk.pass && pk.pass.to === p) continue;
      const q = segNear(p.x - p.vx * 0.32, p.y - p.vy * 0.32, p.x + p.vx * 0.12, p.y + p.vy * 0.12, x, y); if (p.fell) q[1] += 5; /* somebody on his feet, if there is one near */ if (q[1] < bd) { bd = q[1]; best = p; }
    }
    if (c && c.pos === 'G' && hyp(x - c.x, y - c.y) < Math.min(5, bd)) { if (!this.crease(c)) return null; this.freeze(c, 'cover'); return { k: 'cover', to: c }; }
    if (c && c.pos === 'G' && this.smothers(c)) return { k: 'cover', to: c };
    if (c && !best && hyp(x - c.x, y - c.y) < 6) return null;
    const cmd = best ? { k: 'pass', to: best } : { k: 'space', pt: [clamp(x, -40, 40), clamp(y, -97, 97)] };
    if (c && cmd.k === 'space' && pk.y * T.dir > 25 && y * T.dir < 25) return null; // nobody wants the puck back out of their zone, onto empty ice: that was a finger beside the Shoot button
    if (c && !this.early(c, cmd)) { this.exec(c, cmd); return cmd; }
    if (cmd.k === 'space') return null;
    return T.queue = Object.assign(cmd, { until: this.t + (c && c.pos === 'G' ? 3 : 1.5) });
  }

  // A pass into the zone while someone is still in there waits until he is out, and one from the goalie behind his net until he has walked clear of it
  early(c, q) { if (c.pos === 'G' && q.k === 'pass' && !this.crease(c) && this.netWay(c, q.to.x, q.to.y)) return true; return q.k === 'pass' && !c.T.wasIn && q.to.y * c.T.dir > 24.5 && this.inside(c); }

  // A second tap on the man a pass is going to is a one-timer: the finger need not leave him. Finds him, or null if the tap means something else.
  // Counts while the puck is on its way, while the pass to him is still waiting for its turn (then), and for a moment after he has got it.
  // He wins over a teammate beside him, more so if the finger has not moved (same). Out of the zone it does nothing.
  again(x, y, same, u = this.user) {
    const T = this.whose(u); if (!T) return null; const pk = this.puck, c = pk.c, P = pk.pass, q = T.queue, L = [];
    if (q && q.k === 'pass' && q.to !== c) L.push({ to: q.to, then: true }); if (!c && P && P.to && P.by.team === T.id && !P.fo && P.to.pos !== 'G') L.push({ to: P.to }); if (c && c.team === T.id && c.pos !== 'G' && c.viaPass && (this.t - c.gotT < 0.5 && c.wind <= 0 || c.about || c.wind > 0 && c.turnT === c.gotT /* he has turned first and is about to shoot: that tap means him, not a mate beside him */)) L.push({ to: c, late: true });
    const D = p => segNear(p.x - p.vx * 0.5, p.y - p.vy * 0.5, p.x + p.vx * 0.12, p.y + p.vy * 0.12, x, y)[1]; let best = null, bd = 8; for (const o of L) { const d = o.to === same ? Math.min(D(o.to), 1) : D(o.to); if (d < bd) { bd = d; best = o; } }
    if (!best || T.sk.some(p => !L.some(o => o.to === p) && D(p) + 3 < bd)) return null; const ly = best.to.y * T.dir; best.on = ly > 26 && ly < 87; return best.late && !best.on ? null : best;
  }
  tapThen(u = this.user) { const T = this.teams[u], q = T && T.queue; if (q && q.k === 'pass') { q.then = true; q.until = Math.max(q.until, this.t + 1.5); } return q; }

  // held: the finger stays down until lift()
  lift(u = this.user) { const T = this.teams[u]; if (!T) return; T.held = false; const c = this.puck.c; if (c && c.team === T.id && c.fling && !c.fling.out && c.wind > 0 && c.clip && c.clip.k !== 'slap' && this.state === 'play') this.letFly(c); }
  tapShoot(aim, high, held, u = this.user) {
    if (this.phase) { const s = this.solo; if (!s || !s.me || s.p.team !== u || s.wait || s.p.wind > 0 || this.puck.c !== s.p) return null; s.p.T.held = !!held; this.sense(aim, high); return { k: 'shoot', aim, high }; } // a penalty shot: nobody to pass to, and nothing to wait for
    const z = this.solo; if (z && z.p.team === u && this.hasty()) return null;
    const T = this.whose(u); if (!T) return null; T.held = !!held;
    const c = this.puck.c, cmd = { k: 'shoot', aim, high };
    if (c && c.team === T.id) { this.exec(c, cmd); return cmd; }
    return T.queue = Object.assign(cmd, { until: this.t + 1.5 });
  }

  // is his own net between the goalie's puck and there?
  netWay(g, x, y) { const pk = this.puck, e = -g.T.dir; return segBox(pk.x, pk.y * e, x, y * e, 3.6, 88.3, 93.4); }

  exec(c, q, quick) {
    if (c.pos === 'G') {
      if (q.k === 'shoot') { if (this.crease(c)) this.freeze(c, 'cover'); else this.dumpIn(c); return; }
      if (this.smothers(c)) return; const [x, y] = q.k === 'pass' ? [q.to.x, q.to.y] : q.pt; if (this.netWay(c, x, y)) { const px = this.puck.x; this.pass(c, null, [sgn(Math.abs(px) > 2 ? px : x || 1) * 10, -94 * c.T.dir]); return; } // never through his own net: round the post
    }
    if (q.k === 'pass') { if (q.to !== c) this.pass(c, q.to); } else if (q.k === 'space') this.aimed(c, q.pt); else if (c.y * c.T.dir < (this.teams[1 - c.team].out && !(c.T.person && c.T.held && !this.crowded(c, ROOM)) ? -8 : 24.5) && !(this.solo && this.solo.p === c)) this.toss(c); else this.shoot(c, q.aim, quick, q.high, q.pick);
  }

  // Outside the zone the shoot button sends it deep: into the corner where the forwards win the race. From the own half
  // that would be icing, so there it goes off the side boards into the neutral zone, if he has time to do it properly.
  // He looks at a handful of ways to send it: hard round the boards, across into the far corner, or off the end wall, plays each
  // one out in his head with the real board physics, and takes the one his forwards reach first. From the own half: off the side boards, short of icing.
  // soft: he has seen the man coming and chips it past him, which never goes all the way down
  dumpIn(c, far, soft) { if (c.y * c.T.dir < -25) this.clearOut(c, far); else this.send(c, this.way(c, far, soft)); }
  send(c, W, slap) {
    const d = c.T.dir, clip = c.clip, pk = this.puck; this.pass(c, null, [W.at[0] * d, W.at[1] * d], W.v); if (pk.pass) { pk.pass.sauce = !W.firm && !slap; pk.pass.dump = !W.clear; pk.pass.hard = !!slap; pk.pass.firm = !!W.firm; pk.pass.rash = W.rash || 0; }
    if (slap || W.firm) { if (c.pos !== 'G') c.clip = clip; pk.vz = W.vz; if (slap) pk.dump = 2; else { if (W.kill) pk.dump = 3; pk.pass.dur = 2.5; } } this.emit('dump', { p: c, slap: !!slap, firm: !!W.firm, off: W.off || 0 });
  }
  // Out of the own zone with the button. It takes him a moment, in which a man on top of him can get at the puck (checks). Pressed again and again, or the moment he has got the puck with a man on him, it is easier to stop (rash)
  clearOut(c, far) {
    if (c.wind > 0) return; const T = c.T, h = this.hurried(c), rash = h * ((this.t - (T.clearT === undefined ? -9 : T.clearT) < CLEAR.AGAIN ? 0.5 : 0) + (this.t - c.gotT < CLEAR.FRESH ? 0.5 : 0)); T.clearT = this.t; const W = this.outlet(c, far, 0, 0);
    if (c.pos === 'G') { this.send(c, W); return; } c.deke = 0; c.fling = { at: null, out: true, tap: !T.person || !T.held || this.crowded(c, ROOM), side: W.side, far: !!far, rash }; this.windUp(c, 'quick', atan2(W.at[1] * T.dir - c.y, W.at[0] * T.dir - c.x));
  }
  // A man right on him gets his stick under his as he lets it go: it trickles off. True when that happens
  robbed(c, rash) {
    const pk = this.puck; let by = null, q = 0;
    for (const o of this.teams[1 - c.team].sk) { const l = hyp(o.x - c.x, o.y - c.y); if (l > CLEAR.REACH || o.stun > 0 || o.fell || Math.abs(angDiff(atan2(c.y - o.y, c.x - o.x), o.face)) > 1.8 || caged(o.x, o.y, c.x, c.y)) continue; const v = CLEAR.TIE * (this.up(c.T) < 0 ? CLEAR.SHORT : 1) * (1 + CLEAR.RASH * rash) * clamp((CLEAR.REACH - l) / 2.5, 0, 1) * o.a.def / c.a.hand * Math.min(o.T.bite, c.T.bite) /* as often for both teams: a person's sticks bite harder, and the computer hardly got it out */ * grip(o); if (v > q) { q = v; by = o; } }
    if (!by || this.rand() >= Math.min(q, 0.9)) return false; const a = c.clip ? c.clip.a + this.gauss() * 0.4 : c.face, w = 14 + this.rand() * 14;
    pk.c = pk.pass = pk.shot = pk.from = null; pk.dump = false; pk.vx = cos(a) * w; pk.vy = sin(a) * w; pk.last = c; pk.lastT = this.t; c.noTouch = 0.5; c.wind = 0; c.fling = null; by.T.st.take++; if (!by.clip) by.clip = { k: 'poke', t0: this.t, x: pk.x, y: pk.y }; this.emit('poke', { v: 30, p: c, clear: true }); return true;
  }
  // The way out: hard up the boards, on either side and at any angle. He plays each of them out in his head with the real board physics and takes the one with the fewest bodies and sticks in its way, but not through his own slot, nor all the way down
  // if he can help it. With time he puts it up on the glass, over the sticks, with a man on top of him it often stays on the ice. side: the one he has turned to already
  outlet(c, far, side, rash) {
    const pk = this.puck, T = c.T, O = this.teams[1 - T.id], d = T.dir, x = pk.x * d, y = pk.y * d, h = this.hurried(c), up = this.rand() > CLEAR.PRESS * h, iced = !far && this.up(T) >= 0, kill = up && !far; /* the glass takes some of its speed, but not when he means it to go all the way down */ let best = null, bv = -1e9;
    const net = (tx, ty) => [0, 0.6].some(m => caged(pk.x, (y + m) * d, tx * d, (ty + m) * d));
    for (const s of side ? [side, -side] : [1, -1]) { if (side && s !== side && best) break;
      for (const l of [48, 36, 26, 18, 11, 5, 0, -4]) {
        const tx = s * 44.5, ty = y + l, D = hyp(tx - x, l) || 1; if (net(tx, ty)) continue;
        for (const v of far ? CLEAR.FAR : CLEAR.V) {
          const Q = root.HockeyAI.path({ x: pk.x, y: pk.y, vx: (tx - x) / D * v * d, vy: l / D * v * d, dump: kill ? 3 : true }, 60); let ok = 1, out = -1, bad = false;
          for (let i = 1; i < Q.length && out < 0; i++) { const qx = Q[i][0] * d, qy = Q[i][1] * d; if (qy > -22) out = i; if (Math.abs(qx) < 4 && qy < -82 && qy > -93) bad = true; if (qx * sgn(x) < (Math.abs(x) > 12 ? 9 : -2) && qx * sgn(x) > -12 && qy > -89 && qy < -62) ok *= 0.75; }
          if (bad) continue;
          for (const o of O.sk) { if (o.fell) continue; let p = 0; for (let i = 0; i < (out < 0 ? Q.length : out + 2) && i < Q.length - 1; i++) { // where each of them will be when it comes by
              const t = i * 0.1, m = Math.min(t, 0.6), [q, e] = segNear(Q[i][0], Q[i][1], Q[i + 1][0], Q[i + 1][1], o.x + o.vx * m, o.y + o.vy * m), r = 1.6 + Math.min(t, 1) * 3, wall = board(Q[i][0], Q[i][1]).d < 3 && board(o.x, o.y).d < 8 ? 0.45 : 0, flies = up && t > 0.05 && t < 0.7;
              p = Math.max(p, (flies ? 0.6 : 0.85) * clamp((r + 0.8 - e) / 1.6, 0, 1), e < 5 ? wall : 0, flies ? 0 : 0.4 * clamp((r + 2.4 - e) / 1.6, 0, 1)); }
            ok *= 1 - p; }
          const end = Q[Q.length - 1][1] * d, w = (out < 0 ? ok * 0.1 - 2 : ok - out * 0.008) /* one that does not get out is only for when there is no other */ - (iced && end > 84 ? CLEAR.ICED : 0); if (w > bv) { bv = w; best = { s, tx, ty, v, D }; }
        }
      }
    }
    if (!best) best = { s: sgn(x || 1), tx: sgn(x || 1) * 44.5, ty: y + 1, v: CLEAR.V[0], D: Math.max(1, 44.5 - Math.abs(x)) };
    const a = this.gauss() * (CLEAR.OFF + CLEAR.HASTE * h) * (2.05 - c.a.pass), n = cos(a), o = sin(a), dx = best.tx - x, dy = best.ty - y, t = Math.max(0.12, best.D / best.v * clamp((42.3 - x * best.s) / (44.5 - x * best.s), 0, 1)); // until it meets the glass
    return { at: [x + dx * n - dy * o, y + dx * o + dy * n], v: best.v * (0.97 + this.rand() * 0.06), vz: up ? Math.min(Math.abs(dx) / best.D * best.v < 18 ? 16 /* along the boards rather than into them: they do not slow its climb */ : 24, CLEAR.GLASS / t + G.fall / 2 * t) : this.rand() * 4, side: best.s, kill, clear: true, firm: true, off: a, rash: rash || 0 };
  }
  hurried(c) { let near = 99; for (const q of this.teams[1 - c.team].sk) if (!q.fell) near = Math.min(near, hyp(q.x - c.x, q.y - c.y)); return clamp(1.3 - near / 9, 0, 1); } // 0 with time, 1 with a man on top of him
  // Out of the own zone to the spot that was tapped: through a gap it gets out. As firm as it can be without icing
  aimed(c, pt) {
    const pk = this.puck, d = c.T.dir, y = pk.y * d, py = pt[1] * d; if (c.pos === 'G' || y > -25 || py < Math.max(y + 12, -45)) { this.pass(c, null, pt); return; }
    const D = hyp(pt[0] - pk.x, pt[1] - pk.y) || 1, go = (78 - y) * D / (py - y), slide = v => v / G.drag - G.friction / (G.drag * G.drag) * log(1 + G.drag * v / G.friction); let lo = 46, hi = 68; if (this.up(c.T) < 0) lo = 68; else for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (slide(m) < go) lo = m; else hi = m; } // a man short nothing is icing
    const a = this.gauss() * (0.01 + 0.06 * this.hurried(c)) * (2.05 - c.a.pass), n = cos(a), o = sin(a), dx = pt[0] - pk.x, dy = pt[1] - pk.y; this.pass(c, null, [pk.x + dx * n - dy * o, pk.y + dx * o + dy * n], lo);
  }
  // which way, and how hard: { at, v, clear }. For a tap
  way(c, far, soft) {
    const pk = this.puck, T = c.T, O = this.teams[1 - T.id], d = T.dir, y = c.y * d, x = c.x * d, short = this.up(T) < 0, AI = root.HockeyAI, clear = pk.y * d < 0.3 && !short; let best = null, bv = -1e9;
    const C = clear ? [[42, y + 26], [-42, y + 26], [42, y + 44], [-42, y + 44], [x * 0.6, 40]] : [[41.5, 58], [-41.5, 58], [40.5, 74], [-40.5, 74], [35, 92], [-35, 92], [22, 99], [-22, 99], ...(short ? [] : [[41.5, 42], [-41.5, 42]])];
    for (const [ax, ay] of C) for (const v of clear ? [34, 42, 52] : short ? [84] : [46, 54, 62, 73, 84]) {
      if (caged(pk.x, pk.y, ax * d, ay * d)) continue; // not through his own net
      const D = hyp(ax - x, ay - y) || 1, P = AI.path({ x: pk.x, y: pk.y, vx: (ax * d - pk.x) / D * v, vy: (ay * d - pk.y) / D * v, dump: true }); let ok = true, deep = false; const L = hyp(P[1][0] - pk.x, P[1][1] - pk.y); if (!L) continue;
      for (const [px, py] of P) { const l = py * d; if (l > 32) deep = true; if (Math.abs(px) < 7 && l > 82 && l < 93) ok = false; if (!clear && deep && l < 27) ok = false; if (clear && l > 84) ok = false; } if (!ok) continue;
      let us = 9, them = 9, at = 0; let slow = 0; for (let i = 1; i < P.length && i < 24; i++) if (P[i][2] < 16) slow++; // a puck that dies in the corner is easy for them
      for (const q of T.sk) { const r = AI.reach(q, P); const t = r[0] + (q === c ? 0.35 : 0); if (t < us) { us = t; at = r[2] * d; } } for (const q of O.sk) them = Math.min(them, AI.reach(q, P)[0]);
      const more = (clear ? clamp(at, -60, 30) * 0.01 : clamp(at - 40, -20, 50) * (short ? 0.012 : 0.006)) - slow * 0.07 + this.rand() * (clear || short ? 0.25 : 0.15); let w = them - us + more; if (w <= bv) continue;
      if (!clear && !short) { if (this.fetch(O.g, P)) w = Math.min(w, more - FETCHED); /* their goalie would come out and stop it behind his net */ w -= (1 - AI.lane(this, T, pk.x, pk.y, P[4][0], P[4][1], v)) * BLOCKED; }
      if (w > bv) { bv = w; best = [ax, ay, v]; }
    }
    best = best || (clear ? [sgn(x || 1) * 42, Math.min(30, y + 44), 40] : [sgn(x || 1) * 40.5, 74, 70]);
    // a clear with a man on top of him is hurried: it can come off the stick far too hard and go all the way down
    if (clear && !soft) { let near = 99; for (const q of O.sk) near = Math.min(near, hyp(q.x - c.x, q.y - c.y)); if (far || this.rand() < 0.5 * clamp(1.25 - near / 10, 0, 1) * (2.05 - c.a.pass)) best = [sgn(x || 1) * (16 + this.rand() * 25), 62, 80 + this.rand() * 12]; }
    return { at: [best[0], best[1]], v: best[2], clear };
  }
  // Off a slap shot: hard, off the ice and straight up it, over the sticks. He only looks for the biggest gap a few degrees to either side, and past centre keeps it away from their goalie. Only a body
  // in the way stops it (pickups). From the own half that is icing, unless his team is a man short. Their net empty: at the net, and the further away the more often it misses
  blast(c) {
    const AI = root.HockeyAI, pk = this.puck, T = c.T, O = this.teams[1 - T.id], d = T.dir, x = pk.x * d, y = pk.y * d, own = y < 0.3 && this.up(T) >= 0, net = (l, m) => [0, 0.8].some(q => caged(pk.x - sgn(pk.x) * q, pk.y, (l - sgn(x) * q) * d, m * d)); /* with some room beside the post */ if (O.out && y < 80) { const D = hyp(x, 89 - y); if (!net(0, 60)) return { at: [this.gauss() * 0.052 * (2.05 - c.a.shot) * D, 89], v: 106, vz: 9, clear: own }; }
    let best = null, bv = -1e9; for (const g of y > 0 ? [0, -4, 4, -8, 8, -12, 12, -16, 16, -20, 20] : [0, -4, 4, -8, 8, -12, 12, -15, 15]) {
      const k = sin(g * Math.PI / 180) / cos(g * Math.PI / 180), at = l => x + k * (l - y), ex = at(98); if (net(at(y + 30), y + 30)) continue; const x89 = Math.abs(at(89));
      let w = -Math.abs(g) * 0.03 - Math.max(0, Math.abs(ex) - 36) * 0.05 - (y > 0 ? Math.max(0, 31 - x89) * 0.08 : Math.max(0, 21 - x89) * 0.035); /* their goalie would play it, and wave off the icing */ for (const q of O.sk) { const l = q.y * d - y; if (l < 3 || l > 75) continue; const t = l / 95, gap = Math.abs(q.x * d + q.vx * d * t - at(q.y * d + q.vy * d * t)); if (gap < 4) w -= (4 - gap) * 0.24; }
      if (w > bv) { bv = w; best = [at(98), 98]; }
    }
    return best && { at: best, v: (y > 0 ? 108 : 104) + this.rand() * 6, vz: 13 + this.rand() * 2.5, clear: own };
  }
  // A person's clear or dump. A tapped dump goes at once, a tapped clear after the moment clearOut() takes. If the finger is still down he winds up, and lifting it soon sends the puck like a tap does (lift). Held on, it
  // becomes a slap shot up the ice, as long as nobody is close
  toss(c) {
    const T = c.T;
    if (!T.person || !T.held || c.wind > 0 || this.crowded(c, ROOM)) { this.dumpIn(c); return; }
    if (c.y * T.dir < -25) { this.clearOut(c); return; } c.deke = 0; c.fling = { at: null }; this.windUp(c, 'snap', atan2(60 * T.dir - c.y, -c.x * 0.2));
  }
  letFly(c) { c.fling = null; c.wind = 0; if (this.teams[1 - c.team].out && c.y * c.T.dir >= -8) this.shoot(c, 0, false, 0); else this.send(c, c.y * c.T.dir < -25 ? this.outlet(c, false, 0, 0) : this.way(c)); } // let go early: as if tapped
  hurl(c) { const W = this.blast(c), d = c.T.dir; if (!W) { this.letFly(c); return; } /* behind his own net */ c.deke = 0; c.fling = W; this.windUp(c, 'slap', atan2(W.at[1] * d - c.y, W.at[0] * d - c.x)); }
  crowded(c, r = 6.5) { return this.teams[1 - c.team].sk.some(o => !o.fell && hyp(o.x - c.x, o.y - c.y) <= r); }
  flung(c) { // the wind-up is over
    if (c.clip && c.clip.k === 'slap') { const W = this.blast(c); c.fling = null; if (W) this.send(c, W, true); else this.letFly(c); return; } // worked out again: he has skated on, over centre or round the net
    if (c.fling.out && (c.fling.tap || !c.T.held || this.crowded(c, 5.5))) { const F = c.fling; if (!this.robbed(c, F.rash)) this.send(c, this.outlet(c, F.far, F.side, F.rash)); return; }
    if (!c.T.held || this.crowded(c, 5.5)) { this.letFly(c); return; }
    if (c.y * c.T.dir > 24.5) { c.fling = null; this.shoot(c, 0, false, 0); return; } // over their line in the meantime: then it is a shot
    this.hurl(c);
  }

  runQueue() { for (const T of this.teams) if (T.queue) this.runTap(T); }
  runTap(T) {
    const q = T.queue; if (q.until < this.t) { T.queue = null; return; }
    const c = this.puck.c; if (!c || c.team !== T.id) return;
    if (q.k === 'pass' && q.to === c || q.k === 'shoot' && c.pos === 'G') { T.queue = null; return; }
    if (this.early(c, q)) return;
    T.queue = null; this.exec(c, q, c.oneHit && this.t - c.gotT < 0.12); if (q.then && this.puck.pass && this.puck.pass.to === q.to) T.queue = { k: 'shoot', aim: 0, until: this.t + 1.5 };
  }
}

function segNear(x0, y0, x1, y1, px, py) { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1e-9, q = clamp(((px - x0) * dx + (py - y0) * dy) / l, 0, 1); return [q, hyp(x0 + dx * q - px, y0 + dy * q - py)]; }
function segBox(x0, y0, x1, y1, bx, by0, by1) {
  let t0 = 0, t1 = 1; const dx = x1 - x0, dy = y1 - y0;
  for (const [p, q] of [[-dx, x0 + bx], [dx, bx - x0], [-dy, y0 - by0], [dy, by1 - y0]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return false; } else { const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } } }
  return true;
}

root.Hockey = { REAL, maths: { sin, cos, atan2, exp, log, pow, hyp }, DUEL, PICK, IRON, TIRED, THIN, weary, heavy, bounce, caged, Match, RINK, G, BODY, CLIPS, AT, clipAt, guarding, parts, sprawl, LATE, PEER, SAVE, passes, board, clamp, lerp, hyp, sgn, angDiff, segNear, POS };
})(typeof window !== 'undefined' ? window : globalThis);
