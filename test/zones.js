// Where a game is played: how much of the play the puck is in each end and between the blue lines, how long it stays in an end each time it comes in, what the attackers get done there, and how it ends.
// node test/zones.js <games> <first seed>: two computers at full strength. ZONES=1 in front of test/tricks.js: the same for each of its habits, "you" the person's attacks and "they" the computer's.
// RAW=1 and zones.js sum <files> add up runs made side by side (tricks.js sum does it for its own). GAME=<folder>: another copy of the game
// A visit is from the moment the puck is over a blue line until it is out again or play stops; one that begins with a faceoff in there is counted as well, and named
'use strict';
const BLUE = 25, add = (Z, k, v = 1) => { Z[k] = (Z[k] || 0) + v; };
// Z: the numbers of one habit, all plain so that they add up. Called after every step, before the events are thrown away. w: what this file keeps of the game between two steps
function step(M, Z, w) {
  const pk = M.puck, c = pk.c, live = M.state === 'play' && !M.phase, end = pk.y > BLUE ? 0 : pk.y < -BLUE ? 1 : -1; // 0: team 0 attacks there, 1: team 1 does
  if (c) w.last = c.team; let goal = false; for (const e of M.ev) { if (e.k === 'goal') goal = true; if (w.v && e.k === 'pass' && e.p.team === w.v.end) w.v.passes++; if (w.v && e.k === 'shot' && e.p.team === w.v.end) w.v.shots++; }
  const close = how => { const v = w.v, n = 'e' + v.end + ' ', len = M.t - v.t0; w.v = null; add(Z, n + 'visits'); add(Z, n + 'len ' + Math.min(40, Math.floor(len))); add(Z, n + 'sum', len); add(Z, n + 'ends: ' + how); add(Z, n + 'passes', v.passes); add(Z, n + 'shots', v.shots); if (v.passes >= 3) add(Z, n + 'three passes'); if (!v.shots) add(Z, n + 'no shot'); if (v.fo) add(Z, n + 'off a faceoff'); if (len >= 10) add(Z, n + 'ten seconds'); };
  if (w.v && (goal || !live || end !== w.v.end)) close(goal ? 'a goal' : !live ? 'a whistle' : w.last === w.v.end ? 'out, the attackers had it last' : 'out, the defenders had it last');
  if (!live) { w.was = false; return; }
  add(Z, 't'); add(Z, end < 0 ? 't middle' : 't end ' + end); if (end >= 0 && c && c.pos !== 'G') add(Z, (c.team === end ? 'has it there ' : 'theirs there ') + end); if (end < 0 && c) add(Z, 'has it in the middle ' + c.team);
  if (end >= 0 && !w.v) w.v = { end, t0: M.t, passes: 0, shots: 0, fo: !w.was }; w.was = true;
}
function show(name, Z, who = ['you', 'they']) {
  const s = k => (Z[k] || 0) / 120, pc = (a, b) => (100 * (Z[a] || 0) / (Z[b] || 1)).toFixed(0) + '%', n = Z.n || 1;
  console.log(`${name}: ${n} games, ${(s('t') / n).toFixed(0)} s of play each. The puck is between the blue lines ${pc('t middle', 't')} of it, in the end ${who[0]} attack${who[0] === 'you' ? '' : 's'} ${pc('t end 0', 't')}, in the other ${pc('t end 1', 't')}`);
  for (const e of [0, 1]) { const k = 'e' + e + ' ', v = Z[k + 'visits'] || 0; let h = 0, med = 0; for (let i = 0; i <= 40; i++) { h += Z[k + 'len ' + i] || 0; if (h >= v / 2) { med = i; break; } }
    console.log(`  ${who[e].padEnd(5)} ${(v / n).toFixed(1)} visits a game, ${((Z[k + 'sum'] || 0) / (v || 1)).toFixed(1)} s on average, half of them under ${med + 1} s, 10 s or longer ${pc(k + 'ten seconds', k + 'visits')}; the attackers have it ${(100 * (Z['has it there ' + e] || 0) / (Z['t end ' + e] || 1)).toFixed(0)}% of that time; ${((Z[k + 'passes'] || 0) / (v || 1)).toFixed(1)} passes a visit, three or more in ${pc(k + 'three passes', k + 'visits')}; no shot in ${pc(k + 'no shot', k + 'visits')}; begun by a faceoff ${pc(k + 'off a faceoff', k + 'visits')}`);
    console.log('        ends: ' + Object.keys(Z).filter(q => q.startsWith(k + 'ends: ')).sort((a, b) => Z[b] - Z[a]).map(q => q.slice(k.length + 6) + ' ' + pc(q, k + 'visits')).join(', ')); }
}
module.exports = { step, show };
if (require.main === module) {
  const fs = require('fs'), Z = {};
  if (process.argv[2] === 'sum') { for (const f of process.argv.slice(3)) { const z = JSON.parse(fs.readFileSync(f, 'utf8').trim().split('\n').pop()); for (const k in z) add(Z, k, z[k]); } }
  else { for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require((process.env.GAME ? require('path').resolve(process.env.GAME) : '..') + '/js/' + f + '.js'); const N = +process.argv[2] || 10, S0 = +process.argv[3] || 1;
    for (let g = 0; g < N; g++) { const M = new Hockey.Match({ teams: g % 2 ? HockeyTeams : [HockeyTeams[1], HockeyTeams[0]], seed: S0 + g, user: -1, auto: true }), w = {}; Z.n = (Z.n || 0) + 1; while (M.state !== 'over' && M.period < 4) { M.step(1 / 120); step(M, Z, w); M.ev.length = 0; } } }
  if (process.env.RAW) console.log(JSON.stringify(Z)); else show('two computers', Z, ['team 0', 'team 1']);
}
