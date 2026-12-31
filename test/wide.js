// Shots that do not go in, and where the puck goes then: how long is it nobody's, and who has it next? A hard one that misses the net comes off the end boards, round the corner and up the side
// boards, and nobody along the way can stop it; a rebound or a blocked shot can go the same way. How often does it leave the zone, and how often does it slide on into the shooters' own end,
// the length of the rink?
// node test/wide.js <games> <first seed> [level|ai]. ai: two computers, both counted. With a level an ordinary person's bot (the one of test/balance.js) is team 0, and the two teams are counted apart.
// Missed: no save, goal, block or tip follows the shot within 1.5 s, and nobody knocks it down before it is past the goal line. Saved and blocked: the first of those that does (knocked down
// short of the goal line counts as blocked; behind it, off the boards, it is still a shot that missed); a puck the goalie holds is his, and counts as that. Goals, tipped shots and shots at an
// empty net are left out. Every game has the person's dice of its own, so SHOW's seed finds a game again: node test/wide.js 1 <that seed> <level>
// "Out": over the blue line of the zone it was shot in before anybody has it.
// RAW=1 in front and node test/wide.js sum <files> add up runs made side by side. SHOW=1: each one that went into the shooters' own end, with seed and time. GAME=<folder>: another copy of the game. It only measures
'use strict';
const path = require('path'), GAME = path.resolve(process.env.GAME || path.join(__dirname, '..')); for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require(path.join(GAME, 'js', f + '.js'));
const H = Hockey, AI = HockeyAI, hyp = Math.hypot, dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647 /* the person's own dice, anew for each game, so that a seed names a game */, N = +process.argv[2] || 10, S0 = +process.argv[3] || 1, L = process.argv[4] || 'ai', TWO = L === 'ai', NAME = { wide: 'missed', save: 'saved', block: 'blocked', deflect: 'blocked' }; let R = {}, A = {};
const add = (k, v = 1) => R[k] = (R[k] || 0) + v, put = (k, v) => (A[k] = A[k] || []).push(Math.round(v * 10) / 10);
if (process.argv[2] === 'sum') { for (const f of process.argv.slice(3)) { const z = JSON.parse(require('fs').readFileSync(f, 'utf8').trim().split('\n').pop()); for (const k in z.R) add(k, z.R[k]); for (const k in z.A) A[k] = (A[k] || []).concat(z.A[k]); } show(); process.exit(); }
for (let g = 0; g < N; g++) {
  const seed = S0 + g, r = dice(seed * 7919), M = new H.Match({ teams: HockeyTeams, seed, user: TWO ? -1 : 0, level: TWO ? undefined : +L, solos: !TWO, auto: true }), T = M.teams[0]; let who = null, nx = 0, so = null, at = 0, S = null; add('games');
  // S: the shot that is on its way, or the puck it has left behind, until somebody has it or play stops
  const close = (how, c) => {
    const s = S; S = null; if (!s || !NAME[s.what]) return; const k = (TWO ? '' : s.team ? 'computer: ' : 'person: ') + NAME[s.what] + ': ';
    add(k + 'how many'); put(k + 'nobody has it for, s', M.t - s.t); if (s.out) { add(k + 'out over the blue line before anybody has it'); put(k + 'out, and nobody has it for, s', M.t - s.t); }
    if (s.far) add(k + 'on into the shooters\' own end'); if (c) { const who = c.pos === 'G' ? 'a goalie' : c.team === s.team ? 'the shooters' : 'the defenders'; add(k + 'next has it: ' + who); if (s.far) add(k + 'into their own end, next has it: ' + who); }
    if (process.env.SHOW && s.far) console.log(`seed ${seed}, at ${s.t.toFixed(1)} s: ${NAME[s.what]}, from ${s.d.toFixed(0)} ft by team ${s.team}, nobody's for ${(M.t - s.t).toFixed(1)} s, then ${c ? 'team ' + c.team + ' ' + c.pos : how}`);
  };
  while (M.state !== 'over' && M.period < 4) {
    M.step(1 / 120); const pk = M.puck, c = pk.c;
    for (const e of M.ev) {
      if (e.k === 'shot' && e.p && !M.solo && !M.phase) { if (S) close('another shot'); const p = e.p; S = { t: M.t, team: p.team, dir: p.T.dir, what: M.teams[1 - p.team].out ? 'empty' : 'wide', out: false, far: false, past: false, d: hyp(p.x, 89 * p.T.dir - p.y) }; add((TWO ? '' : p.team ? 'computer: ' : 'person: ') + 'shots'); }
      else if (S && S.what === 'wide' && M.t - S.t < 1.5 && (e.k === 'save' || e.k === 'goal' || e.k === 'block' || e.k === 'tip' || e.k === 'deflect' && !S.past)) { S.what = e.k; if (e.k === 'goal') S = null; }
      else if (S && e.k === 'whistle') close(e.why || 'a whistle');
    }
    M.ev.length = 0;
    if (S) { if (M.state !== 'play') close('a whistle'); else if (c) close('', c); else { const y = pk.y * S.dir; if (y >= 89) S.past = true; if (y < 25) S.out = true; if (y < -25) S.far = true; } }
    if (TWO) continue; const z = M.solo; // the ordinary person of balance.js
    if (z) { if (z.me) { if (so !== z) { so = z; at = 15 + r() * 9; } if (89 - z.p.y < at && !z.aim) M.tapShoot(0, 0, true), M.swipe(r() < .5 ? -1 : 1, r() < .5 ? -1 : 1); } else if (z.cue && !z.did && (z.did = 1)) M.stop(z.cue.x + (r() - .5) * 1.4, z.cue.z + (r() - .5) * 1.1); continue; }
    if (M.state !== 'play') { who = null; continue; } if (!c || c.team || c.wind > 0) { if (!c || c.team) who = null; continue; }
    if (who !== c) { who = c; nx = M.t + .45 + r() * .5; } if (M.t < nx) continue; nx = M.t + .3;
    if (c.pos === 'G') { const m = T.sk.reduce((a, b) => AI.lane(M, T, pk.x, pk.y, b.x, b.y, 60) > AI.lane(M, T, pk.x, pk.y, a.x, a.y, 60) ? b : a); M.tapPass(m.x, m.y); continue; }
    const y = c.y, D = hyp(c.x, 89 - y); let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = AI.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - y) * .022 + r() * .5 - (y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } }
    if (y > 30 && y < 86 && D < 42 && r() < (D < 30 ? .65 : .3)) M.tapShoot(r() < .5 ? 0 : r() < .5 ? -1 : 1); else if (r() < .6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && r() < .35) M.tapShoot(0); }
  }
  if (S) close('the horn');
}
if (process.env.RAW) console.log(JSON.stringify({ R, A })); else show();
function show() {
  const n = R.games, q = (a, f) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, a.length * f | 0)]; console.log(n + ' games, each number a game');
  for (const k of Object.keys(R).sort()) if (k !== 'games') console.log('  ' + k.padEnd(72), (R[k] / n).toFixed(2));
  console.log('how many, then one in ten below / half below / nine in ten below, and the longest'); for (const k of Object.keys(A).sort()) console.log('  ' + k.padEnd(52), String(A[k].length).padStart(4) + ':', q(A[k], .1), '/', q(A[k], .5), '/', q(A[k], .9), '/', q(A[k], 1));
}
