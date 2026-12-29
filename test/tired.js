// Stuck in the own zone, and tired: does it pay to pass the puck around in there and wear the defenders out? How much speed both teams have lost by how long a stay lasts, how often shots go in by how long
// the puck has been in there, all at even strength, and goals of persons with a habit each: ord (the ordinary person of balance.js) and wait (the same, but only passes for the first 8 s of a stay; WAIT=<seconds> in front for another number). Also how often the bar is there, and how empty it gets.
// Usage: tired.js <games> <first seed> <level|ai> [ord|wait]. RAW=1, tired.js sum <files> and GAME=<folder> as with the others, TUNE='{"STUCK":4}' tries other numbers for TIRED in engine.js
// tired.js rules (Node only): who tires and who does not, and what a rest is worth. tired.js page [classic] (Playwright): the bar for either team, on a yellow, a white and a dark sweater, on three phones: test/tired.jpg. The men themselves are in film3d.js, `tired` and `spent`
if (process.argv[2] === 'page') { page(); return; }
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require((process.env.GAME ? require('path').resolve(process.env.GAME) : '..') + '/js/' + f + '.js');
const H = Hockey, AI = HockeyAI, { clamp } = H, hyp = Math.hypot; let R = {}, n = 0;
const add = (k, v = 1) => R[k] = (R[k] || 0) + v;
if (process.argv[2] === 'sum') { for (const f of process.argv.slice(3)) { const z = JSON.parse(require('fs').readFileSync(f, 'utf8').trim().split('\n').pop()); n += z.n; for (const k in z.R) add(k, z.R[k]); } show(); process.exit(); }
if (process.argv[2] === 'rules') { rules(); process.exit(); }
const N = +process.argv[2] || 12, S0 = +(process.argv[3] || 1), LV = process.argv[4] || '1', ai = LV === 'ai', HOW = process.argv[5] || 'ord', WAIT = +process.env.WAIT || 8;
if (process.env.TUNE) Object.assign(H.TIRED, JSON.parse(process.env.TUNE)); const slow = p => H.weary ? H.weary(p) : clamp((p.shT - 24) / 260, 0, 0.09), bin = t => t < 5 ? '0 to 5 s' : t < 10 ? '5 to 10 s' : '10 s or longer', mean = L => L.reduce((a, b) => a + b, 0) / L.length;
for (let g = 0; g < N; g++) {
  let sd = (S0 + g) * 7919; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; n++;
  const M = new H.Match({ teams: g % 2 ? HockeyTeams : [HockeyTeams[1], HockeyTeams[0]], seed: S0 + g, user: ai ? -1 : 0, level: ai ? undefined : +LV, auto: true }), T = M.teams[0], J = [{ t: 0 }, { t: 0 }]; let who = null, nx = 0, k = 0, last = null;
  while (M.state !== 'over' && M.period < 4) {
    M.step(1 / 120); const pk = M.puck, c = pk.c; k++;
    for (const e of M.ev) {
      if (e.k === 'shot') { const U = e.p.T, w = ai ? '' : U.id ? 'computer: ' : 'you: '; last = { k: w + (M.up(U) || M.teams.some(q => q.out) ? 'not even' : bin(J[U.id].t)), t: M.t, u: U.id }; add(last.k + ' | shots'); }
      if (e.k === 'goal') { add(ai ? 'goals' : e.team ? 'goals against' : 'goals for'); if (last && last.u === e.team && M.t - last.t < 2) add(last.k + ' | goals'); last = null; }
    } M.ev.length = 0;
    if (M.state !== 'play') { who = null; for (const j of J) { j.t = 0; j.at = 0; } continue; }
    add('time in play', 1 / 120);
    for (const U of M.teams) { const j = J[U.id], O = M.teams[1 - U.id], w = ai ? '' : U.id ? 'computer in there: ' : 'you in there: ', even = !M.up(U) && !U.out && !O.out;
      if (pk.y * U.dir > 25) { j.t += 1 / 120; if (even) for (const s of [5, 8, 12, 16]) if (j.t >= s && !(j.at >= s)) { j.at = s; add(w + `after ${String(s).padStart(2)} s | stays`); add(w + `after ${String(s).padStart(2)} s | their loss`, mean(O.sk.map(slow)) * 100); add(w + `after ${String(s).padStart(2)} s | own loss`, mean(U.sk.map(slow)) * 100); } if (even) add('time in a zone, even', 1 / 120); }
      else { j.t = 0; j.at = 0; }
      if (M.stamina && k % 12 === 0) { const b = M.stamina(O), v = ai ? 'bar: ' : O.id ? 'bar, computer: ' : 'bar, you: '; if (b !== null) { add(v + 'seconds', .1); if (!j.bar) add(v + 'times'); if (b < .5) { add(v + 'under a half, seconds', .1); } if (b < .25) { add(v + 'under a quarter, seconds', .1); if (!j.red) { j.red = 1; add(v + 'under a quarter, times'); } } j.bar = 1; } else j.bar = j.red = 0; } }
    if (ai) continue; if (!c || c.team || c.wind > 0) { if (!c || c.team) who = null; continue; }
    if (who !== c) { who = c; nx = M.t + .45 + r() * .5; } if (M.t < nx) continue; nx = M.t + .3; const y = c.y, d = hyp(c.x, 89 - y); let best = null, bv = -9;
    for (const m of T.sk) if (m !== c) { const v = AI.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - y) * .022 + r() * .5 - (y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } }
    const hold = HOW === 'wait' && y > 25 && J[0].t < WAIT;
    if (!hold && y > 30 && y < 86 && d < 42 && r() < (d < 30 ? .65 : .3)) M.tapShoot(r() < .5 ? 0 : r() < .5 ? -1 : 1); else if (r() < .6) { M.tapPass(best.x, best.y); if (!hold && best.y > 50 && best.y < 85 && r() < .35) M.tapShoot(0); }
  }
}
if (process.env.RAW) console.log(JSON.stringify({ R, n })); else show();
function show() {
  console.log(n + ' games'); for (const k of Object.keys(R).sort()) { const [a, b] = k.split(' | '); if (b === 'own loss' || b === 'goals') continue; const f = x => (x / n).toFixed(2);
    if (b === 'their loss') { const s = R[a + ' | stays']; console.log('  ' + a.padEnd(44), `${s} stays, speed lost: the team that is stuck ${(R[k] / s).toFixed(1)}%, the other ${(R[a + ' | own loss'] / s).toFixed(1)}%`); } else if (b === 'shots') console.log('  ' + ('shots, ' + a).padEnd(44), `${f(R[k])} a game, ${((R[a + ' | goals'] || 0) / R[k] * 100).toFixed(1)}% go in (${R[k]})`); else if (!b) console.log('  ' + a.padEnd(44), f(R[k])); }
}

// Posed: the puck kept in the corner of one end by whoever is told to, nobody else moved about
function rules() { const mean = L => L.reduce((a, b) => a + b, 0) / L.length;
  let bad = 0, M; const ok = (what, v, x) => { if (!v) bad++; console.log((v ? 'ok   ' : 'BAD  ') + what, x === undefined ? '' : x); }, near = (a, b, e) => Math.abs(a - b) < e;
  // s seconds with the puck in the end of team 1, in the hands of whichever team has it; everybody has been out for `from` seconds
  const stay = (s, o = {}) => { const M = new H.Match({ teams: HockeyTeams, seed: 5, user: -1 }), [A, B] = M.teams; M.state = 'play'; M.puck.hidden = false; if (o.pre) o.pre(M); for (const T of M.teams) for (const p of T.sk) p.shT = o.from || 0; const who = o.own ? B : A;
    for (let i = 0; i < s * 120; i++) { const c = who.sk[1], pk = M.puck; M.clock = 60; M.state = 'play'; M.delayed = null; for (const T of M.teams) { if (!o.pre) T.box = []; T.score = 0; T.post = T.play = 1; } if (pk.c !== c) { pk.c = c; pk.pass = pk.shot = null; pk.inNet = false; c.gotT = M.t; } c.fell = null; c.x = 34 * A.dir; c.y = 74 * A.dir; c.vx = c.vy = 0; c.wind = 0; c.thinkT = M.t + 1; for (const T of M.teams) for (const p of T.sk) p.sub = null; pk.x = c.x; pk.y = c.y + 2; M.step(1 / 120); M.ev.length = 0; } return M; };
  const loss = T => mean(T.sk.map(H.weary)) * 100, out = T => mean(T.sk.map(p => p.shT));
  M = stay(12); ok('stuck for 12 s they are far more tired than the others', out(M.teams[1]) > 2.5 * out(M.teams[0]), M.teams.map(out).map(x => x.toFixed(1)).join(' and ')); ok('and have lost at least twice as much speed', loss(M.teams[1]) >= 2 * loss(M.teams[0]) && loss(M.teams[1]) > 4, M.teams.map(loss).map(x => x.toFixed(1) + '%').join(' and '));
  M = stay(12, { from: 24 }); ok('the same after 24 s on the ice', loss(M.teams[1]) >= 2 * loss(M.teams[0]), M.teams.map(loss).map(x => x.toFixed(1) + '%').join(' and '));
  M = stay(12); ok('the bar is theirs, and nobody else has one', M.stamina(M.teams[1]) < .7 && M.stamina(M.teams[0]) === null, M.stamina(M.teams[1])); M = stay(2); ok('none in the first moments', M.stamina(M.teams[1]) === null);
  M = stay(12, { own: true }); ok('whoever has the puck in his own zone tires as always', out(M.teams[1]) < 14, out(M.teams[1]).toFixed(1));
  M = stay(12, { pre: M => { const T = M.teams[1]; T.box = [{ a: T.sk[0].a, kind: '', t: 99 }]; M.refit(T); } }); ok('a man short as always, and no bar', out(M.teams[1]) < 14 && M.stamina(M.teams[1]) === null, out(M.teams[1]).toFixed(1));
  M = stay(12, { pre: M => { M.period = 4; for (const T of M.teams) M.refit(T); } }); ok('in overtime too', out(M.teams[1]) < 14 && M.stamina(M.teams[1]) === null, out(M.teams[1]).toFixed(1));
  M = stay(14, { from: 20 }); { const T = M.teams[1], a = T.sk[0].a, w = T.sk[0].shT; ok('off, and straight back on: as tired as before', near(M.unrested(T, a), w, .5), w.toFixed(1)); M.t += 10; const k = M.unrested(T, a); ok('after ten seconds on the bench a little better, not fresh', k > 20 && k < w - 8, k.toFixed(1)); M.t += 50; ok('after a minute fresh', M.unrested(T, a) === 0);
    M.t -= 50; const p = T.sk[1]; p.a = null; M.dress(T); ok('whoever comes on again soon is still tired', T.sk.some(p => p.shT > 20)); const f = T.all.map(p => p.a); ok('nobody twice on the ice', new Set(T.sk.map(p => p.a)).size === 5); }
  M = stay(12); M.clock = .001; M.step(1 / 120); ok('a new period, new legs', M.state === 'break' && !M.teams[1].rest.length && M.teams[1].sk.every(p => !p.shT) && !M.teams[1].pin);
  M = stay(12); { const C = M.copy(), T = C.teams[1]; ok('all of it is in a copy', T.rest.length === M.teams[1].rest.length && T.pin === M.teams[1].pin && T.sk.every(p => T.rest.some(r => r.a === p.a && r.w === p.shT))); }
  M = stay(6, { pre: M => { for (const T of M.teams) { T.box = [{ a: T.sk[0].a, kind: '', t: 99 }]; } for (const T of M.teams) M.refit(T); } }); ok('four on four nobody can change, and nobody is worn out', out(M.teams[1]) < 8 && M.stamina(M.teams[1]) === null, out(M.teams[1]).toFixed(1));
  // whoever comes on is better off than the man he comes on for, also with two lines and two pairs only, where the bench is soon as tired as the ice. Two computers, real play
  for (const [lines, pairs] of [[3, 3], [2, 2]]) { const n = { in: 0, worse: 0, again: 0, whistles: 0, back: 0, twice: 0 }; for (let g = 0; g < 3; g++) { const M = new H.Match({ teams: HockeyTeams.map(d => Object.assign({}, d, { lines: d.lines.slice(0, lines), pairs: d.pairs.slice(0, pairs) })), seed: 900 + g, user: -1 }), was = new Map(); while (M.state !== 'over' && M.period < 4) { for (const T of M.teams) for (const p of T.sk) { const w = was.get(p) || was.set(p, { at: -9 }).get(p); w.a = p.a; w.t = p.shT; } const st = M.state; if (st === 'play') for (const T of M.teams) T.old = T.sk.map(p => [p, p.a, p.shT]); M.step(1 / 120); for (const T of M.teams) if (new Set(T.sk.map(p => p.a)).size < T.sk.length) n.twice++; if (st === 'dead' && M.state === 'faceoff') for (const T of M.teams) if (T.sk.length === 5 && T.old.length === 5 && !M.up(T)) { n.whistles++; for (const [p, a, w] of T.old) if (p.a !== a && p.shT > w + 5 && !T.sk.some(q => q.a === a) /* he is gone, not only in another place: a whistle that finishes half a change puts the new line where it belongs */) n.back++; } const seen = new Set(); /* two of a team can come on in the same step: each is counted once */ for (const e of M.ev) if (e.k === 'change') { const p = M.teams[e.team].sk.find(p => was.get(p) && was.get(p).a !== p.a && !seen.has(p)); if (!p) continue; seen.add(p); const w = was.get(p); n.in++; if (p.shT > w.t - 10) n.worse++; if (M.t - w.at < 3) n.again++; w.at = M.t; } M.ev.length = 0; } }
    ok(`${lines} lines: nobody changes for a man as tired as himself, or straight back again`, n.in > 20 && !n.worse && !n.again && !n.back && !n.twice, JSON.stringify(n)); } console.log(bad ? bad + ' BAD' : 'all well'); process.exitCode = bad ? 1 : 0;
}
async function page() {
  const { chromium } = require('playwright'), path = require('path'), classic = process.argv.includes('classic'), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = [], shots = [];
  for (const [w, h] of [[390, 740], [320, 568], [844, 390]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); await require('./classic').pages(c, classic ? 0 : 1); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(require('url').pathToFileURL(path.join(__dirname, '../index.html')).href); await p.waitForFunction(() => window.__k && (__k.view.scene === undefined || !__k.view.scene || __k.view.scene.whole || __k.view.scene.ready), null, { timeout: 60000 }); await p.evaluate(() => document.fonts.ready);
    for (const [i, [left, kit, short]] of [[.85, 0, 'KAL'], [.5, 0, 'KAL'], [.2, 0, 'KAL'], [.5, 1, 'HIF'], [.2, 1, 'HIF'], [.45, 2, 'INA'], [.2, 2, 'INA']].entries()) {
      const r = await p.evaluate(([left, kit, short]) => { const step = () => 0; if (!window.kept) { window.kept = requestAnimationFrame; __k.play(0, 0); } const M = __k.M, i = kit === 2 ? 1 : 0, T = M.teams[i], K = [{ body: '#f7c600', dark: '#c79f00', trim: '#111111', num: '#111111' }, { body: '#15151b', dark: '#000000', trim: '#c8102e', num: '#ffffff' }, { white: true, body: '#f3f5f7', dark: '#b9c4ce', trim: '#1d6f8f', num: '#16324a' }][kit];
        HockeyLook.wear(i ? 'foe' : 'club', Object.assign({}, T.def.kit, K)); document.getElementById('n' + i).textContent = short; M.state = 'play'; M.phase = ''; M.puck.hidden = false; M.stamina = U => U === T ? left : null; M.step = () => { }; return null; }, [left, kit, short]);
      await p.waitForTimeout(900); const e = await p.evaluate(() => { const l = document.getElementById('legs'), r = l.getBoundingClientRect(), f = l.firstElementChild.getBoundingClientRect(), i = l.classList.contains('off'), n = document.getElementById('bug').getBoundingClientRect(); return { off: i, x: r.left - n.left, w: r.width, part: f.width / r.width, h: f.height, under: n.bottom - r.bottom, cls: l.className }; });
      if (e.off || Math.abs(e.part - left) > .02 || e.h < 6 || Math.abs(e.under) > .5) errs.push(`${w}x${h} ${short} ${left}: ` + JSON.stringify(e)); shots.push([i, w, await p.screenshot({ clip: { x: w / 2 - 160, y: 0, width: 320, height: 84 } })]);
    }
    await p.evaluate(() => { __k.M.stamina = () => null; __k.M.t += 5; }); await p.waitForTimeout(700); if (!await p.evaluate(() => document.getElementById('legs').classList.contains('off'))) errs.push('it stays'); await c.close();
  }
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); await p.setContent('<body style="margin:0;background:#fff;display:grid;grid-template-columns:repeat(3,320px);gap:6px">' + [0, 1, 2, 3, 4, 5, 6].flatMap(i => shots.filter(s => s[0] === i).map(s => `<img width=320 src="data:image/png;base64,${s[2].toString('base64')}">`)).join('')); await p.screenshot({ path: path.join(__dirname, 'tired.jpg'), type: 'jpeg', quality: 92 });
  console.log(errs.length ? 'BAD ' + errs.join('\n') : 'all well', 'test/tired.jpg'); await b.close(); process.exit(errs.length ? 1 : 0);
}
