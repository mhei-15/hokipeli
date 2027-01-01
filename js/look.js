// The look of the screens around the game: ice, painted lines, pucks and sweaters. The colours and buttons themselves are in the styles of index.html; here is
// what needs a hand: a club's sweater, the badge for a rating, a club's colours for text, and the black puck that slides to whatever is chosen. Nothing here ever holds up a tap.
(function (root) {
'use strict';
const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }, light = h => { const n = parseInt(h.slice(1), 16); return lin(n >> 16) * 0.2126 + lin(n >> 8 & 255) * 0.7152 + lin(n & 255) * 0.0722; };
const apart = (a, b) => { a = light(a); b = light(b); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }; // 4.5 and more can be read
// a club's colours for words: ground, text and stripe. Its sweater as it is, or the darker shade of it where the number could not be read
const flag = K => ({ body: apart(K.body, K.num) >= 4.5 ? K.body : K.ui, ink: K.num, trim: K.trim === K.ui ? K.accent || K.num : K.trim });
// put on the page: who 'club' is the person's own, 'foe' the other one
function wear(who, K) { const f = flag(K), s = root.document.documentElement.style; s.setProperty('--' + who, f.body); s.setProperty('--' + who + '-ink', f.ink); s.setProperty('--' + who + '2', f.trim); }

// A sweater on its hanger, in a club's colours, our own drawing. word: what is across the chest: a number, or whose it is, with name and short (and mark, for the person's own team) as in a match: then the logo the person has loaded for that club, or its crest (logos.js), or its three letters
const BODY = 'M36 8Q50 15 64 8L76 13Q84 17 87 26L98 62L83 68L77 48V90Q50 95 23 90V48L17 68L2 62L13 26Q16 17 24 13Z';
let ids = 0; const plain = s => String(s).replace(/[&<>"']/g, ''), logo = d => { const L = root.HockeyLogos, u = L && L.url(d); return u ? `<image href="${u}" x="27" y="29" width="46" height="42"/>` : ''; };
// The logos have come from their store while a page with sweaters was open already: they take the place of the letters there
function fresh() { for (const t of root.document.querySelectorAll('.sweater [data-club]')) { const m = t.dataset.mark, h = logo({ short: t.dataset.club, name: t.dataset.name, ...(m ? { mark: m.split('.').map(Number) } : {}) }); if (h) t.outerHTML = h; } }
function sweater(K, word) {
  const id = 'sw' + ++ids, Q = root.HockeyBody.seams(K), club = word && word.short ? word : null, w = plain(club ? club.short : word || ''), f1 = v => +v.toFixed(2);
  // the stripes of the hem lie from the bottom up, those of an arm across it, from the shoulder down; neighbours of one colour are one stripe, or a line would show between them
  const runs = A => A.reduce((L, c, i) => { const l = L[L.length - 1]; if (l && l.c === c) l.n++; else L.push({ c, i, n: 1 }); return L; }, []).filter(l => l.c !== K.body);
  const hem = runs(Q.hem).map(l => `<path d="M20 ${f1(85 - (l.i + l.n) * 2.8)}H80v${f1(l.n * 2.8)}H20z" fill="${l.c}"/>`).join(''), arm = runs(Q.arm).map(l => { const y = 45 + l.i * 2.5, h = l.n * 2.5; return `<path d="M-6 ${f1(y - 1.3)}L20 ${y + 7}v${h}L-6 ${f1(y - 1.3 + h)}zM106 ${f1(y - 1.3)}L80 ${y + 7}v${h}L106 ${f1(y - 1.3 + h)}z" fill="${l.c}"/>`; }).join('');
  return `<svg class="sweater" viewBox="0 0 100 97" aria-hidden="true"><clipPath id="${id}"><path d="${BODY}"/></clipPath><g clip-path="url(#${id})"><path d="M0 0H100V97H0z" fill="${K.body}"/>${Q.line === K.body ? '' : `<path d="M0 0H100V15.500Q76 29.500 50 29.500T0 15.500z" fill="${Q.line}"/>`}<path d="M0 0H100V13Q76 27 50 27T0 13z" fill="${Q.yoke}"/>${hem}${arm}<path d="M23 40V95H30Q26 66 23 40zM77 40V95H70Q74 66 77 40z" fill="#000" opacity=".13"/></g><path d="M36 8Q50 24 64 8L60 7Q50 16 40 7z" fill="${apart(Q.yoke, K.trim) > 1.25 ? K.trim : Q.name}"/><path d="M46 17L54 23M54 17L46 23" stroke="${apart(Q.yoke, '#ffffff') > 1.6 ? '#fff' : '#66727d'}" stroke-width="1.6"/>${logo(club) || (w ? `<text${club ? ` data-club="${w}" data-name="${plain(club.name)}"${club.mark === undefined ? '' : ` data-mark="${plain([club.mark, ...(Array.isArray(club.mark) ? [] : [club.kit])].join('.'))}"`}` : ''} x="50" y="60" text-anchor="middle" font-size="31" textLength="${w.length > 2 ? 42 : 28}" lengthAdjust="spacingAndGlyphs" fill="${K.num}"${apart(K.body, K.num) < 4.5 ? ` stroke="${K.deep}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"` : ''}>${w}</text>` : '')}<path d="${BODY}" fill="none" stroke="#0d1e38" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
}

// The badge for how good a team or a man is, in the career: the number, 1 to 99, or more for a team full of stars, on something he would wear for it. from: the lowest number that gets it. Beer league is cut out of cardboard, somebody on the way up has a patch of felt, the Liiga is mostly
// bronze, the NHL silver, and its best have the last. Each has a shape of its own too, so that nobody has to tell the colours apart; and none is green, yellow, orange, red or blue, which mean something else on these pages
const BADGES = [
  { from: 1, body: '#dcbd90', ink: '#2b1a0c', d: 'M6 8L39 5L40 35L24 40L4 37Z', edge: '#7d5a33', art: '<path d="M10 14V34M16 13V37M22 12V38M28 12V37M34 11V35" stroke="#b28f60" stroke-width="1" opacity=".55"/>', over: '<path d="M13 2L32 0L33 8L14 10Z" fill="#f4f1e6" stroke="#7d5a33" stroke-width=".8"/>' },
  { from: 30, body: '#4b5563', ink: '#ffffff', d: 'M22 3A19.500 19.500 0 1 1 21.900 3Z', edge: '#1b222c', art: '<circle cx="22" cy="22.500" r="16" fill="none" stroke="#e8edf2" stroke-width="1.500" stroke-dasharray="3.600 2.700"/>', over: '' },
  { from: 50, body: '#8a4a1e', ink: '#fff6e6', d: 'M4 5H40V23Q40 35 22 42Q4 35 4 23Z', edge: '#3d1d08', art: '<path d="M6.500 7.500H37.500V23Q37.500 33 22 39.300Q6.500 33 6.500 23Z" fill="none" stroke="#e2a26a" stroke-width="2.400"/>', over: '' },
  { from: 68, body: '#d5dde3', ink: '#0d1e38', d: 'M22 2L30 6L41 4Q38 13 40 22Q40 35 22 42Q4 35 4 22Q6 13 3 4L14 6Z', edge: '#33414f', art: '<path d="M22 4.500V42Q4 35 4 22Q6 13 3 4L14 6Z" fill="#eef3f6"/><path d="M22 5.200L29.700 9L37.500 7.500Q35.300 14 37 22Q37 32.500 22 38.800Q7 32.500 7 22Q8.700 14 6.500 7.500L14.300 9Z" fill="none" stroke="#8697a5" stroke-width="1.500"/>', over: '' },
  { from: 82, body: '#0b5560', ink: '#ffffff', d: 'M22 0L28 7L41 2L40 24Q39 35 22 43Q5 35 4 24L3 2L16 7Z', edge: '#04262c', art: '<path d="M22 3.800L27.400 10L38.300 5.800L37.500 24Q36.500 33 22 40Q7.500 33 6.500 24L5.700 5.800L16.600 10Z" fill="none" stroke="#c9f4f1" stroke-width="2.200" stroke-linejoin="round"/>', over: '<path d="M22 33.200L23.200 35.600L25.800 35.900L23.900 37.700L24.400 40.300L22 39L19.600 40.300L20.100 37.700L18.200 35.900L20.800 35.600Z" fill="#c9f4f1"/>' }
], grade = n => BADGES.reduce((g, b, k) => n >= b.from ? k : g, 0);
// more: a class for its size or place. It says 'rated 60' to whoever cannot see it
function badge(n, more) {
  const B = BADGES[grade(n)]; return `<svg class="badge${more ? ' ' + more : ''}" data-g="${grade(n)}" viewBox="0 0 44 44" role="img" aria-label="rated ${+n}"><path d="${B.d}" fill="${B.body}"/>${B.art}<path d="${B.d}" fill="none" stroke="${B.edge}" stroke-width="1.600" stroke-linejoin="round"/>${B.over}<text x="22" y="32" text-anchor="middle" font-size="${n > 99 ? 20 : 26}"${n > 99 ? ' dy="-2"' : ''} fill="${B.ink}">${+n}</text></svg>`;
}

// The puck slides from the last choice to this one. box: what holds the buttons, from: where it was, { x, w }, as at() gave it
const still = () => root.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches, chosen = box => box && box.querySelector('[aria-pressed=true]');
const at = box => { const b = chosen(box); return b && b.offsetWidth ? { x: b.offsetLeft, w: b.offsetWidth } : null; };
function slide(box, from) {
  const b = chosen(box), to = at(box); if (!from || !to || from.x === to.x || still() || !box.animate) return; for (const i of box.querySelectorAll('.puck')) i.remove();
  // a puck of its own for the way; the one under the choice is there again when it arrives
  const p = root.document.createElement('i'); p.className = 'puck'; p.style.cssText = `left:${to.x}px;width:${to.w}px;top:${b.offsetTop}px;height:${b.offsetHeight}px`; box.append(p); box.classList.add('sliding');
  p.animate([{ transform: `translateX(${from.x - to.x}px) scaleX(${from.w / to.w})` }, { transform: 'none' }], { duration: 190, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'forwards' }); setTimeout(() => { p.remove(); if (!box.querySelector('.puck')) box.classList.remove('sliding'); }, 200);
}
// The small '?' in the header of the career and the season, to How to play
const help = '<button data-do="help" class="q" aria-label="How to play">?</button>';
// How wide the longest word of a name is, in ems of the titles: the styles make the name smaller where it would be broken in the middle of a word
let pen;
function long(name) {
  pen = pen || root.document.createElement('canvas').getContext('2d'); pen.font = 'italic 900 100px ' + getComputedStyle(root.document.documentElement).getPropertyValue('--big');
  return +(Math.max(...String(name).split(' ').map(w => pen.measureText(w).width)) / 100 * 1.04).toFixed(2);
}
// A list of clubs in their order: what stands in front of and as the name in line k. With a logo for any of them the places, the pictures and the names stand below each other, also beside one that has none; without any it is plain text.
// clubs: anything HockeyLogos.of() knows them by
function places(clubs) { const P = clubs.map(d => root.HockeyLogos ? root.HockeyLogos.html(d) : ''), any = P.some(Boolean), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'); return { any, cell: (k, more = null) => { const n = esc(clubs[k].name); return any || more !== null ? `<span class="place"><i>${k + 1}</i>${any ? `<span>${P[k]}</span>` : ''}<span>${n}${more || ''}</span></span>` : `${k + 1} ${n}`; }, pic: k => any ? `<i>${P[k]}</i>` : '' }; }

// Nothing slides away from under a finger: a screen that is still coming in (rise and come in the styles) stands still from when a finger comes down on it until its tap has been counted. Before, the
// lower third of a button had moved on by then, and the tap went to whatever lies round it. Seen on slow phones, where the first picture of a screen stays for a while
const COMING = ['rise', 'come']; let held = [];
if (root.document) { addEventListener('pointerdown', e => { const s = e.target.closest && e.target.closest('.sheet,#inter,main'); if (s && s.getAnimations) for (const a of s.getAnimations({ subtree: true })) if (COMING.includes(a.animationName) && a.playState === 'running') { a.pause(); held.push(a); } }, true); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (held.length) setTimeout(() => { for (const a of held.splice(0)) if (a.playState === 'paused') a.play(); }, 100); }, true); }

root.HockeyLook = { flag, wear, sweater, fresh, places, BADGES, grade, badge, slide, at, apart, help, long };
})(window);
