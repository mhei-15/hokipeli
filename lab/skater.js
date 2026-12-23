// The 3D trial page: one skater going through his moves, or a whole game between two computers, with three cameras and a frame counter.
// The engine, the players' minds and the skeleton are the game's own; only the drawing is new.
{
const $ = id => document.getElementById(id), { Match, BODY } = window.Hockey, { Stage, rgb } = window.Stage3D, { build, skin, joints, BONES } = window.Skater3D, { pose, solve } = window.HockeyBody, STEP = 1 / 120;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, opts = { cam: 'close', who: 'one', det: 1 }, thinking = HockeyAI.update;
const cv = $('c'), view = new HockeyView(document.createElement('canvas')); let stage, arena, meshes, M, S, me, acc = 0, last = 0, focus = null, yaw = -2.3, pitch = 0.2, dist = 1, touched = 0, tags = new Map(), looks = new Map(), bones = new Map(), script = null;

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
function start() {
  const L = HockeyLeague, all = L.create(6, 1), a = L.def(all.clubs[6]), b = L.def(all.clubs[2], true); tags.clear(); looks.clear(); bones.clear(); view.rigs.clear(); view.feet.clear(); view.crew = null; view.parts.length = 0; focus = null; const word = document.createElement('canvas'); word.width = 512; word.height = 256; const g = word.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#f00'; g.textAlign = 'center'; g.textBaseline = 'middle'; [a.name.toUpperCase(), 'KAUKALO'].forEach((t, i) => { g.font = '800 116px "Sofia Sans Extra Condensed","Arial Narrow",sans-serif'; g.save(); g.translate(256, 66 + i * 128); g.scale(Math.min(1.5, 480 / g.measureText(t).width), 1); g.fillText(t, 0, 0); g.restore(); });
  view.q = 13; view.crestKey = ''; view.dress(a, [a, b]); view.paintIce(); S = { iceT: stage.picture(view.ice), word: stage.picture(word), home: [rgb(a.color), rgb(a.trim)], sheet: arena.sheet };
  M = new Match({ teams: [a, b], user: -1, seed: 7, period: 600, fouls: 0 }); if (opts.who === 'one') {
    me = M.teams[0].sk[1]; M.state = 'play'; M.puck.hidden = false; M.place(me, -10, -40); me.face = me.hip = Math.PI / 2; for (const p of M.teams[1].sk) M.place(p, 38, -90); M.players = [me]; M.teams[1].out = 2; M.teams[0].wasIn = true; for (const k of ['rules', 'change', 'whistle', 'drop', 'penalise']) M[k] = () => { }; M.goal = () => { M.puck.inNet = true; M.puck.shot = M.puck.pass = null; };
    script = moves(M, me); HockeyAI.update = () => { M.clock = 99; M.state = 'play'; me.thru = false; script.next(); };
  } else { me = null; HockeyAI.update = thinking; }
}
// ---------- what each man wears ----------
function tag(p) {
  const T = p.T.def, k = T.short + p.a.num + p.a.name; let t = tags.get(k); if (t) return t; const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), F = '"Sofia Sans Extra Condensed","Arial Narrow",sans-serif'; g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const put = (s, x, y, px, edge, wide, ink) => { g.font = `800 ${px}px ${F}`; const w = g.measureText(s).width; g.save(); g.translate(x, y); g.scale(Math.min(1.25, wide / w), 1); if (edge) { g.strokeStyle = '#0f0'; g.lineWidth = edge; g.strokeText(s, 0, 0); } g.fillStyle = ink || '#f00'; g.fillText(s, 0, 0); g.restore(); };
  if (!p.T.def.kit.zebra) { put(String(p.a.name || '').split(' ').pop().toUpperCase(), 128, 40, 38, 0, 170, '#00f'); put(String(p.a.num), 128, 150, 158, 15, 170); g.fillStyle = '#0f0'; g.fillRect(292, 74, 184, 108); g.fillStyle = '#000'; g.fillRect(300, 82, 168, 92); put(T.short, 384, 131, 92, 0, 150); } tags.set(k, t = stage.picture(c)); return t;
}
const dark = c => { const [r, g, b] = rgb(c); return r * 0.3 + g * 0.6 + b * 0.1 < 0.35; }, SKINS = ['#e2b093', '#d9a385', '#c98f6e', '#e8bca2', '#8a5a3e'];
function look(p) { const k = p.T.def.short + p.a.num; let l = looks.get(k); if (l) return l; const K = p.T.def.kit, G = view.gear(p); l = { uZebra: K.zebra ? 1 : 0 }; for (const [n, c] of Object.entries({ uBody: K.body, uDark: K.dark, uTrim: K.trim, uSecond: K.white ? K.dark : '#ffffff', uYoke: view.yoke(K), uPants: K.pants, uHelmet: K.helmet, uGlove: K.glove, uSock: K.sock || K.body, uNum: K.num, uName: dark(view.yoke(K)) ? '#ffffff' : K.num === '#ffffff' && !K.white ? K.dark : dark(K.num) ? K.num : K.dark, uEdge: K.num === '#ffffff' ? K.dark : K.white || K.num === K.trim ? K.body : K.trim, uShaft: G.shaft, uBrand: G.brand, uTape: G.tape, uSkinC: SKINS[p.a.num % SKINS.length] })) l[n] = rgb(c); if (K.zebra) l.uTape = [0, 0, 0]; looks.set(k, l); return l; }

// ---------- one frame ----------
function camera(dt) {
  const W = cv.width, H = cv.height, asp = W / H, k = (r) => focus.fresh ? 1 : 1 - Math.exp(-dt * r), one = !!me, pk = M.puck; if (!focus) focus = { x: 0, y: 0, vx: 0, vy: 0, fresh: 1 }; const who = me || (opts.cam === 'close' ? pk.c && pk.c.pos !== 'G' ? pk.c : focus.p || M.teams[0].sk[1] : null); focus.p = who; const tx = who ? who.x + who.vx * 0.12 : pk.x, ty = who ? who.y + who.vy * 0.12 : pk.y; focus.x = lerp(focus.x, tx, k(one ? 9 : 4)); focus.y = lerp(focus.y, ty, k(one ? 9 : 4)); focus.fresh = 0;
  const wide = (w, D) => 2 * Math.atan(Math.min(w / 2 / D / asp, 0.9)), { x, y } = focus; if (!touched && opts.cam === 'close') yaw += dt * 0.16;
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
function draw(dt) {
  const all = me ? [me] : view.men(M, dt), cs = opts.cam === 'game' ? 1.75 : 1.38, men = [], pk = M.puck; for (const p of all) {
    const o = p.pos === 'G' ? Object.assign(p.standin = p.standin || Object.create(p), { hip: p.face, pushing: 0, bk: false, pos: 'X', urg: 0.5, slot: 'receiving', role: '' }) : p; const q = pose(view, o, M, dt); if (p.pos !== 'G' && dt > 0) view.skates(p, dt); let b = bones.get(p); if (!b) bones.set(p, b = new Float32Array(BONES * 16)); skin(joints(q, cs, solve, !!p.T.def.kit.zebra), p.x + p.vx * acc, p.y + p.vy * acc, cs, b); men.push({ mesh: meshes[opts.det && (me || opts.cam === 'close' && focus && Math.hypot(p.x - focus.x, p.y - focus.y) < 12) ? 1 : 0], lite: meshes[0], bones: b, look: look(p), tag: tag(p), hand: q.hs }); }
  if (!pk.hidden) { let b = bones.get('puck'); if (!b) bones.set('puck', b = new Float32Array(BONES * 16)); const s = opts.cam === 'game' ? 3.6 : 1.9, a = pk.spin * 0.6, w = pk.wob * 0.5 * Math.sin(pk.spin * 2 + last * 0.02); b.fill(0); b.set([s * Math.cos(a), s * Math.sin(a), 0, 0, -s * Math.sin(a), s * Math.cos(a), 0, 0, s * w, 0, s, 0, pk.x, pk.y, pk.z + 0.01, 1]); men.push({ mesh: arena.puck, bones: b, look: {}, tag: men[0].tag, hand: 0 }); }
  let n = 0; view.drift(dt, q => { const u = q.t / q.l; FEET[n * 4] = q.x; FEET[n * 4 + 1] = q.y; FEET[n * 4 + 2] = 4 * u * (1 - u) * (0.15 + (q.x * 7.3 + q.y * 3.1 - Math.floor(q.x * 7.3 + q.y * 3.1)) * 1.1); FEET[n * 4 + 3] = (1 - u) * 0.6; n++; }); camera(dt);
  Object.assign(S, { men, flakes: FEET.subarray(0, n * 4), props: opts.cam === 'tv' ? [arena.still, arena.far, arena.nets] : [arena.still, arena.far, arena.near, arena.nets], cast: [arena.nets], panes: opts.cam === 'tv' ? null : [arena.glass] }); stage.detail = opts.det; stage.draw(S);
}
let frames = 0, since = 0, worst = 0, before = 0; function count(t) { frames++; worst = Math.max(worst, t - before); before = t; if (t - since > 1000) { $('fps').firstChild.textContent = Math.round(frames * 1000 / (t - since)); $('fps').lastChild.textContent = 'slowest frame ' + Math.round(worst) + ' ms'; frames = 0; since = t; worst = 0; } }
function size() { const d = Math.min(devicePixelRatio || 1, opts.det ? 2 : 1.25); cv.width = Math.round(innerWidth * d); cv.height = Math.round(innerHeight * d); }

// ---------- fingers and buttons ----------
const P = new Map(); let gap = 0; cv.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); touched = 1; cv.setPointerCapture(e.pointerId); gap = 0; });
cv.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q) return; if (P.size === 1) { yaw -= (e.clientX - q[0]) * 0.008; pitch = clamp(pitch + (e.clientY - q[1]) * 0.006, 0.03, 1.4); } q[0] = e.clientX; q[1] = e.clientY; if (P.size === 2) { const [a, b] = [...P.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) dist = clamp(dist * gap / g, 0.4, 2.4); gap = g; } });
for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, e => { P.delete(e.pointerId); gap = 0; }); cv.addEventListener('wheel', e => { dist = clamp(dist * Math.exp(e.deltaY * 0.001), 0.4, 2.4); e.preventDefault(); }, { passive: false });
const seg = (id, key, fn) => { const show = () => { for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset.v === String(opts[key])); }; $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; opts[key] = key === 'det' ? +b.dataset.v : b.dataset.v; show(); fn(); }); show(); }; seg('cam', 'cam', () => { dist = 1; if (focus) focus.fresh = 1; }); seg('who', 'who', start); seg('det', 'det', size); addEventListener('resize', size);

const fonts = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('800 20px "Sofia Sans Extra Condensed"'), new Promise(r => setTimeout(r, 1500))]).catch(() => { }) : Promise.resolve();
fonts.then(() => new Promise(r => setTimeout(r, 30))).then(() => { size(); stage = new Stage(cv); arena = Arena3D(stage); const hi = build(0.05), lo = build(0.08); meshes = [stage.mesh(lo), stage.mesh(hi)]; start(); $('wait').hidden = true; window.__3 = { get M() { return M; }, get S() { return S; }, stage, opts, view, start, draw, moves, set: (k, v) => { opts[k] = v; }, cam: (y, p, d) => { touched = 1; if (focus) focus.fresh = 1; yaw = y; pitch = p; dist = d; }, step: n => { for (let i = 0; i < n; i++) { M.step(STEP); if (i % 2) for (const p of me ? [me] : view.men(M, STEP * 2)) if (p.pos !== 'G') { pose(view, p, M, STEP * 2); view.skates(p, STEP * 2); } M.ev.length = 0; } acc = 0; }, get me() { return me; } }; requestAnimationFrame(frame); }).catch(e => { $('wait').textContent = 'This phone could not start the 3D drawing: ' + e.message; throw e; });
}
