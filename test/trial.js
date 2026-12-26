// The trial page: puts the game as it is here into a folder, ready to be published as the artifact "Hoki Off! trial" (WORKING-ALONE.md). It has its own title.
// Usage: node test/trial.js <folder>. Prints the files, one a line
const fs = require('fs'), path = require('path'), out = process.argv[2], home = path.join(__dirname, '..'); if (!out) { console.log('Where to?'); process.exit(1); }
let page = fs.readFileSync(path.join(home, 'index.html'), 'utf8'); const swap = (a, b) => { if (page.split(a).length !== 2) throw new Error('not there once: ' + a); page = page.replace(a, b); };
swap('<title>Hoki Off!</title>', '<title>Hoki Off! trial</title>'); page = page.replace(/<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>\n/g, '');
const names = [...page.matchAll(/<script src="([^":]+)"/g)].map(m => m[1]); if (fs.existsSync(out) && !(fs.existsSync(path.join(out, 'index.html')) && fs.readFileSync(path.join(out, 'index.html'), 'utf8').includes('<title>Hoki Off! trial</title>'))) { console.log('There is something else in that folder'); process.exit(1); } fs.rmSync(out, { recursive: true, force: true }); for (const f of names) { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.copyFileSync(path.join(home, f), path.join(out, f)); }
fs.writeFileSync(path.join(out, 'index.html'), page); console.log(['index.html', ...names].join('\n'));
