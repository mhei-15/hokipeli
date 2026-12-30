// The game as on GitHub Pages: over https, in a subfolder, kept on the phone. Offline, updates, and carrying a season across
const { chromium } = require('./classic'), fs = require('fs'), os = require('os'), path = require('path'), https = require('https'), { execSync } = require('child_process');
const root = path.join(__dirname, '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kaukalo-')), site = path.join(tmp, 'hokipeli');
fs.mkdirSync(site); for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'js', 'icons']) fs.cpSync(path.join(root, f), path.join(site, f), { recursive: true });
execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout ${tmp}/k -out ${tmp}/c -days 2 -subj /CN=localhost 2>/dev/null`);
const type = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }; let bad = 0, down = false;
const ok = (what, yes) => { if (!yes) bad++; console.log(yes ? 'ok  ' : 'FAIL', what); };
const srv = https.createServer({ key: fs.readFileSync(tmp + '/k'), cert: fs.readFileSync(tmp + '/c') }, (q, r) => {
  if (down) return q.socket.destroy(); let f = path.join(tmp, new URL(q.url, 'https://x').pathname); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': type[path.extname(f)] || 'text/plain', 'cache-control': 'max-age=600' }); r.end(fs.readFileSync(f)); });
srv.listen(0, async () => {
  const url = `https://localhost:${srv.address().port}/hokipeli/`, b = await chromium.launch({ args: ['--ignore-certificate-errors'] }), errs = [];
  const open = async () => { const c = await b.newContext({ viewport: { width: 390, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, ignoreHTTPSErrors: true }); await c.route(/fonts\./, r => r.abort()); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await p.waitForFunction(() => navigator.serviceWorker.controller); return p; };
  const ver = p => p.evaluate(() => window.TESTV || 0), day = p => p.evaluate(() => __k.office.S ? __k.office.club.name + ' day ' + __k.office.S.day : 'none');
  const put = (f, s) => fs.writeFileSync(path.join(site, f), s), main = fs.readFileSync(path.join(site, 'js/main.js'), 'utf8'), ask = p => p.evaluate(async () => (await navigator.serviceWorker.ready).active.postMessage({}));
  const a = await open(); await a.waitForTimeout(1500);

  down = true; await a.reload(); await a.waitForTimeout(500); ok('opens with no connection', await a.isVisible('#menu')); await a.tap('#quick-b'); await a.waitForTimeout(450); await a.tap('#play'); await a.waitForTimeout(600); ok('and plays', await a.evaluate(() => __k.mode === 'play')); down = false;
  put('js/main.js', main + '\nwindow.TESTV = 1;'); await ask(a); await a.waitForTimeout(1500); ok('an update does not cut into a game', await ver(a) === 0 && await a.evaluate(() => __k.mode === 'play'));
  await a.tap('#pause'); await Promise.all([a.waitForEvent('load'), a.tap('#quit')]); ok('it comes in at the menu', await ver(a) === 1);
  put('js/main.js', main + '\nwindow.TESTV = 2;'); await Promise.all([a.waitForEvent('load'), ask(a)]); ok('at once when already there', await ver(a) === 2);
  let loads = 0; a.on('load', () => loads++); await ask(a); await a.waitForTimeout(1200); ok('and then stays put', loads === 0);
  put('js/main.js', main + '\nwindow.TESTV = 3;'); fs.renameSync(path.join(site, 'js/ai.js'), path.join(tmp, 'ai')); await ask(a); await a.waitForTimeout(1200); await a.reload(); await a.waitForTimeout(400); ok('half an update is not taken', await ver(a) === 2); fs.renameSync(path.join(tmp, 'ai'), path.join(site, 'js/ai.js'));

  // the 3D look comes along: its files are kept too
  await a.addInitScript(() => { new MutationObserver((_, o) => { const h = document.documentElement; if (h) { o.disconnect(); delete h.dataset.gfx; } }).observe(document, { childList: true }); }); down = true; await a.reload(); await a.waitForTimeout(500); ok('3D opens with no connection', await a.evaluate(() => document.body.classList.contains('d3') && !!__k.view.scene)); down = false;

  await a.evaluate(() => __k.openOffice()); await a.tap('.clubs button:nth-child(3)'); for (let i = 0; i < 4; i++) await a.tap('[data-do=sim]'); await a.screenshot({ path: 'test/app_season.png', fullPage: true });
  await a.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.CLIP = t; } }, configurable: true }); }); await a.tap('[data-do=move]'); await a.locator('[data-do=load]').scrollIntoViewIfNeeded(); await a.screenshot({ path: 'test/app_move.png' });
  await a.tap('[data-do=copy]'); const text = await a.evaluate(() => window.CLIP); ok(`season copied (${text.length} characters)`, text.length > 5000 && /Copied/.test(await a.textContent('#office')));
  await a.evaluate(() => { navigator.clipboard.writeText = async () => { throw 0; }; }); await a.tap('[data-do=copy]'); ok('text to copy by hand when the button is blocked', await a.inputValue('#out') === text);
  const c = await open(); await c.evaluate(() => __k.openOffice()); await c.tap('[data-do=move]'); await c.locator('#paste').scrollIntoViewIfNeeded(); await c.screenshot({ path: 'test/app_bring.png' });
  for (const t of ['', 'hello', '{"v":2}', text.slice(0, 900), text.replace('"my":', '"my":9')]) { await c.fill('#paste', t); await c.tap('[data-do=load]'); if (await day(c) !== 'none' || !/not a whole/.test(await c.textContent('#office'))) ok('broken text refused: ' + t.slice(0, 20), false); }
  await c.fill('#paste', '  ' + text + '\n'); await c.tap('[data-do=load]'); ok('season arrives: ' + await day(c), await day(c) === await day(a)); await c.reload(); await c.waitForTimeout(500); ok('and is saved there', await day(c) === await day(a));
  ok('the same down to the last player', await c.evaluate(t => JSON.stringify(Object.assign(HockeyLeague.pack(__k.office.S), { at: 0 })) === JSON.stringify(Object.assign(JSON.parse(t), { at: 0 })), text));

  // the insets of an iPhone, upright and on its side
  for (const [n, w, h, i] of [['upright', 390, 760, { top: 0, bottom: 34, left: 0, right: 0 }], ['sideways', 844, 390, { top: 0, bottom: 21, left: 59, right: 59 }]]) { const p = await open(); await p.setViewportSize({ width: w, height: h }); const s = await p.context().newCDPSession(p); try { await s.send('Emulation.setSafeAreaInsetsOverride', { insets: i }); } catch (e) { console.log('no insets in this browser:', e.message); }
    await p.screenshot({ path: `test/app_menu_${n}.png` }); await p.tap('#quick-b'); await p.waitForTimeout(450); await p.tap('#play'); await p.waitForTimeout(2500); const box = await p.locator('#shoot').boundingBox(); ok(`${n}: Shoot clear of the edges`, box.y + box.height <= h - i.bottom + 1 && box.x + box.width <= w - i.right + 1); await p.screenshot({ path: `test/app_play_${n}.png` }); }
  ok('no errors ' + errs, !errs.length); await b.close(); srv.close(); fs.rmSync(tmp, { recursive: true }); process.exit(bad ? 1 : 0);
});
