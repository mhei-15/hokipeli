// The page to listen on: the picture of the stretch, the switches, and the picks
{
const $ = id => document.getElementById(id), { KINDS, VIEWS } = HockeyMix, SETS = HockeySets, STEP = 1 / 120, LETTER = 'ABCDEF', el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const store = { get() { try { return JSON.parse(localStorage.getItem('hokisounds.picks')) || {}; } catch (e) { return {}; } }, set(v) { try { localStorage.setItem('hokisounds.picks', JSON.stringify(v)); } catch (e) { } } };
let tape, snd, view, on = false, last = 0, acc = 0, veil = 0;

// ---------- picks: one document a kind, { pick: the id of a way, 'today' or 'none' }, and on this phone as well, for what could not be saved ----------
// here: what is on the phone, { kind: { pick, sent } }. The page's database wins, unless this phone still has something it could not hand over
const here = store.get(), busy = {}; let db = null;
const kept = t => { $('kept').textContent = t; }, tell = () => { const n = KINDS.filter(k => here[k] && here[k].pick).length + (here.view && here.view.pick ? 1 : 0), left = Object.values(here).some(p => !p.sent); kept(!n && !(here.note && here.note.pick) ? '' : `${n} of ${KINDS.length + 1} picked` + (left ? db ? ', saving' : ', on this phone only' : ', saved')); };
async function send(k) { if (!db || busy[k]) return; busy[k] = true; try { while (here[k] && !here[k].sent) { const v = here[k].pick; await db.doc('picks/' + k).set({ pick: v, at: new Date().toISOString() }); if (here[k].pick === v) here[k].sent = true; } store.set(here); tell(); } catch (e) { kept('Not saved yet. It is kept on this phone and sent the next time you open the page.'); } busy[k] = false; }
function pick(k, v) { here[k] = { pick: v, sent: false }; store.set(here); tell(); send(k); }
const picked = k => here[k] && here[k].pick || '';

// ---------- the switches ----------
const rows = {}; const wayOf = (k, id) => id === 'today' ? 0 : 1 + SETS[k].ways.findIndex(w => w.id === id), idOf = (k, i) => i ? SETS[k].ways[i - 1].id : 'today', title = i => i ? LETTER[i - 1] : 'Today';
function seg(box, names, f) { return names.map((n, i) => { const b = el('button', n); b.onclick = () => f(i); box.append(b); return b; }); }
const press = (L, i) => L.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
function row(k, name, names, says) {
  const s = el('section'), h = el('div', '', 'h'), g = el('div', '', 'seg'), say = el('p', '', 'say'), r = el('div', '', 'r'), best = el('button'), none = el('button', 'None of the new ones'), o = rows[k] = { now: 0, says, names, say, best, none }; s.dataset.k = k; g.setAttribute('role', 'group'); g.setAttribute('aria-label', name); h.append(el('h2', name));
  if (k !== 'view') { if (SETS[k].next) { const b = el('button', 'Next one'); b.onclick = () => next(k); h.append(b); } o.solo = el('button', 'Alone'); o.solo.onclick = () => { snd.change({ alone: snd.alone === k ? null : k }); solos(); wake(); }; o.solo.setAttribute('aria-pressed', false); h.append(o.solo); }
  o.cells = seg(g, names, i => { choose(k, i); wake(); }); best.onclick = () => { const v = o.id(o.now); pick(k, picked(k) === v ? '' : v); show(k); }; none.onclick = () => { pick(k, picked(k) === 'none' ? '' : 'none'); show(k); }; r.append(best); if (k !== 'view') r.append(none); s.append(h, g, say, r); $('kinds').append(s); return o;
}
function show(k) { const o = rows[k], p = picked(k); press(o.cells, o.now); o.cells.forEach((b, i) => b.classList.toggle('best', p === o.id(i))); o.say.textContent = o.says[o.now]; const mine = p && p === o.id(o.now); o.best.textContent = (mine ? 'Picked: ' : 'Pick ') + o.names[o.now]; o.best.classList.toggle('on', !!mine); o.none.classList.toggle('on', p === 'none'); }
function choose(k, i) { rows[k].now = i; if (snd) { if (k === 'view') snd.view = rows.view.keys[i]; else snd.way[k] = i; snd.old = false; snd.flip(); } older(); show(k); }
const solos = () => { for (const k of KINDS) rows[k].solo.setAttribute('aria-pressed', snd.alone === k); }, olds = [...$('old').children], older = () => press(olds, snd && snd.old ? 1 : 0); olds.forEach((b, i) => { b.onclick = () => { snd.change({ old: !!i }); older(); wake(); }; });
{ const o = row('view', 'Heard from', Object.values(VIEWS).map(v => v.name), ['As the game sounds today', 'As in a broadcast: a large crowd, and the ice further away', 'Down by the boards: the ice near, and the crowd above you']); o.keys = Object.keys(VIEWS); o.id = i => o.keys[i]; o.now = Math.max(0, picked('view') ? o.keys.indexOf(picked('view')) : 1); }
for (const k of KINDS) { const W = SETS[k].ways, o = row(k, SETS[k].name, ['Today', ...W.map((w, i) => LETTER[i])], ['As in the game today', ...W.map(w => w.say)]); o.id = i => idOf(k, i); }
// it opens with what was picked, and where nothing was, with the first of the new ones
const fresh = () => { for (const k of KINDS) rows[k].now = picked(k) === 'none' ? 0 : picked(k) ? Math.max(0, wayOf(k, picked(k))) : 1; for (const k in rows) { if (snd && k !== 'view') snd.way[k] = rows[k].now; show(k); } if (snd) { snd.view = rows.view.keys[rows.view.now]; snd.flip(); } };
const note = $('note'); let noteT = 0; note.value = picked('note'); note.oninput = () => { clearTimeout(noteT); here.note = { pick: note.value, sent: false }; store.set(here); noteT = setTimeout(() => pick('note', note.value.slice(0, 4000)), 900); };

// ---------- playing ----------
// The browser lets a page be heard only once somebody has tapped, so every button here makes sure that it is
function wake() { if (!snd || !tape) return; snd.start(); if (!on) { on = true; last = 0; go(); hush(false); } }
const go = () => { $('go').textContent = on ? 'Stop' : 'Play'; }; $('go').onclick = () => { if (on) { on = false; go(); snd.quiet(); hush(true); if (snd.ctx) setTimeout(() => { if (!on) snd.ctx.suspend(); }, 400); } else wake(); };
function hush(v) { if (snd.ctx && snd.out) snd.out.gain.setTargetAtTime(v ? 0 : 0.95, snd.ctx.currentTime, 0.05); }
function jump(i) { snd.again(); tape.go(i); veil = 1; if (view) { view.rigs.clear(); view.feet.clear(); view.parts.length = view.fx.length = view.trail.length = 0; view.lamp = [0, 0]; view.bulge = [0, 0]; view.ring = null; view.camera(tape.M, 0, true); } }
function next(k) { wake(); const i = tape.next(k); if (i !== null) jump(i); }
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.max(0, Math.min(0.05, last ? (t - last) / 1000 : 0)); last = t; if (!tape) return;
  if (on) { acc += dt; while (acc >= STEP) { acc -= STEP; const over = tape.step(); for (const e of tape.M.ev) { snd.event(e, tape.M); if (view) view.event(e, tape.M); } tape.M.ev.length = 0; if (over) jump(0); } snd.frame(tape.M, dt); $('at').style.width = tape.i / tape.n * 100 + '%'; }
  if (!view) return; const r = on ? dt : 0; try { view.camera(tape.M, r); view.draw(tape.M, r, acc, false); } catch (e) { flat(); setTimeout(() => { throw e; }); }
  if (veil > 0) { $('ice3d').style.opacity = 1 - veil * 0.7; veil = Math.max(0, veil - dt * 4); if (!veil) $('ice3d').style.opacity = 1; }
}
document.addEventListener('visibilitychange', () => { if (!snd || !snd.ctx) return; if (document.hidden) snd.ctx.suspend(); else if (on) snd.ctx.resume(); last = 0; });

// the picture, in 3D or, where that does not go, as the game drew it before
function dress(v) { view = v; view.padT = view.padB = 0; const d = tape.M.teams.map(T => T.def); view.resize(); view.dress(d[0], d); view.camera(tape.M, 0, true); }
function flat() { document.body.classList.remove('d3'); $('wait').hidden = true; try { dress(new HockeyView($('rink'))); } catch (e) { view = null; } } // without a picture it can still be heard
function picture() { document.body.classList.add('d3'); $('rink').getContext('2d'); try { const v = new Hockey3D.View($('rink')); if (!v.scene) return flat(); v.fail = flat; v.blank = false; dress(v); } catch (e) { flat(); } }
let sized = 0; addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => { if (view && tape) { view.resize(); view.camera(tape.M, 0, true); } }, 120); });

async function load() {
  const names = new Set(); for (const k of KINDS) for (const w of SETS[k].ways) for (const q of [w.clips, w.stop, w.bed && [w.bed[0], 1], ...(w.ooh || []), ...(w.roar || [])]) if (q && q !== 'today') for (let i = 0; i < q[1]; i++) names.add(q[0] + i);
  const crowd = new Set(SETS.crowd.ways.flatMap(w => [w.bed[0], ...w.ooh.map(q => q[0]), ...w.roar.map(q => q[0])])), C = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new C(2, 1, 44100), clips = {}; let done = 0;
  const get = async f => { const r = await fetch(f); if (!r.ok) throw new Error(f + ' did not come'); return r; };
  const [d, files] = await Promise.all(['tape.json', 'clips.json'].map(f => get(f).then(r => r.json())));
  const one = async f => { if (!files[f]) throw new Error(f + ' is missing'); const raw = Uint8Array.from(atob(files[f]), x => x.charCodeAt(0)).buffer, b = await new Promise((ok, no) => c.decodeAudioData(raw, ok, no)), k = f.replace(/\d+$/, ''), i = +f.slice(k.length); (clips[k] = clips[k] || [])[i] = crowd.has(k) ? b : b.getChannelData(0); $('go').textContent = Math.round(++done / names.size * 100) + '%'; };
  await Promise.all([...names].map(one)); snd = new HockeyMix(clips); snd.prepare(); await new Promise(ok => setTimeout(ok, 0)); tape = new HockeyTape(d); fresh(); picture(); $('go').disabled = false; go(); window.__listen = { snd, tape, get view() { return view; }, get on() { return on; }, here, rows, jump };
}
fresh(); tell(); requestAnimationFrame(frame); load().catch(e => { $('go').textContent = 'Failed'; kept('The sounds did not load. Open the page again.'); console.error(e); });

// ---------- the page's database, only as a page on claude.ai ----------
(async () => {
  try { db = window.claude && await window.claude.use('db'); } catch (e) { db = null; } if (!db) return; tell();
  const take = q => { for (const d of q.docs) { const v = d.data().pick, k = d.id; if (typeof v !== 'string' || !(rows[k] || k === 'note') || here[k] && !here[k].sent) continue; if (here[k] && here[k].pick === v) continue; here[k] = { pick: v, sent: true }; if (k === 'note') { if (document.activeElement !== note) note.value = v; } else { if (!on) rows[k].now = k === 'view' ? Math.max(0, rows.view.keys.indexOf(v)) : v === 'none' || !v ? 0 : Math.max(0, wayOf(k, v)); if (!on && snd) { if (k === 'view') snd.view = rows.view.keys[rows.view.now]; else snd.way[k] = rows[k].now; snd.flip(); } show(k); } } store.set(here); tell(); };
  db.collection('picks').onSnapshot(take, () => kept('What was picked before could not be loaded.')); for (const k in here) if (!here[k].sent) send(k);
})();
}
