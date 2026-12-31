// The sounds of the game with a switch for each kind. It is js/audio.js as it is (HockeySound), which goes on deciding what is heard when; only what it plays
// goes through here, and each kind, which has a line of its own there, can be turned to another way (sets.js), heard alone, or heard as at the ice.
// With every kind on today's way and the view on 'now' it plays what the game plays, to the last number: test/listen.js checks.
(function (root) {
'use strict';
const SR = 44100, Game = root.HockeySound, S = Game.synth, SETS = root.HockeySets, KINDS = Object.keys(SETS), R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// what belongs to another kind than its name says, because of what has happened
const BY = { hit: { bang: 'hit' } };
// From where it is heard, as TV in js/audio.js says it. ice: everything near, the crowd above and dull
const VIEWS = {
  now: { name: 'As now', ...Game.TV },
  ice: { name: 'At the ice', wet: 0.5, wide: 1.4, on: { crowd: 0.5, stick: 1.7, skate: 1.7, pass: 1.25, shot: 1.15, boards: 1.15, hit: 1.2 }, to: { crowd: 1700 } }
};

// dice of its own (D) for what the game does not do: with every kind on today's way its own dice fall as they do in the game
const LEVEL = 0.42; // the recorded crowds, as loud as today's: the louder one of two always sounds better, whatever it is

class Mix extends Game {
  // clips: name -> [Float32Array ...] or, for the crowd, [AudioBuffer]
  constructor(clips) { super(); this.clips = clips; this.way = {}; this.alone = null; this.view = 'now'; this.old = false; this.long = []; for (const k of KINDS) this.way[k] = 0; this.why = ''; this.own = {}; this.dice = 1 + Math.floor(Date.now() % 1e9); }
  at(k) { return this.old ? null : SETS[k] && SETS[k].ways[this.way[k] - 1] || null; } // null: today's
  start() { const first = !this.ctx; super.start(); if (!first || !this.ctx) return; this.cut(); this.flip(); }
  record() { super.record(); if (this.crowd) this.cut(); } // not from within start(), whose dice are to fall as in the game
  // the clips of every way at the level of today's, as audio buffers
  cut() {
    const c = this.ctx, buf = a => { if (a.getChannelData) return a; const b = c.createBuffer(1, a.length, SR); b.copyToChannel(a, 0); return b; };
    for (const k of KINDS) SETS[k].ways.forEach(w => { const key = k + '.' + w.id, got = this.own[key] || (this.own[key] = { id: key });
      const from = (q, loud) => typeof q === 'string' ? this.real ? this.real[q] : null : (this.clips[q[0]] || []).slice(0, q[1]).map(b => S.take(b, SR, loud));
      if (w.clips && !got.hits) { const L = from(w.clips, w.loud); if (L) { got.hits = Object.assign(L.map(buf), { gain: w.gain, wet: w.wet }); if (k === 'skate') { got.stop = w.stop ? Object.assign(from(w.stop, 0.42).map(buf), { gain: w.gain }) : null; this.run(key, k, buf(S.wash(SR, L)), 0, 0, 3800); } } }
      if (w.bed && !got.loop && this.clips[w.bed[0]]) { this.run(key, k, this.clips[w.bed[0]][0], 0.1, w.bed[1]); got.ooh = w.ooh.flatMap(q => this.clips[q[0]].slice(0, q[1])); got.roar = w.roar.flatMap(q => this.clips[q[0]].slice(0, q[1])); } });
  }
  // something that runs all the time and is only turned up and down (loop), whether it is heard or not (gate), so that it is all there when somebody switches to it. from, len: the part of the file that goes round, in seconds
  run(key, k, b, from, len, to) { const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; if (len) { s.loopStart = from; s.loopEnd = from + len; } g.gain.value = 0; let o = s; if (to) { o = c.createBiquadFilter(); o.type = 'lowpass'; o.frequency.value = to; s.connect(o); } o.connect(g); const gate = c.createGain(); gate.gain.value = 0; g.connect(gate); gate.connect(this.line[k].dry); s.start(0, from + R() * (len || b.duration)); Object.assign(this.own[key], { loop: g, gate }); this.flip(); }
  // the switches: over in a tenth of a second, or it would click
  flip() { // not "turn": the game keeps something under that name
    if (!this.line) return; const t = this.ctx.currentTime, V = this.mic = VIEWS[this.old ? 'now' : this.view], to = (p, v, s) => p.setTargetAtTime(v, t, s || 0.03);
    for (const k in this.line) { const L = this.line[k], on = this.alone && this.alone !== k ? 0 : V.on[k] || 1; to(L.dry.gain, on); to(L.wet.gain, k === 'page' ? on : on * V.wet); to(L.lp.frequency, V.to[k] || this.ctx.sampleRate / 2); to(L.run.gain, this.at(k) ? 0 : 1, 0.12); }
    for (const k of KINDS) SETS[k].ways.forEach(w => { const o = this.own[k + '.' + w.id]; if (o && o.gate) to(o.gate.gain, w === this.at(k) ? 1 : 0, 0.12); });
  }
  change(o) { Object.assign(this, o); this.flip(); }

  // ---------- one sound ----------
  sort(e, M, slow) {
    this.why = e.k; this.e = e; this.did = false; const w = this.at(e.k === 'tap' ? 'stick' : e.k === 'stride' ? 'skate' : ''), L = w && this.own[(e.k === 'tap' ? 'stick.' : 'skate.') + w.id].hits;
    if (!w) super.sort(e, M, slow); else if (!L || w.how === 'hush') { } else if (w.how === 'few') this.few_(e, L); else if (e.k === 'tap') this.hands(e, M, L); else this.push(e, M, L); this.why = '';
  }
  kind(k) { const b = BY[this.why]; return b && b[k] || Game.OF[k] || 'rest'; }
  play(k, vol, x, rate, wet, delay, far) {
    if (!this.line) return; const kind = this.kind(k), w = this.at(kind), own = w && this.own[kind + '.' + w.id], L = own && own.hits;
    if (!L || this.why === 'net' /* the puck in the net is no body */ || k === 'swish' || k === 'drag' || k === 'stop' && !own.stop) return this.put(kind, this.b[k] || this.b[Game.LIKE[k]], k, vol, x, rate, wet, delay, far);
    if (kind === 'skate') return this.put('skate', own.stop, k, vol, x, rate, wet, delay, far);
    if (kind === 'hit') { if (k === 'clash' || k === 'bang' || this.did) return; this.did = true; const e = this.e, soft = !e.boards; return this.put('hit', L, 'hit', Math.min(1.3, soft ? vol * 0.75 : vol), x, (rate || 1) * (soft ? 1.15 : 1), wet, delay, soft ? 12 : far); }
    if (kind === 'shot') return this.put('shot', L, 'shot', vol, x, k === 'slap' ? (rate || 1) * 0.94 : (rate || 1) * 1.05, wet, delay, far);
    return this.put(kind, L, kind, vol, x, rate, wet, delay, far);
  }
  put(kind, L, name, vol, x, rate, wet, delay, far) { const s = super.put(kind, L, name, vol, x, rate, wet, delay, far); if (!s) return; if (s.buffer.duration > 1) this.keep(s); if (this.log) this.log.push([this.ctx.currentTime, kind, name, vol, x, rate, wet, delay || 0, far]); return s; }
  // what is still sounding when the stretch begins again
  keep(s) { this.long.push(s); s.onended = () => { this.long = this.long.filter(q => q !== s); }; }
  again() { const t = this.ctx ? this.ctx.currentTime : 0; for (const [s, g] of [...this.long.map(s => [s, s.loud]), ...this.calls.splice(0).map(o => [o.s, o.g.gain])]) { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.35); s.stop(t + 2.5); } this.mood = 0; this.cheer = this.held = 0; this.oohT = 0; }
  // Taps only when he really moves the puck
  few_(e, L) {
    const p = e.p; if (p.rush > 0.55) return; const fore = Math.sin(p.dribble) * (p.a.left ? 1 : -1) > 0, hard = p.deke > 0, moving = Math.min(1, Math.hypot(p.ax, p.ay) / 28); if (!(hard || moving > 0.8 && R() < 0.45 || R() < 0.06)) return;
    this.put('stick', L, 'tap', (0.12 + e.v * 0.06) * (fore ? 1.2 : 0.65) * (0.45 + R() * 0.8 + moving * 0.35) * (hard ? 1.5 : 1) * 1.25, e.x, (fore ? 0.95 : 1.1) * (0.97 + R() * 0.06), 0.2, R() * R() * 0.07, fore ? 0 : 5);
  }
  // ---------- the crowd ----------
  // Every way does what the game's does all the time, heard or not, so that whoever switches after a goal finds each of them where it would be
  stir(e, M) {
    const o = super.stir(e, M); if (!o) return; const D = () => (this.dice = this.dice * 16807 % 2147483647) / 2147483647, note = F => { if (this.log) this.log.push([this.ctx.currentTime, 'crowd', F + ' ' + o.what, o.vol, 0, 1, 0, o.at, 0]); }; note('today');
    for (const w of SETS.crowd.ways) { const own = this.own['crowd.' + w.id]; if (!own.ooh || !own.gate) continue; note(w.id); // the small rink has its roar in two parts
      if (o.what === 'roar' && own.roar.length > 1 && w.id === 'small') own.roar.forEach((b, i) => super.cry({ ...o, vol: 0.75 * o.vol, at: o.at + i * 1.1 }, { id: own.id + i, roar: [b] }, own.gate, LEVEL * w.gain, D)); else super.cry(o, own, own.gate, LEVEL * w.gain, D); }
    return o;
  }
  // the beds, from the same numbers as today’s, those that are not heard too
  frame(M, dt) {
    super.frame(M, dt); if (!this.line) return; const t = this.ctx.currentTime, held = this.held > 0, live = M.state === 'play', k = M.puck.c, loop = (kind, w) => this.own[kind + '.' + w.id].loop; let near = 0; for (const p of M.players) near += p.pushing / (1 + Math.pow(Math.hypot(p.x - M.puck.x, p.y - M.puck.y) / 14, 2));
    for (const w of SETS.crowd.ways) { const g = loop('crowd', w); if (g) g.gain.setTargetAtTime(LEVEL * w.gain * (held ? 0.12 : 0.3 * (1 + this.mood * 0.7)), t, held ? 0.05 : 0.5); }
    for (const w of SETS.skate.ways) { const g = loop('skate', w), hush = w.how === 'hush'; if (g) g.gain.setTargetAtTime(!live ? 0 : (w.gain || 1) * (hush ? 0.03 + Math.min(0.2, near * 0.07 + (k ? k.pushing * 0.06 : 0)) : 0.012 + near * 0.02), t, hush ? 0.09 : 0.25); }
  }
}
Mix.KINDS = KINDS; Mix.VIEWS = VIEWS;
root.HockeyMix = Mix;

// ---------- the stretch of play ----------
// The same seconds of one real game over and over: a match as it stood before them (js/notes.js), played on without anybody touching it. Copies on the way let it be begun anywhere
const STEP = 1 / 120, SPAN = 60;
class Tape {
  constructor(d) { this.n = d.n; const M = root.HockeyNotes.thaw(d.from); this.copies = [M.copy()]; this.marks = {}; const mark = (k, i) => (this.marks[k] = this.marks[k] || []).push(i); this.sum = 0;
    for (let i = 1; i <= d.n; i++) { M.step(STEP); for (const e of M.ev) { const k = Tape.what(e); if (k) mark(k, i); } M.ev.length = 0; if (i % SPAN === 0) this.copies.push(M.copy()); } this.end = M.sum(); this.go(0); }
  static what(e) { return { tap: 'stick', pass: 'pass', shot: 'shot', post: 'post', boards: (e.v || 0) > 8 && !e.body && 'boards', rim: 'boards', hit: 'hit', save: 'crowd', goal: 'crowd' }[e.k]; }
  go(i) { i = clamp(i, 0, this.n - 1); const c = Math.floor(i / SPAN); this.M = this.copies[c].copy(); this.i = c * SPAN; while (this.i < i) { this.M.step(STEP); this.M.ev.length = 0; this.i++; } }
  step() { this.M.step(STEP); this.i++; return this.i >= this.n; }
  // where to begin to hear the next one of a kind: a good second before it. Asked again before that one has come, it is the one after it
  next(k) { const L = this.marks[k] || []; if (!L.length) return null; const q = this.asked, after = q && q.k === k && this.i <= q.at && this.i >= q.at - 131 ? q.at : this.i + 30, at = L.find(m => m > after) || L[0]; this.asked = { k, at }; return Math.max(0, at - 130); }
}
root.HockeyTape = Tape;
})(window);
