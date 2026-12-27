// The race on an icing: a long puck from the own half, one forward and one defender after it, everybody else far away. Whoever is ahead decides, also when both are past the dots before the puck is over the line.
// node test/icing.js
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require('../js/' + f + '.js');
let bad = 0;
const race = (dir, fy, dy, py, v) => { // where the forward, the defender and the puck are up the ice, and how fast the puck goes
  const M = new Hockey.Match({ teams: HockeyTeams, seed: 5, user: -1 }); while (M.state !== 'play') M.step(1 / 120); while (M.puck.c && M.puck.c.pos === 'G') M.step(1 / 120);
  const T = M.teams.find(t => t.dir === dir), D = M.teams[1 - T.id], pk = M.puck, put = (p, x, y, vy) => Object.assign(p, { x, y: y * dir, vx: 0, vy: vy * dir, face: Math.atan2(vy * dir, 0), stun: 0, fell: 0 });
  T.sk.forEach((p, i) => put(p, i * 9 - 20, -60, 0)); D.sk.forEach((p, i) => put(p, i * 9 - 20, -50, 0)); put(T.sk[0], 20, fy, 28); put(D.sk[0], 24, dy, 28);
  pk.c = pk.pass = pk.shot = null; pk.inNet = false; Object.assign(pk, { x: 22, y: py * dir, z: 0, vz: 0, vx: 0, vy: v * dir, last: T.sk[1], from: [22, -10 * dir, T.id] }); M.ic = null; M.ev.length = 0;
  for (let i = 0; i < 600; i++) { fy += 28 / 120; dy += 28 / 120; put(T.sk[0], 20, fy, 28); put(D.sk[0], 24, dy, 28); /* both keep their speed, whatever they would rather do */ M.step(1 / 120); for (const e of M.ev) { if (e.k === 'whistle') return e.why; if (e.k === 'waved') return 'waved ' + e.why; } M.ev.length = 0; } return 'nothing';
};
for (const dir of [1, -1]) for (const [what, want, ...a] of [
  ['the forward is ahead, both past the dots', 'waved race', 60, 52, 70, 26], ['the defender is ahead, both past the dots', 'icing', 52, 60, 70, 26],
  ['the forward is ahead, both short of the dots', 'waved race', 30, 20, 60, 60], ['the defender is ahead, both short of the dots', 'icing', 20, 30, 60, 60]]) {
  const got = race(dir, ...a), ok = got === want; if (!ok) bad++; console.log(ok ? 'ok ' : 'BAD', what, dir > 0 ? 'up' : 'down', ':', got);
}
process.exit(bad ? 1 : 0);
