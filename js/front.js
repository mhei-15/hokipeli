// The front page: what to play next. A puck in a groove chooses between ReelSeason, the career and a quick game, and under it is the next game of that, ready to
// start with one tap. What there is to show and what the button does ReelSeason and the career say themselves (front() in reel-ui.js and climb-ui.js); here is only
// which of them is up, and the settings, which lie in the same place so that nothing moves.
(function (root) {
'use strict';
const $ = id => document.getElementById(id), Look = root.HockeyLook, CALM = 450; // ms in which a career's button does nothing yet after it has changed: a tap that was meant for what was there before must not pay for a trip

class Front {
  // o: store, office, climber, reel, quick() starts a quick game, club() puts the person's club on, team() the career's, fit() after the page has changed its height
  constructor(o) {
    Object.assign(this, o, { way: '', set: false, touched: false, turned: -1e9 }); for (const k of ['pointerdown', 'click']) $('menu').addEventListener(k, () => { this.touched = true; });
    $('way').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.v !== this.way) this.turn(b.dataset.v); });
    $('next').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) this.climber.act('ask', { t: b.dataset.t }); });
    $('play').onclick = () => { if (this.now.go && !(performance.now() - (this.dear ? this.at : this.turned) < CALM)) this.now.go(); };
    $('set-b').onclick = () => this.settings();
  }
  settings() { this.set = !this.set; this.show(); }
  turn(way) { const was = Look.at($('way')); this.way = way; this.set = false; if (way !== 'quick') this.store.set('front', way); this.show(); Look.slide($('way'), was); }
  // A save that is damaged must not keep the whole game from opening
  ask(o) { try { return o.front(); } catch (e) { setTimeout(() => { throw e; }); return { say: 'Something is wrong with this save.', html: '', label: 'Open it', go: () => o.hooks.open() }; } }
  match() { try { return this.way === 'reel' && this.reel.S ? this.reel.match() : null; } catch (e) { return null; } } // who plays behind the page
  // What it opens on: ReelSeason when a game waits there, else that or the career, whichever was up last. A quick game stays up while the page is open, and is what somebody finds who has begun neither.
  // Whoever has only a season of his own finds ReelSeason, which has taken its place; so the word that was kept for it still counts
  pick() {
    if (this.way === 'quick') return; const has = { reel: this.reel.S || this.office.S, career: this.climber.S }, was = this.store.get('front', ''), last = this.way || (was === 'season' ? 'reel' : was); // one that was chosen but not begun stays up too
    this.way = this.way || (this.reel.waiting ? 'reel' : has[last] ? last : has.reel ? 'reel' : has.career ? 'career' : 'quick');
  }
  open() { this.set = false; this.pick(); this.show(); }
  // The saves come from the artifact's store a moment after the page: whoever has not touched anything by then finds his season or career up
  arrived() { if (this.way === 'quick' && !this.touched) this.way = ''; this.pick(); this.show(); }
  // something new from liiga.fi: a game that waits comes up by itself, unless somebody has begun to choose
  news() { if (this.way !== 'reel' && this.reel.waiting && !this.touched) { this.way = 'reel'; this.turned = performance.now(); /* a tap that was meant for what was there before does nothing */ } if (this.way === 'reel' && !this.set) this.show(); }
  show() {
    const w = this.way, quick = w === 'quick', set = quick || this.set; // a career has none: its leagues say how long a game is, and who comes how hard
    for (const b of $('way').children) b.setAttribute('aria-pressed', b.dataset.v === w);
    w === 'career' && this.climber.S ? this.team() : this.club();
    this.dear = w === 'career' && !!this.climber.S; this.at = performance.now(); const n = this.now = quick ? { say: '<b>Tap a teammate</b> to pass, <b>the net</b> to shoot.', label: 'Play', go: this.quick } : this.ask(w === 'reel' ? this.reel : this.climber);
    $('say').innerHTML = n.say; $('next').innerHTML = set ? '' : n.html; $('next').hidden = set; $('set').hidden = !set;
    $('play').textContent = n.label; $('play').hidden = !n.go;
    $('len').parentElement.hidden = w === 'reel'; /* its third period is always as long */ $('season').hidden = w !== 'reel'; $('climb').hidden = w !== 'career' || !this.climber.S; $('watch').hidden = !quick; $('set-b').hidden = w !== 'reel'; $('set-b').setAttribute('aria-expanded', this.set); this.fit();
  }
}
root.HockeyFront = Front;
})(window);
