// The sounds of the game with a switch for each kind. It is js/audio.js as it is (HockeySound), which goes on deciding what is heard when; only what it plays
// goes through here, sorted by kind, each on a line of its own that can be turned to another way (sets.js), heard alone, or heard as on TV or at the ice.
// With every kind on today's way and the view on 'now' it plays what the game plays, to the last number: test/listen.js checks.
(function (root) {
'use strict';
const SR = 44100, S = root.HockeySound.synth, SETS = root.HockeySets, KINDS = Object.keys(SETS), R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// which kind a sound of the game is, by its name there. What is not here is 'rest': whistle, horn, net, saves
const OF = { tap: 'stick', knock: 'stick', clash: 'stick', stride: 'skate', stop: 'skate', drag: 'skate', pass: 'pass', catch: 'pass', wrist: 'shot', slap: 'shot', swish: 'shot', post: 'post', boards: 'boards', body: 'hit', thud: 'hit' };
// and what belongs to something else because of what has happened: a soft catch is a tap in the game
const BY = { catch: { tap: 'pass' }, wind: { drag: 'shot' }, down: { tap: 'hit' }, hit: { clash: 'hit', boards: 'hit' }, net: { thud: 'rest' }, shot: { thud: 'shot' }, dump: { thud: 'shot' }, rim: { body: 'boards' } };
// From where it is heard. on: how loud each kind is, to: nothing above so many Hz, wet: how much of the hall, wide: how far left and right it goes.
// TV: the crowd is large and the ice further away, but shots, boards and iron carry, as the microphones of a broadcast hang there. ice: everything near, the crowd above and dull
const VIEWS = {
  now: { name: 'As now', wet: 1, wide: 1, on: {}, to: {} },
  tv: { name: 'TV', wet: 1.5, wide: 0.5, on: { crowd: 1.9, stick: 0.5, skate: 0.45, pass: 0.8, shot: 0.95, rest: 0.9 }, to: { stick: 6500, skate: 5500, pass: 9000 } },
  ice: { name: 'At the ice', wet: 0.5, wide: 1.4, on: { crowd: 0.5, stick: 1.7, skate: 1.7, pass: 1.25, shot: 1.15, boards: 1.15, hit: 1.2 }, to: { crowd: 1700 } }
};

// dice of its own (D) for what the game does not do: with every kind on today's way its own dice fall as they do in the game
const LEVEL = 0.42; // the recorded crowds, as loud as today's: the louder one of two always sounds better, whatever it is

class Mix extends root.HockeySound {
  // clips: name -> [Float32Array ...] or, for the crowd, [AudioBuffer]
  constructor(clips) { super(); this.clips = clips; this.way = {}; this.alone = null; this.view = 'now'; this.old = false; this.foot = new WeakMap(); this.long = []; for (const k of KINDS) this.way[k] = 0; this.why = ''; this.own = {}; this.dice = 1 + Math.floor(Date.now() % 1e9); }
  at(k) { return this.old ? null : SETS[k] && SETS[k].ways[this.way[k] - 1] || null; } // null: today's
  start() {
    const first = !this.ctx; super.start(); if (!first || !this.ctx) return; const c = this.ctx; this.line = {};
    for (const k of [...KINDS, 'rest']) { // a line for each kind: what comes straight, and what goes to the hall
      const L = this.line[k] = { dry: c.createGain(), lp: c.createBiquadFilter(), wet: c.createGain() }; L.lp.type = 'lowpass'; L.lp.frequency.value = c.sampleRate / 2; L.lp.Q.value = -3.01; L.dry.connect(L.lp); L.lp.connect(this.dry); L.wet.connect(this.wet); L.now = c.createGain(); L.now.connect(L.dry); /* what runs all the time today */ }
    this.crowd.g.disconnect(); this.roar.g.disconnect(); this.crowd.g.connect(this.line.crowd.now); this.roar.g.connect(this.line.crowd.now); this.wire(); this.cut(); this.flip();
  }
  edges() { super.edges(); if (this.line) this.wire(); }
  wire() { for (const l of [this.edge, this.bed]) { l.g.disconnect(); l.g.connect(this.line.skate.now); } }
  record() { super.record(); if (this.line) this.cut(); }
  // the clips of every way at the level of today's, as audio buffers
  cut() {
    const c = this.ctx, buf = a => { if (a.getChannelData) return a; const b = c.createBuffer(1, a.length, SR); b.copyToChannel(a, 0); return b; };
    for (const k of KINDS) SETS[k].ways.forEach(w => { const key = k + '.' + w.id, got = this.own[key] || (this.own[key] = {});
      const from = (q, loud) => q === 'today' ? this.real ? { stick: this.real.stick.tap, skate: this.real.skate.stride }[k] : null : (this.clips[q[0]] || []).slice(0, q[1]).map(b => S.take(b, SR, loud));
      if (w.clips && !got.hits) { const L = from(w.clips, w.loud); if (L) { got.hits = L.map(buf); if (k === 'skate') { got.stop = w.stop ? from(w.stop, 0.42).map(buf) : null; this.run(key, k, buf(S.wash(SR, L)), 0, 0, 3800); } } }
      if (w.bed && !got.loop && this.clips[w.bed[0]]) { this.run(key, k, this.clips[w.bed[0]][0], 0.1, w.bed[1]); got.ooh = w.ooh.flatMap(q => this.clips[q[0]].slice(0, q[1])); got.roar = w.roar.flatMap(q => this.clips[q[0]].slice(0, q[1])); } });
  }
  // something that runs all the time and is only turned up and down (loop), whether it is heard or not (gate), so that it is all there when somebody switches to it. from, len: the part of the file that goes round, in seconds
  run(key, k, b, from, len, to) { const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; if (len) { s.loopStart = from; s.loopEnd = from + len; } g.gain.value = 0; let o = s; if (to) { o = c.createBiquadFilter(); o.type = 'lowpass'; o.frequency.value = to; s.connect(o); } o.connect(g); const gate = c.createGain(); gate.gain.value = 0; g.connect(gate); gate.connect(this.line[k].dry); s.start(0, from + R() * (len || b.duration)); Object.assign(this.own[key], { loop: g, gate }); this.flip(); }
  // the switches: over in a tenth of a second, or it would click
  flip() { // not "turn": HockeySound keeps a number under that name
    if (!this.line) return; const t = this.ctx.currentTime, V = VIEWS[this.old ? 'now' : this.view], to = (p, v, s) => p.setTargetAtTime(v, t, s || 0.03);
    for (const k in this.line) { const L = this.line[k], on = this.alone && this.alone !== k ? 0 : V.on[k] || 1; to(L.dry.gain, on); to(L.wet.gain, on * V.wet); to(L.lp.frequency, V.to[k] || this.ctx.sampleRate / 2); to(L.now.gain, this.at(k) ? 0 : 1, 0.12); }
    for (const k of KINDS) SETS[k].ways.forEach(w => { const o = this.own[k + '.' + w.id]; if (o && o.gate) to(o.gate.gain, w === this.at(k) ? 1 : 0, 0.12); });
  }
  change(o) { Object.assign(this, o); this.flip(); }

  // ---------- one sound ----------
  event(e, M, slow) { this.why = e.k; this.e = e; this.M = M; this.did = false; if (e.k === 'tap' && this.at('stick')) this.hands(e, M); else if (e.k === 'stride' && this.at('skate')) this.push(e, M); else super.event(e, M, slow); if (this.ctx) this.house_(e); this.why = ''; }
  kind(k) { const b = BY[this.why]; return b && b[k] || OF[k] || 'rest'; }
  play(k, vol, x, rate, wet, delay, far) {
    if (!this.line || !this.on || vol < 0.012) return; const kind = this.kind(k), w = this.at(kind), own = w && this.own[kind + '.' + w.id];
    if (w && own.hits && k !== 'swish' && k !== 'drag') {
      if (w.wet !== undefined) wet = (wet || 0) * w.wet;
      if (kind === 'skate') return this.put('skate', k === 'stop' ? own.stop || this.b.stop : own.hits, k, vol, x, rate, wet, delay, far);
      if (kind === 'hit') { if (k === 'clash' || k === 'boards' || this.did) return; this.did = true; const e = this.e, soft = !e.boards; return this.put('hit', own.hits, 'hit', Math.min(1.3, soft ? vol * 0.75 : vol), x, (rate || 1) * (soft ? 1.15 : 1), wet, delay, soft ? 12 : far); }
      if (kind === 'pass' && k === 'tap') return this.put('pass', own.hits, 'pass', vol * 0.6, x, 1.12, wet, delay, 6);
      if (kind === 'shot') return this.put('shot', own.hits, 'shot', vol, x, k === 'slap' ? (rate || 1) * 0.94 : (rate || 1) * 1.05, wet, delay, far);
      if (kind === 'boards' && k === 'body') return; // a man on the boards with it: the puck on them says enough
      return this.put(kind, own.hits, kind, vol, x, rate, wet, delay, far);
    }
    const L = this.b[k]; if (L.wet) wet *= L.wet; return this.put(kind, L, k, vol, x, rate, wet, delay, far);
  }
  // as play() in js/audio.js, but onto the line of its kind
  put(kind, L, name, vol, x, rate, wet, delay, far) {
    const w = this.at(kind); if (w && w.gain && L !== this.b[name]) vol *= w.gain; const c = this.ctx, l = this.line[kind], s = c.createBufferSource(), n = L.length, V = VIEWS[this.old ? 'now' : this.view]; let i = Math.floor(R() * n); if (n > 1 && i === this.was[name]) i = (i + 1 + Math.floor(R() * (n - 1))) % n; this.was[name] = i; s.buffer = L[i]; s.playbackRate.value = (rate || 1) * (0.95 + R() * 0.1);
    const g = c.createGain(); g.gain.value = vol; let o = g; if (far) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 9000 / (1 + far / 9); s.connect(f); f.connect(g); } else s.connect(g); if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp((x || 0) / 55, -0.75, 0.75) * V.wide; p.pan.value = clamp(p.pan.value, -1, 1); g.connect(p); o = p; }
    o.connect(l.dry); if (wet) { const w = c.createGain(); w.gain.value = wet; o.connect(w); w.connect(l.wet); } s.start(c.currentTime + (delay || 0)); if (s.buffer.duration > 1) this.keep(s, g); if (this.log) this.log.push([c.currentTime, kind, name, vol, x, rate, wet, delay || 0, far, i]); return s;
  }
  // what is still sounding when the stretch begins again
  keep(s, g) { const o = { s, g }; this.long.push(o); s.onended = () => { this.long = this.long.filter(q => q !== o); }; }
  again() { const t = this.ctx ? this.ctx.currentTime : 0; for (const o of this.long) { o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, 0.35); o.s.stop(t + 2.5); } this.mood = 0; this.cheer = this.held = 0; this.oohT = 0; }

  // ---------- played like hands ----------
  // The game says "tap" each time the puck has got as far to one side as it goes, which is when the blade stops it: every quarter of a second to the dot. So that stays, as the
  // picture shows it, but a few hundredths late now and then, loud on the forehand and soft on the backhand, some not heard at all, a rattle here and there, and
  // nothing while he only pushes it along in front of him
  hands(e, M) {
    const p = e.p, w = this.at('stick'), L = this.own['stick.' + w.id].hits; if (!L || p.rush > 0.55) return; const q = Math.sin(p.dribble), fore = q * (p.a.left ? 1 : -1) > 0, hard = p.deke > 0, guard = e.v < 0.5, moving = Math.min(1, Math.hypot(p.ax, p.ay) / 28);
    if (w.how === 'few' ? !(hard || moving > 0.8 && R() < 0.45 || R() < 0.06) : R() < (fore ? 0.08 : 0.38) + (guard ? 0.15 : 0)) return;
    const vol = (0.12 + e.v * 0.06) * (fore ? 1.2 : 0.65) * (0.45 + R() * 0.8 + moving * 0.35) * (hard ? 1.5 : 1) * (w.how === 'few' ? 1.25 : 1), at = R() * R() * 0.07;
    this.put('stick', L, 'tap', vol, e.x, (fore ? 0.95 : 1.1) * (0.97 + R() * 0.06), 0.2, at, fore ? 0 : 5); if (R() < 0.16) this.put('stick', L, 'tap', vol * 0.4, e.x, 1.12, 0.2, at + 0.055 + R() * 0.05, 5);
  }
  // Strides by how hard he pushes: left and right not alike, the first ones out of a stop deep and slow, soft ones hardly there. Of the others only the hard ones, the further away the duller
  push(e, M) {
    const w = this.at('skate'), L = this.own['skate.' + w.id].hits; if (!L || w.how === 'hush') return; const p = e.p, me = p && M.puck.c === p, d = Math.hypot(e.x - M.puck.x, e.y - M.puck.y), v = e.v || 0, u = clamp(e.push, 0, 1.3), f = !this.foot.get(p); this.foot.set(p, f);
    const t = this.ctx.currentTime; if (!me && (u < 0.4 || d > 30 || t - this.lastStr < 0.1)) return; if (!me) this.lastStr = t;
    const vol = me ? 0.05 + 0.24 * Math.pow(u, 1.5) : 0.2 * Math.pow(u, 1.5) / (1 + d * d / 90); this.put('skate', L, 'stride', vol * (0.8 + R() * 0.4), e.x + (f ? 3 : -3), (0.86 + v * 0.008) * (f ? 1.05 : 0.95), 0.18, R() * 0.02, me ? 0 : d);
  }
  // ---------- the crowd ----------
  // What it does it does because something has happened. A save, iron, a big hit, sometimes a shot: a recorded "ooh", not two at once. A goal: a recorded roar.
  // Every way does it all the time, heard or not, so that whoever switches after a goal finds each of them where it would be
  house_(e) {
    if (!this.line) return; const D = () => (this.dice = this.dice * 16807 % 2147483647) / 2147483647, t = this.ctx.currentTime, ooh = { save: 0.8, post: e.in ? 0 : 1, hit: e.big ? 0.8 : 0.2, shot: e.slap ? 0.5 : 0.25 }[e.k] || 0, goal = e.k === 'goal', loud = 0.8 + D() * 0.4; if (!goal && !(ooh && t > (this.oohT || 0) && D() < ooh)) return; this.oohT = t + (goal ? 6 : 2.6);
    for (const w of SETS.crowd.ways) { const own = this.own['crowd.' + w.id], call = (L, name, vol, delay, from) => { const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); name = w.id + ' ' + name; let i = Math.floor(D() * L.length); if (L.length > 1 && i === this.was[name]) i = (i + 1) % L.length; this.was[name] = i; s.buffer = L[i]; g.gain.value = 0; g.gain.setTargetAtTime(vol * LEVEL * w.gain, t + delay, 0.09); s.connect(g); g.connect(own.gate); s.start(t + delay, from); this.keep(s, g); if (this.log) this.log.push([t, 'crowd', name, vol, 0, 1, 0, delay, 0, i]); };
      if (!own.ooh || !own.gate) continue;
      if (goal) { const iron = e.g && e.g.iron ? 0.4 : 0; own.roar.length > 1 && w.id === 'small' ? own.roar.forEach((b, i) => call([b], 'roar' + i, 0.75, iron + i * 1.1, i ? 0.2 : 0.35)) : call(own.roar, 'roar', 1, iron, 0.3); }
      else call(own.ooh, 'ooh', (0.3 + 0.35 * ooh) * loud, 0.12, 0.5); }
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
