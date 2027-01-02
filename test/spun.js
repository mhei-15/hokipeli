// The moment of a report (1 Jan 2027): a man gets a pass skating across in front of the net, half turned to it, and is to shoot 0.45 s later. For test/spin.js round and test/clip.js round, in Node and on a page. t: his team, m: 1 he shoots left, -1 the same in a mirror
// Everybody as they stood when the pass got there, in the frame of his team, the net ahead: [pos, x, y, vx, vy, chest, hips, shoots left]
const SPUN = { OWN: [['LW', -0.1, 81.8, -17.5, 5.3, 2.86, 2.88, 1], ['C', -15.7, 67.7, 17.7, 4.3, 0.59, 0.55, 1], ['RW', -22.9, 58.9, -12.5, -1.8, 0.46, 0.07, 0], ['LD', 13.7, 60.3, -2.2, 4.2, 2.63, 2.61, 1], ['RD', 0.8, 47.6, -2.8, 2.7, 1.62, 1.64, 0]], THEIRS: [['LW', -14, 59.3, 3.3, 5.4, 0.44, 0.38, 0], ['C', -3.2, 51.7, 13.6, -2.2, 0.14, -0.62, 0], ['LD', 8.2, 79.3, -6, 8.1, 0.91, -1.49, 1], ['RD', -7.8, 74.3, 7.6, 4.7, -0.34, 0.22, 0]] };
function spun(H, seed, t = 0, m = 1) {
  const { OWN, THEIRS } = SPUN;
  const M = new H.Match({ teams: HockeyTeams, seed, user: t, level: 1, solos: false, fouls: 0, auto: false }), T = M.teams[t], O = M.teams[1 - t], d = T.dir, turn = a => (m < 0 ? Math.PI - a : a) + (d < 0 ? Math.PI : 0); M.setupFaceoff(0, 0); M.state = 'play'; M.puck.hidden = false; M.clock = 1e4; T.wasIn = true; T.entryT = 13; M.place(O.sk.find(q => q.pos === 'RW'), 14 * m * d, 62 * d);
  for (const [S, L] of [[T, OWN], [O, THEIRS]]) for (const [pos, x, y, vx, vy, c, h, left] of L) { const q = S.sk.find(q => q.pos === pos); M.place(q, x * m * d, y * d); q.vx = vx * m * d; q.vy = vy * d; q.face = turn(c); q.hip = turn(h); q.a = Object.assign({}, q.a, { left: m > 0 === !!left }); }
  const p = T.sk.find(q => q.pos === 'LW'), t0 = M.t; Object.assign(M.puck, { c: p, x: -1.7 * m * d, y: 79.4 * d, last: p }); p.gotT = t0; p.viaPass = true; M.ev.length = 0;
  return { M, p };
}
if (typeof module !== 'undefined') module.exports = spun;
