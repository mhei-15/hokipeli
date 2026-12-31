// ReelSeason: one club of the Liiga through its real season, with the third period of each of its games played by the person. Here is what it goes by: how the answers of liiga.fi
// are read, which game waits, the table, and the match that begins after two periods. No page and no line in it (reel-ui.js), runs in Node. The rules are in docs/reelseason.md.
(function (root) {
'use strict';
const L = root.HockeyLeague, SEASON = 2027, SITE = 'https://liiga.fi/api/v2/', LIST = `${SITE}schedule?tournament=runkosarja&season=${SEASON}`, GAME = id => `${SITE}games/${SEASON}/${+id}`, SUMS = id => `${SITE}games/stats/${SEASON}/${+id}`;
const V = 1, MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR, PERIOD = 300, TWO = 2400; // PERIOD: the periodLen of the match, in seconds: the third takes longer by its last minute, see CLOCK. TWO: two real periods, in seconds
const EARLY = 80 * MIN, LONG = 5 * HOUR, OPEN = 7 * DAY; // two periods and the break after the first never take less than EARLY. LONG: after that no game still goes on. OPEN: how long the very last game of the season waits, as no other follows it

// ---------- what liiga.fi says ----------
// Nothing of it is taken on trust: whatever is not as expected makes the whole answer worth nothing (null), as a table with one game missing would be wrong without anybody seeing it
const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), CLUB = new Map(L.CLUBS.map((c, i) => [plain(c.name), i])); CLUB.set('k-espoo', CLUB.get('kiekko-espoo'));
const club = n => typeof n === 'string' && CLUB.has(plain(n)) ? CLUB.get(plain(n)) : -1, count = (v, max = 60) => Number.isInteger(v) && v >= 0 && v <= max;
// The schedule: every game of the regular season as { id, at: when it begins, h, w: home and away club, gh, gw: goals, ot: decided after sixty minutes, on: it has begun, end: it is over }, in the order they are played
function read(json) {
  if (!Array.isArray(json) || json.length < 100) return null; const out = [], ids = new Set(), clubs = new Set();
  for (const x of json) {
    if (!x || typeof x !== 'object') return null; const at = Date.parse(x.start), h = club(x.homeTeamName), w = club(x.awayTeamName), on = x.started === true, end = x.ended === true;
    if (!Number.isInteger(x.id) || x.id <= 0 || ids.has(x.id) || x.season !== SEASON || !(at > 0) || h < 0 || w < 0 || h === w || typeof x.started !== 'boolean' || typeof x.ended !== 'boolean') return null;
    if ((on || end) && !(count(x.homeTeamGoals) && count(x.awayTeamGoals))) return null; ids.add(x.id); clubs.add(h).add(w);
    const over = end && x.homeTeamGoals !== x.awayTeamGoals; /* level and over: the last goal is not in yet */ if (over && !/^ENDED_DURING_(REGULAR|EXTENDED|WINNING)_/.test(x.finishedType)) return null;
    out.push({ id: x.id, at, h, w, gh: over ? x.homeTeamGoals : 0, gw: over ? x.awayTeamGoals : 0, ot: over && !x.finishedType.includes('REGULAR') ? 1 : 0, on: on || end, end: over });
  }
  return clubs.size === L.CLUBS.length ? out.sort((a, b) => a.at - b.at || a.id - b.id) : null;
}
// One game, as far as two periods and no further: how it ended is not in what this returns. { id, on, two: two periods are over, sc: [home, away] after them, goals: [{ t: 0 home, 1 away, p: period, s: second of it, n, who, as: [[n, name]], k }] }
// Penalty shots that were no goal stand among the goals there: their kind ends in a nought, or nobody has scored
const KIND = { YV: 'pp', YV2: 'pp', AV: 'sh', TM: 'en', RL: 'free' };
function one(json, id) {
  const g = json && json.game; if (!g || g.id !== id || g.season !== SEASON || typeof g.started !== 'boolean' || typeof g.ended !== 'boolean' || !(g.gameTime >= 0) || !Array.isArray(g.periods)) return null;
  const num = new Map(), sides = [g.homeTeam, g.awayTeam], goals = [], sc = [0, 0]; for (const A of [json.homeTeamPlayers, json.awayTeamPlayers]) if (Array.isArray(A)) for (const p of A) if (p && count(p.jersey, 99)) num.set(p.id, p.jersey);
  if (!g.started && !g.ended) return { id, on: false, two: false, sc, goals }; if (!sides.every(T => T && club(T.teamName) >= 0 && Array.isArray(T.goalEvents))) return null;
  const man = p => p && typeof p.lastName === 'string' ? [num.has(p.playerId) ? num.get(p.playerId) : '', p.lastName.slice(0, 30)] : null;
  for (let t = 0; t < 2; t++) for (const e of sides[t].goalEvents) {
    if (!e || !Array.isArray(e.goalTypes) || !count(e.gameTime, 9999) || !count(e.period, 9)) return null; if (e.period > 2 || !e.scorerPlayerId || e.goalTypes.some(k => String(k).endsWith('0'))) continue;
    const who = man(e.scorerPlayer); if (!who || e.period < 1) return null; const k = [...new Set(e.goalTypes.map(k => KIND[k]).filter(Boolean))]; sc[t]++;
    goals.push({ t, p: e.period, s: Math.max(0, Math.min(1200, e.gameTime - (e.period - 1) * 1200)), n: who[0], who: who[1], as: (Array.isArray(e.assistantPlayers) ? e.assistantPlayers : []).map(man).filter(Boolean).slice(0, 2), k });
  }
  // the goals by period are counted there as well. Should the two not agree, the score is that one, and nobody is named, rather than somebody missing
  const two = g.ended || g.gameTime >= TWO || g.currentPeriod > 2, P = g.periods.filter(p => p && (p.index === 1 || p.index === 2)), by = ['homeTeamGoals', 'awayTeamGoals'].map(k => P.reduce((s, p) => s + p[k], 0)); if (two && P.length !== 2 || !by.every(v => count(v))) return null; const same = by[0] === sc[0] && by[1] === sc[1];
  return { id, on: true, two, sc: by, goals: same ? goals.sort((a, b) => a.p - b.p || a.s - b.s) : [] };
}
// The numbers of the same two periods, of each side, home first: { shots: on goal, pp: power plays, ppG: goals on them, blocks, fo: faceoffs won }. o: that game from one(). Null if anything is odd, or if a goal is missing there or the end of a period
// Once the game is over the answer holds the rest of it as well: that is not looked at. Its own "shots" are all attempts, wide ones and blocked ones too, so shots on goal are what the goalie at the other end has saved, and the goals
const FULL = 1080; // seconds a net has to have had its goalie in a period for it to be there to its end. A delayed penalty takes him away for less than a minute
function sums(json, o) {
  const sides = json && [json.homeTeam, json.awayTeam]; if (!o || !o.two || !sides || !sides.every(Array.isArray)) return null; const all = (A, k) => A.reduce((n, p) => n + (p && p.period && count(p.period[k], 1200) ? p.period[k] : NaN), 0), out = [];
  for (let t = 0; t < 2; t++) {
    const n = { shots: 0, pp: 0, ppG: 0, blocks: 0, fo: 0 }, power = new Set(); let goals = 0; // power: each has a letter of its own, and stands in both periods if it goes on after the break
    for (const q of [1, 2]) {
      const [me, them] = [t, 1 - t].map(i => sides[i].filter(p => p && p.period === q)), [P] = me, net = them[0] && them[0].goaliePeriodStats; if (me.length !== 1 || them.length !== 1 || ![net, P.periodPlayerStats, P.powerPlayInstances].every(Array.isArray) || ![P.goals, P.powerPlayGoals, P.faceOffWins].every(v => count(v)) || !(all(net, 'timeofice') >= FULL)) return null;
      const some = P.periodPlayerStats.filter(p => !p || !p.period || p.period.blockedShots !== null); /* whoever hardly played has no blocks, not even a nought */ if (!some.length) return null;
      goals += P.goals; n.shots += all(net, 'saves') + P.goals; n.ppG += P.powerPlayGoals; n.blocks += all(some, 'blockedShots'); n.fo += P.faceOffWins; for (const w of P.powerPlayInstances) power.add(w);
    }
    n.pp = power.size; if (goals !== o.sc[t] || n.ppG > n.pp || n.ppG > goals || o.goals.length && o.goals.filter(g => g.t === t && g.k.includes('pp')).length !== n.ppG) return null; out.push(n);
  }
  return fit(out);
}
const fit = n => Array.isArray(n) && n.length === 2 && n.every(s => s && ['shots', 'pp', 'ppG', 'blocks', 'fo'].every(k => count(s[k], 99))) ? n : null; // also for what was kept on the phone
// as they are kept on the phone: a row for each game instead of a named field for everything
const slim = G => G.map(g => [g.id, g.at / MIN, g.h, g.w, g.gh, g.gw, g.on + g.ot * 2 + g.end * 4]), full = A => A.map(([id, at, h, w, gh, gw, f]) => ({ id, at: at * MIN, h, w, gh, gw, ot: f >> 1 & 1, on: !!(f & 1), end: !!(f & 4) }));

// ---------- the save ----------
// { v, year: of the season, my: the club, past: games up to this moment stay as they were: they were over when it was picked, or have been left, shut: games played or begun with another club, which nobody gets a second go at,
// done: { id: [home goals, away goals, ot, home, away] } }
const known = S => !!S && S.v === V && S.year === SEASON && Array.isArray(S.shut) && Number.isInteger(S.my) && !!L.CLUBS[S.my] && S.past >= 0 && !!S.done && typeof S.done === 'object' && Object.values(S.done).every(r => Array.isArray(r) && r.length === 5 && r.every(v => count(v, 99)) && r[0] !== r[1] && L.CLUBS[r[3]] && L.CLUBS[r[4]]);
const mine = (S, G) => G.filter(g => g.h === S.my || g.w === S.my);
function create(my, G, shut = []) { const S = { v: V, year: SEASON, my, past: 0, shut, done: {} }; S.past = Math.max(0, ...mine(S, G).filter(g => g.end).map(g => g.at)); return S; }
// A game that is moved keeps its id, and so its result. Should it come back under another one, the result goes along: to a game of the same two clubs that was not there before
function claim(S, G, old) {
  let n = 0; for (const id of Object.keys(S.done)) { const r = S.done[id], to = renamed(S, +id, r[3], r[4], G, old); if (to) { delete S.done[id]; S.done[to] = r; n++; } } return n;
}
function renamed(S, id, h, w, G, old) { if (!old || G.some(g => g.id === id)) return 0; const g = G.find(g => g.h === h && g.w === w && !S.done[g.id] && !old.some(o => o.id === g.id)); return g ? g.id : 0; }
// Once liiga.fi has said that a game has begun, all before it are over and done with, whatever happens to that one afterwards. True if that is news
function shut(S, G) { const A = mine(S, G), k = A.reduce((k, g, i) => g.on ? i : k, -1), to = k > 0 ? A[k - 1].at : 0; if (to <= S.past) return false; S.past = to; return true; }

// ---------- which game it is about ----------
// t: when liiga.fi was last asked. Whatever should have begun by the clock has, unless it was asked since and says no: then it has been put off
const begun = (g, now, t) => g.on || g.at <= now && t < g.at + 30 * MIN;
// { g: the last game that has begun, next: the one after it, what }. what: 'none' has been played yet, 'on' it goes on, 'ready' two periods are over and the third waits, 'half' the third was begun, 'done' it is played, 'real' the real result stands
// half: the id of a third period that was begun. A game waits until the club's next one begins, and that takes the word of liiga.fi, not only the clock of the phone: it may begin late, or be put off that very evening
function look(S, G, now, t, two, half) {
  const A = mine(S, G), at = k => { const g = A[k] || null; return { g, next: A.slice(k + 1).find(g => !S.done[g.id] && (g.at > now || begun(g, now, t))) || null, what: state(S, g, A.slice(k + 1).some(g => !g.on), now, two, half) }; }; let k = -1, c = -1; A.forEach((g, i) => { if (g.on) k = i; if (begun(g, now, t)) c = i; });
  let v = at(k); if (c > k && !/^(ready|half)$/.test(v.what)) v = at(c); return Object.assign(v, { waits: /^(ready|half)$/.test(v.what), hide: /^(on|ready|half)$/.test(v.what) ? v.g.id : 0 });
}
function state(S, g, more, now, two, half) {
  return !g ? 'none' : S.done[g.id] ? 'done' : g.at <= S.past || S.shut.includes(g.id) || !more && now - g.at > OPEN ? 'real' : half === g.id ? 'half' : g.end || two && two.id === g.id && two.two ? 'ready' : 'on';
}
// What to ask liiga.fi for now: 'list', the id of a game, both or nothing. Seldom: the schedule every ten minutes while anybody plays, else four times a day; the person's own game only once its second period may be over, every two minutes until it is
// Then, once for each game and never again whatever comes of it, the numbers of its two periods: 'n' and the id (two.n: undefined as long as nobody has asked)
// All that is wanted, the schedule first; the caller takes turns when one of them does not come, so that neither can keep the other waiting for ever
function due(S, G, now, t, two, half) {
  if (!G || now < t) return ['list']; const out = [];
  if (S && mine(S, G).some(g => !g.on && g.at <= now && t < g.at) /* has it begun? */ || now - t > (G.some(g => !g.end && g.at <= now && now - g.at < LONG) ? 10 * MIN : 6 * HOUR)) out.push('list');
  if (S) { const v = look(S, G, now, t, two && two.o, half), known = two && two.o.id === (v.g || {}).id; if (/^(on|ready)$/.test(v.what) && !(known && (two.o.two || now >= two.t && now - two.t < 2 * MIN)) && (v.g.end || now >= v.g.at + EARLY)) out.push(v.g.id); if (v.what === 'ready' && known && two.o.two && two.n === undefined) out.push('n' + v.g.id); }
  return out;
}

// ---------- the table ----------
// Three points for a win, two after sixty minutes, one for losing there; then goal difference, then goals, as liiga.fi orders them. real: without the person. hide: games that are left out
function table(S, G, real, hide = []) {
  const T = L.CLUBS.map((c, i) => ({ i, name: c.name, gp: 0, w: 0, otw: 0, otl: 0, l: 0, gf: 0, ga: 0, pts: 0 })), D = real || !S ? {} : S.done, ids = new Set(G.map(g => g.id));
  const put = (h, w, a, b, ot) => { for (const [t, f, g] of [[T[h], a, b], [T[w], b, a]]) { t.gp++; t.gf += f; t.ga += g; if (f > g) ot ? t.otw++ : t.w++; else ot ? t.otl++ : t.l++; t.pts += f > g ? ot ? 2 : 3 : ot ? 1 : 0; } };
  for (const g of G) { if (hide.includes(g.id)) continue; const r = D[g.id]; if (r) put(g.h, g.w, r[0], r[1], r[2]); else if (g.end) put(g.h, g.w, g.gh, g.gw, g.ot); }
  for (const id in D) if (!ids.has(+id) && !hide.includes(+id)) put(D[id][3], D[id][4], D[id][0], D[id][1], D[id][2]); // played, and gone from the schedule for now
  return T.sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.i - b.i);
}
// Every third period the person has played, the latest first: { g, me: [own goals, theirs, ot], real: the same as it really ended, or null as long as it goes on }
function played(S, G) {
  return G.filter(g => S.done[g.id]).reverse().map(g => { const r = S.done[g.id], own = (a, b, ot) => g.h === S.my ? [a, b, ot] : [b, a, ot]; return { g, me: own(r[0], r[1], r[2]), real: g.end ? own(g.gh, g.gw, g.ot) : null }; });
}

// ---------- the match ----------
// How far a period has come, in the seconds of a real game: every period has its twenty minutes there, whatever its length, and an overtime with a shootout after it five. c: what is left on the clock of the match, p: which period.
// In a real game that was taken over (M.real) the last of the twenty minutes is as long as it is played, and the others go by faster: span() in engine.js. at() is the way back, for the third of such a game
// From the horn until they line up again the match is in the next period already, with nothing on its clock: that is the end of the one before (per())
const per = M => M.period - (M.state === 'break' ? 1 : 0), { LAST } = root.Hockey.REAL, THIRD = { periodLen: PERIOD, real: 1, ends: 1 }; // THIRD: such a match for whoever knows only its clock
const whole = (M, p) => p > 3 && M.ends ? 300 : 1200;
function gone(M, c, p) { const len = p > 3 ? Math.max(120, M.periodLen) : M.periodLen, all = whole(M, p); return Math.min(all, Math.max(0, !M.real || all < 1200 ? (len - c) / len * all : c < LAST ? all - c : all - LAST - (c - LAST) / len * all)); }
const real = (M, c = M.clock, p = per(M)) => Math.floor(gone(M, c, p) + 1e-6), at = s => s > 1200 - LAST ? 1200 - s : LAST + (1200 - LAST - s) / 1200 * PERIOD, CLOCK = at(0);
// The same as a clock on the wall shows it: up as in the Liiga, or down as in the NHL (M.real is 2)
const shown = M => M.real === 2 ? whole(M, per(M)) - real(M) : real(M);
// And in words, for the strip: with tenths in the last minute, where a second is a second
function time(M) {
  const s = shown(M), two = v => String(v).padStart(2, '0'); if (!(M.clock > 1e-5 && M.clock < LAST)) return `${Math.floor(s / 60)}:${two(s % 60)}`; const p = per(M), all = whole(M, p), t = gone(M, M.clock, p) * 10, n = M.real === 2 ? Math.ceil(all * 10 - t - 1e-5) : Math.floor(t + 1e-5); return `${Math.floor(n / 600)}:${two(Math.floor(n / 10) % 60)}.${n % 10}`;
}
// What is left of a penalty on that clock, in whole seconds. t: in seconds of play. The horn costs it a step of the match, which is not to show as a second
function penalty(M, t) { let n = 0; for (const [s, k] of M.stretches()) { if (t <= s) { n += t * k; t = 0; break; } n += s * k; t -= s; } return Math.ceil(n + t - 0.02); }
// Shots on goal of a team in the whole game: those of the match, and the real ones before it (M.prior), which only whoever shows them knows of
const onGoal = (M, t) => M.teams[t].st.shots + (M.prior ? M.prior[t] : 0);
// The third period: an ordinary match of three periods that begins with the last one. sc: the score so far, the person's team first. Its clock is that of a real game, counting up
// clock: what is left of it, in seconds of play, if it is not taken over at its beginning (CLOCK), ends: 0 in the playoffs, which know no shootout
function third(o, sc, clock = CLOCK, ends = 1) { const M = new root.Hockey.Match(Object.assign({}, o, { period: PERIOD, ends, real: 1 })); M.period = 3; M.clock = clock; M.teams.forEach((T, i) => { T.score = sc[i]; }); return M; }
// The real goals of the first two periods as goals of this match, for the scoring summary. The man himself where he is in the line-up, so that a third goal counts as his third
function before(G, home, teams) {
  const X = new Map(); // those who are not in it: the same man each time
  const men = teams.map(d => [...d.lines.flat(), ...d.pairs.flat(), d.goalie]), find = (t, n, name) => { const w = plain(name); return men[t].find(p => p.num === n && plain(p.name).endsWith(w)) || men[t].find(p => plain(p.name) === w) || X.get(t + ' ' + n + name) || X.set(t + ' ' + n + name, { num: n, name }).get(t + ' ' + n + name); };
  return G.map(g => { const t = home ? g.t : 1 - g.t, o = { team: t, period: g.p, clock: g.c === undefined ? at(g.s) : g.c, who: find(t, g.n, g.who), as: g.as.map(a => find(t, a[0], a[1])), x: 0, z: 1, en: false }; for (const k of g.k) o[k] = true; return o; });
}
// The goals of a match in the same few words, for a third period that has to go on without the match itself
const short = M => M.goals.map(g => ({ t: g.team, p: g.period, c: g.clock, n: g.who.num, who: g.who.name, as: g.as.map(a => [a.num, a.name]), k: ['pp', 'sh', 'en', 'free'].filter(k => g[k]) }));
// A shootout that goes on after the marks there are
function shots(o, marks) { const D = new root.HockeyShootout.Shootout(o); marks.forEach((L, t) => L.forEach((v, i) => { D.marks[t].push(v); D.log.push({ team: t, a: D.order[t][i % D.order[t].length], res: v ? 'goal' : 'save' }); })); D.win = root.HockeyShootout.winner(D.marks, D.rounds); if (!D.another()) D.phase = 'after'; D.ev.length = 0; return D; }
root.HockeyReel = { SEASON, LIST, GAME, SUMS, PERIOD, CLOCK, LAST, THIRD, MIN, HOUR, read, one, sums, fit, slim, full, known, create, claim, renamed, shut, mine, look, due, table, played, per, real, at, shown, time, penalty, third, before, short, onGoal, shots };
})(typeof window !== 'undefined' ? window : globalThis);
