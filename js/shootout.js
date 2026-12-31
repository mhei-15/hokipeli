// The shootout: a Match of its own, one shooter against one goalie in turns. How they play an attempt is in solo.js (stage, attempt), as penalty shots in a game are the same; here are the turns, the marks and the end.
(function (root) {
'use strict';
const { Match } = root.Hockey;

// Is it decided? marks: for each team a list of 1 (goal) and 0. Best of `rounds`, then one each until somebody is ahead
function winner(marks, rounds) {
  const [a, b] = marks, s = L => L.reduce((x, y) => x + y, 0), d = s(a) - s(b), la = Math.max(0, rounds - a.length), lb = Math.max(0, rounds - b.length);
  if (a.length >= rounds && b.length >= rounds) return a.length === b.length && d ? (d > 0 ? 0 : 1) : -1; return d > lb ? 0 : -d > la ? 1 : -1;
}

class Shootout extends Match {
  constructor(o) {
    super({ teams: o.teams, user: 0, level: o.level, seed: o.seed, period: 600, fouls: 0 }); this.ev.length = 0; this.rounds = o.rounds || 5; this.all = !!o.all; this.marks = [[], []]; this.log = []; this.win = -1; this.level(o.level);
    // the best hands and shots go first; everybody has been once before anybody goes twice
    this.order = this.teams.map(T => [...T.def.lines.flat(), ...T.def.pairs.flat()].sort((a, b) => b.shot + b.hand - a.shot - a.hand)); this.begin(0);
  }
  // all: every shot is taken, and it can end level, in practice; else it is over once it is decided
  get over() { return this.all ? Math.min(...this.marks.map(L => L.length)) >= this.rounds : this.win >= 0; }
  copy() { return Object.setPrototypeOf(super.copy(), Shootout.prototype); }

  begin(team) {
    const T = this.teams[team], O = this.teams[1 - team], L = this.order[team], p = T.all[1], q = O.all[1]; p.a = L[this.marks[team].length % L.length]; q.a = this.order[1 - team][0]; T.out = O.out = 0; this.stage(p, q);
    this.emit('setup', {});
  }
  // the next man, or false when it is over
  another() { if (this.over) return false; this.begin(this.marks[0].length > this.marks[1].length ? 1 : 0); return true; }

  done(res) { if (this.res) return; const p = this.solo.p; this.solo.over = this.res = res; this.marks[this.side].push(res === 'goal' ? 1 : 0); this.log.push({ team: this.side, a: p.a, res }); const [a, b] = this.marks.map(L => L.reduce((x, y) => x + y, 0)); this.win = !this.all ? winner(this.marks, this.rounds) : this.over && a !== b ? +(b > a) : -1; this.phase = 'after'; this.phT = 0; if (this.state === 'play') { this.state = 'dead'; this.why = res; this.stateT = 99; } this.emit('done', { res, team: this.side }); }

  step(dt) {
    this.t += dt; this.phT += dt; for (const T of this.teams) this.settle(T.g, dt); const pk = this.puck; if (this.phase !== 'after') { this.attempt(dt); return; }
    this.glide(dt); if (pk.c && pk.c.pos === 'G') this.carryPuck(dt); else { pk.c = null; this.freePuck(dt); }
  }
}
root.HockeyShootout = { Shootout, winner };
})(typeof window !== 'undefined' ? window : globalThis);
