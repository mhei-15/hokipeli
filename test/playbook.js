// The playbook of the power play (plays.js, docs/playbook.md): does the attack move, is the man at the back door ever open, does every play come up, open a chance and end in something?
// node test/playbook.js <power plays> <first seed> [level] [ord|eye|one|ai]. ord, eye and one: the persons of tricks.js, ai: the computer has the power play and ord kills it. Each power play as in manup.js: a faceoff in their zone, a man in the box, until he is out and the attack is over
// Every 0.4 s, with the puck settled in there, each pass that could be made is tried out in a copy of the match, second tap and all: does a shot come of it? LOOKS=0 in front: without that, twenty times as fast
// BOX=2 in front: five on three. GAME=<folder>: another copy of the game. RAW=1 in front: as JSON, and node test/playbook.js sum <files> adds up runs made side by side. SHOW=1: every pass, play and shot in there
// CURVE=1 in front: each play as it begins is played on in a copy with nobody tapping: how often a pass to each man would give him a shot, by how long ago it began
// node test/playbook.js rules: the plays as they are written down: every step leads somewhere, nobody stands in anybody or in the crease, one always at the point; and in 60 power plays each of a person and of the computer, up the ice and down it: all of them come up, everybody has his part, none goes on once the puck is lost, and nobody keeps anything of it in a copy
const fs = require('fs'), path = require('path'), W = process.argv, RULES = W[2] === 'rules', N = +W[2] || 48, S0 = +(W[3] || 1), LV = +(W[4] || 1), HOW = W[5] || 'eye', LOOKS = process.env.LOOKS !== '0', SHOW = !!process.env.SHOW, CURVE = !!process.env.CURVE, R = {}, A = {}, hyp = Math.hypot;
const add = (k, v = 1) => R[k] = (R[k] || 0) + v, put = (k, v) => (A[k] = A[k] || []).push(Math.round(v * 100) / 100);
if (W[2] === 'sum') { for (const f of W.slice(3)) { const z = JSON.parse(fs.readFileSync(f, 'utf8').trim().split('\n').pop()); for (const k in z.R) add(k, z.R[k]); for (const k in z.A) A[k] = (A[k] || []).concat(z.A[k]); } show(); process.exit(); }
const D = path.resolve(process.env.GAME || path.join(__dirname, '..'), 'js'); for (const f of ['engine', 'spots', 'plays', 'ai', 'teams', 'solo']) if (fs.existsSync(path.join(D, f + '.js'))) require(path.join(D, f + '.js')); const H = Hockey, AI = HockeyAI, { clamp } = H;
let sd = S0 * 7919; const r = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
// where on the ice, seen from the team that has the puck
const zone = (x, y) => y < 47 ? 'point' : y > 86 ? 'behind the net' : Math.abs(x) <= 13 ? y > 74 ? 'net' : 'slot' : y > 74 ? 'low' : 'circle';
const kind = (x, y, tx, ty) => { const a = zone(x, y), b = zone(tx, ty), side = b !== 'slot' && b !== 'net' && Math.abs(x) > 6 && Math.abs(tx) > 6 ? x * tx > 0 ? 'same ' : 'far ' : ''; return `${a} to ${back(x, tx, ty) ? 'back door' : side + b}`; };
const back = (px, x, y) => px * x < 0 && Math.abs(px) > 6 && Math.abs(x) > 4 && Math.abs(x) < 21 && y > 70 && y < 88; // the far side of the net from the puck, within 21 ft of the middle and 19 ft of the goal line. Not the man right in front of the goalie
// the pass and the second tap, in a copy: where the shot is taken from, or null
function shot(M, T, m, dice) {
  const B = M.copy(); if (dice) B.rs ^= dice * 0x9E3779B1; const t = B.teams[T.id], q = t.sk[T.sk.indexOf(m)], d = t.dir, c = B.puck.c; B.ev.length = 0; if (t.person) B.tapPass(q.x, q.y); else { B.pass(c, q); if (B.puck.pass) B.puck.pass.one = true; } let on = false;
  for (let i = 0; i < 200; i++) { if (!on && B.puck.pass && B.puck.pass.to === q) { on = true; if (t.person) B.tapShoot(0); } B.step(1 / 120); for (const e of B.ev) if (e.k === 'shot' && e.p === q) return { x: q.x * d, y: q.y * d, goal: 0 }; B.ev.length = 0; const c = B.puck.c; if (B.state !== 'play' || c && i > 5) { if (!(c === q)) return null; } }
  return null;
}
// a chance at the back door has just come up: how long is it there, with nobody tapping? For as long as two passes out of three would get there, but for a moment of 0.2 s
function last(M, T, m) { const F = M.copy(), t = F.teams[T.id], q = t.sk[T.sk.indexOf(m)], d = t.dir; let len = 1, miss = 0; const wait = () => { for (const p of t.sk) p.thinkT = 1e9; F.step(1 / 120); }; /* the computer's man too keeps it */ for (let i = 0; i < 20 && miss < 3; i++) { for (let j = 0; j < 12; j++) wait(); F.ev.length = 0; const c = F.puck.c; if (F.state !== 'play' || !c || c.team !== t.id || c === q || F.puck.y * d < 25) break; let k = 0; for (let j = 0; j < 3 && k < 2 && k + 3 - j >= 2; j++) { const s = shot(F, t, q, j); if (s && back(F.puck.x * d, s.x, s.y)) k++; } if (k > 1) { len += 1 + miss; miss = 0; } else miss++; } return len / 10; }
function curve(M, T, k) {
  const F = M.copy(), t = F.teams[T.id], d = t.dir, S = t.set, by = {}; for (const r in S.men) by[r] = S.men[r]; const first = F.puck.pass && F.puck.pass.to;
  for (let i = 1; i <= 16; i++) { for (let j = 0; j < 24; j++) { for (const p of t.sk) p.thinkT = 1e9; F.step(1 / 120); } F.ev.length = 0; const c = F.puck.c; if (F.state !== 'play') return; if (!c) continue; if (c !== first) return; const K = `curve: ${k}: ${(i / 5).toFixed(1)}: `; add(K + 'n'); let any = false;
    for (const r in by) { if (by[r] === c || by[r].y * d < 50) continue; const s = shot(F, t, by[r]); if (s) { add(K + r); if (AI.xg(s.x, s.y) > .08) any = true; if (back(F.puck.x * d, s.x, s.y)) add(K + 'back door'); } } if (any) add(K + 'any good'); }
}
// the persons of tricks.js
const lane = (M, T, m) => AI.lane(M, T, M.puck.x, M.puck.y, m.x, m.y, 65);
function tap(M, c, how) {
  const T = M.teams[0], y = c.y, l = hyp(c.x, 89 - y); let best = null, bv = -9; if (c.pos === 'G') { const m = T.sk.reduce((a, b) => lane(M, T, b) > lane(M, T, a) ? b : a); M.tapPass(m.x, m.y); return; }
  if (how === 'ord') { for (const m of T.sk) if (m !== c) { const v = lane(M, T, m) * 1.2 + (m.y - y) * .022 + r() * .5 - (y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } } if (y > 30 && y < 86 && l < 42 && r() < (l < 30 ? .65 : .3)) M.tapShoot(r() < .5 ? 0 : r() < .5 ? -1 : 1); else if (r() < .6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && r() < .35) M.tapShoot(0); } return; }
  if (y > 30 && y < 86 && AI.xg(c.x, y) > .1) { M.tapShoot(r() < .5 ? -1 : 1); return; } const good = (x, y) => (y > 26 ? AI.xg(x, y) : 0) + 0.02 + clamp((y + 90) / 180, 0, 1) * 0.05, here = good(c.x, y);
  for (const m of T.sk) { if (m === c || y > 25 && m.y < 27 || m.y > 25 && y < 25) continue; let free = 99; for (const o of M.teams[1].sk) free = Math.min(free, hyp(o.x - m.x, o.y - m.y)); const v = lane(M, T, m) ** 2 * good(m.x, m.y) * clamp(.6 + free * .04, .6, 1); if (v > bv) { bv = v; best = m; } }
  if (best && bv > here * 1.15) { M.tapPass(best.x, best.y); if (how === 'one' ? best.y > 50 : best.y > 55 && AI.xg(best.x, best.y) > .1) M.tapShoot(0); }
}
if (RULES) { rules(); process.exit(process.exitCode); }
const up = HOW === 'ai' ? 1 : 0;
for (let g = 0; g < N;) { const M = new H.Match({ teams: HockeyTeams, seed: S0 * 1000 + g, user: 0, level: LV, solos: false, fouls: 0, auto: true }); for (let k = 0; k < 6 && g < N; k++, g++) one(M, M.teams[up], M.teams[1 - up], k); }
if (process.env.RAW) console.log(JSON.stringify({ R, A })); else show();

function pose(M, T, O, k) { // a man in the box and a faceoff in their zone, as in manup.js
  M.clock = 1e5; M.period = 2; M.phase = undefined; const Ls = O.def.lines, Ds = O.def.pairs; T.box = []; O.box = [Ls[Ls.length - 1][0], Ds[Ds.length - 1][1]].slice(0, +process.env.BOX || 1).map(a => ({ a, kind: '', t: M.minor })); for (const S of M.teams) { S.score = 0; for (const p of S.all) p.shT = 0; } M.why = ''; M.offender = -1; M.ev.length = 0; M.setupFaceoff((k % 2 ? 1 : -1) * 22, 69 * T.dir);
}
function one(M, T, O, k) {
  pose(M, T, O, k); add('power plays'); const pk = M.puck, d = T.dir; let n = 0, over = 0, who = null, nx = 0, dead = false, inT = 0, five = 0, there = null, pl = null, lp = null, ls = null; const trail = [];
  while (n++ < 120 * 60) {
    M.step(1 / 120); const c = pk.c, P = pk.pass, py = pk.y * d;
    // which play is on
    const now = T.set && HockeyPlays.PLAYS[T.set.k] ? T.set : null; /* back at even strength they have another book, see cycle.js */ if ((now && now.t0) !== (pl && pl.t0)) { if (pl) { add('play ends: ' + pl.k + ': ' + (T.wasSet ? T.wasSet[2] : '?')); put('play lasts: ' + pl.k, M.t - pl.t0); } pl = now && { k: now.k, t0: now.t0 }; if (pl) { add('play: ' + pl.k); add('plays'); if (CURVE) curve(M, T, pl.k); if (SHOW) console.log(M.t.toFixed(1), '  == ' + pl.k, now.s > 0 ? 'right' : 'left'); } }
    for (const e of M.ev) {
      if (e.k === 'release') over = M.t;
      if (e.k === 'pass' && e.p.T === T && e.p.pos !== 'G' && P && P.to) { const x = pk.x * d, y = py, v = hyp(pk.vx, pk.vy) || 1, tx = x + pk.vx * d / v * P.len, ty = y + pk.vy * d / v * P.len; if (y > 25 && ty > 25) { const K = kind(x, y, tx, ty); lp = { t: M.t, K, set: pl && pl.k, bd: back(x, tx, ty) }; add('passes in there'); add('pass: ' + K); if (lp.bd) add('passes to the back door'); if (SHOW) console.log(M.t.toFixed(1), e.p.pos, x.toFixed(0), y.toFixed(0), '->', P.to.pos, tx.toFixed(0), ty.toFixed(0), K, lp.bd ? 'BACK DOOR' : ''); } }
      if (e.k === 'shot' && e.p.T === T && e.p.y * d > 25) { const Q = lp && M.t - lp.t < 2 ? lp : null; ls = { one: !!e.one, K: Q && Q.K, bd: Q && Q.bd, set: pl ? pl.k : T.wasSet && M.t - T.wasSet[1] < 1.5 ? T.wasSet[0] : null }; add('shots'); if (e.one) add('one-timers'); if (ls.set) add('shot off a play: ' + ls.set); if (ls.bd) add('shots at the back door'); if (SHOW) console.log(M.t.toFixed(1), 'SHOT', e.p.pos, (e.p.x * d).toFixed(0), (e.p.y * d).toFixed(0), e.one ? 'one-timer' : ''); }
      if (e.k === 'goal') { if (e.team === T.id) { add(over ? 'goals just after' : 'goals'); add('all goals'); if (ls) { if (ls.one) add('goal: ' + (ls.K || 'no pass') + ', first time'); else add('goal: other'); if (ls.set) add('goal off a play: ' + ls.set); if (ls.bd) add('goals at the back door'); } } else add('goals against'); dead = true; if (SHOW) console.log('  GOAL', e.team === T.id); }
    }
    M.ev.length = 0; if (dead) break; if (M.state !== 'play') { who = null; inT = 0; trail.length = 0; there = null; if (over) break; continue; }
    const mine = c && c.T === T && c.pos !== 'G' && py > 25, on = mine || P && P.to && P.by.T === T && py > 25; if (on) inT += 1 / 120; else if (c && c.T !== T || py < 25) { inT = 0; trail.length = 0; there = null; } if (!inT) five = 0; else if (five < 1 && T.sk.every(p => p.y * d > 26)) five += 1 / 120; const set = inT > 1.6 && T.entryT > 1.6 && M.up(T) > 0 && five >= 1; // settled: all five have been in there for a second
    if (set && n % 12 === 0) { // how much they move
      const D = T.sk.filter(p => p.pos[1] === 'D'); for (const p of D) { add('defenceman: tenths'); if (hyp(p.vx, p.vy) < 2) add('defenceman: nearly still'); } if (!T.sk.some(p => p.y * d < 48)) add('tenths with nobody at the point'); add('tenths set');
      trail.push(T.sk.map(p => [p, p.x, p.y])); if (trail.length > 40) for (const [p, x, y] of trail.shift()) if (T.sk.includes(p)) put(p.pos[1] === 'D' ? 'defenceman: ft from where he was 4 s before' : 'forward: ft from where he was 4 s before', hyp(p.x - x, p.y - y));
    }
    if (LOOKS && set && mine && c.wind <= 0 && n % 48 === 0 && !O.out) {
      add('looks'); let bd = null, any = false; for (const m of T.sk) if (m !== c && !m.fell && m.y * d > 27) { const s = shot(M, T, m); const z = s && zone(s.x, s.y); if (s && back(pk.x * d, s.x, s.y)) bd = m; if (s && AI.xg(s.x, s.y) > .06) any = true; } if (any) add('looks with a pass to a shot from a good place');
      if (T.sk.some(m => m !== c && back(pk.x * d, m.x * d, m.y * d))) add('looks with somebody at the back door'); if (bd) { add('looks with the back door open'); if (there !== bd) { const l = last(M, T, bd); add('back door opens'); put('back door open for, s', l); if (l >= .5) add('back door open for half a second or longer'); } } there = bd;
    }
    if (c && c.team === 0 && c.wind <= 0) { if (who !== c) { who = c; nx = M.t + .45 + r() * .5; } if (M.t >= nx) { nx = M.t + .3; if (up === 1 && c.y < 0 && c.pos !== 'G') M.tapShoot(0); else tap(M, c, up ? 'ord' : HOW); } } else if (!c || c.team !== 0) who = null;
    if (over && !pk.shot && (py < 25 || c && c.T !== T || M.t > over + 6)) break;
  }
}
function show() {
  const n = R['power plays'], pc = (a, b) => b ? (100 * (a || 0) / b).toFixed(0) + '%' : '-', q = (a, p) => { a = a.slice().sort((x, y) => x - y); return a[Math.floor(a.length * p)]; }, keys = p => Object.keys(R).filter(k => k.startsWith(p)).sort((a, b) => R[b] - R[a]);
  console.log(`${n} power plays: a goal in ${pc(R['all goals'], n)}, ${(R.shots / n).toFixed(2)} shots, ${(R['passes in there'] / n).toFixed(1)} passes in there, ${((R['one-timers'] || 0) / n).toFixed(2)} one-timers, ${pc(R['goals against'], n)} against`);
  if (R.looks) console.log(`looks ${R.looks}: back door open in ${(100 * (R['looks with the back door open'] || 0) / R.looks).toFixed(1)}%, somebody there in ${pc(R['looks with somebody at the back door'], R.looks)}, any good chance in ${pc(R['looks with a pass to a shot from a good place'], R.looks)}. It opens ${((R['back door opens'] || 0) / n).toFixed(2)} times each, half a second or longer ${pc(R['back door open for half a second or longer'], R['back door opens'])}`);
  console.log(`passes to the back door ${((R['passes to the back door'] || 0) / n).toFixed(2)}, shots there ${((R['shots at the back door'] || 0) / n).toFixed(2)}, goals there ${pc(R['goals at the back door'], R['all goals'])} of all`);
  const K = keys('pass: '), top = K.slice(0, 3); console.log(`the three commonest kinds of pass: ${pc(top.reduce((s, k) => s + R[k], 0), R['passes in there'])}`); for (const k of K.slice(0, 14)) console.log('  ' + k.slice(6).padEnd(34) + pc(R[k], R['passes in there']).padStart(5));
  console.log('goals'); for (const k of keys('goal: ').slice(0, 8)) console.log('  ' + k.slice(6).padEnd(44) + String(R[k]).padStart(4), pc(R[k], R['all goals']));
  console.log(`defencemen nearly still ${pc(R['defenceman: nearly still'], R['defenceman: tenths'])}, nobody at the point ${pc(R['tenths with nobody at the point'], R['tenths set'])}`); for (const k of Object.keys(A).filter(k => !k.startsWith('play')).sort()) console.log('  ' + k.padEnd(44), `quarter ${q(A[k], .25)}, half ${q(A[k], .5)}, nine tenths ${q(A[k], .9)} (${A[k].length})`);
  const C = keys('curve: '); if (C.length) { const P = [...new Set(C.map(k => k.split(': ')[1]))]; for (const p of P) { console.log(p + ', nobody taps: % of the time a pass to him gives a shot, by seconds since it began'); const T = [...new Set(C.filter(k => k.startsWith(`curve: ${p}: `)).map(k => k.split(': ')[2]))].sort((a, b) => a - b); console.log('  ' + ''.padEnd(10) + T.map(t => t.padStart(5)).join('')); for (const r of ['n', 'far', 'near', 'slot', 'net', 'back door', 'any good']) console.log('  ' + r.padEnd(10) + T.map(t => { const q = `curve: ${p}: ${t}: `; return (r === 'n' ? String(R[q + 'n'] || 0) : (100 * (R[q + r] || 0) / R[q + 'n']).toFixed(0)).padStart(5); }).join('')); } }
  if (R.plays) { console.log(`plays, ${(R.plays / n).toFixed(2)} each`); for (const k of keys('play: ')) { const w = k.slice(6), L = A['play lasts: ' + w] || [0]; console.log(`  ${w.padEnd(16)} ${pc(R[k], R.plays).padStart(4)} (${R[k]}), shot ${pc(R['shot off a play: ' + w], R[k])}, goal ${pc(R['goal off a play: ' + w], R[k])}, typically ${q(L, .5)} s | ` + keys('play ends: ' + w + ': ').map(e => e.slice(13 + w.length) + ' ' + pc(R[e], R[k])).join(', ')); } }
}

function rules() {
  let bad = 0; const ok = (what, yes, more = '') => { if (!yes) { bad++; process.exitCode = 1; } console.log(yes ? 'ok ' : 'BAD', what, more); }, P = HockeyPlays, all = Object.entries(P.PLAYS), pass = /^(point|near|far|slot|net|hold) (point|near|far|slot|net)$/;
  const wrong = []; for (const [k, L] of all) L.at.forEach((A, i) => {
    const say = w => wrong.push(`${k} ${i}: ${w}`), at = Object.entries(A).filter(([r]) => r !== 'then'); if (![...L.on, ...L.late || []].every(o => pass.test(o)) || !L.ends.every(r => P.ROLES.includes(r))) say('names'); if (A.then && !Object.entries(A.then).every(([r, n]) => P.ROLES.includes(r) && L.at[n])) say('leads nowhere'); if (i && !L.at.some(B => B.then && Object.values(B.then).includes(i))) say('never reached');
    for (const [r, [x, y]] of at) { if (hyp(x, 89 - y) < 6.8 || y > 88 || y < 27 || Math.abs(x) > 38) say(r + ' cannot stand there'); if (r === 'point' && (y > 42 || Math.abs(x) > 14)) say('nobody at the point'); for (const [q, [u, v]] of at) if (q < r && hyp(x - u, y - v) < 6.5) say(q + ' and ' + r + ' stand in each other'); } if (!A.point && !L.on.concat(L.late || []).every(o => / point$/.test(o))) say('nobody told to stay at the point');
  }); ok(all.length + ' plays, written down as they should be', !wrong.length, wrong.join(', '));
  for (const up of [0, 1]) {
    const seen = {}, off = new Set(); let left = 0, parts = 0, cut = 0, set = 0, alone = 0, same = 0, copies = 0;
    for (let g = 0; g < 60;) { const M = new H.Match({ teams: HockeyTeams, seed: 77 + g, user: 0, level: 1, solos: false, fouls: 0 }), T = M.teams[up], O = M.teams[1 - up]; for (let k = 0; k < 6; k++, g++) {
      pose(M, T, O, k); let who = null, nx = 0, over = 0, was = null;
      for (let n = 0; n < 120 * 40 && !(over && M.state !== 'play'); n++) {
        M.step(1 / 120); for (const e of M.ev) if (e.k === 'release' || e.k === 'goal') over = 1; M.ev.length = 0; const c = M.puck.c, S = T.set && P.PLAYS[T.set.k] ? T.set : null; if (O.set && P.PLAYS[O.set.k]) off.add('the others play it too');
        if (S && S !== was) { seen[S.k] = 1; if (new Set(Object.values(S.men)).size !== 5) parts++; if (n % 5 === 0) { copies++; const A = M.copy(), B = M.copy(); for (let i = 0; i < 240; i++) { A.step(1 / 120); B.step(1 / 120); } if (A.sum() !== B.sum() || A.teams[up].set === S) same++; } } if (S && S.end && S.n && M.t - S.at < 0.01 && S.end < M.t + 0.01) cut++; was = S;
        if (S && n % 12 === 0) { if (M.state === 'play' && (!T.has || M.up(T) < 1 || c && c.team !== up) && (T.odd = (T.odd || 0) + 1) > 2) left++; else if (T.has) T.odd = 0; if (T.entryT > 4) { set++; if (!T.sk.some(p => p.y * T.dir < 50)) alone++; } }
        if (c && c.team === 0 && c.wind <= 0) { if (who !== c) { who = c; nx = M.t + .45 + r() * .5; } if (M.t >= nx) { nx = M.t + .3; tap(M, c, up ? 'ord' : g % 2 ? 'ord' : 'eye'); } } else who = null;
      } } }
    const w = up ? 'the computer, down the ice: ' : 'a person, up the ice: '; ok(w + 'every play comes up', all.every(([k]) => seen[k]), Object.keys(seen).join(' ')); ok(w + 'five men, five parts', !parts, parts); ok(w + 'over when the puck is lost or the box is empty', !left, left); ok(w + 'somebody at the point', alone < set * 0.05, `not in ${alone} of ${set} tenths`); ok(w + 'a copy plays on alike', !same && copies > 5, `${copies} tried`); ok(w + 'a next step is not over before it begins', !cut, cut); ok(w + 'not with fewer men', !off.size);
  }
  for (const [what, own, theirs, period, out] of [['five on three', 0, 2, 2], ['four on three', 1, 2, 2], ['four on three in overtime', 0, 1, 4], ['five on five', 0, 0, 2], ['six on five', 0, 0, 2, 1], ['six on four', 0, 1, 2, 1]]) for (const up of [0, 1]) {
    let n = 0, some = 0; /* with four tries it once happened that none of them got the puck in there */ for (let g = 0; g < 10; g++) { const M = new H.Match({ teams: HockeyTeams, seed: 300 + g, user: 0, level: 1, solos: false, fouls: 0 }), T = M.teams[up], O = M.teams[1 - up], men = D => [D.def.lines[1][0], D.def.pairs[1][1]]; T.box = men(T).slice(0, own).map(a => ({ a, kind: '', t: 99 })); O.box = men(O).slice(0, theirs).map(a => ({ a, kind: '', t: 99 })); M.period = period; if (out) T.out = 2; M.clock = 1e5; M.setupFaceoff(22, 69 * T.dir); if (out) { T.out = 2; M.refit(T); T.g.l = [{}, {}]; } // as if he had been on the ice before
     
      let nx = 0; for (let i = 0; i < 120 * 12 && M.state !== 'dead'; i++) { M.step(1 / 120); M.ev.length = 0; if (T.has && M.puck.y * T.dir > 26) some++; for (const S of [T.set, O.set]) if (S && HockeyPlays.PLAYS[S.k]) n++; const c = M.puck.c; if (c && c.team === 0 && M.t > nx) { nx = M.t + .8; tap(M, c, 'ord'); } } }
    const by = what === 'five on three' && !up; ok(`${what}, ${up ? 'the computer' : 'a person'}: ${by ? 'plays' : 'no plays'}`, !!n === by && some > 60, n ? n + ' steps with one' : ''); // a person's men play by the book with two men more as well, the computer's do not (umbrella() in ai.js)
  }
  console.log(bad ? bad + ' wrong' : 'all right');
}
