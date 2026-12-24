// The goalies out of their nets: how often one goes for a loose puck, how often he gets it, how far he strays when he does not, and what comes of it.
// node test/roam.js <seconds> <first seed>. D=dir in front takes the game from another folder
const D = process.env.D || __dirname + '/../js'; for (const f of ['engine', 'spots', 'ai', 'teams']) require(require('path').resolve(D, f + '.js'));
const end = Date.now() + (+process.argv[2] || 20) * 1000, s0 = +process.argv[3] || 1, o = { games: 0, out: 0, got: 0, behind: 0, behindGot: 0, turned: 0, farMissed: 0, sec: 0, goalsWhileOut: 0, plays: 0 }; let far = 0;
for (let i = 0; Date.now() < end; i++) {
  const M = new Hockey.Match({ teams: HockeyTeams, user: -1, seed: s0 + i }), R = [null, null], was = [0, 0];
  while (M.state !== 'over') {
    M.step(1 / 120);
    for (const T of M.teams) {
      const g = T.g, d = T.dir, mine = M.puck.c === g, going = g.away && !mine && M.state === 'play' && !T.out; let r = R[T.id];
      if (going && !r) r = R[T.id] = { t: M.t, far: 0, deep: false, sc: M.teams[1 - T.id].score };
      if (!r) continue; r.far = Math.max(r.far, Math.hypot(g.x, g.y - -87 * d)); if (g.y * d < -89) r.deep = true;
      if (!going) { o.out++; o.sec += M.t - r.t; if (r.deep) o.behind++; if (mine) { o.got++; if (r.deep) o.behindGot++; } else { o.turned++; far += r.far; if (r.far > 12) o.farMissed++; if (M.teams[1 - T.id].score > r.sc) o.goalsWhileOut++; } R[T.id] = null; }
    }
    for (const e of M.ev) if (e.k === 'gplay') o.plays++; M.ev.length = 0;
  }
  o.games++;
}
const p = k => (o[k] / o.games).toFixed(2); console.log(`${o.games} games. Per game: out for a puck ${p('out')}, got it ${p('got')}, behind the net ${p('behind')} (got it there ${p('behindGot')}), turned back ${p('turned')}, of those over 12 ft out ${p('farMissed')}, ${p('sec')} s in all, scored on meanwhile ${p('goalsWhileOut')}, played on ${p('plays')}`);
