// Ties it together: loop, taps, scoreboard and menus.
{
const $ = id => document.getElementById(id), { Match, RINK } = window.Hockey, STEP = 1 / 120;
const sound = new HockeySound(); let view, side, cam; // what it is drawn with: 3D, or classic where that fails, see looks()
const store = { get(k, d) { try { const v = localStorage.getItem('kaukalo.' + k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('kaukalo.' + k, v); } catch (e) { } } };
const faceoff = new HockeyDraw($('draw'), store), net = new HockeyGhost.Net($('ghost'));
let M, mode = 'menu', acc = 0, last = 0, fade = 0, callT = 0, goalT = 0, wavT = 0, hitT = 0, hitBy = null, later = '', shown = {}; // later: what is announced as soon as the present words are gone
const opts = { lvl: +store.get('lvl', 1), len: +store.get('len', 120), snd: +store.get('snd', 1), tac: +store.get('tac', 0), rep: +store.get('rep', 1), brk: +store.get('brk', 1), hand: +store.get('hand', 0), gfx: document.documentElement.dataset.gfx === '0' ? 0 : 1 }; // gfx: 3D, or the classic look. Not a choice (what earlier versions kept as 'gfx' is not read any more), but the tests can ask for classic through data-gfx
sound.on = !!opts.snd; sound.prepare();

// The two ways to draw the game. Each is made when it is first wanted and then kept, and the game can go from one to the other at any moment: neither holds
// anything of the match but how the players move just now
const made = []; $('rink').getContext('2d'); // asked for here first, or it would not be see-through, and the 3D picture lies underneath
// back to classic because 3D does not go, with a word about it in the pause screen. later: it may go again, and is tried at the next menu, never in the middle of a game
let hope = false; function plain(why, later) { opts.gfx = 0; hope = !!later; if (why !== STUCK) store.set('tries', 0); /* it failed in good order: that is no start that came to nothing */ $('no3d').textContent = why; $('no3d').hidden = false; }
function retry() { if (hope) { hope = false; opts.gfx = 1; looks(1); } }
const NO = 'Simpler graphics: 3D doesn\u2019t work on this phone.', LATER = 'Simpler graphics: 3D was lost. It is tried again at the menu.', STUCK = 'Simpler graphics: 3D did not start the last few times. It is tried again in a few days.', WEEK = 7 * 864e5;
function looks(v) {
  const was = view; if (v) $('no3d').hidden = true;
  if (v && !made[1]) { // tries: one more when it is begun, none again once the picture has been there for a while or the page is left in good order. Should a phone give up on the page every time, the game must still open
    store.set('tries', +store.get('tries', 0) + 1); try { const D = window.Hockey3D, w = new D.View($('rink')); w.fail = later => { made[1].view.scene = null; looks(0); plain(later ? LATER : NO, later); }; w.well = () => store.set('tries', 0);
    if (w.scene) made[1] = { view: w, side: new D.Side(w), cam: new D.ShotCam(w) }; } catch (e) { setTimeout(() => { throw e; }); } if (!made[1]) { v = 0; plain(NO); } // a file that did not come, for one
  } else if (v && !made[1].view.scene) { made[1].view.set(); if (!made[1].view.scene) { v = 0; plain(LATER, true); } } // the phone took the graphics away in the meantime
  if (!v && !made[0]) { const w = new HockeyView($('rink')); made[0] = { view: w, side: new HockeySide(w), cam: new HockeyShotCam(w) }; } ({ view, side, cam } = made[v ? 1 : 0]); if (was) view.box = was.box; document.body.classList.toggle('d3', !!v); $('rink').style.opacity = 1; view.blank = false; view.tactics = !!opts.tac;
  if (!was || was === view) return; view.padT = was.padT; view.padB = was.padB; view.zoom = 1; view.crew = null; view.rigs.clear(); view.feet.clear(); view.parts.length = view.fx.length = view.trail.length = 0; view.lamp = [0, 0]; view.bulge = [0, 0]; view.bottle = [null, null]; if (ghost) ghost.a = 0; view.resize(); if (!M) return;
  view.dress(was.crest, M.teams.map(T => T.def)); if (view.zamboni) view.zamboni(); view.camera(duel && duel.base || M, 0, true); cam.trail.length = 0; cam.mark = null; if (duel) cam.follow(M.solo, 0, true); else if (aiming()) cam.follow(HockeyTarget.scene(M), 0, true); else if (brk) cam.follow(brk.s, 0, true, brk.u);
}

// what is being played: the club game of the season, a game of the career (game.career), a quick game (quick), or two computers
let game = null, quick = false; const level = () => quick ? opts.lvl : 1, length = () => quick ? opts.len : 120; // what is chosen for a quick game counts only there, with the shootout after it; everything else is always on Normal
const Tired = HockeyTired, Logos = HockeyLogos, sign = (id, d) => { const e = $(id), h = Logos.html(d, '', d.short); if (h) e.innerHTML = h; else e.textContent = d.short; }; // a club's cell on the scoreboard: its three letters, or the logo the person has loaded for it
function theme(d) { HockeyLook.wear('club', d.kit); }
// the club of whoever practises, and the first one of his quick games: that of ReelSeason, else that of the season with whoever plays for it, or KalPa before you have picked one
function ours() { return reel.S || !office.S ? { S: { clubs: reel.clubs }, my: reel.S ? reel.S.my : 6 } : { S: office.S, my: office.S.my }; }
// one hears how full the house is wherever one sees it: in the person's own rink of the career, practice there too. Away the house is full, and theirs
function housed(home) { const P = home && home.place; sound.seat(P && !P.away ? P.fill : undefined); sound.away = !!(P && P.away); }
function sides(user) {
  if (game) return [game.teams, game.crest]; if (quick || user < 0 && mode === 'menu') { const m = front.match(quick); return [m.teams, m.crest]; } const L = HockeyLeague, { S, my } = ours(), n = S.clubs.length, any = no => { let i; do i = Math.floor(Math.random() * n); while (i === no); return i; }; 
  const i = user >= 0 ? my : any(-1), a = L.def(S.clubs[i]); return [[a, L.def(S.clubs[any(i)], true)], a];
}
// ---------- practice ----------
// drill: power plays, one after the other or three of them (power.js). The shootout with three shots each is a duel without a base, target practice has M.pucks. Those with an end can be one of the career before a game (game.drill, climb.js)
let drill = null; const reach = yes => { if (yes && game && game.drill) climber.reached(); }; // its aim is met, and cannot be lost any more
function drillStep() { const w = drill.step(M); if (w) call(w); if (drill.done && (M.state !== 'dead' || M.stateT < 0.06)) attacksOver(); } // the last one is over, and its goal has been shown again
// The result of practice with an end. say: a line about it; in the career that is whether the aim was met. rows: [what, more, points]. T: whose sweater
const el = (tag, t, c) => Object.assign(document.createElement(tag), { textContent: t === undefined ? '' : t, className: c || '' });
function practised(res, say, rows, T, again) {
  mode = 'end'; sound.quiet(); $('call').classList.remove('on', 'away'); $('goal').classList.remove('on'); goalT = repT = 0; $('tip').replaceChildren(); if (game) say = climber.trained(); $('res').textContent = res; $('three').replaceChildren(); $('highlights').hidden = true; $('stats').replaceChildren(); const head = el('tr'), h = el('th', say); h.colSpan = 4; head.append(h);
  $('sum').replaceChildren(...(say ? [head] : []), ...rows.map((r, i) => { const L = el('tr', '', r.dim ? 'call' : ''); L.append(el('td', String(i + 1)), ...r.map(c => { const d = el('td', Array.isArray(c) ? c[0] : c); if (Array.isArray(c)) d.append(el('small', c[1])); return d; })); return L; }));
  $('gone').hidden = true; $('again').hidden = false; $('again').textContent = game ? 'Finish' : again; $('tomenu').parentElement.hidden = !!game; won(T); screen('end'); unroll(0);
}
function attacksOver() {
  past.edge(M); M.state = 'over'; const [a, b] = drill.goals; practised(a + (a === 1 ? ' goal' : ' goals') + ' in ' + drill.of, a ? b ? `They scored ${b === 1 ? 'one' : b} too` : '' : 'Not this time', drill.log.map(l => Object.assign([l.say, l.who ? l.who.num + ' ' + l.who.name : '', Math.round(l.t) + ' s'], { dim: l.how !== 'goal' })), M.teams[0]); // only in the career: without an end it never gets here
}
function shotsOver() {
  const [a, b] = M.teams.map(T => T.score), w = M.teams[M.win], SAID = { goal: 'Goal', save: 'Saved', ...ENDS }, of = t => M.log.filter(x => x.team === t).map(x => [x.a.num + ' ' + x.a.name, SAID[x.res]]), [X, Y] = [of(0), of(1)];
  practised(w ? w.def.name + ' win ' + Math.max(a, b) + '\u2013' + Math.min(a, b) : 'Level, ' + a + '\u2013' + b, 'You, and them', X.map((x, i) => [x, Y[i]]), w || M.teams[0], 'Three more each');
}
// ---------- one against one: breakaways and the shootout ----------
// How it is played is in solo.js, the picture is shotcam.js. brk: the camera's trip down to a breakaway and back. s: who is alone with whom, u: how far down it is
const DOWN = 0.62, BACK = 0.55, RISE = 0.2, cheers = e => e.why === 'goal' && e.me && !!view.rejoice, /* after a goal of one's own the camera leaves the ice for the men who celebrate, which only that of 3D can show */ TIPS = [['Swipe from the puck to a corner, or straight up, between his legs'], ['Watch the yellow ring', 'Tap the net where you think it is going']], told = [0, 0];
let brk = null, ghost = null;
// the last picture, laid over the next few, so that one way of drawing melts into the other
function melt() { const e = view.el, c = ghost && ghost.c || document.createElement('canvas'); c.width = e.width; c.height = e.height; c.getContext('2d').drawImage(e, 0, 0); ghost = { c, a: 1 }; }
function melting(dt) { if (!ghost || ghost.a <= 0) return; const g = view.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = ghost.a; g.drawImage(ghost.c, 0, 0); g.globalAlpha = 1; ghost.a -= dt / 0.13; }
// The words that say how
function tell(L, side) { $('tip').classList.toggle('side', !!side); $('tip').replaceChildren(...L.map(t => Object.assign(document.createElement('span'), { textContent: t }))); }
function tips(me) { const n = told[me]++; tell(n < 2 ? TIPS[me] : [], !me); }
let ended = ''; // what became of a penalty shot
// A penalty shot: the next man is not from the bench, but the camera, the words and the taps are those of the shootout. It starts down on the ice
function free(e) {
  if (!e.on) { if (brk) brk.hold = cheers(e) ? RISE : 99; $('tip').replaceChildren(); return; } /* the camera stays until they line up again */ const s = M.solo, me = s.me ? 0 : 1; ghost = null; brk = { s, u: 1, hold: 0 }; ended = ''; cam.trail.length = 0; cam.pz = 0; cam.mark = null; cam.follow(s, 0, true, 1); fade = 1; tips(me); call(me ? 'You\u2019re in goal' : 'You shoot', 1.3); $('call').classList.toggle('away', !!me); $('call').classList.toggle('mid', !me); document.body.classList.add('duel'); aside();
}
const ENDS = { post: 'Off the iron', miss: 'Wide', poke: 'Poked away' };
function alone(e) {
  if (e.on) { if (!M.solo) return; const s = M.solo; if (s.me && s.p.team !== M.user) { call('Breakaway against you', 1.1); return; } /* the friend's: he has the camera, his shot meets our goalie by himself */ melt(); brk = { s, u: brk && brk.s.me === s.me ? brk.u : 0, hold: 0 }; cam.trail.length = 0; cam.pz = 0; cam.mark = null; cam.follow(s, 0, true, brk.u); const me = s.me ? 0 : 1; tips(me); call(me ? 'Breakaway, you\u2019re in goal' : 'Breakaway', 1.1); $('call').classList.toggle('away', !!me); $('call').classList.toggle('mid', !me); document.body.classList.add('duel'); aside(); }
  else if (brk && brk.s.over && !brk.hold) { brk.hold = { goal: cheers(e) ? RISE : 99, save: 0.4, poke: 0.4, shot: 0.7 }[e.why] || 0.05; $('tip').replaceChildren(); }
}
// the word on a breakaway or penalty shot stands on the ice between his skates and the shooter's helmet, smaller when they are close, and goes along as they close in. Where there is no room it is the shooter it lies on, never the goalie
function aside() {
  const c = $('call'), s = brk.s, d = view.d; if (callT <= 0 || s.over || !c.classList.contains('mid')) return;
  const b = c.firstElementChild, top = Math.max(106 /* below the word of the strip */, cam.P(s.g.x, s.g.y - 3 * s.e, 0)[1] / d + 6), room = cam.P(s.p.x, s.p.y, 6.5)[1] / d - top - 6, was = parseFloat(b.style.fontSize) || 46, size = Math.max(24, Math.min(was, Math.floor(room - 19 /* its edges */)));
  c.style.top = top.toFixed(1) + 'px'; if (size < was) b.style.fontSize = size + 'px';
}
function up() { if (!brk) return; brk = null; $('tip').replaceChildren(); document.body.classList.toggle('duel', !!duel); if (!M.free) $('call').classList.remove('away'); /* the word of a penalty shot is still up there */ }
function dive(dt) { // the camera on its way down, down there, or on its way back
  view.won(M); // the rings are not drawn down there, but it has to see every pass
  if (!brk.s.over) brk.u = Math.min(1, brk.u + dt / DOWN); else if ((brk.hold -= dt) <= 0) brk.u -= dt / BACK;
  if (brk.u <= 0) { cam.follow(brk.s, dt, false, 0); cam.frame(M, brk.s, dt, acc); melt(); up(); return; } cam.follow(brk.s, dt, false, brk.u); aside(); cam.frame(M, brk.s, dt, acc);
}
// a tap while somebody is alone with a goalie. Returns false if it was for nobody there
function wing(s, X, Y) { return M.teams[M.user].sk.find(p => { if (p === s.p) return false; const o = cam.P(p.x, p.y, 2.5); return o[3] > 18 && Math.hypot(o[0] - X, o[1] - Y) < 36 * view.d; }); } // the teammate there
const press = (x, z) => { cam.mark = { x, z, t: 0 }; }, onNet = q => { const m = Math.max(0.9, 24 * view.d / q.px); return Math.abs(q.x) < 3 + m && q.z > -Math.min(m, 1.2) && q.z < 4 + m; }; // the net, with a finger's width around it
function soloTap(e) {
  const s = M.solo, d = view.d, X = e.clientX * d, Y = e.clientY * d, q = cam.point(X, Y, s.e);
  if (!s.me) { if (tap('stop', q.x, q.z)) { press(...s.g.sv.to); sound.play('press', 0.6); } return true; }
  const mate = duel ? null : wing(s, X, Y); if (!mate && beside(e, true)) { button(e.pointerId, e); return true; } if (mate) { tap('tapPass', mate.x, mate.y); return true; }
  if (onNet(q)) tell(TIPS[0], true); return true; // nor is the net to be tapped down here: he shoots with the puck. The ice takes no tap either: he finds his own way
}

// The shootout: turns and marks are in shootout.js. M is the shootout while it lasts. After a game that is still level (base) its winner gets one more goal
let duel = null; const SAVES = { glove: 'Glove save', blocker: 'Blocker save', pad: 'Pad save', stick: 'Stick save', chest: 'Saved' };
// ---------- target practice ----------
// How it goes is in target.js: M is the practice while it lasts, and what tells it from a game is M.pucks. The game's own loop plays it, seen by the camera of a breakaway
let hinted = 0;
const aiming = () => !!(M && M.pucks) && mode !== 'menu', above = () => aiming() ? innerHeight > 480 || innerWidth < 560 /* as in the styles */ ? 124 : 62 : 72; // above: how much of the screen the scoreboard takes, with what is lit under it, or beside it on a phone on its side
function targets(g) {
  faceoff.clear(); past.fresh(); gem = null; gemT = 0; sound.start(); game = g || null; quick = false; drill = duel = null; up(); const [teams, home] = sides(0); housed(home); if (!home.place) sound.house = 0.35; view.dress(home, teams); theme(teams[0]); sign('n0', teams[0]);
  mode = 'play'; M = new HockeyTarget.Target({ teams }); M.ev.length = 0; n = 0; cut(); struck = null; swipe = thumb = lastTap = null; net.clear(); view.zamboni(); view.feet.clear(); view.rigs.clear(); view.fx.length = 0; view.zoom = 1; view.lamp = [0, 0]; repT = goalT = 0; acc = 0; shown = {}; $('goal').classList.remove('on'); $('call').classList.remove('on', 'away'); $('rep').hidden = true; screen(null); view.camera(M, 0, true); cam.trail.length = 0; cam.pz = 0; cam.mark = null; cam.follow(HockeyTarget.scene(M), 0, true); fade = 1; aimed(); hint();
}
function hint() { const legs = M.part.x[0] * M.part.x[1] < 0, t = hinted > 1 || M.leg !== 'set' ? '' : legs ? 'Swipe straight up: between the legs' : M.pucks.length === 0 ? 'Swipe from the puck to the corner that is lit' : M.pucks.length > 2 ? 'Swipe during the pass: a one-timer counts double' : ''; tell(t ? [t] : [], true); }
function aimFrame(dt) { const s = HockeyTarget.scene(M), d = view.d; cam.follow(s, dt); const mark = cam.mark; cam.mark = null; cam.frame(M, s, dt, dt ? acc : 0); cam.mark = mark; if (opts.gfx && !(view.scene && view.scene.ready)) return; const g = view.g; g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1; HockeyTarget.light(g, M, (x, y, z) => cam.P(x, y, z * cam.U).map(v => v / d)); g.setTransform(1, 0, 0, 1, 0, 0); cam.g = g; cam.cues(M, s, dt); /* the mark of the finger lies over what is lit */ }
// beside the button a press is one on it. Nothing else can be tapped, as there is nobody to beat
function aimTap(e) { if (beside(e, true)) button(e.pointerId, e); }
function aimed() { // the five pucks: hit, hit first time, missed, and the one that is next
  const row = document.createElement('div'); row.className = 't0'; row.setAttribute('aria-label', M.pucks.filter(r => r.hit).length + ' of ' + M.pucks.length + ' hit'); for (let i = 0; i < 5; i++) { const r = M.pucks[i], o = document.createElement('i'); o.className = r ? r.hit ? r.one ? 'in dbl' : 'in' : 'out' : i === M.pucks.length ? 'now' : ''; row.append(o); } $('so').replaceChildren(row);
}
function marked(e) { // what came of a shot
  const r = e.r; call(r.hit && r.one ? 'Two points' : r.say, 1.1); $('call').classList.add('low'); $('call').classList.toggle('away', !r.hit); $('tip').replaceChildren(); aimed(); reach(M.points >= HockeyClimb.DRILLS.target.aim);
}
function aimsOver() {
  if (!aiming() || M.leg !== 'over' || mode !== 'play') return; hinted++; const was = +store.get('aim2', 0), p = M.points, hits = M.pucks.filter(r => r.hit).length; if (!game && p > was) store.set('aim2', p) /* 'aim' is from when the net itself was tapped, which was easier */;
  practised(p + (p === 1 ? ' point' : ' points'), hits + ' of 5 hit. ' + (p > was ? was ? 'Your best yet, it was ' + was : 'Your first mark to beat' : !was ? 'It lights up where to shoot' : p === was ? 'As good as your best' : 'Your best: ' + was),
    M.pucks.map(r => Object.assign([HockeyTarget.PARTS[r.part].name, r.hit ? (r.one ? 'One-timer' : 'Hit') + (r.iron ? ', in off the iron' : '') : r.say, String(r.points)], { dim: !r.hit })), M.teams[0], 'Shoot again');
}
// base: the game it decides, five shots each. Without one it is practice, three shots each, all of them taken, which can end level
// old: one that was begun, and goes on (ReelSeason)
function shootout(base, g, old) {
  faceoff.clear(); past.fresh(); gem = null; gemT = 0;
  sound.start(); drill = null; up(); let teams, home; if (base) { teams = base.teams.map(T => T.def); home = view.crest; } else { game = g || null; quick = false; [teams, home] = sides(0); }
  housed(home); view.dress(home, teams); theme(teams[0]); HockeyLook.wear('foe', teams[1].kit); sign('n0', teams[0]); sign('n1', teams[1]);
  duel = { how: '', base }; mode = 'duel'; swipe = thumb = null; net.clear(); M = old || new HockeyShootout.Shootout({ teams, level: level(), rounds: base ? 5 : 3, all: !base }); view.zamboni(); view.crew = null; view.lamp = [0, 0]; repT = goalT = 0; acc = 0; shown = {}; $('goal').classList.remove('on'); screen(null); turn(); if (old && M.phase === 'after') { $('call').classList.remove('on'); tell([]); } hold();
}
function tie(m) { if (M !== m || duel) return; if (mode === 'paused') { setTimeout(() => tie(m), 400); return; } if (mode === 'play') shootout(m); }
function turn() { // the next man is at centre ice
  const me = M.side === M.user ? 0 : 1; call(me ? 'You\u2019re in goal' : 'You shoot', 1.3); $('call').classList.toggle('away', !!me); $('call').classList.toggle('mid', !me); tips(me); named(M.solo.p.a, !!me); cls('who', 'off', false);
  duel.how = ''; duel.seen = false; duel.u = 1; n = 0; struck = null; cut(); view.lamp = [0, 0]; cam.trail.length = 0; cam.pz = 0; cam.mark = null; cam.follow(M.solo, 0, true); fade = 1; marks();
}
function marks() {
  const n = Math.max(M.rounds, ...M.marks.map(L => L.length), M.marks[0].length === M.marks[1].length && M.win < 0 && !M.all ? M.marks[0].length + 1 : 0);
  $('so').replaceChildren(...M.marks.map((L, t) => { const row = document.createElement('div'); row.className = 't' + t; row.setAttribute('aria-label', M.teams[t].def.name + ': ' + L.filter(Boolean).length + ' of ' + L.length); for (let i = Math.max(0, n - 8); i < n; i++) { const o = document.createElement('i'); o.className = i < L.length ? (L[i] ? 'in' : 'out') : i === L.length && M.phase !== 'after' && t === M.side ? 'now' : ''; row.append(o); } return row; }));
}
const round = (X = M) => Math.max(1, Math.ceil((X.log.length + (X.phase === 'after' ? 0 : 1)) / 2));
function duelFrame(dt) {
  acc += dt; while (acc >= STEP) { M.step(STEP); acc -= STEP; if (mode === 'duel') roll(); for (const e of M.ev) { if (mode === 'duel') sound.event(e, M); view.event(e, M); if (e.k === 'shot') shoots(e); if (e.k === 'goal') { banner(e, 9); /* after() takes it away */ keepGoal(e); } if (e.k === 'save') { duel.how = SAVES[e.how]; clip = keep({ say: duel.how, e: -e.g.T.dir }, shotN, n); } if (e.k === 'done') said(e); } M.ev.length = 0; }
  if (mode === 'duel') {
    sound.frame(M, dt); hudClock(); knob(); net.frame(M, dt, true); if (callT > 0 && (callT -= dt) <= 0) $('call').classList.remove('on'); if (goalT > 0 && (goalT -= dt) <= 0) $('goal').classList.remove('on');
    if ((M.res === 'goal' && M.phT > 1.8 || M.res === 'save' && M.phT > 1.2) && opts.rep && clip && !duel.seen) { duel.seen = true; replay(clip); return; } if (M.phase === 'after' && M.phT > (M.res === 'goal' ? 3 : 2.2)) { after(); if (!duel) return; } // decided, and back in the game it was for
  }
  if (!view.rejoice) duel.u = 1; else if (M.res === 'goal' && M.solo.me) { view.camera(M, dt, true); if (M.phT > RISE) duel.u = Math.max(0, duel.u - dt / BACK); } cam.follow(M.solo, dt, false, duel.u); cam.frame(M, M.solo, dt, acc);
}
function said(e) { if (duel.base && game && game.career) climber.stands(duel.base, M); if (duel.base && third()) M.win < 0 ? hold() : host().over(game, ...duel.base.teams.map((T, i) => T.score + (M.win === i ? 1 : 0)), game.night ? 2 : 1); if (e.res === 'goal') $('call').classList.remove('on'); /* the banner says it */ else call({ save: duel.how, ...ENDS }[e.res], 2.4); $('tip').replaceChildren(); marks(); reach(M.all && HockeyShootout.winner(M.marks, M.rounds) === 0); }
function after() {
  goalT = 0; $('goal').classList.remove('on');
  if (M.win < 0) past.edge(M); if (M.another()) { for (const e of M.ev) view.event(e, M); M.ev.length = 0; turn(); return; }
  if (!duel.base) { shotsOver(); return; }
  $('call').classList.remove('on', 'away'); const g = duel.base, so = M.teams.map(T => T.score); g.teams[M.win].score++; g.so = so; M = g; duel = null; shown = {}; view.rigs.clear(); view.feet.clear(); view.crew = null; view.camera(M, 0, true); mode = 'play'; hudClock(); finish();
}
// ---------- goal replays ----------
// While you play, a copy of the match is kept every half second with the taps that followed. After a goal the latest useful copy is played out
// again with the same taps, and slowed down around the shot. It is shown from the TV camera at the side, from behind the net, or from above.
// Big saves get one too, at the next whistle, as play often goes on: the copy and the taps are put by when it happens (gem). In the shootout every save does.
// All of them are kept until the result is left, to be watched again from there.
function film(R, dt, frame, fr, hot, snap) { if (rep.side) { side.camera(R, dt, rep.e, hot, snap, rep.back, rep.iron && !snap && R === rep.M && rep.n > rep.key - 34); if (!snap) side.draw(R, frame, fr); } else { view.rerun = true; /* a replay is seen from the usual camera, wherever the puck is */ view.camera(R, dt, snap); view.rerun = false; if (!snap) view.draw(R, frame, fr, false); } }
let n = 0, tape = [], taps = [], shotN = 0, repT = 0, rep = null;
// clip: one goal or save: a copy of the match (m, after n steps), the taps from there on, when the shot and the goal were (shot, key) and at which net (e). Its copy is copied again whenever it is shown.
// clips: those of this game, in the order in which they came. clip alone: the latest, whose taps are still being noted
let clip = null, clips = [], review = null; const cut = () => { tape.length = taps.length = 0; clip = null; };
// Now and then it is from behind the net, for goals where that shows more than the side (HockeySide.rear), never twice running. struck: where the last shot came from
let struck = null, rear = false; function shoots(e) { shotN = n; const pk = M.puck, was = tape.filter(q => q.n <= n - 40).pop(), x = Turn.is(M) ? -pk.x : pk.x; struck = { n, x: Math.abs(pk.x), y: pk.y, over: was ? Math.abs(x - was.m.puck.x) : 0, one: !!e.one, solo: !M.solo ? 0 : M.solo.p.team === M.user ? 1 : M.solo.me ? 0 : -1 /* a friend's he has seen from above, like any other goal */ }; }
// how good a save was: from close in, off a one-timer or alone with him, at full stretch
function worth(e) { const c = v => Math.max(0, Math.min(1, v)); return c((32 - e.d) / 20) + (e.one ? 0.5 : 0) + (e.solo ? 0.9 : 0) + c((Math.abs(e.off) - 1) / 1.4) * 0.8 + (e.z > 2.4 ? 0.2 : 0) + ({ glove: 0.3, pad: 0.15, blocker: 0.1 }[e.how] || 0); }
const GEM = 1.45, GEMS = 3; let gem = null, gems = [0, -99], gemT = 0; // the best save since the last whistle; how many have been shown this game, and when
const early = (shot, key) => { const from = Math.min(shot - 230, key - 300); return tape.filter(x => x.n <= from).pop() || tape[0]; };
const keep = (G, shot, key) => { const t = early(shot, key); return t ? Object.assign(G, { n: t.n, m: t.m, taps: taps.filter(x => x.n >= t.n), shot, key }) : null; };
function keepGoal(e) {
  const g = e.g; clip = keep({ g, so: !!duel, iron: !!g.iron, e: M.teams[e.team].dir, from: struck && struck.n === shotN ? struck : null }, shotN, n);
  if (clip && !drill && !(duel && !duel.base)) clips.push(clip); // practice has no list of goals to watch
}
function keepSave(e) { const w = e.free ? 9 : worth(e); /* one on a penalty shot is always shown */ if (!opts.rep || drill || !e.free && (w < GEM || gems[0] >= GEMS || M.t - gems[1] < 25 || gem && gem.w > w)) return; const s = shotN < n - 240 ? n - 60 : shotN, G = keep({ w, e: -e.g.T.dir, who: e.g.a, free: !!e.free, say: (e.free ? 'Save, ' : 'Big save, ') + e.g.a.name }, s, n); if (G) gem = G; }
const past = new HockeyNotes.Past(); // the last seconds, for a note from the pause screen (notes.js). Unlike the tape it goes on across faceoffs
const jot = t => { past.tap(t.f, t.a); taps.push(t); for (const G of [gem, clip]) if (G && t.n <= G.key + 90) G.taps.push(t); };
const Turn = HockeyTurn;
// A real game that was taken over, in ReelSeason or from last night: how it stands is kept, so that whoever comes back goes on from there (taken.js). host: whose it is
const host = () => game.night ? night : reel;
const third = () => !!(game && game.reel) && mode !== 'end' && mode !== 'menu', hold = () => { if (third()) host().keep(game, duel ? duel.base : M, duel && M); };
// M and rep.M are turned here (turn.js) if this is the phone of team 1. Only steps, copies and taps are done with the match as it really is
const duo = () => friend.pair && friend.pair.game && mode !== 'menu' ? friend.pair : null; // the game against a friend, if that is what is being played (friend.js, net.js)
const count = (f, a) => { jot({ n, f, a }); return M[f](...a); };
function tap(f, ...a) { a = Turn.tap(M, f, a); Turn.off(M); const D = duo(); if (D) { const r = D.tap(M, f, a); Turn.on(M); return Turn.spot(M, r); } /* it counts a moment later, on both phones at once */ jot({ n, f, a }); const r = M[f](...a); Turn.on(M); return Turn.spot(M, r); }
// a second tap on the man a pass is going to
function second(x, y, same) { const D = duo(); if (!D) return M.again(x, y, same); if (Turn.is(M)) { x = -x; y = -y; } Turn.off(M); const r = D.again(M, x, y, same); Turn.on(M); return r; }
// a tap of the other person's, as his phone passed it on: a has all the arguments of f, and u is his team
window.__two = { theirs }; // for test/turn.js
function theirs(f, a, u) { Turn.off(M); jot({ n, f, a: [...a, u] }); M[f](...a, u); Turn.on(M); }
const snap = () => { try { tape.push({ n, m: M.copy() }); } catch (e) { opts.rep = 0; /* a browser that cannot copy a match (Safari before 15.4) */ } };
function roll() { n++; past.step(M); if (M.pucks) return; /* no replays of target practice */ /* also with replays switched off, for the result */ if (n % 60 === 0 && (M.state === 'play' || M.state === 'faceoff')) { snap(); if (tape.length > 16) { tape.shift(); while (taps.length && taps[0].n < tape[0].n) taps.shift(); } } }
// Where one is shown from. In the game from the side, now and then from behind the net (or from above, if that is chosen). Watched again from the result always from another place than the time before,
// behind the net where that shows the goal at all; what only the side shows, a save or a shot from a sharp angle, comes from there again
function place(G) {
  const home = opts.rep === 2 ? 'above' : 'side', f = !!side.behind /* classic has no such camera */ && G.g && G.from && { ...G.from, d: 89 - G.from.y * G.e, z: G.g.z, iron: G.iron };
  if (review) return G.cam !== home ? home : f && HockeySide.shows(f) ? 'back' : 'side'; if (!G.g) return home; rear = home === 'side' && !!f && HockeySide.rear(f) && !rear; return rear ? 'back' : home;
}
function replay(G) {
  if (!G) return; const cam = G.cam = place(G), M = G.m.copy(), again = review; if (!again && G.w && !clips.includes(G)) clips.push(G); // a big save that is shown is one of the highlights
  rep = { M, n: G.n, key: G.key, e: G.e, taps: G.taps.slice(), shot: Math.max(G.shot - 42, G.n), end: G.key + (G.g ? 78 : 66), acc: 0, sp: 1, on: 0, rigs: view.rigs, feet: view.feet, side: cam !== 'above', back: cam === 'back', iron: !!G.iron }; mode = 'replay';
  $('rep').firstChild.textContent = again && G.g ? G.g.who.num + ' ' + G.g.who.name : G.say || 'Replay'; $('rep').lastChild.textContent = again && again.list.length > 1 ? again.i + 1 + ' of ' + again.list.length + ', tap to skip' : 'Tap to skip';
  view.rigs = new Map(); view.feet = new Map(); view.crew = null; view.bottle = [null, null]; view.ring = null; view.swift = 2.5; view.trail.length = view.parts.length = 0; view.lamp = [0, 0]; $('goal').classList.remove('on'); goalT = 0; $('rep').hidden = false; screen(null); up(); if (!again && G.w && callT > 0 && !G.free) rep.call = later || spoken; /* what the referee called is said again afterwards. After a penalty shot the faceoff follows at once, as nobody else is on the ice */ $('call').classList.remove('on');
  for (const i of ['pause', 'ghost', 'shoot', 'pull', 'strip', 'sog', 'who', 'so', 'tip']) $(i).hidden = true; $('leave').hidden = !(again && again.list.length > 1); if (view.scene) view.scene.hall.flash = null; /* the screens over the ice do not know of a goal before it falls */ side.trail.length = 0; side.pz = 0; Turn.on(M); if (again) hudClock(M); /* the copy: how it stood then */ film(M, 0, 0, 0, false, true); fade = 1;
}
function replayFrame(dt) {
  const r = rep, R = r.M, slow = r.n >= r.shot && r.n < r.key + 40, hit = r.iron && r.n > r.key - 18 && r.n < r.key + 20; /* off the iron and in: slower still, to see it happen */ r.on += dt; r.sp += ((hit ? 0.14 : slow ? 0.45 : 1) - r.sp) * Math.min(1, dt * 12); r.acc += dt * r.sp;
  Turn.off(R); while (r.acc >= STEP && r.n < r.end) { while (r.taps.length && r.taps[0].n <= r.n) { const t = r.taps.shift(); if (t.n === r.n) R[t.f](...t.a); } R.step(STEP); r.n++; r.acc -= STEP; if (R.ev.length) Turn.on(R); for (const e of R.ev) { if (e.k === 'setup') continue; view.event(e, R); if (e.k === 'goal') sound.play('net', 0.6, e.x, 1, 0.3); else sound.event(e, R, r.n > r.shot - 8 ? 0.5 : 1); } R.ev.length = 0; Turn.off(R); } Turn.on(R);
  view.zoom += ((r.iron && r.n > r.key - 34 ? 2.2 : r.n > r.shot - 90 ? 1.5 : 1.12) - view.zoom) * Math.min(1, dt * 2.6); sound.frame(R, dt); if (review) hudClock(R); film(R, dt, dt * r.sp, r.acc, r.n > r.shot - (r.back ? 130 : 90)); if (r.n >= r.end) replayEnd();
}
// what a replay had borrowed goes back
function drop() { view.ring = null; view.swift = 1; view.rigs = rep.rigs; view.feet = rep.feet; rep = null; view.crew = null; view.bottle = [null, null]; view.zoom = 1; view.trail.length = view.parts.length = 0; view.lamp = [0, 0]; $('rep').hidden = true; }
function replayEnd() {
  const said = rep.call; drop(); if (review) { if (++review.i < review.list.length) replay(review.list[review.i]); else reviewed(); return; }
  mode = 'play'; screen(null); if (M.state === 'dead' && !duo()) past.set(M, 'stateT', said ? 1.3 : Math.min(M.stateT, 0.05)); if (said) call(said, Math.max(0.4, Math.min(1.8, M.stateT))); /* gone before they line up: the faceoff's window needs the room */ view.camera(M, 0, true); fade = 1; if (duel) { mode = 'duel'; after(); }
}
// From the result: one goal, or several in a row. A tap goes on to the next, the cross in the corner leaves all of them. Afterwards the result is there again as it was left; the match itself stands still meanwhile, over as it is.
// review: what is being shown, and how far down the list of goals was
function watch(list) { if (mode !== 'end' || !list.length) return; review = { list, i: 0, top: $('tale').scrollTop, on: document.activeElement }; replay(list[0]); }
function reviewed() { if (rep) drop(); $('leave').hidden = true; /* not in between, or it would lose the focus */ const { top, on } = review; review = null; mode = 'end'; hudClock(); screen('end'); if (on && $('tale').contains(on)) on.focus({ preventScroll: true }); /* for a keyboard */ unroll(top); view.camera(M, 0, true); fade = 1; }
// pair: two people, { teams, home, seed } and if wanted { period }, the same on both phones. user is the team of the one on this phone
function begin(user, pair) { quick = mode === 'play' && user === 0 && !game && !drill && !pair; closed(); sound.quiet(); /* the cheers of the last game */ if (rep) drop(); $('leave').hidden = true; /* a friend has left, or wants the next game, in the middle of one */ review = null; clips = []; inter = null; shots = [0, 0]; n = 0; struck = null; past.fresh(); faceoff.clear(); net.clear(); swipe = thumb = null; gem = null; gems = [0, -99]; gemT = 0; cut(); up(); $('tip').replaceChildren(); repT = 0; view.zoom = 1; $('rep').hidden = true;  const [teams, home] = pair ? [pair.teams, pair.home] : sides(user), [us, them] = pair && user === 1 ? [teams[1], teams[0]] : teams; view.dress(home, [us, them]); housed(home); /* the crowd is theirs, in an away game of the career */ if (mode === 'play') theme(us); HockeyLook.wear('foe', them.kit); sign('n0', us); sign('n1', them); const how = { teams, user, people: pair && [0, 1], seed: pair && pair.seed, level: level(), period: mode === 'menu' ? 600 : pair && pair.period || game && game.period || length(), fouls: drill ? 0 : 1, wins: drill ? 0 : -1, draws: mode === 'play' && user >= 0 && !drill, solos: mode === 'play' && (!!pair || !!opts.brk), ends: mode === 'play' && user >= 0 && !pair && !(game && !game.reel && (game.career ? game.title : office.S.po)) ? 1 : 0 }; M = game && game.reel ? host().make(game, how) : new Match(how); Turn.on(M); if (drill) drill.begin(M); view.zamboni(); view.feet.clear(); view.rigs.clear(); view.crew = null; view.lamp = [0, 0]; acc = 0; lastTap = null; shown = {}; $('goal').classList.remove('on'); $('call').classList.remove('on'); view.camera(M, 0, true); }
// A finger that came down before the result was there meant what was there before it, a replay to be skipped say: when it goes up it presses nothing
let downT = 0, endT = 0; addEventListener('pointerdown', e => { downT = e.timeStamp; }, true); $('end').addEventListener('click', e => { if (e.detail && downT < endT) { e.stopPropagation(); e.preventDefault(); } }, true);
const LOW = '#menu:not([hidden]),#quick:not([hidden]),#friend:not([hidden]),#practice:not([hidden]),#moved:not([hidden])'; // the pages above which some ice is seen
function screen(id) { if (id === 'end' && $('end').hidden) endT = performance.now(); if (!$('note').hidden && id !== 'note' && id !== 'paused') keepNote(); /* taken away while somebody writes, as a friend has left the game: what is there is kept */ $('draw').hidden = !!id || mode === 'replay' || !!duel; for (const s of ['menu', 'paused', 'note', 'end', 'howto', 'office', 'career', 'reel', 'night', 'logos', 'pick', 'moved', 'friend', 'practice', 'quick']) $(s).hidden = s !== id; const g = !id, low = LOW.includes('#' + id + ':'); /* the ice shows above it */ legs(); $('bug').hidden = low || id === 'howto' || id === 'office' || id === 'career' || id === 'reel' || id === 'night' || id === 'logos' || id === 'pick'; $('pause').hidden = !g; $('shoot').hidden = !(g && M && M.user >= 0) || mode === 'replay'; $('pull').hidden = $('shoot').hidden || !!duel; $('ghost').hidden = $('shoot').hidden; if (g) room(); $('so').hidden = !(g && (duel || aiming())); document.body.classList.toggle('aims', aiming()); $('tip').hidden = !g; document.body.classList.toggle('duel', !!(duel || brk)); $('strip').hidden = !g || !!duel; $('sog').hidden = !g || !!duel || aiming(); $('who').hidden = !g; view.padT = low ? 6 : duel ? 50 : above(); view.padB = low ? $(id).offsetHeight : 6;
  const rests = !!(g && inter && inter.up); if (id === 'menu') front.show(); /* liiga.fi may have said something meanwhile */ $('inter').hidden = !rests; document.body.classList.toggle('resting', rests); if (rests) for (const i of ['shoot', 'ghost', 'pull', 'strip', 'who', 'tip']) $(i).hidden = true; // between periods nobody plays
}

const set = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };
const cls = (id, c, on) => { if (shown[id + c] !== on) { shown[id + c] = on; $(id).classList.toggle(c, on); } };
const ORD = ['', '1st', '2nd', '3rd'], periodName = p => p > 4 ? ['2nd', '3rd'][p - 5] ? ['2nd', '3rd'][p - 5] + ' overtime' : p - 3 + 'th overtime' : p > 3 ? 'Overtime' : ORD[p] + ' period';
// X: the match, or while a goal is watched again from the result the copy that is being played
const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), clock = X => { const s = Math.max(0, X.clock); return X.real ? HockeyReel.time(X) : s < 10 ? s.toFixed(1) : mmss(s); };
function hudClock(X = M) { const per = X === M && inter && !inter.from ? inter.p - 1 : X.real ? HockeyReel.per(X) : X.period; /* from the horn until the window between periods has gone it is still the one that ended */ set('s0', String(X.teams[0].score)); set('s1', String(X.teams[1].score)); set('per', X.marks ? 'Round' : per > 3 ? 'OT' : ORD[per]); set('clk', X.marks ? String(round(X)) : clock(X)); }
const sog = () => { for (const t of [0, 1]) set('g' + t, String(HockeyReel.onGoal(M, t))); }; // shots on goal
function hud() {
  if (aiming()) { $('strip').style.fontSize = ''; set('strip', M.part.name); cls('strip', 'off', M.leg === 'after' || M.leg === 'over'); cls('strip', 'c1', false); cls('strip', 'c2', true); } else strip(); view.hot = game && game.career && !duel ? climber.wanted() : null; // whom the task of the career is about: marked on the ice
  legs(); sog();
  if (aiming()) { set('s0', String(M.points)); set('clk', M.left.toFixed(1)); } else if (drill) { set('s0', String(drill.goals[0])); set('s1', String(drill.goals[1])); set('per', 'Try'); set('clk', drill.of ? drill.tries + '/' + drill.of : String(drill.tries)); } else hudClock();
  if (M.user >= 0) {
    const T = M.teams[M.user], c = M.puck.c, up = M.puck.y * T.dir, r = M.puck.pass && M.puck.pass.by.team === T.id ? M.puck.pass.to : null, p = c && c.team === T.id ? c : r;
    const O = M.teams[1 - M.user], gk = c === T.g, home = gk && M.crease(c), solo = M.solo && M.solo.me && M.solo.p.team === M.user, live = M.phase ? alive() : M.state === 'play' && !(brk && !brk.s.me) && !(M.pucks && (M.leg === 'after' || M.leg === 'over')); // there without the puck too: a press waits a moment for whoever wins it
    cls('shoot', 'off', !live); if (live) set('shoot', home ? 'Cover' : solo || up > 25 || (O.out && up > -8) ? 'Shoot' : up > -25 ? 'Dump' : 'Clear'); // a word for each zone
    cls('shoot', 'lit', !!M.ahead || !!(M.queue && (M.queue.k === 'shoot' || M.queue.then)) || !!duo() && duo().pace.waiting().some(t => t[0] === 's' || t[0] === 't') || !!(c && c.team === M.user && (c.wind > 0 || c.about)) || home && c.how === 'cover'); // the press counted: lit until the shot goes, the whistle blows, or the press runs out
    // late and behind: offer the extra attacker
    const dn = O.score - T.score, late = M.period === 3 && M.clock < M.periodLen * 0.3 && (M.state === 'play' || M.state === 'faceoff'); cls('pull', 'off', !!M.phase || !(late && dn > 0 && dn < 4) && !(T.out && late)); set('pull', T.out ? 'Goalie back' : 'Pull goalie'); 
    // who has the puck, or gets the pass, theirs too, in their colours. It lies over a corner of the ice: gone while the person's team is down there, and for theirs whenever the puck comes near it
    if (M.free) { named(M.free.a, M.free.team !== M.user); cls('who', 'off', M.phase === 'after'); }
    else { const q = p || c || M.puck.pass && M.puck.pass.to; if (q && q.a) named(q.a, !p); cls('who', 'off', !q || M.state !== 'play' || (p ? up < -45 : !brk && covers())); }
  } else { const c = M.puck.c; if (c) named(c.a, c.team === 1); cls('who', 'off', !c); }
}
// in an attempt of a shootout, or a penalty shot: the puck to shoot with is there while the person has the puck on his stick, from before the whistle, so that a thumb finds it
function alive() { const s = M.solo; return !!s && s.me && s.p.team === M.user && !s.over && M.puck.c === s.p; }
function knob() { cls('shoot', 'off', !alive()); set('shoot', 'Shoot'); cls('shoot', 'lit', alive() && M.solo.p.wind > 0); } // in the shootout, which has no hud()
function named(a, foe) { set('who', a.num + ' ' + a.name); cls('who', 'foe', foe); }
function covers() { const [x, y] = view.toScreen(M.puck.x, M.puck.y, 0); if (y < innerHeight * 0.6) return false; const r = $('who').getBoundingClientRect(); return x > r.left - 34 && x < r.right + 34 && y > r.top - 34; } // would the name lie over the puck?
// What both teams have left in their legs, under name and score (tired.js): all through a game, at whistles and faceoffs too, where one sees it fill up as they change. Not in a replay, a penalty shot or the shootout, nor once it is over
function legs() {
  const on = (mode === 'play' || mode === 'paused' || mode === 'rest') && !!M && Tired.ice(M) && M.state !== 'over';
  for (const t of [0, 1]) { const id = 'legs' + t; cls(id, 'off', !on); if (!on) continue; const v = Math.round(Tired.team(M.teams[t]) * 200) / 200, n = Tired.stage(v), k = Math.max(0.05, v); /* never wholly empty, or the red would be gone when it is at its worst */ if (shown[id] !== k) { shown[id] = k; $(id).firstElementChild.style.transform = `scaleX(${k})`; } cls(id, 'mid', n === 1); cls(id, 'low', n === 2); }
}
const numbered = a => '#' + a.num + ' ' + a.name; // in the strip and on the card of a penalty, nowhere else
// power play strip: who is up, and for how long
function strip() {
  const [A, B] = M.teams, n = Math.max(1, A.sk.length) + ' on ' + B.sk.length, u = M.up(A), sec = L => mmss(M.real ? HockeyReel.penalty(M, Math.max(0, L.box[0].t)) : Math.ceil(Math.max(0, L.box[0].t) - 1e-6)); // beside the clock of a real game a penalty has its two minutes
  let t = '', c = 0; if (M.free && !M.phase) { t = M.free.kind + ', ' + numbered(M.free.by); c = M.free.team; } else if (M.phase) { t = 'Penalty shot, ' + M.teams[M.side].def.short; c = M.side; } else if (M.ic) { t = 'Delayed icing, ' + M.teams[M.ic.team].def.short; c = 1 - M.ic.team; } else if (wavT > 0) { t = 'Icing waved off'; c = 2; } else if (hitT > 0 && !M.delayed) { t = 'Big hit, ' + hitBy.t; c = hitBy.c; } else if (M.delayed) { t = 'Delayed penalty'; /* no more: which foul, and whose, nobody knows before the whistle */ c = 1 - M.delayed.T.id; } else if (M.period > 3 && !u) { const k = M.freed || A.box.length ? Math.min(5, A.sk.length) : 3; t = k + ' on ' + k; /* more of them while somebody is back from the box, or with one of each in it */ } else if (u) { const T = u > 0 ? A : B, O = u > 0 ? B : A; c = T.id; t = (Math.abs(u) > 1 ? 'Five on three ' : 'Power play ') + (O.box.length ? sec(O) : ''); } else if (A.box.length && (B.box.length || M.state !== 'dead' && M.state !== 'break')) { /* just called, and he is still on the ice: nothing yet */ t = n + ' ' + sec(A); c = 2; }
  if (!M.free && !M.delayed /* then it says that and nothing else */ && (A.out === 2 || B.out === 2)) { t = (t ? t + ', empty net ' : 'Empty net ') + (A.out === 2 ? A : B).def.short; if (!u) c = A.out === 2 ? 1 : 0; }
  if (shown.strip !== t || shown.across !== innerWidth) { set('strip', t); shown.across = innerWidth; fit($('strip'), opts.gfx ? 112 : 12); /* clear of the camera button, also while that is hidden on a breakaway: 50 px on either side */ } cls('strip', 'off', !t); cls('strip', 'c1', c === 1); cls('strip', 'c2', c === 2);
}
// t: the words, or a penalty: then it is a card, with the referee who makes the signal of the foul (Scene.signal()). Without 3D he is missing. spoken: what it says just now, to be said again after a replay
let spoken = '', card = null; const refs = document.createElement('canvas');
function call(t = '', s) {
  const b = $('call').firstElementChild; $('call').classList.remove('low', 'mid'); $('call').style.top = ''; $('call').classList.toggle('calls', !!t.kind); if (t.kind) $('call').classList.remove('away'); /* red, also on a breakaway */ spoken = t; card = null; b.style.fontSize = ''; b.className = '';
  if (t.kind) { const S = view.scene, w = el('span'); w.append(el('strong', t.kind), el('small', t.who)); b.className = 'foul ' + t.kind.toLowerCase(); refs.width = refs.height = 0; if (S && S.ready && window.Referee3D) { const i = el('i'); i.append(refs); b.replaceChildren(i, w); card = { ...t, t: 0, seen: -1 }; } else { b.classList.add('bare'); b.replaceChildren(w); } fit(b, 16); } else b.textContent = t;
  $('call').classList.add('on'); callT = s || 1.3; later = '';
}
// smaller if it is too wide for the screen, with so many pixels to spare
function fit(e, rest) { e.style.fontSize = ''; const w = e.offsetWidth, most = innerWidth - rest; if (w > most) e.style.fontSize = Math.floor(parseFloat(getComputedStyle(e).fontSize) * most / w * 10) / 10 + 'px'; }
// his picture, a new one whenever the one before has come, until he stands still
function referee(dt) {
  if (!card || callT <= 0) return; const S = view.scene, C = card, R = view.crew && view.crew.filter(o => o.ref)[C.ref]; C.t += dt; if (!S || !R || C.seen >= Referee3D.LASTS) return;
  try { S.signal(R, C.kind, C.t, refs, parseFloat(getComputedStyle(refs).fontSize), t => { C.seen = t; }); } catch (e) { card = null; setTimeout(() => { throw e; }); } // then only the words are there, and the game goes on
}
// goals and assists of the men behind the goal: in this game, and in a season game also so far this season (that counter is only updated after the game)
function scorers(g) {
  $('dot').setAttribute('cx', Math.max(26, Math.min(150, 88 + g.x * 26)).toFixed(1)); $('dot').setAttribute('cy', Math.max(36, Math.min(96, 122 - g.z * 26.5)).toFixed(1)); // where it went in, seen by the shooter. The net is 26 to a foot across and 26.5 up, its middle at 88 and the ice at 126. The dot is larger than a puck, so it stops where it touches the inside of the frame, the bar along the ice (110) too
  const row = (tag, cells) => { const r = document.createElement('tr'); for (const c of cells) { const e = document.createElement(tag); e.textContent = c; r.append(e); } return r; }, pts = (n, a) => n + ' G  ' + a + ' A';
  const all = [...before(), ...M.goals], sums = game && !game.reel && !drill && !(game.career && g.team) /* nobody has counted theirs */, line = (a, t) => { const n = all.filter(x => x.who === a).length, s = all.filter(x => x.as.includes(a)).length; return row('td', [t + a.num + ' ' + a.name, pts(n, s)].concat(sums ? [pts((a.g || 0) + n, (a.a || 0) + s)] : [])); };
  if (duel) { $('pts').replaceChildren(row('td', [g.who.num + ' ' + g.who.name])); return; } /* in the shootout nobody passes, and its goals count for nobody */
  $('pts').replaceChildren(row('th', [g.free ? 'Penalty shot' : g.as.length ? '' : 'Unassisted', 'This game'].concat(sums ? [game.career ? 'Career' : 'Season'] : [])), line(g.who, ''), ...g.as.map(a => line(a, 'Assist: ')));
  const done = game && game.career && climber.cheer(M); if (done) { const r = row('th', [done]); r.firstChild.colSpan = 3; r.className = 'done'; $('pts').append(r); }
}
// A goal is on its banner until s seconds are over: the net with the goalie it beat, as he was at that moment. Only 3D can draw him; in the classic look and with nobody in it the net is empty
function banner(e, s) {
  const el = $('goal'), T = M.teams[1 - e.team], S = view.scene, cv = $('beat'); cv.width = cv.height = 0; el.classList.toggle('away', e.team === 1); scorers(e.g); if (S && !e.g.en) S.beaten(M, T.g, -T.dir, cv); el.classList.add('on'); goalT = s; view.foot = e.team ? 0 : el.offsetHeight;
}
const WHY = { penalty: '', offside: 'Offside', icing: 'Icing', save: 'Save', cover: 'Covered' };
function events() {
  for (const e of M.ev) {
    if (game && game.career && !game.drill) climber.saw(e, M); if (mode !== 'menu') sound.event(e, M); view.event(e, M);
    if (e.k === 'mark') marked(e); if (e.k === 'puck' || e.k === 'pass' && M.pucks) hint(); if (e.k === 'done' && M.pucks) { aimsOver(); break; }
    if (e.k === 'shot') shoots(e); if (e.k === 'setup') { cut(); fade = 1; view.camera(M, 0, true); }
    if (e.k === 'setup') { up(); $('call').classList.remove('away'); gem = null; gemT = 0; } if (mode === 'menu') continue; if (e.k === 'save') keepSave(e); if (gem && (e.k === 'whistle' || e.k === 'period')) gemT = Math.max(gem.free ? 1.2 : 0.75, (gem.key + 70 - n) / 120); if (e.k === 'goal') gem = null; if (e.k === 'solo') e.free ? free(e) : alone(e); if (e.k === 'award') { gem = null; gemT = 0; call('Penalty shot', 2.6); $('call').classList.toggle('away', e.team === 1); $('call').classList.add('low'); /* the man on the ice and the referee are to be seen */ } if (e.k === 'save' && e.free) ended = SAVES[e.how]; if (e.k === 'done' && e.res !== 'goal') call(e.res === 'save' ? ended : ENDS[e.res], 2); if (e.k === 'level') { call('Shootout', 1.6); const m = M; setTimeout(() => tie(m), 1700); } if (drill) { drill.heard(e, M); reach(drill.goals[0]); }
    if (/^(whistle|goal|period|level)$/.test(e.k)) hold(); if (e.k === 'final' && third()) host().over(game, ...M.teams.map(T => T.score), M.period > 3 ? 1 : 0);
    if (e.k === 'whistle' && WHY[e.why]) call(WHY[e.why]);
    if (e.k === 'waved') wavT = 1.4; if (e.k === 'hit' && e.big) { hitT = 1.5; hitBy = { t: numbered(e.by.a), c: e.by.team }; } if (e.k === 'setup') hitT = 0;
    if (e.k === 'penalty') { const t = { kind: e.kind, who: M.teams[e.team].def.short + ' ' + numbered(e.a), ref: Math.max(0, view.crew && view.arm ? view.crew.filter(o => o.ref).indexOf(view.arm) : 0) /* the one whose arm was up */ }; if (M.state !== 'break') call(t, 2.2); else if (!inter) { later = t; callT = 1.5; /* called at the horn: first that the period is over. With the window between periods it is in there */ } }
    if (e.k === 'period') { call(e.period > 3 ? 'Overtime' : 'End of ' + ORD[e.period - 1], 2.6); periodOver(e.period); }
    if (e.k === 'goal') { banner(e, 3.5); if (shotN < n - 360) shotN = n - 90; keepGoal(e); repT = opts.rep && clip ? 2.9 : 0; }
    if (e.k === 'final') { const m = M; setTimeout(() => { if (M === m) finish(); }, 1200); }
  }
  M.ev.length = 0;
}
// A real game that was taken over: the real goals before ours, as goals of this match
const before = () => { if (!game || !game.reel) return []; if (game.of !== M) { game.of = M; game.gone = host().men(game, M); } return game.gone; };
const called = a => a.num === '' ? a.name : a.num + '\u00a0' + a.name; // whoever is only known from a real score sheet of the NHL has no number
const whose = g => HockeyTurn.is(M) ? 1 - g.team : g.team; // goals and calls are not turned with the match
// how the goals came, for the result: when, who, from whom, and the score after it. Between them the penalties, and penalty shots that did not go in. Times count up from the start of the period, as on real score sheets, and in the time of a real game
// only: of that period alone (or 0: of the real ones before a third period of ReelSeason, with their headings), without its heading and with nothing to watch, for the window between periods; the rows are returned and not put anywhere
function summary(only) {
  const first = only === 0; if (first) only = undefined;
  const el = (tag, t, c) => Object.assign(document.createElement(tag), { textContent: t || '', className: c || '' }), name = called, n = [0, 0], out = []; let per = 0;
  const head = t => { const r = el('tr'), h = el('th', t); h.colSpan = 4; r.append(h); out.push(r); };
  // as if a period had its real twenty minutes, or an overtime with a shootout after it five, so that late is late however long the periods are
  const when = g => mmss(Math.min(g.period > 3 && M.ends ? 299 : 1199, HockeyReel.real(M, g.clock, g.period)));
  // the whole line can be tapped; the button in it says so, and is there for a keyboard
  const again = (r, list, say) => { if (only || first || !list.length) return; r.classList.add('film'); const b = el('button'); b.setAttribute('aria-label', say); r.firstChild.append(b); r.onclick = () => watch(list); };
  const NO = { save: 'saved', post: 'off the iron', miss: 'wide', poke: 'poked away' };
  // every period that was played has its heading, also one in which nothing happened, or it looks as if it were missing
  const all = [...before(), ...M.goals, ...M.calls || []], upto = p => { while (!only && per < p) { per++; head(periodName(per)); if (all.some(g => g.period === per)) continue; const r = el('tr', '', 'call'), d = el('td', 'No goals or penalties'); d.colSpan = 4; r.append(d); out.push(r); } };
  for (const g of all.sort((a, b) => a.period - b.period || b.clock - a.clock)) { // at the same time a goal comes first: that is what stopped play for the penalty
    if (only && g.period !== only) { if (g.who) n[whose(g)]++; continue; } // the score goes on from the periods before
    upto(g.period); const t = whose(g), r = el('tr'), who = el('td');
    if (!g.who) { who.append(el('span', name(g.a)), el('small', g.shot ? 'Penalty shot, ' + NO[g.shot] : 'Penalty, ' + g.kind.toLowerCase())); who.colSpan = 2; r.className = 'call'; r.append(el('td', when(g)), el('td', M.teams[t].def.short), who); out.push(r); continue; }
    n[t]++; const b = el('b', name(g.who)); if (g.pp) b.append(' ', Object.assign(el('abbr', 'PP'), { title: 'Power play goal' })); if (g.sh) b.append(' ', Object.assign(el('abbr', 'SH'), { title: 'Shorthanded goal' })); if (g.en) b.append(' ', Object.assign(el('abbr', 'EN'), { title: 'Empty net goal' }));
    who.append(b, el('small', (g.as.length ? (g.as.length > 1 ? 'Assists: ' : 'Assist: ') + g.as.map(name).join(', ') : g.free ? 'Penalty shot' : 'Unassisted'))); r.append(el('td', when(g)), el('td', M.teams[t].def.short), who, el('td', n[0] + '\u2013' + n[1])); again(r, clips.filter(c => c.g === g), 'Watch it again, ' + name(g.who)); out.push(r);
  }
  if (only) { if (!all.some(g => g.who && g.period === only) /* a real one before it was taken over counts too */) { const r = el('tr', '', 'call'), d = el('td', out.length ? 'No goals' : 'No goals or penalties'); d.colSpan = 4; r.append(d); out.unshift(r); } return out; }
  upto(first ? 2 : M.period); if (first) return out; if (M.so) { const w = M.so[0] > M.so[1] ? 0 : 1, r = el('tr'), d = el('td', M.teams[w].def.name + ' win ' + Math.max(...M.so) + '\u2013' + Math.min(...M.so)); head('Shootout'); d.colSpan = 4; r.append(d); again(r, clips.filter(c => c.so), 'Watch the goals of the shootout again'); out.push(r); }
  $('sum').replaceChildren(...out); $('highlights').hidden = clips.length < 2;
  $('three').replaceChildren(...stars().map((s, i) => { const r = el('li'); r.append(el('i', String(i + 1)), el('b', called(s.a)), el('small', M.teams[s.t].def.short + ', ' + s.say)); return r; }));
}
// The three stars: points, a goal a little more than an assist, and at the same number the winners first. A goalie for his saves, as long as he has let in few goals (two at most): ten saves and one goal against are about as good as two goals
const since = w => 'third' + w + (M.period > 3 ? ' and overtime' : ''); // what the person has played of a real game
function stars() {
  const L = new Map(), at = (a, t) => L.get(a) || L.set(a, { a, t, g: 0, s: 0 }).get(a), won = M.teams[0].score > M.teams[1].score ? 0 : 1, in_ = [0, 0], all = [0, 0];
  for (const g of before()) { at(g.who, g.team).g++; for (const a of g.as) at(a, g.team).s++; } // a goalie is measured by our part of it, also where the shots of the real one are known: then his saves say so, as they would not go with the shots below
  for (const g of M.goals) { const t = whose(g); all[t]++; if (!g.en) in_[1 - t]++; at(g.who, t).g++; for (const a of g.as) at(a, t).s++; }
  const out = [...L.values()].map(s => ({ ...s, v: s.g * 1.2 + s.s, say: [s.g && s.g + '\u00a0G', s.s && s.s + '\u00a0A'].filter(Boolean).join(' ') }));
  M.teams.forEach((T, t) => { const n = Math.max(0, M.teams[1 - t].st.shots - all[1 - t]); if (n && in_[t] < 3) out.push({ a: T.g.a, t, v: n * 0.35 - in_[t] * 1.05, say: n + (n > 1 ? ' saves' : ' save') + (M.prior ? ' in the ' + since('') : '') }); });
  return out.filter(s => s.v > 0).map(s => ({ ...s, v: s.v + (s.t === won ? 0.1 : 0) })).sort((x, y) => y.v - x.v).slice(0, 3);
}
// The list of goals, just shown, scrolled down to y. An iPhone draws what scrolls on its own, beside the page: a list that was hidden and is put where it was in the same breath may stay at the top in the picture while a tap counts from further down,
// so that it hits what is below the finger. Moved by a hair once it is on the screen, and back, the two agree again. Nobody else's hand on it is undone
function unroll(y) { const e = $('tale'); e.scrollTop = y; more(); requestAnimationFrame(() => requestAnimationFrame(() => { const at = e.scrollTop; e.scrollTop = at > 0 ? at - 1 : 1; const by = e.scrollTop; requestAnimationFrame(() => { if (Math.abs(e.scrollTop - by) < 0.6) e.scrollTop = at; more(); }); })); }
const more = (e = $('tale')) => e.classList.toggle('more', e.scrollTop + e.clientHeight < e.scrollHeight - 4); for (const id of ['tale', 'itale']) { const e = $(id), f = () => more(e); e.onscroll = f; new ResizeObserver(f).observe(e); } // the last lines fade while there are more below
// ---------- the All-Stars, before the game for the title ----------
// They are introduced as a team is photographed: they stand there in the dark, the cameras flash, and there they are, each with his number and name. The match has not begun meanwhile (mode 'intro'), and knows nothing of it. It is over by itself or with a tap.
// Before every other game of the career there are both teams instead, for a moment: versus(), further down.
// intro: null, or { at: when it came up, lit: when the flash went off, asked: 3D has been asked for the picture }. In the classic look, and where 3D is not ready in time (LATE), their sweaters stand there instead
let intro = null; const SEEN = 4500, LATE = 3000, TOO_SOON = 450; // SEEN: how long they are to be seen, TOO_SOON: a tap that was meant for the button before does not count
function introduce(T) {
  const d = T.def, [A, B] = d.lines, [P, Q] = d.pairs, rows = [[Q[0], P[0], P[1], Q[1]], B, [A[0], A[1], d.goalie, A[2]]], all = f => rows.map(R => R.map(f).join('')).join(''); intro = { at: performance.now(), lit: 0, asked: false, T, rows }; mode = 'intro';
  $('iteam').textContent = d.name; $('inames').innerHTML = all(a => `<li><b>${+a.num}</b><span></span></li>`); rows.flat().forEach((a, i) => { $('inames').children[i].lastChild.textContent = a.name.split(' ').pop(); }); $('ishirts').innerHTML = all(a => `<li>${HockeyLook.sweater(d.kit, a.num)}</li>`); $('ishirts').hidden = true; const c = $('iphoto'); c.hidden = false; c.width = c.height = 1; $('intro').classList.remove('lit'); $('intro').hidden = false; $('intro').focus({ preventScroll: true });
}
function flash(photo) { if (!intro || intro.lit) return; intro.lit = performance.now(); $('iphoto').hidden = !photo; $('ishirts').hidden = photo; $('intro').classList.add('lit'); for (const t of [0, 150, 420]) setTimeout(() => { if (intro) sound.play('press', 0.3, 0, 2.2, 0.15); }, t); }
function introFrame(dt) {
  if (intro.both) { bothFrame(dt); return; } const now = performance.now(), I = intro; sound.frame(M, dt); const S = view.scene, wait = S && !S.ready; if (!I.asked || wait) view.draw(M, 0, 0, false); /* that is what makes the players of 3D, a step a frame. No longer than needed, or the first picture of the game would take away that of the photographer */
  if (!I.asked && !(wait && now - I.at < LATE)) { I.asked = true; let ok = false; try { ok = !!S && S.photo(M, I.T, I.rows, $('iphoto'), $('iphoto').parentNode.clientWidth, () => { if (intro === I) flash(true); }); } catch (e) { setTimeout(() => { throw e; }); } if (!ok) I.none = true; I.since = performance.now(); /* not from before this frame, which may have made a whole model of the players as well */ }
  if (!I.lit && now - (I.none ? I.at : I.since) > (I.none ? 500 : LATE)) flash(false); if (I.lit && now - I.lit > SEEN) introduced();
}
function introduced() { if (mode !== 'intro') return; closed(); view.crew = null; mode = 'play'; acc = 0; last = performance.now(); view.camera(M, 0, true); fade = 1; }
const closed = () => { intro = null; $('intro').hidden = $('versus').hidden = true; document.body.classList.remove('opens'); };
$('intro').onclick = $('versus').onclick = e => { if (intro && performance.now() - intro.at > TOO_SOON && !(e.detail && downT < intro.at + TOO_SOON)) introduced(); };
// ---------- who plays whom, before every other game of the career ----------
// As on TV: above, the rink of tonight from the side with both teams at the faceoff, below, their sweaters, ratings and records, and a line about the game. b: from bill() in climb-ui.js. All of it is that of the introduction above, but it takes less time
const SHOWN = 3000, BUILT = 7000; // SHOWN: for so long, from when the first picture has been drawn, which takes a moment with a new rink and new gear. BUILT: so long it waits for one, while the players of 3D are still being made. After that the game begins as it does without this
function versus(b) {
  intro = { at: performance.now(), both: true, drawn: 0, since: 0, last: 0 }; mode = 'intro'; const T = M.teams.map(T => T.def); $('vwhere').textContent = b.where; $('vline').textContent = b.line; $('vline').hidden = !b.line;
  $('vsides').innerHTML = T.map((d, t) => `<div class="t${t}"><div>${HockeyLook.sweater(d.kit, d)}${b.rated[t]}</div><p><strong></strong></p></div>`).join(''); $('vrecs').innerHTML = b.records.map(r => `<span role="img" aria-label="${['wins', 'losses', 'overtime losses'].map((w, k) => r[k] + ' ' + w).join(', ')}">${r.join('\u2013')}</span>`).join('');
  T.forEach((d, t) => { const e = $('vsides').children[t].querySelector('strong'); e.textContent = d.name; e.style.setProperty('--em', HockeyLook.long(d.name)); }); document.body.classList.add('opens'); $('versus').hidden = false; $('versus').focus({ preventScroll: true });
}
function bothFrame(dt) {
  const now = performance.now(), I = intro, S = view.scene, wait = S && !S.ready; sound.frame(M, dt); if (!I.since && !wait && I.drawn++) I.since = now; else if (I.since && now - I.last > 250 && now - I.at < 2 * BUILT) I.since += now - I.last; /* a frame that stood still, as a model of the players was made in it, is not taken off what one gets to see */ I.last = now; const u = I.since ? Math.min(1, (now - I.since) / SHOWN) : 0;
  side.opening(M, $('vsides').offsetTop / innerHeight, calm() ? 1 : u); side.draw(M, dt, 0); if (I.since ? u >= 1 : wait && now - I.at > BUILT) introduced();
}
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
// ---------- the credits of a career ----------
// Once the title has been won they roll over the person's own rink, full as it was, with both teams on the ice, seen by the camera of the opening above and darkened (credits.js). Then comes the report of that game, as after any other. They also come from a button on the Ladder page, and lead back there.
// Nothing is played meanwhile (mode 'credits'). They are over by themselves, with a tap or with a key
const LOWER = 0.86; let credits = null, began = 0; // LOWER: how far down the screen the picture is laid out for, so that on a tall one the stands and what is above them fill the rest
function showCredits() { game = climber.finale(); drill = duel = null; mode = 'play'; begin(0); mode = 'credits'; began = performance.now(); document.body.classList.add('opens'); screen(null); credits = credits || new HockeyCredits.Roll($('credits'), rolled); $('credits').onclick = onRoll; /* not as the game opens: a phone that has fetched half an update may have this file and no such element yet */ credits.start(climber.S); sound.hail(M); }
const onRoll = e => { if ($('credits').classList.contains('still') && !e.target.closest('button')) return; /* a page one scrolls has a button for it */ if (performance.now() - began > TOO_SOON && !(e.detail && downT < began + TOO_SOON)) rolled(); };
function rolled() { if (mode !== 'credits') return; credits.stop(); openCareer(); }
function creditsFrame(dt) { sound.frame(M, dt); side.opening(M, LOWER, calm() ? 1 : credits.part); side.draw(M, dt, 0); }
// ---------- between periods ----------
// At the horn of a period with another one to come, a small window comes over the ice: the score, what happened in the period, the shots, and a button that names what comes. The match waits behind it (mode 'rest'), as behind
// the pause screen: nothing of it is in the engine or in a save. Against a friend nobody waits for the other one: it is there for what is left of the break, without the button. Only for whoever plays: not when two computers are watched, nor in practice
// inter: null, or { p: the period to come, wait: seconds until it comes up, up: it is there, at: since when, shots: of each team in the period just ended }
const BEAT = 1.6, BEAT_FRIEND = 0.6; // the horn and "End of 1st" first. Against a friend the break runs on, so less of it
let inter = null, shots = [0, 0]; // shots: what each team had at the horn before
const friends = () => M.teams.every(T => T.person); // two people's match: it waits for neither
function periodOver(p) { const now = M.teams.map(T => T.st.shots); if (M.user >= 0 && !drill) inter = { p, wait: friends() ? BEAT_FRIEND : BEAT, up: false, shots: now.map((s, i) => s - shots[i]) }; shots = now; }
function interval() {
  const [a, b] = M.teams, from = !!inter.from, over = inter.p - 1; $('ishots').hidden = from; inter.up = true; inter.at = performance.now(); $('call').classList.remove('on'); callT = 0; later = ''; goalT = 0; $('goal').classList.remove('on');
  $('ihead').textContent = 'End of ' + periodName(over).toLowerCase(); sign('in0', a.def); sign('in1', b.def); $('is0').textContent = a.score; $('is1').textContent = b.score; $('isum').replaceChildren(...summary(from ? 0 : over)); if (!from)
  $('ishots').innerHTML = [['Shots this period', inter.shots], ['Shots in the game', [0, 1].map(t => HockeyReel.onGoal(M, t))]].map(([n, v]) => `<tr><td>${v[0]}</td><td>${n}</td><td>${v[1]}</td></tr>`).join('');
  $('inext').textContent = inter.p > 3 ? 'Overtime' : ORD[inter.p] + ' period'; $('inext').hidden = friends(); if (!friends()) mode = 'rest'; hudClock(); sog(); screen(null); $('inext').blur(); $('itale').scrollTop = 0; more($('itale'));
}
// the next period: what is left of the break is played through at once, so that they line up without more waiting
function onward() { if (mode !== 'rest' || !inter) return; acc = inter.from ? 0 : M.stateT + STEP; inter = null; mode = 'play'; screen(null); last = performance.now(); }
// at the tap of the button. A tap that was meant for the play must not press it: the first half second does not count
$('inext').onclick = e => { if (!inter) return; if (performance.now() - inter.at < 500 || e.detail && downT < inter.at + 500) { $('inext').blur(); /* or the space bar of a keyboard would press it next */ return; } sound.play('press', 0.5); onward(); };
const won = T => { $('shirt').innerHTML = Logos.html(T.def) || HockeyLook.sweater(T.def.kit, T.def); $('res').style.setProperty('--fit', (150 / Math.max(3, ...$('res').textContent.split(' ').map(w => w.length))).toFixed(1) + 'vw'); }; // the winner's sweater, beside the result, and a long name of a club in smaller letters
function finish() {
  if (mode !== 'play') return; mode = 'end'; const [a, b] = M.teams, w = a.score > b.score ? a : b; $('res').textContent = w.def.name + ' win ' + Math.max(a.score, b.score) + '–' + Math.min(a.score, b.score) + (M.so ? ' after a shootout' : M.period > 3 ? ' in overtime' : '');
  const pc = (x, y) => y ? Math.round(x / y * 100) + '%' : '0%', tm = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  // was: the numbers of the real periods before a third of ReelSeason. What is known of them counts for the whole game, and the rest stands below, under a heading of its own
  const was = game && game.sums || null, real = (T, k) => was ? was[T.id][k] : 0, row = { shots: ['Shots', T => T.st.shots + real(T, 'shots')], pass: ['Passes completed', T => pc(T.st.passOk, T.st.pass)], zone: ['Attacking zone time', T => tm(T.st.oz)], power: ['Power plays', T => M.goals.filter(g => g.pp && whose(g) === T.id).length + real(T, 'ppG') + '/' + (T.st.pp + real(T, 'pp'))], free: a.st.free || b.st.free ? ['Penalty shots', T => M.goals.filter(g => g.free && whose(g) === T.id).length + '/' + (T.st.free || 0)] : null, hits: ['Hits', T => T.st.hits], blocks: ['Blocked shots', T => T.st.blocks + real(T, 'blocks')], draws: ['Faceoffs won', T => T.st.fo + real(T, 'fo')] };
  const rows = (was ? ['shots', 'power', 'blocks', 'draws', '', 'pass', 'zone', 'free', 'hits'] : ['shots', 'pass', 'zone', 'power', 'free', 'hits', 'blocks', 'draws']).map(k => k ? row[k] : ['Your ' + since(' period')]).filter(Boolean);
  $('stats').innerHTML = `<tr><td>${Logos.html(a.def, '', a.def.short) || a.def.short}</td><td></td><td>${Logos.html(b.def, '', b.def.short) || b.def.short}</td></tr>` + rows.map(([n, f]) => f ? `<tr><td>${f(a)}</td><td>${n}</td><td>${f(b)}</td></tr>` : `<tr><th colspan="3">${n}</th></tr>`).join(''); $('again').textContent = game ? 'Finish' : 'Play again'; $('tomenu').parentElement.hidden = !!game; if (game) { game.career ? climber.result(M) : game.reel ? host().over(game, a.score, b.score, M.period > 3 ? 1 : 0) : office.result(game, M); } summary(); $('gone').hidden = true; $('again').hidden = false; if (friend.pair || friend.late) friend.ended(M); won(w); screen('end'); unroll(0);
}

function frame(t) {
  requestAnimationFrame(frame); const dt = Math.max(0, Math.min(0.05, (t - last) / 1000 || 0)); last = t; friend.frame();
  if (mode === 'paused') { if (duel) { cam.follow(M.solo, 0, false, duel.u); cam.frame(M, M.solo, 0, 0); } else if (brk) { cam.follow(brk.s, 0, false, brk.u); cam.frame(M, brk.s, 0, 0); } else if (aiming()) aimFrame(0); else view.draw(M, 0, 0, false); return; }
  if (mode === 'replay') { replayFrame(dt); veil(dt); return; }
  if (mode === 'intro') { introFrame(dt); return; }
  if (mode === 'credits') { creditsFrame(dt); return; }
  if (mode === 'rest') { view.draw(M, 0, 0, false); sound.frame(M, dt); return; } // between periods: the match stands still, the house murmurs on
  if (duel) { duelFrame(dt); veil(dt); return; }
  const D = duo(); Turn.off(M); acc += dt * (D ? D.rate() : 1); while (acc >= STEP) { if (D && M.state !== 'over') { if (!D.ready()) { acc = 0; break; } D.due(M, count); } M.step(STEP); if (D) D.took(M); acc -= STEP; if (mode === 'play') roll(); if (M.ev.length) { Turn.on(M); events(); Turn.off(M); } if (drill && mode === 'play') drillStep(); } Turn.on(M);
  if (repT > 0 && mode === 'play' && (repT -= dt) <= 0 && opts.rep) { replay(clip); return; }
  if (!opts.rep) gem = null; if (gemT > 0 && mode === 'play' && (gemT -= dt) <= 0 && gem) { const G = gem; gem = null; if (M.state === 'dead' || M.state === 'break') { if (!G.free) gems = [gems[0] + 1, M.t]; replay(G); return; } }
  if (inter && M.state !== 'break') { const up = inter.up; inter = null; if (up) screen(null); } // against a friend the break has run out, and they line up
  if (mode !== 'menu') { hud(); sound.frame(M, dt); faceoff.frame(M, dt); } net.frame(M, dt, mode === 'play' && !faceoff.on);
  if (wavT > 0) wavT -= dt; if (hitT > 0) hitT -= dt;
  if (callT > 0 && (callT -= dt) <= 0) { if (later) call(later, 2.2); else $('call').classList.remove('on'); } if (goalT > 0 && (goalT -= dt) <= 0) $('goal').classList.remove('on');
  if (aiming()) aimFrame(dt); else { view.camera(M, dt, !!brk && cheers({ why: brk.s.over, me: brk.s.me })); if (brk) dive(dt); else view.draw(M, dt, acc, mode === 'play'); } referee(dt); melting(dt);
  veil(dt);
  // the window comes when everything else has had its turn: the horn, a last replay or save, the way up from a breakaway, and whatever fades
  if (inter && !inter.up && mode === 'play' && !gem && repT <= 0 && !brk && fade <= 0 && !(ghost && ghost.a > 0) && (inter.wait -= dt) <= 0) interval();
}
function veil(dt) {
  if (fade > 0) { const g = view.g; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(18,22,27,${fade * 0.75})`; g.fillRect(0, 0, view.el.width, view.el.height); fade = Math.max(0, fade - dt * 4.5); }
}

// ---------- taps ----------
let lastTap = null, swipe = null; // swipe: a finger that is down during a faceoff
// A faceoff: a flick anywhere, or a tap on a teammate, on the ice or on his number in the window, once the puck has dropped. Up the screen is up the ice. What counts is when the finger moved, by the clock of the match
function flick(a) { const r = tap('flick', a, M.t); if (r) sound.play('press', 0.5); swipe = null; }
addEventListener('pointermove', e => { if (!swipe || swipe.id !== e.pointerId) return; if (mode !== 'play' || M.state === 'play') { swipe = null; return; } if (M.state !== 'faceoff') { swipe.x = e.clientX; swipe.y = e.clientY; return; } /* resting on the glass until they line up */ const x = e.clientX - swipe.x, y = e.clientY - swipe.y; if (Math.hypot(x, y) >= 14) flick(Math.atan2(-y, x)); });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (!swipe || swipe.id !== e.pointerId) return; const s = swipe; swipe = null; if (k !== 'pointerup' || !s.tap || mode !== 'play' || M.state !== 'faceoff' || !M.fo) return; const at = faceoff.aim(s.x, s.y); if (at !== null) { if (!isNaN(at)) flick(at); return; } const [x, y] = view.toWorld(s.x, s.y), dx = x - M.fo[0], dy = y - M.fo[1]; if (Math.hypot(dx, dy) > 5) flick(Math.atan2(dy, dx)); });
// A hurried thumb often comes down beside the Shoot button. So a ring round it, BESIDE wide, counts as the button too, unless a teammate is drawn right under the finger (UNDER): then it is a pass to him. In pixels of the page
const BESIDE = 32, UNDER = 24, shooter = $('shoot');
// solo: on a breakaway, where soloTap() has looked for a teammate already
function beside(e, solo) {
  if (shooter.hidden || shooter.classList.contains('off')) return false; const r = shooter.getBoundingClientRect(), x = e.clientX, y = e.clientY; if (Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) > r.width / 2 + BESIDE) return false; if (solo) return true;
  const d = view.d, at = brk ? (p, z) => { const q = cam.P(p.x, p.y, z); return [q[0] / d, q[1] / d]; } : (p, z) => view.toScreen(p.x, p.y, z);
  return !M.teams[M.user].sk.some(p => { if (p === M.puck.c) return false; const [ax, ay] = at(p, 0), [bx, by] = at(p, 7); return Hockey.segNear(ax, ay, bx, by, x, y)[1] < UNDER; });
}
$('rink').addEventListener('pointerdown', e => {
  if (mode === 'replay') { e.preventDefault(); if (rep.on > 0.4) replayEnd(); return; }
  if (mode === 'duel') { e.preventDefault(); sound.start(); if (M.phase === 'after') { if (M.phT > 0.8) after(); } else soloTap(e); return; }
  if (mode !== 'play' || M.user < 0) return; e.preventDefault(); sound.start(); if (M.state !== 'play') { if (M.draws) swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, tap: M.state === 'faceoff' }; return; } swipe = null;
  if (M.pucks) { aimTap(e); return; }
  if (brk && M.solo === brk.s && soloTap(e)) return; let P = null; if (brk) { const q = cam.point(e.clientX * view.d, e.clientY * view.d, 1); P = [q.ix, q.iy]; } // on its way back up a tap means what it means from above
  const [x, y] = P || view.toWorld(e.clientX, e.clientY), T = M.teams[M.user], ly = y * T.dir, up = M.puck.y * T.dir;
  const onMate = T.sk.some(p => p !== M.puck.c && Math.hypot(p.x - x, p.y - y) < 4);
  // the net: left, middle or right of it, and its roof for a high shot, the ice in front for a low one. Low in the middle is between his legs
  if (up > -5 && ly > 85 && ly < 98 && Math.abs(x) < 9.5 && !onMate) { const a = x > 1.5 ? 1 : x < -1.5 ? -1 : 0, h = ly > 91 ? 1 : ly < 88.4 ? -1 : 0; shoot(a, h, false, e.pointerId); view.fx.push({ x: a * 2.4, y: 89 * T.dir, z: h > 0 ? 3.3 : h < 0 ? 0.4 : 1.9, t: 0 }); return; }
  // the same man again while the puck is on its way: he shoots first time
  const still = lastTap && M.t - lastTap.t < 1.6 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30, two = second(x, y, still ? lastTap.to : null);
  const c = M.puck.c, his = still && (two ? two.to === lastTap.to : c === lastTap.to && (M.t - c.gotT < 0.5 || c.about && c.about.fresh !== false)), near = !his && beside(e); // his: tapped twice on the same spot, it means him, wherever he has skated to by then, and not the button beside him
  if (two && (two.on || !near)) { if (two.on) { shoot(0, 0, two.then, e.pointerId); view.fx.push({ p: two.to, t: 0 }); } return; }
  if (near) { button(e.pointerId, e); return; }
  const r = tap('tapPass', x, y); lastTap = r && r.k === 'pass' ? { x: e.clientX, y: e.clientY, t: M.t, to: r.to } : null; if (r) view.fx.push(r.k === 'space' ? { x: r.pt[0], y: r.pt[1], t: 0 } : { p: r.to, t: 0 });
});
$('pull').addEventListener('pointerdown', e => { e.preventDefault(); if (mode === 'play' && M.user >= 0) { const T = M.teams[M.user]; tap('pullUser', !T.out); } });
// answers at once with a click and a ring round the button, whatever the shot itself has to wait for. The ring takes turns between two
// identical animations, so it starts afresh on every press without making the browser lay out the page there and then
// A tap is a quick wrist shot. by: the finger (or key) that is down; while it stays down the match counts the shot as held, which makes it a slap shot from far out
let finger = null;
function shoot(aim, high, then, by) { if (mode !== 'play' && mode !== 'duel' || M.user < 0 || !(then ? tap('tapThen') : tap('tapShoot', aim, high, true))) return; if (!then) finger = by; sound.play('press', 0.6); pop(); }
const pop = () => { const b = $('shoot').classList; b.toggle('pop2', !b.toggle('pop')); };
function button(by, e) { const aims = e && HockeyGhost.shooter(M); shoot(0, 0, false, by); $('shoot').classList.add('hit'); thumb = aims && finger === by ? Object.assign(new HockeyGhost.Thumb(e.clientX, e.clientY, e.timeStamp / 1000, lean()), { id: by }) : null; }
// Seen from behind the shooter one aims: the finger slides off the puck, and that corner of the net it is, or pulled back first. The press was a shot already, so nothing waits for this. Seen from above one only presses, and a finger that slides is one that stays down.
// It goes by what was there when the finger came down: a press from play stays one although a breakaway has begun meanwhile
let thumb = null; const lean = () => { const a = shooter.getBoundingClientRect(), b = $('ghost').getBoundingClientRect(); return b.width ? b.left + b.width / 2 - a.left - a.width / 2 : 0; };
addEventListener('pointermove', e => {
  if (!thumb || thumb.id !== e.pointerId || !net.on || mode !== 'play' && mode !== 'duel') return;
  const w = thumb.move(e.clientX, e.clientY, e.timeStamp / 1000); if (!w || !tap('swipe', w.aim || 0, w.high || 0, !!w.back) || w.back) return;
  net.lit(w.aim, w.high); sound.play('press', 0.4); press(...HockeySolo.at(w.aim, w.high));
});
// Where the puck and the net on it begin, for the cameras that keep them clear of the shooter: the edge towards the middle of the page, and the upper one (as the net is drawn in index.html)
function room() { const r = $('ghost').getBoundingClientRect(), left = document.body.classList.contains('lefty'); if (r.width) view.box = { x: left ? r.right - 5 : r.left + 5, y: r.top + 15, left }; }
$('shoot').addEventListener('pointerdown', e => { e.preventDefault(); sound.start(); button(e.pointerId, e); });
function lift(by) { if (thumb && thumb.id === by) thumb = null; if (finger === null || finger !== by) return; finger = null; tap('lift'); }
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => lift(e.pointerId)); addEventListener('keyup', e => { if (e.code === 'Space') lift('key'); }); addEventListener('blur', () => lift(finger));
for (const k of ['pointerup', 'pointercancel', 'pointerleave']) for (const id of ['shoot', 'rink']) $(id).addEventListener(k, () => $('shoot').classList.remove('hit')); // on the ice too, for a press beside it
addEventListener('keydown', e => { if (e.target.matches && e.target.matches('input:not([type=range]),textarea')) return; /* a P in a note is a letter */ if (mode === 'replay' && (e.code === 'Escape' || e.code === 'Space' && e.target !== $('leave'))) { e.preventDefault(); review && e.code === 'Escape' ? reviewed() : replayEnd(); return; } if (mode === 'intro' && /^(Space|Enter|Escape)$/.test(e.code)) { e.preventDefault(); if (!e.repeat) introduced(); return; } if (mode === 'credits' && /^(Space|Enter|Escape)$/.test(e.code)) { e.preventDefault(); if (!e.repeat) rolled(); return; } if (e.code === 'Space' && (mode === 'play' || mode === 'duel')) { e.preventDefault(); if (!e.repeat) shoot(0, 0, false, 'key'); } if (e.code === 'Escape' || e.code === 'KeyP') mode === 'play' || mode === 'duel' || mode === 'rest' ? pause() : mode === 'paused' && resume(); });

// ---------- menus ----------
const faces = [], seg = (id, key, fn) => { const el = $(id), show = () => { for (const b of el.children) b.setAttribute('aria-pressed', +b.dataset.v === opts[key]); }; faces.push(show); el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const was = HockeyLook.at(el); opts[key] = +b.dataset.v; store.set(key, opts[key]); fn && fn(opts[key]); for (const f of faces) f(); HockeyLook.slide(el, was); }); show(); };
seg('len', 'len'); seg('lvl', 'lvl');
document.addEventListener('click', e => { if (e.target.closest('.sheet button, #office button, #career button, #reel button, #night button, #logos button, #pick button') && sound.ctx && sound.ctx.state === 'running') sound.play('press', 0.35); }, true); // the buttons of the screens click, once there is sound at all: they never start it
// How to play, in three parts: the one somebody comes from is up. Done leads back to the very page they were on, as far down as they were
let helped = null;
const part = v => { for (const b of $('htabs').children) b.setAttribute('aria-pressed', b.dataset.v === v); for (const p of ['controls', 'career', 'season']) $('h-' + p).hidden = p !== v; };
function howto(v) {
  const from = ['paused', 'office', 'career', 'reel'].find(id => !$(id).hidden) || 'menu', of = from === 'career' ? climber : from === 'office' ? office : from === 'reel' ? reel : null; helped = { from, of, S: of && of.S, top: $(from).scrollTop };
  $('h-career').innerHTML = climber.rules(); part(v); screen('howto'); $('howto').scrollTop = 0;
}
for (const b of document.querySelectorAll('.help')) b.onclick = () => howto('controls'); // from the menu and from the pause screen
$('htabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; const was = HockeyLook.at($('htabs')); part(b.dataset.v); HockeyLook.slide($('htabs'), was); };
$('back').onclick = () => {
  const h = helped || { from: mode === 'paused' ? 'paused' : 'menu', top: 0 }; helped = null; screen(h.from);
  if (h.of && h.of.S !== h.S) { if (h.of.S) theme(h.of === climber ? HockeyClimb.team(climber.S) : HockeyLeague.def(h.of.club)); h.of.show(); } // a save has come from the store meanwhile
  if (h.of === reel) reel.show(); /* liiga.fi may have answered */ $(h.from).scrollTop = h.top;
};
seg('snd', 'snd', v => { sound.start(); sound.set(!!v); }); seg('rep-seg', 'rep'); seg('brk', 'brk', v => { if (duel || !M || M.user < 0 || M.teams.every(T => T.person)) return; /* two people always have them */ past.edge(M); if (v && !M.lv) M.level(level(), true); if (!v && M.solo && !M.phase) M.leave('off'); M.solos = !!v; M.ev.length = 0; cut(); if (M.state === 'play') snap(); /* a goal may fall before the next one is due */ if (!M.phase) up(); }); /* a penalty shot is played to its end */ const handed = v => document.body.classList.toggle('lefty', !!v); seg('hand', 'hand', handed); handed(opts.hand); seg('tac', 'tac', v => { view.tactics = !!v; });
function play(user, men, pair, of) { sound.start(); duel = null; mode = 'play'; drill = men ? new HockeyPower.Power({ men, of, edge: m => past.edge(m) }) : null; begin(user, pair); if (men) call('5 on ' + (5 - men), 1.6); screen(null); view.camera(M, 0, true); }
function pause() {
  introduced(); /* whatever stops the game, lost graphics too: or they would lie over the ice for good */
  if (mode === 'play' && M.state === 'over' && M.teams[0].score !== M.teams[1].score) { finish(); return; } // the game is over already: there is nothing to pause, only the result to see. A level one goes on to its shootout
  $('quit').textContent = game ? game.career ? game.drill ? 'Leave practice' : climber.decided ? 'Leave' : 'Give up, game is lost' : game.reel ? 'Leave, finish it later' : 'Leave, game won\u2019t count' : 'Quit to menu'; $('brk').parentElement.hidden = !!duo(); /* breakaways are always on against a friend */ if (duo()) { $('quit').textContent = 'Leave the game'; duo().hold(true); } { const c = game && game.career, m = duel ? duel.base : M; $('task').hidden = !c; $('task').innerHTML = c ? game.drill ? climber.goal() : climber.aim(m) : ''; if (!$('task').innerHTML) $('task').hidden = true; } hold(); mode = 'paused'; sound.quiet(true); screen('paused');
}
function resume() { if (duo()) duo().hold(false); if (inter) inter.at = performance.now(); mode = duel ? 'duel' : inter && inter.up && !friends() ? 'rest' : 'play'; if (sound.ctx) sound.ctx.resume(); screen(null); last = performance.now(); }
// ---------- notes from the pause screen (notes.js) ----------
const book = new HockeyNotes.Book(), many = n => n + (n === 1 ? ' note' : ' notes'), version = () => Promise.race([friend.look(), new Promise(r => setTimeout(r, 1500, 0))]).catch(() => 0);
let seen = null, sure = false, kth = 0; // seen: what goes with the words in the box. Words left behind keep the moment they were begun at; once the box has been empty, it is this one
function here() {
  Turn.off(M); const m = past.moments(M), u = M.user, home = Math.max(0, M.teams.findIndex(T => T.def.name === view.crest.name)); Turn.on(M); const [a, b] = M.teams, kind = duel ? 'shootout' : M.pucks ? 'target practice' : drill ? '5 on ' + (5 - drill.men) + ' practice' : duo() ? 'against a friend' : game ? game.career ? 'career' : game.night ? 'last night' : game.reel ? 'ReelSeason' : 'season' : u < 0 ? 'watching' : 'quick game', two = v => String(v).padStart(2, '0'), d = new Date();
  return { line: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}, ${kind}, ${opts.gfx ? '3D' : 'classic'}, ${M.pucks ? `puck ${M.pucks.length + (M.leg === 'after' || M.leg === 'over' ? 0 : 1)}, ${a.def.short} ${M.points}` : `${$('per').textContent} ${$('clk').textContent}, ${a.def.short} ${$('s0').textContent}-${$('s1').textContent} ${b.def.short}`}`, what: { v: 1, kind, user: u, home, gfx: opts.gfx, lvl: level(), moments: m } };
}
const begun = () => { if (!seen || !$('nt').value.trim()) seen = here(); }; $('nt').addEventListener('input', begun);
function note() { version(); begun(); kth++; /* what is still being sent has no more to say here */ $('nsaid').textContent = ''; noted(); screen('note'); }
function noted() { const k = book.load().length; $('nrow').hidden = !k; $('ncopy').textContent = 'Copy ' + many(k); sure = false; $('nwipe').textContent = 'Delete ' + many(k); $('nout').hidden = true; }
async function keepNote() {
  const t = $('nt').value.trim(), s = seen, me = ++kth; if (!t || !s || $('nkeep').disabled) return; $('nkeep').disabled = true; $('nsaid').textContent = 'Keeping it'; let got = null, sent = false;
  try { s.what.ver = await version(); got = await book.add(s.line, t, s.what); if (!got.kept) sent = await got.sent; } catch (e) { } const ok = got && (got.kept || sent); $('nkeep').disabled = false; if (ok && $('nt').value.trim() === t) { $('nt').value = ''; seen = null; }
  noted(); const say = v => { if (me === kth) $('nsaid').textContent = v; }; if (!ok) { say('There is no room for it on this phone. Copy your notes, then delete them.'); return; } if (!book.db) { say('Kept. Copy your notes when you want to pass them on.'); return; }
  say('Kept. Sending it'); say(await got.sent ? 'Kept and sent. No need to copy it.' : 'Kept, but it could not be sent. It will be tried again.');
}
$('note-b').onclick = note; $('nback').onclick = () => { $('nt').blur(); screen('paused'); };
$('nkeep').onclick = () => { if (!$('nt').value.trim()) { $('nsaid').textContent = 'Type a few words first.'; $('nt').focus(); } else keepNote(); };
$('ncopy').onclick = () => { noted(); const t = book.words(), no = () => { const o = $('nout'); o.value = t; o.hidden = false; o.focus(); o.select(); $('nsaid').textContent = 'Copying was blocked. Copy the text below by hand.'; }; try { navigator.clipboard.writeText(t).then(() => { $('nsaid').textContent = 'Copied. Paste it where you want it read.'; }, no); } catch (e) { no(); } };
$('nwipe').onclick = () => { if (!sure) { sure = true; $('nwipe').textContent = 'Really delete?'; return; } book.clear(); noted(); $('nsaid').textContent = 'Deleted.'; };
// the keyboard of a phone lies over the page: the screen moves up to stay above it
if (window.visualViewport) { const V = visualViewport, up = () => { const k = $('note').hidden ? 0 : Math.max(0, innerHeight - V.height - V.offsetTop); $('note').style.bottom = k > 60 ? k + 'px' : ''; $('note').style.maxHeight = k > 60 ? V.height + 'px' : ''; }; for (const k of ['resize', 'scroll']) V.addEventListener(k, up); }
// To make room for its keyboard an iPhone pushes the whole page up, and may leave it there when the keyboard has gone: everything looks right, but every tap hits what is below the finger until the game is started again. The page itself never scrolls, so it is simply put back
const flush = () => { const a = document.activeElement; if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) scrollTo(0, 0); }; addEventListener('focusout', () => { for (const t of [60, 500]) setTimeout(flush, t); }); addEventListener('pageshow', flush); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(flush, 60); }); addEventListener('resize', () => setTimeout(flush, 60));
function openOffice() { store.set('moved', 1); /* whoever has been there knows where it is */ game = drill = duel = null; own(); if (office.S) theme(HockeyLeague.def(office.club)); mode = 'menu'; sound.quiet(); begin(-1); retry(); screen('office'); office.show(); }
const office = new HockeyOffice($('office'), { theme, open: () => { sound.start(); openOffice(); }, exit: () => menu(), playing: () => !!game, changed: () => { if (!$('office').hidden) theme(HockeyLeague.def(office.club)); else came(); }, play: m => { game = m; play(0); }, help: howto });
function openCareer() { if (climber.rolls) { showCredits(); return; } game = drill = duel = null; own(); mode = 'menu'; sound.quiet(); begin(-1); retry(); screen('career'); if (climber.S) theme(HockeyClimb.team(climber.S)); climber.show(); }
const climber = new HockeyClimber($('career'), { theme, exit: () => menu(), playing: () => !!game, changed: () => came(), help: howto, credits: () => { sound.start(); showCredits(); }, noise: (k, v, rate) => { if (sound.ctx && sound.ctx.state === 'running') sound.close(k, v, rate); }, play: m => { game = m; m.drill ? { power: () => play(0, 1, null, 3), shootout: () => shootout(null, m), target: () => targets(m) }[m.drill]() : play(0); if (m.drill) return; if (m.stars) introduce(M.teams[1]); else if (m.bill) versus(m.bill); } });
const came = () => { if (mode === 'menu' && !$('menu').hidden) { own(); front.show(); tellMoved(); } }; // a save has come from the store
// ReelSeason: the third period of the real games of one club (reel.js, reel-ui.js)
function openReel() { game = drill = duel = null; own(); mode = 'menu'; sound.quiet(); begin(-1); retry(); screen('reel'); reel.show(); reel.tick(); }
const reel = new HockeyReelSeason($('reel'), { theme, open: () => { sound.start(); openReel(); }, exit: () => menu(), help: howto, here: () => mode === 'menu' && !($('menu').hidden && $('reel').hidden), sound: () => sound.start(), look: version, season: () => { sound.start(); openOffice(); }, own: () => office.S ? `${office.club.name}, season ${+office.S.year}` : '', ver: () => friend.ver || 0, changed: () => { if (mode === 'menu' && !$('menu').hidden) front.show(); },
  counted: id => { if (!game || game.reel !== id || !inter || !inter.from || game.sums) return; const s = reel.numbers(game.g); if (!s) return; game.sums = s; past.set(M, 'prior', game.sums.map(s => s.shots)); sog(); hold(); } /* they have come while the window before the third stands there */,
  play: m => { game = m; play(0); if (!m.old) { inter = { p: 3, from: true, up: false }; interval(); hold(); } else goOn(m); } });
// One that was begun goes on, in the pause screen
function goOn(m) { const D = host().shots(m, level()); if (M.state === 'over' || D) shootout(M, null, D); else if (M.solo && !M.solo.over) { M.free ? free({ on: true }) : alone({ on: true }); if (brk) brk.u = 1; /* down there already */ } hold(); pause(); hudClock(); if (!duel) sog(); }
// Last night's endings: real games of the NHL with ten minutes left (night.js, night-ui.js)
function openNight() { game = drill = duel = null; own(); mode = 'menu'; sound.quiet(); begin(-1); retry(); screen('night'); night.open(); }
const night = new HockeyLastNight($('night'), { exit: () => menu(), here: () => mode === 'menu' && !$('night').hidden, sound: () => sound.start(), look: version, ver: () => friend.ver || 0, play: m => { game = m; play(0); if (m.old) goOn(m); else hold(); } });
// Logos of one's own (logos.js, logos-ui.js). They come from their store a moment after the page, and may change while a match runs behind it
const logos = new HockeyLogoPage($('logos'), { exit: () => home() });
Logos.changed = () => { if (!M) return; const [a, b] = M.teams.map(T => T.def); view.dress(view.crest, [a, b]); sign('n0', a); sign('n1', b); if (!$('reel').hidden) reel.fresh(); if (!$('night').hidden) { night.was = ''; night.fresh(); } climber.recrest(); HockeyLook.fresh(); }; Logos.load();
// The season has left the front page: whoever has one saved is told once where it is
function tellMoved() { if (office.S && !+store.get('moved', 0) && mode === 'menu' && !$('menu').hidden) { $('mwhat').textContent = `${office.club.name}, season ${+office.S.year}`; screen('moved'); } }
for (const [id, f] of [['mgo', () => { sound.start(); openOffice(); }], ['mback', () => { store.set('moved', 1); screen('menu'); }]]) $(id).onclick = f;
const front = new HockeyFront({ store, reel, theme, screen, mine: () => HockeyLeague.CLUBS[ours().my].short /* not the club's own letters: in the season it can be renamed, and is still that place in the list */, play: () => { game = null; play(0); }, anew: () => begin(-1) });
// back at the front page from one of the pages that lie over it, with the same match behind it, unless others are to play there by now
function home() { own(); screen('menu'); const now = T => T.map(d => d.short).join(); if (now(front.match().teams) !== now(M.teams.map(T => T.def))) begin(-1); tellMoved(); reel.tick(); }
// Two quick taps on one spot, of which the first has opened another page: the second was not meant for what has come up there. (The career has its own rule, for what costs something)
let tapped = null; document.addEventListener('click', e => {
  if (!e.detail) return; const at = e.target.closest('section'), was = tapped; tapped = { t: e.timeStamp, x: e.clientX, y: e.clientY, at };
  if (was && at && was.at !== at && /^(menu|quick|pick|practice|friend|reel|night|office|logos)$/.test(at.id) && e.timeStamp - was.t < 400 && Math.hypot(e.clientX - was.x, e.clientY - was.y) < 45) { e.stopPropagation(); e.preventDefault(); }
}, true);
const back = () => game.career ? openCareer() : game.night ? openNight() : game.reel ? openReel() : openOffice(); // from a game to where it was chosen
function own() { const { S, my } = ours(); theme(HockeyLeague.def(S.clubs[my])); }
function menu() { friend.leave(); game = drill = duel = null; mode = 'menu'; sound.quiet(); own(); screen('menu'); begin(-1); retry(); tellMoved(); reel.tick(); }
$('climb').onclick = () => { sound.start(); openCareer(); }; $('reel-b').onclick = () => { sound.start(); openReel(); }; $('night-b').onclick = () => { sound.start(); openNight(); }; $('logos-b').onclick = () => { screen('logos'); logos.open(); };
$('drills').onclick = () => { const b = +store.get('aim2', 0); $('tbest').textContent = b ? 'Best ' + b : ''; screen('practice'); }; for (const id of ['pback', 'qback']) $(id).onclick = home;
$('target').onclick = () => targets(); $('shots').onclick = () => shootout(); for (const men of [1, 2]) $('pp' + (5 - men)).onclick = () => { game = null; play(0, men); };
$('again').onclick = () => friend.pair ? friend.again() : game ? back() : duel ? shootout() : M.pucks ? targets() : play(M.user); $('tomenu').onclick = menu; $('quit').onclick = () => { if (!game) { menu(); return; } if (game.drill) climber.news = climber.trained() + '.'; else if (game.career) climber.giveUp(); back(); }; $('pause').onclick = pause; $('highlights').onclick = () => watch(clips.slice()); $('leave').onclick = () => { if (review) reviewed(); }; $('resume').onclick = resume;
const fine = () => { if (opts.gfx) store.set('tries', 0); }; addEventListener('pagehide', () => { fine(); hold(); }); const friend = new HockeyFriend({ store, screen, home: menu, play: (user, pair) => { game = null; play(user, 0, pair); }, club: () => reel.S ? reel.S.my : office.S ? office.S.my : -1, period: () => 120, sound: () => sound.start(), match: () => mode === 'menu' ? null : M, watching: () => !!review });
document.addEventListener('visibilitychange', () => { if (!document.hidden && friend.pair) friend.pair.wake(); if (document.hidden) { fine(); hold(); } if (document.hidden) introduced(); if (document.hidden && (mode === 'play' || mode === 'duel')) pause(); if (sound.ctx) document.hidden ? sound.ctx.suspend() : sound.ctx.resume(); });

// Three starts that came to nothing: classic for a week, then one more try, and another week if that comes to nothing as well
{ const now = Date.now(); if (opts.gfx && +store.get('tries', 0) > 2) { store.set('tries', 2); store.set('no3d', now); } const ago = now - store.get('no3d', 0), stuck = opts.gfx && ago >= 0 && ago < WEEK; if (stuck) plain(STUCK); looks(opts.gfx); } for (const f of faces) f(); view.padT = view.padB = 6; const size = () => { if (innerWidth && innerHeight) { view.resize(); const low = document.querySelector(LOW); if (low && mode === 'menu') view.padB = low.offsetHeight; /* turned round, it is as high as something else */ if (aiming()) view.padT = above(); room(); if (view.foot) view.foot = $('goal').offsetHeight; if (M) view.camera(M, 0, true); } }; addEventListener('resize', size); size();
if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('800 20px "Sofia Sans Extra Condensed"')]).then(() => { HockeyAds.forget(); for (const m of made) if (m) { m.view.sprites = {}; m.view.paintIce(); } }).catch(() => { });
menu(); friend.begin(); requestAnimationFrame(frame);
window.__k = { onward, introduced, rolled, get credits() { return credits; }, get intro() { return intro; }, faceoff, net, friend, past, book, screen,  get M() { return M; }, get view() { return view; }, get side() { return side; }, get cam() { return cam; }, looks, get mode() { return mode; }, play, sound, office, openOffice, climber, openCareer, reel, openReel, night, openNight, logos, front, get rep() { return rep; }, get clips() { return clips; }, get review() { return review; }, get tape() { return tape; }, opts, shootout, get brk() { return brk; }, get duel() { return duel; } };
}
