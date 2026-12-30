// Five on three: do the three who kill it keep their heads? What is ridiculous (never), and what a man gets wrong now and then (T.sk[].slip, SLIPS in ai.js)
// node test/three.js <power plays> <first seed> [ai|now|hold|walk] [slack]. ai: two computers. now: a person who passes at once, hold: one who keeps the puck for 2 to 6 s; walk: one who only takes the ice at the point and shoots; the computer on Normal kills. slack: how loosely the killers are drilled, 0 for the pros, 0.8 in beer league
// node test/three.js rules: a copy of such a power play plays on the same, what a mistake leaves behind goes away by itself, and four who kill make none
// Ridiculous, once all five have been in there for 2 s and it is their puck: chased out: one of the three further out than y 48 (the blue line is 25, the top of the circles 54), or beyond y 51 for 0.7 s. Two out high: two of them further out than y 57 for 0.3 s. Nobody at the net: none of them within 20 ft of it for 0.4 s
// A loose puck he may get to is his: whoever goes for one, or has the puck, is not counted until 1.5 s later, nor is a man who is down or has only just got up. GAME=<folder>: another copy of the game. RAW=1 in front: as JSON, and node test/three.js sum <files> adds up runs made side by side. SHOW=1 lists the ridiculous
const fs = require('fs'), path = require('path'), W = process.argv, N = +W[2] || 100, S0 = +(W[3] || 1), HOW = W[4] || 'ai', SL = +(W[5] || 0), AI = HOW === 'ai', R = {}, A = {}, hyp = Math.hypot;
const add = (k, v = 1) => R[k] = (R[k] || 0) + v, put = (k, v) => (A[k] = A[k] || []).push(Math.round(v * 100) / 100);
if (W[2] === 'sum') { for (const f of W.slice(3)) { const z = JSON.parse(fs.readFileSync(f, 'utf8').trim().split('\n').pop()); for (const k in z.R) add(k, z.R[k]); for (const k in z.A) A[k] = (A[k] || []).concat(z.A[k]); } show(); process.exit(); }
const D = path.resolve(process.env.GAME || path.join(__dirname, '..'), 'js') + '/'; for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require(D + f + '.js'); const H = Hockey;
let sd = S0 * 7919; const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
if (W[2] === 'rules') { rules(); process.exit(process.exitCode); }
for (let g = 0; g < N;) {
  const up = AI ? g / 6 % 2 | 0 : 0, M = new H.Match({ teams: HockeyTeams.map(t => ({ ...t, slack: SL })), seed: S0 * 1000 + g, user: AI ? -1 : 0, level: AI ? undefined : 1, solos: false, fouls: 0, auto: true }); M.teams[up].slack = 0;
  for (let k = 0; k < 6 && g < N; k++, g++) one(M, M.teams[up], M.teams[1 - up], k);
}
if (process.env.RAW) console.log(JSON.stringify({ R, A })); else show();

function one(M, T, O, k) { // as in manup.js, with two in the box
  M.clock = 1e5; M.period = 2; M.phase = undefined; const Ls = O.def.lines, Ds = O.def.pairs, pk = M.puck, d = T.dir; O.box = [Ls[Ls.length - 1][0], Ds[Ds.length - 1][1]].map(a => ({ a, kind: '', t: M.minor })); for (const S of M.teams) { S.score = 0; for (const p of S.all) p.shT = 0; } M.why = ''; M.offender = -1; M.ev.length = 0; M.setupFaceoff((k % 2 ? 1 : -1) * 22, 69 * d);
  add('power plays'); let n = 0, over = 0, who = null, nx = 0, five = 0, any = false; const run = {}, seen = {}, race = new Map(), slips = new Set();
  const say = (what, p) => { if (!seen[what]) { seen[what] = 1; add(what); } if (!any) { any = true; add('anything ridiculous'); } add('times: ' + what); add(`  ${what}: ${p ? p.role + (M.puck.c && M.t - M.puck.c.gotT > 5 ? ', kept for 5 s' : '') : ''}`); if (process.env.SHOW) console.log(`power play ${R['power plays']}, ${M.t.toFixed(1)}: ${what} |`, O.sk.map(q => `${q.pos} ${q.role} ${(q.x * d).toFixed(0)},${(q.y * d).toFixed(0)}`).join(' | '), '| puck', (pk.x * d).toFixed(0), (pk.y * d).toFixed(0), pk.c ? 'held ' + (M.t - pk.c.gotT).toFixed(1) : ''); };
  while (n++ < 120 * 60) {
    M.step(1 / 120); const c = pk.c, py = pk.y * d; let end = false; for (const e of M.ev) { if (e.k === 'release') over = over || M.t; if (e.k === 'goal') { if (e.team === T.id) add('goals'); end = true; } if (e.k === 'pass' && e.p.T === T && py > 25 && five > 2) { add('passes'); } } M.ev.length = 0; if (end) break; if (M.state !== 'play') { who = null; five = 0; for (const x in run) run[x] = 0; if (over) break; continue; }
    const theirs = c && c.T === T || pk.pass && pk.pass.to && pk.pass.by.T === T, three = O.sk.length === 3 && T.sk.length === 5; for (const p of O.sk) if (!c && !(pk.pass && pk.pass.to) && O.chaser === p && p.busy || c === p || p.fell) race.set(p, M.t);
    if (py > 25 && three && T.sk.every(p => p.y * d > 25)) five += 1 / 120; else if (py < 25 || !three || c && c.T !== T) five = 0;
    if (!theirs) for (const x in run) run[x] = 0;
    if (five > 2 && theirs) {
      add('t'); const fit = O.sk.filter(p => !p.fell && !(M.t - (race.has(p) ? race.get(p) : -9) < 1.5)), hold = (key, on, s, what, p) => { run[key] = on ? (run[key] || 0) + 1 / 120 : 0; if (run[key] > s && run[key] <= s + 1 / 120) say(what, p); };
      for (const p of O.sk) { const i = p.a.name || O.sk.indexOf(p), y = p.y * d, on = fit.includes(p); if (y < 54) add('t beyond y 54'); hold(i + 'far', on && y < 48, 0, 'chased out', p); hold(i + 'long', on && y >= 48 && y < 51, 0.7, 'chased out', p); }
      const high = fit.filter(p => p.y * d < 57); hold('two', high.length > 1, 0.3, 'two out high', high[0]); hold('net', fit.length === 3 && !O.sk.some(p => hyp(p.x, 89 - p.y * d) < 20), 0.4, 'nobody at the net');
      if (n % 12 === 0) { add('looks'); if (T.sk.some(m => m !== c && Math.abs(m.x) < 15 && m.y * d > 58 && m.y * d < 86 && O.sk.every(o => hyp(o.x - m.x, o.y - m.y) > 8))) add('looks with somebody free in the slot'); }
    }
    for (const p of O.sk) if (p.slip && !slips.has(p.slip.t0) && slips.add(p.slip.t0)) { const S = p.slip; if (!seen.slip) { seen.slip = 1; add('something small'); } add('small'); add('small: ' + S.k); put(S.k + ': off by, ft', off(M, O.id, O.sk.indexOf(p))); if (process.env.SHOW) console.log(`power play ${R['power plays']}, ${M.t.toFixed(1)}: ${S.k} by ${p.pos}`); }
    if (!AI && c && c.team === 0 && c.wind <= 0) {
      if (who !== c) { who = c; nx = M.t + (HOW === 'hold' ? 2 + rnd() * 4 : .3 + rnd() * .3); }
      if (HOW === 'walk' && py > 25) { if (c.y < 48 && Math.abs(c.x) < 16 ? T.walk && T.walk.at || M.t > c.gotT + 2 : c.y < 86 && hyp(c.x, 89 - c.y) < 44 && Math.abs(c.x) < 18) M.tapShoot(0); else if (M.t > nx + .4) { nx = M.t; const m = T.sk.find(m => m !== c && m.spot === 'point' || m.role === 'last man') || T.sk[4]; if (m !== c) M.tapPass(m.x, m.y); } }
      else if (M.t >= nx) { nx = M.t + .3; const l = hyp(c.x, 89 - c.y); let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = HockeyAI.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * .015 + rnd() * .5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } } if (c.y > 30 && c.y < 86 && l < 32 && rnd() < .5) M.tapShoot(0); else { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && rnd() < .35) M.tapShoot(0); } }
    } else if (!c || c.team !== 0) who = null;
    if (over && !pk.shot && (py < 25 || c && c.T !== T || M.t > over + 3)) break;
  }
}
// how far he gets from where he would have been without it: the same moment played on twice, with it and without, and nobody taps
function off(M, t, i) { const B = [M.copy(), M.copy()], q = B[1].teams[t].sk[i]; if (q.slip.k === 'late') q.react = 0; q.slip = null; let m = 0; for (const b of B) for (const T of b.teams) for (const p of T.sk) p.thinkT = 1e9; for (let j = 0; j < 144; j++) { for (const b of B) b.step(1 / 120); const [a, b] = B.map(b => b.teams[t].sk[i]); if (!a || !b) break; m = Math.max(m, hyp(a.x - b.x, a.y - b.y)); } return m; }
function rules() {
  const ok = (s, v) => { console.log((v ? 'ok   ' : 'FAIL ') + s); if (!v) process.exitCode = 1; }; for (const men of [2, 1]) { let copies = 0, bad = 0, slips = 0, long = 0, lids = 0; const was = new Set();
    for (let g = 0; g < 60; g++) { const M = new H.Match({ teams: HockeyTeams.map(t => ({ ...t, slack: g % 3 ? 0 : 0.8 })), seed: 700 + g, user: -1, solos: false, fouls: 0, auto: true }), O = M.teams[g % 2], Ls = O.def.lines, Ds = O.def.pairs; O.box = [Ls[Ls.length - 1][0], Ds[Ds.length - 1][1]].slice(0, men).map(a => ({ a, kind: '', t: M.minor })); M.clock = 100; M.period = 2; M.setupFaceoff(22, 69 * M.teams[1 - g % 2].dir); let C = null, on = 0;
      for (let n = 0; n < 120 * 20; n++) { if (M.state !== 'play') on = M.t; if (n % 240 === 200) C = M.copy(); M.step(1 / 120); if (C) C.step(1 / 120); if (C && n % 240 === 199) { copies++; if (C.sum() !== M.sum()) bad++; } M.ev.length = 0; for (const T of M.teams) for (const p of T.sk) { if (p.lid && T.sk.length !== 3) lids++; if (p.slip) { was.add(g + ' ' + p.slip.t0); if (M.t > Math.max(on, p.slip.till) + 0.11) long++; /* nobody thinks while play is stopped */ } } } } slips = was.size;
    if (men === 2) { ok(`five on three: ${copies} copies play on the same`, !bad && copies > 400); ok(`mistakes, ${slips} of them, are forgotten in time`, slips > 10 && !long); } else ok(`five on four: ${copies} copies play on the same, and nobody makes any of these mistakes or is held back`, !bad && !slips && !lids); }
}
function show() {
  const n = R['power plays'], pc = (v, m) => m ? (100 * (v || 0) / m).toFixed(1) + '%' : '-'; console.log(`${n} power plays, ${(R.t / 120 / n).toFixed(1)} s set up in each, ${(R.passes / n).toFixed(1)} passes, a goal in ${pc(R.goals, n)}; somebody free in the slot ${pc(R['looks with somebody free in the slot'], R.looks)} of the time, one of the three further out than y 54 ${pc(R['t beyond y 54'], R.t)}`);
  for (const k of ['anything ridiculous', 'chased out', 'two out high', 'nobody at the net']) console.log('  ' + k.padEnd(24) + pc(R[k], n).padStart(7) + ' of them'); for (const k of Object.keys(R).filter(k => k.startsWith('  ')).sort()) console.log('    ' + k.trim().padEnd(50), R[k]);
  console.log(`  something small in ${pc(R['something small'], n)} of them, ${((R.small || 0) / n).toFixed(2)} a time, ${((R.small || 0) / R.t * 120 * 10).toFixed(2)} every 10 s set up`); for (const k of Object.keys(R).filter(k => k.startsWith('small: ')).sort()) { const L = A[k.slice(7) + ': off by, ft'].slice().sort((a, b) => a - b); console.log('    ' + k.slice(7).padEnd(8) + String(R[k]).padStart(5) + `, he is off by ${L[L.length >> 1]} ft as a rule, ${L[L.length * .9 | 0]} ft nine times in ten`); }
}
