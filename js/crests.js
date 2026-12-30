// Crests of our own: one for each of the 16 teams of beer league, a small joke on its name, and six for the person's own team of the career, in the colours of its sweater. They stand where a logo the person has loaded would (logos.js asks for
// them there), and only while at least one real club has such a logo. All of them are drawn here by hand, after no club and no company. Each is a list of shapes on a sheet of about 100 by 100, from the back to the front, so the same drawing makes a picture
// for the page (url) and one for ice and sweaters (img), at once and without waiting for anything
(function (root) {
'use strict';
// A shape: [path, colour] or [path, colour of its line, how wide that is, dashes]. K: the club's own kit, at home
const o = (x, y, r, q = r) => `M${x - r} ${y}a${r} ${q} 0 1 0 ${2 * r} 0a${r} ${q} 0 1 0 ${-2 * r} 0z`, W = '#ffffff', INK = '#0d1e38';
const box = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;

// a star or a cog: n points round (x, y), r to their tips and q to the notches between them
const star = (x, y, n, r, q, by = 0) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = (i / n + by) * Math.PI, d = i % 2 ? q : r; return `${(x + Math.sin(a) * d).toFixed(1)} ${(y - Math.cos(a) * d).toFixed(1)}`; }).join('L') + 'z';
const STEEL = '#9fb0bb', SKIN = '#f3c9a0', GOLD = '#f6c12f', BLACK = '#1b1e24';

// ---------- beer league, by the three letters ----------
const BEER = {
  // Jyskän Parsijat, those who darn socks: a sock with a patch, and the needle still in it
  PAR: { draw: K => [['M32 4H68V46Q70 54 82 60Q100 70 92 86Q84 98 66 92L38 74Q30 68 32 56z', K.body], ['M32 4H68V20H32z', K.trim], ['M66 92L82 60Q100 70 92 86Q84 98 66 92z', K.trim], ['M40 42L64 48L58 72L35 63z', '#e0913a'], ['M42 48l-4 11M50 46l-4 20M58 49l-5 19M39 52l22 5M37 60l22 7', K.dark, 2.8], ['M10 66Q-4 78 8 86T20 100', '#c8322b', 5], ['M8 68L56 22', '#7d8f9b', 6], ['M11 65L17 59.500', W, 2.4]] },
  // Sunnuntain Sankarit, the heroes of Sunday: the sun, in the mask of a hero
  SAN: { draw: K => [[star(50, 50, 12, 50, 35), '#f39b2d'], [o(50, 50, 34), K.trim], ['M14 40Q32 32 50 42Q68 32 86 40Q86 62 68 62Q56 62 50 53Q44 62 32 62Q14 62 14 40z', K.body], ['M25 46Q35 42 43 50Q34 58 25 46zM75 46Q65 42 57 50Q66 58 75 46z', W], ['M36 69Q50 79 64 69', K.dark, 5]] },
  // HC Kolmas Puoliaika, the third half, played in the bar: a glass of beer, with a III on it
  KOL: { draw: K => [['M70 38H86Q96 38 96 50V62Q96 76 82 76H70', K.dark, 9], ['M14 26H74V90Q74 98 66 98H22Q14 98 14 90z', '#eda42a'], ['M28 46V84M44 46V84M60 46V84', K.body, 9], ['M10 34Q2 18 18 14Q22 0 38 6Q52 -4 62 8Q82 6 80 24Q80 36 70 34Q64 42 56 34Q46 42 38 34Q32 46 24 36Q16 42 10 34z', '#fffaf0']] },
  // Polvituki -82, the knee brace: a knee in one
  P82: { draw: K => [['M6 14L62 30L44 84', SKIN, 25], ['M44 72L40 90H72', SKIN, 19], ['M41 81L39 91H74', K.dark, 17], ['M34 22L62 30L53 57', K.body, 33], ['M28 36L36 7M40 52L68 61', K.trim, 7], [o(62, 33, 11.5), K.trim], [o(62, 33, 7), SKIN]] },
  // Saunan Lämmittäjät, those who heat the sauna: the stove, with its stones and the fire
  'LÄM': { draw: K => [['M30 26q-9 -8 0 -15q7 -6 1 -11M68 26q-9 -8 0 -15q7 -6 1 -11', '#9fb4c0', 6.5], [o(28, 34, 11), '#7f8a93'], [o(72, 34, 11), '#7f8a93'], [o(50, 31, 13), '#a4afb7'], ['M14 38H86L82 90H18z', '#262b31'], ['M10 36H90V46H10z', '#4b535c'], [box(28, 53, 44, 30, 4), K.body], ['M50 53Q66 66 61 83H39Q33 70 43 63Q44 69 48 69Q53 63 50 53z', K.trim], ['M24 90V98M76 90V98', '#262b31', 8]] },
  // Takapenkin Tähdet, the stars of the back bench: a star that has fallen asleep on it
  'TÄH': { draw: K => [['M4 60H96V74H4z', K.dark], ['M16 78V96M84 78V96', K.dark, 9], [star(50, 48, 5, 48, 23), GOLD], ['M34 43Q39 49 44 43M56 43Q61 49 66 43', INK, 4.5], [o(50, 56, 4.5, 5.5), INK], ['M4 74H96V84H4z', K.body], ['M36 66L30 88M64 66L70 88', GOLD, 13]] },
  // Nakkikioski United, the hot dog stand: a hot dog, with mustard
  NAK: { turn: -24, draw: K => [[box(8, 26, 84, 50, 24), '#d8934a'], [box(0, 32, 100, 28, 14), '#8f2415'], [box(3, 34, 94, 18, 9), K.body], ['M8 52Q50 62 92 52Q94 80 68 80H32Q6 80 8 52z', '#f0bd74'], ['M12 45l10 -8l10 11l11 -11l11 11l11 -11l11 11l11 -9', K.trim, 7]] },
  // HC Keski-ikä, middle age: no hair on top, a moustache, and glasses to read with
  'IKÄ': { draw: K => [[o(12, 52, 9, 11), '#e3ac7c'], [o(88, 52, 9, 11), '#e3ac7c'], ['M14 48Q14 4 50 4Q86 4 86 48Q86 96 50 96Q14 96 14 48z', SKIN], ['M14 60Q6 40 16 26Q24 32 22 58zM86 60Q94 40 84 26Q76 32 78 58z', K.body], ['M24 47H46V55Q46 63 35 63Q24 63 24 55zM54 47H76V55Q76 63 65 63Q54 63 54 55z', W], ['M24 47H76M24 47V55Q24 63 35 63Q46 63 46 55V47M54 47V55Q54 63 65 63Q76 63 76 55V47', INK, 4.5], ['M50 68Q42 62 32 70Q26 76 20 74Q26 88 42 84Q48 82 50 78Q52 82 58 84Q74 88 80 74Q74 76 68 70Q58 62 50 68z', K.body], ['M36 16Q50 10 58 14', '#fff3e4', 5]] },
  // Perjantain Pettymys, the letdown of Friday: a party hat, and no party
  PET: { draw: K => [[o(50, 64, 35), '#8877c9'], ['M50 -2L74 38Q50 48 26 38z', K.trim], ['M40 14L62 18M32 28L70 32', K.body, 5.5], [o(50, 0, 7), W], ['M26 58L42 51M74 58L58 51', K.dark, 5], [o(36, 67, 5), K.dark], [o(64, 67, 5), K.dark], ['M37 88Q50 75 63 88', K.dark, 5.5], ['M70 71Q80 83 70 87Q60 83 70 71z', '#bfe6fb']] },
  // Luistimet Hukassa, the skates are lost: where one should be
  HUK: { draw: K => { const S = 'M24 4H62V24Q64 34 80 40Q96 46 96 68H16Q26 40 24 4z'; return [[S, W], ['M30 68V80M78 68V80', STEEL, 8], ['M10 83H88Q98 83 99 74', STEEL, 9], [S, K.body, 6.5, [12, 9.5]], ['M41 27Q42 17 52 18Q62 20 60 30Q58 37 53 40V45', K.body, 8], [o(53, 58, 5.2), K.body]]; } },
  // HC Kotona Yhdeltä, home by one: a house, and it is one o'clock
  KOT: { draw: K => [['M70 10H84V36H70z', K.dark], ['M14 44H86V96H14z', K.trim], ['M2 50L50 6L98 50', K.body, 11], ['M50 8L92 46H8z', K.body], [o(50, 62, 27), K.dark], [o(50, 62, 21), W], ['M50 62V46M50 62L56 51.500', K.dark, 5], [o(50, 62, 4), K.dark]] },
  // Myöhästyneet -79, those who came late: a snail
  M79: { draw: K => [['M6 88Q6 78 22 80L62 76Q74 70 74 52Q74 38 86 38Q98 40 96 56Q94 88 66 92H12Q6 92 6 88z', '#e3c65a'], ['M80 42L74 24M90 42L96 24', '#e3c65a', 5], [o(74, 23, 4.5), K.dark], [o(96, 23, 4.5), K.dark], [o(38, 50, 33), K.body], ['M38 50Q38 42 46 44Q56 50 48 60Q34 68 25 56Q18 38 36 29Q58 26 62 48', K.trim, 6], ['M82 60Q88 63 91 58', K.dark, 3.5]] },
  // HC Selkäsärky, backache: somebody who cannot get up again, on his stick
  SEL: { draw: K => [['M66 48L58 72L64 95M66 48L79 70L82 95', K.dark, 11], ['M30 42Q48 28 66 48', K.body, 19], [o(18, 43, 13), SKIN], ['M6 36Q9 27 20 29Q30 31 30 41Q18 32 6 36z', '#e9e4da'], ['M34 46L28 68', K.dark, 9], ['M32 60L22 90L8 95', '#c98d4b', 6], ['M86 -4L58 16L70 21L60 40L90 15L77 11z', GOLD]] },
  // Varikon Väsyneet, the weary of the bus depot: a bus that can hardly keep its eyes open
  'VÄS': { draw: K => [['M16 84V96H32V84M68 84V96H84V84', BLACK, 5], ['M16 84V96H32V84M68 84V96H84V84', BLACK], [box(8, 6, 84, 82, 14), K.trim], ['M2 32V50M98 32V50', K.body, 7], [box(16, 22, 68, 32, 6), '#e9f3f8'], [o(36, 44, 8), INK], [o(64, 44, 8), INK], ['M16 28Q16 22 22 22H78Q84 22 84 28V45L58 38H42L16 45z', '#d9822b'], [box(28, 10, 44, 8, 3), K.body], [o(20, 68, 7), '#fff6c9'], [o(80, 68, 7), '#fff6c9'], [o(50, 70, 13, 11), K.dark], ['M12 80H34M66 80H88', K.body, 5]] },
  // Kylmä Suihku, the cold shower: so cold that it has frozen
  SUI: { draw: K => [['M92 96V22Q92 6 76 6H56Q40 6 40 20', '#7d8f9b', 10], ['M40 16Q68 18 74 42H6Q12 18 40 16z', K.body], ['M2 40H78V49H2z', K.dark], ['M6 51H19L12.500 74zM20 51H34L27 98zM35 51H47L41 70zM48 51H62L55 88zM63 51H75L69 68z', '#7fd0f2'], ['M18 34Q23 26 32 25', W, 5]] },
  // Grillijonon Kunkut, the kings of the queue at the grill: a hamburger with a crown
  KUN: { draw: K => [['M8 82H92Q92 98 76 98H24Q8 98 8 82z', '#d98b3a'], ['M4 72H96V84H4z', '#5a2c14'], ['M6 64H94L84 72L74 82L64 72H6z', GOLD], ['M2 60Q10 70 18 62Q26 70 34 62Q42 70 50 62Q58 70 66 62Q74 70 82 62Q90 70 98 60V56H2z', '#6aa52e'], ['M8 57Q8 30 50 30Q92 30 92 57z', '#eba04b'], [o(28, 45, 3.2, 2.4) + o(72, 45, 3.2, 2.4) + o(50, 43, 3.2, 2.4), '#fff3d6'], ['M26 35L22 6L37 18L50 0L63 18L78 6L74 35Q50 41 26 35z', GOLD], [o(50, 25, 4.5), K.body], [o(35, 27, 3.5) + o(65, 27, 3.5), K.body]] }
};
// ---------- one's own team: six that go with any name ----------
const OWN = [
  // two sticks and a puck, on a shield
  { draw: K => [['M4 6Q28 12 50 2Q72 12 96 6V46Q94 82 50 100Q6 82 4 46z', K.trim], ['M12 14.500Q32 18 50 10.500Q68 18 88 14.500V46Q86 74 50 91Q14 74 12 46z', K.body], ['M27 23L61 61H76M73 23L39 61H24', W, 8.5], [o(50, 77, 12, 6.5), INK], [o(50, 73.5, 12, 6), '#2b3a55']] },
  // an owl, sitting on a stick
  { draw: K => [['M16 6Q34 14 50 14Q66 14 84 6Q88 22 84 34Q92 78 50 90Q8 78 16 34Q12 22 16 6z', K.body], ['M50 44Q74 54 68 78Q50 90 32 78Q26 54 50 44z', K.trim], ['M40 62l5 5l5 -5l5 5l5 -5M42 74l4 4l4 -4l4 4l4 -4', K.body, 3.6], [o(33, 34, 17), W], [o(67, 34, 17), W], [o(35, 35, 9), INK], [o(65, 35, 9), INK], [o(38, 31, 3), W], [o(68, 31, 3), W], ['M43 42H57L50 56z', '#f39b2d'], ['M12 92H88L98 80', '#b9793a', 8.5], ['M36 86V92M44 86V92M56 86V92M64 86V92', '#f39b2d', 5]] },
  // a pike, more teeth than sense
  { turn: -14, draw: K => [['M26 52L-4 26Q8 52 -4 80z', K.dark], ['M44 32L34 12Q56 14 62 32zM44 72L36 90Q56 88 60 72z', K.dark], ['M14 53Q36 24 68 32L108 42L78 54L106 68Q72 80 48 76Q28 72 14 53z', K.body], ['M20 56Q44 72 82 66L106 68Q72 80 48 76Q28 72 20 56z', K.trim], ['M104 43L98 55L93 46L87 57L82 50zM101 66L96 55L91 64L86 55L81 61z', W], [o(66, 43, 6.5), W], [o(67, 43, 3.6), INK], ['M32 47h5M42 42h5M46 54h5M56 59h5', K.trim, 6]] },
  // a hedgehog
  { draw: K => [[star(42, 46, 13, 46, 33, 0.04), K.dark], [star(44, 50, 11, 37, 26, 0.02), K.body], ['M46 44Q62 30 76 48L99 62Q100 72 88 74Q82 90 56 90H34Q30 76 40 66Q38 54 46 44z', SKIN], [o(98, 63, 6), INK], [o(73, 57, 4.6), INK], [o(55, 45, 7.5), '#e3ac7c'], ['M80 76Q86 78 90 74', INK, 3.4], ['M38 92H50M64 92H76', '#b9793a', 9]] },
  // a skull with a helmet, over crossed sticks
  { draw: K => [['M2 20L78 90L97 85M98 20L22 90L3 85', K.trim, 9.5], ['M18 44Q18 12 50 12Q82 12 82 44Q82 58 72 64V80Q50 88 28 80V64Q18 58 18 44z', '#f5f3ea'], ['M14 40Q12 0 50 0Q88 0 86 40Q50 26 14 40z', K.body], ['M42 2V30M58 2V30', K.trim, 5], [o(35, 50, 9.5, 10), INK], [o(65, 50, 9.5, 10), INK], ['M50 57L56 67H44z', INK], ['M40 74V81M50 74V83M60 74V81', INK, 4]] },
  // the mask of a goalie
  { draw: K => [['M50 0Q90 0 90 44Q90 62 78 78Q68 100 50 100Q32 100 22 78Q10 62 10 44Q10 0 50 0z', K.body], ['M50 0L62 24H38zM14 26L34 30L12 46zM86 26L66 30L88 46z', K.trim], ['M24 38Q50 26 76 38Q80 58 66 74Q50 82 34 74Q20 58 24 38z', '#152033'], ['M24 44Q50 34 76 44M24 58Q50 52 76 58M32 72Q50 66 68 72M38 34V75M50 32V78M62 34V75', '#e6edf2', 4.2], ['M40 90H60', K.trim, 6]] }
];

// ---------- making a picture of one ----------
const SIZE = 384, WHITE = 8, LINE = 6; // as in logos.js: how large, and its edge as on a sticker: white, and a thin dark line round that
const turn = c => (c.turn || 0) * Math.PI / 180;
// all the shapes of it, once for the dark line, once for the white edge and once as they are. more: how much wider than themselves
const passes = k => [[(WHITE + LINE) * 2 / k, INK], [WHITE * 2 / k, W], [0, null]];
function paint(g, L, k, edge) {
  g.lineJoin = g.lineCap = 'round'; for (const [more, col] of edge ? passes(k) : [[0, null]]) for (const [d, ink, line, dash] of L) {
    const p = new root.Path2D(d); if (!line) { g.fillStyle = col || ink; g.fill(p); if (!more) continue; } g.strokeStyle = col || ink; g.lineWidth = (line || 0) + more; g.setLineDash(!more && dash || []); g.stroke(p); }
}
const sheet = (w, h) => { const c = root.document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
// how far one reaches: [left, top, width, height], from the middle of its sheet, and r, the circle round the middle of that. Looked up on a small picture of it
function reach(c, L) {
  const N = 180, k = 1.2, s = sheet(N, N), g = s.getContext('2d', { willReadFrequently: true }); g.translate(N / 2, N / 2); g.scale(k, k); g.rotate(turn(c)); g.translate(-50, -50); paint(g, L, k, false); const D = g.getImageData(0, 0, N, N).data, at = f => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (D[(y * N + x) * 4 + 3] > 40) f(x, y); };
  let a = N, b = N, q = 0, e = 0; at((x, y) => { a = Math.min(a, x); b = Math.min(b, y); q = Math.max(q, x + 1); e = Math.max(e, y + 1); }); let r = 0; const mx = (a + q) / 2, my = (b + e) / 2; at((x, y) => { r = Math.max(r, Math.hypot(x + 0.5 - mx, y + 0.5 - my)); }); s.width = s.height = 0; return { x: (a - N / 2) / k, y: (b - N / 2) / k, w: (q - a) / k, h: (e - b) / k, r: r / k };
}
// what logos.js hands out: a: how large the picture is, and the circle it fits into, for centre ice; url for a page, img to be painted. n: another number for each, for whoever has to paint again
let count = 0;
function make(c, K) {
  const L = c.draw(K), pad = WHITE + LINE, R = reach(c, L), k = (SIZE - 2 * pad) / Math.max(R.w, R.h), w = Math.ceil(R.w * k + 2 * pad), h = Math.ceil(R.h * k + 2 * pad), x = pad - R.x * k, y = pad - R.y * k; let url, img;
  return { n: 'c' + ++count, a: { w, h, r: R.r * k + pad }, get url() { return url = url || 'data:image/svg+xml,' + encodeURIComponent(svg(c, L, k, w, h, x, y)); },
    get img() { if (img) return img; img = sheet(w, h); const g = img.getContext('2d'); g.translate(x, y); g.scale(k, k); g.rotate(turn(c)); g.translate(-50, -50); paint(g, L, k, true); return img; } };
}
function svg(c, L, k, w, h, x, y) {
  const S = passes(k).map(([more, col]) => L.map(([d, ink, line, dash]) => `<path d="${d}" fill="${line ? 'none' : col || ink}"${line || more ? ` stroke="${col || ink}" stroke-width="${+((line || 0) + more).toFixed(2)}"${!more && dash ? ` stroke-dasharray="${dash}"` : ''}` : ''}/>`).join('')).join(''), f = v => +v.toFixed(3);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g transform="translate(${f(x)} ${f(y)}) scale(${f(k)}) rotate(${c.turn || 0}) translate(-50 -50)" stroke-linejoin="round" stroke-linecap="round">${S}</g></svg>`;
}
const had = new Map(), once = (k, c, K) => { if (!had.has(k)) had.set(k, make(c, K)); return had.get(k); };
root.HockeyCrests = {
  BEER, OWN,
  beer: (short, K) => Object.hasOwn(BEER, short) ? once(short, BEER[short], K) : null,
  // number i of the six, in the colours of sweater number j
  own: (i, j) => { const K = root.HockeyClimb.KITS[j]; return OWN[i] && K ? once(i + '.' + j, OWN[i], K) : null; }
};
})(typeof window !== 'undefined' ? window : globalThis);
