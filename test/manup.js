// Power plays, one after another, each as in a game: a faceoff in their zone, a man in the box for as long as usual, whatever happens in between, until he is out and the attack is over. What a team does with the puck in there
// node test/manup.js <power plays> <first seed> [level|ai] [men in the box]. ai: two computers at full strength. With a level the computer has the power play and an ordinary person's bot kills it; YOU=1 in front: the other way round
// GAME=<folder>: another copy of the game. RAW=1 in front: as JSON, and node test/manup.js sum <files> adds up runs made side by side. SHOW=1: every pass and shot in there
const fs = require('fs'), W = process.argv, N = +W[2] || 100, S0 = +(W[3] || 1), L = W[4] || 'ai', AI = L === 'ai', BOX = +(W[5] || 1), YOU = !!process.env.YOU, R = {}, A = {}, hyp = Math.hypot;
const add = (k, v = 1) => R[k] = (R[k] || 0) + v, put = (k, v) => (A[k] = A[k] || []).push(Math.round(v * 100) / 100);
if (W[2] === 'sum') { let n = 0; for (const f of W.slice(3)) { const z = JSON.parse(fs.readFileSync(f, 'utf8').trim().split('\n').pop()); n += z.N; for (const k in z.R) add(k, z.R[k]); for (const k in z.A) A[k] = (A[k] || []).concat(z.A[k]); } show(n); process.exit(); }
const D = (process.env.GAME || __dirname + '/..') + '/js/'; for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require(require('path').resolve(D + f + '.js')); const H = Hockey;
let sd = S0 * 7919; const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
for (let g = 0; g < N;) {
  const up = AI ? g / 6 % 2 | 0 : YOU ? 0 : 1, M = new H.Match({ teams: HockeyTeams, seed: S0 * 1000 + g, user: AI ? -1 : 0, level: AI ? undefined : +L, solos: false, fouls: 0, auto: true });
  for (let k = 0; k < 6 && g < N; k++, g++) one(M, M.teams[up], M.teams[1 - up], k);
}
function one(M, T, O, k) {
  M.clock = 1e5; M.period = 2; M.phase = undefined; const Ls = O.def.lines, Ds = O.def.pairs; O.box = [Ls[Ls.length - 1][0], Ds[Ds.length - 1][1]].slice(0, BOX).map(a => ({ a, kind: '', t: M.minor })); for (const S of M.teams) { S.score = 0; for (const p of S.all) p.shT = 0; } M.why = ''; M.offender = -1;
  M.ev.length = 0; M.setupFaceoff((k % 2 ? 1 : -1) * 22, 69 * T.dir); add('power plays'); const pk = M.puck, d = T.dir; let n = 0, stay = null, Lp = null, over = 0, who = null, nx = 0, shots = 0, dead = false, tz = 0;
  const end = how => { if (!stay) return; const s = stay; stay = null; put('stay: seconds', M.t - s.t); put('stay: passes', s.p); add('stays'); add('stay ends: ' + how); if (M.t - s.t > 5) add('stays over 5 s'); if (M.t - s.t > 10) add('stays over 10 s'); };
  while (n++ < 120 * 90) {
    M.step(1 / 120); const c = pk.c;
    for (const e of M.ev) {
      if (e.k === 'release') over = M.t;
      if (e.k === 'pass' && e.p.T === T && e.p.pos !== 'G' && pk.pass && pk.pass.to) { const P = pk.pass, x = e.p.x * d, y = e.p.y * d, v = hyp(pk.vx, pk.vy) || 1, tx = pk.x * d + pk.vx * d / v * P.len, ty = pk.y * d + pk.vy * d / v * P.len; Lp = { t: M.t, x, y, tx, ty, by: e.p, to: P.to };
        if (y > 25 && ty > 25) { Lp.in = 1; if (stay) stay.p++; add('passes in there'); Lp.k = x * tx < 0 && Math.abs(tx - x) > 24 && y < 82 && ty < 82 && y > 45 && ty > 45 ? 'seam' : ty > 68 && Math.abs(tx) < 16 && Math.abs(tx) > 3 && x * tx < 0 ? 'back door' : ty > 60 && Math.abs(tx) < 13 ? 'into the slot' : ty < 48 ? 'to the point' : y < 48 ? 'from the point' : 'other'; add('  ' + Lp.k); if (process.env.SHOW) console.log(M.t.toFixed(1), e.p.pos, e.p.spot, x.toFixed(0), y.toFixed(0), '->', P.to.pos, P.to.spot, tx.toFixed(0), ty.toFixed(0), Lp.k, 'held', (M.t - e.p.gotT).toFixed(2)); } }
      if (e.k === 'shot' && e.p.T !== T) add('shots by the men short');
      if (e.k === 'shot' && e.p.T === T && e.p.y * d > 25) { const x = e.p.x * d, y = e.p.y * d, l = hyp(x, 89 - y), Q = Lp && Lp.in && M.t - Lp.t < 2 ? Lp : null; shots++; if (stay) stay.s = M.t; add('shots'); put('shot distance', l); put('shot: chance reckoned', HockeyAI.xg(x, y)); if (e.one) add('one-timers'); if (l < 28 && Math.abs(x) < 16) add('shots from the slot'); else if (y < 48) add('shots from the point'); else add('shots from the sides'); if (Q && (Q.k === 'seam' || Q.k === 'back door')) add('shots after a ' + Q.k + ' pass'); if (stay) { put('passes before a shot', stay.p); if (stay.p >= 3) add('shots after three passes or more'); } if (process.env.SHOW) console.log(M.t.toFixed(1), 'SHOT', e.p.pos, x.toFixed(0), y.toFixed(0), e.one ? 'one-timer' : '', 'passes', stay ? stay.p : '-'); M.lastQ = Q && Q.k; M.lastOne = e.one; M.lastK = (y < 48 ? 'point' : l < 28 && Math.abs(x) < 16 ? 'slot' : 'side') + (e.one ? ', first time' : '') + (M.lastQ === 'seam' || M.lastQ === 'back door' ? ', off a pass across' : ''); add('tried: ' + M.lastK); }
      if (e.k === 'save' && process.env.SHOW) console.log('  save'); if (e.k === 'block') add('blocked');
      if (e.k === 'goal') { if (e.team === T.id) { add(over ? 'goals just after' : 'goals'); add('  goals ' + (M.lastOne ? 'by one-timer' : 'other')); if (M.lastQ) add('  goals off a pass ' + M.lastQ); add('scored: ' + M.lastK); } else add('goals against'); dead = true; if (process.env.SHOW) console.log('  GOAL', e.team === T.id); }
    }
    M.ev.length = 0; if (dead) { end('a goal'); break; }
    if (M.state !== 'play') { end(stay && stay.s && M.t - stay.s < 2.5 ? 'after a shot' : 'whistle'); who = null; if (over && M.state !== 'play') break; continue; }
    if (!AI && c && c.team === 0 && c.wind <= 0) { const T = M.teams[0]; if (who !== c) { who = c; nx = M.t + .45 + rnd() * .5; } if (M.t >= nx) { nx = M.t + .3; const l = hyp(c.x, 89 - c.y); let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = HockeyAI.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * .022 + rnd() * .5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } } if (!YOU && c.y < 0 && c.pos !== 'G') M.tapShoot(0); else if (c.y > 30 && c.y < 86 && l < 42 && rnd() < (l < 30 ? .65 : .3)) M.tapShoot(rnd() < .5 ? 0 : rnd() < .5 ? -1 : 1); else if (rnd() < .6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && rnd() < .35) M.tapShoot(0); } } } else if (!c || c.team !== 0) who = null;
    const py = pk.y * d; if (n % 12 === 0) { if (!over) { add('t'); if (T.has && py > 25) add('t in there'); } }
    if (c && c.T === T && py > 25 && !stay) stay = { t: M.t, p: 0, s: 0 }; else if (stay && (py < 20 || c && c.T !== T)) end(stay.s && M.t - stay.s < 2.5 ? 'after a shot' : py < 20 ? 'puck out' : Lp && M.t - Lp.t < 1.6 ? 'a pass lost: ' + Lp.k : 'taken off the carrier');
    if (over && !pk.shot && (py < 25 || c && c.T !== T || M.t > over + 6)) { end('time'); break; }
  }
  put('shots in one', shots);
}
if (process.env.RAW) console.log(JSON.stringify({ N, R, A })); else show(N);
function show(n) {
  const q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a[Math.floor(a.length * p)]; }; console.log(`${n} power plays. Per power play, t in tenths of a second; then quarter / half / nine tenths, mean`);
  for (const k of Object.keys(R).filter(k => k.startsWith('tried: ')).sort()) { const w = k.slice(7), g = R['scored: ' + w] || 0; console.log('  shots: ' + w.padEnd(41) + (R[k] / n).toFixed(3).padStart(9) + `  ${(100 * g / R[k]).toFixed(0)}% go in (${R[k]})`); }
  for (const k of Object.keys(R).filter(k => !/^(tried|scored): /.test(k)).sort((a, b) => a.trim() < b.trim() ? -1 : 1)) console.log('  ' + k.padEnd(48) + (R[k] / n).toFixed(3).padStart(9)); for (const k of Object.keys(A).sort()) console.log('  ' + k.padEnd(40) + ` ${A[k].length}: ${q(A[k], .25)} / ${q(A[k], .5)} / ${q(A[k], .9)}, ${(A[k].reduce((s, v) => s + v, 0) / A[k].length).toFixed(2)}`);
}
