// Real hits in the 3D look, as the person sees them: strips of 1.2 s round a hit, test/hits3d.jpg. Usage: hits3d.js [how many] [seed] [all]: without "all" only those that knock a man down
const { chromium } = require('playwright'), path = require('path'), N = +process.argv[2] || 4, seed = +process.argv[3] || 3, all = process.argv[4] === 'all';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 402, height: 758 }, deviceScaleFactor: 1 })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(s => { localStorage.setItem('kaukalo.gfx', '1'); Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; let q = [], now = 1000; window.requestAnimationFrame = f => { q.push(f); return 1; }; performance.now = () => now; window.tick = (k = 1, show) => { for (let i = 0; i < k; i++) { const S = window.__k && __k.view.scene; if (S && S.ready) { S.raw = S.raw || S.stage.draw; S.stage.draw = show ? S.raw : () => { }; } now += 1000 / 60; const L = q; q = []; for (const f of L) f(now); } }; }, seed);
  await p.goto('file://' + path.resolve(__dirname, '../index.html'), { waitUntil: 'commit' }); await p.waitForFunction(() => window.__k, null, { polling: 100 }); await p.evaluate(() => { let k = 0; while (!__k.view.scene.ready && k++ < 60) tick(1, true); });
  const img = await p.evaluate(([N, all]) => {
    const W = 260, K = 9, out = document.createElement('canvas'); out.width = W * K; out.height = W * N; const g = out.getContext('2d'); __k.play(-1); let row = 0, n = 0;
    while (row < N && n++ < 40000) { let who = null; const v = __k.view, E = v.event; v.event = function (e, M) { if (e.k === 'hit' && (all || e.big)) who = e.p; return E.call(this, e, M); }; tick(1); v.event = E; if (!who) continue;
      for (let i = 0; i < K; i++) { tick(i ? 9 : 1, true); const s = v.toScreen(who.x, who.y, 3), r = 75; g.drawImage(v.cv3, s[0] - r, s[1] - r, r * 2, r * 2, i * W, row * W, W, W); } g.fillStyle = '#d00'; g.font = '700 18px sans-serif'; g.fillText(who.a.name + ' ' + (who.fell ? who.fell.k : ''), 6, row * W + 20); row++; tick(120); }
    return out.toDataURL('image/jpeg', 0.9); }, [N, all]);
  require('fs').writeFileSync(path.join(__dirname, 'hits3d.jpg'), Buffer.from(img.split(',')[1], 'base64')); console.log('errors', errs); await b.close();
})().catch(e => { console.log(String(e).slice(0, 600)); process.exit(1); });
