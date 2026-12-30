// Last night's endings: real games of the NHL, taken over with ten minutes left by whoever plays the team that lost. Here is what it goes by: how the answer for a night is read, which endings it has and in which order, which night it is about,
// and what is kept. No page and no line in it (night-ui.js), runs in Node. The rules are in docs/lastnight.md.
(function (root) {
'use strict';
const R = root.HockeyReel, C = root.HockeyClimb, Q = root.HockeyQuick, SITE = 'https://nhl-proxy.unknown92.workers.dev/v1/score/', NHL = 'https://www.nhl.com', NIGHT = d => SITE + d;
const V = 1, MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR, FROM = 600, CLOCK = R.PERIOD * (1 - FROM / 1200), CLOSE = 2, BACK = 8; // FROM: how far the third period has come when it is taken over, in seconds of a real game, CLOCK: what is left of it, in seconds of play. CLOSE: this many goals apart at most. BACK: how many days old a night may be

// ---------- days ----------
// A night has the date it began on in New York. In the morning it is the one before, as the last games out west are over at about one o'clock there
let zone; try { zone = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }); } catch (e) { }
const iso = t => new Date(t).toISOString().slice(0, 10), isDay = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && Date.parse(d) > 0 && iso(Date.parse(d)) === d, before = d => iso(Date.parse(d) - DAY);
function today(now) { const d = zone && zone.format(now); return isDay(d) ? d : iso(now - 5 * HOUR); }
const last = now => before(today(now));

// ---------- what the NHL says ----------
// Nothing of it is taken on trust. An answer that is no night at all is worth nothing (null); a single game with anything odd in it is left out, as the others lose nothing by that
const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toLowerCase(), team = s => typeof s === 'string' && Object.prototype.hasOwnProperty.call(root.NHLRosters, s), count = (v, max = 60) => Number.isInteger(v) && v >= 0 && v <= max, name = o => o && typeof o.default === 'string' ? o.default.trim().slice(0, 30) : '';
const over = g => /^(OFF|FINAL)$/.test(g.gameState), STR = { pp: 'pp', sh: 'sh' }, MOD = { 'empty-net': 'en', 'penalty-shot': 'free' };
// A man by his two names: with his number, and as he is called on the ice, where he is one of the fourteen in nhl.js. Anybody else has no number, as the answer does not say it, and his first letter where there is another one of that name
// Two of one team may have the very same names: then the number the NHL knows them by tells which (TWINS, by its number: his sweater)
const TWINS = { 8480012: 40, 8483678: 25 }; // Elias Pettersson, the centre and the defenceman, Vancouver
function man(short, first, lst, id) {
  const l = plain(lst), f = plain(first), A = root.NHLRosters[short].filter(r => plain(r[2].split(' ').pop()) === l || plain(r[2]) === l), r = TWINS[id] && A.find(r => r[1] === TWINS[id]) || A.find(r => plain(r[3]) === f) || A.find(r => plain(r[3])[0] === f[0] && A.length === 1); return r ? [r[1], r[2]] : ['', A.length && first ? `${first[0]}. ${lst}` : lst];
}
// One game that is over: { id, po: in the playoffs, h, w: home and away, sc: [home, away] when it is taken over, goals: the ones until then, as R.before() wants them, end: [home, away], ot: 0, 1 overtime, 2 a shootout, late: when the goal that decided it fell, in seconds from the first faceoff, tied: it was level again after the moment, recap }
function one(g) {
  const H = g.homeTeam, W = g.awayTeam; if (!Number.isInteger(g.id) || g.id <= 0 || !H || !W || !team(H.abbrev) || !team(W.abbrev) || H.abbrev === W.abbrev || !count(H.score) || !count(W.score) || H.score === W.score || !Array.isArray(g.goals)) return null;
  const type = (g.gameOutcome || {}).lastPeriodType, ot = { REG: 0, OT: 1, SO: 2 }[type], sc = [0, 0], goals = [], run = []; if (ot === undefined) return null; let at = null, was = 0;
  for (const q of g.goals) {
    const m = q && /^(\d\d?):([0-5]\d)$/.exec(q.timeInPeriod), s = m ? m[1] * 60 + +m[2] : -1, t = q && q.teamAbbrev === H.abbrev ? 0 : q && q.teamAbbrev === W.abbrev ? 1 : -1; if (s < 0 || s > 1200 || t < 0 || !count(q.period, 20) || !q.period) return null;
    const when = (q.period - 1) * 1200 + s, so = ot === 2 && q.period > 4; if (when < was || q.period > 3 && !ot) return null; was = when; sc[t]++; if (sc[0] !== q.homeScore || sc[1] !== q.awayScore) return null; if (so) continue; run.push([when, sc.slice()]);
    if (when > 2400 + FROM) continue; const o = p => p && (name(p.firstName) || name(p.name)) ? man(t ? W.abbrev : H.abbrev, name(p.firstName) || name(p.name), name(p.lastName) || name(p.name).replace(/^\S+\.\s*/, ''), p.playerId) : null, who = o(q); if (!who || !who[1]) return null;
    at = sc.slice(); goals.push({ t, p: q.period, s, n: who[0], who: who[1], as: (Array.isArray(q.assists) ? q.assists : []).map(o).filter(a => a && a[1]).slice(0, 2), k: [STR[q.strength], MOD[q.goalModifier]].filter(Boolean) });
  }
  if (sc[0] !== H.score || sc[1] !== W.score || ot === 2 && Math.abs(sc[0] - sc[1]) !== 1) return null; at = at || [0, 0]; const win = sc[0] > sc[1] ? 0 : 1, low = Math.min(...sc) + 1, x = run.find(r => r[1][win] === low);
  return { id: g.id, po: g.gameType === 3, h: H.abbrev, w: W.abbrev, sc: at, goals, end: sc, ot, late: x ? x[0] : 4000, tied: run.some(r => r[0] > 2400 + FROM && r[1][0] === r[1][1]), recap: typeof g.threeMinRecap === 'string' && /^\/video\/[\w-]{1,200}$/.test(g.threeMinRecap) ? g.threeMinRecap : '' };
}
// A night: { d, prev: the one before it that had games, open: some of it is still to come, odd: a game was left out, which may be right an hour later, games: those that were close, the best first }
function read(json, d) {
  if (!json || typeof json !== 'object' || json.currentDate !== d || !Array.isArray(json.games)) return null; const A = json.games.filter(g => g && (g.gameType === 2 || g.gameType === 3) && /^(OK|TBD)$/.test(g.gameScheduleState)), ids = new Set();
  const B = A.filter(over).map(g => { try { return one(g); } catch (e) { return null; } }), odd = B.some(g => !g);
  const G = B.filter(g => g && !ids.has(g.id) && ids.add(g.id) && Math.abs(g.sc[0] - g.sc[1]) <= CLOSE); for (const g of G) g.d = d; return { d, prev: isDay(json.prevDate) && json.prevDate < d ? json.prevDate : before(d), open: A.some(g => !over(g)), odd, games: rank(G, d) };
}

// ---------- the endings of a night ----------
// The person plays the team that lost: us and them, 0 home and 1 away, and by how much they were in front at that moment
const us = g => g.end[0] < g.end[1] ? 0 : 1, lead = g => g.sc[us(g)] - g.sc[1 - us(g)];
// The best is up front. The days take turns between a goal behind, level and, now and then, two behind, so that it is not the same every morning. A lead to hold is rare and easy, so it is up front only when nothing else is much good. Whatever was decided late, or came back once more, is better than what was not
const WORTH = { '-2': 1, '-1': 4, 0: 4, 1: 6, 2: 5 }, TURN = [[-1, 2.5], [0, 2.5], [-1, 2.5], [0, 2.5], [-2, 6]];
function worth(g, d) { const [k, more] = TURN[Math.round(Date.parse(d) / DAY) % TURN.length]; return WORTH[lead(g)] + (lead(g) === k ? more : 0) + (g.ot ? 1 : g.late > 3300 ? 1 : 0) + (g.tied && lead(g) < 0 ? 1 : 0); }
const rank = (G, d) => G.slice().sort((a, b) => worth(b, d) - worth(a, d) || a.id - b.id);
// Which night is shown, and what to ask for. N: the nights that are known, by date, each with t, when it was asked for. mine: the teams the person follows, whose games are nowhere
// A night with nothing in it, such as at Christmas, leads to the one before. One that is still going on waits until it is over, but for no longer than until ten in the morning over there: a game that was broken off may never end
const seen = (n, mine, S) => n.games.filter(g => !mine.includes(g.h) && !mine.includes(g.w) && !(S && S.shut.includes(g.id))), closed = (n, now) => !n.open || now > Date.parse(n.d) + 39 * HOUR, WAIT = 10 * MIN, SOON = 30 * MIN;
// lost: there is no line. Then the last night that is known is shown, whatever has come after it
function look(S, N, now, lost) {
  let d = last(now), ask = null, odd = false; const far = iso(Date.parse(d) - (BACK - 1) * DAY);
  while (d >= far) { const n = N[d]; if (!n) { ask = ask || d; if (!lost) return { night: null, games: [], ask, none: false }; d = before(d); continue; } odd = odd || !!n.odd; const done = closed(n, now); if (!done && !ask && (now - n.t > WAIT || now < n.t)) ask = d;
    if (done) { const G = seen(n, S.mine, S); if (!ask && (now - n.t > SOON || now < n.t) && now < Date.parse(d) + 3 * DAY && (n.open || n.odd || G.some(g => !g.recap && S.done[g.id]))) ask = d; /* what was missing comes a little later, a recap too */ if (G.length) return { night: n, games: G, ask, none: false }; } d = n.prev; }
  return { night: null, games: [], ask, none: !lost, odd }; // odd: there may have been some, but they could not be read
}
// as many as are of any use, and none from days that are still to come: the phone’s date may have been wrong
const tidy = (N, now) => Object.fromEntries(Object.keys(N).filter(d => isDay(d) && d <= last(now)).sort().slice(-BACK).map(d => [d, N[d]]));

// ---------- the save ----------
// { v, mine: the teams the person follows, n: how many endings were played, w: how many of them won, done: { id: [us, them, 0, 1 overtime or 2 shootout] }, shut: begun, and then the person began to follow one of the two }. The endings themselves come and go with their night
const known = S => !!S && S.v === V && Array.isArray(S.mine) && S.mine.every(team) && count(S.n, 1e6) && count(S.w, S.n) && Array.isArray(S.shut) && !!S.done && typeof S.done === 'object' && Object.values(S.done).every(r => Array.isArray(r) && r.length === 3 && r.every(v => count(v, 99)) && r[0] !== r[1]);
const create = mine => ({ v: V, mine, n: 0, w: 0, done: {}, shut: [] }), KEEP = 200;
function put(S, id, a, b, ot) { S.n++; if (a > b) S.w++; S.done[id] = [a, b, ot]; const old = Object.keys(S.done).map(Number).sort((a, b) => a - b); for (const i of old.slice(0, Math.max(0, old.length - KEEP))) delete S.done[i]; } // the numbers of the games go up with the season
// Two saves of one phone that have gone apart, as one of them found no room in the store: whatever is only in b goes into a
function join(a, b) { if (Object.keys(a.done).length < KEEP) for (const i in b.done) if (!a.done[i]) put(a, +i, ...b.done[i]); a.mine = [...new Set([...a.mine, ...b.mine])]; a.shut = [...new Set([...a.shut, ...b.shut])]; return a; }

// ---------- the match ----------
// Whose rink it is, and the two teams, the person's first
function sides(g) { const t = us(g), k = [g.h, g.w]; return { home: !t, teams: [Q.def(k[t]), Q.def(k[1 - t], true)], crest: Q.def(g.h), from: [g.sc[t], g.sc[1 - t]] }; }
root.HockeyNight = { SITE, NIGHT, NHL, FROM, CLOCK, CLOSE, BACK, MIN, DAY, today, last, read, us, lead, worth, look, seen, tidy, known, create, put, join, sides, man, club: s => C.club(s)[0] };
})(typeof window !== 'undefined' ? window : globalThis);
