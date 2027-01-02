// Tired legs, as one sees them: a bar under each name on the scoreboard (legs() in main.js) and an orange or red ring on the ice under whoever is tired (marksOf() in js/3d/view3d.js, rings() in render.js). Both say the same: a man has his ring
// orange from where a bar for him alone would be orange, and red from where it would be red. How tired somebody gets and what it costs him is in engine.js (TIRED); nothing here changes anything in the match. Runs in Node
(function (root) {
'use strict';
const { TIRED, clamp } = root.Hockey;
const EDGE = [0.6, 0.3]; // from so much left down it is orange, and red: 36 and 51 s out on the ice, or less for a team that is stuck
const IN = 0.35, FAINT = 0.45; // a ring comes, turns red, and gets fainter or stronger within so many seconds. FAINT: so strong while the person's team has not got the puck, or thick rings all round would take the eye off it

const left = t => clamp(1 - (t - TIRED.BAR[0]) / (TIRED.BAR[1] - TIRED.BAR[0]), 0, 1), stage = v => v <= EDGE[1] ? 2 : v <= EDGE[0] ? 1 : 0; // how much somebody has left who has been out for t seconds, 1 to 0, and what that is: 0 fresh, 1 orange, 2 red
const team = T => left(T.sk.reduce((s, p) => s + p.shT, 0) / (T.sk.length || 1)); // what a team has left: T.lineT, but right at a whistle too, where that is still the sum of those who have gone
const man = p => stage(left(p.shT));
const ice = M => !M.phase && !M.marks && !M.pucks; // not in a penalty shot, the shootout or target practice

// Who has a ring, asked once a frame. Nobody gets less tired while he is out, so none comes and goes, but for whoever has the puck, of either team: he has none, and gets it back gently, or a puck that is off his stick for a moment would make it flicker. Kept here, by the clock of the match, never in the match
class Rings {
  constructor() { this.of = new Map(); this.M = null; this.t = 0; this.loud = FAINT; }
  // [{ p, k: how much of it is there, red: how far it has turned red }], the latter two 0 to 1. At a faceoff they are there at once, as the picture cuts to it. T: the person's team. How strong all of them are is in loud: wholly while that team has the puck, which is when one looks for somebody to attack
  look(M, T) {
    const dt = this.M === M ? clamp(M.t - this.t, 0, 1) : 9, was = this.of, now = this.of = new Map(), out = []; this.M = M; this.t = M.t; if (!ice(M) || M.state !== 'play' && M.state !== 'faceoff') return out;
    const step = M.state === 'play' ? dt / IN : 1, to = T.has && M.state === 'play' ? 1 : FAINT; /* at a faceoff nobody has it yet */ this.loud += clamp(to - this.loud, -step, step); for (const U of M.teams) for (const p of U.sk) { const n = p === M.puck.c ? 0 : man(p); if (!n) continue; let r = was.get(p); if (!r || r.a !== p.a) r = { p, a: p.a, k: 0, red: n - 1 }; r.k = Math.min(1, r.k + step); r.red = clamp(r.red + (n > 1 ? step : -step), 0, 1); now.set(p, r); out.push(r); }
    return out;
  }
}
root.HockeyTired = { EDGE, FAINT, left, stage, team, man, ice, Rings };
})(typeof window !== 'undefined' ? window : globalThis);
