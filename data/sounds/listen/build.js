// Puts the page together in a folder, ready to be published: the game's own files that draw and play, the clips, and the stretch of play, looked for anew if the
// one of last time is not there any more, as after a change to the engine every game takes another course. Usage: node data/sounds/listen/build.js <folder>
const fs = require('fs'), path = require('path'), out = process.argv[2], home = path.join(__dirname, '..', '..', '..'); if (!out) { console.log('Where to?'); process.exit(1); }
const js = f => path.join(home, 'js', f); for (const f of ['engine', 'spots', 'plays', 'ai', 'teams', 'solo']) require(js(f + '.js')); globalThis.HockeyNotes || require(js('notes.js'));
const STEP = 1 / 120, BEFORE = 22, AFTER = 4.7, ENOUGH = { pass: 7, shot: 3, save: 1, post: 1, boards: 3, hit: 1, stop: 5, tap: 25 };
// A goal of the team that goes up the screen, with at least 22 s of play before it in which everything comes up that can be heard
function find(seed) {
  const M = new Hockey.Match({ teams: HockeyTeams, seed, user: -1, level: 1, period: 120 }); let live = 0, past = [], k = 0;
  while (M.state !== 'over' && M.period < 4) {
    if (k % 60 === 0) { past.push({ t: M.t, m: M.copy(), n: {} }); if (past.length > (BEFORE + 1) * 2) past.shift(); } const was = M.state; M.step(STEP); k++; if (M.state === 'play' && was !== 'play') live = M.t;
    for (const e of M.ev) { const w = e.k === 'boards' && !(e.v > 8) ? '' : e.k; if (ENOUGH[w]) for (const p of past) p.n[w] = (p.n[w] || 0) + 1; if (e.k === 'goal' && e.team === 0 && M.t - live > BEFORE) { const p = past.find(p => M.t - p.t <= BEFORE); if (Object.keys(ENOUGH).every(q => (p.n[q] || 0) >= ENOUGH[q])) return { seed, at: p.t, n: Math.round((M.t - p.t + AFTER) / STEP), count: p.n, from: HockeyNotes.freeze(p.m) }; } } M.ev.length = 0;
  } return null;
}
const old = path.join(__dirname, 'seed.txt'), was = fs.existsSync(old) ? +fs.readFileSync(old, 'utf8') : 30004; let d = find(was); for (let s = was + 1; !d; s++) d = find(s); fs.writeFileSync(old, d.seed + '\n');
const page = fs.readFileSync(path.join(__dirname, 'page.html'), 'utf8'), files = [...page.matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]);
if (fs.existsSync(out) && fs.readdirSync(out).length && !fs.existsSync(path.join(out, 'tape.json'))) { console.log('There is something else in that folder'); process.exit(1); } fs.rmSync(out, { recursive: true, force: true });
const put = (from, to) => { to = path.join(out, to); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); }, own = ['sets.js', 'mix.js', 'page.js'], clips = fs.readdirSync(path.join(__dirname, 'clips')).filter(f => f.endsWith('.mp3'));
for (const f of files) put(path.join(home, f), f); for (const f of own) put(path.join(__dirname, f), f); for (const f of clips) put(path.join(__dirname, 'clips', f), 'clips/' + f); put(path.join(__dirname, 'page.html'), 'index.html');
fs.writeFileSync(path.join(out, 'tape.json'), JSON.stringify({ seed: d.seed, at: d.at, n: d.n, from: d.from }));
console.log(['index.html', 'tape.json', ...own, ...files, ...clips.map(f => 'clips/' + f)].join('\n')); console.error(`game ${d.seed} from ${d.at.toFixed(1)} s, ${(d.n * STEP).toFixed(1)} s long: ${JSON.stringify(d.count)}`);
