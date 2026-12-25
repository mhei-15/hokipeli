// The front page: what to play next. A puck in a groove chooses between the season, the career and a quick game, and under it is the next game of that, ready to
// start with one tap. What there is to show and what the button does the season and the career say themselves (front() in office.js and climb-ui.js); here is only
// which of them is up, and the settings, which lie in the same place so that nothing moves.
(function (root) {
'use strict';
const $ = id => document.getElementById(id), Look = root.HockeyLook, WAYS = ['season', 'career', 'quick'];

class Front {
  // o: store, office, climber, quick() starts a quick game, club() puts the person's club on, team() the career's, fit() after the page has changed its height
  constructor(o) {
    Object.assign(this, o, { way: '', set: false, touched: false }); $('menu').addEventListener('pointerdown', () => { this.touched = true; });
    $('way').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.v !== this.way) this.turn(b.dataset.v); });
    $('next').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) this.climber.act('ask', { t: b.dataset.t }); });
    $('play').onclick = () => { if (this.set && this.way === 'career') this.settings(); else if (this.now.go) this.now.go(); };
    $('set-b').onclick = () => this.settings();
  }
  settings() { this.set = !this.set; this.show(); }
  turn(way) { const was = Look.at($('way')); this.way = way; this.set = false; if (way !== 'quick') this.store.set('front', way); this.show(); Look.slide($('way'), was); }
  // What it opens on: the season or the career, whichever was up last. A quick game stays up while the page is open, and is what somebody finds who has begun neither
  pick() {
    if (this.way === 'quick') return; const has = { season: this.office.S, career: this.climber.S }, last = this.way || this.store.get('front', ''); // one that was chosen but not begun stays up too
    this.way = this.way || (has[last] ? last : has.season ? 'season' : has.career ? 'career' : 'quick');
  }
  open() { this.set = false; this.pick(); this.show(); }
  // The saves come from the artifact's store a moment after the page: whoever has not touched anything by then finds his season or career up
  arrived() { if (this.way === 'quick' && !this.touched) this.way = ''; this.pick(); this.show(); }
  show() {
    const w = this.way, quick = w === 'quick', set = quick || this.set; for (const b of $('way').children) b.setAttribute('aria-pressed', b.dataset.v === w);
    w === 'career' && this.climber.S ? this.team() : this.club();
    const n = this.now = quick ? { say: '<b>Tap a teammate</b> to pass, <b>the net</b> to shoot.', label: 'Play', go: this.quick } : (w === 'season' ? this.office : this.climber).front(), back = this.set && w === 'career';
    $('say').innerHTML = n.say; $('next').innerHTML = set ? '' : n.html; $('next').hidden = set; $('set').hidden = !set; $('lvl').parentElement.hidden = w === 'career'; $('always').hidden = w !== 'career';
    $('play').textContent = back ? 'Done' : n.label; $('play').hidden = !back && !n.go;
    $('season').hidden = w !== 'season' || !this.office.S; $('climb').hidden = w !== 'career' || !this.climber.S; $('watch').hidden = !quick; $('set-b').hidden = quick; $('set-b').setAttribute('aria-expanded', this.set); this.fit();
  }
}
root.HockeyFront = Front;
})(window);
