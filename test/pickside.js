// A side picked with a swipe for a clear or a dump (sway in engine.js): is it worth looking which one is open? Situations from games of an ordinary person's bot, each tried out in copies of the match.
const fs = require('fs'), path = require('path'), JS = path.join(process.env.GAME || path.join(__dirname, '..'), 'js');
const [WHAT, ...A] = process.argv.slice(2), show = R => { for (const k of Object.keys(R).sort()) { const r = R[k], q = r[0] || 1; console.log(k.padEnd(64), String(Math.round(r[0])).padStart(6), ...r.slice(1).map(v => (100 * v / q).toFixed(1).padStart(6) + '%')); } };
if (WHAT === 'sum') { const R = {}; for (const f of A) { const z = JSON.parse(fs.readFileSync(f, 'utf8').trim().split('\n').pop()); for (const k in z) { R[k] = R[k] || z[k].map(() => 0); z[k].forEach((v, i) => R[k][i] += v); } } show(R); process.exit(); }
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require(path.join(JS, f + '.js'));
const H = Hockey, AI = HockeyAI, hyp = Math.hypot, dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647, TRIES = +process.env.TRIES || 4;
if (process.env.ASIDE) Object.assign(H.ASIDE, JSON.parse(process.env.ASIDE));
// what a person sees at a glance: how many of theirs are on that side ahead of the puck, near ones counting more
function crowd(M, s) { const pk = M.puck; let n = 0; for (const o of M.teams[1].sk) { if (o.y < pk.y - 4 || o.y > pk.y + 60 || o.x * s < 4) continue; n += 1 - Math.min(1, Math.max(0, o.y - pk.y) / 80); } return n; }
function games(N, S0, LV, SHORT) {
  const R = {}, add = (k, n, ...v) => { const r = R[k] = R[k] || [0, ...v.map(() => 0)]; r[0] += n; v.forEach((x, i) => r[i + 1] += x); };
  for (let g = 0; g < N; g++) {
    const r = dice((S0 + g) * 7919), M = new H.Match({ teams: g % 2 ? HockeyTeams : [HockeyTeams[1], HockeyTeams[0]], seed: S0 + g, user: 0, level: LV }), T = M.teams[0], past = []; let w = null, nx = 0, look = 0;
    if (SHORT) { T.box = [{ a: T.def.lines[2][0], kind: '', t: 1e6 }]; M.setupFaceoff(22, -69); }
    // [out or won, icing, their goalie]. L: what the finger does, [when, what]
    const trial = (own, L) => { let got = 0, ice = 0, gk = 0, went = 0; for (let i = 0; i < TRIES; i++) { const C = M.copy(), t0 = C.t, d = L.slice(); C.rs = (C.rs + 7717 * (i + 1)) >>> 0; C.tapShoot(0, 0, true); let sent = 0, end = 0;
        while (!end && C.t < t0 + 8) { while (d.length && C.t - t0 >= d[0][0]) d.shift()[1](C); C.step(1 / 120); for (const e of C.ev) { if (e.k === 'dump') sent = C.t; if (e.k === 'whistle') { end = 1; if (e.why === 'icing' && C.offender === 0) ice++; } } C.ev.length = 0; const pk = C.puck, c = pk.c; if (sent) went++, sent = sent < 0 ? sent : -sent;
          if (own) { if (pk.y > -24.5) { got++; end = 1; const q = C.t; while (C.t < q + 4 && C.state === 'play' && !C.puck.c) { C.step(1 / 120); for (const e of C.ev) if (e.k === 'whistle' && e.why === 'icing' && C.offender === 0) ice++; C.ev.length = 0; } } else if (c && c.team === 1) end = 1; else if (c && c.wind <= 0 && C.t > t0 + 1.1) end = 1; }
          else if (c && (sent || c.team === 1) && C.t > t0 + .2 && c.wind <= 0) { end = 1; if (!c.team) got++; else if (c.pos === 'G') gk++; } } } return [got, ice, gk]; };
    while (M.state !== 'over' && M.period < 4 && !(SHORT && M.t > 150)) {
      M.step(1 / 120); M.ev.length = 0; if (SHORT) { if (!T.box[0]) break; T.box[0].t = 1e6; } const c = M.puck.c, pk = M.puck; past.push([crowd(M, -1), crowd(M, 1)]); if (past.length > 30) past.shift();
      if (M.state !== 'play' || !c || c.team || c.wind > 0 || c.pos === 'G') { if (!c || c.team || M.state !== 'play') w = null; continue; } if (w !== c) { w = c; nx = M.t + .45 + r() * .5; } if (M.t < nx) continue; nx = M.t + .3;
      const near = Math.min(...M.teams[1].sk.map(o => hyp(o.x - c.x, o.y - c.y))), own = c.y < -27, mid = c.y > 2 && c.y < 23 && M.teams[1].sk.some(o => o.y > c.y && hyp(o.x - c.x, o.y - c.y) < 25);
      if ((own || mid) && M.t > look) { look = M.t + 1.5; const kind = (SHORT ? 'short ' : '') + (own ? 'clear' : 'dump'), tight = near < 8 ? 'man on him' : 'room', n = TRIES, W = past[0], P = {};
        const say = (k, v) => { add(kind + ', all | ' + k, n, ...v); add(kind + ', ' + tight + ' | ' + k, n, ...v); }, sw = s => C => C.swipe(s, 0, false), back = C => C.swipe(0, 0, true), lift = C => C.lift();
        P.tap = trial(own, [[.08, lift]]); say('1 tap', P.tap); say('2 held', trial(own, []));
        const S = [-1, 1].map(s => trial(own, [[.09, sw(s)]])), B = [-1, 1].map(s => trial(own, [[.08, back], [.25, sw(s)]])), avg = X => X[0].map((v, i) => (v + X[1][i]) / 2);
        say('3 swipe at random', avg(S)); say('4 pulled back, at random', avg(B)); const wide = Math.sign(pk.x) > 0 ? 1 : 0; say('8 swipe, near boards', S[wide]); say('9 swipe, far boards', S[1 - wide]);
        if (W[0] !== W[1]) { const o = W[0] < W[1] ? 0 : 1; if (Math.abs(W[0] - W[1]) > .8) { say('5 emptier side by eye: swipe', S[o]); say('5 emptier side by eye: tap', P.tap); say('6 fuller side by eye: swipe', S[1 - o]); say('7 emptier side by eye: pulled back', B[o]); say('7 fuller side by eye: pulled back', B[1 - o]); } }
        if (M.aside) { const a = M.aside(c, -1), b = M.aside(c, 1), o = a > b ? 0 : 1, big = Math.abs(a - b) > .25 ? 'clear cut' : 'close'; for (const q of ['', ', ' + big]) { say('a open side' + q + ': swipe', S[o]); say('a open side' + q + ': tap', P.tap); say('b other side' + q + ': swipe', S[1 - o]); say('c open side' + q + ': pulled back', B[o]); say('c other side' + q + ': pulled back', B[1 - o]); } if (W[0] !== W[1]) add(kind + ' | by eye the same side', 1, (W[0] < W[1] ? 0 : 1) === o ? 1 : 0); }
        if (own ? r() < .5 : r() < .4) { M.tapShoot(0); M.lift(); nx = M.t + 1; continue; } }
      let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = AI.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * .022 + r() * .5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } } const d = hyp(c.x, 89 - c.y);
      if (c.y > 30 && c.y < 86 && d < 42 && r() < (d < 30 ? .65 : .3)) { M.tapShoot(0); M.lift(); } else if (r() < .6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && r() < .35) { M.tapShoot(0); M.lift(); } }
    }
  }
  return R;
}
if (WHAT === 'games') { const R = games(+A[0] || 4, +A[1] || 1, A[2] === undefined ? 1 : +A[2], A[3] === 'pk'); process.env.RAW ? console.log(JSON.stringify(R)) : show(R); }
