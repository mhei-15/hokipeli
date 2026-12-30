// Ready for the pass: which way does the man a one-timer is wanted from face, does he get round to it in time, and does his body, as it is drawn, get there too?
// node test/ready.js <how many> <men in the box, 0 to 2> <first seed> [level|ai] [ord|eye|one]. With men in the box so many power plays, each as in test/manup.js, without anybody in it so many whole games; the person is one of those of test/tricks.js
// GAME=<folder>: another copy of the game. RAW=1 in front: as JSON, and node test/ready.js sum <files> adds up runs made side by side. SHOW=1: every one of them
// node test/ready.js rules: posed: men who stand every way round get a pass with a press during it: who hits it first time, who stops it and turns first and how long that takes, that a pass, a whistle or a lost puck ends the turning, and that breakaways and target practice know nothing of it
// "off": how far the hips are from where the clip of the shot has them as the puck leaves, in degrees. "back": more than 110 degrees away from the net, 0.45 s before the puck is there
const fs = require('fs'), path = require('path'), W = process.argv, RULES = W[2] === 'rules', N = +W[2] || 40, BOX = +(W[3] || 0), S0 = +(W[4] || 1), LV = W[5] || '1', AI = LV === 'ai', HOW = W[6] || 'ord', SHOW = !!process.env.SHOW, R = {}, A = {}, hyp = Math.hypot, deg = 180 / Math.PI;
const add = (k, v = 1) => R[k] = (R[k] || 0) + v, put = (k, v) => (A[k] = A[k] || []).push(Math.round(v * 100) / 100);
if (W[2] === 'sum') { for (const f of W.slice(3)) { const z = JSON.parse(fs.readFileSync(f, 'utf8').trim().split('\n').pop()); for (const k in z.R) add(k, z.R[k]); for (const k in z.A) A[k] = (A[k] || []).concat(z.A[k]); } show(); process.exit(); }
globalThis.window = globalThis; const D = path.resolve(process.env.GAME || path.join(__dirname, '..'), 'js'); for (const f of ['engine', 'spots', 'plays', 'ai', 'teams', 'solo', 'target', 'body']) require(path.join(D, f + '.js'));
const H = Hockey, { clamp, angDiff, clipAt, CLIPS, AT } = H; let sd = S0 * 7919; const r = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
const lane = (M, T, m) => HockeyAI.lane(M, T, M.puck.x, M.puck.y, m.x, m.y, 65);
// the persons of tricks.js
function tap(M, c, how) {
  const T = M.teams[0], y = c.y, l = hyp(c.x, 89 - y); let best = null, bv = -9; if (c.pos === 'G') { const m = T.sk.reduce((a, b) => lane(M, T, b) > lane(M, T, a) ? b : a); M.tapPass(m.x, m.y); return; }
  if (how === 'ord') { for (const m of T.sk) if (m !== c) { const v = lane(M, T, m) * 1.2 + (m.y - y) * .022 + r() * .5 - (y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } } if (y > 30 && y < 86 && l < 42 && r() < (l < 30 ? .65 : .3)) M.tapShoot(r() < .5 ? 0 : r() < .5 ? -1 : 1); else if (r() < .6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && r() < .35) M.tapShoot(0); } return; }
  if (y > 30 && y < 86 && HockeyAI.xg(c.x, y) > .1) { M.tapShoot(r() < .5 ? -1 : 1); return; } const good = (x, y) => (y > 26 ? HockeyAI.xg(x, y) : 0) + 0.02 + clamp((y + 90) / 180, 0, 1) * 0.05, here = good(c.x, y);
  for (const m of T.sk) { if (m === c || y > 25 && m.y < 27 || m.y > 25 && y < 25) continue; let free = 99; for (const o of M.teams[1].sk) free = Math.min(free, hyp(o.x - m.x, o.y - m.y)); const v = lane(M, T, m) ** 2 * good(m.x, m.y) * clamp(.6 + free * .04, .6, 1); if (v > bv) { bv = v; best = m; } }
  if (best && bv > here * 1.15) { M.tapPass(best.x, best.y); if (how === 'one' ? best.y > 50 : best.y > 55 && HockeyAI.xg(best.x, best.y) > .1) M.tapShoot(0); }
}
// Follows a match step by step: every pass somebody is to hit first time, and what comes of it
function watch(M) {
  const V = { rigs: new Map(), gear: () => ({}), feet: new Map() }, past = new Map(); let k = 0, now = null, after = null;
  const net = p => Math.atan2(89 * p.T.dir - p.y, -p.x), ago = (p, s) => { const L = past.get(p) || [], q = L[L.length - 1 - Math.round(s * 60)] || L[0]; return q; };
  const how = (Q, what) => { const who = Q.p.T.person ? 'person' : 'computer'; add(what); add(who + ': ' + what); if (Q.back) add('back: ' + what); if (SHOW) console.log(M.t.toFixed(2), who, Q.p.pos, (Q.p.x * Q.p.T.dir).toFixed(0), (Q.p.y * Q.p.T.dir).toFixed(0), 'hips', Q.h.toFixed(0), what); };
  const there = Q => { const q = ago(Q.p, 0.45), h = q ? q.h : 0; Q.h = h; Q.back = h > 110; add('wanted'); add((Q.p.T.person ? 'person' : 'computer') + ': wanted'); if (Q.back) add('wanted with his back to the net'); else if (h < 60) add('wanted facing the net'); };
  return () => {
    const pk = M.puck, P = pk.pass, m = P && !P.fo && P.to;
    for (const e of M.ev) { // the shot itself: at this very moment, before anything else is looked at
      if (e.k !== 'shot') continue; const p = e.p; let Q = after && after.p === p ? after : now && now.p === p ? now : null;
      if (e.one) { if (!Q) Q = { p }; if (!Q.seen) there(Q); after = now = null; const g = HockeyBody.pose(V, p, M, 1 / 60), C = p.clip, to = C.a + (p.a.left ? 1 : -1) * clipAt(CLIPS.one, 0)[AT.turn + 1], off = Math.abs(angDiff(to, g.F)) * deg; put('off', off); if (off > 60) { add('one-timers more than 60 degrees off'); if (Q.back) add('of them with his back to the net'); } how(Q, 'first time'); }
      else if (Q) { put('seconds from getting it to the shot', M.t - p.gotT); how(Q, M.t - p.gotT < 1.2 ? 'stopped it, then shot' : 'something else'); after = null; }
    }
    if (M.state !== 'play' || M.phase || M.solo) { now = after = null; }
    else {
      if (m && m.pos !== 'G') { const d = m.T.dir, y = m.y * d, want = (m.T.person ? m.T.queue && m.T.queue.k === 'shoot' : P.one) && pk.y * d >= 25 && y >= 29 && y <= 86 && hyp(m.x, 89 * d - m.y) <= 62; if (want && (!now || now.P !== P.t0)) now = { p: m, P: P.t0 }; }
      if (now && pk.c === now.p && !after) { there(now); now.seen = true; after = now; now = null; } else if (now && (pk.c || !P || P.t0 !== now.P)) { if (!pk.shot) { there(now); how(now, 'never got it, or a stick under his'); } now = null; }
      if (after && (pk.c !== after.p || M.t - after.p.gotT > 1.6)) { if (!pk.shot) how(after, pk.c === after.p ? 'something else' : pk.pass && pk.pass.by === after.p ? 'passed it on' : 'lost it'); after = null; }
    }
    if (++k % 2 === 0) { let cut = false; for (const e of M.ev) if (e.k === 'setup' || e.k === 'change') cut = true; if (cut) { V.rigs.clear(); past.clear(); } for (const p of M.players) if (p.pos !== 'G') { const g = HockeyBody.pose(V, p, M, 1 / 60), L = past.get(p) || []; L.push({ h: Math.abs(angDiff(net(p), g.F)) * deg }); if (L.length > 60) L.shift(); past.set(p, L); } }
    // men who wait: set up in there, without the puck, somewhere a shot could be hit from
    if (k % 12 === 0 && M.state === 'play' && pk.c && pk.c.pos !== 'G') { const T = pk.c.T, d = T.dir; if (pk.y * d > 28 && T.entryT > 2.6) for (const p of T.sk) { const y = p.y * d, L = past.get(p); if (p === pk.c || p.fell || y < 45 || y > 84 || !L || !L.length) continue; add('waiting'); if (L[L.length - 1].h > 110) add('waiting with his back to the net'); } }
    M.ev.length = 0;
  };
}
if (RULES) { rules(); process.exit(process.exitCode); }
if (BOX) for (let g = 0; g < N;) { const M = new H.Match({ teams: HockeyTeams, seed: S0 * 1000 + g, user: AI ? -1 : 0, level: AI ? undefined : +LV, solos: false, fouls: 0, auto: true }), see = watch(M); for (let k = 0; k < 6 && g < N; k++, g++) powerplay(M, M.teams[0], M.teams[1], k, see); }
else for (let g = 0; g < N; g++) { const M = new H.Match({ teams: g % 2 ? HockeyTeams : [HockeyTeams[1], HockeyTeams[0]], seed: S0 * 1000 + g, user: AI ? -1 : 0, level: AI ? undefined : +LV, auto: true, solos: !AI }), see = watch(M), play = person(M); add('games'); while (M.state !== 'over' && M.period < 4) { M.step(1 / 120); for (const e of M.ev) if (e.k === 'goal') add(e.team ? 'goals against' : 'goals for'); see(); play(); } }
if (process.env.RAW) console.log(JSON.stringify({ R, A })); else show();

function person(M) { let who = null, nx = 0; return () => { const c = M.puck.c; if (AI || M.state !== 'play') return; if (M.solo) { if (M.solo.me && 89 - M.solo.p.y < 18 && !M.solo.aim) { M.tapShoot(0, 0, true); M.swipe(r() < .5 ? -1 : 1, 1); } return; } if (!c || c.team || c.wind > 0) { if (!c || c.team) who = null; return; } if (who !== c) { who = c; nx = M.t + .45 + r() * .5; } if (M.t >= nx) { nx = M.t + .3; tap(M, c, HOW); } }; }
function powerplay(M, T, O, k, see) {
  M.clock = 1e5; M.period = 2; M.phase = undefined; const Ls = O.def.lines, Ds = O.def.pairs; O.box = [Ls[Ls.length - 1][0], Ds[Ds.length - 1][1]].slice(0, BOX).map(a => ({ a, kind: '', t: M.minor })); for (const S of M.teams) { S.score = 0; for (const p of S.all) p.shT = 0; } M.why = ''; M.offender = -1; M.ev.length = 0; M.setupFaceoff((k % 2 ? 1 : -1) * 22, 69 * T.dir); add('power plays');
  const play = person(M); let n = 0, over = 0, dead = false; while (n++ < 120 * 60 && !dead) { M.step(1 / 120); for (const e of M.ev) { if (e.k === 'release' && !O.box.length) over = M.t; if (e.k === 'goal') { add(e.team === T.id ? 'goals for' : 'goals against'); dead = true; } } see(); play(); if (over && (M.state !== 'play' || M.t > over + 1)) break; }
}
function show() {
  const q = (k, p) => { const L = (A[k] || [0]).slice().sort((a, b) => a - b); return L[Math.min(L.length - 1, L.length * p | 0)]; }, pc = (a, b) => (100 * (R[a] || 0) / (R[b] || 1)).toFixed(1) + '%', n = (A.off || []).length;
  console.log(`${R.games ? R.games + ' games' : R['power plays'] + ' power plays'}, goals ${((R['goals for'] || 0) / (R.games || R['power plays'])).toFixed(3)} for, ${((R['goals against'] || 0) / (R.games || R['power plays'])).toFixed(3)} against`);
  console.log(`one-timers: ${n}; hips off as the puck leaves: median ${q('off', .5).toFixed(0)}, nine in ten under ${q('off', .9).toFixed(0)}; more than 60 degrees: ${(100 * (R['one-timers more than 60 degrees off'] || 0) / (n || 1)).toFixed(1)}% (${R['of them with his back to the net'] || 0} of ${R['one-timers more than 60 degrees off'] || 0} had their back to the net)`);
  console.log(`wanted first time: ${R.wanted}; back to the net 0.45 s before: ${pc('wanted with his back to the net', 'wanted')}, facing it (under 60): ${pc('wanted facing the net', 'wanted')}; men who wait in there with their back to it: ${pc('waiting with his back to the net', 'waiting')}`);
  for (const w of ['person', 'computer']) if (R[w + ': wanted']) console.log('  ' + w.padEnd(9), R[w + ': wanted'], 'wanted: ' + ['first time', 'stopped it, then shot', 'something else', 'passed it on', 'lost it', 'never got it, or a stick under his'].map(k => k + ' ' + pc(w + ': ' + k, w + ': wanted')).join(', '));
  if (A['seconds from getting it to the shot']) console.log(`stopped first: ${q('seconds from getting it to the shot', .1).toFixed(2)} / ${q('seconds from getting it to the shot', .5).toFixed(2)} / ${q('seconds from getting it to the shot', .9).toFixed(2)} s from getting it to the shot (one in ten, half, nine in ten)`);
}
function rules() {}
