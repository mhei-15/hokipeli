// The league: the 17 Liiga clubs with their real players (js/liiga.js), a season, playoffs and everything the manager screens need.
// Colours only: the clubs' own logos are not drawn.
// Plain data in, plain data out: no drawing, no storage, so whole seasons can be simulated in tests.
(function (root) {
'use strict';
const WINS = 2, PLAYOFF = 8; // a playoff series is first to two; eight clubs get in
// body, shade, trim, pants, number; ui and deep are the darker pair used behind white text when the jersey itself is light. o: any of these another way, and
// third: one more colour. home, away: how the sweater and the white one for games away are sewn: the yoke over the shoulders, then five narrow stripes round the arm, from the shoulder down; for the hem, from the
// bottom up, and the socks, from the ankle up, too, where they are not those of the arm. A letter is a colour: b the club's own, d its shade, t trim, s the third, p the pants, w white, k black, r red, and a dot the ground of the sweater itself.
// A second letter with the yoke is the line along its edge. on: what else the white one goes with, if not the same pants and gloves, and white helmets
const kit = (body, dark, trim, pants, o) => { const K = Object.assign({ body, dark, trim, light: '#ffffff', num: '#ffffff', pants, helmet: o && o.home ? body : dark, glove: pants, ui: body, deep: dark }, o || {}); if (K.home) K.sew = sew(K, K.home, K.body); return K; };
const WHITE = '#f3f5f7', reads = (a, b) => { const l = h => { const n = parseInt(h.slice(1), 16), f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return f(n >> 16) * 0.2126 + f(n >> 8 & 255) * 0.7152 + f(n & 255) * 0.0722 + 0.05; }, x = l(a), y = l(b); return Math.max(x, y) / Math.min(x, y); };
// for HockeyBody.seams()
function sew(K, how, ground) {
  const C = { b: K.body, d: K.dark, t: K.trim, s: K.third || K.trim, p: K.pants, w: '#ffffff', k: '#15161a', r: '#d0243a', '.': ground }, five = w => [...w].map(c => C[c]), [yoke, arm, hem, sock] = how.split(' ');
  return { yoke: C[yoke[0]], line: C[yoke[1] || yoke[0]], arm: five(arm), hem: five(hem || arm), sock: five(sock || arm), ground };
}
const YELLOW = { num: '#15130c', light: '#15130c', helmet: '#15130c', deep: '#0d0c08' };
// Main colours as in the clubs' own shops and notices for 2026-27, where found (HIFK, Ilves, Jokerit, Kärpät, KalPa, Tappara). KooKoo in white is as photographed on 18 November 2026 (Wikimedia), and its other sweater was orange in pictures of 2023. How the stripes run could not be looked up for any other club: HIFK, Jokerit, KalPa and
// Ässät are sewn from memory, and those without home and away get the usual stripe in their second colour. Their pants, helmets and gloves are from memory too
const CLUBS = [
  { name: 'HIFK', short: 'IFK', kit: kit('#c0132c', '#7e0b1c', '#ffffff', '#14234a', { home: '. wpppw', away: 'b bpppb', on: { two: '#14234a' } }) },
  { name: 'HPK', short: 'HPK', kit: kit('#d8541a', '#8a3209', '#15161a', '#15161a', { ui: '#b9440f', deep: '#6f2807', helmet: '#15161a' }) },
  { name: 'Ilves', short: 'ILV', kit: kit('#0d6240', '#063b26', '#f2c230', '#0a2418') },
  { name: 'Jokerit', short: 'JOK', kit: kit('#1c4fae', '#102f6b', '#f6c21c', '#0f2450', { third: '#c81f35', home: '. tssst', away: 'bt btstb' }) },
  { name: 'Jukurit', short: 'JUK', kit: kit('#1b3579', '#101f49', '#f3b61f', '#0e1a3b') },
  { name: 'JYP', short: 'JYP', kit: kit('#1a1c26', '#0c0d13', '#e0303c', '#0c0d13') },
  { name: 'KalPa', short: 'KAL', kit: kit('#f0bf14', '#a97f05', '#15130c', '#15130c', Object.assign({ ui: '#2b2718', accent: '#f0bf14', home: '. ttwtt', away: 't tbbbt' }, YELLOW)) },
  { name: 'Kiekko-Espoo', short: 'KES', kit: kit('#16295c', '#0c1838', '#f2c230', '#0b142c') },
  { name: 'KooKoo', short: 'KOO', kit: kit('#ea701a', '#9c4408', '#15161a', '#15161a', { ui: '#a64a08', deep: '#7a3405', helmet: '#15161a', home: '. wtttw', away: 'b ....b bbb.. .bbb.', on: { num: '#15161a', helmet: '#15161a', two: '#15161a' } }) },
  { name: 'Kärpät', short: 'KÄR', kit: kit('#17171c', '#0a0a0d', '#f2b41c', '#0a0a0d') },
  { name: 'Lukko', short: 'LUK', kit: kit('#122a63', '#0a1a40', '#f0bd2a', '#0a1734') },
  { name: 'Pelicans', short: 'PEL', kit: kit('#3c9fce', '#1f6d95', '#f58220', '#123a55', { ui: '#12658c', deep: '#0b4560', helmet: '#123a55' }) },
  { name: 'SaiPa', short: 'SAI', kit: kit('#f1cf1b', '#ab8f08', '#15130c', '#15130c', Object.assign({ ui: '#2a2a16', accent: '#f1cf1b' }, YELLOW)) },
  { name: 'Sport', short: 'SPO', kit: kit('#cc1a2c', '#87101c', '#ffffff', '#17181c') },
  { name: 'Tappara', short: 'TAP', kit: kit('#17306e', '#0d1d47', '#f0701c', '#0c1838') },
  { name: 'TPS', short: 'TPS', kit: kit('#191a1e', '#0a0b0d', '#ffffff', '#0a0b0d') },
  { name: 'Ässät', short: 'ÄSS', kit: kit('#b5102a', '#740a1b', '#ffffff', '#15161a', { home: 'k wkkkw', away: 'b bkkkb', on: { two: '#15161a' } }) }
];
const NAMES = 'Ahlroos,Alanko,Anttonen,Eerola,Erkkola,Eskelä,Haapala,Haavisto,Hakkara,Halmela,Hannula,Harjula,Hartola,Hauru,Heikura,Heinola,Hietala,Hiltula,Hirvelä,Honkala,Huhtanen,Huotila,Hyttilä,Ikola,Ilola,Immola,Isotalo,Jaakola,Jokela,Juntula,Juvela,Kaarela,Kaivola,Kalliola,Kangasoja,Kankare,Kantola,Karhula,Karppala,Katajisto,Kauhala,Keskitalo,Kinnula,Kivelä,Kivistö,Koivula,Kokkola,Komula,Kontiola,Korhola,Koskela,Kotila,Kouvola,Kujala,Kukkola,Kulmala,Kuosmala,Kurkela,Kuusisto,Kyllölä,Laakso,Laaksola,Lahtela,Laitila,Lampela,Lankila,Lappala,Lauronen,Lehtola,Leinola,Leppälä,Levola,Lintula,Loukola,Luhtala,Luoma,Lähde,Majala,Manninen,Markula,Marttila,Mattila,Metsola,Mikkola,Moisala,Mustola,Mylläri,Myyrä,Mäenpää,Mökkönen,Naukkari,Nevala,Niemelä,Nikula,Niskala,Norola,Nurmela,Nykälä,Ojala,Oksala,Ollila,Paavola,Pahkala,Pajula,Palola,Peltola,Penttilä,Perälä,Pihlaja,Pirttilä,Pitkälä,Pohjola,Puhakka,Puustola,Pyykölä,Rahkola,Raitala,Rajala,Rantala,Rauhala,Rautiola,Reinikka,Repola,Rintala,Ristola,Ruohola,Ruuskala,Rytkölä,Rönkkö,Saarela,Sahlo,Salmela,Sarkola,Savola,Seppälä,Siltala,Simola,Sipola,Soinila,Suhola,Sulkala,Suutala,Taavila,Takala,Tammela,Tanskala,Tapiola,Tikkala,Toivola,Tolvala,Torkkola,Tuohela,Tuomola,Turkkila,Törmälä,Uimola,Urpola,Uusitalo,Vahtola,Vainiola,Valkama,Vanhala,Varjola,Vartola,Vehkala,Vesala,Viitala,Vilkuna,Virtala,Voutila,Väisälä,Väänälä,Ylitalo,Äijälä'.split(',');
const FIRST = 'AEHIJKLMNOPRSTV';
const FSTYLE = ['Playmaker', 'Shooter', 'Grinder'], DSTYLE = ['Mover', 'Stopper'];
const FEEL = { Playmaker: [0.005, 0.035, 0.05, -0.01, -0.015], Shooter: [0.012, 0.01, -0.012, 0.055, -0.03], Grinder: [0, -0.03, -0.025, -0.012, 0.055], Mover: [0.015, 0.02, 0.04, 0.02, -0.01], Stopper: [-0.012, -0.03, -0.018, 0, 0.055] };

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const r3 = v => Math.round(v * 1000) / 1000;

// What a player has done: this season (w, ga and so are a goalie's wins, goals against and shutouts), rs: the same six at the end of the
// regular season, log: a row for every season he has finished, [year, club, regular season, playoffs]
const V = 3, SUM = ['gp', 'g', 'a', 'w', 'ga', 'so'], zero = () => ({ g: 0, a: 0, gp: 0, w: 0, ga: 0, so: 0, rs: null }), blank = () => Object.assign(zero(), { log: [] });
const known = S => !!S && (S.v === 2 || S.v === V); // saves this version can read
const blankRec = () => ({ sp: [], sg: [], cp: [], cg: [], cw: [] }); // most points and goals in a season; points, goals and goalies' wins in a career

// 1.0 is an average pro; shown to people on a 50 to 99 scale
const overall = p => { const v = p.pos === 'G' ? p.def : p.pos === 'D' ? (p.speed + p.hand * 0.7 + p.pass + p.shot * 0.6 + p.def * 1.7) / 5 : (p.speed + p.hand + p.pass + p.shot + p.def * 0.6) / 4.6; return Math.max(50, Math.min(99, Math.round(75 + (v - 1) * 230))); };

function create(my, seed) {
  const R = rng(seed || Date.now()); let id = 1;
  const clubs = CLUBS.map((c, k) => {
    const ros = root.LiigaRosters[c.short].map(([num, name, pos, style, age, left, speed, hand, pass, shot, def]) => ({ id: id++, num, name, ini: '', pos, style, speed, hand, pass, shot, def, left: !!left, age, ...blank() }));
    const club = { name: c.name, short: c.short, kit: k, ros, fam: {}, gk: ros.find(p => p.pos === 'G').id, lines: [0, 3, 6].map(i => ros.slice(i, i + 3).map(p => p.id)), pairs: [9, 11, 13].map(i => ros.slice(i, i + 2).map(p => p.id)) };
    for (const l of [...club.lines, ...club.pairs]) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) club.fam[key(l[i], l[j])] = 3; // they already play together
    return club;
  });
  const S = { v: V, rev: 1, year: 1, from: 1, my, clubs, log: [], rec: blankRec() }; newSeason(S, R); return rest(mend(S, R), R);
}
// A save is one short row per player instead of a named field for everything, or 17 clubs would not fit comfortably
const PF = ['id', 'num', 'name', 'pos', 'style', 'speed', 'hand', 'pass', 'shot', 'def', 'left', 'age', 'g', 'a', 'gp', 'w', 'ga', 'so', 'rs', 'log'];
const pack = S => { const row = p => PF.map(k => k === 'left' ? +p[k] : p[k]); return Object.assign({}, S, { fa: S.fa.map(row), clubs: S.clubs.map(c => Object.assign({}, c, { ros: c.ros.map(row) })) }); };
const unpack = S => { const p = r => { if (!Array.isArray(r)) return Object.assign(blank(), r); const o = Object.assign({ ini: '' }, blank()); r.forEach((v, i) => o[PF[i]] = v); o.left = !!o.left; return o; }; S.fa = (S.fa || []).map(p); for (const c of S.clubs) c.ros = c.ros.map(p); return mend(S); };
const goalie = c => by(c, c.gk) || c.ros.find(p => p.pos === 'G');

// ---------- ages, wages and the market ----------
const DEPTH = 14; // free agents on the list
const wage = p => { const o = overall(p); return Math.round(Math.max(0.4, 0.4 + Math.pow(Math.max(0, o - 60) / 10, 2) * 0.5) * 10) / 10; };
const bill = c => Math.round(c.ros.reduce((s, p) => s + wage(p), 0) * 10) / 10;
function make(S, R, pos, base, age) {
  const st = pos === 'G' ? 'Goalie' : pos === 'D' ? DSTYLE[Math.floor(R() * 2)] : FSTYLE[Math.floor(R() * 3)], f = FEEL[st] || [0, 0, 0, 0, 0], g = () => (R() + R() + R() - 1.5) * 0.66, v = i => r3(Math.max(0.88, base + f[i] + g() * 0.05)), on = new Set([...S.clubs.flatMap(c => c.ros), ...(S.fa || [])].map(p => p.name)); for (const l of S.log) for (const a of l.aw || []) on.add(a.n); for (const k in S.rec) for (const e of S.rec[k]) on.add(e[1]); // nor a name that is in the books
  const all = NAMES.filter(n => !on.has(n)), two = () => { const A = NAMES.flatMap(n => [...FIRST].map(i => i + '. ' + n)).filter(n => !on.has(n)); return A[Math.floor(R() * A.length)]; }; // every surname taken: an initial tells them apart (jerseys show the surname only)
  return { id: S.nid++, num: 2 + Math.floor(R() * 90), name: all.length ? all[Math.floor(R() * all.length)] : two(), ini: FIRST[Math.floor(R() * FIRST.length)], pos, style: st, speed: v(0), hand: v(1), pass: v(2), shot: v(3), def: pos === 'G' ? r3(base + g() * 0.09) : v(4), left: R() < (pos === 'D' ? 0.5 : 0.62), age, ...blank() };
}
const par = { F: { speed: 1.006, hand: 1.007, pass: 1.004, shot: 1.014, def: 1 }, D: { speed: 0.999, hand: 0.993, pass: 1.009, shot: 1.008, def: 1.02 }, G: { def: 1.007 } }; // the averages a new league starts with
const SLOTS = ['C', 'W', 'D', 'W', 'D', 'C', 'G', 'W', 'D', 'W', 'C', 'D', 'W', 'G'];
function stock(S, R) { while (S.fa.length < DEPTH) { const have = q => S.fa.filter(p => p.pos === q).length, pos = SLOTS.slice().sort((a, b) => have(a) / SLOTS.filter(x => x === a).length - have(b) / SLOTS.filter(x => x === b).length)[0], age = 20 + Math.floor(R() * 14); S.fa.push(make(S, R, pos, 0.975 + R() * 0.055, age)); } }
// Seasons saved by an earlier version get whatever has been added since
function mend(S, R) {
  R = R || rng(S.clubs[0].ros[0].num * 977 + S.year); if (!S.nid) S.nid = 1 + Math.max(...S.clubs.flatMap(c => c.ros.map(p => p.id)));
  for (const c of S.clubs) for (const p of c.ros) if (!p.age) p.age = 19 + Math.floor((R() + R()) * 8); if (!S.fa) { S.fa = []; stock(S, R); } if (!S.cap) S.cap = Math.round(S.clubs.reduce((s, c) => s + bill(c), 0) / S.clubs.length * 1.06 * 10) / 10; if (!S.news) S.news = []; if (S.v < V) upgrade(S); return S;
}
const group = p => p.pos === 'D' || p.pos === 'G' ? p.pos : 'F';
// Swap one of the club's players for a free agent. Returns a reason when it can't be done.
function sign(S, club, inId, outId) {
  const a = S.fa.find(p => p.id === inId), b = by(club, outId); if (!a || !b) return 'gone'; if (group(a) !== group(b)) return 'position'; const after = bill(club) - wage(b) + wage(a); if (after > S.cap + 0.01 && wage(a) > wage(b)) return 'cap';
  if (club.gk === outId) club.gk = inId; while (club.ros.some(p => p !== b && p.num === a.num)) a.num = 2 + (a.num + 7) % 90; club.ros[club.ros.indexOf(b)] = a; S.fa[S.fa.indexOf(a)] = b; for (const l of [...club.lines, ...club.pairs]) for (let i = 0; i < l.length; i++) if (l[i] === outId) l[i] = inId; S.rev++; return '';
}

function newSeason(S, R) {
  R = R || rng(S.year * 7919 + S.clubs[0].ros[0].id * 31 + S.rev); const n = S.clubs.length, order = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const days = [], a = [...order, -1]; const m = a.length, home = new Array(n).fill(0); // an odd number of clubs: one has the round off
  for (let r = 0; r < m - 1; r++) { const day = []; for (let i = 0; i < m / 2; i++) { const x = a[i], y = a[m - 1 - i]; if (x < 0 || y < 0) continue; const xh = home[x] !== home[y] ? home[x] < home[y] : (r + i) % 2 === 0; if (xh) { home[x]++; day.push([x, y]); } else { home[y]++; day.push([y, x]); } } days.push(day); a.splice(1, 0, a.pop()); }
  S.days = days; S.day = 0; S.res = []; S.po = null; S.champ = null; S.aw = null; for (const p of [...S.clubs.flatMap(c => c.ros), ...(S.fa || [])]) Object.assign(p, zero());
}

const by = (club, id) => club.ros.find(p => p.id === id);
const key = (a, b) => a < b ? a + '-' + b : b + '-' + a;

// The best lines a coach would write down in ten seconds
function auto(club) {
  const s = (a, b) => overall(b) - overall(a), C = club.ros.filter(p => p.pos === 'C').sort(s), W = club.ros.filter(p => p.pos === 'W').sort(s), D = club.ros.filter(p => p.pos === 'D').sort(s);
  while (C.length < 3) C.push(W.splice(Math.min(W.length - 1, 4), 1)[0]); while (W.length < 6) W.push(C.pop()); // short of a position: someone plays out of his own
  club.lines = [0, 1, 2].map(i => [W[i * 2], C[i], W[i * 2 + 1]].map(p => p.id));
  for (const l of club.lines) { const [a, , b] = l.map(x => by(club, x)); if (!a.left && b.left) [l[0], l[2]] = [l[2], l[0]]; }
  club.gk = club.ros.filter(p => p.pos === 'G').sort(s)[0].id; const six = D.slice(0, 6); club.pairs = [0, 1, 2].map(i => { let a = six[i * 2], b = six[i * 2 + 1]; if (!a.left && b.left) [a, b] = [b, a]; return [a.id, b.id]; });
}

// Chemistry, 0 to 4: the right jobs on the line, a real centre, and games played together
function chem(club, ids) {
  const P = ids.map(i => by(club, i)); let c = 0; const why = [];
  let fam = 0, n = 0; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { fam += Math.min(1, (club.fam[key(ids[i], ids[j])] || 0) / 5); n++; } fam /= n;
  if (ids.length === 3) {
    const st = new Set(P.map(p => p.style));
    if (P[1].pos === 'C') { c++; why.push('natural centre'); } else why.push('no natural centre');
    if (st.has('Playmaker') && st.has('Shooter')) { c++; why.push('passer and shooter'); } else why.push(st.has('Playmaker') ? 'nobody to finish' : st.has('Shooter') ? 'nobody to feed the shooter' : 'all grind');
    if (st.has('Grinder')) { c++; why.push('someone to win pucks'); }
  } else { if (P[0].left !== P[1].left) { c += 1.5; why.push('left and right shot'); } else why.push('same-hand pair'); if (P[0].style !== P[1].style) { c += 1.5; why.push('mover and stopper'); } else why.push('two of a kind'); }
  why.push(fam > 0.8 ? 'know each other well' : fam > 0.3 ? 'getting to know each other' : 'new together'); return { v: Math.min(4, c + fam), why };
}

const strength = club => { const w = [0.5, 0.32, 0.18], f = club.lines.reduce((s, l, i) => s + w[i] * (l.reduce((a, x) => a + overall(by(club, x)), 0) / 3 + chem(club, l).v * 0.9), 0), d = club.pairs.reduce((s, l, i) => s + w[i] * (l.reduce((a, x) => a + overall(by(club, x)), 0) / 2 + chem(club, l).v * 0.7), 0); return f * 0.5 + d * 0.28 + overall(goalie(club)) * 0.22; };

// The white sweater for games away. Clubs that do not say how theirs is sewn have coloured shoulders and both of their colours in the stripes
function white(K) {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])), both = far(K.trim, WHITE) > 75 && far(K.trim, K.body) > 60 /* or it would not be seen */, num = reads(K.body, WHITE) >= 4.5 ? K.body : K.deep;
  return Object.assign({ body: WHITE, dark: '#b9c4ce', trim: K.body, two: both ? K.trim : K.deep, light: K.deep, num, pants: K.pants, helmet: '#eef1f4', glove: K.glove, white: true, sew: sew(K, K.away || (both ? 'bt btttb' : 'b dbbbd'), WHITE) }, K.on);
}

// What the match engine needs. Players are copies that remember who they are; chemistry rides along, their history stays behind: goal replays copy the whole match every second.
// K: what it wears, for a club that is not one of the Liiga (quick.js)
function def(club, away, K = CLUBS[club.kit].kit) {
  const slim = p => { const { log, rs, ...q } = p; return q; }, cp = (id, ch) => Object.assign(slim(by(club, id)), { chem: ch / 4 });
  return { name: club.name, short: club.short, tac: club.tac === undefined ? 1 : club.tac, kit: away ? white(K) : K, color: K.ui, dark: K.deep, trim: K.accent || K.trim, lines: club.lines.map(l => { const c = chem(club, l).v; return l.map(i => cp(i, c)); }), pairs: club.pairs.map(l => { const c = chem(club, l).v; return l.map(i => cp(i, c)); }), goalie: slim(goalie(club)) };
}

// ---------- games the person does not play ----------
const pois = (R, m) => { let k = 0, p = Math.exp(-m), s = p, u = R(); while (u > s && k < 15) { k++; p *= m / k; s += p; } return k; };
const pick = (R, A, f) => { let u = R() * A.reduce((s, x) => s + f(x), 0); for (const x of A) if ((u -= f(x)) < 0) return x; return A[A.length - 1]; };
function sim(S, h, w, R) {
  const d = (strength(S.clubs[h]) + 0.8 - strength(S.clubs[w])) / 100, a = pois(R, 2.9 * Math.exp(d * 5)), b = pois(R, 2.9 * Math.exp(-d * 5)); let gh = a, gw = b, ot = false; if (a === b) { ot = true; R() < 0.5 + d * 2 ? gh++ : gw++; }
  for (const [c, n] of [[S.clubs[h], gh], [S.clubs[w], gw]]) for (let i = 0; i < n; i++) { // who was on the ice, then who shot and who passed, the better ones more often
    const l = c.lines[[0, 0, 0, 1, 1, 2][Math.floor(R() * 6)]].map(x => by(c, x)), d = c.pairs[[0, 0, 0, 1, 1, 2][Math.floor(R() * 6)]].map(x => by(c, x)), sc = pick(R, R() < 0.86 ? l : d, p => Math.exp((p.shot - 1) * 5)); sc.g++;
    const feed = p => Math.exp((p.pass - 1) * 5) * (p.pos === 'D' ? 0.55 : 1), one = pick(R, [...l, ...d].filter(p => p !== sc), feed); one.a++; if (R() < 0.7) pick(R, [...l, ...d].filter(p => p !== sc && p !== one), feed).a++;
  }
  return [h, w, gh, gw, ot ? 1 : 0];
}
// against: goals the goalie let in, which is not always the other side's score (empty nets, shootouts)
function played(S, c, r, against) { const club = S.clubs[c]; for (const l of [...club.lines, ...club.pairs]) { for (const i of l) by(club, i).gp++; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const k = key(l[i], l[j]); club.fam[k] = (club.fam[k] || 0) + 1; } }
  const g = goalie(club), [us, them] = r[0] === c ? [r[2], r[3]] : [r[3], r[2]], n = against ? against[c] : them; g.gp++; g.ga += n; if (us > them) g.w++; if (!n) g.so++; }

function table(S) {
  const T = S.clubs.map((c, i) => ({ i, name: c.name, short: c.short, gp: 0, w: 0, otw: 0, otl: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] }));
  for (const [h, w, a, b, ot] of S.res) for (const [t, f, g] of [[T[h], a, b], [T[w], b, a]]) { t.gp++; t.gf += f; t.ga += g; const win = f > g; if (win) ot ? t.otw++ : t.w++; else ot ? t.otl++ : t.l++; t.pts += win ? (ot ? 2 : 3) : ot ? 1 : 0; t.form.push(win ? 'W' : ot ? 'O' : 'L'); }
  return T.sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.i - b.i);
}

// The person's next game: [home, away], or null when there is none left
function next(S) {
  if (S.champ !== null && S.champ !== undefined) return null; if (!S.po) return S.days[S.day] ? S.days[S.day].find(g => g.includes(S.my)) : null;
  const s = S.po.series.find(x => x.t.includes(S.my) && Math.max(...x.w) < WINS); if (!s) return null; const n = s.w[0] + s.w[1], hi = s.t[0], lo = s.t[1]; return n % 2 === 0 ? [hi, lo] : [lo, hi];
}

const pairUp = t => t.slice(0, t.length / 2).map((x, i) => ({ t: [x, t[t.length - 1 - i]], w: [0, 0], g: [] }));
function round(S, mine, R, against) {
  for (const [h, w] of S.days[S.day]) { const r = mine && mine[0] === h && mine[1] === w ? mine : sim(S, h, w, R); S.res.push(r); for (const c of [h, w]) played(S, c, r, r === mine && against); }
  S.day++; if (S.day >= S.days.length) { const t = table(S).slice(0, PLAYOFF).map(x => x.i); S.po = { round: 1, series: pairUp(t), seeds: t }; for (const { p } of everyone(S)) p.rs = nums(p); S.aw = awards(S); }
}
// rounds the person's club has off are played straight away
function rest(S, R) { while (!S.po && S.days[S.day] && !S.days[S.day].some(g => g.includes(S.my))) round(S, null, R || Math.random); return S; }
// Enter the person's result ([home, away, goals, goals, ot]) and play everybody else's games of that round.
function advance(S, mine, goals, R) {
  R = R || Math.random; const against = mine && goals ? { [mine[0]]: 0, [mine[1]]: 0 } : null; if (goals) for (const g of goals) { if (against && !g.en) against[g.club === mine[0] ? mine[1] : mine[0]]++; const c = S.clubs[g.club], s = by(c, g.who); if (s) s.g++; for (const a of g.as) { const p = by(c, a); if (p) p.a++; } }
  if (!S.po) { round(S, mine, R, against); rest(S, R);
  } else {
    for (const s of S.po.series) { if (Math.max(...s.w) >= WINS) continue; const n = s.w[0] + s.w[1], hw = n % 2 === 0 ? [s.t[0], s.t[1]] : [s.t[1], s.t[0]], r = mine && mine[0] === hw[0] && mine[1] === hw[1] ? mine : sim(S, hw[0], hw[1], R), win = r[2] > r[3] ? r[0] : r[1]; s.g.push(r); s.w[s.t.indexOf(win)]++; for (const c of hw) played(S, c, r, r === mine && against); }
    const own = S.po.series.find(s => s.t.includes(S.my)); if (own && own.w[1 - own.t.indexOf(S.my)] >= WINS) S.po.fell = S.po.round; // where the person's club went out
    if (S.po.series.every(s => Math.max(...s.w) >= WINS)) { // the best seed left always meets the lowest
      const W = S.po.series.map(s => s.t[s.w[0] >= WINS ? 0 : 1]).sort((a, b) => S.po.seeds.indexOf(a) - S.po.seeds.indexOf(b));
      if (W.length > 1) S.po = { round: S.po.round + 1, series: pairUp(W), seeds: S.po.seeds, fell: S.po.fell }; else { S.champ = W[0]; if (S.aw) S.aw.push(...star(S)); S.log.push({ year: S.year, champ: W[0], me: table(S).findIndex(x => x.i === S.my) + 1, fell: S.po.fell || 0, aw: S.aw || [] }); book(S); }
    }
  }
  S.rev++;
}

// ---------- awards, careers and records ----------
const nums = p => SUM.slice(0, p.pos === 'G' ? 6 : 3).map(k => p[k]);
// This season as [regular season, playoffs]
const halves = p => { const n = nums(p); return p.rs ? [p.rs, n[0] > p.rs[0] ? n.map((v, i) => v - p.rs[i]) : []] : [n, []]; };
// Everybody who has a club, and whoever the person has let go this season: he keeps what he did for them
const everyone = S => [...S.clubs.flatMap((k, c) => k.ros.map(p => ({ p, c }))), ...(S.fa || []).filter(p => p.gp).map(p => ({ p, c: S.my }))];
const some = (n, w) => n + ' ' + w + (n === 1 ? '' : 's'), avg = n => n[0] ? n[4] / n[0] : 0;
const says = (p, n) => p.pos === 'G' ? `${avg(n).toFixed(2)} against a game, ${some(n[3], 'win')}` : `${some(n[1], 'goal')}, ${some(n[2], 'assist')}`;
// The first by a list of measures, the next one deciding when they are level. An award is { k: which, id, n: name, c: club, t: what he did }
function top(k, A, f) { let b = null, B; for (const x of A) { const v = f(x), i = B ? v.findIndex((q, j) => q !== B[j]) : 0; if (i >= 0 && (!B || v[i] > B[i])) { b = x; B = v; } } return b && B[0] > 0 ? [{ k, id: b.p.id, n: b.p.name, c: b.c, t: says(b.p, b.n) }] : []; }
// Regular season only. Before it is over: who would get them now
function awards(S) {
  const T = table(S), at = [], E = everyone(S).map(x => Object.assign(x, { n: halves(x.p)[0] })).filter(x => x.n[0]), F = E.filter(x => x.p.pos !== 'G'), pts = x => x.n[1] + x.n[2]; for (const t of T) at[t.i] = t;
  return [
    ...top('mvp', F, x => [pts(x) ? pts(x) * (x.p.pos === 'D' ? 1.3 : 1) + at[x.c].pts * 0.3 : 0, x.n[1]]), // points, and what the club got out of them
    ...top('pts', F, x => [pts(x), x.n[1], -x.n[0]]), ...top('goals', F, x => [x.n[1], x.n[2], -x.n[0]]),
    ...top('gk', E.filter(x => x.p.pos === 'G' && x.n[0] * 2 >= at[x.c].gp), x => [99 - avg(x.n), x.n[3]]),
    ...top('d', F.filter(x => x.p.pos === 'D'), x => [pts(x) ? pts(x) + (x.p.def - 1) * 30 : 0, x.n[1]]), // points, and a bit for defending
    ...top('young', F.filter(x => x.p.age <= YOUNG), x => [pts(x), x.n[1], -x.n[0]])];
}
const YOUNG = 21;
// The best man of the new champions. A goalie has to be very hard to beat to get it
function star(S) {
  const A = everyone(S).filter(x => x.c === S.champ).map(x => Object.assign(x, { n: halves(x.p)[1] })).filter(x => x.n[0]), G = Math.max(...A.map(x => x.n[0]));
  return top('po', A, x => [x.p.pos === 'G' ? (2.9 - avg(x.n)) * 0.9 * x.n[0] / G : (x.n[1] * 1.1 + x.n[2]) / G, x.n[1]]);
}
// The season is over: into everybody's career, and the record book
function book(S) {
  if (S.year < S.from) return;
  const put = (k, e, own) => { let A = S.rec[k]; if (own) A = A.filter(x => x[0] !== e[0]); if (e[3]) A.push(e); S.rec[k] = A.sort((a, b) => b[3] - a[3]).slice(0, 5); };
  for (const { p, c } of everyone(S)) { if (!p.gp) continue; const h = halves(p), [n] = h; p.log.push([S.year, c, ...h]); const t = total(p.log)[0], e = (v, w) => [p.id, p.name, c, v, w];
    if (p.pos === 'G') put('cw', e(t[3], p.log.length), 1); else { put('sp', e(n[1] + n[2], S.year)); put('sg', e(n[1], S.year)); put('cp', e(t[1] + t[2], p.log.length), 1); put('cg', e(t[1], p.log.length), 1); } }
}
const total = rows => [2, 3].map(i => rows.reduce((s, r) => SUM.map((_, j) => s[j] + (r[i][j] || 0)), SUM.map(() => 0)));
// Every season of a player, the one being played included
function career(S, p) { const at = S.clubs.findIndex(c => c.ros.includes(p)), rows = p.log.slice(); if (S.champ === null && p.gp && S.year >= S.from) rows.push([S.year, at < 0 ? S.my : at, ...halves(p)]); return { at, rows, total: total(rows), won: S.log.flatMap(l => (l.aw || []).filter(a => a.id === p.id).map(a => ({ k: a.k, year: l.year }))).concat(S.champ === null ? (S.aw || []).filter(a => a.id === p.id).map(a => ({ k: a.k, year: S.year })) : []) }; }
const bye = (S, p) => { const L = p.log.filter(r => r[1] === S.my); if (!L.length) return ''; const n = total(L)[0]; return ` after ${some(n[0], 'game')}${p.pos === 'G' ? ` and ${some(n[3], 'win')}` : `, ${some(n[1], 'goal')} and ${some(n[2], 'assist')}`} for you`; };
const find = (S, id) => S.clubs.flatMap(c => c.ros).concat(S.fa).find(p => p.id === id);
// A new name goes into the books as well
function rename(S, p, name) { p.name = name; for (const a of [...(S.aw || []), ...S.log.flatMap(l => l.aw || [])]) if (a.id === p.id) a.n = name; for (const k in S.rec) for (const e of S.rec[k]) if (e[0] === p.id) e[1] = name; }
// Seasons from before there were careers: these start now. What the goalies did is worked out from the results. In playoffs already
// under way nobody can tell the two halves apart any more: that season has no awards, and careers start with the next one
function upgrade(S) {
  S.v = V; S.from = S.year + (S.po ? 1 : 0); S.rec = blankRec(); for (const p of S.fa) Object.assign(p, zero()); // free agents may still carry an old season
  S.clubs.forEach((c, i) => { const R = S.res.filter(r => r[0] === i || r[1] === i), gk = goalie(c); for (const p of c.ros.filter(p => p.pos === 'G').sort((a, b) => (a === gk) - (b === gk))) { const mine = p === gk ? R.slice(Math.max(0, R.length - p.gp)) : R.splice(0, p.gp); p.gp = 0; // the one in goal now played the latest games
    for (const r of mine) { const [us, them] = r[0] === i ? [r[2], r[3]] : [r[3], r[2]]; p.gp++; p.ga += them; if (us > them) p.w++; if (!them) p.so++; } } });
}

// Everyone a year older: the young get better, the old slow down, the oldest retire and a junior comes up. Then a new schedule.
function rollover(S, R) {
  R = R || Math.random; mend(S); S.news = []; const mine = S.clubs[S.my], was = new Map(mine.ros.map(p => [p.id, overall(p)]));
  const age = p => { p.age++; const t = p.age < 22 ? 0.016 : p.age < 25 ? 0.008 : p.age < 30 ? 0 : p.age < 33 ? -0.007 : -0.016; for (const k of ['speed', 'hand', 'pass', 'shot', 'def']) p[k] = r3(Math.max(0.88, Math.min(1.14, p[k] + t * (k === 'speed' ? 1.25 : 1) + (R() - 0.5) * 0.026))); };
  for (const c of S.clubs) for (const p of c.ros.slice()) { age(p); if (p.age > 37 || (p.age > 33 && R() < 0.3)) { const k = make(S, R, p.pos, 0.975 + R() * 0.045, 18 + Math.floor(R() * 3)); k.num = p.num; if (c.gk === p.id) c.gk = k.id; c.ros[c.ros.indexOf(p)] = k; for (const l of [...c.lines, ...c.pairs]) for (let i = 0; i < l.length; i++) if (l[i] === p.id) l[i] = k.id; if (c === mine) S.news.push(`${p.name} retires at ${p.age}${bye(S, p)}. ${k.name}, ${k.age}, comes up from the juniors.`); } }
  // hold the league at the level it started from, position by position, so that ratings mean the same thing in season 1 and season 20
  for (const g of ['F', 'D', 'G']) { const P = S.clubs.flatMap(c => c.ros).filter(p => group(p) === g), K = g === 'G' ? ['def'] : ['speed', 'hand', 'pass', 'shot', 'def']; for (const k of K) { const m = P.reduce((s, p) => s + p[k], 0) / P.length, t = par[g][k]; for (const p of P) p[k] = r3(p[k] + t - m); } }
  const up = mine.ros.filter(p => was.has(p.id)).map(p => [overall(p) - was.get(p.id), p]).sort((x, y) => y[0] - x[0]); if (up[0][0] > 1) S.news.push(`${up[0][1].name} had a good summer: rating up ${up[0][0]} to ${overall(up[0][1])}.`); const dn = up[up.length - 1]; if (dn[0] < -1) S.news.push(`${dn[1].name} is slowing down: rating down ${-dn[0]} to ${overall(dn[1])}.`);
  for (const p of S.fa) age(p); S.fa = S.fa.filter(p => p.age < 35 && R() < 0.65); stock(S, R);
  // the other clubs shop too, one or two each
  const order = S.clubs.map((c, i) => i).filter(i => i !== S.my).sort(() => R() - 0.5); for (const i of order) { const c = S.clubs[i]; for (let n = 0; n < 2; n++) { let best = null, gain = 1.5; for (const a of S.fa) for (const b of c.ros) { const g = overall(a) - overall(b); if (a.pos === b.pos && g > gain && bill(c) - wage(b) + wage(a) <= S.cap) { gain = g; best = [a.id, b.id]; } } if (best) sign(S, c, ...best); }
    for (let n = 0; n < 5 && bill(c) > S.cap * 1.04; n++) { let best = null, cost = 1e9; for (const a of S.fa) for (const b of c.ros) { const save = wage(b) - wage(a), loss = overall(b) - overall(a); if (a.pos === b.pos && save > 0.3 && loss / save < cost) { cost = loss / save; best = [a.id, b.id]; } } if (!best) break; sign(S, c, ...best); } auto(c); }
  stock(S, R); for (const c of S.clubs) for (const k of Object.keys(c.fam)) if (k.split('-').some(i => !by(c, +i))) delete c.fam[k]; S.year++; S.rev++; newSeason(S); rest(S, R);
}

root.HockeyLeague = { kit, white, rng, NAMES, FEEL, CLUBS, WINS, create, newSeason, rollover, auto, chem, strength, overall, def, table, next, advance, by, sim, mend, sign, wage, bill, group, pack, unpack, goalie, known, YOUNG, awards, halves, career, find, rename, everyone, avg };
})(typeof window !== 'undefined' ? window : globalThis);
