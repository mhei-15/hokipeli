// The referee who calls a penalty (js/3d/referee.js, View.calls() in render.js, foul() in main.js).
// referee.js signals [Hooking ...] [PX=90 in front]: every signal, moment by moment, one below the other: test/referee.jpg (OUT=<file> in front for another place)
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), args = process.argv.slice(2), ROOT = process.env.GAME || path.join(__dirname, '..'), GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const url = f => require('url').pathToFileURL(path.join(ROOT, f)).href, errs = [];
async function signals() {
  const b = await chromium.launch({ args: GL }), p = await (await b.newContext({ viewport: { width: 390, height: 500 }, deviceScaleFactor: 1 })).newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(url('index.html')); await p.waitForFunction(() => window.__k && __k.view.scene && __k.view.scene.whole && __k.view.crew, null, { timeout: 60000, polling: 100 });
  const img = await p.evaluate(async ([only, px]) => {
    window.requestAnimationFrame = (f => g => f(g))(window.requestAnimationFrame.bind(window)); const S = __k.view.scene, A = Scene3D.CARD, T = [0, 0.15, 0.3, 0.55, 0.7, 1], L = only.length ? only : Object.keys(Referee3D.SIGNALS), out = document.createElement('canvas'), w = Math.round(A.w * px), h = Math.round(A.h * px); out.width = w * T.length; out.height = (h + 26) * L.length; const g = out.getContext('2d'); g.fillStyle = '#dfe9f0'; g.fillRect(0, 0, out.width, out.height); g.font = '700 20px sans-serif';
    for (const [j, k] of L.entries()) for (const [i, t] of T.entries()) { const cv = document.createElement('canvas'); S.stage.job = null; S.signal(__k.view.crew[0], k, t, cv, px); for (let n = 0; n < 400 && !(cv.width === w && cv.seen); n++) { await new Promise(r => setTimeout(r, 5)); cv.seen = !S.stage.job; } g.drawImage(cv, i * w, j * (h + 26) + 24); g.fillStyle = '#123'; g.fillText(k + ' ' + t, i * w + 6, j * (h + 26) + 20); } return out.toDataURL('image/jpeg', 0.92); }, [args.slice(1).filter(a => /^[A-Z]/.test(a)), +process.env.PX || 70]);
  const f = process.env.OUT || path.join(__dirname, 'referee.jpg'); fs.writeFileSync(f, Buffer.from(img.split(',')[1], 'base64')); console.log(f, errs); await b.close();
}
signals();
