// A real game that is taken over: what ReelSeason (reel-ui.js) and the endings of last night (night-ui.js) have in common. The match that begins with a real score, how it stands is kept at every whistle, and whoever comes back goes on from there
// and has no second try. The page and the save of each are its own.
(function (root) {
'use strict';
const R = root.HockeyReel, get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, drop = k => { try { localStorage.removeItem(k); } catch (e) { } };
class Taken {
  // half: the key under which the one that was begun is kept. hooks.ver(): which version of the game this is, 0 as long as that is not known. A game as main.js has it: { reel: its number, from: the real score, the person's first, goals: the real ones, home, teams, crest, clock: what is left of the period, if not all of it, down: the clock runs down, ends: 0 if nobody wins in a shootout, old: how it stood when it was left, sums: the numbers of the real periods, the person's team first, if they are known (sums() in reel.js) }
  constructor(half) { this.key = half; this.half = null; this.unkept = null; }
  // The match for main.js: a new one, or the one that was begun, as it was at that moment. A newer version of the game cannot go on in the middle of an older one's match: then with its score and its clock, from centre ice
  same(h) { const v = this.hooks.ver(); return !v || !h.ver || v === h.ver; }
  make(game, o) {
    const h = game.old, real = game.down ? 2 : 1, tell = M => { M.real = real; if (game.sums) M.prior = game.sums.map(s => s.shots); return M; }; if (h && h.m) try { const M = root.HockeyNotes.thaw(h.m); if (this.same(h)) { M.ev = []; M.user = o.user; tell(M); const C = M.copy(); if (C.state !== 'over') C.step(1 / 120); return M; } } catch (e) { }
    const M = R.third(o, h ? h.sc : game.from, game.clock, game.ends); if (h) { M.period = h.per; M.clock = h.marks ? h.clk : Math.max(1, h.clk); M.goals = R.before(h.own, true, M.teams.map(T => T.def)); if (h.st) M.teams.forEach((T, i) => { for (const k in h.st[i]) if (h.st[i][k] >= 0) T.st[k] = h.st[i][k]; }); M.setupFaceoff(0, 0); /* three on three in overtime */ M.ev.length = 0; if (h.marks) M.state = 'over'; } return tell(M);
  }
  // One that was begun before 31 Dec 2026, when all of the third ran four times as fast as the play: its clock and the times of its goals as they are reckoned now. Its match goes: it would play on by the old clock. So it goes on as after an update, from centre ice. po: in the playoffs, where overtime has twenty minutes as well
  renew(h, po) {
    if (!h || !h.sc || h.last) return h; const is = p => p < 4 || po, now = c => R.at(1200 * (1 - Math.min(1, c / R.PERIOD))); try { if (h.m && root.HockeyNotes.thaw(h.m).state === 'break') h.clk = R.PERIOD; } catch (e) { }
    if (is(h.per)) h.clk = now(h.clk); h.own = Array.isArray(h.own) ? h.own.filter(g => g && Array.isArray(g.as) && Array.isArray(g.k)) : []; for (const g of h.own) if (is(g.p)) g.c = now(g.c); delete h.m; h.last = R.LAST; return h;
  }
  // the real goals before it, with the men of this very match
  men(game, M) { return R.before(game.goals, game.home, M.teams.map(T => T.def)); }
  shots(game, level) { const h = game.old; if (!h || !h.marks) return null; if (h.d && this.same(h)) try { const D = root.HockeyNotes.thaw(h.d); D.ev = []; return D; } catch (e) { } return R.shots({ teams: game.teams, level }, h.marks); }
  // makes room by giving up what can be asked for again
  spare() { }
  // How it stands. M: the match, D: its shootout, more: what else its page wants to know of it. who: the window it is played in; the last one that began has it, and what others still play counts for nothing
  hold(game, M, D, more) {
    const F = root.HockeyNotes.freeze, h = Object.assign({ id: game.reel, who: this.who, own: R.short(M), marks: D ? D.marks : null, from: game.from, goals: game.goals, sums: game.sums || null, st: M.teams.map(T => ({ ...T.st })), ver: this.hooks.ver(), sc: M.teams.map(T => T.score), per: M.period, last: R.LAST, clk: M.state === 'break' ? M.span(M.period) /* left before overtime: all of it is still to come */ : M.clock }, more), all = Object.assign({ m: F(M) }, D ? { d: F(D) } : {}, h); this.half = h; this.unkept = null;
    if (!put(this.key, all)) { if (!put(this.key, h)) { this.spare(); if (!put(this.key, h)) this.unkept = all; } /* no room: at least the score and the clock, and if not even that, as long as the page is open (unkept) */ } else { this.half = Object.assign({ m: true }, h); }
  }
}
root.HockeyTaken = Object.assign(Taken, { get, put, drop });
})(window);
