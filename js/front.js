// The front page, a list of the ways to play, and the page of a quick game: the two clubs, how hard and how long. What the clubs are is in quick.js.
(function (root) {
'use strict';
const $ = id => document.getElementById(id), Look = root.HockeyLook, Q = root.HockeyQuick, esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const CROSS = '<button data-do="exit" class="x" aria-label="Back"><svg width="18" height="18" viewBox="0 0 18 18"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button>';

class Front {
  // o: store, reel, mine() the three letters of the person's own club, theme(club), screen(id), play() starts a quick game, anew() two others play behind the page
  constructor(o) {
    Object.assign(this, o, { side: 0, nhl: false }); const kept = o.store.get('quick', '').split(' '); this.kept = kept.length === 2 && kept[0] !== kept[1] && kept.every(Q.club) ? kept : null;
    $('quick-b').onclick = () => this.quick(); $('play').onclick = () => { this.keep(this.pair); this.play(); };
    document.querySelector('.duo-b').onclick = e => { const b = e.target.closest('button'); if (b) this.pick(+b.dataset.side); };
    $('pick').onclick = e => { const b = e.target.closest('[data-do]'); if (!b) return; const { do: k, v } = b.dataset; if (k === 'club') this.take(v); if (k === 'exit') this.quick(); if (k === 'way') { const was = Look.at($('pick').querySelector('.seg')); this.nhl = !!+v; this.list(); Look.slide($('pick').querySelector('.seg'), was); } };
  }
  // the clubs of a quick game, the person's first: those of last time, or his own against any other of the Liiga
  // Until some are kept, whose they are is asked again only at the front page: a save may arrive while the page of the quick game shows them
  get pair() { if (this.kept) return this.kept; if (this.guess) return this.guess; const a = this.mine(), L = Q.CLUBS.filter(c => !c.nhl && c.k !== a); this.dice = this.dice === undefined ? Math.floor(Math.random() * L.length) : this.dice; return this.guess = [a, L[this.dice].k]; }
  keep(P) { this.kept = P; this.store.set('quick', P.join(' ')); }
  // the two teams, and whose rink it is: of a quick game, or behind the front page of the third period that waits in ReelSeason
  match(quick) { let m = null; if (!quick && $('quick').hidden && $('pick').hidden) try { m = this.reel.match(); } catch (e) { /* a save that is damaged must not keep the whole game from opening */ } if (m) return m; const [a, b] = this.pair, home = Q.def(a); return { teams: [home, Q.def(b, true)], crest: home }; }

  // the front page: a red light when a third period waits, or was begun
  show() { this.guess = null; let on = false; try { on = this.reel.waiting; } catch (e) { setTimeout(() => { throw e; }); } $('lamp').toggleAttribute('hidden', !on); }

  quick() {
    const T = this.match(true).teams; this.theme(T[0]); [...document.querySelector('.duo-b').children].forEach((b, i) => { b.innerHTML = `${Look.sweater(T[i].kit, T[i])}<span>${esc(T[i].name)}</span>`; }); this.screen('quick');
  }
  // the clubs to choose from, for the person (side 0) or for the others
  pick(side) { this.side = side; this.nhl = Q.club(this.pair[side]).nhl; this.list(); this.screen('pick'); $('pick').scrollTop = 0; }
  list() {
    $('pick').innerHTML = `<header class="plain"><div><h2>${this.side ? 'Opponent' : 'Your club'}</h2></div>${CROSS}</header><main><div class="seg" role="group" aria-label="Which league">${['Liiga', 'NHL'].map((n, i) => `<button data-do="way" data-v="${i}" aria-pressed="${!!i === this.nhl}">${n}</button>`).join('')}</div>
<div class="clubs">${Q.CLUBS.filter(c => c.nhl === this.nhl).map(c => `<button data-do="club" data-v="${c.k}"${c.k === this.pair[this.side] ? ' class="on"' : ''}>${Look.sweater(c.kit, { name: c.name, short: c.k })}${esc(c.name)}</button>`).join('')}</div></main>`;
  }
  // whoever takes the club of the other side changes places with it: nobody meets himself
  take(k) { const P = this.pair.slice(), i = this.side, was = P.join(); if (P[1 - i] === k) P[1 - i] = P[i]; P[i] = k; this.keep(P); if (P.join() !== was) this.anew(); this.quick(); }
}
root.HockeyFront = Front;
})(window);
