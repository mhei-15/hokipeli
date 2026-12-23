// Awards, careers and records over many seasons: every number adds up, the right men win, and old saves come along.
// node test/career.js <leagues> <years>. The save levels off after about fifteen years, as players retire; 3 60 shows a very long one
require('../js/liiga.js'); require('../js/league.js'); const L = HockeyLeague, N = +process.argv[2] || 6, Y = +process.argv[3] || 20; let bad = 0; const ok = (n, v, x) => { if (!v) bad++; if (!v || x !== undefined) console.log((v ? 'ok   ' : 'BAD  ') + n, x === undefined ? '' : JSON.stringify(x)); };
const lcg = a => () => { a = (a * 16807) % 2147483647; return a / 2147483647; }, sum = (A, f) => A.reduce((s, x) => s + f(x), 0), all = S => [...S.clubs.flatMap(c => c.ros), ...S.fa], copy = S => JSON.parse(JSON.stringify(L.pack(S)));
const won = {}, by = {}, val = {}; let same = 0, seasons = 0, size = 0;
for (let k = 0; k < N; k++) {
  const S = L.create(k, 90 + k), R = lcg(k * 77 + 5), prize = {};
  for (let y = 0; y < Y; y++) {
    const early = L.awards(S); if (S.day > 0) ok('race', early.length > 0); let was = null;
    while (!S.po) L.advance(S, null, null, R);
    const goals = sum(S.res, r => r[2] + r[3]), E = L.everyone(S), h = E.map(x => L.halves(x.p)[0]), gk = E.map((x, i) => x.p.pos === 'G' ? h[i] : null).filter(Boolean);
    ok('goals scored', sum(h, n => n[1]) === goals, y || k ? undefined : goals); ok('goals against', sum(gk, n => n[4]) === goals); ok('wins', sum(gk, n => n[3]) === S.res.length); ok('goalie games', sum(gk, n => n[0]) === S.res.length * 2);
    ok('awards', S.aw.length === new Set(S.aw.map(a => a.k)).size && S.aw.length >= 5 && !S.aw.some(a => a.k === 'po')); const best = Math.max(...E.map((x, i) => x.p.pos === 'G' ? 0 : h[i][1] + h[i][2])), first = S.aw.find(a => a.k === 'pts'), fp = L.find(S, first.id); ok('most points', fp.g + fp.a === best && first.n === fp.name && S.clubs[first.c].ros.includes(fp)); ok('young is young', S.aw.filter(a => a.k === 'young').every(a => L.find(S, a.id).age <= L.YOUNG)); ok('defenceman is one', L.find(S, S.aw.find(a => a.k === 'd').id).pos === 'D');
    was = JSON.stringify(S.aw); const reg = new Map(E.map((x, i) => [x.p.id, JSON.stringify(h[i])])); while (S.champ === null) L.advance(S, null, null, R);
    const po = S.aw[S.aw.length - 1]; ok('playoffs do not touch the awards', JSON.stringify(S.aw.slice(0, -1)) === was && po.k === 'po' && po.c === S.champ); ok('nor the regular season', all(S).every(p => !reg.has(p.id) || JSON.stringify(L.halves(p)[0]) === reg.get(p.id)));
    ok('booked', E.every(x => { const r = x.p.log[x.p.log.length - 1]; return !x.p.gp || (r[0] === S.year && r[1] === x.c); }) && S.log[S.log.length - 1].aw.length === S.aw.length);
    ok('records in order', Object.values(S.rec).every(A => A.length <= 5 && A.every((e, i) => e[3] > 0 && (!i || A[i - 1][3] >= e[3])))); ok('one line each in career records', ['cp', 'cg', 'cw'].every(q => new Set(S.rec[q].map(e => e[0])).size === S.rec[q].length)); ok('best season on record', S.rec.sp[0][3] >= best);
    const top = Math.max(...all(S).filter(p => p.pos !== 'G').map(p => { const t = L.career(S, p).total[0]; return t[1] + t[2]; })); ok('best career on record', S.rec.cp[0][3] >= top);
    for (const a of S.aw) { (by[a.k] = by[a.k] || {})[L.find(S, a.id).pos] = (by[a.k][L.find(S, a.id).pos] || 0) + 1; won[a.k + a.id + '/' + k] = 1 + (won[a.k + a.id + '/' + k] || 0); const n = parseFloat(a.t); (val[a.k] = val[a.k] || []).push(a.k === 'gk' || /against/.test(a.t) ? n : sum(a.t.match(/\d+/g), Number)); } if (S.aw[0].id === S.aw[1].id) same++; seasons++;
    size = Math.max(size, Buffer.byteLength(JSON.stringify({ json: JSON.stringify(L.pack(S)) }))); ok('save round trip', JSON.stringify(copy(L.unpack(copy(S)))) === JSON.stringify(copy(S))); if (y < Y - 1) { L.rollover(S, R); ok('a clean start', all(S).every(p => !p.rs) && S.aw === null && sum(all(S), p => p.g) === sum(S.res, r => r[2] + r[3])); }
  }
}
ok('fits the artifact database, 256 KB a document', size < 256 * 1024);
console.log('seasons', seasons, '| who wins, by position', JSON.stringify(by), '| player of the season also has most points', (same / seasons * 100).toFixed(0) + '%', '| most by one man', Math.max(...Object.values(won)), '| save size', size);
for (const k in val) { const A = val[k].sort((a, b) => a - b); console.log('  ', k.padEnd(6), 'lowest', A[0], 'middle', A[A.length >> 1], 'highest', A[A.length - 1]); }

{ // the person's own game: empty nets and the shootout are not the goalie's fault, and a man let go keeps his season
  const S = L.create(6, 3), R = lcg(9), [h, a] = L.next(S), me = S.clubs[6], op = h === 6 ? a : h, who = me.lines[0][0], his = S.clubs[op].lines[0][0], g = L.goalie(me), o = L.goalie(S.clubs[op]), b4 = o.gp, mine = h === 6 ? [h, a, 3, 1, 0] : [h, a, 1, 3, 0];
  L.advance(S, mine, [{ club: 6, who, as: [] }, { club: 6, who, as: [me.lines[0][1]] }, { club: 6, who, as: [], en: true }, { club: op, who: his, as: [] }], R); ok('an empty net goal counts for the scorer, not against the goalie', L.by(me, who).g >= 3 && g.ga === 1 && g.w === 1 && o.gp >= b4 + 1);
  while (S.day < 6) L.advance(S, null, null, R); const p = me.ros.filter(q => q.pos === 'W').sort((x, y) => y.g + y.a - x.g - x.a)[0], n = p.g, f = S.fa.filter(q => L.group(q) === 'F').sort((x, y) => L.wage(x) - L.wage(y))[0]; ok('swap', L.sign(S, me, f.id, p.id) === ''); while (S.champ === null) L.advance(S, null, null, R); ok('a man let go keeps his season', p.log.length === 1 && p.log[0][1] === 6 && p.log[0][2][1] === n); L.rename(S, L.find(S, S.aw[0].id), 'Somebody'); ok('a new name goes into the books', S.aw[0].n === 'Somebody' && S.log[0].aw[0].n === 'Somebody'); L.rollover(S, R); ok('and starts from nothing', !S.fa.includes(p) || !p.gp);
  const T = L.create(6, 4), [x, y] = L.next(T), G = L.goalie(T.clubs[6]); L.advance(T, x === 6 ? [x, y, 0, 1, 1] : [x, y, 1, 0, 1], [], R); ok('0-0 and lost in the shootout is still a shutout', G.so >= 1 && G.ga === 0);
  const D = L.def(me); ok('no history goes into a match', [...D.lines.flat(), ...D.pairs.flat(), D.goalie].every(q => !('log' in q) && !('rs' in q)));
}
for (const when of ['middle', 'playoffs', 'over']) { // a season saved before there were careers
  const S = L.create(2, 8), R = lcg(4); for (let i = 0; i < 3; i++) { if (when === 'middle' && i === 2) { while (S.day < 9) L.advance(S, null, null, R); break; } while (when === 'playoffs' && i === 2 ? !S.po || S.po.round < 2 : S.champ === null) L.advance(S, null, null, R); if (i < 2) L.rollover(S, R); }
  const J = copy(S); J.v = 2; delete J.from; delete J.rec; delete J.aw; for (const l of J.log) delete l.aw; for (const r of [...J.clubs.flatMap(c => c.ros), ...J.fa]) r.length = 15; J.fa[0][12] = 7; J.fa[0][14] = 9; const O = L.unpack(J), gk = L.everyone(O).filter(x => x.p.pos === 'G');
  ok(when + ': old save opens', O.v === 3 && O.from === 3 && sum(gk, x => x.p.gp) === O.res.length * 2 && sum(gk, x => x.p.ga) === sum(O.res, r => r[2] + r[3]) && O.fa.every(p => !p.g && !p.gp)); if (when === 'over') ok('  its season is in the books', O.rec.sp.length === 5 && O.clubs[0].ros.some(p => p.log.length === 1));
  while (O.champ === null) L.advance(O, null, null, R); ok('  and goes on', O.log.length === 3 && (when === 'middle' ? O.log[2].aw.length >= 6 : !(O.log[2].aw || []).length)); L.rollover(O, R); while (O.champ === null) L.advance(O, null, null, R); ok('  with awards the next season', O.log[3].aw.length >= 6);
}
console.log('problems', bad); if (bad) process.exit(1);
