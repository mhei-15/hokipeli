// The 3D trial page: one skater going through his moves, or a whole game between two computers, with three cameras and a frame counter.
// The engine, the players' minds and the skeleton are the game's own; only the drawing is new.
{
const $ = id => document.getElementById(id), { Match } = window.Hockey, { Scene, Governor, copy, watch } = window.Scene3D, { pose } = window.HockeyBody, STEP = 1 / 120;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, opts = { cam: 'close', who: 'one', det: 1 }, thinking = HockeyAI.update;
const cv = $('c'), view = new HockeyView(document.createElement('canvas')); let scene, guardT = null, M, S, me, acc = 0, last = 0, focus = null, yaw = -2.3, pitch = 0.2, dist = 1, touched = 0, script = null, sway = 0;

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
  if (!scene) return;
  const L = HockeyLeague, all = L.create(6, 1), a = L.def(all.clubs[6]), b = L.def(all.clubs[2], true); view.rigs.clear(); view.feet.clear(); view.crew = null; view.parts.length = 0; focus = null; 
  view.q = 13; view.crestKey = ''; view.dress(a, [a, b]); view.paintIce(); scene.dress(a); S = scene.S;
  M = new Match({ teams: [a, b], user: -1, seed: 7, period: 600, fouls: 0 }); if (opts.who !== 'all') { const net = opts.who === 'goal';
    me = M.teams[0].sk[1]; M.state = 'play'; M.puck.hidden = false; M.place(me, -10, -40); me.face = me.hip = Math.PI / 2; for (const p of M.teams[1].sk) M.place(p, 38, -90); M.players = net ? [me, M.teams[1].g] : [me]; M.teams[1].out = net ? 0 : 2; guardT = net ? M.teams[1].g : null; yaw = net ? -1.9 : -2.3; M.teams[0].wasIn = true; for (const k of ['rules', 'change', 'whistle', 'drop', 'penalise']) M[k] = () => { }; M.goal = () => { M.puck.inNet = true; M.puck.shot = M.puck.pass = null; };
    script = net ? shots(M, me, guardT) : moves(M, me); HockeyAI.update = () => { M.clock = 99; M.state = 'play'; me.thru = false; script.next(); };
  } else { me = guardT = null; HockeyAI.update = thinking; }
}
// ---------- one frame ----------
function camera(dt) {
  const W = cv.width, H = cv.height, asp = W / H, k = (r) => focus.fresh ? 1 : 1 - Math.exp(-dt * r), one = !!me, pk = M.puck; if (!focus) focus = { x: 0, y: 0, vx: 0, vy: 0, fresh: 1 }; const who = guardT || me || (opts.cam === 'close' ? pk.c && pk.c.pos !== 'G' ? pk.c : focus.p || M.teams[0].sk[1] : null); focus.p = who; const tx = who ? who.x + who.vx * 0.12 : pk.x, ty = who ? who.y + who.vy * 0.12 : pk.y; focus.x = lerp(focus.x, tx, k(one ? 9 : 4)); focus.y = lerp(focus.y, ty, k(one ? 9 : 4)); focus.fresh = 0;
  const wide = (w, D) => 2 * Math.atan(Math.min(w / 2 / D / asp, 0.9)), { x, y } = focus; if (!touched && opts.cam === 'close') guardT ? (sway += dt, yaw = -Math.PI / 2 + Math.sin(sway * 0.3) * 1.15) : (yaw += dt * 0.16);
  if (opts.cam === 'tv') { const a = [one ? x : x * 0.7, clamp(y, -80, 80), 2.4], e = [100, 0, 38], D = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]); S.eye = e; S.at = a; S.up = [0, 0, 1]; S.fov = wide((one ? lerp(17, 34, clamp(asp - 0.5, 0, 1)) : lerp(46, 84, clamp(asp - 0.5, 0, 1))) * dist, D); S.reach = one ? 14 : 46; }
  else if (opts.cam === 'game') { const w = (one ? 44 : 75) * dist, cx = one ? x : x * 0.4; S.at = [cx, clamp(y + 6, -70, 70), 0]; S.eye = [cx, S.at[1] - 20, 118]; S.up = [0, 1, 0]; S.fov = wide(w, 120); S.reach = Math.min(70, w / 2 / Math.min(1, asp) + 4); }
  else { const R = 13.5 * dist * (asp < 0.8 ? 1.1 : 1); S.at = [x, y, 3.5]; S.eye = [x + Math.cos(yaw) * Math.cos(pitch) * R, y + Math.sin(yaw) * Math.cos(pitch) * R, 3.5 + Math.sin(pitch) * R]; S.up = [0, 0, 1]; S.fov = 0.72; S.reach = 9; }
  S.focus = [S.at[0], S.at[1], 0]; S.near = opts.cam === 'close' ? 0.5 : 10;
}
function frame(t) {
  requestAnimationFrame(frame); let dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; count(t); acc += dt; while (acc >= STEP) { M.step(STEP); acc -= STEP; for (const e of M.ev) if (e.k === 'setup') { view.rigs.clear(); view.feet.clear(); } M.ev.length = 0; }
  draw(dt);
}
function report() { const name = (id, v) => $(id).querySelector(`[data-v="${v}"]`).textContent; return gov.report('Hoki Off! 3D test: ' + [name('who', opts.who), name('cam', opts.cam), name('det', opts.det)].join(', '), scene); }
$('copy').addEventListener('click', () => { if (scene) copy($('copy'), $('text'), report()); });
function draw(dt) {
  if (!scene) return;
  camera(dt); const tv = opts.cam === 'tv', A = scene.arena; scene.paint(M, guardT ? [me, guardT] : me ? [me] : view.men(M, dt), dt, acc, S, { cs: opts.cam === 'game' ? 1.75 : 1.38, puck: opts.cam === 'game' ? 3.6 : 1.9, high: opts.det, near: !tv && opts.cam !== 'game', props: tv ? [A.still, A.far, ...A.nets, ...A.above] : [A.still, A.far, A.near, ...A.nets, ...A.above], panes: tv ? null : [A.glass] });
}
const gov = new Governor(size); function count(t) { if (gov.count(t)) { $('fps').firstChild.textContent = gov.now; $('fps').lastChild.textContent = gov.lowest + `\nsharpness ${Math.round(gov.sharp * 100)}%`; } }
function size() { const d = Math.min(devicePixelRatio || 1, opts.det ? 2 : 1.25) * gov.sharp; cv.width = Math.round(innerWidth * d); cv.height = Math.round(innerHeight * d); }

// ---------- fingers and buttons ----------
const P = new Map(); let gap = 0; cv.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); touched = 1; cv.setPointerCapture(e.pointerId); gap = 0; });
cv.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q) return; if (P.size === 1) { yaw -= (e.clientX - q[0]) * 0.008; pitch = clamp(pitch + (e.clientY - q[1]) * 0.006, 0.03, 1.4); } q[0] = e.clientX; q[1] = e.clientY; if (P.size === 2) { const [a, b] = [...P.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) dist = clamp(dist * gap / g, 0.4, 2.4); gap = g; } });
for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, e => { P.delete(e.pointerId); gap = 0; }); cv.addEventListener('wheel', e => { dist = clamp(dist * Math.exp(e.deltaY * 0.001), 0.4, 2.4); e.preventDefault(); }, { passive: false });
const seg = (id, key, fn) => { const show = () => { for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset.v === String(opts[key])); }; $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; opts[key] = key === 'det' ? +b.dataset.v : b.dataset.v; show(); fn(); }); show(); }; seg('cam', 'cam', () => { dist = 1; if (focus) focus.fresh = 1; gov.fresh(); }); seg('who', 'who', () => { start(); gov.fresh(); }); seg('det', 'det', () => { gov.fresh(true); size(); }); addEventListener('resize', size);

const fonts = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('800 20px "Sofia Sans Extra Condensed"'), new Promise(r => setTimeout(r, 1500))]).catch(() => { }) : Promise.resolve();
fonts.then(() => new Promise(r => setTimeout(r, 30))).then(() => { size(); scene = new Scene(cv, view); for (const _ of scene.make()); watch(cv, () => { scene = null; $('wait').hidden = false; }, () => { scene = new Scene(cv, view); for (const _ of scene.make()); start(); $('wait').hidden = true; }); start(); $('wait').hidden = true; window.__3 = { get M() { return M; }, get S() { return S; }, get sharp() { return gov.sharp; }, get locked() { return gov.locked; }, count, get stage() { return scene.stage; }, opts, view, start, draw, moves, set: (k, v) => { opts[k] = v; }, cam: (y, p, d) => { touched = 1; if (focus) focus.fresh = 1; yaw = y; pitch = p; dist = d; }, step: n => { for (let i = 0; i < n; i++) { M.step(STEP); if (i % 2) for (const p of guardT ? [me, guardT] : me ? [me] : view.men(M, STEP * 2)) if (p.pos !== 'G') { pose(view, p, M, STEP * 2); view.skates(p, STEP * 2); } else view.guard(p, M); M.ev.length = 0; } acc = 0; }, get me() { return me; }, get g() { return guardT; }, get puck() { return M.puck; } }; requestAnimationFrame(frame); }).catch(e => { $('wait').textContent = 'This phone could not start the 3D drawing: ' + e.message; throw e; });
}
