// The career: from a team of nobodies in beer league to beating the champions of the NHL, after the old Death Rally. Rules and tables only: no drawing and no
// storage, so that thousands of careers can be played in tests (test/climb.js). The screens are in climb-ui.js. It has nothing to do with the season but the
// line-ups and colours of eight Liiga clubs, which it borrows from league.js and liiga.js.
(function (root) {
'use strict';
const L = root.HockeyLeague, V = 1, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r3 = v => Math.round(v * 1000) / 1000;

// ---------- everything that can be tuned ----------
// The three leagues. win, lose: prize money. trip: what it costs to get them here, paid before the game. seat: the price of a ticket: the winner takes what the tickets bring, or a big rink would pay for every trip and nothing would be at stake. pts: for a win, on the ladder.
// rest: what a win brings the others when they play each other, less, so that the ladder can be climbed. from, step: the points the weakest of its eight starts with, and how many more each better one has. low, high: how strong they are, 1 being an average Liiga player
// draws, stay: how many opponents ask for a game before the league is booked up, and for how many seconds each
const TIERS = [
  { name: 'Beer league', word: 'Easy', win: 500, lose: 100, trip: 0, seat: 5, pts: 2, rest: 1, from: 2, step: 2, low: 0.77, high: 0.9, draws: 4, stay: [11, 16] },
  { name: 'Liiga', word: 'Medium', win: 7000, lose: 0, trip: 2000, seat: 9, pts: 6, rest: 2, from: 21, step: 5, low: 0.92, high: 1.05, draws: 5, stay: [9, 14] },
  { name: 'NHL', word: 'Hard', win: 60000, lose: 0, trip: 20000, seat: 15, pts: 12, rest: 4, from: 62, step: 12, low: 1.04, high: 1.15, draws: 6, stay: [7, 12] }
];
// What money buys, one step after the other. [name, price]; the first is what the team starts with
const GEAR = {
  sticks: { name: 'Sticks', does: 'Shots, passes and puck control', add: ['hand', 'pass', 'shot'], up: [0, 0.056, 0.112, 0.168, 0.224, 0.28], steps: [['Wooden sticks from the attic', 0], ['Wooden sticks from a shop', 500], ['Composite sticks', 2500], ['Made-to-measure composite', 10000], ['Prototype sticks', 35000], ['Alien laser sticks', 80000]] },
  skates: { name: 'Skates', does: 'Speed', add: ['speed'], up: [0, 0.04, 0.08, 0.12, 0.16, 0.2], steps: [['Figure skates', 0], ['Second-hand hockey skates', 500], ['New amateur skates', 2500], ['Carbon pro skates', 10000], ['Prototype skates, heated blades', 40000], ['Rocket skates', 90000]] },
  helmets: { name: 'Helmets', does: 'Defending', add: ['def'], up: [0, 0.085, 0.17, 0.255, 0.34, 0.425], steps: [['Dad’s old helmets, no visors', 0], ['Helmets with a cage', 300], ['Helmets with a visor', 1600], ['Pro helmets, fitted', 7000], ['Prototype helmets, smart foam', 22000], ['Mind-reading helmets', 55000]] },
  pads: { name: 'Goalie gear', does: 'Saves', goalie: true, up: [0, 0.13, 0.26, 0.39, 0.52, 0.65], steps: [['Sofa cushions', 0], ['Pads from the junior team', 400], ['Proper amateur pads', 2000], ['Pro pads', 9000], ['Prototype pads', 28000], ['A force field', 70000]] },
  rink: { name: 'Rink', does: 'Room for more people', seats: [120, 300, 800, 2000, 5000, 12000], steps: [['The pond behind the school', 0], ['The pond, with a stand', 600], ['The municipal ice hall', 3000], ['A real arena', 15000], ['An arena with a roof that opens', 50000], ['The Ice Dome, on the Moon', 120000]] }
};
const KINDS = Object.keys(GEAR), START = { money: 200, fans: 0.35 };
// How the crowd takes a result, by how likely a win was (e): people come back for surprises and stay away after a loss that nobody expected
const mood = (won, e) => won ? 0.04 + 0.2 * (1 - e) : -0.01 - 0.26 * e, FEW = 0.1, MOVE = 1.35, SULK = 0.1; // FEW: they always come. MOVE: a new rink is worth seeing. SULK: how many more stay away when their team has walked off
const BENCH = 0.82, K = 12; // how good the person's men are in the gear they start with; how much a difference in strength decides

// ---------- the 24 others, strongest first in each league ----------
const kit = L.kit, YELLOW = { num: '#15130c', light: '#15130c', helmet: '#15130c', deep: '#0d0c08' };
const OTHERS = [
  [['Jyskän Parsijat', 'PAR', kit('#2f6b3a', '#1b4122', '#e8dcc0', '#1c2a1e')], ['Sunnuntain Sankarit', 'SAN', kit('#8c2f6b', '#571b42', '#f4d35e', '#2a1322')], ['HC Kolmas Puoliaika', 'KOL', kit('#8a4b16', '#55300f', '#f3e3b3', '#2b1a0c')], ['Polvituki -82', 'P82', kit('#3b4a8c', '#232d59', '#e4572e', '#1a2142')],
    ['Saunan Lämmittäjät', 'LÄM', kit('#a63a1e', '#6a2412', '#f2c14e', '#2a1510')], ['Takapenkin Tähdet', 'TÄH', kit('#214e5c', '#12303a', '#f2f0e6', '#10242b')], ['Nakkikioski United', 'NAK', kit('#c0392b', '#7d2419', '#f6d13d', '#33221c')], ['HC Keski-ikä', 'IKÄ', kit('#5a5f66', '#383c41', '#d9c7a3', '#26292d')]],
  ['LUK', 'SAI', 'JYP', 'KÄR', 'IFK', 'TAP', 'KAL', 'JOK'].map(s => { const c = L.CLUBS.find(c => c.short === s); return [c.name, s, c.kit]; }),
  [['Carolina Hurricanes', 'CAR', kit('#c8102e', '#7c0a1c', '#15161a', '#15161a')], ['Edmonton Oilers', 'EDM', kit('#0b2a5b', '#061837', '#f0561d', '#071c3d')], ['Colorado Avalanche', 'COL', kit('#6f263d', '#451725', '#3a78b0', '#16324f')], ['Montreal Canadiens', 'MTL', kit('#a6192e', '#680f1c', '#ffffff', '#1a2560')],
    ['Florida Panthers', 'FLA', kit('#b8122b', '#730b1b', '#c9a45c', '#0f1f3d')], ['New York Rangers', 'NYR', kit('#1440a0', '#0c2966', '#d3202f', '#a3182a')], ['Toronto Maple Leafs', 'TOR', kit('#0c2a6b', '#071a44', '#ffffff', '#0a2055')], ['Vancouver Canucks', 'VAN', kit('#0d3a66', '#072340', '#1c8a4c', '#08294a')]]
];
const CHAMPS = 16; // Carolina: its number among the 24
// Made up, all of them
const FAR = 'Abernash,Alderwick,Ambrault,Andrekov,Arkwell,Ashcombe,Bancrofton,Barrowby,Beaumarais,Bellinger,Birchall,Blackthorne,Boisclair,Borgquist,Bramwell,Brindley,Brodovin,Carnaby,Carrivault,Castellane,Chernakov,Clairmont,Coldbrook,Corbeil,Crowhurst,Dahlvik,Danforth,Delacroy,Desrivieres,Dragomirov,Dunmore,Eastwick,Ekenstam,Ellsworthy,Fairbourne,Falkenrud,Fenwright,Fontenelle,Forsgard,Galbrook,Garrivier,Glenholm,Gravelin,Grenholt,Hadleigh,Halvorstad,Harrowgate,Hawksworth,Hedlinger,Holbeck,Ironside,Jarnkvist,Jessop,Kalenkov,Kingsmere,Kirkbride,Kovarik,Lachambre,Langstrom,Larivee,Leclair-Roy,Lindermark,Lockhurst,Lonergan,Madderly,Malinovec,Marchbanks,Merriweather,Montclerc,Morozenko,Northcott,Nyqvarn,Oakhurst,Ostergard,Paquinville,Pemberton,Petrakov,Prudhomme,Quillfeather,Radcliffe,Ravenscroft,Rochemont,Rostovin,Sandelund,Severinov,Shackleby,Silverthorn,Stavenger,Sundholm,Tarrington,Tremaine,Tverdokhin,Underhill,Valcourtois,Vandermeer,Vinterberg,Wainscott,Westerlund,Whitlock,Winterbourne,Yarrowby,Zelinkov'.split(',');
const JOBS = 'Plumber,Taxi driver,Dentist,Baker,Postal worker,Shop teacher,Bus driver,Accountant,Electrician,Night guard,Fisher,Priest,Barber,Farmer,Cook,Librarian,Bricklayer,Vet,Gravedigger,DJ'.split(',');
// The sweaters to choose from
const KITS = [kit('#c2410c', '#7c2a08', '#f6e7c1', '#2a1a12'), kit('#14653f', '#0b3d26', '#f2c230', '#0e2a1c'), kit('#4b2a86', '#2d1853', '#f2c230', '#1c1033'), kit('#0f6f7c', '#09444c', '#f4f1e6', '#0a2d33'), kit('#8f1d3a', '#5a1124', '#a9dcee', '#2b0a14'), kit('#f0bf14', '#a97f05', '#15130c', '#15130c', { ...YELLOW, ui: '#2b2718', accent: '#f0bf14' })];
const NAMED = ['Kellarin Kiekko', 'HC Umpisuoli', 'Loskan Lyöjät', 'Rämäkän Pallo', 'Jäähyn Veikot', 'HC Kaljakori'];

// ---------- players ----------
const ATTR = ['speed', 'hand', 'pass', 'shot', 'def'], WHERE = ['W', 'C', 'W', 'W', 'C', 'W', 'D', 'D', 'D', 'D', 'G'];
// how good he is, 1 being an average Liiga player; and the same for people to read, from 1 to 99. Wider than in the season: beer league is about 20, the best of the NHL 90
const raw = p => p.pos === 'G' ? p.def : p.pos === 'D' ? (p.speed + p.hand * 0.7 + p.pass + p.shot * 0.6 + p.def * 1.7) / 5 : (p.speed + p.hand + p.pass + p.shot + p.def * 0.6) / 4.6;
const show = v => clamp(Math.round(60 + (v - 1) * 200), 1, 99);
// a whole team, by what wins games: in 1900 of them (test/climb-bot.js) speed was worth most, a goalie as much better as that the least. That is why a step of
// goalie gear is a far bigger one than a step of skates, and still cheaper: what a step is worth and what it costs should go together
const WORTH = { speed: 0.47, hand: 0.097, pass: 0.097, shot: 0.096, def: 0.15 }, NET = 0.09;
const strong = R => R.reduce((s, p) => s + (p.pos === 'G' ? p.def * NET : ATTR.reduce((q, a) => q + p[a] * WORTH[a], 0) / 10), 0);
const shift = (R, to) => { for (let k = 0; k < 2; k++) { const d = to - strong(R); for (const p of R) if (p.pos === 'G') p.def = r3(p.def + d); else for (const a of ATTR) p[a] = r3(p[a] + d); } return R; };
// eleven made-up men at about the same level, each with something he does better
function squad(R, names, to, id) {
  const used = new Set(), num = () => { let n; do n = 2 + Math.floor(R() * 96); while (used.has(n)); used.add(n); return n; }, styles = { W: ['Shooter', 'Grinder', 'Shooter', 'Playmaker'], C: ['Playmaker', 'Grinder'], D: ['Mover', 'Stopper'] }, nth = { W: 0, C: 0, D: 0 };
  return shift(WHERE.map((pos, i) => {
    const style = pos === 'G' ? 'Goalie' : styles[pos][nth[pos]++ % styles[pos].length], f = L.FEEL[style] || [0, 0, 0, 0, 0], better = pos === 'G' ? 0 : i < 3 || i === 6 || i === 7 ? 0.012 : -0.012, p = { id: id + i, num: pos === 'G' ? [1, 30, 31, 35][Math.floor(R() * 4)] : num(), name: names[i], pos, style, left: pos === 'D' ? i % 2 === 0 : pos === 'W' ? i % 3 === 0 : R() < 0.6 };
    ATTR.forEach((a, k) => { p[a] = r3(1 + f[k] + (pos === 'G' ? 0 : better + (R() + R() - 1) * 0.03)); }); return p;
  }), to);
}
const mix = (R, A) => { A = A.slice(); for (let i = A.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [A[i], A[j]] = [A[j], A[i]]; } return A; };
// The 24 are the same in every career, and are worked out when somebody asks for them
let all = null; const TIER = i => i >> 3, POWER = i => { const T = TIERS[TIER(i)]; return T.high - (T.high - T.low) * (i & 7) / 7; };
function teams() {
  if (all) return all; const R = L.rng(1982), near = mix(R, L.NAMES), far = mix(R, FAR);
  all = OTHERS.flatMap((A, t) => A.map(([name, short, K], j) => { const i = t * 8 + j, id = 1000 + i * 20;
    if (t !== 1) return { name, short, kit: K, ros: squad(R, (t ? far : near).splice(0, 11), POWER(i), id) };
    const Q = root.LiigaRosters[short].map(([num, name, pos, style, age, left, speed, hand, pass, shot, def], k) => ({ id: id + k, num, name, pos, style, left: !!left, speed, hand, pass, shot, def })), ros = [...Q.slice(0, 6), ...Q.slice(9, 13), Q.find(p => p.pos === 'G')]; // their first two lines and pairs
    return { name, short, kit: K, ros: shift(ros, POWER(i)) }; })); return all;
}

// ---------- a career ----------
const roll = S => { S.seed = (S.seed + 1) >>> 0; return L.rng(S.seed)(); }; // the dice are kept with the career: closing the game does not throw them again
// three letters of its own: the views keep their pictures by them
const three = name => { const w = name.toUpperCase().replace(/[^A-ZÅÄÖ0-9]/g, ''), had = new Set(teams().map(t => t.short)), c = w.replace(/^HC/, ''); for (const s of [c.slice(0, 3), c.slice(0, 2) + c.slice(-1), c.slice(0, 1) + c.slice(-2), 'OMA']) if (s.length === 3 && !had.has(s)) return s; };
function create(name, k, seed, born) {
  const R = L.rng(seed), names = new Set(teams().slice(0, 8).flatMap(t => t.ros.map(p => p.name))), ros = squad(R, mix(R, L.NAMES.filter(n => !names.has(n))).slice(0, 11), BENCH, 1), jobs = mix(R, JOBS);
  ros.forEach((p, i) => Object.assign(p, { job: jobs[i], g: 0, a: 0 }));
  const S = { v: V, born: born || 0, seed: Math.floor(R() * 4e9), name, short: three(name), kit: k, ros, money: START.money, fans: START.fans, pts: 0, others: teams().map((t, i) => { const T = TIERS[TIER(i)]; return T.from + T.step * (7 - (i & 7)); }), gear: Object.fromEntries(KINDS.map(k => [k, 0])), log: [], game: null, last: null, won: 0 };
  draw(S); return S;
}
// A career from a save, or from a text somebody has pasted, built anew from what is known to belong in one: whatever is missing, of the wrong kind or out of
// bounds makes it null, and nothing else comes in. So the rest of the game need not ask what is in a career
function open(X) {
  const no = () => { throw 0; }, int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b ? v : no(), real = (v, a, b) => typeof v === 'number' && v >= a && v <= b ? v : no(), text = v => typeof v === 'string' && v.trim() ? v.slice(0, 18) : no(), list = (v, n) => Array.isArray(v) && (n === undefined || v.length === n) ? v : no(), MANY = 1e12;
  try {
    if (X.v !== V) return null; const name = text(X.name), S = { v: V, born: real(X.born, 0, 1e14), seed: int(X.seed, 0, 4294967295), name, short: three(name), kit: int(X.kit, 0, KITS.length - 1), money: int(X.money, 0, MANY), fans: real(X.fans, FEW, 1), pts: int(X.pts, 0, MANY), won: int(X.won, 0, list(X.log).length), at: real(X.at || 0, 0, 1e14) };
    S.ros = list(X.ros, 11).map((p, i) => { const q = { id: int(p.id, 1, 11), num: int(p.num, 1, 99), name: text(p.name), pos: ['C', 'W', 'D', 'G'].includes(p.pos) && group(p) === group({ pos: WHERE[i] }) ? p.pos : no() /* a centre and a wing may have traded places */, style: p.pos === 'G' ? 'Goalie' : typeof p.style === 'string' && Object.hasOwn(L.FEEL, p.style) ? p.style : no(), left: !!p.left, job: text(p.job), g: int(p.g, 0, MANY), a: int(p.a, 0, MANY) }; for (const a of ATTR) q[a] = real(p[a], 0.4, 1.6); return q; }); if (new Set(S.ros.map(p => p.id)).size < 11) no();
    S.others = list(X.others, 24).map(v => int(v, 0, MANY)); S.gear = Object.fromEntries(KINDS.map(k => [k, int(X.gear[k], 0, GEAR[k].steps.length - 1)]));
    S.slots = list(X.slots, 3).map((q, t) => { const n = TIERS[t].draws; return { q: list(q.q, n).map(i => int(i, t * 8, t * 8 + 7)), s: list(q.s, n).map(v => real(v, 1, 60)), n: int(q.n, 0, n) }; });
    S.log = X.log.map(r => [int(r[0], 0, 23), int(r[1], 0, 99), int(r[2], 0, 99), int(r[3], 0, 4)]); S.last = null; S.game = null;
    if (X.game) { const i = int(X.game.i, 0, 23), g = S.game = { i, trip: TIERS[TIER(i)].trip, title: X.game.title === true && i === CHAMPS }; if (X.game.again) g.again = 1; if (X.game.now) { const n = X.game.now; g.now = { us: int(n.us, 0, 99), them: int(n.them, 0, 99), period: int(n.period, 1, 999), how: n.how === null ? null : int(n.how, 0, 2), goals: list(n.goals).map(o => ({ who: int(o.who, 1, 11), as: list(o.as).map(v => int(v, 1, 11)) })) }; } }
    return S;
  } catch (e) { return null; }
}

const step = (S, k) => GEAR[k].steps[S.gear[k]], coming = (S, k) => GEAR[k].steps[S.gear[k] + 1] || null, seats = S => GEAR.rink.seats[S.gear.rink], came = S => Math.round(seats(S) * S.fans);
// a man in the gear the team has
function geared(S, p) { const q = Object.assign({}, p); for (const k of KINDS) { const G = GEAR[k]; if (!G.up || !!G.goalie !== (p.pos === 'G')) continue; for (const a of G.add || ['def']) q[a] = r3(q[a] + G.up[S.gear[k]]); } return q; }
const mine = S => strong(S.ros.map(p => geared(S, p))), theirs = i => strong(teams()[i].ros), chance = (S, i) => 1 / (1 + Math.exp((theirs(i) - mine(S)) * K));
const place = S => 1 + S.others.filter(p => p >= S.pts).length;
function ladder(S) { return [...S.others.map((pts, i) => ({ i, name: teams()[i].name, short: teams()[i].short, pts, tier: TIER(i) })), { i: -1, name: S.name, short: S.short, pts: S.pts, me: true }].sort((a, b) => b.pts - a.pts || (a.me ? 1 : 0) - (b.me ? 1 : 0) || b.i - a.i); }

// ---------- who wants to play ----------
// One queue for each league: q the opponents in the order they ask, s how long each of them waits, n which one is asking now (q.length: booked up)
function draw(S) { S.slots = TIERS.map((T, t) => ({ q: mix(() => roll(S), [0, 1, 2, 3, 4, 5, 6, 7]).slice(0, T.draws).map(j => t * 8 + j), s: Array.from({ length: T.draws }, () => Math.round(T.stay[0] + (T.stay[1] - T.stay[0]) * roll(S))), n: 0 })); }
const asks = (S, t) => { const q = S.slots[t]; return q.n < q.q.length ? q.q[q.n] : -1; }, can = (S, t) => S.money >= TIERS[t].trip;
const last = S => { for (let t = 2; t > 0; t--) if (can(S, t) && asks(S, t) >= 0) return t; return 0; }; // the hardest league he can pay for: there is always a game in that one
// Whoever asks in league t gives up waiting. Returns false when he stays, as there would be no game left
function leave(S, t) { const q = S.slots[t]; if (q.n >= q.q.length || q.n === q.q.length - 1 && t === last(S)) return false; q.n++; return true; }
// The money for the only game left has gone into something else: somebody in beer league has lost an opponent
function rescue(S) { if (TIERS.some((T, t) => can(S, t) && asks(S, t) >= 0)) return false; S.slots[0].n = S.slots[0].q.length - 1; return true; }

// ---------- playing ----------
const final = S => !S.won && place(S) === 1; // on top of the ladder: the champions play for the title. Their trip costs as much as any other from the NHL
// The game is on: the trip is paid. Closing the page does not undo it, the same game is there again. t: which league, or 'title'
function accept(S, t) { const title = t === 'title', i = title ? CHAMPS : asks(S, t); if (S.game || title && !final(S) || i < 0 || !can(S, title ? 2 : t)) return false; const trip = TIERS[TIER(i)].trip; S.money -= trip; S.game = { i, trip, title }; return true; }
// How it stands, told at every goal, every new period and the end: for when the page is closed in the middle. how: null while it is open, or as in settle() when it
// is decided and only the result has not come up yet. A game that was being lost is not simply played again: in the third period or later it is lost, before that it
// starts over once. sofar() is asked when the game is opened, and says so with true if it settled the matter
const stands = (S, us, them, period, how, goals) => { if (S.game) S.game.now = { us, them, period, how, goals }; };
function sofar(S) { const g = S.game, n = g && g.now; if (!n) return false; delete g.now; if (n.how !== null) { settle(S, n.us, n.them, n.how, n.goals); return true; } if (n.them <= n.us) return false; if (n.period > 2 || g.again) { settle(S, n.us, n.them, 4, n.goals); return true; } g.again = 1; return false; }
// It is over. us, them: goals; how: 0 in regulation, 1 overtime, 2 shootout, 3 given up, 4 closed while behind. goals: [{ who, as }] of the person's men. Returns what came of it, kept as S.last
function settle(S, us, them, how, goals) {
  const { i, trip, title } = S.game, t = TIER(i), T = TIERS[t], won = us > them, e = chance(S, i), crowd = came(S), was = place(S), prize = won ? T.win : how > 2 ? 0 : T.lose, gate = won ? crowd * T.seat : 0, left = how > 2, by = id => S.ros.find(p => p.id === id);
  for (const g of goals || []) { const p = by(g.who); if (p) p.g++; for (const a of g.as) { const q = by(a); if (q) q.a++; } }
  S.money += prize + gate; S.fans = r3(clamp(S.fans + mood(won, e) - (left ? SULK : 0), FEW, 1)); if (won) S.pts += T.pts; else S.others[i] += T.rest; others(S, i);
  S.log.push([i, us, them, how]); if (title && won) S.won = S.log.length; S.game = null; draw(S);
  return S.last = { i, us, them, how, title: !!title, trip, prize, gate, crowd, next: came(S), was, now: place(S), pts: won ? T.pts : 0 };
}
// Meanwhile one game is played in each league, by two who are not here
function others(S, busy) { for (let t = 0; t < 3; t++) { const [a, b] = mix(() => roll(S), [0, 1, 2, 3, 4, 5, 6, 7].map(j => t * 8 + j).filter(i => i !== busy)), p = 1 / (1 + Math.exp((POWER(b) - POWER(a)) * K)); S.others[roll(S) < p ? a : b] += TIERS[t].rest; } }
function buy(S, k) { const n = GEAR[k] && coming(S, k); if (!n || S.money < n[1] || S.game) return false; S.money -= n[1]; if (k === 'rink') { const c = came(S); S.gear.rink++; S.fans = r3(clamp(c / seats(S) * MOVE, FEW, 1)); } else S.gear[k]++; rescue(S); return true; }
// Two men of the same kind trade places in the line-up. The first three, and the first two defencemen, are the first line and play the power plays
const group = p => p.pos === 'D' || p.pos === 'G' ? p.pos : 'F';
function swap(S, a, b) { const i = S.ros.findIndex(p => p.id === a), j = S.ros.findIndex(p => p.id === b); if (i < 0 || j < 0 || i === j || group(S.ros[i]) !== group(S.ros[j])) return false; [S.ros[i], S.ros[j]] = [S.ros[j], S.ros[i]]; return true; }

// ---------- what the match wants ----------
function def(name, short, K, R) { const P = R.map(p => { const { job, ...q } = p; return Object.assign({ ini: '', age: 25, g: 0, a: 0, chem: 0.5 }, q); }); return { name, short, tac: 1, kit: K, color: K.ui, dark: K.deep, trim: K.accent || K.trim, lines: [P.slice(0, 3), P.slice(3, 6)], pairs: [P.slice(6, 8), P.slice(8, 10)], goalie: P[10] }; }
const team = S => def(S.name, S.short, KITS[S.kit], S.ros.map(p => geared(S, p))), other = i => { const t = teams()[i]; return def(t.name, t.short, L.white(t.kit), t.ros); };

root.HockeyClimb = { TIERS, GEAR, KINDS, KITS, NAMED, CHAMPS, FEW, create, open, stands, sofar, three, teams, tier: TIER, raw, show, strong, geared, mine, theirs, chance, place, ladder, step, coming, seats, came, asks, can, last, leave, rescue, final, accept, settle, buy, swap, group, team, other };
})(typeof window !== 'undefined' ? window : globalThis);
