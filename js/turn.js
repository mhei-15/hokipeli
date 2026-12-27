// The match as the person of team 1 sees it, when two people play each other. Both phones work out the same match, in which team 1 attacks down. On the phone of
// team 1 it is turned half round and the teams change places while it is looked at, so there too the person's team is number 0 and attacks up, and
// pictures, sounds, taps and screens need not know (only the benches, which the picture then has on the right, see View.men). Works for every way of drawing. The phone of team 0, and any game against the computer, is left alone.
// main.js keeps the match turned all the time and turns it back only to step it or to pass on a tap: two phones must never step or compare (sum) a turned one.
(function (root) {
'use strict';
const undo = new WeakMap(), alone = new WeakMap(), HALF = Math.PI;

const Turn = {
  // Has it been turned?
  is(M) { return undo.has(M); },
  // What it was is noted down and put back by off(), because an angle does not come back exactly by turning it twice
  on(M) {
    if (M.user !== 1 || undo.has(M)) return; const old = [], put = (o, k, v) => { old.push(o, k, o[k]); o[k] = v; };
    const flip = (o, ...K) => { for (const k of K) if (typeof o[k] === 'number') put(o, k, -o[k]); }, spin = (o, ...K) => { for (const k of K) if (typeof o[k] === 'number') put(o, k, o[k] > 0 ? o[k] - HALF : o[k] + HALF); }, swap = (o, k) => { if (o[k] === 0 || o[k] === 1) put(o, k, 1 - o[k]); }; // -1 is nobody and stays
    const spot = (o, k) => { if (o[k]) put(o, k, o[k].map((v, i) => i < 2 ? -v : v)); };
    for (const p of new Set([...M.teams.flatMap(T => [...T.all, T.g]), ...M.players])) {
      flip(p, 'x', 'y', 'vx', 'vy', 'tx', 'ty', 'wx', 'wy', 'ax', 'ay', 'post', 'slideX'); spin(p, 'face', 'hip'); spot(p, 'look'); swap(p, 'team');
      if (p.clip) { flip(p.clip, 'x', 'y'); spin(p.clip, 'a'); } if (p.fell) spin(p.fell, 'a', 'h'); if (p.one) { flip(p.one, 'cx', 'cy', 'ox', 'oy'); spin(p.one, 'a'); }
    }
    // a breakaway, also when it is over: the camera is still on its way back from it
    if (M.solo) alone.set(M, M.solo); const s = alone.get(M); if (s) { flip(s, 'e', 'lane'); if (s.aim) put(s, 'aim', [-s.aim[0], s.aim[1]]); }
    const pk = M.puck; flip(pk, 'x', 'y', 'vx', 'vy'); if (pk.from) { const [x, y, t] = pk.from; put(pk, 'from', [-x, -y, 1 - t]); }
    spot(M, 'fo'); spot(M, 'next'); if (M.faceoff) { const D = M.faceoff; for (const q of D.q) if (q) spin(q, 'a'); put(D, 'q', [D.q[1], D.q[0]]); swap(D, 'won'); } for (const k of ['offender', 'scored', 'ctl', 'wins']) swap(M, k); if (M.ic) swap(M.ic, 'team');
    for (const e of M.ev) { flip(e, 'x', 'y'); swap(e, 'team'); if (e.k === 'hit') spin(e, 'a'); }
    for (const T of M.teams) { put(T, 'dir', -T.dir); swap(T, 'id'); } put(M, 'teams', [M.teams[1], M.teams[0]]); put(M, 'user', 0); undo.set(M, old);
  },
  off(M) { const old = undo.get(M); if (!old) return; undo.delete(M); for (let i = old.length - 3; i >= 0; i -= 3) old[i][old[i + 1]] = old[i + 2]; },
  // A tap as the match wants it: f and its arguments a, as they are on this phone's screen
  tap(M, f, a) { return !undo.has(M) ? a : f === 'tapPass' ? [-a[0], -a[1], ...a.slice(2)] : f === 'flick' ? [a[0] > 0 ? a[0] - HALF : a[0] + HALF, ...a.slice(1)] : f === 'tapShoot' || f === 'swipe' ? [-a[0] || 0, ...a.slice(1)] : f === 'fire' || f === 'cut' ? [-a[0], ...a.slice(1)] : a; },
  // and what came of it, for the ring on the ice. Not changed in place: it may be what is waiting in the queue
  spot(M, r) { return r && r.pt && undo.has(M) ? Object.assign({}, r, { pt: r.pt.map(v => -v) }) : r; }
};
root.HockeyTurn = Turn;
})(typeof window !== 'undefined' ? window : globalThis);
