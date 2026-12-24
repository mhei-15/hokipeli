// The 3D trial page: one skater going through his moves, or a whole game between two computers, with three cameras and a frame counter.
// The engine, the players' minds and the skeleton are the game's own; only the drawing is new.
{
const $ = id => document.getElementById(id), { Match, BODY } = window.Hockey, { Stage, rgb } = window.Stage3D, { build, skin, joints, keeper, BONES } = window.Skater3D, UP = window.HockeySolo.TALL, { pose, solve } = window.HockeyBody, STEP = 1 / 120;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, opts = { cam: 'close', who: 'one', det: 1 }, thinking = HockeyAI.update;
const cv = $('c'), view = new HockeyView(document.createElement('canvas')); let stage, arena, meshes, masks, guardT = null, M, S, me, acc = 0, last = 0, focus = null, yaw = -2.3, pitch = 0.2, dist = 1, touched = 0, tags = new Map(), looks = new Map(), bones = new Map(), script = null, sway = 0;

// ---------- the lone skater's routine ----------
// Up the ice with the puck, a wrist shot, round behind the net, a hard stop, backwards, a pass, a slap shot, and home again
function* moves(M, c) {
  const pk = M.puck, go = function* (x, y, urg, until) { while (!until()) { c.tx = x; c.ty = y; c.urg = urg; c.thru = true; yield; } }, near = (x, y, r) => () => Math.hypot(c.x - x, c.y - y) < r, give = () => { Object.assign(pk, { inNet: false, shot: null, pass: null, vx: 0, vy: 0, z: 0, vz: 0, x: c.x + Math.cos(c.face) * 4, y: c.y + Math.sin(c.face) * 4 }); pk.c = c; c.gotT = M.t; c.wind = 0; };
  const wait = function* (s, f) { const t = M.t + s; while (M.t < t) { if (f) f(); yield; } }, ahead = (s) => () => { c.tx = c.x + c.vx; c.ty = c.y + c.vy; c.urg = s; };
  while (true) {
    give(); yield* go(-14, 2, 0.9, near(-14, 2, 5)); yield* go(9, 26, 0.95, near(9, 26, 5)); yield* go(2, 90, 0.95, () => c.y > 60); M.shoot(c, 1, false, 1); yield* wait(0.75, ahead(0.5));
    yield* go(26, 74, 0.9, near(26, 74, 6)); yield* go(20, 95, 0.9, near(20, 95, 6)); yield* go(-18, 95.5, 0.95, near(-18, 95, 6)); yield* go(-27, 76, 1, near(-27, 76, 6)); yield* go(-20, 40, 1, () => c.y < 52);
    c.thru = false; yield* wait(1.1, () => { c.thru = false; c.tx = -18; c.ty = 62; c.urg = 1; }); c.look = [0, 89];
    yield* wait(1.7, () => { c.thru = false; c.tx = 2; c.ty = 24; c.urg = 0.75; c.look = [0, 100]; });
    Object.assign(pk, { inNet: false, c: null, shot: null, x: -34, y: 58, z: 0, vz: 0 }); const d = Math.hypot(c.x - pk.x, c.y - pk.y), v = 55; pk.vx = (c.x - pk.x) / d * v; pk.vy = (c.y + 3 - pk.y) / d * v; pk.pass = { by: M.teams[0].sk[1], to: c, t0: M.t, dur: d / v, tried: new Set(), len: d }; pk.last = M.teams[0].sk[1];
    yield* wait(1.2, () => { c.tx = c.x; c.ty = c.y; c.urg = 0.4; c.look = [pk.x, pk.y]; }); if (pk.c !== c) give(); yield* go(c.x + 2, c.y + 20, 0.7, ((y) => () => c.y > y + 5)(c.y)); M.shoot(c, -1); c.clip.k = 'slap'; c.wind = 0.38; c.clip.t0 = M.t + 0.38; yield* wait(1.2, ahead(0.3));
    yield* go(24, 20, 0.9, near(24, 20, 6)); yield* go(18, -34, 1, near(18, -34, 7)); yield* go(-12, -44, 0.9, near(-12, -44, 7));
  }
}
// Shots at the goalie, from one spot after the other and at every part of the net
function* shots(M, c, g) {
  const pk = M.puck, R = () => M.rand(); let n = 0; while (true) {
    const wing = [-1, 1, 0][n % 3], x = wing * (12 + R() * 10) + (R() - 0.5) * 6, y = 40 + R() * 12, e = 60 + R() * 8, ex = x * 0.75; n++; M.letGo(g); Object.assign(g, { how: '', sv: null, down: 0 }); M.place(c, x, y); c.face = c.hip = Math.atan2(89 - y, -x); c.vx = -x * 0.2; c.vy = 14; view.rigs.delete(c); Object.assign(pk, { inNet: false, shot: null, pass: null, vx: 0, vy: 0, z: 0, vz: 0, x: x, y: y + 4 }); pk.c = c; c.gotT = M.t; c.wind = 0; c.noTouch = 0;
    let t = M.t + 2.5; while (c.y < e && M.t < t) { c.tx = ex; c.ty = 86; c.urg = 0.75; c.thru = true; yield; } if (pk.c === c) M.shoot(c, [-1, 1, 0][Math.floor(R() * 3)], false, R() < 0.6 ? 1 : 0); t = M.t + 2.6; while (M.t < t) { c.tx = c.x + (c.x < 0 ? -5 : 5); c.ty = 74; c.urg = 0.3; if (M.t > t - 1.9) { c.noTouch = 1; if (pk.c === c) pk.c = null; } yield; }
  }
}
function start() {
  const L = HockeyLeague, all = L.create(6, 1), a = L.def(all.clubs[6]), b = L.def(all.clubs[2], true); tags.clear(); looks.clear(); bones.clear(); view.rigs.clear(); view.feet.clear(); view.crew = null; view.parts.length = 0; focus = null; const word = document.createElement('canvas'); word.width = 512; word.height = 256; const g = word.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#f00'; g.textAlign = 'center'; g.textBaseline = 'middle'; [a.name.toUpperCase(), 'KAUKALO'].forEach((t, i) => { g.font = '800 116px "Sofia Sans Extra Condensed","Arial Narrow",sans-serif'; g.save(); g.translate(256, 66 + i * 128); g.scale(Math.min(1.5, 480 / g.measureText(t).width), 1); g.fillText(t, 0, 0); g.restore(); });
  view.q = 13; view.crestKey = ''; view.dress(a, [a, b]); view.paintIce(); S = { iceT: stage.picture(view.ice), word: stage.picture(word), home: [rgb(a.color), rgb(a.trim)], sheet: arena.sheet };
  M = new Match({ teams: [a, b], user: -1, seed: 7, period: 600, fouls: 0 }); if (opts.who !== 'all') { const net = opts.who === 'goal';
    me = M.teams[0].sk[1]; M.state = 'play'; M.puck.hidden = false; M.place(me, -10, -40); me.face = me.hip = Math.PI / 2; for (const p of M.teams[1].sk) M.place(p, 38, -90); M.players = net ? [me, M.teams[1].g] : [me]; M.teams[1].out = net ? 0 : 2; guardT = net ? M.teams[1].g : null; yaw = net ? -1.9 : -2.3; M.teams[0].wasIn = true; for (const k of ['rules', 'change', 'whistle', 'drop', 'penalise']) M[k] = () => { }; M.goal = () => { M.puck.inNet = true; M.puck.shot = M.puck.pass = null; };
    script = net ? shots(M, me, guardT) : moves(M, me); HockeyAI.update = () => { M.clock = 99; M.state = 'play'; me.thru = false; script.next(); };
  } else { me = guardT = null; HockeyAI.update = thinking; }
}
// ---------- what each man wears ----------
function tag(p) {
  const T = p.T.def, k = T.short + p.a.num + p.a.name; let t = tags.get(k); if (t) return t; const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), F = '"Sofia Sans Extra Condensed","Arial Narrow",sans-serif'; g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const put = (s, x, y, px, edge, wide, ink) => { g.font = `800 ${px}px ${F}`; const w = g.measureText(s).width; g.save(); g.translate(x, y); g.scale(Math.min(1.25, wide / w), 1); if (edge) { g.strokeStyle = '#0f0'; g.lineWidth = edge; g.strokeText(s, 0, 0); } g.fillStyle = ink || '#f00'; g.fillText(s, 0, 0); g.restore(); };
  if (!p.T.def.kit.zebra) { put(String(p.a.name || '').split(' ').pop().toUpperCase(), 128, 40, 38, 0, 170, '#00f'); put(String(p.a.num), 128, 150, 158, 15, 170); g.fillStyle = '#0f0'; g.fillRect(292, 74, 184, 108); g.fillStyle = '#000'; g.fillRect(300, 82, 168, 92); put(T.short, 384, 131, 92, 0, 150); } tags.set(k, t = stage.picture(c)); return t;
}
const dark = c => { const [r, g, b] = rgb(c); return r * 0.3 + g * 0.6 + b * 0.1 < 0.35; }, SKINS = ['#e2b093', '#d9a385', '#c98f6e', '#e8bca2', '#8a5a3e'];
function look(p) { const k = p.T.def.short + p.a.num; let l = looks.get(k); if (l) return l; const K = p.T.def.kit, G = view.gear(p); l = { uZebra: K.zebra ? 1 : 0 }; for (const [n, c] of Object.entries({ uBody: K.body, uDark: K.dark, uTrim: K.trim, uSecond: K.white ? K.dark : '#ffffff', uYoke: view.yoke(K), uPants: K.pants, uHelmet: K.helmet, uGlove: K.glove, uSock: K.sock || K.body, uNum: K.num, uName: dark(view.yoke(K)) ? '#ffffff' : K.num === '#ffffff' && !K.white ? K.dark : dark(K.num) ? K.num : K.dark, uEdge: K.num === '#ffffff' ? K.dark : K.white || K.num === K.trim ? K.body : K.trim, uShaft: G.shaft, uBrand: G.brand, uTape: G.tape, uSkinC: SKINS[p.a.num % SKINS.length], uPadA: K.white ? K.trim : K.body, uPadB: K.white ? K.dark : K.trim })) l[n] = rgb(c); if (K.zebra) l.uTape = [0, 0, 0]; l = Object.entries(l).map(([n, v]) => [n, v, typeof v === 'number']); looks.set(k, l); return l; }

// ---------- one frame ----------
function camera(dt) {
  const W = cv.width, H = cv.height, asp = W / H, k = (r) => focus.fresh ? 1 : 1 - Math.exp(-dt * r), one = !!me, pk = M.puck; if (!focus) focus = { x: 0, y: 0, vx: 0, vy: 0, fresh: 1 }; const who = guardT || me || (opts.cam === 'close' ? pk.c && pk.c.pos !== 'G' ? pk.c : focus.p || M.teams[0].sk[1] : null); focus.p = who; const tx = who ? who.x + who.vx * 0.12 : pk.x, ty = who ? who.y + who.vy * 0.12 : pk.y; focus.x = lerp(focus.x, tx, k(one ? 9 : 4)); focus.y = lerp(focus.y, ty, k(one ? 9 : 4)); focus.fresh = 0;
  const wide = (w, D) => 2 * Math.atan(Math.min(w / 2 / D / asp, 0.9)), { x, y } = focus; if (!touched && opts.cam === 'close') guardT ? (sway += dt, yaw = -Math.PI / 2 + Math.sin(sway * 0.3) * 1.15) : (yaw += dt * 0.16);
  if (opts.cam === 'tv') { const a = [one ? x : x * 0.7, clamp(y, -80, 80), 2.4], e = [100, 0, 38], D = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]); S.eye = e; S.at = a; S.up = [0, 0, 1]; S.fov = wide((one ? lerp(17, 34, clamp(asp - 0.5, 0, 1)) : lerp(46, 84, clamp(asp - 0.5, 0, 1))) * dist, D); S.reach = one ? 14 : 46; }
  else if (opts.cam === 'game') { const w = (one ? 44 : 75) * dist, cx = one ? x : x * 0.4; S.at = [cx, clamp(y + 6, -70, 70), 0]; S.eye = [cx, S.at[1] - 20, 118]; S.up = [0, 1, 0]; S.fov = wide(w, 120); S.reach = Math.min(70, w / 2 / Math.min(1, asp) + 4); }
  else { const R = 13.5 * dist * (asp < 0.8 ? 1.1 : 1); S.at = [x, y, 3.5]; S.eye = [x + Math.cos(yaw) * Math.cos(pitch) * R, y + Math.sin(yaw) * Math.cos(pitch) * R, 3.5 + Math.sin(pitch) * R]; S.up = [0, 0, 1]; S.fov = 0.72; S.reach = 9; }
  S.focus = [S.at[0], S.at[1], 0]; S.near = opts.cam === 'close' ? 0.5 : 10;
}
const FEET = new Float32Array(520 * 4);
function frame(t) {
  requestAnimationFrame(frame); let dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; count(t); acc += dt; while (acc >= STEP) { M.step(STEP); acc -= STEP; for (const e of M.ev) if (e.k === 'setup') { view.rigs.clear(); view.feet.clear(); } M.ev.length = 0; }
  draw(dt);
}
// models from fine to rough: [size of a triangle in feet, for whoever stands at least this many pixels tall]
const FINE = [[0.05, 640], [0.08, 300], [0.11, 160], [0.16, 0]], ROUGH = 0.24;
function draw(dt) {
  camera(dt); const all = guardT ? [me, guardT] : me ? [me] : view.men(M, dt), cs = opts.cam === 'game' ? 1.75 : 1.38, men = [], pk = M.puck, E = S.eye, foot = cv.height / 2 / Math.tan(S.fov / 2); S.fine = false; let best = 1, good = 3; for (const p of all) {
    let b = bones.get(p), J, turned = false; if (!b) bones.set(p, b = new Float32Array(BONES * 16)); const G = p.pos === 'G';
    if (G) { J = keeper(p, M, view.guard(p, M), cs * 0.94, UP); turned = !p.a.left; } else { const q = pose(view, p, M, dt); if (dt > 0) view.skates(p, dt); J = joints(q, cs, solve, !!p.T.def.kit.zebra); p.hand3 = q.hs; }
    skin(J, p.x + p.vx * acc, p.y + p.vy * acc, G ? cs * 0.94 : cs, b); const px = foot * cs * 5.5 / Math.hypot(E[0] - p.x, E[1] - p.y, E[2] - 3), L = G ? masks : meshes; let i = 0; while (i < FINE.length - 1 && px < FINE[i][1]) i++; if (!opts.det) i = Math.min(i + 1, FINE.length - 1); if (i === 0 && best-- < 1) i = 1; if (i === 1 && good-- < 1) i = 2; const fine = i < 2 && !!opts.det; if (fine) S.fine = true;
    men.push({ mesh: L[i], lite: L[px > 520 ? 2 : FINE.length], bones: b, look: look(p), tag: tag(p), hand: G ? p.a.left ? 0.4 : -0.4 : p.hand3, fine, turned }); }
  if (!pk.hidden) { let b = bones.get('puck'); if (!b) bones.set('puck', b = new Float32Array(BONES * 16)); const s = opts.cam === 'game' ? 3.6 : 1.9, a = pk.spin * 0.6, w = pk.wob * 0.5 * Math.sin(pk.spin * 2 + last * 0.02); b.fill(0); b.set([s * Math.cos(a), s * Math.sin(a), 0, 0, -s * Math.sin(a), s * Math.cos(a), 0, 0, s * w, 0, s, 0, pk.x, pk.y, pk.z * UP + 0.01, 1]); men.push({ mesh: arena.puck, lite: arena.puck, bones: b, look: [], tag: men[0].tag, hand: 0 }); }
  let n = 0; view.drift(dt, q => { const u = q.t / q.l; FEET[n * 4] = q.x; FEET[n * 4 + 1] = q.y; FEET[n * 4 + 2] = 4 * u * (1 - u) * (0.15 + (q.x * 7.3 + q.y * 3.1 - Math.floor(q.x * 7.3 + q.y * 3.1)) * 1.1); FEET[n * 4 + 3] = (1 - u) * 0.6; n++; });
  Object.assign(S, { men, flakes: FEET.subarray(0, n * 4), props: opts.cam === 'tv' ? [arena.still, arena.far, arena.nets] : [arena.still, arena.far, arena.near, arena.nets], cast: [arena.nets], panes: opts.cam === 'tv' ? null : [arena.glass] }); stage.detail = opts.det; stage.draw(S);
}
// The counter, and the governor: a phone slows down as it warms up, so when frames start to come late the picture gets a little less sharp, one step at a
// time. It gets sharper again only after a good while, longer each time that went wrong
const STEPS = [1, 0.86, 0.74, 0.63, 0.54]; let frames = 0, since = 0, before = 0, first = 0, low = 0, lowAt = 0, step = 0, late = 0, calm = 0, hush = 0, mean = 0, was = 0, wait = 20, locked = false, log = [];
function fresh() { log = []; first = 0; low = 0; late = calm = 0; hush = 1.5; since = 0; }
function count(t) {
  const d = t - before; before = t; if (d > 400) { since = 0; frames = 0; hush = 1; return; } if (!since) { since = t; frames = 0; } if (hush > 0) { hush -= d / 1000; since = t; frames = 0; return; } if (!first) first = t; frames++;
  const slow = locked ? 45 : 20; late = lerp(late, d > slow ? 1 : 0, 0.03); mean = lerp(mean || d, d, 0.05); if (d > slow) calm = 0; else calm += d / 1000;
  if (late > 0.4 && step < STEPS.length - 1) { // two steps down and not a bit faster: the phone is holding it at 30 itself, as in Low Power Mode
    if (!step) was = mean; if (step === 2 && !locked && mean > was * 0.92 && mean > 30 && mean < 37) { locked = true; step = 0; } else { step++; wait *= 1.6; } late = calm = mean = 0; hush = 0.7; size(); }
  else if (step && calm > wait) { step--; calm = 0; hush = 0.7; size(); }
  if (t - since > 1000) { const f = Math.round(frames * 1000 / (t - since)), at = Math.round((t - first) / 1000), mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); log.push([f, Math.round(STEPS[step] * 100)]); if (log.length > 1800) log.shift(); if (!low || f < low) { low = f; lowAt = at; } $('fps').firstChild.textContent = f; $('fps').lastChild.textContent = `lowest ${low}, at ${mmss(lowAt)} of ${mmss(at)}\nsharpness ${Math.round(STEPS[step] * 100)}%`; frames = 0; since = t; }
}
// the figures as text, to paste somewhere: the whole run in steps of ten seconds, the lowest rate and sharpness of each
function report() {
  const name = (id, v) => $(id).querySelector(`[data-v="${v}"]`).textContent, tens = []; for (let i = 0; i < log.length; i += 10) { const L = log.slice(i, i + 10); tens.push(Math.min(...L.map(a => a[0])) + '@' + Math.min(...L.map(a => a[1]))); } const g = stage.g, x = g.getExtension('WEBGL_debug_renderer_info'), os = /(iPhone OS|CPU OS|Android|Mac OS X) [\d_.]+/.exec(navigator.userAgent), av = log.reduce((a, b) => a + b[0], 0) / (log.length || 1);
  return ['Kaukalo 3D test: ' + [name('who', opts.who), name('cam', opts.cam), name('det', opts.det)].join(', '), $('fps').firstChild.textContent + ' frames a second, average ' + av.toFixed(0), $('fps').lastChild.textContent.replace('\n', ', ') + (locked ? ', held at 30 by the phone' : ''), 'Every 10 seconds, lowest frames@sharpness: ' + tens.join(' '), `Screen ${innerWidth}x${innerHeight} at ${devicePixelRatio}, drawn ${cv.width}x${cv.height}`, [os && os[0].replace(/_/g, '.'), x && g.getParameter(x.UNMASKED_RENDERER_WEBGL)].filter(Boolean).join(', ')].join('\n');
}
$('copy').addEventListener('click', async () => {
  const b = $('copy'), t = $('text'); if (!stage) return; if (!t.hidden) { t.hidden = true; b.textContent = 'Copy'; return; } t.value = report(); let ok = false; try { await navigator.clipboard.writeText(t.value); ok = true; } catch (e) { }
  if (!ok) { t.hidden = false; t.focus(); t.setSelectionRange(0, t.value.length); try { ok = document.execCommand('copy'); } catch (e) { } if (ok) t.hidden = true; } b.textContent = ok ? 'Copied' : 'Close'; if (ok) setTimeout(() => { b.textContent = 'Copy'; }, 1600); // where the page may not copy, the text is there to be marked by hand
});
function size() { const d = Math.min(devicePixelRatio || 1, opts.det ? 2 : 1.25) * STEPS[step]; cv.width = Math.round(innerWidth * d); cv.height = Math.round(innerHeight * d); }

// ---------- fingers and buttons ----------
const P = new Map(); let gap = 0; cv.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); touched = 1; cv.setPointerCapture(e.pointerId); gap = 0; });
cv.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q) return; if (P.size === 1) { yaw -= (e.clientX - q[0]) * 0.008; pitch = clamp(pitch + (e.clientY - q[1]) * 0.006, 0.03, 1.4); } q[0] = e.clientX; q[1] = e.clientY; if (P.size === 2) { const [a, b] = [...P.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) dist = clamp(dist * gap / g, 0.4, 2.4); gap = g; } });
for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, e => { P.delete(e.pointerId); gap = 0; }); cv.addEventListener('wheel', e => { dist = clamp(dist * Math.exp(e.deltaY * 0.001), 0.4, 2.4); e.preventDefault(); }, { passive: false });
const seg = (id, key, fn) => { const show = () => { for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset.v === String(opts[key])); }; $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; opts[key] = key === 'det' ? +b.dataset.v : b.dataset.v; show(); fn(); }); show(); }; seg('cam', 'cam', () => { dist = 1; if (focus) focus.fresh = 1; fresh(); }); seg('who', 'who', () => { start(); fresh(); }); seg('det', 'det', () => { step = 0; wait = 20; size(); fresh(); }); addEventListener('resize', size);

const fonts = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('800 20px "Sofia Sans Extra Condensed"'), new Promise(r => setTimeout(r, 1500))]).catch(() => { }) : Promise.resolve();
fonts.then(() => new Promise(r => setTimeout(r, 30))).then(() => { size(); stage = new Stage(cv); arena = Arena3D(stage); const all = K => [...FINE.map(f => f[0]), ROUGH].map(h => stage.mesh(build(h, K))); meshes = all(false); masks = all(true); start(); $('wait').hidden = true; window.__3 = { get M() { return M; }, get S() { return S; }, get sharp() { return STEPS[step]; }, get locked() { return locked; }, count, stage, opts, view, start, draw, moves, set: (k, v) => { opts[k] = v; }, cam: (y, p, d) => { touched = 1; if (focus) focus.fresh = 1; yaw = y; pitch = p; dist = d; }, step: n => { for (let i = 0; i < n; i++) { M.step(STEP); if (i % 2) for (const p of guardT ? [me, guardT] : me ? [me] : view.men(M, STEP * 2)) if (p.pos !== 'G') { pose(view, p, M, STEP * 2); view.skates(p, STEP * 2); } else view.guard(p, M); M.ev.length = 0; } acc = 0; }, get me() { return me; }, get g() { return guardT; }, get puck() { return M.puck; } }; requestAnimationFrame(frame); }).catch(e => { $('wait').textContent = 'This phone could not start the 3D drawing: ' + e.message; throw e; });
}
