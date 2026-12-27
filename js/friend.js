// "Play a friend": the screen where two people find each other, and what main.js needs to play such a game. The line and the lockstep are in net.js.
(function (root) {
'use strict';
const $ = id => document.getElementById(id), Net = root.HockeyNet, L = root.HockeyLeague;
const kept = k => { try { return localStorage.getItem('kaukalo.' + k) || ''; } catch (e) { return ''; } }, relay = () => { const t = kept('relay'); return t === 'off' ? '' : t || (root.claude ? '' : Net.RELAY); }; // the first is for tests; inside claude.ai no page gets through to it
const END = { none: 'There is no game with that code. Ask your friend for a new one.', full: 'Two people are playing that game already.', left: 'Your friend has left the game.', old: 'The game was open for too long and has been closed.', lost: 'The connection was lost and did not come back.', elsewhere: 'Your game is waiting in another tab or window of this phone.', begun: 'Your friend had already joined when this page was closed. Start a new game.', version: 'You two have different versions of the game. Close it on both phones, open it again, and try once more.', apart: 'The two phones no longer had the same game, so it was stopped. Sorry about that.', broken: 'The two phones could not understand each other, so the game was stopped.' };
const WAIT = { line: 'No connection. Trying again', away: 'Waiting for your friend\u2019s phone', pause: 'Your friend has paused', busy: 'Waiting for your friend' };
const LEAVE = 4000, BACK = 20 * 60e3; // ms until a wait offers to leave: sooner, and the button would come up under a finger that is passing. How long a code is remembered

// o: play(user, pair) begins a match, home() goes back to the menu, screen(id), store, club() the person's own or -1, period() seconds, sound() starts it, match() what is being played, watching() whether goals are being watched again from the result
class Friend {
  constructor(o) {
    Object.assign(this, o, { pair: null, todo: [], ver: 0, turn: 0, late: '' }); $('friend-b').hidden = !relay(); if (!relay()) return;
    this.look().catch(() => { }); // at once, before app.js can fetch a newer game while this one runs
    $('friend-b').onclick = () => this.open(); $('fback').onclick = () => { if (!this.other) this.forget(); this.home(); }; $('fmake').onclick = () => { this.sound(); this.dial({}); }; $('fjoin').onclick = () => this.join(); // sound can only be started by a tap
    $('fcode').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('fcode').blur(); this.join(); } }; $('fclub').onchange = () => this.store.set('fclub', $('fclub').value);
    $('fshare').onclick = () => { const url = location.href.split('#')[0] + '#' + this.pair.code, t = 'Play hockey against me. The code is ' + this.pair.code; if (navigator.share) navigator.share({ text: t, url }).catch(() => { }); else if (navigator.clipboard) navigator.clipboard.writeText(t + ' ' + url).then(() => { $('fshare').textContent = 'Copied'; }).catch(() => { }); };
    $('hleave').onclick = () => { if (this.sure) this.home(); else { this.sure = true; $('hleave').textContent = 'Tap again to leave'; } };
  }
  async look() { return this.ver = this.ver || await Net.version(n => fetch('js/' + n + '.js').then(r => { if (!r.ok) throw new Error(n); return r.text(); })); }
  // fresh clubs, the same on every phone: nobody brings a team he has built up for years
  get clubs() { return this.list = this.list || L.create(6, 1).clubs; }

  // At the start of the page: an address with a code at its end is an invitation. And a phone may have thrown the page away while its person was sending the code: then the game waits on
  begin() {
    if (!relay()) return; const c = /^#([A-Za-z2-9]{6})$/.exec(location.hash); if (c) { history.replaceState(null, '', location.pathname + location.search); this.forget(); this.open(); $('fcode').value = c[1].toUpperCase(); return; }
    let h; try { h = JSON.parse(kept('host')); } catch (e) { return; } if (!h || !(Date.now() - h.t < BACK)) return; this.open(); $('fclub').value = h.club; this.dial({ make: true, code: h.code, key: h.key, period: h.period });
  }
  forget() { this.store.set('host', ''); }
  open(say = '') {
    this.leave(); if (!$('fclub').length) $('fclub').replaceChildren(...this.clubs.map((c, i) => Object.assign(document.createElement('option'), { value: i, textContent: c.name })));
    let c = +this.store.get('fclub', -1); if (!(c >= 0 && c < this.clubs.length)) c = this.club(); if (c < 0) c = this.any = this.any === undefined ? Math.floor(Math.random() * this.clubs.length) : this.any; // or most people would meet as the same club
    $('fclub').value = c; $('fcode').value = ''; this.show(false, say); this.screen('friend');
  }
  show(wait, say) { $('fask').hidden = wait; $('fwait').hidden = !wait; $('fsay').textContent = say; $('fsay').hidden = !say; }
  join() { this.sound(); const c = $('fcode').value.trim(); if (c) this.dial({ code: c }); else this.show(false, 'Type the code your friend has got.'); }

  // how: {} a new game, { code } to join one, { make, code, key } back to one of our own
  async dial(how) {
    if (this.pair) return; this.other = false; const turn = ++this.turn; $('fnum').textContent = ''; $('fshare').hidden = $('fhint').hidden = true; $('fshare').textContent = 'Send it'; this.show(true, 'Connecting');
    try { await this.look(); } catch (e) { if (turn === this.turn) this.show(false, 'No connection. Try again in a moment.'); return; } if (turn !== this.turn) return; // gone back, or tried something else in the meantime
    const later = f => this.todo.push(() => { if (turn === this.turn) f(); }), club = +$('fclub').value, period = how.period || this.period(); // never in the middle of a step
    this.pair = new Net.Pair(Object.assign({ relay: relay(), ver: this.ver, club, clubs: this.clubs.length, period }, how, { on: {
      // what is true, and no more: a code only when the relay has got the game
      seat: s => later(() => { const P = this.pair; if (P.game) return; if (s) { this.show(true, 'Waiting for your friend\u2019s phone'); return; } $('fnum').textContent = P.code; $('fshare').hidden = $('fhint').hidden = false; this.show(true, 'Waiting for your friend'); this.store.set('host', JSON.stringify({ code: P.code, key: P.key, club, period, t: Date.now() })); }),
      wait: w => later(() => { if (w === 'line' && !this.pair.game) this.show(true, 'No connection. Trying again'); }),
      go: g => later(() => { this.forget(); const c = this.clubs, teams = [L.def(c[g.clubs[0]]), L.def(c[g.clubs[1]], true)]; if (g.clubs[0] === g.clubs[1]) Object.assign(teams[1], { name: teams[1].name + ' 2', short: teams[1].short.slice(0, 2) + '2', color: '#41505e', dark: '#232c35' }); /* the same club twice: told apart by name and colour */ this.more = false; this.late = ''; this.play(g.user, { teams, home: teams[0], seed: g.seed, period: g.period }); }),
      end: why => later(() => { const say = END[why] || END.lost, M = this.match(); this.pair = null; this.wait(null); this.other = why === 'elsewhere'; /* the other tab needs the code */ if (!this.other) this.forget(); if (this.over()) this.gone(say); else if (M && M.state === 'over') this.late = say; /* the result is just about to come up */ else { this.home(); this.open(say); } }) } }));
  }
  // every frame, whatever the screen shows
  frame() { const P = this.pair; if (P) P.frame(); while (this.todo.length) this.todo.shift()(); const p = this.pair; if (p) this.wait(!p.game || this.over() || !$('paused').hidden || !$('note').hidden ? null : p.why || (p.pace.stall && p.now() - p.pace.stall > 700 ? 'busy' : null)); }
  wait(w) { const now = performance.now(); if (w !== this.shown) { if (!this.shown || !w) { this.from = now; this.sure = false; $('hleave').hidden = true; $('hleave').textContent = 'Leave the game'; } this.shown = w; $('hold').hidden = !w; if (w) $('hwhy').textContent = WAIT[w]; } if (w && $('hleave').hidden && now - this.from > LEAVE) $('hleave').hidden = false; }
  over() { return !$('end').hidden || this.watching(); } // the result is there, or somebody is watching a goal again from it
  leave() { this.turn++; if (this.pair) { this.pair.leave(); this.forget(); } this.pair = null; this.todo.length = 0; this.late = ''; this.wait(null); $('gone').hidden = true; $('again').hidden = false; }
  // the end screen. M: our own team is always teams[0] here
  ended(M) { const [a, b] = M.teams.map(T => T.score); $('res').textContent = (a > b ? 'You win ' : 'Your friend wins ') + Math.max(a, b) + '\u2013' + Math.min(a, b) + (M.period > 3 ? ' in overtime' : ''); $('again').textContent = 'Play again'; if (this.late) this.gone(this.late); }
  gone(say) { $('again').hidden = true; $('gone').textContent = say; $('gone').hidden = false; }
  again() { if (this.more || !this.pair) return; this.more = true; $('again').textContent = 'Waiting for your friend'; this.pair.playAgain(); }
}
root.HockeyFriend = Friend;
})(typeof window !== 'undefined' ? window : globalThis);
