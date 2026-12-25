// The look of the screens around the game: ice, painted lines, pucks and sweaters. The colours and buttons themselves are in the styles of index.html; here is
// what needs a hand: a club's sweater, its colours for text, and the black puck that slides to whatever is chosen. Nothing here ever holds up a tap.
(function (root) {
'use strict';
const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }, light = h => { const n = parseInt(h.slice(1), 16); return lin(n >> 16) * 0.2126 + lin(n >> 8 & 255) * 0.7152 + lin(n & 255) * 0.0722; };
const apart = (a, b) => { a = light(a); b = light(b); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }; // 4.5 and more can be read
// a club's colours for words: ground, text and stripe. Its sweater as it is, or the darker shade of it where the number could not be read
const flag = K => ({ body: apart(K.body, K.num) >= 4.5 ? K.body : K.ui, ink: K.num, trim: K.trim });
// put on the page: who 'club' is the person's own, 'foe' the other one
function wear(who, K) { const f = flag(K), s = root.document.documentElement.style; s.setProperty('--' + who, f.body); s.setProperty('--' + who + '-ink', f.ink); s.setProperty('--' + who + '2', f.trim); }

// A sweater on its hanger, in a club's colours, with three letters across the chest. Our own drawing, no club's mark
const BODY = 'M36 8Q50 15 64 8L76 13Q84 17 87 26L98 62L83 68L77 48V90Q50 95 23 90V48L17 68L2 62L13 26Q16 17 24 13Z';
let ids = 0;
function sweater(K, word) {
  const id = 'sw' + ++ids, two = apart(K.trim, K.body) > 1.25 ? K.trim : K.num, w = String(word || '').replace(/[&<>"']/g, '');
  return `<svg class="sweater" viewBox="0 0 100 97" aria-hidden="true"><clipPath id="${id}"><path d="${BODY}"/></clipPath><g clip-path="url(#${id})"><path d="M0 0H100V97H0z" fill="${K.body}"/><path d="M0 0H100V13Q76 27 50 27T0 13z" fill="${K.dark}"/><path d="M20 72H80V84H20z" fill="${two}"/><path d="M20 76H80V80H20z" fill="${K.body}"/><path d="M-2 47L20 54L17 63L-5 56zM102 47L80 54L83 63L105 56z" fill="${two}"/><path d="M23 40V95H30Q26 66 23 40zM77 40V95H70Q74 66 77 40z" fill="#000" opacity=".13"/></g><path d="M36 8Q50 24 64 8L60 7Q50 16 40 7z" fill="${two}"/><path d="M46 17L54 23M54 17L46 23" stroke="#fff" stroke-width="1.6"/>${w ? `<text x="50" y="60" text-anchor="middle" font-size="31" textLength="${w.length > 2 ? 42 : 28}" lengthAdjust="spacingAndGlyphs" fill="${K.num}"${apart(K.body, K.num) < 4.5 ? ` stroke="${K.deep}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"` : ''}>${w}</text>` : ''}<path d="${BODY}" fill="none" stroke="#0d1e38" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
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
root.HockeyLook = { flag, wear, sweater, slide, at, apart };
})(window);
