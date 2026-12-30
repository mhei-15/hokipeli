// One command for all the tests that say good or bad, four side by side, and one for "has the scoring moved?".
//   node test/check.js                          quick, 2 to 3 minutes: before long measurements and before a review
//   node test/check.js all                      everything, before a release. node test/check.js all goalie climb: only those
//   node test/check.js compare [ref|folder] [games] [level ...]
//                                               goals of an ordinary person here and there (default: origin/main, 300 games each, Normal and Hard), same seeds, with the margin of error
// A test has failed when it says BAD or FAIL, ends with an error, crashes, runs too long or says nothing. Whoever fails among the others is tried again alone: "shaky" passed then.
// What is known to fail on main stands in test/known.txt, a line each: test | how the line begins | why. It is no failure, but anything new in the same test is. A line that no longer
// comes is named, so that it can go, unless its reason begins with "by chance". The words of every test are kept in a folder that is named at the end.
'use strict';
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), HOME = path.join(__dirname, '..'), JOBS = +process.env.JOBS || Math.max(1, Math.min(4, os.cpus().length));
// test, what it is called with, about how many seconds, Q: part of the quick check, and what else it needs: bun, env: what is set, must: words without which it has failed, for tests that only
// say what they saw. In what it is called with, @before is a copy of origin/main, @pictures a folder of its own
const SUITE = require('./suite.json');
const known = () => fs.readFileSync(path.join(__dirname, 'known.txt'), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => l.split('|').map(s => s.trim())).map(([test, line, why]) => ({ test, line, why }));
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'hoki-check-'));

const run = (args, env, limit, file, by = process.execPath) => new Promise(done => {
  const t = Date.now(), p = cp.spawn(by, args, { cwd: HOME, env: { ...process.env, ...env }, detached: true }); let s = '', late = false; const add = d => { s += d; }; p.stdout.on('data', add); p.stderr.on('data', add);
  const end = setTimeout(() => { late = true; try { process.kill(-p.pid, 'SIGKILL'); } catch (e) { } }, limit * 1000);
  p.on('error', e => { s += 'Error: ' + e.message; }); p.on('close', code => { clearTimeout(end); if (file) fs.writeFileSync(file, s); done({ s, code, late, sec: (Date.now() - t) / 1000 }); });
});
async function pool(list, n, work) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) await work(list[i++]); })); }

// ---------- good or bad ----------
const name = t => [...Object.entries(t.env).filter(([k]) => k === 'ONLY').map(e => e.join('=')), t.test, ...t.args].join(' ');
function judge(t, r, K) {
  const lines = r.s.split('\n').map(l => l.trim()).filter(l => /^(BAD|FAIL)\b/.test(l)), mine = K.filter(k => k.test === name(t)), fresh = lines.filter(l => !mine.some(k => l.startsWith(k.line))), gone = mine.filter(k => !/^by chance/.test(k.why) && !lines.some(l => l.startsWith(k.line)) && !(k.line === 'exit' && r.code)), why = [];
  if (r.late) why.push('not done after ' + Math.round(r.sec) + ' s'); why.push(...fresh);
  const crash = r.s.split('\n').find(l => /^\s*(\w*Error|Uncaught)\b.*:/.test(l)); if (r.code && crash) why.push('crashed: ' + crash.trim()); else if (r.code && !r.late && !mine.length && !fresh.length) why.push('ended with ' + r.code); if (!r.s.trim() && !r.late) why.push('said nothing'); if (t.must && !r.late && !r.s.includes(t.must)) why.push('did not say "' + t.must + '": ' + r.s.trim().split('\n').pop());
  return { why: [...new Set(why)].map(w => w.slice(0, 200)), known: lines.length - fresh.length, gone };
}
async function check(list) {
  const K = known(), t0 = Date.now(), bad = [], gone = []; let seen = 0, tick = 0;
  // the page may not even load: every file is read first
  for (const d of ['js', 'js/3d', 'test']) for (const f of fs.readdirSync(path.join(HOME, d))) if (f.endsWith('.js')) { const r = cp.spawnSync(process.execPath, ['--check', path.join(HOME, d, f)], { encoding: 'utf8' }); if (r.status) { console.log('NEW  ' + d + '/' + f + ' cannot be read: ' + (r.stderr.split('\n').find(l => /Error/.test(l)) || '')); bad.push(f); } }
  if (bad.length) return 1;
  const one = async (t, times) => judge(t, await run([path.join('test', t.test + '.js'), ...t.args.map(a => a === '@before' ? copyOf('origin/main', true) : a === '@pictures' ? fs.mkdtempSync(path.join(out, 'pictures-')) : a)], t.env, Math.max(60, t.sec * times), path.join(out, [name(t), ...Object.values(t.env)].join(' ').replace(/[^\w-]+/g, '-') + '.txt'), t.bun ? 'bun' : undefined), K);
  const again = [], work = async t => { const j = await one(t, 5); seen += j.known; gone.push(...j.gone); if (j.why.length) again.push([t, j]); if (++tick % 15 === 0) console.log(`     ${tick} of ${list.length}, ${Math.round((Date.now() - t0) / 1000)} s`); };
  await pool(list.slice().sort((a, b) => b.sec - a.sec), JOBS, work);
  for (const [t, first] of again) { const j = await one(t, 5); if (j.why.length) { bad.push(name(t)); console.log('NEW  ' + name(t) + ': ' + j.why.join('\n       ')); } else console.log('shaky ' + name(t) + ': fails beside others, passes alone: ' + first.why[0]); }
  for (const g of gone) console.log(`gone ${g.test}: "${g.line}" did not come this time. If it is mended, take it out of test/known.txt`);
  console.log(`${bad.length ? 'BAD  ' + bad.length + ' of ' + list.length + ' tests have something new' : 'ok   ' + list.length + ' tests, nothing new'}${seen ? ', ' + seen + ' known' : ''}, ${Math.round((Date.now() - t0) / 1000)} s. Their words: ${out}`); return bad.length ? 1 : 0;
}

// ---------- has the scoring moved? ----------
// A game is a throw of the dice: over 100 games each, two copies of the very same game are more than 0.2 goals apart about one time in four. So: at least 300 each, and when
// something is over the limit then, as many again before it is believed.
const LIMIT = 0.2, PART = 10;
function copyOf(what, whole) {
  if (fs.existsSync(path.join(what, 'js/engine.js'))) return path.resolve(what); const dir = path.join(out, 'before'); if (fs.existsSync(dir)) return dir; fs.mkdirSync(dir);
  const git = cp.spawnSync('git', ['archive', what, ...whole ? [] : ['js']], { cwd: HOME, maxBuffer: 1e9 }); if (git.status) { console.log('There is no ' + what + ': ' + git.stderr); process.exit(1); } if (cp.spawnSync('tar', ['-x', '-C', dir], { input: git.stdout }).status) { console.log('It could not be unpacked'); process.exit(1); } return dir;
}
async function compare(what, games, levels) {
  const there = copyOf(what), S = {}, t0 = Date.now(); let over = false; games = Math.ceil(games / PART) * PART;
  const play = async (list, from, to) => { const jobs = []; for (let s = from; s < to; s += PART) for (const l of list) for (const side of ['before', 'now']) jobs.push([l, side, s]); let k = 0;
    await pool(jobs, JOBS, async ([l, side, s]) => { const r = await run(['test/tricks.js', PART, s + 1, l, 'ord'], { RAW: '1', GAME: side === 'now' ? HOME : there }, 600); let q; try { q = Object.values(JSON.parse(r.s.trim().split('\n').pop()))[0]; if (q.n !== PART) throw 0; } catch (e) { console.log('BAD  a game did not come to its end, ' + side + ', level ' + l + ', from seed ' + (s + 1) + ': ' + r.s.trim().slice(-300)); process.exit(1); } const Q = S[l + side] = S[l + side] || {}; for (const i in q) Q[i] = (Q[i] || 0) + q[i]; if (++k === Math.min(jobs.length, 3 * JOBS)) console.log(`     about ${Math.ceil((Date.now() - t0) / 60e3 / k * jobs.length)} minutes for ${jobs.length * PART} games`); }); };
  const mean = (Q, k) => Q[k] / Q.n, vary = (Q, k, sq) => Math.max(0, Q[sq] / Q.n - mean(Q, k) ** 2) / Q.n;
  const rows = l => [['for', 'f2', 'goals for'], ['against', 'a2', 'goals against']].map(([k, sq, say]) => { const a = S[l + 'before'], b = S[l + 'now'], d = mean(b, k) - mean(a, k); return { say, a: mean(a, k), b: mean(b, k), d, m: 2 * Math.sqrt(vary(a, k, sq) + vary(b, k, sq)) }; });
  await play(levels, 0, games); const doubt = levels.filter(l => rows(l).some(r => Math.abs(r.d) > LIMIT)); if (doubt.length) { console.log('     over the limit on ' + doubt.map(l => ['Easy', 'Normal', 'Hard'][l]).join(' and ') + ', so as many games again'); await play(doubt, games, 2 * games); }
  for (const l of levels) { const b = S[l + 'now'], a = S[l + 'before']; console.log(`${['Easy', 'Normal', 'Hard'][l]}, ${b.n} games each (won in three periods ${(a.won / a.n * 100).toFixed(0)}% before, ${(b.won / b.n * 100).toFixed(0)}% now)`); for (const r of rows(l)) { const far = Math.abs(r.d) > LIMIT; if (far) over = true; console.log(`${far ? 'BAD ' : 'ok  '} ${r.say.padEnd(14)} ${r.a.toFixed(2)} -> ${r.b.toFixed(2)}  ${r.d >= 0 ? '+' : ''}${r.d.toFixed(2)}, give or take ${r.m.toFixed(2)}${far ? ': moved by more than ' + LIMIT : Math.abs(r.d) > r.m ? ': a small change, but probably a real one' : ': no change to be seen'}`); } }
  console.log(`${Math.round((Date.now() - t0) / 60e3)} minutes`); return over ? 1 : 0;
}

(async () => {
  const [mode, ...rest] = process.argv.slice(2);
  if (mode === 'compare') process.exitCode = await compare(rest[0] || 'origin/main', +rest[1] || 300, rest.length > 2 ? rest.slice(2).map(Number) : [1, 2]);
  else { if (mode && mode !== 'all') { console.log('node test/check.js [all [test ...] | compare [ref|folder] [games] [level ...]]'); process.exitCode = 1; return; } const L = SUITE.map(([test, args, sec, how = '', more = {}]) => ({ test, args: args ? args.split(' ') : [], sec, how, env: {}, ...more })), want = L.filter(t => mode ? !rest.length || rest.includes(t.test) : t.how.includes('Q')); if (!want.length) { console.log('No such test in test/suite.json'); process.exitCode = 1; return; } process.exitCode = await check(want); }
})();
