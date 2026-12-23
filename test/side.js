// the TV camera: a goal replay on an upright phone and with the phone on its side, pictures at the same moments. Usage: side.js [seed] [upright|sideways]
const { chromium } = require('playwright'), path = require('path'), url = require('url').pathToFileURL(path.join(__dirname, '../index.html')).href, SEED = +process.argv[2] || 4;
const run = async (b, name, viewport) => {
  const c = await b.newContext({ viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n')[1]));
  await p.addInitScript(s => { Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; window.__q = []; window.requestAnimationFrame = f => { window.__q.push(f); return 1; }; window.__now = 1000; window.__tick = n => { for (let i = 0; i < n; i++) { window.__now += 1000 / 60; const q = window.__q; window.__q = []; for (const f of q) f(window.__now); } }; }, SEED);
  await p.goto(url); await p.waitForTimeout(400);
  const o = await p.evaluate(() => { __tick(2); __k.play(-1); const d = __k.view.draw; __k.view.draw = () => { }; let n = 0; while (__k.mode !== 'replay' && n++ < 40000) { __tick(1); if (__k.mode === 'end') __k.play(-1); } __k.view.draw = d; const r = __k.rep; return r && { side: r.side, n: r.n, shot: r.shot, end: r.end }; });
  if (!o) { console.log(name, 'no goal'); return; } let ms = [];
  for (const [i, at] of [o.n + 30, o.shot - 60, o.shot + 20, o.shot + 42, Math.round((o.shot + o.end) / 2), o.end - 70, o.end - 8].entries()) {
    const m = await p.evaluate(at => { const t = performance.now(); let n = 0; while (__k.rep && __k.rep.n < at) { __tick(1); n++; } __k.view.g.getImageData(0, 0, 1, 1); return n ? (performance.now() - t) / n : 0; }, at); if (m) ms.push(m.toFixed(1)); await p.screenshot({ path: path.join(__dirname, `s_${name}${i}.png`) });
  }
  const done = await p.evaluate(() => { let n = 0; while (__k.mode === 'replay' && n++ < 2000) __tick(1); return __k.mode; }); console.log(name, JSON.stringify(o), 'ms a frame here', ms.join(' '), 'then', done, 'errors', errs); await c.close();
};
(async () => { const b = await chromium.launch(), L = [['upright', { width: 390, height: 740 }], ['sideways', { width: 740, height: 390 }]].filter(l => !process.argv[3] || l[0] === process.argv[3]); await Promise.all(L.map(l => run(b, ...l))); await b.close(); })();
