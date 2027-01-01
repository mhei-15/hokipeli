// Sticks, shots, skates, the boards, the post and the crowd are recordings (js/samples.js). Everything else is synthesised here at start-up,
// and so are those to play on with if the recordings do not load. synth.* are pure functions so they can be checked outside a browser.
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
    return { stride, stop, drag, bed: [S.wash(sr, stride)] };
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
  // The recordings under the names the game plays. gain: louder than their level says, so that to the ear they are as loud as others of their kind; wet: how much of the hall they get, as some bring that of their rink along
  recorded(sr, D) {
    const S = synth, all = (k, loud, more) => Object.assign(D[k].map(b => S.take(b, sr, loud)), more), stride = all('stride', 0.28), old = all('old', 0.14), tap = all('tap', 0.1), pass = all('pass', 0.15, { gain: 1.4 });
    return { tap, knock: tap, pass, catch: pass, wrist: all('shot', 0.22), slap: all('shot', 0.27), post: all('post', 0.36, { gain: 0.75, wet: 1.6 }), boards: all('boards', 0.36, { gain: 1.9, wet: 0.5 }), bang: all('bang', 0.36, { wet: 0.3 }), fall: all('old', 0.1),
      // no recording of two sticks meeting: two different taps, a little higher, one right after the other
      clash: old.flatMap((a, i) => [1, 2].map(k => S.take(S.pair(sr, a, old[(i + k) % old.length], 1.12, 1.27, 0.014 + 0.008 * k), sr, 0.14))), stride, stop: all('scrape', 0.42), bed: [S.wash(sr, stride)] };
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

const clamp01 = v => Math.max(0, Math.min(1, v)), R = () => Math.random();
// Which kind a sound is, by its name. Each kind has a line of its own to the speaker. What is not here is 'rest': whistle, horn, net, saves
const OF = { tap: 'stick', knock: 'stick', stride: 'skate', stop: 'skate', pass: 'pass', catch: 'pass', wrist: 'shot', slap: 'shot', swish: 'shot', drag: 'shot', post: 'post', boards: 'boards', bang: 'boards', body: 'hit', thud: 'hit', clash: 'hit', fall: 'hit', voice: 'crowd', clap: 'crowd', press: 'page', ding: 'page', dud: 'page' }, KINDS = ['crowd', 'stick', 'skate', 'pass', 'shot', 'post', 'boards', 'hit', 'rest', 'page'];
// The game is heard as on TV: the crowd is large and the ice further away, but shots, boards and iron carry, as the microphones of a broadcast hang there.
// on: how loud each kind is, to: nothing above so many Hz, wet: how much of the hall, wide: how far left and right it goes. 'page' is no sound of the rink, but of a button
const TV = { wet: 1.5, wide: 0.5, on: { crowd: 1.9, stick: 0.5, skate: 0.45, pass: 0.8, shot: 0.95, rest: 0.9 }, to: { stick: 6500, skate: 5500, pass: 9000 } };
const LIKE = { bang: 'boards', knock: 'clash', fall: 'tap' }; // what stands in when there are no recordings
const LEVEL = 0.336, ROUND = 22; // the recorded crowd: how loud, and how many seconds of it go round. The clip has a tenth more at both ends, as MP3 puts silence in front
const HARD = 70; // ft/s straight into the boards: a slap shot, a hard wrist shot, a slapped clear, some 7 of 43 times a game. They bang deeper than all the others
class Sound {
  constructor() { this.on = true; this.ctx = null; this.mood = 0; this.was = {}; this.lastStr = 0; this.mic = TV; this.calls = []; this.oohT = 0; this.foot = new WeakMap(); }
  // The waveforms take a moment to compute, so they are made in small steps while the menu is up.
  prepare() { this.decode(); const T = this.todo = [() => synth.bank(SR), () => synth.sticks(SR), () => synth.skates(SR), () => ({ room: synth.room(SR) })], go = () => { if (!T.length) return; this.step(); setTimeout(go, 60); }; setTimeout(go, 400); }
  // the short ones first, all at once. The crowd is large, so it comes after them, one clip after the other: nothing waits for it
  decode() {
    const C = root.OfflineAudioContext || root.webkitOfflineAudioContext, H = root.HockeySamples; if (!C || !H) return;
    try {
      const c = new C(1, 1, SR), one = s => new Promise((ok, no) => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < u.length; i++) u[i] = t.charCodeAt(i); c.decodeAudioData(u.buffer, ok, no); }), D = {}, big = ['house', 'ooh', 'roar'];
      Promise.all(Object.keys(H).filter(k => !big.includes(k)).map(k => Promise.all(H[k].map(one)).then(L => { D[k] = L.map(b => b.getChannelData(0)); }))).then(() => { this.real = synth.recorded(SR, D); if (this.ctx) this.record(); }).catch(() => {}) // without them the synthesised ones play on
        .then(async () => { const F = {}; for (const k of big) { F[k] = []; for (const s of H[k]) F[k].push(await one(s)); } this.fans = F; if (this.ctx) this.seats(); }).catch(() => {});
    } catch (e) { }
  }
  // put the recordings in place of the synthesised sounds
  record() { if (this.real) { this.load(this.real); this.others(); } }
  step() { const B = this.todo.shift()(); this.raw = Object.assign(this.raw || {}, B); }
  start() { // must be called from a tap
    if (this.ctx) { this.ctx.resume(); return; }
    const C = root.AudioContext || root.webkitAudioContext; if (!C) return;
    try {
      if (!this.todo) this.prepare(); while (this.todo.length) this.step();
      const c = this.ctx = new C({ latencyHint: 'interactive' }), sr = c.sampleRate, room = this.raw.room; this.b = {}; delete this.raw.room; this.load(this.raw); this.raw = null;
      this.out = c.createGain(); this.out.gain.value = this.on ? 0.95 : 0; const lim = c.createDynamicsCompressor(); lim.threshold.value = -7; lim.ratio.value = 5; lim.attack.value = 0.004; lim.release.value = 0.12; const sg = c.createGain(), sh = c.createWaveShaper(), cu = new Float32Array(1025); sg.gain.value = 0.6; for (let i = 0; i < 1025; i++) cu[i] = Math.tanh((i / 512 - 1) * 1.7) / 0.935 * 0.95; sh.curve = cu; this.out.connect(lim); lim.connect(sg); sg.connect(sh); sh.connect(c.destination); // rounds off peaks instead of clipping
      this.dry = c.createGain(); this.dry.connect(this.out); this.wet = c.createGain(); this.wet.gain.value = 0.55; const cv = c.createConvolver(), [l, r] = room, ib = c.createBuffer(2, l.length, sr); ib.copyToChannel(l, 0); ib.copyToChannel(r, 1); cv.normalize = true; cv.buffer = ib; this.wet.connect(cv); cv.connect(this.out); this.lines();
      // the crowd and the rest of the skaters run all the time, only their level moves
      this.real ? this.record() : this.others(); this.seats();
    } catch (e) { this.ctx = null; }
  }
  // a line for each kind: dry is what comes straight, wet what goes to the hall, and run is for what runs all the time
  lines() {
    const c = this.ctx, V = this.mic; this.line = {};
    for (const k of KINDS) { const L = this.line[k] = { dry: c.createGain(), lp: c.createBiquadFilter(), wet: c.createGain(), run: c.createGain() }, on = V.on[k] || 1; L.dry.gain.value = on; L.wet.gain.value = k === 'page' ? 1 : on * V.wet; L.lp.type = 'lowpass'; L.lp.frequency.value = V.to[k] || c.sampleRate / 2; L.lp.Q.value = -3.01; L.run.connect(L.dry); L.dry.connect(L.lp); L.lp.connect(this.dry); L.wet.connect(this.wet); }
  }
  load(B) { const c = this.ctx; for (const k in B) this.b[k] = Object.assign(B[k].map(a => { const b = c.createBuffer(1, a.length, SR); b.copyToChannel(a, 0); return b; }), { gain: B[k].gain, wet: B[k].wet }); }
  // from, len: the part that goes round, in seconds, if not all of it
  loop(kind, b, f, q, type, from = 0, len = 0) { const c = this.ctx, s = c.createBufferSource(); s.buffer = b; s.loop = true; if (len) { s.loopStart = from; s.loopEnd = from + len; } const g = c.createGain(); g.gain.value = 0; let fl = s; if (f) { fl = c.createBiquadFilter(); fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q; s.connect(fl); } fl.connect(g); g.connect(this.line[kind].run); s.start(0, from + R() * (len || 3)); return { g, s }; }
  end(l) { if (l) { const t = this.ctx.currentTime; l.g.gain.setTargetAtTime(0, t, 0.1); l.s.stop(t + 0.7); } }
  others() { this.end(this.bed); this.bed = this.loop('skate', this.b.bed[0], 3800, 1, 'lowpass'); }
  // the crowd: the recorded one, or a synthesised one until that is there
  seats() {
    const c = this.ctx, F = this.fans; this.end(this.crowd); this.end(this.roar); this.roar = null;
    if (F) { this.crowd = this.loop('crowd', F.house[0], 0, 0, '', 0.1, ROUND); this.shout = c.createGain(); this.shout.connect(this.line.crowd.run); return; }
    const sr = c.sampleRate, nb = c.createBuffer(2, sr * 5, sr); for (let k = 0; k < 2; k++) { const d = nb.getChannelData(k); let a = 0, s = 0; for (let i = 0; i < d.length; i++) { a += ((Math.random() * 2 - 1) - a) * 0.12; if (i % 900 === 0) s = Math.random(); d[i] = a * (0.75 + s * 0.5); } for (let i = 0; i < 4000; i++) { const q = i / 4000; d[d.length - 4000 + i] = d[d.length - 4000 + i] * (1 - q) + d[i] * q; } }
    this.crowd = this.loop('crowd', nb, 480, 0.5); this.roar = this.loop('crowd', nb, 1050, 0.7);
  }
  // back: it goes on in a moment, as after a pause, and with it whatever the crowd was at
  quiet(back) { const c = this.ctx; if (this.few) for (const s of this.few.splice(0)) try { s.stop(); } catch (e) { } if (!c) return; const t = c.currentTime; for (const l of [this.crowd, this.roar, this.bed]) if (l) l.g.gain.setTargetAtTime(0, t, 0.08); if (back) { if (this.shout) this.shout.gain.setTargetAtTime(0, t, 0.08); return; } for (const o of this.calls.splice(0)) { o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, 0.08); o.s.stop(t + 0.6); } }
  set(on) { this.on = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? 0.95 : 0, this.ctx.currentTime, 0.03); }
  play(k, vol, x, rate, wet, delay, far) { if (this.ctx) return this.put(OF[k] || 'rest', this.b[k] || this.b[LIKE[k]], k, vol, x, rate, wet, delay, far); }
  // on a screen, such as something new out of its box in the shop: near, and not from the rink
  close(k, vol, rate) { if (this.ctx) return this.put('page', this.b[k] || this.b[LIKE[k]], k, vol, 0, rate, 0.15); }
  // one of the takes L onto the line of its kind, never the same one twice in a row
  put(kind, L, k, vol, x, rate, wet, delay, far) {
    const c = this.ctx; if (!c || !this.on || !L || vol < 0.012) return; const s = c.createBufferSource(), n = L.length, l = this.line[kind]; let i = Math.floor(Math.random() * n); if (n > 1 && i === this.was[k]) i = (i + 1 + Math.floor(Math.random() * (n - 1))) % n; this.was[k] = i; s.buffer = L[i]; vol *= L.gain || 1; if (L.wet) wet *= L.wet;
    s.playbackRate.value = (rate || 1) * (0.95 + Math.random() * 0.1);
    const g = c.createGain(); g.gain.value = vol; let o = g; if (far) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 9000 / (1 + far / 9); s.connect(f); f.connect(g); } else s.connect(g); if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, Math.max(-0.75, Math.min(0.75, (x || 0) / 55)) * this.mic.wide)); g.connect(p); o = p; }
    o.connect(l.dry); if (wet) { const w = c.createGain(); w.gain.value = wet; o.connect(w); w.connect(l.wet); } s.start(c.currentTime + (delay || 0)); s.loud = g.gain; return s;
  }
  // How full the house is, 0 to 1: a full one is as loud on the pond as in an arena, and with hardly anybody there one hears next to nothing. Without a number it is full, and nobody is heard by himself
  seat(fill) { this.fill = fill; this.house = fill === undefined ? 1 : Math.pow(clamp01(fill), 1.2); }
  // a goal of the home team before a house that is nearly empty: a few voices and gloves, each by himself. A roar covers them, so the fuller it is the fainter each of them
  handful(late) {
    const f = this.fill; if (f === undefined || f > 0.75) return; const R = Math.random, g = 0.11 * (1 - f), n = Math.round(2 + 6 * f), add = (...a) => { const s = this.play(...a); if (s) this.few.push(s); }; this.few = (this.few || []).slice(-60); // one of them at once, the others when the horn is over
    for (let i = 0; i < n; i++) add('voice', g * (0.7 + R() * 0.5), (R() - 0.5) * 110, 0.92 + R() * 0.16, 0.5, late + (i ? 0.95 + i * 0.22 : 0.1) + R() * 0.15, 6 + R() * 12);
    for (let i = 0; i < Math.min(n, 4); i++) { const x = (R() - 0.5) * 110, far = 6 + R() * 12, gap = 0.19 + R() * 0.07, to = late + 2.2 + R() * 1.2; for (let t = late + 0.8 + R() * 0.4; t < to; t += gap * (0.93 + R() * 0.14)) add('clap', g * 0.9 * (0.7 + R() * 0.5), x, 1, 0.5, t, far); }
  }
  // Stick handling like hands. The game says "tap" each time the puck has got as far to one side as it goes, which is when the blade stops it: every quarter of a second to the dot.
  // So a few hundredths late now and then, loud on the forehand and soft on the backhand, some not heard at all, a rattle here and there, and nothing while he only pushes it along in front of him
  hands(e, M, L = this.b.tap) {
    const p = e.p; if (p.rush > 0.55) return; const fore = Math.sin(p.dribble) * (p.a.left ? 1 : -1) > 0, moving = Math.min(1, Math.hypot(p.ax, p.ay) / 28); if (R() < (fore ? 0.08 : 0.38) + (e.v < 0.5 ? 0.15 : 0)) return;
    const vol = (0.12 + e.v * 0.06) * (fore ? 1.2 : 0.65) * (0.45 + R() * 0.8 + moving * 0.35) * (p.deke > 0 ? 1.5 : 1), at = R() * R() * 0.07;
    this.put('stick', L, 'tap', vol, e.x, (fore ? 0.95 : 1.1) * (0.97 + R() * 0.06), 0.2, at, fore ? 0 : 5); if (R() < 0.16) this.put('stick', L, 'tap', vol * 0.4, e.x, 1.12, 0.2, at + 0.055 + R() * 0.05, 5);
  }
  // Strides by how hard he pushes: left and right not alike, the first ones out of a stop deep and slow, soft ones hardly there. Of the others only the hard ones, the further away the duller
  push(e, M, L = this.b.stride) {
    const p = e.p, me = p && M.puck.c === p, d = Math.hypot(e.x - M.puck.x, e.y - M.puck.y), v = e.v || 0, u = Math.max(0, Math.min(1.3, e.push)), f = !this.foot.get(p); this.foot.set(p, f);
    const t = this.ctx.currentTime; if (!me && (u < 0.4 || d > 30 || t - this.lastStr < 0.1)) return; if (!me) this.lastStr = t;
    const vol = me ? 0.05 + 0.24 * Math.pow(u, 1.5) : 0.2 * Math.pow(u, 1.5) / (1 + d * d / 90); this.put('skate', L, 'stride', vol * (0.8 + R() * 0.4), e.x + (f ? 3 : -3), (0.86 + v * 0.008) * (f ? 1.05 : 0.95), 0.18, R() * 0.02, me ? 0 : d);
  }
  // The recorded crowd does what it does because something has happened. A save, iron, a big hit, sometimes a shot: an "ooh", not two at once. A goal the house is glad about: a roar, the shorter the
  // fewer they are. One it is not glad about: a groan. What: which of the two, vol: how loud, at: how soon, for: how many seconds, if not all of it
  stirs(e, M) {
    const t = this.ctx.currentTime, h = this.house === undefined ? 1 : this.house, goal = e.k === 'goal', loud = 0.8 + R() * 0.4;
    if (goal || e.k === 'mark' && e.r.hit) { this.oohT = t + (goal ? 6 : 1.5); const at = goal && e.g.iron ? 0.4 : 0; return !goal ? { what: 'roar', vol: 0.8 * h, at, for: this.cheer } : this.glad(e, M) ? { what: 'roar', vol: h, at, for: this.cheer < 4 ? this.cheer : 0 } : { what: 'ooh', vol: (this.away ? 0.3 : 0.6) * h, at: at + 0.12 }; }
    const ooh = { save: 0.8, post: e.in ? 0 : 1, hit: e.big ? 0.8 : 0.2, shot: e.slap ? 0.5 : 0.25 }[e.k]; if (!ooh || t < this.oohT || R() > ooh) return null; this.oohT = t + 2.6; return { what: 'ooh', vol: (0.3 + 0.35 * ooh) * loud * h, at: 0.12 };
  }
  cry(o, F, to, gain, dice) {
    const c = this.ctx, L = F[o.what], n = L.length, k = o.what + (F.id || ''), t = c.currentTime + o.at; if (o.vol * gain < 0.004) return; let i = Math.floor(dice() * n); if (n > 1 && i === this.was[k]) i = (i + 1) % n; this.was[k] = i;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = L[i]; g.gain.value = 0; g.gain.setTargetAtTime(o.vol * gain, t, 0.09); s.connect(g); g.connect(to); s.start(t, o.what === 'roar' ? 0.3 : 0.5); if (o.for) { g.gain.setTargetAtTime(0, t + o.for, 0.6); s.stop(t + o.for + 4); } this.calls = this.calls.slice(-12); this.calls.push({ s, g }); return s;
  }
  stir(e, M) { if (!this.fans || !this.on) return; const o = this.stirs(e, M); if (o) this.cry(o, this.fans, this.shout, LEVEL, R); return o; }
  // the house is glad without a goal: as the credits of a career begin
  hail(M) { if (!this.ctx) return; this.mood = 1; this.cheer = this.fill === undefined ? 4 : 1.6 + 2.4 * this.fill; this.handful(0); this.stir({ k: 'goal', team: M.user, g: {} }, M); }
  // whether the house is glad about a goal: whose it has to be is the other way round in an away game
  glad(e, M) { return M.user < 0 || (e.team === M.user) !== !!this.away; }
  // sounds far from the play are quieter
  near(e, M) { const p = M.puck, d = Math.hypot(e.x - p.x, e.y - p.y); return 1 / (1 + Math.pow(d / 26, 2)); }
  // slow: how fast a goal replay is running, so that the swish still ends on the shot
  event(e, M, slow) { if (!this.ctx) return; this.sort(e, M, slow); this.stir(e, M); }
  sort(e, M, slow) {
    const q = this.near(e, M), v = e.v || 0, me = e.p && M.puck.c === e.p, d = Math.hypot(e.x - M.puck.x, e.y - M.puck.y);
    switch (e.k) {
      case 'stride': this.push(e, M); break;
      case 'stop': // one stop at a time, and only near the play
        if ((me || d < 26) && this.ctx.currentTime - (this.lastStop || -1) > (me ? 0.15 : 0.6)) { this.lastStop = this.ctx.currentTime; this.play('stop', clamp01((v - 6) / 20) * (me ? 0.42 : 0.27 / (1 + (d / 14) * (d / 14))), e.x, 1.1 - v * 0.006, 0.25, 0, me ? 0 : d); if (this.real && v > 14) this.play('stop', clamp01((v - 6) / 20) * (me ? 0.28 : 0.18 / (1 + (d / 14) * (d / 14))), e.x, 0.95, 0.25, 0.14, me ? 0 : d); } break; // the recorded scrapes are short: a hard stop takes two
      case 'tap': this.hands(e, M); break;
      case 'wind': if (e.snap) this.play('drag', 0.22, e.x, 1, 0.15); else this.play('swish', 0.26, e.x, slow || 1, 0.2); break;
      case 'pass': this.play('pass', 0.62 + v / 210, e.x, 0.96 + v / 1400, 0.6); break;
      case 'dump': if (e.firm) this.play('wrist', 1.05, e.x, 0.9, 0.6); /* a clear: hard, deeper than a shot */ if (e.slap) { this.play('slap', 1.1, e.x, 0.98, 0.7); if (!this.real) this.play('thud', 0.45, e.x, 0.8, 0.4); } break;
      case 'catch': { const vol = Math.min(1.25, 0.35 + v / 75); if (v < 24) this.play('catch', vol * 0.6, e.x, 1.12, 0.7, 0, 6); /* a soft one */ else this.play('catch', vol, e.x, 0.94 + v / 1100, 0.7); break; }
      case 'shot': this.play(e.slap ? 'slap' : 'wrist', e.slap ? 1.3 : 0.95, e.x, e.slap ? 0.94 : 1, e.slap ? 0.75 : 0.5); if (e.slap && !this.real) this.play('thud', 0.5, e.x, 0.8, 0.4); this.mood = Math.min(1, this.mood + 0.3); break;
      case 'boards': if (e.body) this.play('body', Math.min(0.5, v / 90) * q, e.x, 1.1, 0.6); else this.play(v > HARD ? 'bang' : 'boards', Math.min(1, 0.1 + v / 75), e.x, 1.08 - v / 900, 0.7); break;
      case 'hit': // the bigger the hit, the deeper the thump, and the crowd likes it
        if (e.boards) { this.play('body', Math.min(1.2, 0.5 + v / 40), e.x, e.big ? 0.88 : 1, 0.9); if (e.big) this.play('bang', 0.8, e.x, 0.8, 0.9, 0.03); } this.play('thud', Math.min(1.1, 0.4 + v / 45), e.x, e.big ? 0.82 : 1, 0.5); if (e.big) { this.play('body', 0.5, e.x, 1.15, 0.5, 0.26); this.play('clash', 0.4, e.x, 0.9, 0.4, 0.3); }
        this.mood = Math.min(1, this.mood + (e.big ? 0.75 : 0.25)); break;
      case 'save': this.play('pad', e.how === 'glove' ? 1 : 0.95, e.x, { glove: 1.75, blocker: 1.5, stick: 1.35, chest: 0.72 }[e.how] || 1, 0.5); this.mood = Math.min(1, this.mood + 0.35); break;
      case 'pad': case 'block': this.play('pad', Math.min(0.8, 0.25 + v / 160), e.x, 1.1, 0.4); break;
      case 'rim': this.play('pad', Math.min(0.7, 0.2 + v / 140), e.x, 1.15, 0.4); if (!e.stop) this.play('boards', Math.min(0.5, v / 130), e.x, 1.1, 0.6, 0.05); break; // his skate against the boards, and the puck into them
      case 'post': this.play('post', Math.max(0.12, Math.min(1.4, v / 100)), e.x, 1, 0.8); if (e.in) { if (!slow) { this.mood = 0; this.held = 0.4; } /* in a replay it is over the goal already, and a roar would break off and come back */ } else if (v > 50) this.mood = 1; break; // the harder, the louder. Off the iron and in, the house holds its breath: first the ping, then the crowd, then the horn
      case 'net': this.play('net', 0.3, e.x, 1, 0.2); this.play('thud', 0.22, e.x, 1.6, 0.2); break;
      case 'poke': case 'deflect': case 'steal': case 'tip': case 'battle': this.play('knock', Math.min(0.6, 0.22 + v / 160), e.x, 1, 0.3); break;
      case 'down': this.play('fall', 0.5, e.x, 0.8, 0.4); break;
      case 'faceoff': this.play('knock', 0.6, e.x, 0.9, 0.3); this.play('knock', 0.5, e.x, 1.1, 0.3, 0.05); break;
      case 'whistle': this.play('whistle', 0.4, e.x, 1, 0.6); break;
      case 'goal': { const own = this.glad(e, M); this.play('net', 0.6, e.x, 1, 0.3, e.g.iron ? 0.07 : 0); this.play(this.fill < 0.5 ? 'toot' : 'horn', (own ? 0.6 : 0.2) * (this.fill === undefined ? 1 : 0.4 + 0.6 * this.house) /* in a rink that is not half full it is short, or it would cover the few who are there */, 0, 1, 0.7, e.g.iron ? 0.8 : 0.35); if (own && !this.away) this.handful(e.g.iron ? 0.4 : 0); this.mood = own || !this.away ? 1 : 0.2; this.cheer = own ? this.fill === undefined ? 4 : 1.6 + 2.4 * this.fill : this.away ? 0.3 : 1; break; }
      case 'mark': // target practice. A one-timer rings twice, the second time higher
        if (e.r.hit) { this.play('ding', 0.5, 0, 1, 0.4); if (e.r.one) this.play('ding', 0.5, 0, 1.335, 0.4, 0.13); this.play('net', 0.5, e.x, 1, 0.3); this.mood = 0.8; this.cheer = e.r.one ? 1.6 : 0.8; } else this.play('dud', 0.6, 0, 1, 0.3); break;
      case 'buzzer': this.play('buzzer', 0.4, 0, 1, 0.8); break;
    }
  }
  frame(M, dt) {
    const c = this.ctx; if (!c) return; const p = M.puck, danger = M.state === 'play' ? Math.max(0, (Math.abs(p.y) - 45) / 45) * 0.35 : 0;
    const hush = this.held > 0 ? 0 : 1; if (!hush) this.held -= dt; else { this.cheer = Math.max(0, (this.cheer || 0) - dt); this.mood = Math.max(danger, this.mood - dt * 0.45); } const t = c.currentTime;
    const h = this.house === undefined ? 1 : this.house; /* how loud the crowd is: less than 1 only where the rink of a career is not full, and in target practice */
    if (this.fans) { this.crowd.g.gain.setTargetAtTime(LEVEL * h * (hush ? 0.3 * (1 + this.mood * 0.7) : 0.12), t, hush ? 0.5 : 0.05); this.shout.gain.setTargetAtTime(hush, t, 0.05); }
    else { this.crowd.g.gain.setTargetAtTime((0.085 * (hush ? 1 : 0.4) + hush * (this.mood * 0.12 + (this.cheer > 0 ? 0.35 : 0))) * h, t, hush ? 0.25 : 0.05); this.roar.g.gain.setTargetAtTime(hush * (this.mood * 0.11 + (this.cheer > 0 ? 0.5 : 0)) * h, t, hush ? 0.18 : 0.05); }
    let near = 0; if (M.state === 'play') for (const q of M.players) near += q.pushing / (1 + Math.pow(Math.hypot(q.x - p.x, q.y - p.y) / 14, 2)); this.bed.g.gain.setTargetAtTime(M.state === 'play' ? 0.012 + near * 0.02 : 0, t, 0.25);
  }
}
root.HockeySound = Sound; Object.assign(Sound, { synth, KINDS, OF, LIKE, TV });
})(typeof window !== 'undefined' ? window : globalThis);
