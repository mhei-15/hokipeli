// Defencemen who shoot: how many of a team's shots and goals are theirs, whether somebody is at the net and the lane open when they do, what comes of it, tips and rebounds, and how often somebody is in front of the net at all.
// node test/blueline.js <games> <first seed> [level|ai]. ai: two computers, both counted. With a level an ordinary person's bot is team 0 and only the computer is counted, but YOU=1 counts the bot's team instead.
// RAW=1 in front and test/blueline.js sum <files> add up runs made side by side, GAME=<folder> another copy of the game. SHOW=1 lists the shots of defencemen
const R = {}, add = (k, v = 1) => R[k] = (R[k] || 0) + v;
if (process.argv[2] === 'sum') { for (const f of process.argv.slice(3)) { const z = JSON.parse(require('fs').readFileSync(f, 'utf8').trim().split('\n').pop()); for (const k in z) add(k, z[k]); } show(); process.exit(); }
for (const f of ['engine', 'spots', 'ai', 'teams', 'solo']) require((process.env.GAME ? require('path').resolve(process.env.GAME) : '..') + '/js/' + f + '.js');
const H = Hockey, AI = HockeyAI, hyp = Math.hypot, N = +process.argv[2] || 10, S0 = +process.argv[3] || 1, two = (process.argv[4] || 'ai') === 'ai', YOU = process.env.YOU ? 0 : 1, counted = T => two || T.id === YOU, isD = p => p.pos[1] === 'D';
const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
for (let g = 0; g < N; g++) {
  const r = dice((S0 + g) * 7919), M = new H.Match({ teams: g % 2 ? HockeyTeams : [HockeyTeams[1], HockeyTeams[0]], seed: S0 + g, user: two ? -1 : 0, level: two ? undefined : +process.argv[4], auto: true }); let who = null, nx = 0, n = 0, S = null, had = null; add('team games', two ? 2 : 1);
  const front = T => T.sk.some(p => p !== M.puck.c && p.y * T.dir > 74 && p.y * T.dir < 88 && Math.abs(p.x) < 9), screen = (T, c) => T.sk.some(p => { if (p === c) return false; const [q, d] = H.segNear(c.x, c.y, 0, 89 * T.dir, p.x, p.y); return p.y * T.dir > 67 && q < 0.97 && d < 3; });
  const open = (T, c) => !M.teams[1 - T.id].sk.some(o => { const q = H.segNear(M.puck.x, M.puck.y, 0, 89 * T.dir, o.x, o.y); return q[0] > .04 && q[0] < .9 && q[1] < 2.2; });
  while (M.state !== 'over' && M.period < 4) {
    M.step(1 / 120); n++; const pk = M.puck, c = pk.c;
    for (const e of M.ev) {
      if (e.k === 'shot' && e.p.pos !== 'G') { const p = e.p, T = p.T, d = T.dir, y = p.y * d; S = null; if (y < 25 || M.teams[1 - T.id].out) continue; const pp = M.up(T) > 0;
        S = { t: M.t, T, D: isD(p), k: isD(p) ? 'D shots' : hyp(p.x, 89 - y) > 45 ? 'F shots, over 45 ft' : 'F shots, nearer', log: '' }; if (!counted(T)) continue; add('shots'); add(S.k); if (S.D) { if (pp) add('D shots, a man more'); if (front(T)) add('D shots, a man at the net'); if (screen(T, p)) add('D shots, through a screen'); if (open(T, p)) add('D shots, lane open'); if (T.entryT < 4) add('D shots, off the rush'); if (e.slap) add('D shots, slap'); if (hyp(p.x, 89 - y) > 45) add('D shots, over 45 ft'); }
        if (process.env.SHOW && S.D) console.log(S0 + g, M.t.toFixed(1), p.pos, p.x.toFixed(0), y.toFixed(0), e.slap ? 'slap' : '', e.one ? 'one' : '', front(T) ? 'front' : '-', open(T, p) ? 'open' : '-', pp ? 'pp' : ''); }
      else if (S && counted(S.T)) {
        if (e.k === 'tip') { add('tips'); S.tip = 1; if (S.D) add('D shots tipped'); }
        if (e.k === 'block' && !S.log) { S.log = 'blocked'; if (S.D) add('D shots blocked'); }
        if (e.k === 'save') { S.log = 'saved'; S.sv = M.t; if (S.D) add('D shots saved'); }
      }
      if (e.k === 'goal') { const T = M.teams[e.team]; if (counted(T) && !e.g.en) { add('goals'); const w = T.all.find(p => p.a === e.g.who); if (w && isD(w)) add('goals by D'); if (S && S.T === T) { if (S.tip) add('goals tipped in'); } if (had && had.T === T && M.t - had.t < 4) add('goals from a D shot, tipped or off the rebound', had === S && !S.tip ? 0 : 1); if (rb && rb.T === T && M.t - rb.t < 2.5) add('goals off a rebound'); } S = null; }
      if (e.k === 'save') rb = S ? { T: S.T, t: M.t } : rb; if (S && S.D) had = S;
    } M.ev.length = 0;
    if (M.state !== 'play') { who = null; continue; }
    if (n % 12 === 0) for (const T of M.teams) { if (!counted(T) || !T.has || pk.y * T.dir < 25.5 || !(c && c.team === T.id && c.pos !== 'G')) continue; const set = T.entryT > 2.3, k = M.up(T) > 0 ? 'pp ' : M.up(T) < 0 ? 'short ' : ''; if (!set) continue; add(k + 'set t', .1); if (front(T)) add(k + 'set t, a man at the net', .1);
      if (isD(c)) { add(k + 'D has it t', .1); if (front(T)) add(k + 'D has it t, a man at the net', .1); if (screen(T, c)) add(k + 'D has it t, screen', .1); const o = open(T, c) && Math.min(...M.teams[1 - T.id].sk.map(o => hyp(o.x - c.x, o.y - c.y))) > 7; if (o) add(k + 'D has it t, open', .1); if (o && front(T)) add(k + 'D has it t, open and a man at the net', .1); } }
    // an ordinary person, as in balance.js
    if (two || !c || c.team || c.wind > 0) { if (!c || c.team) who = null; continue; } if (who !== c) { who = c; nx = M.t + .45 + r() * .5; } if (M.t < nx) continue; nx = M.t + .3; const T = M.teams[0], d = hyp(c.x, 89 - c.y); let best = null, bv = -9; for (const m of T.sk) if (m !== c) { const v = AI.lane(M, T, pk.x, pk.y, m.x, m.y, 65) * 1.2 + (m.y - c.y) * .022 + r() * .5 - (c.y > 25 && m.y < 27 ? 1 : 0); if (v > bv) { bv = v; best = m; } }
    if (c.y > 30 && c.y < 86 && d < 42 && r() < (d < 30 ? .65 : .3)) M.tapShoot(0); else if (r() < .6) { M.tapPass(best.x, best.y); if (best.y > 50 && best.y < 85 && r() < .35) M.tapShoot(0); }
  }
}
var rb; if (process.env.RAW) console.log(JSON.stringify(R)); else show();
function show() { const G = R['team games']; for (const k of Object.keys(R).sort()) console.log(k.padEnd(58), (R[k] / G).toFixed(2).padStart(7), String(Math.round(R[k])).padStart(7)); const p = (a, b) => (100 * (R[a] || 0) / (R[b] || 1)).toFixed(0) + '%';
  console.log(`of the shots ${p('D shots', 'shots')} by defencemen, of the goals ${p('goals by D', 'goals')}; ${p('F shots, over 45 ft', 'shots')} by forwards from over 45 ft. A man at the net ${p('set t, a man at the net', 'set t')} of a settled attack, ${p('D has it t, a man at the net', 'D has it t')} of the time a defenceman has it, ${p('pp D has it t, a man at the net', 'pp D has it t')} with a man more`); }
