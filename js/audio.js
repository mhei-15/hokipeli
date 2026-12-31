// Sticks, shots, skates, the boards and the post are recordings (js/samples.js). Everything else is synthesised here at start-up,
// and so are sticks and skates to play on with if the recordings do not load. synth.* are pure functions so they can be checked outside a browser.
(function (root) {
'use strict';
const TAU = Math.PI * 2, SR = 44100;
const synth = {
  // A struck object: damped sines (freq, decay seconds, level) plus a filtered noise transient.
  hit(sr, len, modes, noise) {
    const n = Math.floor(sr * len), o = new Float32Array(n);
    for (const [f, d, g] of modes) { const ph = Math.random() * 0.6, ff = f * (0.985 + Math.random() * 0.03); for (let i = 0; i < n; i++) { const t = i / sr; o[i] += Math.sin(TAU * ff * t * (1 + 0.12 * Math.exp(-t * 90)) + ph) * Math.exp(-t / d) * g; } }
    for (const [lo, hi, d, g, at] of noise || []) { let a = 0, b = 0; const kl = 1 - Math.exp(-TAU * hi / sr), kh = 1 - Math.exp(-TAU * lo / sr), s0 = Math.floor((at || 0) * sr); for (let i = s0; i < n; i++) { const t = (i - s0) / sr, w = Math.random() * 2 - 1; a += (w - a) * kl; b += (a - b) * kh; o[i] += (a - b) * Math.exp(-t / d) * g * 2.2; } }
    const at = Math.floor(sr * 0.0006); for (let i = 0; i < at; i++) o[i] *= i / at;
    return o;
  },
  // Steel on ice: gritty noise, brightness sweeping from f0 to f1, optional blade chatter.
  scrape(sr, len, f0, f1, att, chatter, grit) {
    const n = Math.floor(sr * len), o = new Float32Array(n); let l1 = 0, bp = 0, lp = 0, hold = 0, amp = 1, ph = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n, t = i / sr; if (--hold <= 0) { hold = 8 + Math.random() * sr * 0.0022; amp = 1 - grit + grit * Math.pow(Math.random(), 2) * 2.2; }
      const w = (Math.random() * 2 - 1) * amp, f = f0 * Math.pow(f1 / f0, u), g = 2 * Math.sin(Math.PI * Math.min(0.22, f / sr)); // state variable band-pass
      lp += g * bp; const hp = w - lp - 0.85 * bp; bp += g * hp; l1 = bp * 0.8 + hp * 0.22;
      ph += TAU * (chatter ? 74 - 30 * u : 0) / sr; const ch = chatter ? 1 - chatter * (0.5 + 0.5 * Math.sin(ph + Math.sin(t * 31) * 1.5)) : 1;
      const env = t < att ? t / att : Math.pow(1 - (t - att) / (len - att), 1.7); o[i] = l1 * env * ch * 1.5;
    }
    return o;
  },
  // Something hard hitting something that rings: a contact of under a millisecond with a burst of contact noise,
  // fed through a dozen resonances that die in hundredths of a second. Many short modes read as a clack, a few long ones as a beep.
  strike(sr, len, o) {
    const n = Math.floor(sr * len), e = new Float32Array(n), c = new Float32Array(n), out = new Float32Array(n), R = Math.random;
    const hit = (at, g) => { const s0 = Math.floor(at * sr), w = Math.max(2, Math.floor(sr * o.contact * (0.85 + R() * 0.3))); for (let i = 0; i < w && s0 + i < n; i++) e[s0 + i] += Math.sin(Math.PI * i / w) * g / w * 20; let hp = 0, pv = 0; const N = Math.floor(sr * o.crackT * 7); for (let i = 0; i < N && s0 + i < n; i++) { const x = R() * 2 - 1; hp = 0.72 * (hp + x - pv); pv = x; const v = hp * Math.exp(-i / (sr * o.crackT)) * o.crack * g; e[s0 + i] += v; c[s0 + i] += v; } };
    hit(0.0003, 1); for (const [at, g] of o.again || []) hit(at * (0.8 + R() * 0.4), g * (0.7 + R() * 0.6));
    for (const m of o.modes) { const f = m[0] * (0.95 + R() * 0.1), r = Math.exp(-6.91 / (m[1] * (0.85 + R() * 0.3) * sr)), w = TAU * f / sr, a1 = 2 * r * Math.cos(w), a2 = -r * r, b = Math.sin(w) * m[2] * (0.7 + R() * 0.6); let y1 = 0, y2 = 0; for (let i = 0; i < n; i++) { const y = b * e[i] + a1 * y1 + a2 * y2; y2 = y1; y1 = y; out[i] += y; } }
    for (let i = 0; i < n; i++) out[i] += c[i] * (o.dry || 0.5);
    return out;
  },
  // Steel cutting ice: thousands of tiny cracks a second, most small and a few large, coloured by bands [from Hz, to Hz, Q, level].
  // env(0..1) is the pressure on the edge, rough = [Hz, depth] an uneven judder.
  ice(sr, len, o) {
    const n = Math.floor(sr * len), out = new Float32Array(n), R = Math.random, B = o.bands.map(b => ({ b, l: 0, p: 0 })), pr = o.density / sr, kt = 1 - Math.exp(-TAU * (o.top || 6200) / sr); let t1 = 0, t2 = 0; let g0 = 1, g1 = R(), gi = 0, gn = 1;
    for (let i = 0; i < n; i++) {
      const u = i / n, env = o.env(u), x = (R() < pr * (0.35 + env) ? (R() < 0.5 ? -1 : 1) * Math.min(7, Math.pow(R(), -0.5) - 0.8) : 0) + (R() * 2 - 1) * o.fine;
      if (gi >= gn) { gi = 0; g0 = g1; g1 = R(); gn = sr / o.rough[0] * (0.6 + R() * 0.8); } const j = 1 - o.rough[1] * (g0 + (g1 - g0) * gi++ / gn);
      let y = 0; for (const q of B) { const f = q.b[0] * Math.pow(q.b[1] / q.b[0], u), k = 2 * Math.sin(Math.PI * Math.min(0.23, f / sr)); q.l += k * q.p; const h = x - q.l - q.p / q.b[2]; q.p += k * h; y += q.p / q.b[2] * q.b[3]; }
      t1 += (y - t1) * kt; t2 += (t1 - t2) * kt; out[i] = t2 * env * j; // ice and steel have little above 5 kHz at a few metres
    }
    return out;
  },
  level(b, rms) { let e = 0, k = 0; for (const v of b) if (Math.abs(v) > 1e-5) { e += v * v; k++; } const g = rms / Math.sqrt(e / (k || 1)); for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * g); return b; },
  loopable(b, sr) { const f = Math.floor(sr * 0.2), n = b.length - f, o = b.slice(0, n); for (let i = 0; i < f; i++) { const q = i / f; o[i] = b[i] * Math.sqrt(q) + b[n + i] * Math.sqrt(1 - q); } return o; },
  // What they are made of when there are no recordings
  STICK: { modes: [[340, 0.06, 0.2], [560, 0.075, 0.32], [790, 0.08, 0.5], [1040, 0.078, 0.72], [1290, 0.072, 0.9], [1610, 0.066, 1], [1950, 0.06, 1], [2330, 0.052, 0.95], [2790, 0.045, 0.85], [3320, 0.037, 0.75], [3980, 0.03, 0.62], [4800, 0.023, 0.48], [5900, 0.017, 0.35], [7300, 0.012, 0.22]], contact: 0.00018, crack: 1.5, crackT: 0.0014, dry: 1.7 },
  SKATE: { crunch: 1.25, cut: 1, air: 0.35, pitch: 1, density: 5200 },
  sticks(sr) {
    const S = synth, k = S.STICK, many = (c, f) => Array.from({ length: c }, f), n = S.norm, w = (o, len) => S.strike(sr, len || 0.16, Object.assign({}, k, o)), low = (g, L) => L.concat(k.modes.map(m => [m[0], m[1] * g, m[2]]));
    return {
      pass: many(6, () => n(w({ again: [[0.006, 0.25]] }), 0.95)),                                                              // off the blade
      catch: many(6, () => n(w({ modes: low(1.15, [[190, 0.06, 0.4], [270, 0.06, 0.4]]), again: [[0.011, 0.34], [0.027, 0.13]] }, 0.2), 1)),       // smack into the other blade, with a little chatter
      tap: many(8, () => n(w({ contact: k.contact * 1.9, crack: k.crack * 0.35 }, 0.09), 0.7)),
      clash: many(6, () => n(w({ modes: k.modes.map(m => [m[0] * 1.22, m[1] * 1.25, m[2]]), again: [[0.017, 0.7], [0.041, 0.4]] }, 0.18), 0.8)),
      wrist: many(5, () => n(w({ modes: low(1.25, [[118, 0.08, 0.5], [190, 0.075, 0.6], [290, 0.07, 0.6]]), crack: k.crack * 1.5, crackT: k.crackT * 2.2, again: [[0.004, 0.5]] }, 0.26), 1)),
      slap: many(4, () => n(w({ modes: low(1.5, [[88, 0.14, 0.9], [142, 0.12, 1], [235, 0.1, 1]]), crack: k.crack * 2, crackT: k.crackT * 3, again: [[0.013, 1.25], [0.018, 0.5]] }, 0.36), 1))
    };
  },
  skates(sr) {
    const S = synth, k = S.SKATE, q = k.pitch, many = (c, f) => Array.from({ length: c }, f), R = Math.random;
    const push = u => u < 0.6 ? Math.pow(u / 0.6, 1.5) : u < 0.66 ? 1.15 : 1.15 * Math.pow(1 - (u - 0.66) / 0.34, 2.4); // weight builds through the push, a flick off the toe, gone
    const stride = many(8, () => S.level(S.ice(sr, 0.3 + R() * 0.07, { env: push, density: k.density, fine: 0.16 * k.air, rough: [38, 0.55], bands: [[430 * q, 620 * q, 1, 1.5 * k.crunch], [1500 * q, 2500 * q, 0.8, 1 * k.cut], [3900 * q, 4700 * q, 1.6, 0.5 * k.air]] }), 0.2));
    const stop = many(5, () => S.level(S.ice(sr, 0.62 + R() * 0.2, { env: u => u < 0.025 ? u / 0.025 : u < 0.3 ? 1 - (u - 0.025) * 0.5 : 0.86 * Math.pow(1 - (u - 0.3) / 0.7, 1.9), density: k.density * 2.2, fine: 0.3 * k.air + 0.05, rough: [52, 0.75], bands: [[760 * q, 330 * q, 0.9, 1.9 * k.crunch], [2700 * q, 1150 * q, 0.7, 1.1 * k.cut], [6200, 3400, 0.8, 0.7 * k.air]] }), 0.3));
    const drag = many(3, () => S.level(S.ice(sr, 0.19, { env: u => Math.pow(u, 0.8) * (u > 0.9 ? (1 - u) * 10 : 1), density: 2600, fine: 0.25, rough: [60, 0.4], bands: [[900, 1500, 0.8, 1], [2600, 3800, 0.9, 0.5]] }), 0.16));
    const glide = [S.level(S.loopable(S.ice(sr, 3.2, { env: () => 1, density: k.density * 0.45, fine: 0.1, rough: [14, 0.6], bands: [[540 * q, 540 * q, 0.9, 0.8 * k.crunch], [2100 * q, 2100 * q, 0.7, 1 * k.cut]] }), sr), 0.16)];
    return { stride, stop, drag, glide, bed: [S.wash(sr, stride)] };
  },
  // everyone else on the ice: pushes scattered at random, no single one standing out
  wash(sr, stride) {
    const S = synth, R = Math.random, N = Math.floor(sr * 5), bed = new Float32Array(N); for (let i = 0; i < 46; i++) { const b = stride[i % stride.length], at = Math.floor(R() * N), g = 0.25 + R() * 0.75, r = 0.85 + R() * 0.25; for (let j = 0; j * r < b.length - 1; j++) bed[(at + j) % N] += b[Math.floor(j * r)] * g; }
    let lp = 0; for (let r = 0; r < 2; r++) for (let i = 0; i < N; i++) { lp += (bed[i] - lp) * 0.3; if (r) bed[i] = lp; }
    return S.level(bed, 0.16);
  },
  // A recording as decoded: without the silence MP3 puts in front, and with its loudest 50 ms at the given level, so that takes match each other and the synthesised sounds
  take(b, sr, loud) {
    let a = 0; while (a < sr * 0.08 && Math.abs(b[a]) < 0.004) a++; const o = b.slice(a), w = Math.floor(sr * 0.05); let e = 0, m = 1e-9, pk = 1e-9;
    for (let i = 0; i < o.length; i++) { e += o[i] * o[i]; if (i >= w) e -= o[i - w] * o[i - w]; m = Math.max(m, e); pk = Math.max(pk, Math.abs(o[i])); }
    const g = Math.min(loud / Math.sqrt(m / w), 1.2 / pk); for (let i = 0; i < o.length; i++) o[i] *= g; return o;
  },
  // Two sounds as one: each at its own speed, the second a moment later
  pair(sr, a, b, ra, rb, gap) {
    const s = Math.floor(gap * sr), o = new Float32Array(Math.ceil(Math.max(a.length / ra, s + b.length / rb)) + 1), put = (x, r, at, g) => { for (let i = 0; i * r < x.length - 1; i++) { const p = i * r, j = Math.floor(p); o[at + i] += (x[j] + (x[j + 1] - x[j]) * (p - j)) * g; } };
    put(a, ra, 0, 1); put(b, rb, s, 0.8); return o;
  },
  // The recordings under the names the game plays, in three groups: always used, with the sticks, with the skates
  recorded(sr, D) {
    const S = synth, all = (k, loud) => D[k].map(b => S.take(b, sr, loud)), stride = all('stride', 0.28), tap = all('tap', 0.14), cut = Math.floor(sr * 0.08), g = D.glide[0];
    return { rink: { boards: all('boards', 0.36), post: all('post', 0.36) },
      // no recording of two sticks meeting: two different taps, a little higher, one right after the other
      stick: { clash: tap.flatMap((a, i) => [1, 2].map(k => S.take(S.pair(sr, a, tap[(i + k) % tap.length], 1.12, 1.27, 0.014 + 0.008 * k), sr, 0.14))), knock: tap, tap: all('tap', 0.1), pass: all('pass', 0.14), catch: all('pass', 0.15), wrist: all('shot', 0.22), slap: all('shot', 0.27) },
      skate: { stride, stop: all('scrape', 0.42), glide: [S.level(S.loopable(g.slice(cut, g.length - cut), sr), 0.16)], bed: [S.wash(sr, stride)] } };
  },
  // Somebody in the crowd by himself, heard where hardly anybody is: a rough voice, open at the mouth, and a pair of gloves. f0: how high, [from, at its highest, at the end]; mouth: what it is shaped by, [Hz at first, Hz at the end, width, level]
  shout(sr, len, f0, mouth) {
    const n = Math.floor(sr * len), o = new Float32Array(n), B = mouth.map(m => ({ m, l: 0, p: 0 })); let ph = 0, wob = 0, lp = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n, t = i / sr; wob += ((Math.random() * 2 - 1) - wob) * 0.004; const f = (u < 0.3 ? f0[0] + (f0[1] - f0[0]) * u / 0.3 : f0[1] + (f0[2] - f0[1]) * (u - 0.3) / 0.7) * (1 + wob * 0.35 + 0.012 * Math.sin(TAU * 5.3 * t)); ph = (ph + f / sr) % 1;
      const x = (Math.exp(-ph * 9) - 0.11) * 1.6 + (Math.random() * 2 - 1) * 0.3, k0 = Math.min(1, u * 2.2); let y = 0;
      for (const q of B) { const k = 2 * Math.sin(Math.PI * Math.min(0.2, (q.m[0] + (q.m[1] - q.m[0]) * k0) / sr)); q.l += k * q.p; const h = x - q.l - q.p * q.m[2]; q.p += k * h; y += q.p * q.m[2] * q.m[3]; }
      lp += (y - lp) * 0.45; o[i] = lp * Math.min(1, t / 0.045) * Math.pow(Math.min(1, (1 - u) / 0.45), 1.4);
    }
    return o;
  },
  mix(...bs) { const n = Math.max(...bs.map(b => b.length)), o = new Float32Array(n); for (const b of bs) for (let i = 0; i < b.length; i++) o[i] += b[i]; return o; },
  norm(b, peak) { let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] / m * 1.25) / Math.tanh(1.25) * peak; return b; },
  rattle(sr, len, g) { // glass and dasher panels shaking after a hit
    const n = Math.floor(sr * len), o = new Float32Array(n); let t0 = 0.018;
    while (t0 < len * 0.85) { const s0 = Math.floor(t0 * sr), f = 900 + Math.random() * 1500, a = g * Math.exp(-t0 / (len * 0.3)) * (0.4 + Math.random() * 0.6); for (let i = s0; i < Math.min(n, s0 + sr * 0.03); i++) { const t = (i - s0) / sr; o[i] += (Math.sin(TAU * f * t) * 0.6 + (Math.random() * 2 - 1) * 0.5) * Math.exp(-t / 0.006) * a; } t0 += 0.014 + Math.random() * 0.026; }
    return o;
  },
  bank(sr) {
    const S = synth, many = (k, f) => Array.from({ length: k }, f), n = S.norm, blow = L => n((() => { const N = Math.floor(sr * L), o = new Float32Array(N), fs = [146.8, 185, 220, 293.7, 147.9], ph = fs.map(() => Math.random()); let lp = 0, l2 = 0; for (let i = 0; i < N; i++) { const t = i / sr, e = Math.min(1, t / 0.07) * Math.min(1, (L - t) / 0.35); let v = 0; fs.forEach((f, k) => { ph[k] += f * (1 + 0.012 * Math.exp(-t * 9)) / sr; const x = ph[k] % 1; v += (x * 2 - 1) * 0.35; }); v = Math.tanh(v * 1.4); lp += (v - lp) * 0.17; l2 += (lp - l2) * 0.22; o[i] = l2 * e; } return o; })(), 0.9);
    return {
      boards: many(5, () => n(S.mix(S.hit(sr, 0.55, [[74, 0.13, 1], [118, 0.1, 1], [187, 0.08, 1], [296, 0.058, 1], [455, 0.036, 0.8]], [[120, 1400, 0.034, 1.6], [1400, 5000, 0.006, 0.7]]), S.rattle(sr, 0.4, 0.3)), 1)),
      body: many(4, () => n(S.mix(S.hit(sr, 0.9, [[52, 0.2, 1.1], [83, 0.16, 1.1], [131, 0.11, 1], [208, 0.08, 0.95], [330, 0.05, 0.7]], [[60, 950, 0.06, 1.7], [500, 2600, 0.02, 0.6]]), S.rattle(sr, 0.75, 0.55)), 1)),
      thud: many(3, () => n(S.hit(sr, 0.22, [[92, 0.05, 1], [150, 0.035, 0.8]], [[80, 900, 0.03, 1.3]]), 0.85)),
      pad: many(4, () => n(S.hit(sr, 0.24, [[118, 0.04, 1], [212, 0.03, 0.9], [410, 0.014, 0.6]], [[150, 1700, 0.022, 1.6]]), 0.95)),
      post: many(3, () => n(S.hit(sr, 1.5, [[1174, 0.42, 0.9], [2710, 0.3, 0.8], [4390, 0.17, 0.5], [6480, 0.09, 0.3], [587, 0.12, 0.4]], [[2000, 9000, 0.003, 1]]), 0.9)),
      net: many(2, () => n(S.scrape(sr, 0.3, 1500, 600, 0.02, 0, 0.5), 0.5)),
      press: many(3, () => n(S.hit(sr, 0.06, [[240, 0.012, 1], [1650, 0.006, 0.7]], [[1200, 6000, 0.0025, 1.2]]), 0.8)), // the shoot button: short and dry, unlike anything on the ice
      swish: many(3, () => S.level(S.ice(sr, 0.375, { env: u => (0.16 * Math.sin(Math.PI * Math.min(1, u / 0.5)) + Math.pow(u, 2.6)) * Math.min(1, (1 - u) / 0.06), density: 0, fine: 1, rough: [18, 0.25], bands: [[360, 1300, 1.3, 1], [900, 2400, 1, 0.3]] }), 0.2)), // a slap shot's wind-up: a breath of air going back, then the stick coming down. As long as CLIPS.slap.pre
      ding: many(2, () => n(S.hit(sr, 1.1, [[1318, 0.34, 1], [2637, 0.24, 0.45], [3951, 0.13, 0.25], [659, 0.1, 0.3]], [[2500, 9000, 0.002, 0.5]]), 0.7)), // target practice: hit, and missed
      dud: many(2, () => n(S.hit(sr, 0.3, [[165, 0.07, 1], [247, 0.05, 0.8], [392, 0.02, 0.4]], [[150, 1200, 0.012, 0.8]]), 0.85)),
      whistle: [n((() => { const N = Math.floor(sr * 0.62), o = new Float32Array(N); let a = 0, b = 0; for (let i = 0; i < N; i++) { const t = i / sr, tr = Math.sin(TAU * 41 * t), e = Math.min(1, t / 0.012) * Math.min(1, (0.62 - t) / 0.07); a += TAU * (3020 + tr * 75) / sr; b += TAU * (3560 + tr * 60) / sr; o[i] = (Math.sin(a) + 0.6 * Math.sin(b) + (Math.random() - 0.5) * 0.35) * (0.72 + 0.28 * tr) * e; } return o; })(), 0.55)],
      horn: [blow(3.1)],
      buzzer: [n((() => { const L = 1.5, N = Math.floor(sr * L), o = new Float32Array(N); let p1 = 0, p2 = 0, lp = 0; for (let i = 0; i < N; i++) { const t = i / sr; p1 += 311 / sr; p2 += 315.5 / sr; const v = (p1 % 1 < 0.5 ? 1 : -1) + (p2 % 1 < 0.5 ? 1 : -1); lp += (v - lp) * 0.28; o[i] = lp * Math.min(1, t / 0.01) * Math.min(1, (L - t) / 0.06); } return o; })(), 0.5)],
      voice: [[[165, 235, 150], 0], [[190, 280, 185], 0], [[140, 205, 128], 0], [[320, 470, 390], 1], [[215, 300, 205], 0]].map(([f, woo]) => S.level(S.shout(sr, woo ? 0.75 : 0.5 + Math.random() * 0.12, f, woo ? [[360, 420, 0.25, 1], [820, 760, 0.2, 0.6], [2500, 2500, 0.15, 0.1]] : [[430, 720, 0.22, 1], [1900, 1250, 0.16, 0.7], [2700, 2550, 0.12, 0.3]]), 0.2)), // "yeah", and a "woo"
      clap: many(6, () => n(S.hit(sr, 0.09, [[620 + Math.random() * 260, 0.006, 0.5]], [[500, 2100, 0.011, 1.5], [1500, 5200, 0.004, 0.7]]), 0.7)),
      toot: [blow(0.8)] // the horn, by somebody who feels a little silly doing it
    };
  },
  room(sr) { // arena impulse: a few slaps off the far boards and roof, then a dark tail
    const L = 1.9, N = Math.floor(sr * L), ch = [new Float32Array(N), new Float32Array(N)];
    for (const o of ch) { let lp = 0; for (let i = 0; i < N; i++) { const t = i / sr, k = 0.42 * Math.exp(-t * 1.3) + 0.05; lp += ((Math.random() * 2 - 1) - lp) * k; o[i] = t < 0.018 ? 0 : lp * Math.exp(-t / 0.42) * 0.5; } for (const at of [0.031, 0.052, 0.079, 0.118, 0.161]) { const i0 = Math.floor((at + Math.random() * 0.008) * sr); for (let i = 0; i < 90; i++) o[i0 + i] += (Math.random() * 2 - 1) * Math.exp(-i / 22) * (0.75 - at * 2.6); } }
    return ch;
  }
};

const clamp01 = v => Math.max(0, Math.min(1, v));
class Sound {
  constructor() { this.on = true; this.ctx = null; this.mood = 0; this.was = {}; this.lastStr = 0; }
  // The waveforms take a moment to compute, so they are made in small steps while the menu is up.
  prepare() { this.decode(); const T = this.todo = [() => synth.bank(SR), () => synth.sticks(SR), () => synth.skates(SR), () => ({ room: synth.room(SR) })], go = () => { if (!T.length) return; this.step(); setTimeout(go, 60); }; setTimeout(go, 400); }
  decode() {
    const C = root.OfflineAudioContext || root.webkitOfflineAudioContext, H = root.HockeySamples; if (!C || !H) return;
    try {
      const c = new C(1, 1, SR), one = s => new Promise((ok, no) => c.decodeAudioData(Uint8Array.from(atob(s), x => x.charCodeAt(0)).buffer, b => ok(b.getChannelData(0)), no)), D = {};
      Promise.all(Object.keys(H).map(k => Promise.all(H[k].map(one)).then(L => { D[k] = L; }))).then(() => { this.real = synth.recorded(SR, D); if (this.ctx) this.record(); }).catch(() => {}); // without them the synthesised ones play on
    } catch (e) { }
  }
  // put the recordings in place of the synthesised sounds
  record() {
    const R = this.real; if (!R) return; this.load(R.rink); this.b.boards.wet = 0.3; // these were recorded in a rink and bring its echo along
    this.load(R.stick); this.b.pass.wet = this.b.catch.wet = 0.4; this.load(R.skate); if (this.edge) this.edges();
  }
  step() { const B = this.todo.shift()(); this.raw = Object.assign(this.raw || {}, B); }
  start() { // must be called from a tap
    if (this.ctx) { this.ctx.resume(); return; }
    const C = root.AudioContext || root.webkitAudioContext; if (!C) return;
    try {
      if (!this.todo) this.prepare(); while (this.todo.length) this.step();
      const c = this.ctx = new C({ latencyHint: 'interactive' }), sr = c.sampleRate, room = this.raw.room; this.b = {}; delete this.raw.room; this.load(this.raw); this.raw = null; this.record();
      this.out = c.createGain(); this.out.gain.value = this.on ? 0.95 : 0; const lim = c.createDynamicsCompressor(); lim.threshold.value = -7; lim.ratio.value = 5; lim.attack.value = 0.004; lim.release.value = 0.12; const sg = c.createGain(), sh = c.createWaveShaper(), cu = new Float32Array(1025); sg.gain.value = 0.6; for (let i = 0; i < 1025; i++) cu[i] = Math.tanh((i / 512 - 1) * 1.7) / 0.935 * 0.95; sh.curve = cu; this.out.connect(lim); lim.connect(sg); sg.connect(sh); sh.connect(c.destination); // rounds off peaks instead of clipping
      this.dry = c.createGain(); this.dry.connect(this.out); this.wet = c.createGain(); this.wet.gain.value = 0.55; const cv = c.createConvolver(), [l, r] = room, ib = c.createBuffer(2, l.length, sr); ib.copyToChannel(l, 0); ib.copyToChannel(r, 1); cv.normalize = true; cv.buffer = ib; this.wet.connect(cv); cv.connect(this.out);
      // the crowd, the carrier's edges and the rest of the skaters run all the time, only their level moves
      const nb = c.createBuffer(2, sr * 5, sr); for (let k = 0; k < 2; k++) { const d = nb.getChannelData(k); let a = 0, s = 0; for (let i = 0; i < d.length; i++) { a += ((Math.random() * 2 - 1) - a) * 0.12; if (i % 900 === 0) s = Math.random(); d[i] = a * (0.75 + s * 0.5); } for (let i = 0; i < 4000; i++) { const q = i / 4000; d[d.length - 4000 + i] = d[d.length - 4000 + i] * (1 - q) + d[i] * q; } }
      this.crowd = this.loop(nb, 480, 0.5); this.roar = this.loop(nb, 1050, 0.7); this.edges();
    } catch (e) { this.ctx = null; }
  }
  load(B) { const c = this.ctx; for (const k in B) this.b[k] = B[k].map(a => { const b = c.createBuffer(1, a.length, SR); b.copyToChannel(a, 0); return b; }); }
  loop(b, f, q, type) { const c = this.ctx, s = c.createBufferSource(); s.buffer = b; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.out); s.start(0, Math.random() * 3); return { g, fl, s }; }
  edges() { for (const l of [this.edge, this.bed]) if (l) { l.s.stop(); l.g.disconnect(); } this.edge = this.loop(this.b.glide[0], 5200, 0.5, 'lowpass'); this.bed = this.loop(this.b.bed[0], 3800, 0.5, 'lowpass'); }
  quiet() { const c = this.ctx; if (this.few) for (const s of this.few.splice(0)) try { s.stop(); } catch (e) { } if (c) for (const l of [this.crowd, this.roar, this.edge, this.bed]) l.g.gain.setTargetAtTime(0, c.currentTime, 0.08); }
  set(on) { this.on = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? 0.95 : 0, this.ctx.currentTime, 0.03); }
  play(k, vol, x, rate, wet, delay, far) {
    const c = this.ctx; if (!c || !this.on || vol < 0.012) return; const L = this.b[k], s = c.createBufferSource(), n = L.length; let i = Math.floor(Math.random() * n); if (n > 1 && i === this.was[k]) i = (i + 1 + Math.floor(Math.random() * (n - 1))) % n; this.was[k] = i; s.buffer = L[i]; if (L.wet) wet *= L.wet; // never the same take twice in a row
    s.playbackRate.value = (rate || 1) * (0.95 + Math.random() * 0.1);
    const g = c.createGain(); g.gain.value = vol; let o = g; if (far) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 9000 / (1 + far / 9); s.connect(f); f.connect(g); } else s.connect(g); if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.75, Math.min(0.75, (x || 0) / 55)); g.connect(p); o = p; }
    o.connect(this.dry); if (wet) { const w = c.createGain(); w.gain.value = wet; o.connect(w); w.connect(this.wet); } s.start(c.currentTime + (delay || 0)); return s;
  }
  // How full the house is, 0 to 1: a full one is as loud on the pond as in an arena, and with hardly anybody there one hears next to nothing. Without a number it is full, and nobody is heard by himself
  seat(fill) { this.fill = fill; this.house = fill === undefined ? 1 : Math.pow(clamp01(fill), 1.2); }
  // a goal of the home team before a house that is nearly empty: a few voices and gloves, each by himself. A roar covers them, so the fuller it is the fainter each of them
  handful(late) {
    const f = this.fill; if (f === undefined || f > 0.75) return; const R = Math.random, g = 0.11 * (1 - f), n = Math.round(2 + 6 * f), add = (...a) => { const s = this.play(...a); if (s) this.few.push(s); }; this.few = (this.few || []).slice(-60); // one of them at once, the others when the horn is over
    for (let i = 0; i < n; i++) add('voice', g * (0.7 + R() * 0.5), (R() - 0.5) * 110, 0.92 + R() * 0.16, 0.5, late + (i ? 0.95 + i * 0.22 : 0.1) + R() * 0.15, 6 + R() * 12);
    for (let i = 0; i < Math.min(n, 4); i++) { const x = (R() - 0.5) * 110, far = 6 + R() * 12, gap = 0.19 + R() * 0.07, to = late + 2.2 + R() * 1.2; for (let t = late + 0.8 + R() * 0.4; t < to; t += gap * (0.93 + R() * 0.14)) add('clap', g * 0.9 * (0.7 + R() * 0.5), x, 1, 0.5, t, far); }
  }
  // sounds far from the play are quieter
  near(e, M) { const p = M.puck, d = Math.hypot(e.x - p.x, e.y - p.y); return 1 / (1 + Math.pow(d / 26, 2)); }
  // slow: how fast a goal replay is running, so that the swish still ends on the shot
  event(e, M, slow) {
    if (!this.ctx) return; const q = this.near(e, M), v = e.v || 0, me = e.p && M.puck.c === e.p, d = Math.hypot(e.x - M.puck.x, e.y - M.puck.y);
    switch (e.k) {
      case 'stride': // the carrier up close, the two or three around him softer, the rest only in the background wash
        if (me) this.play('stride', 0.15 + e.push * 0.11, e.x, 0.92 + v * 0.007, 0.12); else if (d < 22 && this.ctx.currentTime - this.lastStr > 0.13) { this.lastStr = this.ctx.currentTime; this.play('stride', 0.15 / (1 + (d / 9) * (d / 9)) * (0.5 + e.push * 0.5), e.x, 0.9 + v * 0.007, 0.2, 0, d); } break;
      case 'stop': // one stop at a time, and only near the play
        if ((me || d < 26) && this.ctx.currentTime - (this.lastStop || -1) > (me ? 0.15 : 0.6)) { this.lastStop = this.ctx.currentTime; this.play('stop', clamp01((v - 6) / 20) * (me ? 0.42 : 0.27 / (1 + (d / 14) * (d / 14))), e.x, 1.1 - v * 0.006, 0.25, 0, me ? 0 : d); if (this.real && v > 14) this.play('stop', clamp01((v - 6) / 20) * (me ? 0.28 : 0.18 / (1 + (d / 14) * (d / 14))), e.x, 0.95, 0.25, 0.14, me ? 0 : d); } break; // the recorded scrapes are short: a hard stop takes two
      case 'tap': this.play('tap', 0.13 + v * 0.05, e.x, 1, 0.2); break;
      case 'wind': if (e.snap) this.play('drag', 0.22, e.x, 1, 0.15); else this.play('swish', 0.26, e.x, slow || 1, 0.2); break;
      case 'pass': this.play('pass', 0.62 + v / 210, e.x, 0.96 + v / 1400, 0.6); break;
      case 'dump': if (e.firm) this.play('wrist', 1.05, e.x, 0.9, 0.6); /* a clear: hard, deeper than a shot */ if (e.slap) { this.play('slap', 1.1, e.x, 0.98, 0.7); if (!this.real) this.play('thud', 0.45, e.x, 0.8, 0.4); } break;
      case 'catch': this.play(v < 24 ? 'tap' : 'catch', Math.min(1.25, 0.35 + v / 75), e.x, 0.94 + v / 1100, 0.7); break;
      case 'shot': this.play(e.slap ? 'slap' : 'wrist', e.slap ? 1.3 : 0.95, e.x, e.slap ? 0.94 : 1, e.slap ? 0.75 : 0.5); if (e.slap && !this.real) this.play('thud', 0.5, e.x, 0.8, 0.4); this.mood = Math.min(1, this.mood + 0.3); break;
      case 'boards': if (e.body) this.play('body', Math.min(0.5, v / 90) * q, e.x, 1.1, 0.6); else this.play('boards', Math.min(1, 0.1 + v / 75), e.x, 1.08 - v / 900, 0.7); break;
      case 'hit': // the bigger the hit, the deeper the thump, and the crowd likes it
        if (e.boards) { this.play('body', Math.min(1.2, 0.5 + v / 40), e.x, e.big ? 0.88 : 1, 0.9); if (e.big) this.play('boards', 0.8, e.x, 0.8, 0.9, 0.03); } this.play('thud', Math.min(1.1, 0.4 + v / 45), e.x, e.big ? 0.82 : 1, 0.5); if (e.big) { this.play('body', 0.5, e.x, 1.15, 0.5, 0.26); this.play('clash', 0.4, e.x, 0.9, 0.4, 0.3); }
        this.mood = Math.min(1, this.mood + (e.big ? 0.75 : 0.25)); break;
      case 'save': this.play('pad', e.how === 'glove' ? 1 : 0.95, e.x, { glove: 1.75, blocker: 1.5, stick: 1.35, chest: 0.72 }[e.how] || 1, 0.5); this.mood = Math.min(1, this.mood + 0.35); break;
      case 'pad': case 'block': this.play('pad', Math.min(0.8, 0.25 + v / 160), e.x, 1.1, 0.4); break;
      case 'rim': this.play('body', Math.min(0.5, v / 110), e.x, 1.15, 0.6); this.play('pad', Math.min(0.7, 0.2 + v / 140), e.x, 1.15, 0.4); if (!e.stop) this.play('boards', Math.min(0.5, v / 130), e.x, 1.1, 0.6, 0.05); break; // body and skate against the boards, and the puck into them
      case 'post': this.play('post', Math.max(0.12, Math.min(1.4, v / 100)), e.x, 1, 0.8); if (e.in) { this.mood = 0; this.held = 0.4; } else if (v > 50) this.mood = 1; break; // the harder, the louder. Off the iron and in, the house holds its breath: first the ping, then the crowd, then the horn
      case 'net': this.play('net', 0.3, e.x, 1, 0.2); this.play('thud', 0.25, e.x, 1.6, 0.2); break;
      case 'poke': case 'deflect': case 'steal': case 'tip': case 'battle': this.play(e.k !== 'battle' && this.real ? 'knock' : 'clash', Math.min(0.6, 0.22 + v / 160), e.x, 1, 0.3); break;
      case 'down': this.play('tap', 0.5, e.x, 0.8, 0.4); break;
      case 'faceoff': this.play('clash', 0.6, e.x, 0.9, 0.3); this.play('clash', 0.5, e.x, 1.1, 0.3, 0.05); break;
      case 'whistle': this.play('whistle', 0.4, e.x, 1, 0.6); break;
      case 'goal': { const own = M.user < 0 || (e.team === M.user) !== !!this.away; /* away: whose goal the house is glad about is the other way round */ this.play('net', 0.6, e.x, 1, 0.3, e.g.iron ? 0.07 : 0); this.play(own && this.fill < 0.5 ? 'toot' : 'horn', (own ? 0.6 : 0.2) * (this.fill === undefined ? 1 : 0.4 + 0.6 * this.house) /* in a rink that is not half full it is short, or it would cover the few who are there */, 0, 1, 0.7, e.g.iron ? 0.8 : 0.35); if (own && !this.away) this.handful(e.g.iron ? 0.4 : 0); this.mood = own || !this.away ? 1 : 0.2; this.cheer = own ? this.fill === undefined ? 4 : 1.6 + 2.4 * this.fill : this.away ? 0.3 : 1; break; }
      case 'mark': // target practice. A one-timer rings twice, the second time higher
        if (e.r.hit) { this.play('ding', 0.5, 0, 1, 0.4); if (e.r.one) this.play('ding', 0.5, 0, 1.335, 0.4, 0.13); this.play('net', 0.5, e.x, 1, 0.3); this.mood = 0.8; this.cheer = e.r.one ? 1.6 : 0.8; } else this.play('dud', 0.6, 0, 1, 0.3); break;
      case 'buzzer': this.play('buzzer', 0.4, 0, 1, 0.8); break;
    }
  }
  frame(M, dt) {
    const c = this.ctx; if (!c) return; const p = M.puck, danger = M.state === 'play' ? Math.max(0, (Math.abs(p.y) - 45) / 45) * 0.35 : 0;
    const hush = this.held > 0 ? 0 : 1; if (!hush) this.held -= dt; else { this.cheer = Math.max(0, (this.cheer || 0) - dt); this.mood = Math.max(danger, this.mood - dt * 0.45); } const t = c.currentTime;
    const h = this.house === undefined ? 1 : this.house; /* how loud the crowd is: less than 1 only where the rink of a career is not full, and in target practice */ this.crowd.g.gain.setTargetAtTime((0.085 * (hush ? 1 : 0.4) + hush * (this.mood * 0.12 + (this.cheer > 0 ? 0.35 : 0))) * h, t, hush ? 0.25 : 0.05); this.roar.g.gain.setTargetAtTime(hush * (this.mood * 0.11 + (this.cheer > 0 ? 0.5 : 0)) * h, t, hush ? 0.18 : 0.05);
    const k = p.c, s = k ? Math.hypot(k.vx, k.vy) : 0; let turn = 0; if (k) { const a = Math.atan2(k.vy, k.vx); turn = Math.abs(Math.atan2(Math.sin(a - (this.la || a)), Math.cos(a - (this.la || a)))) / Math.max(dt, 0.004); this.la = a; } this.turn = (this.turn || 0) * 0.85 + turn * 0.15;
    const live = M.state === 'play'; let push = 0; for (const p of M.players) push += p.pushing; push /= 10;
    this.edge.g.gain.setTargetAtTime(live && k ? Math.min(0.11, s * 0.0012 + this.turn * s * 0.0017) : 0, t, 0.06); this.edge.fl.frequency.setTargetAtTime(1500 + s * 110, t, 0.08); this.bed.g.gain.setTargetAtTime(live ? 0.015 + push * 0.045 : 0, t, 0.25);
  }
}
root.HockeySound = Sound; Sound.synth = synth;
})(typeof window !== 'undefined' ? window : globalThis);
