// The recordings in the browser: do they load, replace the right sounds, sit at the right level, and vary. Usage: node test/sound.js [seconds]
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 390, height: 844 } }), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { let S; Object.defineProperty(window, 'HockeySound', { get: () => S, set(v) { const play = v.prototype.play; v.prototype.play = function (k, ...a) { const s = play.call(this, k, ...a); if (s) (window.LOG = window.LOG || []).push([k, this.b[k].indexOf(s.buffer)]); return s; }; const st = v.prototype.start; v.prototype.start = function () { window.SND = this; return st.call(this); }; S = v; } }); });
  await p.goto('file://' + path.join(__dirname, '..', 'index.html'), { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3000); await p.click('#watch');
  await p.waitForFunction(() => window.SND && SND.real && SND.ctx, null, { timeout: 15000 });
  console.log(await p.evaluate(() => { const loud = b => { const x = b.getChannelData(0), w = 2205; let e = 0, m = 0; for (let i = 0; i < x.length; i++) { e += x[i] * x[i]; if (i >= w) e -= x[i - w] * x[i - w]; m = Math.max(m, e); } return Math.sqrt(m / w).toFixed(2); }, start = b => { const x = b.getChannelData(0); let i = 0; while (i < x.length && Math.abs(x[i]) < 0.05) i++; return Math.round(i / 44.1); }; return ['tap', 'knock', 'clash', 'pass', 'catch', 'wrist', 'slap', 'post', 'boards', 'stride', 'stop', 'glide', 'bed'].map(k => k.padEnd(7) + ' takes ' + SND.b[k].length + '  loudest 50 ms ' + SND.b[k].map(loud).join(' ') + '  ms before it is heard ' + SND.b[k].map(start).join(' ')).join('\n'); }));
  await p.waitForTimeout(1000 * (+process.argv[2] || 25));
  const L = await p.evaluate(() => LOG), by = {}; for (const [k, i] of L) (by[k] = by[k] || []).push(i);
  for (const k in by) { let r = 0; for (let i = 1; i < by[k].length; i++) r += by[k][i] === by[k][i - 1]; console.log(k.padEnd(7), 'played', by[k].length, 'takes used', new Set(by[k]).size, 'same twice running', r); }
  await p.evaluate(() => SND.choose('stick', 1)); console.log('Woody: takes of a pass', await p.evaluate(() => SND.b.pass.length)); await p.evaluate(() => SND.choose('stick', 3)); console.log('Real again:', await p.evaluate(() => SND.b.pass.length)); console.log('errors', errs); await b.close();
})();
