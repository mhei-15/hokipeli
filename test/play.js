const { chromium } = require('./classic');
(async () => { const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const c = await b.newContext({ viewport: { width: 390, height: 720 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const p = await c.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.goto(require('url').pathToFileURL(require('path').join(__dirname, '../index.html')).href); await p.waitForTimeout(900);
  await p.tap('#quick-b'); await p.waitForTimeout(450); await p.tap('#len button[data-v="60"]'); await p.tap('#play'); await p.waitForTimeout(300);
  const log = { pass: 0, shoot: 0, queued: 0, none: 0, space: 0 }; let shots = [];
  const t0 = Date.now(); let gi = 0, done = {};
  while (Date.now() - t0 < 100000) {
    const s = await p.evaluate(() => { if (__k.mode === 'rest') __k.onward(); /* between periods: on with it */ const M = __k.M, T = M.teams[0], c = M.puck.c, v = __k.view; if (__k.mode !== 'play' || M.state === 'over') return { over: 1 }; const o = { st: M.state, why: M.why, mine: !!(c && c.team === 0), y: M.puck.y, held: c ? M.t - c.gotT : 0, goal: document.getElementById('goal').classList.contains('on') };
      if (o.mine) { const O = M.teams[1]; let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const q = HockeyAI.lane(M, T, M.puck.x, M.puck.y, m.x, m.y, 65) + m.y * 0.006; if (q > bv) { bv = q; best = m; } } o.t = v.toScreen(best.x, best.y); o.net = v.toScreen(1.5, 89); o.xg = HockeyAI.xg(c.x, c.y); } return o; });
    if (s.over) break;
    if (s.goal && !done.goal) { done.goal = 1; await p.screenshot({ path: 'test/p_goal.png' }); } if (s.st === 'dead' && s.why !== 'goal' && !done.call) { done.call = 1; await p.waitForTimeout(200); await p.screenshot({ path: 'test/p_call.png' }); }
    if (s.mine && s.held > 0.5) { if (s.y > 45 && s.xg > 0.09) { if (gi++ % 2) await p.touchscreen.tap(...s.net); else await p.tap('#shoot', { timeout: 500 }).catch(() => { }); log.shoot++; if (!done.sh) { done.sh = 1; await p.waitForTimeout(60); await p.screenshot({ path: 'test/p_shot.png' }); } } else { const t = s.t; if (t[1] > 50 && t[1] < 710 && t[0] > 0 && t[0] < 390) { await p.touchscreen.tap(...t); log.pass++; if (log.pass === 6) await p.screenshot({ path: 'test/p_pass.png' }); } } }
    await p.waitForTimeout(60);
  }
  await p.evaluate(() => { const M = __k.M; if (M.state !== 'over') { M.teams[0].score = 3; M.teams[1].score = 2; M.period = 3; M.clock = 0.05; if (M.state !== 'play') { M.state = 'play'; } } }); await p.waitForTimeout(2500); await p.screenshot({ path: 'test/p_end.png' });
  console.log(JSON.stringify(log), await p.evaluate(() => JSON.stringify(__k.M.teams.map(T => ({ s: T.score, ...T.st }))) + ' audio:' + (__k.sound.ctx ? __k.sound.ctx.state : 'none')), 'errors', errs);
  await p.tap('#again').catch(e => console.log(e.message)); await p.waitForTimeout(500); await p.tap('#pause'); await p.waitForTimeout(200); await p.screenshot({ path: 'test/p_pause.png' });
  await b.close(); })();
