// A side picked with a swipe for a clear or a dump (sway in engine.js): is it worth looking which one is open? Situations from games of an ordinary person's bot, each tried out in copies of the match.
const fs = require('fs'), path = require('path'), JS = path.join(process.env.GAME || path.join(__dirname, '..'), 'js');
const [WHAT, ...A] = process.argv.slice(2), show = R => { for (const k of Object.keys(R).sort()) { const r = R[k], q = r[0] || 1; console.log(k.padEnd(64), String(Math.round(r[0])).padStart(6), ...r.slice(1).map(v => (100 * v / q).toFixed(1).padStart(6) + '%')); } };
if (WHAT === 'sum') { const R = {}; for (const f of A) { const z = JSON.parse(fs.readFileSync(f, 'utf8').trim().split('\n').pop()); for (const k in z) { R[k] = R[k] || z[k].map(() => 0); z[k].forEach((v, i) => R[k][i] += v); } } show(R); process.exit(); }
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require(path.join(JS, f + '.js'));
const H = Hockey, AI = HockeyAI, hyp = Math.hypot, dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647, TRIES = +process.env.TRIES || 3, EYE = 0.25; // EYE: how old the picture is that somebody goes by, in seconds
if (process.env.ASIDE) Object.assign(H.ASIDE, JSON.parse(process.env.ASIDE));
// What somebody sees at a glance: the same with everybody 4 ft off (one sigma) from where he is, and nobody on the move. Gives -1 or 1
const eye = (M, g) => { const C = M.copy(); for (const p of C.players) if (p !== C.puck.c) { p.x += g() * 4; p.y += g() * 4; p.vx = p.vy = 0; } return C.aside(C.puck.c) > 0 ? 1 : -1; };
// how much more open the right side is than the left one, as the engine reckons it
const open = M => M.aside(M.puck.c);
function games(N, S0, LV, SHORT) { const till = Date.now() + 1000 * (+process.env.SECS || 1e6), FULL = !!process.env.FULL, ONLY = process.env.ONLY;
  const R = {}, add = (k, n, ...v) => { const r = R[k] = R[k] || [0, ...v.map(() => 0)]; r[0] += n; v.forEach((x, i) => r[i + 1] += x); };
  for (let g = 0; g < N && Date.now() < till; g++) {
    const r = dice((S0 + g) * 7919), M = new H.Match({ teams: g % 2 ? HockeyTeams : [HockeyTeams[1], HockeyTeams[0]], seed: S0 + g, user: 0, level: LV }), T = M.teams[0]; let w = null, nx = 0, look = 0, seen = null; const g4 = () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(6.2832 * r());
    if (SHORT) { T.box = [{ a: T.def.lines[2][0], kind: '', t: 1e6 }]; M.setupFaceoff(22, -69); }
    // [out or won, icing, their goalie]. L: what the finger does, [when, what]
    const trial = (own, L) => { let got = 0, ice = 0, gk = 0, went = 0; for (let i = 0; i < TRIES; i++) { const C = M.copy(), t0 = C.t, d = L.slice(); C.rs = (C.rs + 7717 * (i + 1)) >>> 0; C.tapShoot(0, 0, true); let sent = 0, end = 0;
        while (!end && C.t < t0 + 8) { while (d.length && C.t - t0 >= d[0][0]) d.shift()[1](C); C.step(1 / 120); for (const e of C.ev) { if (e.k === 'dump') sent = C.t; if (e.k === 'whistle') { end = 1; if (e.why === 'icing' && C.offender === 0) ice++; } } C.ev.length = 0; const pk = C.puck, c = pk.c; if (sent) went++, sent = sent < 0 ? sent : -sent;
          if (own) { if (pk.y > -24.5) { got++; end = 1; const q = C.t; while (C.t < q + 4 && C.state === 'play' && !C.puck.c) { C.step(1 / 120); for (const e of C.ev) if (e.k === 'whistle' && e.why === 'icing' && C.offender === 0) ice++; C.ev.length = 0; } } else if (c && c.team === 1) end = 1; else if (c && c.wind <= 0 && C.t > t0 + 1.1) end = 1; }
          else if (c && (sent || c.team === 1) && C.t > t0 + .2 && c.wind <= 0) { end = 1; if (!c.team) got++; else if (c.pos === 'G') gk++; } } } return [got, ice, gk]; };
    while (Date.now() < till && M.state !== 'over' && M.period < 4 && !(SHORT && M.t > 150)) {
      M.step(1 / 120); M.ev.length = 0; if (SHORT) { if (!T.box[0]) break; T.box[0].t = 1e6; } const c = M.puck.c, pk = M.puck; if (ONLY && ONLY !== 'clear' && M.state === 'play' && (pk.y > 32 || pk.y < -45)) { M.setupFaceoff(r() < .5 ? 22 : -22, r() < .5 ? 20 : -20); w = seen = null; continue; } // only the middle: back there at once
      if (M.state !== 'play' || !c || c.team || c.wind > 0 || c.pos === 'G') { if (!c || c.team || M.state !== 'play') w = seen = null; continue; } if (w !== c) { w = c; seen = null; nx = M.t + .45 + r() * .5; } if (M.t < nx) continue; nx = M.t + .3;
      const near = Math.min(...M.teams[1].sk.map(o => hyp(o.x - c.x, o.y - c.y))), own = c.y < -27, chip = c.y > -23 && c.y < -2, mid = (c.y > 2 && c.y < 23 || chip) && M.teams[1].sk.some(o => o.y > c.y && hyp(o.x - c.x, o.y - c.y) < 25);
      if ((own && ONLY !== 'dump' || mid && ONLY !== 'clear' && (!ONLY || ONLY === (chip ? 'chip' : 'dump'))) && M.t > look) { if (!seen || seen.own !== own) { seen = { own, open: open(M), eye: eye(M, g4) }; nx = M.t + EYE; continue; } look = M.t + (own ? 1.5 : 0.3); const was = seen; seen = null; const kind = (SHORT ? 'short ' : '') + (own ? 'clear' : chip ? 'chip' : 'dump'), tight = near < 8 ? 'man on him' : 'room', n = TRIES, P = {};
        const say = (k, v) => { add(kind + ', all | ' + k, n, ...v); add(kind + ', ' + tight + ' | ' + k, n, ...v); }, sw = s => C => C.swipe(s, 0, false), back = C => C.swipe(0, 0, true), lift = C => C.lift();
        P.tap = trial(own, [[.08, lift]]); say('1 tap', P.tap); if (FULL) say('2 held', trial(own, []));
        const S = [-1, 1].map(s => trial(own, [[.09, sw(s)]])), B = FULL && [-1, 1].map(s => trial(own, [[.08, back], [.25, sw(s)]])), avg = X => X[0].map((v, i) => (v + X[1][i]) / 2);
        say('3 swipe at random', avg(S)); if (B) say('4 pulled back, at random', avg(B)); 
        const o = was.open > 0 ? 1 : 0, how = Math.abs(was.open) > .35 ? ', by far' : ', by a little', both = (k, o) => { say(k + ': swipe there', S[o]); say(k + ': tap', P.tap); say(k + ': swipe at the other', S[1 - o]); if (B) { say(k + ': pulled back, there', B[o]); say(k + ': pulled back, the other', B[1 - o]); } }; const wide = Math.sign(pk.x) > 0 ? 1 : 0; add(kind + ' | 7 the open side is the far one', 1, o !== wide ? 1 : 0); say('8 swipe, near boards', S[wide]); say('9 swipe, far boards', S[1 - wide]); say(`9 near ${o === wide ? 'and' : 'but not'} open: swipe near`, S[wide]); say(`9 near ${o === wide ? 'and' : 'but not'} open: swipe far`, S[1 - wide]); say(`9 near ${o === wide ? 'and' : 'but not'} open: tap`, P.tap); both('5 open side', o); both('5 open side' + how, o);
        { both('6 open to the eye', was.eye > 0 ? 1 : 0); add(kind + ' | 7 the eye sees the side that is open', 1, was.eye > 0 === o > 0 ? 1 : 0); }
        if (own ? r() < .5 : r() < .4) { M.tapShoot(0); M.lift(); nx = M.t + 1; continue; } }
      let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = AI.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * .022 + r() * .5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } } const d = hyp(c.x, 89 - c.y);
      if (c.y > 30 && c.y < 86 && d < 42 && r() < (d < 30 ? .65 : .3)) { M.tapShoot(0); M.lift(); } else if (r() < .6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && r() < .35) { M.tapShoot(0); M.lift(); } }
    }
  }
  return R;
}
if (WHAT === 'games') { const R = games(+A[0] || 4, +A[1] || 1, A[2] === undefined ? 1 : +A[2], A[3] === 'pk'); process.env.RAW ? console.log(JSON.stringify(R)) : show(R); }
