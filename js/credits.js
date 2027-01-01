// The credits of a career, which roll over the person's own rink once the title has been won, and again from the Ladder page as often as somebody likes. cast() works out what is in them, from the save alone and without a page, so that
// test/credits.js can hold every line against the career; Roll is the page. When they come and what stands behind them is in main.js (showCredits()).
// Everything in them has to be true for the career that is shown. Who plays, the coach, the rink and the crowd are those of today, and the numbers those of the way to the title, which never change again. What the save does not know is left out
(function (root) {
'use strict';
const C = root.HockeyClimb, NB = '\u00a0', num = n => String(n).replace(/\B(?=(\d{3})+$)/g, NB), ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'), times = n => n < 3 ? ['Never', 'Once', 'Twice'][n] : n + ' times';
const ROUT = 3, SCENES = 3; // a loss by so many goals is a deleted scene, and of those so many are told, the worst first
const TOP = C.TIERS[2].from + C.TIERS[2].step * 7; // the points the best team of the ladder begins with, so nobody plays for the title with fewer

// At which try the title was won, or 0: nobody knows. G: the games up to it. Until 29 Dec 2026 the best NHL club of a career played for the title, and nothing tells a loss in such a game from any other against them. So in a career from before S.rated (when it began would not do: that is set anew when a career is pasted)
// one loss to them that may have been for the title, as he had the points for it, is enough to say nothing
function tries(S, G) { if (G[G.length - 1][0] !== C.LAST) return 0; let pts = 0; for (const l of G) { if (l[0] === C.LAST) break; if (l[4]) continue; if (l[1] > l[2]) pts += C.TIERS[C.tier(l[0])].pts; else if (!S.rated && l[0] === C.CHAMPS && pts > TOP) return 0; } return G.filter(l => l[0] === C.LAST).length; }

// { team, line, more, parts: [{ head, rows: [[left, right]] }] }, where a row with nothing on the left stands in the middle; or null before the title. more: seen again later, they are those of the team as it is by then, and say so
function cast(S) {
  if (!S.won) return null; const G = S.log.slice(0, S.won), end = G[G.length - 1], T = C.teams(S), stars = S.stars, last = S.last && S.last.title && S.last.us > S.last.them ? S.last : null /* just won: its report still waits */, parts = [], add = (head, rows) => { if (rows.length) parts.push({ head, rows }); }, job = p => [p.job, p.name];
  const away = p => stars.some(q => q.at === p.id), lost = G.filter(l => l[1] < l[2]), off = G.filter(l => l[3] === 3).length, guests = [1, 2].filter(n => G.some(l => l[5] === n)).map(n => C.RINGERS[S.ringers[n - 1]]), nth = tries(S, G), since = S.log.length - S.won;
  add('Starring', S.ros.filter(p => !away(p)).map(job));
  add('Special guests', [...stars.map(p => [T[p.i].name, C.full(p)]), ...(last ? last.gone : []).map(n => ['Left unpaid', n])]);
  add('Back at work', S.ros.filter(away).map(job));
  add('Crew', [['Coach', C.step(S, 'coach')[0]], ['Paid to play', !stars.length ? 'Nobody' : stars.length > 10 ? 'Everybody' : stars.length + ' of 11'], ['Home ice', C.step(S, 'rink')[0]], ['Extras', num(last ? last.crowd : C.came(S)) + ' spectators'], ...guests.map(p => ['Uncredited', `${p[2]} ${p[1]}`])]);
  add('The making of', [['Games', num(G.length)], ['Won', num(G.length - lost.length)], ['Lost', lost.length ? num(lost.length) : 'Never'], ...(off ? [['Walked off the ice', times(off)]] : []), ...(nth ? [['Title game', ord(nth) + ' take']] : [])]);
  add('Deleted scenes', lost.filter(l => l[3] !== 3 && l[2] - l[1] >= ROUT).sort((a, b) => b[2] - b[1] - a[2] + a[1]).slice(0, SCENES).map(l => [C.foe(S, l[0]).name, `Lost ${l[1]}–${l[2]}`])); // a game given up has no real score
  add('Catering', [['', C.SAUSAGE], ...(S.debt ? [['', `who would like their ${num(S.debt)}${NB}€ back`]] : [])]);
  return { team: S.name, line: `${end[1]}–${end[2]} against the ${C.foe(S, end[0]).name}${end[3] === 1 ? ' in overtime' : end[3] === 2 ? ' after a shootout' : ''}`, more: last ? '' : 'Director’s cut' + (since ? `, ${num(since)} ${since > 1 ? 'games' : 'game'} later` : ''), parts };
}
root.HockeyCredits = { cast }; if (!root.document) return;

const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), Look = root.HockeyLook, still = () => !!root.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
// The page. They go up at an even pace and are over by themselves; what moves them is the browser's own animation, which a picture that takes long behind them does not hold up. A phone that asks for less motion gets them as a page that stands still, to be scrolled by hand
class Roll {
  constructor(el, done) { this.el = el; this.done = done; this.way = null; addEventListener('resize', () => { if (this.way) this.go(this.part); }); root.document.addEventListener('visibilitychange', () => { if (this.way) root.document.hidden ? this.way.pause() : this.way.play(); }); }
  start(S) {
    const R = cast(S), e = this.el; e.innerHTML = `<div><header>${Look.sweater(C.wear(S), S)}<h2 style="--em:${Look.long(R.team)}">${esc(R.team)}</h2><p>${esc(R.line).replace('All-Stars', '<span class="nb">All-Stars</span>')}</p>${R.more ? `<p>${R.more}</p>` : ''}</header>${R.parts.map(({ head, rows }) => `<section><h3>${head}</h3><ul>${rows.map(([a, b]) => a ? `<li><span>${esc(a)}</span><b>${esc(b)}</b></li>` : `<li class="mid"><b>${esc(b)}</b></li>`).join('')}</ul></section>`).join('')}<button>Done</button></div>`;
    e.hidden = false; e.scrollTop = 0; e.focus({ preventScroll: true }); this.go(0);
  }
  // from: how far they are, 0 to 1. At first the name of the team stands in the lower half already, so that nobody waits before an empty rink
  go(from) {
    const e = this.el, d = e.firstChild, calm = still() || !d.animate; e.classList.toggle('still', calm); if (this.way) this.way.cancel(); this.way = null; if (calm) return; const h = e.clientHeight, y = Math.round(h * 0.42), pace = Math.max(42, Math.min(66, h / 12)) /* px a second: a line is there for eight seconds or more */, way = y + d.offsetHeight;
    this.way = d.animate([{ transform: `translateY(${y}px)` }, { transform: `translateY(${y - way}px)` }], { duration: way / pace * 1000, fill: 'both' }); this.way.currentTime = from * way / pace * 1000; this.way.onfinish = () => this.done(); if (root.document.hidden) this.way.pause();
  }
  get part() { const t = this.way && this.way.effect.getComputedTiming(); return t ? Math.min(1, (t.progress === null ? 1 : t.progress)) : 1; }
  stop() { if (this.way) this.way.cancel(); this.way = null; this.el.hidden = true; this.el.innerHTML = ''; }
}
root.HockeyCredits.Roll = Roll;
})(typeof window !== 'undefined' ? window : globalThis);
