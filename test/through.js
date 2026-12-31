// Does the puck go in only where the goalie is not, and does he stop it only with something of him that is there? Whole games, and at every goal and every save the way of the puck is laid
// through the goalie as he is drawn at that very moment: the model of the 3D look (View.guard(), Skater3D.keeper() and skin()), in Node. Shots alone with a goalie (solo.js) are left out.
// Usage: through.js <games> <first seed> [level|ai] [ord|eye]. ord: the ordinary person of test/balance.js. rules: both teams on Normal and between two computers, says good or bad
// MODEL=0 in front: only what goes in from where, without the model, four times as fast. SHOW=1 in front: every goal through him and every save with nothing there, RAW=1 and through.js sum <files> add up runs made side by side, GAME=<folder>: another copy of the game
// A goal is through him when the middle of the puck goes into his pads, gloves, body or head; one through his stick is counted by itself. A save has something of him there when any part of him, the stick too, is
// within NEAR feet of the way of the puck (the puck is drawn a quarter of a foot across from its middle). Size: as in a replay from the side (1.38), the largest he is seen close up; from above everybody is drawn larger still (1.75), which is counted by itself
const path = require('path'), fs = require('fs'), W = process.argv, RULES = W[2] === 'rules', MODEL = process.env.MODEL !== '0', D = path.resolve(process.env.GAME || path.join(__dirname, '..'), 'js'); globalThis.window = globalThis;
const NEAR = 0.35, REPLAY = 1.38 * 0.9, ABOVE = 1.75 * 0.9, R = {}, add = (k, v = 1) => R[k] = (R[k] || 0) + v, pc = (a, b) => b ? (a / b * 100).toFixed(1) + '%' : '-', hyp = Math.hypot; let bad = 0;
if (W[2] === 'sum') { for (const f of W.slice(3)) { const z = JSON.parse(fs.readFileSync(f, 'utf8').trim().split('\n').pop()); for (const k in z) add(k, z[k]); } show(); process.exit(); }
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo', 'body', 'render', '3d/model']) require(path.join(D, f + '.js'));
const H = Hockey, S3 = Skater3D, UP = HockeySolo.TALL, V = { guard: HockeyView.prototype.guard }, m = S3.build(0.13, true), n = m.mat.length, pos = m.pos, B = new Float32Array(S3.BONES * 16), P = new Float32Array(n * 3), STICK = Object.fromEntries(['paddle', 'blade', 'shaft'].map(k => [S3.MAT[k], true])), NAME = Object.fromEntries(Object.entries(S3.MAT).map(([k, v]) => [v, k]));
// all the points of him as he is drawn now. He does not move on by being looked at
function pose(g, M, size) {
  const was = [g.dn, g.pz]; S3.skin(S3.keeper(g, M, V.guard(g, M), size, UP), g.x, g.y, size, B); [g.dn, g.pz] = was;
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { let s = 0; for (let j = 0; j < 4; j++) { const w = m.wgt[i * 4 + j]; if (w) { const b = m.bone[i * 4 + j] * 16; s += w / 255 * (B[b + a] * pos[i * 3] + B[b + 4 + a] * pos[i * 3 + 1] + B[b + 8 + a] * pos[i * 3 + 2] + B[b + 12 + a]); } } P[i * 3 + a] = s; }
}
// where the stretch from a to b goes into him or out of him: how far along, and into what
function cuts(a, b) {
  const L = [], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], I = m.idx; for (let i = 0; i < I.length; i += 3) {
    const q = I[i] * 3, r = I[i + 1] * 3, s = I[i + 2] * 3, e = [P[r] - P[q], P[r + 1] - P[q + 1], P[r + 2] - P[q + 2]], f = [P[s] - P[q], P[s + 1] - P[q + 1], P[s + 2] - P[q + 2]], h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2]; if (Math.abs(det) < 1e-9) continue;
    const t = [a[0] - P[q], a[1] - P[q + 1], a[2] - P[q + 2]], u = (t[0] * h[0] + t[1] * h[1] + t[2] * h[2]) / det; if (u < 0 || u > 1) continue; const k = [t[1] * e[2] - t[2] * e[1], t[2] * e[0] - t[0] * e[2], t[0] * e[1] - t[1] * e[0]], v = (d[0] * k[0] + d[1] * k[1] + d[2] * k[2]) / det; if (v < 0 || u + v > 1) continue;
    const w = (f[0] * k[0] + f[1] * k[1] + f[2] * k[2]) / det; if (w >= 0 && w < 1) L.push(m.mat[I[i]]); } return L;
}
// how near anything of him is to the way from a along d, up to far feet on
function gap(a, d, far) { const l = hyp(...d) || 1, u = d.map(v => v / l); let best = 99, what = ''; for (let i = 0; i < n; i++) { const x = P[i * 3] - a[0], y = P[i * 3 + 1] - a[1], z = P[i * 3 + 2] - a[2], s = x * u[0] + y * u[1] + z * u[2]; if (s < -0.6 || s > far) continue; const q = hyp(x - u[0] * s, y - u[1] * s, z - u[2] * s); if (q < best) { best = q; what = m.mat[i]; } } return [best, NAME[what]]; }

function game(seed, level, how) {
  const ai = level === 'ai', M = new H.Match(ai ? { teams: HockeyTeams, seed, user: -1, auto: true } : { teams: seed % 2 ? HockeyTeams : [HockeyTeams[1], HockeyTeams[0]], seed, user: 0, level: +level, auto: true, solos: true }), pk = M.puck, bot = !ai && person(M, how, seed); add('games');
  let cur = null, hits = [], above = [], k = 0, late = null;
  while (M.state !== 'over' && M.period < 4 && k < 120 * 1500) {
    const o = [pk.x, pk.y, pk.z * UP + 0.1], loose = !pk.c && M.state === 'play'; M.step(1 / 120); k++; if (bot) bot(); if (MODEL && k % 2 === 0) for (const T of M.teams) V.guard(T.g, M);
    const G = pk.y > 0 ? M.teams.find(T => T.dir < 0) : M.teams.find(T => T.dir > 0), g = G.g, on = !G.out && loose && !M.solo;
    if (late) { pose(late.g, M, REPLAY); const [q, what] = gap(late.a, late.d, 4); if (q < late.q) { late.q = q; late.what = what; } if (++late.n > 2 || late.q < NEAR) { add('saves'); if (late.q >= NEAR) { add('saves with nothing there'); add('  nothing there: ' + late.e.how); if (process.env.SHOW) console.log(`game ${seed} at ${M.t.toFixed(2)} saved by ${late.e.how}, ${late.q.toFixed(2)} ft from the nearest part (${late.what}); from ${late.e.d.toFixed(0)} ft, height ${late.e.z.toFixed(1)}, off ${late.e.off.toFixed(1)}`); } else add('  by ' + late.what); late = null; } }
    if (MODEL && on && hyp(pk.x - g.x, pk.y - g.y) < 6.5 && !pk.inNet) { const b = [pk.x, pk.y, pk.z * UP + 0.1]; if (hyp(b[0] - o[0], b[1] - o[1]) < 4) { pose(g, M, REPLAY); for (const w of cuts(o, b)) { const c = Math.cos(g.face), n = Math.sin(g.face); hits.push([M.t, w, [(o[0] - g.x) * c + (o[1] - g.y) * n, (o[1] - g.y) * c - (o[0] - g.x) * n, o[2]].map(v => v.toFixed(2)).join('/')]); } if (cur) { pose(g, M, ABOVE); for (const w of cuts(o, b)) above.push([M.t, w]); } } }
    for (const e of M.ev) {
      if (e.k === 'shot' || e.k === 'tip') { if (e.k === 'shot') cur = { t: M.t, d: e.d, one: e.one, slap: e.slap, me: e.p.team === 0, solo: !!(pk.shot && pk.shot.solo) }; else if (cur) cur.tip = true; hits = []; above = []; cur.S = pk.shot; }
      if (e.k === 'save') { if (!e.solo && cur) { klass(cur, 0); if (MODEL) late = { g: e.g, a: o, d: [cur.vx, cur.vy, cur.vz * UP], e, q: 99, n: 0 }; if (late) { pose(e.g, M, REPLAY); [late.q, late.what] = gap(o, late.d, 4); } } cur = null; hits = []; }
      if (e.k === 'block' || e.k === 'post' && !e.in) { if (e.k === 'block') cur = null; }
      if (e.k === 'goal' && !(cur && cur.solo) && !e.solo) { if (G.out || e.en) { cur = null; continue; } add('goals'); if (cur) klass(cur, 1); else add('  goals without a shot'); const from = cur ? cur.t : M.t - 0.5, L = hits.filter(h => h[0] >= from - 0.01), body = L.filter(h => !STICK[h[1]]), A = above.filter(h => !STICK[h[1]]);
        if (body.length) { add('goals through him'); add('  through: ' + NAME[body[0][1]]); if (process.env.SHOW) { const S = cur && cur.S || {}, v = g.sv; console.log(`game ${seed} at ${M.t.toFixed(2)} GOAL through ${[...new Set(body.map(h => NAME[h[1]]))].join(' ')} from ${cur ? cur.d.toFixed(0) + ' ft' + (cur.one ? ', first time' : '') : 'no shot'}; ${S.spot || ''}, slide ${(g.slide || 0).toFixed(2)}, speed ${hyp(g.vx, g.vy).toFixed(1)}, down ${(g.dn || 0).toFixed(2)}, ahead of him, to his left and up ${body[0][2]} ft, ${v ? v.k + ' ' + v.off.toFixed(1) + ' for ' + (M.t - v.t0).toFixed(2) + ' s' : 'no save'}`); } } else if (L.length) add('goals through his stick only'); if (A.length) add('goals through him as seen from above'); cur = null; }
      if (e.k === 'whistle' || e.k === 'faceoff') cur = null;
    }
    if (cur && pk.shot) { cur.vx = pk.vx; cur.vy = pk.vy; cur.vz = pk.vz; cur.S = pk.shot; } M.ev.length = 0;
  }
}
// what of the shots that get to him goes in, by where they come from
function klass(c, goal) { const S = c.S || {}, d = S.d || c.d, k = (d < 12 ? 'a under 12' : d < 18 ? 'b 12 to 18' : d < 26 ? 'c 18 to 26' : d < 36 ? 'd 26 to 36' : d < 48 ? 'e 36 to 48' : 'f over 48') + (c.tip ? ' tipped' : c.one ? ' first time' : c.slap ? ' slap' : ''), z = S.z < 0.9 ? 'low' : S.z < 2.4 ? 'middle' : 'high'; for (const q of ['@' + k, '@z ' + z, '@' + (c.me ? 'of team 0' : 'of team 1'), '@' + (S.delay > 0.05 ? 'screened' : 'clear') + (d < 22 ? ' under 22' : ' over 22')]) { add(q + '|n'); if (goal) add(q + '|g'); } }

function person(M, how = 'ord', seed) {
  const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647, r = dice(seed * 7919), T = M.teams[0], AI = HockeyAI; let who = null, nx = 0, so = null, at = 0;
  return () => { const z = M.solo, c = M.puck.c; if (z) { if (z.me) { if (so !== z) { so = z; at = 15 + r() * 9; } if (89 - z.p.y < at && !z.aim) M.tapShoot(0, 0, true), M.swipe(r() < .5 ? -1 : 1, r() < .5 ? -1 : 1); } else if (z.cue && !z.did && (z.did = 1)) M.stop(z.cue.x + (r() - .5) * 1.4, z.cue.z + (r() - .5) * 1.1); return; }
    if (M.state !== 'play') { who = null; return; } if (!c || c.team || c.wind > 0) { if (!c || c.team) who = null; return; } if (who !== c) { who = c; nx = M.t + .45 + r() * .5; } if (M.t < nx) return; nx = M.t + .3; const y = c.y, l = hyp(c.x, 89 - y), lane = m => AI.lane(M, T, M.puck.x, M.puck.y, m.x, m.y, 65); let best = null, bv = -9;
    if (how === 'eye' && c.pos !== 'G') { const good = (x, y) => (y > 26 ? AI.xg(x, y) : 0) + 0.02 + Math.max(0, Math.min(1, (y + 90) / 180)) * 0.05; if (y > 30 && y < 86 && AI.xg(c.x, y) > .1) { M.tapShoot(r() < .5 ? -1 : 1); return; } for (const m of T.sk) if (m !== c && !(y > 25 && m.y < 27) && !(m.y > 25 && y < 25)) { let free = 99; for (const o of M.teams[1].sk) free = Math.min(free, hyp(o.x - m.x, o.y - m.y)); const v = lane(m) ** 2 * good(m.x, m.y) * Math.max(.6, Math.min(1, .6 + free * .04)); if (v > bv) { bv = v; best = m; } } if (best && bv > good(c.x, y) * 1.15) { M.tapPass(best.x, best.y); if (best.y > 55 && AI.xg(best.x, best.y) > .1) M.tapShoot(0); } return; }
    for (const m of T.sk) if (m !== c) { const v = lane(m) * 1.2 + (m.y - y) * .022 + r() * .5 - (y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } } if (y > 30 && y < 86 && l < 42 && r() < (l < 30 ? .65 : .3)) M.tapShoot(r() < .5 ? 0 : r() < .5 ? -1 : 1); else if (r() < .6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && r() < .35) M.tapShoot(0); } };
}
if (RULES) { const N = +W[3] || 100; for (let i = 0; i < N; i++) { game(1000 + i, '1', 'ord'); game(3000 + i, 'ai'); } show(); }
else { const N = +W[2] || 10, S0 = +W[3] || 1; for (let i = 0; i < N; i++) game(S0 + i, W[4] || '1', W[5]); if (process.env.RAW) console.log(JSON.stringify(R)); else show(); }
function show() {
  const q = k => R[k] || 0; console.log(`${q('games')} games, ${q('goals')} goals past a goalie and ${q('saves')} saves in play`); const say = (s, a, b, most) => { const yes = a <= most * b; if (!yes) bad++; console.log(`${RULES ? yes ? 'ok   ' : 'BAD  ' : ''}${s}: ${a}, ${pc(a, b)}`); };
  say('goals through him', q('goals through him'), q('goals'), 0.02); say('saves with nothing of him there', q('saves with nothing there'), q('saves'), 0.05); console.log(`goals through nothing of him but his stick: ${q('goals through his stick only')}, ${pc(q('goals through his stick only'), q('goals'))}; through him as large as he is drawn from above: ${pc(q('goals through him as seen from above'), q('goals'))}`);
  for (const k of Object.keys(R).filter(k => /^  /.test(k)).sort()) console.log(k.padEnd(34), R[k]); if (!RULES) for (const k of Object.keys(R).filter(k => /^@.*\|n$/.test(k)).sort()) { const w = k.slice(0, -2); console.log('  ' + w.slice(1).padEnd(26), String(R[k]).padStart(6), pc(q(w + '|g'), R[k]).padStart(7), ' a game ' + (q(w + '|g') / q('games')).toFixed(3)); }
  if (RULES) { console.log(bad ? 'BAD  the puck goes through him, or he stops it with nothing' : 'ok   it goes in where he is not'); process.exitCode = bad ? 1 : 0; }
}
