// the 3D models close up, to be laid beside photographs: test/looks.jpg. A skater standing, ready, carrying the puck and at speed, each from the side, from ahead and from half behind; then the goalie standing and down. Usage: looks.js [close], for the goalie from closer up as well
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 460, height: 460 }, deviceScaleFactor: 1 })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(require('url').pathToFileURL(path.join(__dirname, '../skater3d.html')).href); await p.waitForFunction(() => window.__3, null, { timeout: 60000, polling: 200 });
  const img = await p.evaluate(close => {
    window.close3 = close; window.requestAnimationFrame = () => 0; const T = __3, cv = document.getElementById('c'), W = 460, out = document.createElement('canvas'); out.width = W * 6; out.height = W * (window.close3 ? 4 : 3); const g = out.getContext('2d'); let n = 0;
    const shot = (name, yaw, pitch, d) => { T.cam(yaw, pitch, d); T.draw(1e-6); const x = (n % 6) * W, y = Math.floor(n / 6) * W; g.drawImage(cv, x, y, W, W); g.fillStyle = '#d00'; g.font = '700 22px sans-serif'; g.fillText(name, x + 8, y + 24); n++; };
    for (const [name, v, puck] of [['standing', 0, 0], ['ready', 7, 0], ['carrying', 14, 1], ['at speed', 24, 0]]) {
      T.set('who', 'one'); T.start(); const M = T.M, c = T.me, pk = M.puck; HockeyAI.update = () => { M.clock = 99; M.state = 'play'; c.thru = v > 0; c.tx = c.x; c.ty = c.y + v * 1.5; c.urg = v / 28; c.look = [c.x - 6, c.y + 40]; }; M.pickups = () => { }; M.place(c, 0, 5); c.a = Object.assign({}, c.a, { left: true }); c.face = c.hip = Math.PI / 2; c.vy = v; T.view.rigs.clear(); Object.assign(pk, { c: puck ? c : null, x: puck ? -1.5 : -30, y: puck ? 9 : 80, vx: 0, vy: 0, z: 0, pass: null, shot: null, inNet: false }); T.step(v > 20 ? 124 : 110);
      shot(name, 3.14, 0.08, 0.92); shot(name + ", ahead", 1.75, 0.1, 0.92); shot(name + ", behind", -2.3, 0.2, 0.92); }
    T.set('who', 'goal'); T.start(); const M = T.M, k = T.g; HockeyAI.update = () => { M.clock = 99; M.state = 'play'; }; M.place(T.me, 4, 45); Object.assign(M.puck, { c: T.me, x: 3, y: 49, vx: 0, vy: 0 }); T.me.tx = 4; T.me.ty = 45; T.step(60); for (const [name, dn] of [['goalie', 0], ['goalie down', 1]]) { k.down = dn; if (dn) { T.step(2); k.down = 1; T.step(2); } shot(name, -1.57, 0.06, 0.8); shot(name, -0.75, 0.12, 0.8); shot(name, 0, 0.08, 0.8); if (window.close3) { for (const y of [-1.57, -1.1, -0.4]) shot(name, y, 0.1, 0.5); } }
    return out.toDataURL('image/jpeg', 0.92); }, process.argv[2] === 'close');
  require('fs').writeFileSync(path.join(__dirname, 'looks.jpg'), Buffer.from(img.split(',')[1], 'base64')); console.log('errors', errs); await b.close();
})();
