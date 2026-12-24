// "Play a friend": the screen where two people find each other, and what main.js needs to play such a game. The line and the lockstep are in net.js.
(function (root) {
'use strict';
const $ = id => document.getElementById(id), Net = root.HockeyNet, L = root.HockeyLeague;
const relay = () => { try { return localStorage.getItem('kaukalo.relay') || Net.RELAY; } catch (e) { return Net.RELAY; } }; // the first is for tests
const END = { none: 'There is no game with that code. Ask your friend for a new one.', full: 'Two people are playing that game already.', left: 'Your friend has left the game.', old: 'The game was open for too long and has been closed.', lost: 'The connection was lost and did not come back.', version: 'You two have different versions of the game. Close it on both phones, open it again, and try once more.', apart: 'The two phones no longer had the same game, so it was stopped. Sorry about that.', broken: 'The two phones could not understand each other, so the game was stopped.' };
const WAIT = { line: 'No connection. Trying again', away: 'Waiting for your friend\u2019s phone', pause: 'Your friend has paused', busy: 'Waiting for your friend' };

// o: play(user, pair) begins a match, home() goes back to the menu, screen(id), store, club() the person's own, period() seconds
class Friend {
  constructor(o) {
    Object.assign(this, o, { pair: null, todo: [], ver: 0 }); if (relay()) this.look().catch(() => { }) /* at once, before app.js can fetch a newer game while this one runs */; const T = this.clubs = L.create(6, 1).clubs; // fresh clubs, the same on every phone: nobody brings a team he has built up for years
    $('fclub').replaceChildren(...T.map((c, i) => Object.assign(document.createElement('option'), { value: i, textContent: c.name })));
    $('friend-b').hidden = !relay(); $('friend-b').onclick = () => this.open(); $('fback').onclick = () => { this.leave(); this.home(); }; $('fmake').onclick = () => this.dial(null); $('fjoin').onclick = () => this.dial($('fcode').value);
    $('fcode').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('fcode').blur(); this.dial($('fcode').value); } }; $('fclub').onchange = () => this.store.set('fclub', $('fclub').value);
    $('fshare').onclick = () => { const url = location.href.split('#')[0] + '#' + this.pair.code, t = 'Play hockey against me. The code is ' + this.pair.code; if (navigator.share) navigator.share({ text: t, url }).catch(() => { }); else if (navigator.clipboard) navigator.clipboard.writeText(t + ' ' + url).then(() => { $('fshare').textContent = 'Copied'; }).catch(() => { }); };
    $('hleave').onclick = () => { this.leave(); this.home(); };
  }
  async look() { return this.ver = this.ver || await Net.version(n => fetch('js/' + n + '.js').then(r => { if (!r.ok) throw new Error(n); return r.text(); })); }
  // an address with a code at its end is an invitation
  invited() { const c = /^#([A-Za-z2-9]{6})$/.exec(location.hash); if (!c || !relay()) return; history.replaceState(null, '', location.pathname + location.search); this.open(); $('fcode').value = c[1].toUpperCase(); }
  open(say = '') { this.leave(); const c = +this.store.get('fclub', -1); $('fclub').value = c >= 0 && c < this.clubs.length ? c : this.club(); $('fcode').value = ''; this.show(false, say); this.screen('friend'); }
  show(wait, say) { $('fask').hidden = wait; $('fwait').hidden = !wait; $('fsay').textContent = say; $('fsay').hidden = !say; }

  async dial(code) {
    // null: a new game
    if (this.busy) return; if (code !== null && !code.trim()) { this.show(false, 'Type the code your friend has got.'); return; } this.busy = true; $('fnum').textContent = ''; $('fshare').hidden = $('fhint').hidden = true; $('fshare').textContent = 'Send it'; this.show(true, 'Connecting');
    try { await this.look(); } catch (e) { this.busy = false; this.show(false, 'No connection. Try again in a moment.'); return; }
    this.busy = false; if ($('friend').hidden) return; const later = f => this.todo.push(f); // never in the middle of a step
    this.pair = new Net.Pair({ relay: relay(), ver: this.ver, club: +$('fclub').value, clubs: this.clubs.length, period: this.period(), code: code === null ? undefined : code, on: {
      code: c => { $('fnum').textContent = c; $('fshare').hidden = $('fhint').hidden = false; this.show(true, 'Waiting for your friend'); }, met: () => { },
      go: g => later(() => { const [a, b] = g.clubs.map(i => this.clubs[i]), teams = [L.def(a), L.def(b, true)]; this.more = false; this.play(g.user, { teams, home: teams[0], seed: g.seed, period: g.period }); }),
      end: why => later(() => { this.pair = null; $('hold').hidden = true; if (this.over()) { this.more = false; $('again').hidden = true; $('gone').textContent = END[why] || END.lost; $('gone').hidden = false; } else { this.home(); this.open(END[why] || END.lost); } }) } });
  }
  // every frame, whatever the screen shows
  frame() { if (this.pair) this.pair.frame(); while (this.todo.length) this.todo.shift()(); if (!this.pair) return; const P = this.pair, w = !P.game || this.over() || !$('paused').hidden ? null : P.why || (P.pace.stall && P.now() - P.pace.stall > 700 ? 'busy' : null); if (w !== this.shown) { this.shown = w; $('hold').hidden = !w; if (w) $('hwhy').textContent = WAIT[w]; } }
  over() { return !$('end').hidden; }
  leave() { if (this.pair) this.pair.leave(); this.pair = null; this.todo.length = 0; this.shown = null; $('hold').hidden = true; }
  // the end screen
  ended() { $('gone').hidden = true; $('again').hidden = false; $('again').textContent = 'Play again'; }
  again() { if (this.more) return; this.more = true; $('again').textContent = 'Waiting for your friend'; this.pair.playAgain(); }
}
root.HockeyFriend = Friend;
})(typeof window !== 'undefined' ? window : globalThis);
