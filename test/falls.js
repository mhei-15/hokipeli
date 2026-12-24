// A man knocked down, close up in 3D, each way of falling moment by moment: test/falls.jpg. The other man is the one who hit him. Usage: falls.js [yaw] [pitch] [kinds]
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 330, height: 330 }, deviceScaleFactor: 1 })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(require('url').pathToFileURL(path.join(__dirname, '../skater3d.html')).href, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__3, null, { timeout: 60000, polling: 200 });
  const img = await p.evaluate(([yaw, pitch, kinds]) => {
    window.requestAnimationFrame = () => 0; const T = __3, cv = document.getElementById('c'), W = 330, N = 9, out = document.createElement('canvas'); out.width = W * N; out.height = W * kinds.length; const g = out.getContext('2d');
    kinds.forEach((k, row) => {
      T.set('who', 'one'); T.start(); const M = T.M, c = T.me, pk = M.puck; HockeyAI.update = () => { M.clock = 99; M.state = 'play'; c.tx = c.x + 9; c.ty = c.y; c.urg = 0.6; }; M.pickups = () => { }; const wall = k === 'wall' || k === 'knees';
      const back = k === 'back' || k === 'wall'; M.place(c, wall ? 33 : 0, 5); c.face = c.hip = back ? Math.PI : 0; c.vx = back ? -9 : 9; T.view.rigs.clear(); Object.assign(pk, { c: null, x: -30, y: 80, vx: 0, vy: 0, z: 0, pass: null, shot: null, inNet: false }); HockeyAI.update = () => { M.clock = 99; M.state = 'play'; c.tx = c.x + (back ? -9 : 9); c.ty = c.y; c.urg = 0.5; }; T.step(14);
      c.vx = 15; M.fall(c, 0, back ? 3.1 : 0.1, wall, Hockey.board(c.x, c.y)); c.fell.k = k; c.fell.dur = 1.7; c.stun = 1.7; let was = 0;
      [0.02, 0.12, 0.24, 0.38, 0.6, 1.0, 1.32, 1.52, 1.75].forEach((t, i) => { T.step(Math.round((t - was) * 120)); was = t; T.cam(yaw, pitch, 0.92); T.draw(1e-6); g.drawImage(cv, i * W, row * W, W, W); g.fillStyle = '#d00'; g.font = '700 20px sans-serif'; g.fillText(k + ' ' + t, i * W + 8, row * W + 22); });
    });
    return out.toDataURL('image/jpeg', 0.9); }, [+process.argv[2] || 1.57, +process.argv[3] || 0.2, process.argv[4] ? process.argv[4].split(',') : ['back', 'front', 'knees', 'wall']]);
  require('fs').writeFileSync(path.join(__dirname, 'falls.jpg'), Buffer.from(img.split(',')[1], 'base64')); console.log('errors', errs); await b.close();
})();
