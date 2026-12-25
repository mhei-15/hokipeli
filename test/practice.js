// Power play practice: the right men on the ice, a new power play after a goal or when time is up, and nothing of it left in a normal game.
const { chromium } = require('./classic'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'ok   ' : 'BAD  ') + n, x === undefined ? '' : JSON.stringify(x)); };
  await Promise.all([1, 2].map(async men => {
    const c = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = [], id = '5 on ' + (5 - men) + ': '; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.join(__dirname, '../index.html')); await p.waitForTimeout(900); if (men === 1) await p.screenshot({ path: 'test/practice_menu.png' });
    const is = () => p.evaluate(() => ({ st: __k.M.state, n: __k.M.teams.map(T => T.sk.length), box: __k.M.teams.map(T => T.box.length), y: Math.round(__k.M.puck.y), x: Math.round(__k.M.puck.x), score: __k.M.teams.map(T => T.score), bug: ['s0', 's1', 'per', 'clk'].map(i => document.getElementById(i).textContent).join(' '), strip: document.getElementById('strip').textContent, mode: __k.mode })), until = f => p.waitForFunction(f, null, { timeout: 25000 });
    await p.evaluate(() => { __k.opts.rep = 0; }); await p.tap('#drills'); await p.tap(men === 1 ? '#pp4' : '#pp3'); await p.waitForTimeout(500); let s = await is(); ok(id + 'starts a man up, faceoff in their zone', s.n[0] === 5 && s.n[1] === 5 - men && s.box[1] === men && s.st === 'faceoff' && s.y === 69 && s.bug === '0 0 Try 1', s);
    await until(() => __k.M.state === 'play'); await p.waitForTimeout(400); await p.screenshot({ path: 'test/practice_5on' + (5 - men) + '.png' });
    const won = () => p.evaluate(() => __k.M.teams.map(T => T.st.fo).join('-')); ok(id + 'the faceoff is won', await won() === '1-0', await won());
    // a stoppage does not end the power play
    await p.evaluate(() => { __k.M.whistle('offside', 20, 20); }); await until(() => __k.M.state === 'faceoff'); s = await is(); ok(id + 'goes on after a stoppage', s.n[1] === 5 - men && s.y === 20 && / 1$/.test(s.bug), s.bug);
    // time runs out
    await until(() => __k.M.state === 'play'); await p.evaluate(() => { for (const x of __k.M.teams[1].box) x.t = 0.1; }); await until(() => __k.M.teams[1].sk.length === 5); ok(id + 'they get their men back', true); await until(() => __k.M.state === 'faceoff'); s = await is(); ok(id + 'time up: the next one, other side', s.n[1] === 5 - men && s.x === 22 && s.y === 69 && s.bug === '0 0 Try 2', s);
    // a goal for, with its replay, then one against
    for (const [e, want] of [[1, '1 0 Try 3'], [-1, '1 1 Try 4']]) { await p.evaluate(r => { __k.opts.rep = r; }, e > 0 ? 1 : 0); await until(() => __k.M.state === 'play'); await p.waitForTimeout(1200); await p.evaluate(e => { __k.M.goal(e); }, e); await p.waitForTimeout(100); await until(() => __k.M.state === 'faceoff' && __k.mode === 'play'); s = await is(); ok(id + 'goal ' + (e > 0 ? 'for' : 'against'), s.n[1] === 5 - men && s.y === 69 && s.bug === want && !s.score[0] && !s.score[1], s); }
    ok(id + 'so were all the others', /^[1-9]\d*-0$/.test(await won()), await won());
    // out of it and into a normal game
    await p.tap('#pause'); await p.tap('#quit'); await p.waitForTimeout(200); await p.tap('#play'); await p.waitForTimeout(400); s = await is(); ok(id + 'a quick game is a normal game', s.n.join() === '5,5' && s.y === 0 && /^0 0 1st \d:\d\d$/.test(s.bug) && await p.evaluate(() => __k.M.foulRate > 0 && __k.M.wins < 0), s); ok(id + 'no errors', !errs.length, errs); await c.close();
  }));
  await b.close(); if (bad) { console.log(bad + ' BAD'); process.exit(1); }
})();
