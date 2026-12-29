// The page of the person's own logos (logos.js): picking a folder or pictures, seeing which club each was found for before anything is kept, and one club by itself.
(function (root) {
'use strict';
const G = root.HockeyLogos, Look = root.HockeyLook, esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), clubs = nhl => G.CLUBS.filter(c => c.nhl === nhl), club = k => G.CLUBS.find(c => c.k === k), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const CROSS = '<button data-do="exit" class="x" aria-label="Back"><svg width="18" height="18" viewBox="0 0 18 18"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button>', SIDE = 40, SHUT = 'Pictures cannot be kept here. Open the game in Safari, or from the home screen.'; // SIDE: so many pictures that fit no club are opened, should somebody pick all his photos

class Page {
  // hooks: exit() goes back to where one came from
  constructor(el, hooks) {
    this.el = el; this.hooks = hooks; this.job = 0; this.clean(); this.box = root.document.createElement('div'); this.box.hidden = true; el.after(this.box); // the box holds what one picks with, beside the page, which is written anew
    const pick = (o, f) => { const i = Object.assign(root.document.createElement('input'), { type: 'file' }, o); i.addEventListener('change', () => { const L = [...i.files]; i.value = ''; if (L.length) f(L); }); this.box.append(i); return i; }, KIND = 'image/*,.svg';
    this.folder = pick({ webkitdirectory: true }, L => this.look(L)); this.files = pick({ multiple: true, accept: KIND }, L => this.look(L)); this.one = pick({ accept: KIND }, L => this.single(L[0])); this.folders = 'webkitdirectory' in root.HTMLInputElement.prototype;
    el.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) this.act(b.dataset.do, b.dataset); });
  }
  // found: what the files turned out to be, before anything is kept: { of: Map of club to item, side: [item], bad: [names], more }. An item is a picture with its name. hand: the one that waits for a club. at: the club that is open by itself
  clean() { this.job++; if (this.found) for (const o of [...this.found.of.values(), ...this.found.side]) G.gone(o); this.found = this.hand = this.at = null; this.busy = this.said = ''; }
  open() { this.clean(); this.nhl = false; this.show(); this.el.scrollTop = 0; }

  async look(L) {
    this.clean(); const me = this.job, S = G.sort(L), of = new Map(), side = [], bad = [], none = L => { for (const x of L) G.gone(x); }, all = [...S.of].map(([k, L]) => [L[0], k]), rest = [...[...S.of.values()].flatMap(L => L.slice(1)), ...S.side], waits = [...rest]; /* the best of each club, and then what waits at the side: a club's others first */ let i = 0;
    this.busy = 'Opening the pictures'; this.show(); this.el.scrollTop = 0; if (S.pictures && !await G.works()) { if (me === this.job) { this.busy = ''; this.said = SHUT; this.show(); } return; } if (me !== this.job) return; all.push(...rest.slice(0, SIDE).map(f => [f, null]));
    for (const [f0, k] of all) {
      let f = f0; if (!k && !waits.includes(f)) continue; // it has become its club's meanwhile
      this.busy = `Opening picture ${++i} of ${all.length}`; this.tell(); let o = null; for (;;) { try { o = Object.assign(await G.ready(await G.make(f)), { name: f.name }); break; } catch (e) { bad.push(f.name); } if (me !== this.job) break; const next = k && S.of.get(k).find(x => waits.includes(x)); if (!next) break; waits.splice(waits.indexOf(f = next), 1); } // damaged: the club's next one, if it has another
      if (me !== this.job) { none([o, ...of.values(), ...side]); return; } if (o) k ? of.set(k, o) : side.push(o); await new Promise(r => setTimeout(r)); if (me !== this.job) { none([...of.values(), ...side]); return; }
    }
    this.busy = ''; if (!of.size && !side.length) { this.said = !S.pictures ? 'There are no pictures in it.' : `Could not be opened: ${bad.slice(0, 5).join(', ')}`; this.show(); return; }
    this.found = { of, side, bad, more: rest.slice(SIDE).filter(f => waits.includes(f)).length }; if (of.size) this.nhl = ![...of.keys()].some(k => !club(k).nhl); this.show(); this.el.scrollTop = 0;
  }
  tell() { const e = this.el.querySelector('#lsaid'); if (e) e.textContent = this.busy; }
  // one picture for the club that is open: that needs no looking over
  async single(f) { const k = this.at; if (!k) return; const me = ++this.job; this.said = ''; this.busy = 'Opening the picture'; this.show(); let o; try { o = await G.make(f); } catch (e) { if (me === this.job) { this.busy = ''; this.said = 'This picture could not be opened.'; if (!G.have.has(k)) this.at = null; this.show(); } return; } if (me !== this.job) return; await this.keep([[k, o]], me); if (me === this.job && !G.have.has(k)) { this.at = null; this.show(); } }
  // all of them or none. False too when somebody has gone on to something else meanwhile
  async keep(L, me = ++this.job) { this.busy = 'Keeping them'; let ok = true, shut = false; try { await G.keep(L); } catch (e) { ok = false; shut = !!e.shut; } if (me !== this.job) { if (!this.busy && !this.found && !this.el.hidden) this.show(); return false; } this.busy = ''; this.said = ok ? '' : shut ? SHUT : 'There is no room for them on this phone. Everything is as it was.'; this.show(); return ok; }

  async act(k, d) {
    if (k === 'exit') { if (this.found || this.busy || G.have.has(this.at)) { this.clean(); this.show(); return; } this.clean(); return this.hooks.exit(); } if (this.busy) { if (k === 'cancel') { this.clean(); this.show(); } return; } const F = this.found, y = this.el.scrollTop;
    if (k === 'folder' || k === 'files') { this[k].click(); return; } if (k === 'change') { this.one.click(); return; }
    if (k === 'way') { const box = this.el.querySelector('.seg'), was = Look.at(box); this.nhl = !!+d.v; this.show(); this.el.scrollTop = y; Look.slide(this.el.querySelector('.seg'), was); return; }
    if (k === 'cancel') { this.clean(); this.show(); this.el.scrollTop = 0; return; }
    if (k === 'keep') { const L = [...F.of]; if (await this.keep(L)) { this.clean(); this.show(); this.el.scrollTop = 0; } return; }
    if (k === 'side') { const o = F.side[+d.i]; this.hand = this.hand === o ? null : o; }
    if (k === 'out') { for (const [c, o] of F.of) if (o === this.hand) { F.of.delete(c); F.side.push(o); } this.hand = null; }
    if (k === 'club' && F) this.give(d.k); else if (k === 'club') { this.at = d.k; if (!G.have.has(d.k)) { this.one.click(); return; } this.top = y; this.said = ''; }
    if (k === 'back') { this.at = null; this.said = ''; this.show(); this.el.scrollTop = this.top || 0; return; }
    if (k === 'ground') { const o = G.have.get(this.at); await this.keep([[this.at, { a: o.a, b: o.b, on: +!o.on }]]); return; }
    if (k === 'drop') { try { await G.drop(this.at); this.at = null; } catch (e) { this.said = 'That did not work. Try again.'; } this.show(); this.el.scrollTop = this.at ? 0 : this.top || 0; return; }
    this.show(); this.el.scrollTop = k === 'club' && !F ? 0 : y;
  }
  // a tap on a club while they are looked over: it gets the picture that waits, and the one it had waits at the side. With none waiting its own is taken up
  give(k) { const F = this.found, had = F.of.get(k); if (!this.hand) { this.hand = had || null; return; } const o = this.hand; this.hand = null; if (o === had) return; for (const [c, x] of F.of) if (x === o) F.of.delete(c); F.side = F.side.filter(x => x !== o); if (had) F.side.push(had); F.of.set(k, o); }

  show() {
    const F = this.found, at = this.at && G.have.has(this.at) && !F ? club(this.at) : null, said = `<p id="lsaid" role="status"${this.busy || this.said ? '' : ' hidden'}>${esc(this.busy || this.said)}</p>`;
    const way = () => `<div class="seg" role="group" aria-label="Which league">${['Liiga', 'NHL'].map((n, i) => `<button data-do="way" data-v="${i}" aria-pressed="${!!i === this.nhl}">${n}${F ? ` ${[...F.of.keys()].filter(k => club(k).nhl === !!i).length}` : ''}</button>`).join('')}</div>`, img = o => `<img class="logo" src="${o.url}" alt="">`;
    const grid = () => `${way()}<div class="clubs logos">${clubs(this.nhl).map(c => { const n = F && F.of.get(c.k), o = n || G.have.get(c.k); return `<button data-do="club" data-k="${c.k}" class="${n ? 'new' : ''}${n && n === this.hand ? ' on' : ''}${o ? '' : ' none'}"><span>${o ? img(o) : Look.sweater(c.kit, c.k)}</span>${esc(c.name)}</button>`; }).join('')}</div>`;
    let html; if (this.busy && !at) html = `<header class="plain"><div><h2>Club logos</h2></div>${CROSS}</header><main>${said}<button class="ghost" data-do="cancel">Stop</button></main>`;
    else if (F) html = `<header class="plain"><div><h2>${many(F.of.size, 'club')} found</h2></div>${CROSS}</header><main>${said}${F.side.length ? `<h4>Whose are these?</h4><p>Tap a picture, then its club.</p><div class="tray">${F.side.map((o, i) => `<button data-do="side" data-i="${i}" aria-pressed="${o === this.hand}">${img(o)}<span>${esc(o.name)}</span></button>`).join('')}</div>` : ''}${F.more ? `<p>${many(F.more, 'more picture')} left out.</p>` : ''}${F.bad.length ? `<p>Could not be opened: ${esc(F.bad.slice(0, 5).join(', '))}${F.bad.length > 5 ? ` and ${F.bad.length - 5} more` : ''}</p>` : ''}${grid()}<div class="foot">${this.hand ? `<div class="hand">${img(this.hand)}<b>Now tap its club</b>${[...F.of.values()].includes(this.hand) ? '<button data-do="out">Leave it out</button>' : ''}</div>` : `<button class="big" data-do="keep"${F.of.size ? '' : ' disabled'}>Keep ${F.of.size === 1 ? 'it' : F.of.size ? 'all ' + F.of.size : 'them'}</button><div class="row"><button data-do="cancel">Cancel</button></div>`}</div></main>`;
    else if (at) { const o = G.have.get(at.k); html = `<header class="plain"><div><h2 style="--em:${Look.long(at.name)}">${esc(at.name)}</h2></div>${CROSS}</header><main>${said}<div class="card hero"><div class="large">${img(o)}</div><button class="big" data-do="change">Another picture</button>${o.b ? `<button class="ghost" data-do="ground">${o.on ? 'Take the background away' : 'Put the background back'}</button>` : ''}<div class="row"><button data-do="drop">Take it out</button><button data-do="back">All clubs</button></div></div></main>`; }
    else html = `<header class="plain"><div><h2>Club logos</h2></div>${CROSS}</header><main>${said}<p>Your own pictures, each file named after its club. They stay on this phone.</p>${this.folders ? '<button class="big" data-do="folder">Pick a folder</button><div class="row"><button data-do="files">Pick pictures</button></div>' : '<button class="big" data-do="files">Pick pictures</button>'}${grid()}</main>`;
    this.el.innerHTML = html;
  }
}
root.HockeyLogoPage = Page;
})(window);
