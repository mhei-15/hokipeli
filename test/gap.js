// The lines a man takes in on their goalie, seen as the person sees them in 3D: a strip of pictures for each, from 40 ft to 15 ft out, under each how far the goalie is caught out of place (feet, and to which side of the picture the net is open). Pictures gap_<line>_<n>.png.
// Usage: gap.js [seed] [line ...]. GAME=<folder> shows another version of the game, in which he goes straight in
const { chromium } = require('playwright'), path = require('path'), url = require('url').pathToFileURL(path.join(process.env.GAME || path.join(__dirname, '..'), 'index.html')).href, SEED = +process.argv[2] || 3, LINES = process.argv.length > 3 ? process.argv.slice(3) : ['curve', 'weave', 'late', 'straight'], AT = [40, 32, 27, 23, 19, 15];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 393, height: 760 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage(); let bad = 0; p.on('pageerror', e => { bad++; console.log(e.message); });
  await p.addInitScript(s => { Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; let q = [], now = 1000; window.requestAnimationFrame = f => { q.push(f); return 1; }; performance.now = () => now; window.tick = (k = 1, show) => { for (let i = 0; i < k; i++) { const S = window.__k && __k.view.scene; if (S && S.ready) { S.raw = S.raw || S.stage.draw; S.stage.draw = show ? S.raw : () => { }; } now += 1000 / 60; const L = q; q = []; for (const f of L) f(now); } }; }, SEED * 7919);
  await p.goto(url); await p.evaluate(() => tick(30, true)); await p.evaluate(() => { let k = 0; while (!__k.view.scene.whole && k++ < 400) tick(1); }); await p.tap('#drills'); await p.waitForTimeout(450); await p.tap('#shots'); await p.evaluate(() => tick(5));
  for (const line of LINES) {
    await p.evaluate(l => { const M = __k.M; for (let i = 0; i < 60; i++) { M.begin(0); if (!M.solo.line || M.solo.line === l) break; } M.ev.length = 0; __k.cam.follow(M.solo, 0, true); }, line); const say = [];
    for (let i = 0; i < AT.length; i++) { say.push(await p.evaluate(d => { const M = __k.M; let k = 0; while (89 - M.solo.p.y > d && !M.res && k++ < 900) tick(1); tick(1, true); const s = M.solo; return Math.round(89 - s.p.y) + ' ft: ' + (s.off === undefined ? '' : Math.abs(s.off).toFixed(1) + (s.off < 0 ? ' left' : ' right') + (s.push ? ', he pushes' : '')); }, AT[i])); await p.screenshot({ path: path.join(__dirname, `gap_${line}_${i}.png`) }); }
    console.log(line.padEnd(9), say.join(' | '));
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
