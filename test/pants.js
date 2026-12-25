// The legs of a skater in 3D through a stride, from behind, from the side and as in play: test/pants.jpg
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 700, height: 700 }, deviceScaleFactor: 1 })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/googleapis/, r => r.abort()); await p.goto(require('url').pathToFileURL(path.join(__dirname, '../skater3d.html')).href, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__3, null, { timeout: 60000, polling: 200 });
  const img = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; const T = __3, cv = document.getElementById('c'), W = 300, N = 8, V = [['behind', -1.57, 0.12], ['side', 3.14, 0.1], ['in play', -1.57, 0.7], ['ahead', 1.4, 0.12]], out = document.createElement('canvas'); out.width = W * N; out.height = W * V.length; const g = out.getContext('2d');
    V.forEach(([name, yaw, pitch], row) => { T.set('who', 'one'); T.start(); const M = T.M, c = T.me; HockeyAI.update = () => { M.clock = 99; M.state = 'play'; c.thru = true; c.tx = c.x; c.ty = c.y + 40; c.urg = 1; c.look = [c.x, c.y + 40]; }; M.pickups = () => { }; M.place(c, 0, -60); c.face = c.hip = Math.PI / 2; c.vy = 12; T.view.rigs.clear(); Object.assign(M.puck, { c: null, x: -30, y: 80, vx: 0, vy: 0 }); T.step(90);
      for (let i = 0; i < N; i++) { T.step(12); T.cam(yaw, pitch, 1); T.draw(1e-6); g.drawImage(cv, 130, 240, 440, 440, i * W, row * W, W, W); } g.fillStyle = '#d00'; g.font = '700 20px sans-serif'; g.fillText(name, 8, row * W + 22); });
    return out.toDataURL('image/jpeg', 0.9); });
  require('fs').writeFileSync(path.join(__dirname, 'pants.jpg'), Buffer.from(img.split(',')[1], 'base64')); console.log('errors', errs); await b.close();
})();
