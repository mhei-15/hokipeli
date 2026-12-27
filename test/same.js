// Does every phone work out the same game from the same taps? node test/same.js <first seed> <games>
// Plays seeded games three times side by side and compares M.sum() all the way: in Node (Chrome's engine), in Bun (Safari's engine, left out if not installed), and in a
// Node whose own Math.sin and the like are a hair off, as another browser's may be, and which is the other person's phone. Also looks for such functions in the source
const fs = require('fs'), path = require('path'), cp = require('child_process'), js = f => path.join(__dirname, '../js', f + '.js'), FILES = ['engine', 'spots', 'ai', 'teams', 'solo', 'shootout', 'target'];
const A = +(process.argv[2] || 1), N = +(process.argv[3] || 6), LOOSE = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'exp', 'expm1', 'log', 'log2', 'log10', 'log1p', 'pow', 'hypot', 'cbrt', 'sinh', 'cosh', 'tanh'];

if (process.env.PART) {
  if (process.env.PART === 'off') for (const f of LOOSE) { const was = Math[f]; Math[f] = (...a) => was(...a) * (1 + 1e-15); }
  for (const f of FILES) require(js(f)); const out = [];
  for (let g = A; g < A + N; g++) { // two people, one with breakaways, or nobody
    const k = g % 3, M0 = new Hockey.Match(Object.assign({ teams: HockeyTeams, seed: g, period: 80, level: g % 2 + 1 }, [{ people: [0, 1], solos: true, user: process.env.PART === 'off' ? 1 : 0 }, { user: 0, solos: true }, { user: -1 }][k])); let M = M0, q = g * 7 + 1, n = 0; const sw = [-1, -1]; const r = () => (q = q * 16807 % 2147483647) / 2147483647;
    while (M.state !== 'over' && M.period < 5) {
      for (const T of M.teams) if (T.person) { if (M.solo && r() < 0.03) { const u = r() * 6 - 3, z = r() * 4; const t = M.solo.p.team; M.solo.me ? r() < 0.4 ? M.tapShoot(0, 0, true, t) : r() < 0.6 ? M.swipe(Math.abs(u) < 1 ? 0 : u < 0 ? -1 : 1, z > 2 && Math.abs(u) >= 1 ? 1 : -1, r() < 0.2, t) : M.cut(u * 8, t) : M.stop(u, z); }
        if (r() < 0.013) { const p = T.sk[Math.floor(r() * T.sk.length)]; r() < 0.3 ? (M.tapShoot(Math.floor(r() * 3) - 1, Math.floor(r() * 3) - 1, r() < 0.4, T.id), sw[T.id] = n + 6) : M.tapPass(p.x, p.y, T.id); } if (n === sw[T.id]) { const back = r() < 0.3; M.swipe(r() < 0.5 ? -1 : 1, r() < 0.5 ? -1 : 1, back, T.id); if (back) sw[T.id] = n + 20; } if (r() < 0.02) M.lift(T.id); }
      M.step(1 / 120); M.ev.length = 0; if (++n % 600 === 0) out.push(M.sum()); if (n === 9000) M = M.copy(); }
    out.push('game ' + g + ' ' + M.teams.map(T => T.score).join('-') + ' ' + M.sum()); }
  HockeySolo.HAUL.often = 40; for (let g = A; g < A + 3; g++) { const M = new Hockey.Match({ teams: HockeyTeams, seed: g + 500, period: 150, level: 1, user: 0, solos: true }); let q = g + 9, n = 0, k = 0; const r = () => (q = q * 16807 % 2147483647) / 2147483647; // whoever is chased is brought down: games full of penalty shots
    while (M.state !== 'over' && M.period < 4) { if (M.solo && r() < 0.03) { const u = r() * 6 - 3, z = r() * 4; M.solo.me ? r() < 0.4 ? M.tapShoot(0, 0, true) : r() < 0.6 ? M.swipe(Math.abs(u) < 1 ? 0 : u < 0 ? -1 : 1, z > 2 && Math.abs(u) >= 1 ? 1 : -1, r() < 0.2) : M.cut(u * 8) : M.stop(u, z); } else if (r() < 0.013) { const T = M.teams[0], p = T.sk[Math.floor(r() * T.sk.length)]; r() < 0.3 ? M.tapShoot(0, 0) : M.tapPass(p.x, p.y); } M.step(1 / 120); for (const e of M.ev) if (e.k === 'done') k++; M.ev.length = 0; if (++n % 300 === 0) out.push(M.sum()); } out.push('game ' + (g + 500) + ' ' + M.teams.map(T => T.score).join('-') + ' with ' + k + ' penalty shots ' + M.sum()); }
  for (let g = A; g < A + 3; g++) { const M = new HockeyShootout.Shootout({ teams: HockeyTeams, seed: g, level: 1 }); let q = g + 5; const r = () => (q = q * 16807 % 2147483647) / 2147483647;
    do { while (!M.res) { if (r() < 0.02) { const u = r() * 6 - 3, z = r() * 4; M.side ? M.stop(u, z) : r() < 0.2 ? M.tapShoot(0, 0, true) : r() < 0.6 ? M.swipe(Math.abs(u) < 1 ? 0 : u < 0 ? -1 : 1, z > 2 && Math.abs(u) >= 1 ? 1 : -1, r() < 0.2) : M.cut(u * 8); } M.step(1 / 120); M.ev.length = 0; } out.push(M.sum()); } while (M.another()); out.push('shootout ' + g + ' ' + M.marks.map(L => L.join('')).join('|')); }
  for (let g = A; g < A + 3; g++) { let M = new HockeyTarget.Target({ teams: HockeyTeams, seed: g }), q = g + 7, n = 0; const r = () => (q = q * 16807 % 2147483647) / 2147483647; // target practice
    while (M.leg !== 'over') { if (r() < 0.01) { M.tapShoot(0, 0, true); if (r() < 0.7) M.swipe(Math.floor(r() * 3) - 1, r() < 0.5 ? 1 : -1, r() < 0.2); } if (r() < 0.02) M.lift(); M.step(1 / 120); M.ev.length = 0; if (++n % 120 === 0) out.push(M.sum()); if (n === 900) M = M.copy(); } out.push('practice ' + g + ' ' + M.pucks.map(p => p.points).join('') + ' ' + M.sum()); }
  console.log(out.join('\n')); process.exit(0);
}

let bad = 0; const ok = (what, yes, more = '') => { if (!yes) bad++; console.log(yes ? 'ok ' : 'BAD', what, more); };
for (const f of FILES) { const code = fs.readFileSync(js(f), 'utf8').split('\n').map((l, i) => [i + 1, l.replace(/\/\/.*$/, '')]).filter(([, l]) => new RegExp('Math\\.(' + LOOSE.join('|') + ')\\b|\\*\\*').test(l) || /Math\.random|Date\b|performance\b/.test(l.replace('opts.seed || (Math.random()', ''))); ok(f + '.js uses only our own maths', !code.length, code.map(l => 'line ' + l[0]).join()); }
{ // and that maths is right
  for (const f of ['engine']) require(js(f)); const m = Hockey.maths, far = {}; let q = 5; const r = () => (q = q * 16807 % 2147483647) / 2147483647, t = (k, a, b) => { far[k] = Math.max(far[k] || 0, Math.abs(a - b) / Math.max(1e-300, k === 'sin' || k === 'cos' ? 1 : Math.abs(b))); };
  for (let i = 0; i < 2e5; i++) { const a = (r() - 0.5) * (i % 3 ? 20 : 2000), b = (r() - 0.5) * (i % 2 ? 200 : 1), e = (r() - 0.8) * 20, l = r() * (i % 2 ? 2 : 500); t('sin', m.sin(a), Math.sin(a)); t('cos', m.cos(a), Math.cos(a)); t('atan2', m.atan2(a, b), Math.atan2(a, b)); t('exp', m.exp(e), Math.exp(e)); t('pow', m.pow(l, 0.6), Math.pow(l, 0.6)); t('hyp', m.hyp(a, b), Math.hypot(a, b)); }
  ok('as exact as the built-in functions', Object.values(far).every(v => v < 1e-14), JSON.stringify(far));
}
const run = (cmd, part) => new Promise(done => cp.execFile(cmd, [__filename, A, N], { env: Object.assign({}, process.env, { PART: part }), maxBuffer: 1e8 }, (e, out, err) => done(e && e.code === 'ENOENT' ? null : e ? 'failed: ' + err.slice(0, 300) : out.trim().split('\n'))));
Promise.all([run(process.execPath, 'on'), run('bun', 'on'), run(process.execPath, 'off')]).then(([a, b, c]) => {
  const same = (what, x) => { if (!x) { console.log('--  ' + what + ': not installed, left out'); return; } const i = Array.isArray(x) && Array.isArray(a) ? a.findIndex((v, k) => v !== x[k]) : 0; ok(what, i < 0 && a.length === x.length, i < 0 ? `(${a.length} looks at ${N} games, 3 with penalty shots 3 shootouts and 3 target practices)` : 'first different at look ' + i + ': ' + a[i] + ' / ' + (Array.isArray(x) ? x[i] : x)); };
  same('Safari’s engine plays the same games as Chrome’s', b); same('so does a browser whose own maths is a hair off', c); console.log('   ' + (Array.isArray(a) ? a.filter(l => l.startsWith('game')).join(', ') : a)); process.exitCode = bad ? 1 : 0;
});
