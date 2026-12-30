// Power play practice without end: the right men on the ice, a new power play whenever the puck is out, the whistle blows, time is up or somebody scores, and nothing of it left in a normal game.
const { chromium } = require('./classic'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'ok   ' : 'BAD  ') + n, x === undefined ? '' : JSON.stringify(x)); };
  await Promise.all([1, 2].map(async men => {
    const c = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = [], id = '5 on ' + (5 - men) + ': '; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.join(__dirname, '../index.html')); await p.waitForTimeout(900); if (men === 1) await p.screenshot({ path: 'test/practice_menu.png' });
    const is = () => p.evaluate(() => ({ st: __k.M.state, n: __k.M.teams.map(T => T.sk.length), box: __k.M.teams.map(T => T.box.length), y: Math.round(__k.M.puck.y), x: Math.round(__k.M.puck.x), score: __k.M.teams.map(T => T.score), bug: ['s0', 's1', 'per', 'clk'].map(i => document.getElementById(i).textContent).join(' '), strip: document.getElementById('strip').textContent, mode: __k.mode })), until = f => p.waitForFunction(f, null, { timeout: 25000 });
    await p.evaluate(() => { __k.opts.rep = 0; }); await p.tap('#drills'); await p.waitForTimeout(450); await p.tap(men === 1 ? '#pp4' : '#pp3'); await p.waitForTimeout(500); let s = await is(); ok(id + 'starts a man up, faceoff in their zone', s.n[0] === 5 && s.n[1] === 5 - men && s.box[1] === men && s.st === 'faceoff' && s.y === 69 && s.bug === '0 0 Try 1', s);
    await until(() => __k.M.state === 'play'); await p.waitForTimeout(400); await p.screenshot({ path: 'test/practice_5on' + (5 - men) + '.png' });
    const won = () => p.evaluate(() => __k.M.teams.map(T => T.st.fo).join('-')); ok(id + 'the faceoff is won', await won() === '1-0', await won());
    // whatever ends an attack: said, and the next one, from the other side, with a full penalty. The box is run down a little before each. Goals and tries are kept
    let n = 1, g = [0, 0]; const said = () => p.evaluate(() => document.getElementById('call').classList.contains('on') && document.getElementById('call').firstElementChild.textContent), next = async (what, word) => {
      const w = word && await until(() => __k.M.state === 'dead').then(said); await until(() => __k.M.state === 'faceoff' && __k.mode === 'play'); s = await is(); n++; const left = await p.evaluate(() => __k.M.teams[1].box.map(x => x.t === __k.M.minor));
      ok(id + what, (!word || w === word) && s.n.join() === [5, 5 - men].join() && s.box.join() === [0, men].join() && left.every(x => x) && s.y === 69 && s.x === (n % 2 ? -22 : 22) && s.bug === `${g[0]} ${g[1]} Try ${n}` && !s.score[0] && !s.score[1], [w, s.bug, s.n, s.box, left, s.x, s.y]); await until(() => __k.M.state === 'play'); };
    const down = () => p.evaluate(() => { for (const x of __k.M.teams[1].box) x.t -= 8; }), out = team => p.evaluate(team => { const M = __k.M, k = M.puck; k.c = k.pass = k.shot = null; k.last = M.teams[team].sk[0]; Object.assign(k, { x: 5, y: 21, vx: 0, vy: -40, z: 0, vz: 0 }); }, team);
    await down(); await out(1); await next('cleared', 'Cleared'); await down(); await out(0); await next('taken out by the own men', 'Out of the zone');
    for (const [why, word] of [['cover', 'Covered'], ['save', 'Save'], ['offside', 'Offside']]) { await down(); await p.evaluate(w => { __k.M.whistle(w, 20, 20); }, why); await next('whistle, ' + why, word); }
    // time runs out
    await p.evaluate(() => { for (const x of __k.M.teams[1].box) x.t = 0.1; }); await until(() => __k.M.teams[1].sk.length === 5); await next('time up', 'Time is up');
    // a goal for, with its replay, then one against
    for (const e of [1, -1]) { await p.evaluate(r => { __k.opts.rep = r; }, e > 0 ? 1 : 0); await p.evaluate(e => { __k.M.goal(e); }, e); g[e > 0 ? 0 : 1]++; await p.waitForTimeout(100); await next('goal ' + (e > 0 ? 'for' : 'against')); }
    ok(id + 'all the faceoffs were won', /^[1-9]\d*-0$/.test(await won()), await won());
    // out of it and into a normal game
    await p.tap('#pause'); await p.tap('#quit'); await p.waitForTimeout(200); await p.tap('#quick-b'); await p.waitForTimeout(450); await p.tap('#play'); await p.waitForTimeout(400); s = await is(); ok(id + 'a quick game is a normal game', s.n.join() === '5,5' && s.y === 0 && /^0 0 1st \d:\d\d$/.test(s.bug) && await p.evaluate(() => __k.M.foulRate > 0 && __k.M.wins < 0), s); ok(id + 'no errors', !errs.length, errs); await c.close();
  }));
  await b.close(); if (bad) { console.log(bad + ' BAD'); process.exit(1); }
})();
