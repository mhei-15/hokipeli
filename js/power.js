// Power play practice: one power play after another against 4 or 3 men, each from a faceoff in their zone and as long as in a game. Without an end (of: 0) it goes on until somebody has had enough: a goal, or their men are back
// and the attack is over, and stoppages in between are played as usual. With one (of: how many) every attack also ends when the puck is out of their zone or the whistle blows, whatever for, and log says what came of each.
// The engine knows nothing of it: the match only gets men in the box, no fouls, every faceoff won (options fouls and wins), a clock that never runs out, and an even score, as teams play differently when behind. Runs in Node
(function (root) {
'use strict';
const OUT = 20 /* the puck is out of the zone, in feet from centre: a little past the blue line, as it may roll over it and be held in */, REST = 6 /* how long an attack may still go on once their men are back */;
const SAY = { goal: 'Goal', against: 'They scored', cleared: 'Cleared', lost: 'Out of the zone', time: 'Time is up', save: 'Saved', cover: 'Covered', offside: 'Offside', icing: 'Icing' };

class Power {
  // edge: called with the match just before anything in it is changed (notes.js)
  constructor(o) { this.men = o.men || 1; this.of = o.of || 0; this.edge = o.edge || (() => { }); this.tries = 0; this.goals = [0, 0]; this.over = 0; this.log = []; this.done = false; this.from = -1; }
  begin(M) { M.ev.length = 0; M.clock = 1e6; this.next(M); M.setupFaceoff(...M.next); }
  // the next one, from the coming faceoff
  next(M) {
    if (M.t) this.edge(M); const O = M.teams[1], L = O.def.lines, D = O.def.pairs, men = [L[L.length - 1][0], D[D.length - 1][1]], s = ++this.tries % 2 ? -1 : 1; this.over = 0; this.from = -1;
    O.box = men.slice(0, this.men).map(a => ({ a, kind: '', t: M.minor })); for (const T of M.teams) { T.score = 0; T.rest = []; for (const p of T.all) p.shT = 0; } M.why = ''; M.offender = -1; M.next = [22 * s, 69 * M.teams[0].dir];
  }
  // one of those that are counted is over. After the last one the match is left as it is, for whoever shows the result
  end(M, how, who) { this.log.push({ how, say: SAY[how] || 'Stopped', who: who || null, t: this.from < 0 ? 0 : M.t - this.from }); if (this.log.length < this.of) this.next(M); else this.done = true; }
  // something has happened in the match
  heard(e, M) {
    if (this.done) return; if (e.k === 'goal') { this.goals[e.team]++; if (this.of) this.end(M, e.team ? 'against' : 'goal', e.g.who); else this.next(M); }
    else if (e.k === 'release' && !this.over) this.over = M.t; else if (this.of && e.k === 'whistle' && e.why !== 'over') this.end(M, e.why);
  }
  // after every step. Returns what is to be said when it has blown the whistle
  step(M) {
    if (this.done) return ''; if (M.state !== 'play') { if (!this.of && this.over && M.state === 'dead') this.next(M); return ''; }
    const pk = M.puck, up = pk.y * M.teams[0].dir, stop = () => { this.edge(M); M.whistle('over', 0, 0); }; if (this.from < 0) this.from = M.t;
    if (this.of && up < OUT) { const how = (pk.c || pk.last || {}).team === 1 ? 'cleared' : 'lost'; stop(); this.end(M, how); return SAY[how]; }
    if (this.over && !pk.shot && (up < 25 || pk.c && pk.c.team === 1 || M.t > this.over + REST)) { stop(); if (this.of) this.end(M, 'time'); else this.next(M); return this.of ? SAY.time : 'Power play over'; }
    return '';
  }
}
root.HockeyPower = { Power, SAY };
})(typeof window !== 'undefined' ? window : globalThis);
