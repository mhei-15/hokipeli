// The clubs of a quick game: all 17 of the Liiga and all 32 of the NHL, by their three letters, each in its own colours and with its real men, and which two meet. Runs in Node; the pages for it are in front.js.
(function (root) {
'use strict';
const L = root.HockeyLeague, C = root.HockeyClimb, CLUBS = root.HockeyLogos.CLUBS, KEYS = ['speed', 'hand', 'pass', 'shot', 'def'], avg = A => A.reduce((s, v) => s + v, 0) / A.length, r3 = v => Math.round(v * 1000) / 1000;
// Any two clubs are to make a good game, so an average club of the NHL is as strong here as an average one of the Liiga: how hard it is is chosen on the page and not hidden in the clubs. So every man of the NHL is moved by the same amount, a goalie by one of his own,
// and stands to the others there as he does. (In the career the NHL is what it is.)
let made = null;
function clubs() {
  if (made) return made; const liiga = L.create(6, 1).clubs, best = c => { const at = i => c.ros.find(p => p.id === i); return { sk: [...c.lines.slice(0, 2), ...c.pairs.slice(0, 2)].flat().map(at), g: [at(c.gk)] }; };
  const nhl = root.NHLTable.map((short, n) => {
    const ros = root.NHLRosters[short].filter(r => r[0] <= 11).sort((a, b) => a[0] - b[0]).map(([at, num, name, first, pos, style, left, speed, hand, pass, shot, def]) => ({ id: 1000 + n * 20 + at, num, name, ini: '', pos, style, left: !!left, age: 25, g: 0, a: 0, speed, hand, pass, shot, def })), id = ros.map(p => p.id), fam = {};
    for (const a of id) for (const b of id) if (a < b) fam[a + '-' + b] = 3; // they play together, as those of the Liiga do
    return { short, name: C.club(short)[0], ros, fam, gk: id[10], lines: [id.slice(0, 3), id.slice(3, 6)], pairs: [id.slice(6, 8), id.slice(8, 10)] };
  });
  const A = liiga.map(best), B = nhl.map(best), by = (S, w, a) => avg(S.flatMap(c => c[w]).map(p => p[a])), sk = avg(KEYS.map(a => by(B, 'sk', a) - by(A, 'sk', a))), g = by(B, 'g', 'def') - by(A, 'g', 'def');
  for (const c of nhl) for (const p of c.ros) if (p.pos === 'G') p.def = r3(p.def - g); else for (const a of KEYS) p[a] = r3(p[a] - sk);
  return made = new Map([...liiga, ...nhl].map(c => [c.short, c]));
}
const club = k => CLUBS.find(c => c.k === k), def = (k, away) => L.def(clubs().get(k), away, club(k).kit);
root.HockeyQuick = { CLUBS, club, def };
})(typeof window !== 'undefined' ? window : globalThis);
