// The career: from a team of nobodies in beer league to beating the All-Stars of a whole decade, after the old Death Rally. Rules and tables only: no drawing and no
// storage, so that thousands of careers can be played in tests (test/climb.js). The screens are in climb-ui.js. It has nothing to do with the season but the
// line-ups and colours of the Liiga clubs, which it borrows from league.js and liiga.js. The line-ups of the NHL are in nhl.js.
(function (root) {
'use strict';
const L = root.HockeyLeague, V = 19 /* 1: before there were stars, 2: before tasks and the loan shark, 3: when every career had the same clubs, 4: before there were coaches, 5: before the shots on a goalie were counted, 6: before practice, 7: when it came only before big games, 8: before friendlies, 9: when every game was at home, 10: when the best NHL club of the career played for the title, 11: before one's own team had a crest, 12: before the games the others lose were counted, 13: before there were ringers, 14: before anybody saw how the others play, 15: when only the difference of their goals was kept, 16: when the others had played and scored before the career began, 17: when the NHL was rated by half a season, 18: when two of each league played while the others sat at home */, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r3 = v => Math.round(v * 1000) / 1000;

const kit = L.kit;
// ---------- everything that can be tuned ----------
// The three leagues. win, lose: prize money. pay: what tasks and practice go by, the prize of a win but in beer league, where that has been doubled and they have not. trip: what it costs to get them here, paid before a game at home, way: what it costs to go to them, before one away. In beer league everybody plays on the same ice, so there is neither.
// seat: the price of a ticket at home, won or lost; 0: whoever comes pays nothing. pts: for a win, on the ladder.
// rest: what a win brings the others when they play each other, less, so that the ladder can be climbed. from, step: the points the weakest of its eight starts with, and how many more each better one has. low, high: how strong they are, 1 being an average Liiga player
// period: how long a period of its games is, in seconds. even, slope: how often an ordinary person wins one of that length, against an equal and with a lead in strength (logistic, test/climb-bot.js tasks): the longer the game, the more it goes to the better team
// down, blank: a loss by so many goals, or (blank) one without a goal, is a humiliation. In beer league games are so short that nobody scores in one of five. fine: what the fans then want back at most, see shame(); in beer league nobody cares enough
// draws, stay: how many opponents ask for a game before the league is booked up, and for how many seconds each
const TIERS = [
  { name: 'Beer league', win: 1000, lose: 100, pay: 500, trip: 0, way: 0, seat: 0, pts: 2, rest: 1, from: 2, step: 2, low: 0.74, high: 0.89, period: 60, even: 1.05, slope: 10.5, down: 2, blank: false, fine: 0, draws: 4, stay: [11, 16] },
  { name: 'Liiga', win: 7500, lose: 0, pay: 7500, trip: 2000, way: 1000, seat: 9, pts: 6, rest: 2, from: 21, step: 5, low: 0.92, high: 1.05, period: 120, even: 1.3, slope: 12, down: 3, blank: true, fine: 5000, draws: 5, stay: [9, 14] },
  { name: 'NHL', win: 60000, lose: 0, pay: 60000, trip: 20000, way: 10000, seat: 15, pts: 12, rest: 4, from: 62, step: 12, low: 1.04, high: 1.15, period: 150, even: 1.35, slope: 15.5, down: 4, blank: true, fine: 40000, draws: 6, stay: [7, 12] }
];
// Home or away. home: how many of those who ask want to come to the person, of the easy ones and of all others: the weak need the ticket money. big: a win at home by as many goals as would make a humiliation: how much more the tickets then bring, and how many more come next time
const PLACE = { home: [0.7, 0.4], big: 0.25, glow: 0.05 };
// When a game of beer league begins: only a joke. bad: how many are of the really bad ones, which are the last of the list
const TIMES = ['Tuesday 23:00', 'Sunday 06:30', 'Wednesday 22:45', 'Monday 23:15', 'Saturday 06:00', 'Thursday 22:30', 'Friday 23:30', 'Sunday 05:45', 'Monday 05:30', 'Midsummer Eve 23:59', 'Christmas Day 05:15', 'Boxing Day 06:15'], BAD = 3, LATE = 0.06;
// What money buys, one step after the other. [name, price]; the first is what the team starts with
const GEAR = {
  sticks: { name: 'Sticks', does: 'Shots, passes and puck control', add: ['hand', 'pass', 'shot'], up: [0, 0.056, 0.112, 0.168, 0.224, 0.28], steps: [['Wooden sticks from the attic', 0], ['Wooden sticks from a shop', 500], ['Composite sticks', 2500], ['Made-to-measure composite', 10000], ['Black steel sticks', 35000], ['Northern lights sticks', 80000]] },
  skates: { name: 'Skates', does: 'Speed', add: ['speed'], up: [0, 0.04, 0.08, 0.12, 0.16, 0.2], steps: [['Figure skates', 0], ['Second-hand hockey skates', 500], ['New amateur skates', 2500], ['Carbon pro skates', 10000], ['Black steel skates', 40000], ['Northern lights skates', 90000]] },
  helmets: { name: 'Helmets', does: 'Defending', add: ['def'], up: [0, 0.085, 0.17, 0.255, 0.34, 0.425], steps: [['Dad’s old helmets, no visors', 0], ['Helmets with a cage', 300], ['Helmets with a visor', 1600], ['Pro helmets, fitted', 7000], ['Black steel helmets', 22000], ['Northern lights helmets', 55000]] },
  // seems: what a step adds to the number in his badge, which goes up like everybody else's: a goalie decides so little that his gear has to do far more for him than his number says
  pads: { name: 'Goalie gear', does: 'Saves', goalie: true, up: [0, 0.13, 0.26, 0.39, 0.52, 0.65], seems: [0, 0.06, 0.12, 0.18, 0.24, 0.3], steps: [['Sofa cushions', 0], ['Pads from the junior team', 400], ['Proper amateur pads', 2000], ['Pro pads', 9000], ['Black steel pads', 28000], ['Northern lights pads', 70000]] },
  // slack: how loosely his team plays, for the engine: 1 is nobody at all, 0 what every pro has and every team outside the career. worth: what that is in strength, measured (test/climb-bot.js tasks, then test/climb.js led). share: what he gets of all that a game leaves once the stars are paid: never a fixed sum, or a dear coach and a small rink could keep somebody at nothing for good
  coach: { name: 'Coach', does: 'Reactions, marking and line changes', slack: [1, 0.67, 0.33, 0, -0.3, -0.6], worth: [-0.066, -0.044, -0.022, 0, 0.006, 0.012], share: [0, 0.01, 0.02, 0.03, 0.04, 0.05], steps: [['Everybody shouts at once', 0], ['The goalie’s big sister', 300], ['The coach of the juniors', 1500], ['A professional coach', 5000], ['A coach who has won it all', 10000], ['Artificial General Intelligence', 20000]] },
  rink: { name: 'Rink', does: 'Room for more people', seats: [120, 300, 800, 2000, 5000, 12000], steps: [['The pond behind the school', 0], ['The pond, with a stand', 600], ['The municipal ice hall', 3000], ['A real arena', 15000], ['An arena with a roof that opens', 50000], ['The Ice Dome, on the Moon', 120000]] }
};
const KINDS = Object.keys(GEAR), PIECES = ['sticks', 'skates', 'helmets', 'pads'] /* what can be carried away */, PRO = 3 /* the coach every career from before there were any has: its team goes on playing as it always did */, START = { money: 200, fans: 0.35 };
// How the crowd takes a result, by how likely a win was (e): people come back for surprises and stay away after a loss that nobody expected
const mood = (won, e) => won ? 0.04 + 0.2 * (1 - e) : -0.01 - 0.26 * e, FEW = 0.1, MOVE = 1.35, SULK = 0.1; // FEW: they always come. MOVE: a new rink is worth seeing. SULK: how many more stay away when their team has walked off
// Stars. The three best of every Liiga and NHL team play for it until they join the person's, and one of the originals makes room for as long as they stay.
// ask: how likely one of the team that has just been beaten wants to join, in each league: some, and more the less anybody expected that win, and (away) when he was beaten on his own ice. pay: wages after every game, for an average player in Liiga, and how steeply they rise with how good he is
// buy: what one of an NHL team that has been beaten costs, in his wages, when the person goes and gets him: about two wins in the NHL. fee: and so much on top, or men who bring little would cost next to nothing, and whoever buys early would be worse off for it. Both by S.rated, as by three seasons the stars are not quite as good and their wages lower. After that he gets his wages like any other star
const STARS = { best: 3, ask: [0, 0.15, 0.15], more: 0.6, away: 0.3, pay: 400, steep: 18, buy: [40, 60, 60], fee: [0, 80000, 80000] };
// The wages cannot be paid: a sausage company does it, once. Until that is paid back the team plays in its pink, and share of all that is earned goes there. Each game in pink is an advert, worth one part of the debt, so it never lasts longer than parts games. If the wages cannot be paid in pink either, the dearest stars go home
const DEBT = { share: 0.5, parts: 6 }, SAUSAGE = 'Wobbly Sausages', PINK = kit('#ff9ac6', '#e2548f', '#8a3a1c', '#8a3a1c', { num: '#4d0f2b', light: '#4d0f2b', helmet: '#e2548f', deep: '#4d0f2b', ui: '#ff9ac6' });
const BENCH = 0.82, K = 12; // how good the person's men are in the gear they start with; and how much a difference in strength decides, when there is no person in it
// Tasks: something extra to play for, which some of those who ask for a game bring along. how: in percent, how often an ordinary person does it against an equal without trying, in each league (450 real games or more each, test/climb-bot.js tasks): the rarer, the more it pays.
// n: how many, where it takes a number. win: only in a game that is won. Never anything that asks for bad hockey, and only what the match knows by itself: f in met()
const TASKS = {
  first: { how: [73, 69, 65], met: f => f.first }, regular: { how: [62, 66, 71], met: f => f.won && f.how === 0 }, shutout: { how: [57, 33, 28], met: f => f.won && !f.them }, by: { n: [2, 3, 3], how: [33, 24, 32], met: (f, n) => f.us - f.them >= n },
  power: { how: [28, 39, 44], met: f => f.power > 0 }, one: { n: [1, 1, 2], how: [43, 53, 31], met: (f, n) => f.one >= n }, goals: { n: [3, 4, 4], how: [21, 25, 35], met: (f, n) => f.goals.length >= n },
  man: { how: [31, 39, 45], late: [15, 27, 32] /* one of the second line */, met: (f, n) => f.goals.some(g => g.who % 100 === n) } // n: whose place in the team, so that it is about whoever has it by then
};
const TASK = { often: 0.5, worth: 0.2, most: 0.75, top: 0.2 }; // how many bring one; what one is worth, as a share of the prize, to somebody who does not try; and (top) how much more the best of a league pays than one in the middle of it, as it is harder against him. most: no more than so many prizes
// The loan shark. sums: what he lends at a time, never more than share of what the gear cost, but the first one to anybody. back: what he wants for it, in games games. Who cannot pay loses gear of that worth, used: and what is second-hand is worth that share of what it cost
const LOAN = { sums: [400, 1000, 2500, 6000, 15000, 40000, 80000], share: 0.5, back: 1.6, games: 5, used: 0.5, most: 3 }, SHARK = 'Aimo Korko';
// Practice before a game: two drills to choose from, one go, never needed. how: how often an ordinary person meets its aim (test/drills.js aims): the rarer, the more it pays. aim: the points wanted in target practice
// WARM: what one go is worth to him, as a share of the prize: small, so that nobody has to practise to keep up
const DRILLS = { power: { how: 0.49 }, shootout: { how: 0.75 }, target: { how: 0.75, aim: 5 } }, WARM = 0.06;
// A friendly: now and then, while one still plays in beer league, a team of the NHL is in town and asks for a game among the others there, with the periods of beer league: long odds, a big prize and nothing to lose. often: how likely one comes after a game in beer league, from: after so many games at the earliest,
// at: behind how many others at most it asks. most: only those come whom an ordinary person would beat less often than that, as odds() has it (in real games it was about 3 in 100 more, test/climb-bot.js friendly). Never again after one that was won. games: for how many games one of its stars then stays, for nothing and in beer league only. liked: how likely one of them wants to after a loss in which they were scored on; after a win it is as after any other. says: how many things they may have to say (climb-ui.js)
const FRIENDLY = { often: 0.17, from: 3, at: 1, most: 0.2, win: 25000, games: [3, 5], liked: 0.45, says: 6 };
// Ringers in beer league: now and then a star who has stopped playing fills in for the others, whoever they are. from: after so many games of beer league at the earliest. often: how likely he comes to the next one, by how many there have been since he was last there (never twice running), or since the first in which he could have come:
// about one in three in all. worn: after so many visits he comes so much more seldom: by then everybody knows him, and whoever is stuck in beer league has it hard enough. own: how much he does by himself, for the engine (OWN in ai.js); nobody else has it. less: the same for the one who goes looking for hits, who would be too good with all of it. worth: how much stronger a team is with him, for whoever reckons games instead of playing them (test/climb.js), measured (test/ringer.js): strong() makes far less of him, as it knows only ratings
const RINGER = { from: 3, often: [0, 0.5, 0.6, 0.8, 1], worn: [6, 0.4], own: 1, less: 0.3, worth: 0.07 };
// Each career has two of these, by their places here: so none may ever be taken out, or change his place. [number, name, first name, position, shoots left, speed, hands, passing, shot, defence]: as good as a decent player of the Liiga, 60 to 70. Kapanen is the fast one, the others lean a little towards what they were known for. Ruutu has one more, rough: how much he goes looking for hits (ROUGH in ai.js)
// The numbers of their sweaters are those they wore longest, or are remembered by
const RINGERS = [
  [11, 'Koivu', 'Saku', 'C', 1, 1.02, 1.04, 1.05, 0.99, 1.02],
  [8, 'Ojanen', 'Janne', 'C', 1, 1, 1.05, 1.06, 1, 0.95],
  [51, 'Filppula', 'Valtteri', 'C', 1, 1.04, 1.04, 1.02, 0.98, 1.02],
  [14, 'Helminen', 'Raimo', 'C', 1, 0.97, 1.06, 1.09, 0.97, 0.97],
  [16, 'Peltonen', 'Ville', 'W', 1, 1.02, 1.03, 1.03, 1.02, 0.97],
  [26, 'Lehtinen', 'Jere', 'W', 0, 1.02, 1, 1, 1.02, 1.09],
  [12, 'Anttila', 'Marko', 'W', 0, 0.98, 1.02, 1, 1.05, 1.06],
  [12, 'Jokinen', 'Olli', 'C', 1, 1.02, 1.01, 0.98, 1.1, 0.97],
  [24, 'Kapanen', 'Sami', 'W', 1, 1.2, 1.02, 0.94, 0.98, 0.92],
  [37, 'Ruutu', 'Jarkko', 'W', 1, 1.01, 1.01, 0.98, 1.01, 1.06, 1]
];
// Six men: at that hour not everybody comes, so now and then the others of beer league have only one line, one pair and their goalie, and nobody to change with (THIN in engine.js). from: after so many games of beer league at the earliest, often: how many of the games after that, worn: and after so many games there only that share of it, as whoever is stuck in beer league for long would get out of it too easily. worth: how much weaker that makes them, for whoever reckons games instead of playing them (test/climb.js), measured (test/six.js)
const SIX = { from: 2, often: 1 / 7, worn: [24, 0.4], worth: -0.09 };
const HUSH = 0.15; // how many stay away after a humiliation, on top of those any loss costs, by how likely a win was
// How the games among the others end, only to be seen: who wins them is decided without it (others()). goals: what a team scores against an equal, in each league; by: how much more or less the better one does; wild: how many games of beer league swing, open: half of them for both, and else for the winner alone, and how much; most: more than that nobody scores in the Liiga or the NHL
// Across the leagues: often: in how many rounds there is such a game, pairs: which leagues, and how often. apart: what a league counts for on top of how strong a team is; sure: how much that decides who wins; far: what it makes of the goals of the better and of the other one
const SCORES = { goals: [3.2, 2.6, 3], by: 2, wild: 0.12, open: 2.1, rout: [3, 0.6], most: 9, often: 1 / 6, pairs: [[2, 1, 0.4], [1, 0, 0.35], [2, 0, 0.25]], apart: 0.05, sure: 14, far: [4, -6] };
// How hard an opponent is for the team as it is now, by how often an ordinary person beats him: [what it is called, at least so often]. An equal is just about easy, in beer league with its short games not quite
const STEPS = [['Easy', 0.75], ['Medium', 0.55], ['Hard', 0.35], ['Very hard', 0]];

// ---------- the clubs ----------
// Every one there is. A career draws eight of each league, at its beginning, and keeps them in its save by their three letters: so none may ever be taken out here, or get other letters
const YELLOW = { num: '#15130c', light: '#15130c', helmet: '#15130c', deep: '#0d0c08' };
const BEER = [['Jyskän Parsijat', 'PAR', kit('#2f6b3a', '#1b4122', '#e8dcc0', '#1c2a1e')], ['Sunnuntain Sankarit', 'SAN', kit('#8c2f6b', '#571b42', '#f4d35e', '#2a1322')], ['HC Kolmas Puoliaika', 'KOL', kit('#8a4b16', '#55300f', '#f3e3b3', '#2b1a0c')], ['Polvituki -82', 'P82', kit('#3b4a8c', '#232d59', '#e4572e', '#1a2142')],
  ['Saunan Lämmittäjät', 'LÄM', kit('#a63a1e', '#6a2412', '#f2c14e', '#2a1510')], ['Takapenkin Tähdet', 'TÄH', kit('#214e5c', '#12303a', '#f2f0e6', '#10242b')], ['Nakkikioski United', 'NAK', kit('#c0392b', '#7d2419', '#f6d13d', '#33221c')], ['HC Keski-ikä', 'IKÄ', kit('#5a5f66', '#383c41', '#d9c7a3', '#26292d')],
  ['Perjantain Pettymys', 'PET', kit('#4a3f73', '#2d2549', '#ff9f6b', '#1d1830')], ['Luistimet Hukassa', 'HUK', kit('#7a5230', '#4b311b', '#9fd6d2', '#2a1c10')], ['HC Kotona Yhdeltä', 'KOT', kit('#1f4d7a', '#122f4c', '#ffd9a0', '#0f2338')], ['Myöhästyneet -79', 'M79', kit('#556b1f', '#354312', '#f7e08a', '#232c0e')],
  ['HC Selkäsärky', 'SEL', kit('#9c2f45', '#621b2a', '#cfe3ea', '#2c1118')], ['Varikon Väsyneet', 'VÄS', kit('#3a3f45', '#22262a', '#ffb347', '#1a1d20')], ['Kylmä Suihku', 'SUI', kit('#1d6f8c', '#114556', '#e9f6fa', '#0e2f3b')], ['Grillijonon Kunkut', 'KUN', kit('#a8480f', '#6b2d08', '#fff1c9', '#2d1507')]];
// The table of 23 December 2026 (liiga.fi), as in data/build.py; the order of the NHL is in nhl.js
const LIIGA = 'LUK ILV SAI JYP JUK KES KÄR IFK TPS TAP ÄSS HPK PEL KAL SPO JOK KOO'.split(' ');
// What they wear this season, at home and away, from descriptions on nhl.com, sportslogos.net and Wikipedia (26 December 2026); how to read home and away: kit() in league.js. Colours and stripes only, no marks
const NHL = {
  CAR: ['Carolina Hurricanes', kit('#1b1c20', '#0b0c0e', '#cc1030', '#15161a', { third: '#6a7076', home: 'st tttt. ttt..', away: '. tt.bb bb.tt', on: { num: '#b8102a', trim: '#cc1030', two: '#1b1c20', pants: '#c00e2c', helmet: '#c8102e', glove: '#c00e2c' } })],
  EDM: ['Edmonton Oilers', kit('#0b3f9e', '#072a6c', '#f4581c', '#0a3788', { home: 'tw wtttw', away: 'bt btttb' })],
  COL: ['Colorado Avalanche', kit('#6f263d', '#451725', '#3a78b0', '#245a8a', { helmet: '#245a8a', third: '#a9b1b8', home: '. stttt tttts', away: '. tttbb bbttt', on: { num: '#245a8a' } })],
  MTL: ['Montreal Canadiens', kit('#ab1a2f', '#6e1120', '#ffffff', '#1a2560', { helmet: '#1a2560', home: '. wpppw', away: 'b ppbbb bbbpp' })],
  FLA: ['Florida Panthers', kit('#b8122b', '#730b1b', '#c9a45c', '#0f1f3d', { helmet: '#0f1f3d', home: '. twwwt', away: '. tbbbt', on: { two: '#c9a45c' } })],
  NYR: ['New York Rangers', kit('#1440a0', '#0c2966', '#d3202f', '#a3182a', { glove: '#1440a0', home: '. wtttw', away: 'bt tbbbt' })],
  TOR: ['Toronto Maple Leafs', kit('#0c2a6b', '#071a44', '#ffffff', '#0a2055', { home: '. ww.ww .www.', away: '. bb.bb .bbb. bb.bb' })],
  VAN: ['Vancouver Canucks', kit('#0f3b80', '#092654', '#1c8a4c', '#0c2f68', { home: '. wtttw', away: 'bt btttb' })],
  NJD: ['New Jersey Devils', kit('#bf0f26', '#780916', '#f3f3f3', '#15161a', { home: 'k kwwwk .kkk.', away: 'k kbbbk .bbb.', on: { two: '#15161a' } })],
  MIN: ['Minnesota Wild', kit('#15472f', '#0a2a1b', '#c22a3a', '#0c2f1f', { third: '#d8c08c', home: '. stsss .sss. sttts', away: 'bt bttsb btttb' })],
  OTT: ['Ottawa Senators', kit('#1b1b1e', '#0c0c0e', '#d0202f', '#0f0f11', { home: '. tt.tt ttt..', away: '. ttbbb bbbtt' })],
  VGK: ['Vegas Golden Knights', kit('#b4975a', '#6f5a2e', '#343f44', '#2b3438', { third: '#b8182c', helmet: '#343f44', glove: '#e9ebec', ui: '#343f44', deep: '#1f272b', accent: '#b9975b', home: '. twswt', away: '. tbsbt' })],
  DAL: ['Dallas Stars', kit('#00603c', '#003a25', '#ffffff', '#101213', { helmet: '#101213', home: '. wkkkw', away: 'bk kbbbk', on: { two: '#15161a' } })],
  NSH: ['Nashville Predators', kit('#ffb81c', '#b57e08', '#041e42', '#041e42', { num: '#041e42', light: '#041e42', deep: '#041e42', ui: '#0a2a55', accent: '#ffb81c', home: '. twwwt ttt.w', away: 'bt bbbbt tbbbb' })],
  TBL: ['Tampa Bay Lightning', kit('#0a2f83', '#061d53', '#ffffff', '#071f58', { home: '. .www.', away: '. .bbb.' })],
  STL: ['St. Louis Blues', kit('#0b55b0', '#07367a', '#fcc414', '#083f88', { home: '. ttwtt', away: '. bbtbb' })],
  BUF: ['Buffalo Sabres', kit('#0a3290', '#061f5b', '#ffb81c', '#071f55', { home: '. wtttw', away: '. btttb' })],
  NYI: ['New York Islanders', kit('#07499a', '#042d61', '#f47d30', '#053067', { home: '. ttwtt tttww', away: 'bt tbbbt bbttt' })],
  UTA: ['Utah Mammoth', kit('#17191e', '#0a0b0e', '#7ab6e6', '#0c0d10', { home: '. wtttw', away: '. btttb' })],
  WSH: ['Washington Capitals', kit('#c4122c', '#7a0a1a', '#f3f3f3', '#0a1f44', { home: '. wwpww wwp..', away: '. bbpbb bbp..', on: { two: '#0a1f44' } })],
  WPG: ['Winnipeg Jets', kit('#0a2244', '#051229', '#7fa3c7', '#06162d', { third: '#a9b1b8', home: '.t stttt', away: 'bt tbbbt' })],
  BOS: ['Boston Bruins', kit('#17181b', '#0a0a0c', '#f6b52e', '#0c0d0f', { home: '. ttwtt', away: '. bbtbb' })],
  CBJ: ['Columbus Blue Jackets', kit('#0a2858', '#061837', '#ce2036', '#a81a2c', { glove: '#0a2858', home: '. wtttw', away: 'bt btttb', on: { pants: '#071c3e' } })],
  SEA: ['Seattle Kraken', kit('#04263a', '#021622', '#8fd6d6', '#031b29', { third: '#3f8fa0', home: '. tttsr rsttt', away: '. bbttr rttbb' })],
  SJS: ['San Jose Sharks', kit('#006872', '#003f46', '#ffffff', '#00565f', { home: '. kwwwk', away: '. kbbbk', on: { two: '#15161a' } })],
  ANA: ['Anaheim Ducks', kit('#e0521a', '#8f310b', '#15161a', '#d04a14', { third: '#b5985a', ui: '#ad3a0c', deep: '#6b2407', home: '. tswtt ttswt', away: 'b tsw.b bbs.t', on: { two: '#15161a' } })],
  PHI: ['Philadelphia Flyers', kit('#d9470f', '#8a2b07', '#ffffff', '#15161a', { helmet: '#15161a', ui: '#b2390a', deep: '#6d2306', home: 'w wwwww kkk.. kwwwk', away: 'b bbbbb kkk.. kbbbk', on: { two: '#15161a' } })],
  LAK: ['Los Angeles Kings', kit('#1a1c1f', '#0b0c0e', '#b4bcc2', '#0d0e10', { home: '. ttwtt', away: '. bbtbb' })],
  DET: ['Detroit Red Wings', kit('#c5122b', '#7b0a19', '#ffffff', '#a80f24', { home: '. wwwww .www.', away: '. bbbbb .bbb.' })],
  PIT: ['Pittsburgh Penguins', kit('#141518', '#08080a', '#fcb514', '#0c0d0f', { home: '. ttwtt', away: '. ttbtt' })],
  CGY: ['Calgary Flames', kit('#c41230', '#7a0a1c', '#f4bf4a', '#a30f27', { home: '. ttwww wwwtt', away: 'bt bbttt tttbb' })],
  CHI: ['Chicago Blackhawks', kit('#c4112c', '#7a0a1b', '#15161a', '#111215', { helmet: '#111215', home: '. twtwt', away: '. tbtbt' })]
};
const POOL = [BEER, LIIGA.map(s => { const c = L.CLUBS.find(c => c.short === s); return [c.name, s, c.kit]; }), root.NHLTable.map(s => [NHL[s][0], s, NHL[s][1]])]; // strongest first, but for beer league, where nobody keeps a table
const club = s => POOL.flat().find(c => c[1] === s);
// Which 24 play in a career, by their three letters: eight of each league, strongest first
const pick = seed => { const R = L.rng((seed ^ 0x5bd1e995) >>> 0); return POOL.flatMap((A, t) => { const Q = mix(R, A).slice(0, 8); return (t ? Q.sort((a, b) => A.indexOf(a) - A.indexOf(b)) : Q).map(c => c[1]); }); };
const OLD = 'PAR SAN KOL P82 LÄM TÄH NAK IKÄ LUK SAI JYP KÄR IFK TAP KAL JOK CAR EDM COL MTL FLA NYR TOR VAN'.split(' '); // those of every career begun before 26 December 2026
const CHAMPS = 16; // the number among the 24 of the best NHL club that was drawn: it played for the title until 29 December 2026, and careers from then may still have such a game in them
// The All-Stars of a decade, who play for the title: one of the three teams is drawn at the beginning of a career (S.era). They stand above the ladder and not on it: LAST is their number as an opponent, after the 24, and nobody of them ever leaves. Who they are is in nhl.js.
// Sweaters of our own: like no club's, and like nothing that was worn in a real all-star game. No era may ever be taken out or change its place here
const LAST = 24, BEST = 1.195 /* how strong they are: 99 */, ERAS = [
  { name: '1990s All-Stars', short: '90s', kit: kit('#0c96a8', '#076472', '#e5278f', '#24205a', { ui: '#077183', deep: '#054a56', home: 'p ptttp', away: 'b bttbb', on: { num: '#24205a', two: '#0c96a8' } }) },
  { name: '2000s All-Stars', short: '00s', kit: kit('#8e9aa8', '#5f6b78', '#5b2bb5', '#1d2029', { num: '#1d2029', light: '#1d2029', ui: '#56616d', deep: '#343c45', accent: '#8e9aa8', home: 'tp tpppt', away: 't tbpbt', on: { body: '#dfe4ea', trim: '#5b2bb5', two: '#8e9aa8', num: '#3a1a80' } }) },
  { name: '2010s All-Stars', short: '10s', kit: kit('#262a33', '#13161b', '#b6e32c', '#1a1d24', { home: 't .t.t.', away: 't .btb.', on: { trim: '#262a33', two: '#b6e32c' } }) }
], era = seed => Math.floor(L.rng((seed ^ 0x1f83d9ab) >>> 0)() * ERAS.length); // by dice of their own, which touch nothing else
// Made up, all of them
const JOBS = 'Plumber,Taxi driver,Dentist,Baker,Postal worker,Shop teacher,Bus driver,Accountant,Electrician,Night guard,Fisher,Priest,Barber,Farmer,Cook,Librarian,Bricklayer,Vet,Gravedigger,DJ'.split(',');
// The sweaters to choose from
const KITS = [kit('#c2410c', '#7c2a08', '#f6e7c1', '#2a1a12'), kit('#14653f', '#0b3d26', '#f2c230', '#0e2a1c'), kit('#4b2a86', '#2d1853', '#f2c230', '#1c1033'), kit('#0f6f7c', '#09444c', '#f4f1e6', '#0a2d33'), kit('#8f1d3a', '#5a1124', '#a9dcee', '#2b0a14'), kit('#f0bf14', '#a97f05', '#15130c', '#15130c', { ...YELLOW, ui: '#2b2718', accent: '#f0bf14' })];
// How many crests there are for one's own team (crests.js). Which it has is S.mark. Whoever has not picked one has that with the number of the sweater
const MARKS = 6;
const NAMED = ['Kellarin Kiekko', 'HC Umpisuoli', 'Loskan Lyöjät', 'Rämäkän Pallo', 'Jäähyn Veikot', 'HC Kaljakori'];

// ---------- players ----------
const ATTR = ['speed', 'hand', 'pass', 'shot', 'def'], WHERE = ['W', 'C', 'W', 'W', 'C', 'W', 'D', 'D', 'D', 'D', 'G'];
// how good he is, 1 being an average Liiga player; and the same for people to read, from 1 to 99. Wider than in the season: beer league is about 20, the best of the NHL 90
const raw = p => p.pos === 'G' ? p.def : p.pos === 'D' ? (p.speed + p.hand * 0.7 + p.pass + p.shot * 0.6 + p.def * 1.7) / 5 : (p.speed + p.hand + p.pass + p.shot + p.def * 0.6) / 4.6;
// most: the person's own team may go past 99, as it does with everything in the shop and more than five stars: or whoever else is bought would seem to do nothing
const show = (v, most = 99) => clamp(Math.round(60 + (v - 1) * 200), 1, most);
// a whole team, by what wins games: in 1900 of them (test/climb-bot.js) speed was worth most, a goalie as much better as that the least. That is why a step of
// goalie gear is a far bigger one than a step of skates, and still cheaper: what a step is worth and what it costs should go together
const WORTH = { speed: 0.47, hand: 0.097, pass: 0.097, shot: 0.096, def: 0.15 }, NET = 0.09;
const strong = R => R.reduce((s, p) => s + (p.pos === 'G' ? p.def * NET : ATTR.reduce((q, a) => q + p[a] * WORTH[a], 0) / 10), 0);
// free: who may be moved for that, as the stars stay as good as they are
const shift = (R, to, free = R) => { for (let k = free === R ? 2 : 14; k--;) { const d = to - strong(R); for (const p of free) if (p.pos === 'G') p.def = r3(p.def + d); else for (const a of ATTR) p[a] = r3(p[a] + d); } return R; };
// eleven made-up men at about the same level, each with something he does better
function squad(R, names, to, id) {
  const used = new Set(), num = () => { let n; do n = 2 + Math.floor(R() * 96); while (used.has(n)); used.add(n); return n; }, styles = { W: ['Shooter', 'Grinder', 'Shooter', 'Playmaker'], C: ['Playmaker', 'Grinder'], D: ['Mover', 'Stopper'] }, nth = { W: 0, C: 0, D: 0 }, own = k => { const A = [1, 30, 31, 35]; while (used.has(A[k % 4])) k++; return A[k % 4]; };
  const ros = WHERE.map((pos, i) => {
    const style = pos === 'G' ? 'Goalie' : styles[pos][nth[pos]++ % styles[pos].length], f = L.FEEL[style] || [0, 0, 0, 0, 0], better = pos === 'G' ? 0 : i < 3 || i === 6 || i === 7 ? 0.012 : -0.012, p = { id: id + i, num: pos === 'G' ? own(Math.floor(R() * 4)) : num(), name: names[i], pos, style, left: pos === 'D' ? i % 2 === 0 : pos === 'W' ? i % 3 === 0 : R() < 0.6 };
    ATTR.forEach((a, k) => { p[a] = r3(1 + f[k] + (pos === 'G' ? 0 : better + (R() + R() - 1) * 0.03)); }); return p;
  }); return shift(ros, to);
}
const mix = (R, A) => { A = A.slice(); for (let i = A.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [A[i], A[j]] = [A[j], A[i]]; } return A; };
// The 24 of a career S (or of a list as pick() gives it), worked out when somebody asks for them. The same list always gives the same men
const TIER = i => Math.min(2, i >> 3), POWER = i => { const T = TIERS[TIER(i)]; return T.high - (T.high - T.low) * (i & 7) / 7; };
// whoever fills in for a star is no better than he: a strong place can make all the others of a team as good as its stars, and Kiekko-Espoo has two goalies about level
const worth = p => ATTR.reduce((q, a) => q + p[a] * WORTH[a], 0), below = t => { t.subs.forEach((q, k) => { const d = raw(q) - raw(t.stars[k]) + 0.01; if (d >= 0.01) for (const a of q.pos === 'G' ? ['def'] : ATTR) q[a] = r3(q[a] - d); const more = worth(q) - worth(t.stars[k]); if (more > 0 && q.pos !== 'G') q.speed = r3(q.speed - more / WORTH.speed - 0.001); /* nor is the team any better with him in the star's place */ }); return t; };
const made = new Map(), NEWEST = 2; let now = {};
// S.rated: by which numbers its men of the NHL are as good as they are, 0 half a season (NHLRosters alone), 1 three seasons (NHLRated), 2 the same, and the three who can be had are the best three by them (NHLThree), as in every career begun since; a list alone has those too
function teams(S) { const A = S.clubs || S, by = S.rated === undefined ? NEWEST : S.rated; if (now.A !== A || now.by !== by) { const c = A.join(' '), k = by + c; if (!made.has(k)) { if (made.size > 7) made.clear(); made.set(k, build(A, c, by)); } now = { A, by, T: made.get(k) }; } return now.T; }
// team i as an opponent of career S: one of the 24, or the All-Stars. With S or a list of clubs alone there are only the 24
const legends = []; // made when somebody first asks for them
function allStars(e) {
  if (legends[e]) return legends[e]; const { name, short, kit: K } = ERAS[e], ros = root.NHLStars[e].map(([at, num, name, first, pos, style, left, speed, hand, pass, shot, def]) => ({ id: 1000 + LAST * 20 + at - 1, num, name, first, pos, style, left: !!left, speed, hand, pass, shot, def }));
  shift(ros, BEST); return legends[e] = { name, short, kit: K, ros, stars: [], subs: [] };
}
const foe = (S, i) => i === LAST ? allStars(S.era) : teams(S)[i];
function build(A, key, by) {
  const R = L.rng(key === OLD.join(' ') ? 1982 : [...key].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)), near = mix(R, L.NAMES); for (let i = 101; i--;) R(); // the men of the NHL had made-up names once, which were shuffled here: without that the beer league of careers that have begun would change
  return A.map((s, i) => { const t = TIER(i), [name, short, K] = club(s), id = 1000 + i * 20;
    if (!t) return { name, short, kit: K, ros: squad(R, near.splice(0, 11), POWER(i), id), stars: [], subs: [] };
    if (t > 1) { // the three best stand first; the places of the others are in nhl.js
      const now = by && root.NHLRated[short]; let men = root.NHLRosters[short].map((p, k) => now ? [...p.slice(0, 5), now[k][0], p[6], ...now[k].slice(1)] : p); if (by > 1) { const [A, more] = root.NHLThree[short]; men = [...men, ...more]; men = A.map(([k, at]) => [at, ...men[k].slice(1)]); }
      const all = men.map(([at, num, name, first, pos, style, left, speed, hand, pass, shot, def], k) => ({ at, p: { id: id + (k < 3 ? 11 + k : at - 1), num, name, first, pos, style, left: !!left, speed, hand, pass, shot, def } })), who = n => all.find(q => q.at === n).p, stars = all.slice(0, 3).map(q => q.p), ros = WHERE.map((_, i) => who(i + 1)), subs = stars.map((p, k) => { const q = who(12 + k); q.id = id + all[k].at - 1; return q; });
      shift(ros, POWER(i), [...ros.filter(p => !stars.includes(p)), ...subs]); const one = ros.find(p => p.pos !== 'G' && !stars.includes(p)); one.speed = r3(one.speed + (POWER(i) - strong(ros)) * 10 / WORTH.speed); /* what rounding has left over: every team exactly as strong as its place */ return below({ name, short, kit: K, ros, stars, subs }); }
    const Q = root.LiigaRosters[short].map(([num, name, pos, style, age, left, speed, hand, pass, shot, def], k) => ({ id: id + k, num, name, pos, style, left: !!left, speed, hand, pass, shot, def })), ros = [...Q.slice(0, 6), ...Q.slice(9, 13), Q.find(p => p.pos === 'G')]; // their first two lines and pairs
    const stars = ros.slice().sort((a, b) => raw(b) - raw(a)).slice(0, STARS.best), rest = Q.filter(p => !ros.includes(p)), subs = stars.map(p => { const q = rest.filter(q => group(q) === group(p)).sort((a, b) => raw(a) - raw(b))[0]; rest.splice(rest.indexOf(q), 1); return q; }); // from the end of the bench: some of their third line are as good
    shift(ros, POWER(i), [...ros, ...subs]); return below({ name, short, kit: K, ros, stars, subs }); });
}

// ---------- ringers in beer league ----------
// Which two a career has: S.ringers, their places in RINGERS, by dice of their own
const pair = seed => { const R = L.rng((seed ^ 0x4cf5ad43) >>> 0), a = Math.floor(R() * RINGERS.length), b = Math.floor(R() * (RINGERS.length - 1)); return [a, b < a ? b : b + 1]; };
const beers = S => S.log.filter(l => TIER(l[0]) === 0 && !l[4]), visits = S => S.log.filter(l => l[5]); // the games of beer league that were no friendlies; and those with a ringer: l[5] says which of the two, 1 or 2
// Who fills in for the others in the game that waits, or null: { who: 1 or 2, p: from RINGERS, seen: how often he has come before, same: the last time it was for this team too }. All of it follows from the save, and nothing of that changes before the game is settled: closing the page neither brings nor chases him away, and whoever of beer league one picks, he is with them.
// The two take turns by chance, but nobody comes three times running
function ringer(S) {
  const g = S.game; if (!g || g.friendly || TIER(g.i)) return null; const A = beers(S), V = visits(S), v = V[V.length - 1], since = A.length - 1 - (v ? A.lastIndexOf(v) : RINGER.from - 2); if (A.length < RINGER.from) return null;
  const R = L.rng((S.seed ^ 0x52d1ea97) >>> 0); if (R() >= RINGER.often[Math.min(since, RINGER.often.length - 1)] * (V.length < RINGER.worn[0] ? 1 : RINGER.worn[1])) return null; const w = V[V.length - 2], who = v && w && v[5] === w[5] ? 3 - v[5] : R() < 0.5 ? 1 : 2, his = V.filter(l => l[5] === who);
  return { who, p: RINGERS[S.ringers[who - 1]], seen: his.length, same: his.length > 0 && his[his.length - 1][0] === g.i };
}
// Whether only six of the others have come to the game that waits. As with the ringers it follows from the save alone, is the same after closing the page and whichever team one picks, and nothing on the pages knows of it
const six = S => { const g = S.game; if (!g || g.friendly || TIER(g.i)) return false; const n = beers(S).length; return n >= SIX.from && L.rng((S.seed ^ 0x36e1c5d9) >>> 0)() < SIX.often * (n < SIX.worn[0] ? 1 : SIX.worn[1]); };
// team ros of beer league with him in it: on the first line, in his own position, on his side if he is a wing. Whoever wore his number has that of the man who is missing tonight, and should somebody on the ice have the same name, his goes with the first one
function filled(ros, p, them) {
  const [num, last, first, pos, left, ...a] = p, at = pos === 'C' ? 1 : left ? 0 : 2, out = ros[at], name = [...ros, ...them].some(q => q.name === last) ? first + ' ' + last : last;
  return ros.map((q, k) => k === at ? { ...out, id: 990, num, name, style: 'Ringer', left: !!left, ...Object.fromEntries(ATTR.map((n, j) => [n, a[j]])), own: a[ATTR.length] ? RINGER.less : RINGER.own, rough: a[ATTR.length] || 0 } : q.num === num ? { ...q, num: out.num } : q);
}

// ---------- a career ----------
const roll = S => { S.seed = (S.seed + 1) >>> 0; return L.rng(S.seed)(); }; // the dice are kept with the career: closing the game does not throw them again
// three letters of its own: the views keep their pictures by them
const three = (name, clubs) => { const w = name.toUpperCase().replace(/[^A-ZÅÄÖ0-9]/g, ''), had = new Set([...clubs, ...ERAS.map(e => e.short.toUpperCase())]), c = w.replace(/^HC/, ''); for (const s of [c.slice(0, 3), c.slice(0, 2) + c.slice(-1), c.slice(0, 1) + c.slice(-2), 'OMA']) if (s.length === 3 && !had.has(s)) return s; };
// clubs: which 24 it is played against; those the seed draws if none are given. The seed draws the All-Stars too. rated: 0, or 1, only in tests, for a career as they began until 1 January 2027, or on that day
function create(name, k, seed, born, clubs = pick(seed), mark = k, rated = NEWEST) {
  const R = L.rng(seed), names = new Set(teams(clubs).slice(0, 8).flatMap(t => t.ros.map(p => p.name))), ros = squad(R, mix(R, L.NAMES.filter(n => !names.has(n))).slice(0, 11), BENCH, 1), jobs = mix(R, JOBS);
  ros.forEach((p, i) => Object.assign(p, { job: jobs[i], g: 0, a: 0 }, faced(p)));
  const S = { v: V, born: born || 0, seed: Math.floor(R() * 4e9), name, short: three(name, clubs), kit: k, mark, clubs, era: era(seed), rated, ros, money: START.money, fans: START.fans, pts: 0, others: clubs.map((_, i) => began(i)), gear: Object.fromEntries(KINDS.map(k => [k, 0])), log: [], game: null, last: null, won: 0, stars: [], offer: null, debt: 0, part: 0, loan: null, drill: null, visit: null, guest: null, ringers: pair(seed) };
  S.wins = clubs.map(() => 0); S.lost = clubs.map(() => [0, 0]); S.goals = clubs.map(() => [0, 0]); S.round = []; draw(S); invite(S); return S;
}
// What a goalie has had to do in this career: sh shots on goal at him, ga goals from them. Nobody else has it. p: as it was, if there is something; int: checks it
const faced = (p, int) => { if (p.pos !== 'G') return null; const sh = int ? int(p.sh === undefined ? 0 : p.sh, 0, 1e12) : 0; return { sh, ga: int ? int(p.ga === undefined ? 0 : p.ga, 0, sh) : 0 }; };
// what one match M adds to that, for the person's: without what went into the empty net. The extra goal of a shootout is in neither
const net = M => { const E = M.goals.filter(g => g.team === 1), empty = E.filter(g => g.en).length, ga = E.length - empty; return { sh: Math.max(ga, M.teams[1].st.shots - empty), ga }; };
// in percent, what he has saved of them; null before the first shot
const saved = p => p.sh ? Math.round((1 - p.ga / p.sh) * 100) : null;
// A career from a save, or from a text somebody has pasted, built anew from what is known to belong in one: whatever is missing, of the wrong kind or out of
// bounds makes it null, and nothing else comes in. So the rest of the game need not ask what is in a career
function open(X) {
  const no = () => { throw 0; }, int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b ? v : no(), real = (v, a, b) => typeof v === 'number' && v >= a && v <= b ? v : no(), text = v => typeof v === 'string' && v.trim() ? v.slice(0, 18) : no(), list = (v, n) => Array.isArray(v) && (n === undefined || v.length === n) ? v : no(), MANY = 1e12;
  try {
    if (![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, V].includes(X.v)) return null; const old = X.v === 1, top = X.v < 11 ? 23 : LAST /* the highest number an opponent can have */, name = text(X.name), clubs = X.v < 4 ? OLD.slice() : list(X.clubs, 24).map((s, i) => POOL[TIER(i)].some(c => c[1] === s) ? s : no()), S = { v: V, born: real(X.born, 0, 1e14), seed: int(X.seed, 0, 4294967295), name, short: three(name, clubs), clubs, era: X.v < 11 ? era(int(X.seed, 0, 4294967295)) : int(X.era, 0, ERAS.length - 1), rated: X.v < 18 ? 0 : int(X.rated, 0, NEWEST) /* no new v with the 2: an older version opens all that it knows, and nothing else */, kit: int(X.kit, 0, KITS.length - 1), mark: int(X.v < 12 ? X.kit : X.mark, 0, MARKS - 1), money: int(X.money, 0, MANY), fans: real(X.fans, FEW, 1), pts: int(X.pts, 0, MANY), won: int(X.won, 0, list(X.log).length), at: real(X.at || 0, 0, 1e14) }; if (new Set(clubs).size < 24) no();
    S.ros = list(X.ros, 11).map((p, i) => { const q = { id: int(p.id, 1, 11), num: int(p.num, 1, 99), name: text(p.name), pos: ['C', 'W', 'D', 'G'].includes(p.pos) && group(p) === group({ pos: WHERE[i] }) ? p.pos : no() /* a centre and a wing may have traded places */, style: p.pos === 'G' ? 'Goalie' : typeof p.style === 'string' && Object.hasOwn(L.FEEL, p.style) ? p.style : no(), left: !!p.left, job: text(p.job), g: int(p.g, 0, MANY), a: int(p.a, 0, MANY), ...faced(p, int) }; for (const a of ATTR) q[a] = real(p[a], 0.4, 1.6); return q; }); if (new Set(S.ros.map(p => p.id)).size < 11) no();
    S.others = list(X.others, 24).map(v => int(v, 0, MANY)); S.gear = Object.fromEntries(KINDS.map(k => [k, k === 'coach' && X.v < 5 ? PRO : int(X.gear[k], 0, GEAR[k].steps.length - 1)]));
    S.slots = list(X.slots, 3).map((q, t) => { const n = TIERS[t].draws; return { q: list(q.q, n).map(i => int(i, t * 8, t * 8 + 7)), s: list(q.s, n).map(v => real(v, 1, 60)), n: int(q.n, 0, n), b: X.v < 3 ? new Array(n).fill(null) : list(q.b, n).map(b => task(b, t, int)), h: X.v < 10 ? null : list(q.h, n).map(v => int(v, 0, t ? 1 : TIMES.length - 1)) }; });
    S.log = X.log.map(r => [int(r[0], 0, top), int(r[1], 0, 99), int(r[2], 0, 99), int(r[3], 0, 4), ...(r[4] === 1 && TIER(r[0]) === 2 && r[0] < LAST ? [1] : (r[5] === 1 || r[5] === 2) && !TIER(r[0]) ? [0, r[5]] : [])]); S.last = null; S.game = null; S.ringers = X.v < 14 ? pair(S.seed) : list(X.ringers, 2).map(v => int(v, 0, RINGERS.length - 1)); if (S.ringers[0] === S.ringers[1]) no();
    const him = p => { const q = { id: int(p.at, 1, 11) + 100, at: p.at, i: int(p.i, 8, 23), num: int(p.num, 1, 99), name: text(p.name), first: p.first === '' ? '' : text(p.first), pos: ['C', 'W', 'D', 'G'].includes(p.pos) && group(p) === group(S.ros.find(o => o.id === p.at)) ? p.pos : no(), style: p.pos === 'G' ? 'Goalie' : typeof p.style === 'string' && Object.hasOwn(L.FEEL, p.style) ? p.style : no(), left: !!p.left, g: int(p.g, 0, MANY), a: int(p.a, 0, MANY), ...faced(p, int) }; for (const a of ATTR) q[a] = real(p[a], 0.4, 1.6); return q; }; S.stars = old ? [] : list(X.stars).map(him); if (new Set(S.stars.map(p => p.at)).size < S.stars.length || new Set(S.stars.map(p => p.i + full(p))).size < S.stars.length) no();
    S.guest = X.v > 8 && X.guest ? { ...him(X.guest), stay: int(X.guest.stay, 1, FRIENDLY.games[1]) } : null; if (S.guest && (TIER(S.guest.i) < 2 || hired(S, S.guest.i, S.guest))) no();
    { const q = X.v > 8 && X.visit; S.visit = q ? { i: int(q.i, 16, 23), at: int(q.at, 0, FRIENDLY.at), s: real(q.s, 1, 60), n: int(q.n, 0, 99), on: q.on === true && !beaten(S) } : null; }
    S.debt = old ? 0 : int(X.debt, 0, MANY); S.part = old ? 0 : Math.max(int(X.part, 0, MANY), Math.ceil(S.debt / DEBT.parts)); S.loan = X.loan && !S.debt ? { owe: int(X.loan.owe, 1, MANY), left: int(X.loan.left, 1, LOAN.games) } : null; S.offer = null; if (!old && X.offer && wanted(S, int(X.offer.i, 8, 23)).some(p => full(p) === X.offer.who)) S.offer = { i: X.offer.i, who: X.offer.who, ...(X.v > 8 && X.offer.guest && X.offer.i > 15 ? { guest: int(X.offer.guest, ...FRIENDLY.games) } : {}) }; // somebody who is no star any more no longer asks
    { const d = X.v > 6 && X.drill, kind = k => typeof k === 'string' && Object.hasOwn(DRILLS, k) ? k : no(), all = Object.keys(DRILLS); if (d) { // of: until 7 there was one drill, now and then, and none to choose
      const on = int(d.on, 0, 2), i = int(d.i, 0, top), of = X.v < 8 ? [kind(d.k), all.find(k => k !== d.k)] : list(d.of, 2).map(kind); if (of[0] === of[1]) no(); if (X.v > 7 || on === 1 || on && int(d.at, 0, S.log.length) === S.log.length) S.drill = { of, i, k: on ? of.includes(d.k) ? d.k : no() : null, on, met: on > 0 && d.met === true }; } if (!S.drill) invite(S); } // one begun or used up before the next game stays so, and still pays what it said
    if (!old && X.last && !X.game) S.last = again(S, X.last, int); // the last game, whose report nobody has put away yet
    if (X.game) { const i = int(X.game.i, 0, top), f = X.v > 8 && X.game.friendly === true, title = !f && X.game.title === true && forTitle(i), /* one that was begun against the best NHL club stays the game it was */ there = X.v > 9 && X.game.away === true && !f && !title && TIER(i) > 0, g = S.game = { i, trip: f || i === LAST && paid(S) ? 0 : TIERS[TIER(i)][there ? 'way' : 'trip'], title }; if (i === LAST && !title) no(); /* one from before there were away games is at home, and paid */ if (there) g.away = true; if (f) { if (TIER(i) < 2 || beaten(S)) no(); g.friendly = true; } if (X.v > 2 && !g.title && !f) g.task = task(X.game.task, TIER(i), int); else g.task = null; if (X.game.again) g.again = 1; if (X.game.now) { const n = X.game.now; g.now = { us: int(n.us, 0, 99), them: int(n.them, 0, 99), period: int(n.period, 1, 999), how: n.how === null ? null : int(n.how, 0, 2), goals: list(n.goals).map(o => ({ who: int(o.who, 1, 111), as: list(o.as).map(v => int(v, 1, 111)) })), met: n.met === true, gone: n.gone === true, ...(n.him ? { him: int(n.him, 1, 2) } : {}), net: n.net ? faced({ ...n.net, pos: 'G' }, int) : null }; } }
    S.wins = X.v < 19 ? S.others.map((_, i) => wins(S, i)) : list(X.wins, 24).map(v => int(v, 0, MANY)); S.lost = X.v < 17 ? losses(S) : list(X.lost, 24).map(l => list(l, 2).map(v => int(v, 0, MANY))); S.goals = X.v < 17 ? tally(S) : list(X.goals, 24).map(g => list(g, 2).map(v => int(v, 0, MANY))); S.round = X.v < 15 ? [] : rounds(X.round, list, int); if (X.v < 19) { const R = L.rng((S.seed ^ 0x4a7484aa) >>> 0); for (const t of [0, 1, 2]) level(S, t, turns(S), R); } if (X.v < 10) places(S); return S;
  } catch (e) { return null; }
}

const forTitle = i => i === LAST || i === CHAMPS; // whom the title is, or was, played against
// What came of the last game, from a save: only if it fits the rest of the career, as the report shows how it got there. Without it nothing is missing but the report
const task = (b, t, int) => { if (!b) return null; if (!Object.hasOwn(TASKS, b.k)) throw 0; const G = TASKS[b.k], q = { k: b.k, n: b.k === 'man' ? int(b.n, 1, 11) : G.n ? G.n[t] : 0 }; q.pay = int(b.pay, 1, TIERS[t].pay * 3); return q; };
function again(S, r, int) {
  try {
    const n = k => int(r[k], 0, 1e12), i = int(r.i, 0, LAST), T = teams(S), q = { i, us: int(r.us, 0, 99), them: int(r.them, 0, 99), how: int(r.how, 0, 4), title: r.title === true && forTitle(i) }; if (i === LAST && !q.title) throw 0; if (r.friendly === true) q.friendly = true; if (r.away === true && !q.friendly && !q.title && TIER(i)) q.away = true; if (r.bye) { if (!T.some(t => t.stars.some(p => full(p) === r.bye))) throw 0; q.bye = r.bye; } for (const k of ['trip', 'prize', 'gate', 'crowd', 'next', 'was', 'now', 'pts', 'back', 'owed', 'wages', 'money']) q[k] = n(k); for (const k of ['more', 'extra', 'paid', 'fine', 'off']) q[k] = r[k] === undefined ? 0 : n(k); q.shame = r.shame === true; q.who = r.who || ''; if (q.who && !S.ros.some(p => p.name === q.who) && !T.some(t => t.stars.some(p => p.name === q.who))) throw 0; q.task = task(r.task, TIER(i), int); q.took = (r.took || []).slice(0, 40).map(([k, v]) => { if (!PIECES.includes(k)) throw 0; return [k, int(v, 1, GEAR[k].steps.length - 1)]; });
    q.gone = r.gone.slice(0, 11).map(w => { if (!T.some(t => t.stars.some(p => full(p) === w))) throw 0; return w; }); q.clear = r.clear === true; q.star = S.offer && S.offer.who; q.gain = r.gain.slice(0, 24).map(([k, v]) => [int(k, 0, 23), int(v, 1, S.others[k])]);
    const l = S.log[S.log.length - 1], at = r => ladder(S, r).findIndex(x => x.me) + 1; return l && [i, q.us, q.them, q.how].every((v, k) => v === l[k]) && !!q.friendly === !!l[4] && q.money === S.money && q.pts <= S.pts && q.now === at() && q.was === at(q) && q.money - q.prize - q.gate - q.more - q.extra + q.trip + q.back + q.wages + q.paid + q.fine - q.owed >= 0 ? q : null;
  } catch (e) { return null; }
}

const step = (S, k) => GEAR[k].steps[S.gear[k]], coming = (S, k) => GEAR[k].steps[S.gear[k] + 1] || null, seats = S => GEAR.rink.seats[S.gear.rink], came = S => Math.round(seats(S) * S.fans);
// a man in the gear the team has
// (a star brings his own, and uses the team's only where that makes him better: half of his talent counts on top of it, so that he is still ahead of the others)
// badge: for people to read, and never for the engine: see seems
function geared(S, p, badge) { const q = Object.assign({}, p); for (const k of KINDS) { const G = GEAR[k]; if (!G.up || !!G.goalie !== (p.pos === 'G')) continue; const up = (badge && G.seems || G.up)[S.gear[k]]; for (const a of G.add || ['def']) q[a] = p.at ? Math.max(q[a], r3(BENCH + up + (p[a] - 1) / 2)) : r3(q[a] + up); } return q; }
const rated = (S, p) => raw(geared(S, p, true)); // what the badge of a man of the person's team says
// the eleven who play for the person: the originals, and the stars in the places of those who have made room (their id is his and 100)
// t: in a game of which league. In beer league that may be a guest, who came after a friendly: S.guest, as a star, but for nothing, and stay: for how many games more. Everywhere else, and without t, whoever has the place is in it
const men = (S, t) => { const g = t === 0 && S.guest; return g || S.stars && S.stars.length ? S.ros.map(p => g && g.at === p.id ? g : S.stars.find(q => q.at === p.id) || p) : S.ros; };
const full = p => p.first && !p.name.startsWith(p.first) ? p.first + ' ' + p.name : p.name, hired = (S, i, p) => !!S && S.stars.some(q => q.i === i && full(q) === full(p)); // full: as people say his name
const squadOf = (i, S) => { const t = foe(S, i); return S.stars && S.stars.length ? t.ros.map(p => { const k = t.stars.indexOf(p); return k >= 0 && hired(S, i, p) ? t.subs[k] : p; }) : t.ros; }; // team i without those who have left it for the person's
// how good a team is: its men in their gear, and what their coach makes of them. In beer league there is hardly any: a little less loose than a team on its first day, so that this one is as hard as it always was. The pros have pros
const mine = (S, t) => strong(men(S, t).map(p => geared(S, p))) + GEAR.coach.worth[S.gear.coach], led = i => i === LAST ? { slack: -0.8, worth: 0.024 } /* the best drilled there are, measured (test/climb-bot.js title) */ : TIER(i) ? { slack: 0, worth: 0 } : { slack: 0.8, worth: -0.053 }, theirs = (i, S) => strong(squadOf(i, S)) + led(i).worth, chance = (S, i, t = TIER(i)) => 1 / (1 + Math.exp((theirs(i, S) - mine(S, t)) * K)); // t: in which league, when it is not theirs: a friendly is one of beer league
const odds = (S, i, t = TIER(i)) => { const T = TIERS[t]; return 1 / (1 + Math.exp((theirs(i, S) - mine(S, t)) * T.slope - T.even)); }, hard = (S, i, t) => { const p = odds(S, i, t); return STEPS.findIndex(s => p >= s[1]); }; // chance is without the person: what people expect of the team
const sells = S => S.log.some(l => TIER(l[0]) && !l[4]); // has he ever played in the Liiga or the NHL, where people pay to get in: until then a larger rink brings nothing
const place = S => 1 + S.others.filter(p => p >= S.pts).length;
// r: a last game, as settle() gives it: the ladder as it was before that one
function ladder(S, r) { const less = i => r ? (r.gain.find(g => g[0] === i) || [0, 0])[1] : 0; return [...S.others.map((pts, i) => ({ i, name: teams(S)[i].name, short: teams(S)[i].short, pts: pts - less(i), tier: TIER(i) })), { i: -1, name: S.name, short: S.short, pts: S.pts - (r ? r.pts : 0), me: true }].sort((a, b) => b.pts - a.pts || (a.me ? 1 : 0) - (b.me ? 1 : 0) || b.i - a.i); }

// ---------- records ----------
// Wins, losses and overtime losses, those in a shootout with them, as [w, l, o]. A friendly is in nobody's. The person's come from the games played. Everybody's count from the first day of the career, when all have played nothing: the points the others
// begin with (began) come from no games. S.wins has what each of the 24 has won, and S.lost what they have lost, [l, o] each. wins(): what they had won in a career from before version 19, when every win brought points and nobody counted them
const LATER = 0.22; // how many of the games among the others go to overtime
const beat = l => l[1] > l[2], late = l => l[3] === 1 || l[3] === 2, began = i => { const T = TIERS[TIER(i)]; return T.from + T.step * (7 - (i & 7)); }, wins = (S, i) => Math.max(0, Math.floor((S.others[i] - began(i)) / TIERS[TIER(i)].rest));
function record(S, i) { if (i !== undefined) return [S.wins[i], ...S.lost[i]]; const r = [0, 0, 0]; for (const l of S.log) if (!l[4]) r[beat(l) ? 0 : late(l) ? 2 : 1]++; return r; }
// What they have lost when nobody has counted it from the first day on: in a career from before version 17, which had games from before it began in it. Every win was somebody's loss, so in each league there are as many as wins, but for the games against the person, which are known. They go to whoever
// has played the fewest games: so all eight have played about as many, and who stands higher has lost less. The dice are not those of the career
function losses(S) {
  const R = L.rng((S.seed ^ 0x6b43a9b5) >>> 0), A = S.others.map(() => [0, 0]), mine = [0, 0, 0]; for (const l of S.log) if (!l[4] && l[0] < LAST) { if (beat(l)) A[l[0]][late(l) ? 1 : 0]++; else mine[TIER(l[0])]++; }
  TIERS.forEach((T, t) => { const I = [0, 1, 2, 3, 4, 5, 6, 7].map(j => t * 8 + j), G = I.map(i => S.wins[i] + A[i][0] + A[i][1]); let n = I.reduce((n, i) => n + S.wins[i], 0) - mine[t]; const most = Math.max(1, Math.ceil(n / 4000)); /* one by one, but for a text somebody has pasted with points nobody ever gets: that must not take for ever */ while (n > 0) { const k = G.indexOf(Math.min(...G)), v = Math.min(n, most); n -= v; G[k] += v; A[I[k]][R() < LATER ? 1 : 0] += v; } }); return A.map(l => l.map(v => Math.min(v, 1e12))); /* no more than open() takes */
}
// ---------- what the others play ----------
// After every game of the person's the others play too, so that everybody has played as often. One game of each league is drawn by the dice of the career, and only that one brings points: they set how fast one climbs, and so how hard a career is. All others (level()) are there for wins, losses and goals alone
// S.round: the latest round, [a, b, goals of a, goals of b] of each game: those of beer league first, then the Liiga, then the NHL, in each the one with the points in front, and now and then one across the leagues, which counts for nothing. S.goals: [goals for, goals against] of each of the 24, without those, counted like the wins. All dice of this are its own: the points and whom one meets do not know of it
// How far a is ahead of b; and how a game between them ended that a has won: [his goals, those of b]. late: in overtime or a shootout, so by one
const lead = (a, b) => POWER(a) - POWER(b) + SCORES.apart * (TIER(a) - TIER(b)), poisson = (R, m) => { let n = 0, p = R(); const e = Math.exp(-m); while (p > e && n < 60) { n++; p *= R(); } return n; };
function score(a, b, late, R) {
  const F = SCORES, t = TIER(a), d = lead(a, b), far = t !== TIER(b); if (far && d < 0) { const n = Math.floor(R() * 3); return [n + 1, n]; } // a lucky win, with few goals
  let x = F.goals[t] * Math.exp((far ? F.far[0] : F.by) * d), y = F.goals[t] * Math.exp((far ? F.far[1] : -F.by) * d); if (!t && !late && R() < F.wild) { const open = R() < 0.5; x *= open ? F.open : F.rout[0]; y *= open ? F.open : F.rout[1]; }
  for (let k = 0; k < 200; k++) { const p = poisson(R, x), q = poisson(R, y); if (late ? p === q && (!t || far || p < F.most) : p > q && (!t || far || p <= F.most)) return [p + +late, q]; } return late ? [3, 2] : [3, 1];
}
// A game across the leagues, in some rounds, on top of their own: but not for who is playing the person (busy)
function across(R, busy) {
  const F = SCORES; if (R() >= F.often) return []; let u = R(); const [t, v] = F.pairs.find(p => (u -= p[2]) < 0) || F.pairs[0], one = t => { const I = [0, 1, 2, 3, 4, 5, 6, 7].map(j => t * 8 + j).filter(i => !busy.includes(i)); return I[Math.floor(R() * I.length)]; };
  const a = one(t), b = one(v), up = R() < 1 / (1 + Math.exp(-lead(a, b) * F.sure)), late = R() < LATER * (1 - Math.min(1, Math.abs(lead(a, b)) * 3)), [x, y] = up ? score(a, b, late, R) : score(b, a, late, R); return [R() < 0.5 ? [a, b, ...(up ? [x, y] : [y, x])] : [b, a, ...(up ? [y, x] : [x, y])]];
}
// The goals for and against when nobody has counted them from the first day on, as in losses(). The games against the person are known, and all the others are played once more, by who has won and lost as many: so in each league as many are scored as let in, but for the games against the person
function tally(S) {
  const R = L.rng((S.seed ^ 0x2b3e6c1f) >>> 0), D = S.others.map(() => [0, 0]), W = S.wins.slice(), O = S.lost.map(l => l.slice()); for (const l of S.log) if (!l[4] && l[0] < LAST) { const i = l[0]; D[i][0] += l[2]; D[i][1] += l[1]; if (!beat(l)) W[i]--; else O[i][late(l) ? 1 : 0]--; }
  for (let t = 0; t < 3; t++) {
    const I = [0, 1, 2, 3, 4, 5, 6, 7].map(j => t * 8 + j), left = i => W[i] + O[i][0] + O[i][1], first = A => A.reduce((a, b) => left(b) > left(a) ? b : a), most = Math.max(1, Math.ceil(I.reduce((n, i) => n + W[i], 0) / 4000)); // whoever has the most games left is next, so that nobody is left over to play himself; one by one, but for a text somebody has pasted, as in losses()
    for (;;) {
      const Q = I.filter(i => W[i] > 0), P = I.filter(i => O[i][0] + O[i][1] > 0); if (!Q.length || !P.length || Q.length === 1 && P.length === 1 && Q[0] === P[0]) break;
      const k = first([...Q, ...P]), win = W[k] > 0 && P.some(i => i !== k) && (!(O[k][0] + O[k][1] > 0 && Q.some(i => i !== k)) || R() * left(k) < W[k]), him = (win ? P : Q).filter(i => i !== k), j = him.length ? first(him) : -1; if (j < 0) break;
      const [a, b] = win ? [k, j] : [j, k], late = O[b][1] > 0 ? 1 : 0, n = Math.min(W[a], O[b][late], most), [x, y] = score(a, b, !!late, R); W[a] -= n; O[b][late] -= n; D[a][0] += x * n; D[a][1] += y * n; D[b][0] += y * n; D[b][1] += x * n;
    }
  }
  return D.map(g => g.map(v => Math.min(v, 1e12)));
}
// [goals for, goals against] of team i, or without i of the person's, whose are in the games played
const goals = (S, i) => i !== undefined ? S.goals[i].slice() : S.log.reduce((g, l) => l[4] ? g : [g[0] + l[1], g[1] + l[2]], [0, 0]);
// a round from a save: one game of each league or more, league by league, or nothing yet, and perhaps one across at the end
function rounds(A, list, int) {
  const n = [0, 0, 0]; let at = 0; const B = list(A).map((g, k) => { const [a, b, x, y] = list(g, 4), t = TIER(int(a, 0, 23)); int(b, 0, 23); if (a === b || int(x, 0, 99) === int(y, 0, 99)) throw 0; if (t !== TIER(b)) { if (k < A.length - 1) throw 0; } else { if (t < at || ++n[t] > ROUND) throw 0; at = t; } return [a, b, x, y]; });
  if (B.length && n.includes(0)) throw 0; return B;
}
// How many games of the person's count: as many as everybody else should have played
const turns = S => S.log.filter(l => !l[4]).length;
// Whoever of league t has played fewer than n games plays, those with the most to make up first, until at most one is left over, or there have been most of them: nothing here brings points. Who wins goes by how they stand on the ladder (FORM), so that who has won more stands higher as a rule. busy: he is playing the person. Returns the games, as in S.round
const ROUND = 8, FORM = 0.2; // no more games of a league in a round than that; and how much a place on the ladder decides, by what one is worth in points at the beginning
function level(S, t, n, R, most = Infinity, busy) {
  const out = [], big = Math.max(1, Math.ceil(n / 4000)); // one by one, but for a text somebody has pasted, as in losses()
  while (out.length < most) {
    const A = [0, 1, 2, 3, 4, 5, 6, 7].map(j => t * 8 + j).filter(i => i !== busy).map(i => ({ i, need: n - S.wins[i] - S.lost[i][0] - S.lost[i][1], u: R() })).filter(q => q.need > 0).sort((a, b) => b.need - a.need || a.u - b.u); if (A.length < 2) break;
    const a = A[0].i, b = A[1].i, v = Math.min(big, A[1].need), up = R() < 1 / (1 + Math.exp(clamp((S.others[b] - S.others[a]) / TIERS[t].step, -8, 8) * FORM)); out.push(played(S, a, b, up, R() < LATER, R, v));
  }
  return out;
}
// A game between two of a league is over, a against b: up: a has won. It counts v times. Returns it as in S.round
function played(S, a, b, up, late, R, v = 1) {
  const [w, l] = up ? [a, b] : [b, a], [x, y] = score(w, l, late, R); S.wins[w] += v; S.lost[l][late ? 1 : 0] += v; S.goals[w][0] += x * v; S.goals[w][1] += y * v; S.goals[l][0] += y * v; S.goals[l][1] += x * v; return up ? [a, b, x, y] : [a, b, y, x];
}
// Which of the latest results are worth seeing on the ladder, four at most: those of the league of whoever is next to be passed (or comes next, for who is on top), with fewer than three of them also others, and always the one across the leagues. Where there are too many, those of whoever stands nearest to the person
function latest(S) {
  const Q = ladder(S), me = Q.findIndex(x => x.me), t = Q[me ? me - 1 : 1].tier, far = g => Math.min(...g.slice(0, 2).map(i => Math.abs(Q.findIndex(x => x.i === i) - me))), over = S.round.filter(g => TIER(g[0]) !== TIER(g[1])), home = S.round.filter(g => !over.includes(g)), A = home.filter(g => TIER(g[0]) === t), near = A.slice().sort((a, b) => far(a) - far(b)).slice(0, 4 - over.length), B = A.filter(g => near.includes(g));
  return [...B, ...home.filter(g => !A.includes(g)).reverse().slice(0, Math.max(0, 3 - B.length)), ...over];
}
// What there is to say before the game that waits, or null: it can bring one to the top, or past somebody for certain, whatever the others do meanwhile; how it went the last time against them; or how many wins in a row. Another one from game to game
function says(S) {
  const g = S.game, T = TIERS[league(g)], O = S.others, sure = k => S.pts + T.pts > O[k] + (k === g.i ? 0 : TIERS[TIER(k)].rest), up = O.map((_, k) => k).filter(k => O[k] >= S.pts), A = []; if (g.title) return null;
  if (!g.friendly && up.length) { if (O.every((_, k) => sure(k))) return { k: 'top' }; const past = up.filter(sure).sort((a, b) => O[b] - O[a] || b - a)[0]; if (past !== undefined) A.push({ k: 'past', i: past }); }
  { const l = S.log.filter(l => l[0] === g.i).pop(); if (l) A.push({ k: 'last', us: l[1], them: l[2], left: l[3] === 3 }); } { let n = 0; for (const l of S.log.filter(l => !l[4]).reverse()) { if (!beat(l)) break; n++; } if (n > 2) A.push({ k: 'run', n }); }
  return A.length ? A[S.log.length % A.length] : null;
}

// ---------- who wants to play ----------
// One queue for each league: q the opponents in the order they ask, s how long each of them waits, n which one is asking now (q.length: booked up)
function draw(S) { S.slots = TIERS.map((T, t) => ({ q: mix(() => roll(S), [0, 1, 2, 3, 4, 5, 6, 7]).slice(0, T.draws).map(j => t * 8 + j), s: Array.from({ length: T.draws }, () => Math.round(T.stay[0] + (T.stay[1] - T.stay[0]) * roll(S))), n: 0 })); S.slots.forEach((q, t) => { q.b = q.q.map(i => bring(S, i)); }); places(S); }
// h: of each of them whether it is an away game (1) or one at home (0), and in beer league which of TIMES it begins at. Drawn with the queue, by how hard they are then, and kept with it: what is bought before one chooses turns no game round. The dice are not those of the career
function places(S) { const R = L.rng((S.seed ^ 0x510e527f) >>> 0), A = mix(R, TIMES.slice(0, -BAD).map((_, k) => k)); S.slots.forEach((q, t) => { q.h = q.q.map((i, k) => { const a = R(), b = R(); return t ? +(a >= PLACE.home[hard(S, i) ? 1 : 0]) : a < LATE ? TIMES.length - 1 - Math.floor(b * BAD) : A[k]; }); }); }
const away = (S, t) => t > 0 && !!S.slots[t].h[S.slots[t].n], starts = S => { const q = S.slots[0], v = called(S, 0); return TIMES[v ? (v.i * 5 + v.n * 3) % (TIMES.length - BAD) : q.h[q.n]] || ''; }; // whoever asks now in league t: is it at their place; and when that game in beer league begins
// what team i brings to play for, if anything; and what somebody who does it earns. The dice are thrown in any case, so that what comes later does not depend on it
function bring(S, i) {
  const t = TIER(i), T = TIERS[t], a = roll(S), k = Object.keys(TASKS)[Math.floor(roll(S) * Object.keys(TASKS).length)], c = roll(S), G = TASKS[k]; if (a >= TASK.often) return null;
  const at = Math.floor(c * 6), n = k === 'man' ? S.ros[at].id : G.n ? G.n[t] : 0, how = (k === 'man' && at > 2 ? G.late : G.how)[t] / 100, unit = [10, 100, 1000][t]; return { k, n, pay: Math.max(unit, Math.round(T.pay * Math.min(TASK.most, TASK.worth / how) * (1 + TASK.top * (3.5 - (i & 7)) / 3.5) / unit) * unit) };
}
const brings = (S, t) => { const q = S.slots[t]; return called(S, t) ? null : q.n < q.q.length ? q.b[q.n] : null; };
// f: { us, them, how, goals: [{ who, as }] of the person's men, first: they scored first, power: goals on the power play, one: from one-timers }, as it stands; so a shutout is met until the first goal against
const met = (q, f) => !!q && !!TASKS[q.k].met({ ...f, won: f.us > f.them }, q.n);
// can no longer be met, whatever happens. scored: somebody has. In overtime the ordinary time is over
const missed = (q, f, period, scored) => !!q && (q.k === 'first' && scored && !f.first || q.k === 'shutout' && f.them > 0 || q.k === 'regular' && period > 3);
// The friendly. S.visit: the last team of the NHL that came: i who, at behind how many others, s for how many seconds, n what it says, on: still to come, or there. After every game the dice say whether there is one, and they are not those of the career: whoever never sees one, or lets them go, has the career he would have had
const beaten = S => S.log.some(l => l[4] && l[1] > l[2]), called = (S, t) => !t && S.visit && S.visit.on && !S.guest /* a phone with an older version may have let a team come while he is here */ && S.visit.at === S.slots[0].n ? S.visit : null, league = g => g.friendly ? 0 : TIER(g.i);
function visit(S, gone /* the team that has just left with its guest: not that one again at once */) {
  const F = FRIENDLY, R = L.rng((S.seed ^ 0x6a09e667) >>> 0), was = S.visit, l = S.log[S.log.length - 1], dice = R(), A = [16, 17, 18, 19, 20, 21, 22, 23].filter(i => i !== gone && odds(S, i, 0) < F.most && !S.slots[2].q.slice(0, 2).includes(i)) /* nor the first two who call as one of the NHL meanwhile */, v = { i: A[Math.floor(R() * A.length)], at: Math.floor(R() * (F.at + 1)), s: Math.round(TIERS[0].stay[0] + (TIERS[0].stay[1] - TIERS[0].stay[0]) * R()), n: Math.floor(R() * (F.says - (was ? 1 : 0))), on: true }; if (was) { was.on = false; if (v.n >= was.n % F.says) v.n++; /* never the same words twice running */ }
  if (dice < F.often && A.length && S.log.length >= F.from && league({ i: l[0], friendly: l[4] }) === 0 && S.money < TIERS[2].trip && !S.log.some(l => TIER(l[0]) === 2 && !l[4]) && !beaten(S) && !S.guest && !(S.offer && S.offer.guest) /* one star of theirs at a time, and never against his own team */) S.visit = v; // somebody who can pay an NHL team to come is no underdog any more
}
const paid = S => S.log.some(l => l[0] === LAST);
const asks = (S, t) => { const q = S.slots[t], v = called(S, t); return v ? v.i : q.n < q.q.length ? q.q[q.n] : -1; }, price = (S, t) => t === 'title' ? paid(S) ? 0 : TIERS[2].trip : called(S, t) ? 0 : TIERS[t][away(S, t) ? 'way' : 'trip'], can = (S, t) => S.money >= price(S, t); // price: what has to be paid before the game with whoever asks now: their fee at home, one's own way to them; the title is played at home, and the All-Stars take their fee once and stay in town until they are beaten, or somebody poor with a small rink could pay for hopeless tries for ever. can: there is the money for it
const last = S => { for (let t = 2; t > 0; t--) if (can(S, t) && asks(S, t) >= 0) return t; return 0; }; // the hardest league in which he can pay for the one who asks: there is always a game in that one
// Whoever asks in league t gives up waiting. Returns false when he stays, as there would be no game left: the next one may cost more, at home where this one was away
const stays = (S, t) => { const q = S.slots[t], v = called(S, t); return v ? v.s : q.s[q.n] || 0; }; // for how many seconds whoever asks now waits
function leave(S, t) { const q = S.slots[t], v = called(S, t); if (v) { v.on = false; return true; } if (q.n >= q.q.length || q.n === q.q.length - 1 && t === last(S)) return false; q.n++; if (some(S)) return true; q.n--; return false; }
const some = S => TIERS.some((T, t) => can(S, t) && asks(S, t) >= 0); // is there a game he can pay for
// The money for the only game left has gone into something else: somebody in beer league has lost an opponent
function rescue(S) { if (some(S)) return false; S.slots[0].n = S.slots[0].q.length - 1; return true; }

// ---------- stars ----------
const wage = p => Math.round(STARS.pay * Math.exp((raw(p) - 1) * STARS.steep) / 100) * 100, bill = S => S.stars.reduce((s, p) => s + wage(p), 0), salary = (S, left) => Math.round(GEAR.coach.share[S.gear.coach] * clamp(left, 0, S.money)); // of the stars; and of the coach, by what the game leaves
const wanted = (S, i) => foe(S, i).stars.filter(p => !hired(S, i, p) && !(S.guest && S.guest.i === i && full(S.guest) === full(p))), asking = S => S.offer && wanted(S, S.offer.i).find(p => full(p) === S.offer.who) || null; // who of team i could still come; and who is waiting for an answer
// How strong the team is with star p in the place of the man in place at (an original's id), and the places he could have, the best first
const having = (S, p, at) => mine({ ros: S.ros, gear: S.gear, stars: [...S.stars.filter(q => q.at !== at), { ...p, at }] }), rooms = (S, p) => S.ros.filter(o => group(o) === group(p)).map(o => ({ at: o.id, now: having(S, p, o.id) })).sort((a, b) => b.now - a.now);
// After a win over team i one of its stars may want to join: only one who makes the team better, and nobody wants to wear pink
// guest: for how many games he comes, after a friendly; there: it was an away game. lost: that one was lost, but with a goal: by dice that are not the career's, and no goalie, as it was he who let it in
// Nobody of the All-Stars ever does, but the dice are thrown all the same
function ask(S, i, e, guest, there, lost) { const R = lost ? L.rng((S.seed ^ 0x5be0cd19) >>> 0) : () => roll(S); S.offer = null; const t = TIER(i), dice = R(), which = R(); if (S.debt || dice >= (lost ? FRIENDLY.liked : STARS.ask[t] + (t ? STARS.more * (1 - e) : 0) + (there ? STARS.away : 0))) return; const now = mine(S), A = wanted(S, i).filter(p => !(lost && p.pos === 'G') && rooms(S, p)[0].now > now + 0.004); if (A.length) S.offer = { i, who: full(A[Math.floor(which * A.length)]), ...(guest ? { guest } : {}) }; }
// He signs, and the man in place at makes room: an original, who goes back to his job, or another star, who goes home. His number is taken by nobody: the originals keep theirs for good
// A guest only borrows the place, for beer league: whoever has it keeps it, a star with his wages too
function sign(S, at) { const p = asking(S); if (!p || S.game || S.debt || !rooms(S, p).some(r => r.at === at)) return false; const { i, guest } = S.offer; join(S, i, p, at, guest); S.offer = null; return true; }
function join(S, i, p, at, guest) {
  const stars = S.stars.filter(q => q.at !== at), had = new Set([...S.ros, ...(guest ? S.stars : stars), ...(S.guest ? [S.guest] : [])].map(q => q.num)); let num = p.num; while (had.has(num)) num = num > 2 ? num - 1 : 98;
  const q = { id: at + 100, at, i, num, name: p.name, first: p.first || '', pos: p.pos, style: p.style, left: p.left, g: 0, a: 0, ...faced(p) }; for (const a of ATTR) q[a] = p[a]; if (guest) S.guest = { ...q, stay: guest }; else S.stars = [...stars, q];
}
const refuse = S => { if (!S.offer || S.game) return false; S.offer = null; return true; };
function release(S, at) { if (S.game || !S.stars.some(p => p.at === at)) return false; S.stars = S.stars.filter(p => p.at !== at); return true; } // and the original is back
// Buying them. Whom one has beaten follows from the games played, so nothing more is kept in the save, and careers that had begun have it too; and no dice are thrown, so whoever buys nobody has the career he would have had
// known: the teams of the NHL beaten in this career, strongest first; a friendly does not count. shut: why nobody can be bought now: a game waits, or somebody dear could be gone after the next one, as those who cannot be paid leave a team that owes money
const known = S => [16, 17, 18, 19, 20, 21, 22, 23].filter(i => S.log.some(l => l[0] === i && l[1] > l[2] && !l[4])), fetch = (S, p) => wage(p) * STARS.buy[S.rated] + STARS.fee[S.rated], shut = S => S.game ? 'game' : S.debt ? 'debt' : S.loan ? 'loan' : '';
// the three of team i, each with what he costs, and is: 'here' he plays for the person already, 'guest' in beer league only, 'asks' he waits for an answer and would come for nothing
const sale = (S, i) => teams(S)[i].stars.map(p => ({ i, p, price: fetch(S, p), is: hired(S, i, p) ? 'here' : S.guest && S.guest.i === i && full(S.guest) === full(p) ? 'guest' : asking(S) === p ? 'asks' : '' }));
// Star p of team i is bought, for the place at. The money is gone for good, also when he leaves
function hire(S, i, p, at) { const o = known(S).includes(i) && sale(S, i).find(o => o.p === p); if (!o || o.is || shut(S) || S.money < o.price || !rooms(S, p).some(r => r.at === at)) return false; S.money -= o.price; join(S, i, p, at); rescue(S); return true; }
// Payday. First the wages of the stars, then the share of the coach, then the loan shark, if this is the day. Returns { wages, paid: to him, took: [kind, step] of the gear he has taken instead, off: what he has forgotten, back: paid back to the sausage company, owed: what it has just lent, gone: who has left unpaid, clear: nothing is owed there any more }
// free: a friendly, which is not one of the games until a loan is due
function payday(S, earned, free) {
  const r = { back: 0, owed: 0, gone: [], clear: false, paid: 0, took: [], off: 0 }, pink = S.debt > 0; if (pink) { r.back = Math.min(S.debt, Math.round(earned * DEBT.share)); S.money -= r.back; S.debt = Math.max(0, S.debt - r.back - S.part); if (!S.debt) { S.part = 0; r.clear = true; } }
  if (pink || S.loan) while (bill(S) > S.money) { const p = S.stars.slice().sort((a, b) => wage(b) - wage(a))[0]; r.gone.push(full(p)); release(S, p.at); }
  r.wages = bill(S); if (r.wages > S.money) { S.debt = r.owed = r.wages - S.money; S.part = Math.ceil(S.debt / DEBT.parts); S.money = 0; } else S.money -= r.wages; const c = salary(S, earned - r.back - r.wages); S.money -= c; r.wages += c; if (S.loan && !free && !--S.loan.left) Object.assign(r, collect(S)); return r;
}

// ---------- the loan shark ----------
// He is a choice, and never there together with the sausage company: whoever is in pink gets nothing from him, and while something is owed to him nobody else lends: stars who cannot be paid go home at once
const cost = S => PIECES.reduce((s, k) => s + GEAR[k].steps.slice(1, S.gear[k] + 1).reduce((a, g) => a + g[1], 0), 0); // what the gear has cost that he could carry away: a rink is too heavy, and a coach walks by himself
const lends = S => S.debt || S.loan || S.game ? [] : LOAN.sums.filter((v, k) => !k || v <= cost(S) * LOAN.share).slice(-3).map(v => ({ now: v, back: Math.round(v * LOAN.back), games: LOAN.games }));
function borrow(S, v) { const o = lends(S).find(o => o.now === v); if (!o) return false; S.money += o.now; S.loan = { owe: o.back, left: o.games }; return true; }
function repay(S) { if (!S.loan || S.game || S.money < S.loan.owe) return false; S.money -= S.loan.owe; S.loan = null; rescue(S); return true; }
// The day has come: he takes the money, and if that is too little, used gear for it: each time the cheapest that will do, or else the dearest there is. Never more than most pieces: what is still missing then he forgets
function collect(S) {
  const r = { paid: Math.min(S.money, S.loan.owe), took: [] }; let rest = S.loan.owe - r.paid; S.money -= r.paid; S.loan = null;
  while (rest > 0 && r.took.length < LOAN.most) { const A = PIECES.filter(k => S.gear[k]).map(k => [k, S.gear[k], step(S, k)[1] * LOAN.used]).sort((a, b) => a[2] - b[2]); if (!A.length) break; const [k, n, worth] = A.find(a => a[2] >= rest) || A[A.length - 1]; S.gear[k]--; r.took.push([k, n]); rest -= worth; } r.off = Math.max(0, Math.round(rest)); return r;
}

// ---------- practice before a game ----------
// What can be practised before the next game: two of the drills, for one go. S.drill: of: those two, i: against whom, the last opponent but for a friendly (they are still there), or the first who called when there has been none, k: which one was taken, on: 0 offered, 1 begun, 2 over, met: the aim has been reached
// Asked for after every game that was played to its end, and at the beginning. The one just practised has a rest, but before the title the shootout does, whatever it was, as that game has none. The dice are not those of the career, so everything else in it comes as it would without this
function invite(S) {
  const d = S.drill, A = Object.keys(DRILLS), l = S.log.filter(l => l[3] < 3 && !l[4] /* a friendly is not of their league */).pop(), out = final(S) ? 'shootout' : d && d.on ? d.k : A[Math.floor(L.rng((S.seed ^ 0x2545f491) >>> 0)() * A.length)];
  S.drill = { of: A.filter(k => k !== out), i: l ? l[0] : S.slots[0].q[0], k: null, on: 0, met: false };
}
const fee = (k, i) => { const t = TIER(i), u = [10, 100, 1000][t]; return Math.max(u, Math.round(TIERS[t].pay * WARM / DRILLS[k].how / u) * u); }; // what it pays: by the league of the last game, not by whoever comes next
// what is offered now, or null: until it has been used, and not while a game waits. A game given up leaves it as it is, used or not
const warm = S => { const d = S.drill; return d && !d.on && !S.game ? { i: d.i, of: d.of.map(k => ({ k, pay: fee(k, d.i) })) } : null; };
const train = (S, k) => { if (!warm(S) || !S.drill.of.includes(k)) return false; S.drill.k = k; S.drill.on = 1; return true; }, reached = S => { if (S.drill && S.drill.on === 1) S.drill.met = true; }; // it begins: from here on it is used up; and its aim is reached, which nothing can undo
// it is over, to its end or left in the middle. Returns what it has paid
function trained(S) { const d = S.drill; if (!d || d.on !== 1) return 0; d.on = 2; const v = d.met ? fee(d.k, d.i) : 0; S.money += v; return v; }

// ---------- playing ----------
const final = S => !S.won && place(S) === 1; // on top of the ladder: the All-Stars play for the title, at home, for the fee of any NHL team
// The game is on: their fee, or the way to them, is paid. Closing the page does not undo it, the same game is there again. t: which league, or 'title'
function accept(S, t) { const title = t === 'title', v = !title && called(S, t), i = title ? LAST : asks(S, t); if (S.game || title && !final(S) || i < 0 || !can(S, t)) return false; const trip = price(S, t); S.money -= trip; S.game = { i, trip, title, task: title ? null : brings(S, t), ...(v ? { friendly: true } : !title && away(S, t) ? { away: true } : {}) }; if (v) v.on = false; return true; }
const period = S => TIERS[league(S.game)].period;
// What a humiliating loss to team i costs, the less the stronger they are; and whether a game was one: giving up always is, or whoever is far behind would walk off. A loss in overtime or a shootout never is (late: closed in the middle of one), nor one away (there): nobody at home has seen it
const shame = (S, i) => { const t = TIER(i), u = [10, 100, 1000][t]; return Math.round(TIERS[t].fine * chance(S, i) / u) * u; }, shamed = (i, us, them, how, late, there) => { const T = TIERS[TIER(i)]; return them > us && (how === 3 || !there && how !== 1 && how !== 2 && !late && (them - us >= T.down || T.blank && !us)); };
// How it stands, told at every goal, every new period and the end: for when the page is closed in the middle. how: null while it is open, or as in settle() when it
// is decided and only the result has not come up yet. A game that was being lost is not simply played again: in the third period or later it is lost, before that it
// starts over once. him: which ringer was there (a game from before there were any had none, whatever the dice say now). net: { sh, ga }, the shots on the person's goalie and the goals from them, as they stand. sofar() is asked when the game is opened, and says so with true if it settled the matter
const stands = (S, us, them, period, how, goals, met, gone, net) => { if (S.game) { const r = ringer(S); S.game.now = { us, them, period, how, goals, met: !!met, gone: !!gone, net: net || null, ...(r ? { him: r.who } : {}) }; } };
function sofar(S) { const g = S.game, n = g && g.now; if (!n) return false; delete g.now; const closed = (...a) => { g.him = n.him || 0; settle(S, ...a); return true; }; if (n.how !== null) return closed(n.us, n.them, n.how, n.goals, n.met, n.net); const over = () => { if (n.gone) g.task = null; /* missed is missed: closing the page is no second chance */ return false; }; if (n.them <= n.us) return over(); if (n.period > 3) g.late = true; if (n.period > 2 || g.again) return closed(n.us, n.them, 4, n.goals, false, n.net); g.again = 1; return over(); }
// A friendly pays only a win, once, and takes nothing: no points, no tickets, no fewer people, never a humiliation. Only wages are paid as after every game. A win over an NHL team does bring more of them
// Who has lost it but scored on them may be asked by a star all the same, unless he gave up or closed it while behind. Those dice are not the career's: whoever sends him away has the career he would have had, but for a friendly that would have come right then
// Tickets are sold at home, from the Liiga on, and they are the person's, won or lost: people pay to get in. Whoever gives up, or closes the game while behind, has to pay them back, or walking off would pay. more: what a big win brings on top. Away there are none, and who comes to the next game at home does not change, unless he gave up
// It is over. us, them: goals; how: 0 in regulation, 1 overtime, 2 shootout, 3 given up, 4 closed while behind. goals: [{ who, as }] of the person's men. did: the task has been met; it pays only in a game that was played to its end, won or lost. net: as in stands(). Returns what came of it, kept as S.last until the person has seen it. money: what there is after it, gain: [who, points] of the others
function settle(S, us, them, how, goals, did, net) {
  const { i, trip, title, task, late, him: here } = S.game /* him: as the page was closed with it, see sofar() */, free = !!S.game.friendly, there = !!S.game.away, t = league(S.game), T = TIERS[t], won = us > them, e = chance(S, i, t), crowd = came(S), was = place(S), prize = won ? free ? FRIENDLY.win : T.win : how > 2 || free ? 0 : T.lose, left = how > 2, gate = free || there || left ? 0 : crowd * T.seat, big = gate > 0 && us - them >= T.down, more = big ? Math.round(gate * PLACE.big) : 0, extra = task && did && !left ? task.pay : 0, who = here === undefined ? ringer(S) : here ? { who: here } : null, bad = !free && shamed(i, us, them, how, late, there), cost = bad ? shame(S, i) : 0, team = men(S, t), whose = task && task.k === 'man' && team.find(p => p.id % 100 === task.n), by = id => team.find(p => p.id === id), had = S.others.slice();
  for (const g of goals || []) { const p = by(g.who); if (p) p.g++; for (const a of g.as) { const q = by(a); if (q) q.a++; } }
  if (net) { const p = team.find(p => p.pos === 'G'); p.sh += net.sh; p.ga += net.ga; }
  const earned = prize + gate + more + extra; S.money += earned; if (there ? how === 3 : won || !free) S.fans = r3(clamp(S.fans + mood(won, e) + (big ? PLACE.glow : 0) - (left ? SULK : 0) - (bad ? HUSH * e : 0), FEW, 1)); if (!free) if (won) { S.pts += T.pts; if (i < LAST) S.lost[i][how === 1 || how === 2 ? 1 : 0]++; } else if (i < LAST) { S.others[i] += T.rest; S.wins[i]++; } if (!free && i < LAST) { S.goals[i][0] += them; S.goals[i][1] += us; } others(S, i, turns(S) + (free ? 0 : 1));
  S.log.push([i, us, them, how, ...(free ? [1] : who ? [0, who.who] : [])]); if (title && won) S.won = S.log.length; S.game = null; const pay = payday(S, earned, free), fine = Math.min(cost, S.money); S.money -= fine; draw(S); const bye = S.guest && !--S.guest.stay ? full(S.guest) : '', from = bye ? S.guest.i : -1, [a, b] = FRIENDLY.games; if (won || free && us && !left) ask(S, i, e, free ? a + Math.floor(L.rng((S.seed ^ 0x3c6ef372) >>> 0)() * (b - a + 1)) : 0, there, !won); else S.offer = null; if (bye) S.guest = null; /* only now, or he who leaves could be the one who asks */ if (!left) invite(S); visit(S, from);
  return S.last = { i, us, them, how, title: !!title, ...(free ? { friendly: true } : {}), ...(there ? { away: true } : {}), ...(bye ? { bye } : {}), trip, prize, gate, more, task: task || null, who: whose ? whose.name : '', extra, shame: bad, fine, crowd, next: came(S), was, now: place(S), pts: won && !free ? T.pts : 0, ...pay, star: S.offer && S.offer.who, money: S.money, gain: S.others.map((p, k) => [k, p - had[k]]).filter(g => g[1]) };
}
// Meanwhile the others play, whoever is not here (busy): a game in each league whose winner gets points, and as many more as it takes until everybody has played n
function others(S, busy, n) {
  S.round = []; for (let t = 0; t < 3; t++) {
    const [a, b] = mix(() => roll(S), [0, 1, 2, 3, 4, 5, 6, 7].map(j => t * 8 + j).filter(i => i !== busy)), p = 1 / (1 + Math.exp((POWER(b) - POWER(a)) * K)), up = roll(S) < p, late = L.rng((S.seed ^ 0x3b1f7c25) >>> 0)() < LATER /* in overtime or not: by dice of their own */;
    S.others[up ? a : b] += TIERS[t].rest; S.round.push(played(S, a, b, up, late, L.rng((S.seed ^ 0x71c94d2b) >>> 0)), ...level(S, t, n, L.rng((S.seed ^ 0x5cb0a9dc) >>> 0), ROUND - 1, busy));
  }
  S.round.push(...across(L.rng((S.seed ^ 0x18f2a6e9) >>> 0), [busy]));
}
function buy(S, k) { const n = GEAR[k] && coming(S, k); if (!n || S.money < n[1] || S.game) return false; S.money -= n[1]; if (k === 'rink') { const c = came(S); S.gear.rink++; S.fans = r3(clamp(c / seats(S) * MOVE, FEW, 1)); } else S.gear[k]++; rescue(S); return true; }
// Two men of the same kind trade places in the line-up. The first three, and the first two defencemen, are the first line and play the power plays
const group = p => p.pos === 'D' || p.pos === 'G' ? p.pos : 'F';
function swap(S, a, b) { a %= 100; b %= 100; /* a star has the place of an original */ const i = S.ros.findIndex(p => p.id === a), j = S.ros.findIndex(p => p.id === b); if (i < 0 || j < 0 || i === j || group(S.ros[i]) !== group(S.ros[j])) return false; [S.ros[i], S.ros[j]] = [S.ros[j], S.ros[i]]; return true; }

// ---------- what the match wants ----------
function def(name, short, K, R, slack, few) { const P = R.map(p => { const { job, at, i, first, sh, ga, stay, ...q } = p; return Object.assign({ ini: '', age: 25, g: 0, a: 0, chem: 0.5, own: 0, rough: 0 }, q); }); return { name, short, tac: 1, slack, kit: K, color: K.ui, dark: K.deep, trim: K.accent || K.trim, lines: few ? [P.slice(0, 3)] : [P.slice(0, 3), P.slice(3, 6)], pairs: few ? [P.slice(6, 8)] : [P.slice(6, 8), P.slice(8, 10)], goalie: P[10] }; }
// What the game looks like (js/3d): the person's rink, how full it is, how many people that is, and what gear each team wears: [sticks, skates, helmets, pads], as in GEAR. 3 is what the pros wear, and the season
const WEARS = [[1, 2, 1, 2], [3, 3, 3, 3], [3, 3, 3, 3]];
const wear = S => S.debt ? PINK : KITS[S.kit], own = K => ({ color: K.ui, dark: K.deep }), team = (S, t, there) => { const K = wear(S); return Object.assign(def(S.name, S.short, there ? L.white(K) : K, men(S, t).map(p => geared(S, p)), GEAR.coach.slack[S.gear.coach]), own(K), { mark: [S.mark, S.kit] }); }, other = (i, S, there, r = S.game && S.game.i === i ? ringer(S) : null, few = !!S.game && S.game.i === i && six(S)) => { const t = foe(S, i); return Object.assign(def(t.name, t.short, there ? t.kit : L.white(t.kit), r ? filled(t.ros, r.p, men(S, 0)) : squadOf(i, S), led(i).slack, few), own(t.kit)); }; // r: who fills in for them, few: only six of them have come, both in the game that waits. there: at their place. Visitors wear white, but the scoreboard has everybody's own colour, as in the season

// Away there is no rink in it, so the views draw the usual arena, with whoever is at home there: away says that the crowd is theirs
const scene = (S, i, there) => there ? { away: true, gear: [PIECES.map(k => S.gear[k]), WEARS[TIER(i)]] } : ({ rink: S.gear.rink, fill: S.fans, people: came(S), gear: [PIECES.map(k => S.gear[k]), WEARS[TIER(i)]] });
root.HockeyClimb = { scene, TIERS, GEAR, KINDS, KITS, MARKS, NAMED, CHAMPS, LAST, paid, ERAS, era, foe, POOL, OLD, pick, club, FEW, STEPS, odds, hard, create, open, net, saved, stands, sofar, three, teams, tier: TIER, raw, show, strong, geared, rated, mine, theirs, chance, sells, place, ladder, step, coming, seats, came, asks, away, starts, TIMES, PLACE, price, can, last, leave, rescue, final, accept, settle, buy, swap, group, team, other, STARS, DEBT, SAUSAGE, men, full, wage, bill, salary, led, asking, rooms, having, sign, known, shut, sale, hire, refuse, release, wear, squadOf, TASKS, TASK, brings, met, missed, period, shame, shamed, LOAN, SHARK, cost, lends, borrow, repay, DRILLS, WARM, warm, train, reached, trained, FRIENDLY, league, called, stays, record, says, goals, latest, turns, SCORES, score, RINGER, RINGERS, ringer, filled, SIX, six };
})(typeof window !== 'undefined' ? window : globalThis);
