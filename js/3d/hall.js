// What fills the arena in 3D: people in the stands and the scoreboard with its screens. Everybody is a picture on two triangles that turns to the camera, all of them
// one call to the graphics chip, and only the rows near the ice: the rows behind are painted on the stand itself (gl.js, stuff 24). Their pictures are those of side.js
(function (root) {
'use strict';
const { RINK } = root.Hockey, TAU = Math.PI * 2, HEAD = '#version 300 es\nprecision highp float; precision highp int;\n', ROWS = 15, STEP = 2.45, SLOPE = 30 / 54, KINDS = 48, SCREEN = 114; // SCREEN: where the screens behind the nets stand
const CROWDV = HEAD + `layout(location=0) in vec3 aAt; layout(location=1) in vec4 aWho; layout(location=2) in vec2 aOut; uniform mat4 uVP; uniform vec3 uEye; uniform float uTime, uJoy, uCut, uFill; out vec2 vT; out float vL;
void main() { vec3 v = normalize(uEye - aAt); vec2 e = normalize(uEye.xy - aAt.xy), r = vec2(-e.y, e.x); float ph = fract(aWho.z * 7.31), front = step(-.15, -dot(aOut, e)), up = step(ph, uJoy);
  vec3 t = normalize(mix(vec3(0., 0., 1.), vec3(0., 0., 1.) - v * v.z, .55)); float sway = .05 * sin(uTime * (.7 + ph) + ph * 40.), hop = up * abs(sin(uTime * 8. + ph * 37.)) * .55;
  vec3 p = aAt + vec3(r, 0.) * (aWho.x * 1.06 + sway) + t * aWho.y * 2.95 + vec3(0., 0., hop); gl_Position = uVP * vec4(p, 1.); float id = floor(aWho.z * ${KINDS}.), row = (front > .5 ? 0. : 2.) + up; vT = vec2((id + .5 + aWho.x * .47) / ${KINDS}., 1. - (row + 1. - aWho.y * .97 - .015) / 4.); vL = aWho.w; if (aAt.x > 42. && aAt.z > uCut) gl_Position = vec4(2., 2., 2., 1.); if (fract(aWho.z * 173.3 + aAt.x * .371 + aAt.y * .737) > uFill) gl_Position = vec4(2., 2., 2., 1.); }`; // uCut: from the TV camera nobody sits so high on its side that he hides the play along the boards
const CROWDF = HEAD + `in vec2 vT; in float vL; uniform sampler2D uPic; out vec4 o; void main() { vec4 c = texture(uPic, vT); if (c.a < .42) discard; o = vec4(c.rgb / c.a * vL, 1.); }`;
const SCREENV = HEAD + `layout(location=0) in vec3 aAt; layout(location=1) in vec2 aT; uniform mat4 uVP; out vec2 vT; void main() { vT = aT; gl_Position = uVP * vec4(aAt, 1.); }`;
const SCREENF = HEAD + `in vec2 vT; uniform sampler2D uPic; out vec4 o; void main() { if (vT.x < 0.) { o = vec4(.05, .055, .065, 1.); return; } vec2 f = fwidth(vT) * vec2(192., 120.); vec3 c = texture(uPic, vT).rgb; vec2 q = abs(fract(vT * vec2(192., 120.)) - .5); c *= 1. - .3 * step(max(f.x, f.y), .5) * smoothstep(.36, .5, max(q.x, q.y)); o = vec4(c * 1.06, 1.); }`; // close up one sees the lamps it is made of

class Hall {
  constructor(stage) {
    this.stage = stage; const g = stage.g; this.crowd = stage.program(CROWDV, CROWDF); this.screen = stage.program(SCREENV, SCREENF); this.time = 0; this.joy = 0;
    // seats, row by row up the stand, with stairs between the blocks and room for the benches
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, R = RINK.CR, cx = RINK.W - R, cy = RINK.H - R, at = [], who = [], out = []; this.rows = [];
    for (let r = 0; r < ROWS; r++) {
      const o = 5.4 + r * STEP, z = 3 + (o - 4) * SLOPE - 0.1, q = R + o, A = q * Math.PI / 2, L = [[cx + q, -cy, 0, 1, 1, 0, 2 * cy], [cx, cy, 0], [cx, cy + q, -1, 0, 0, 1, 2 * cx], [-cx, cy, 1], [-cx - q, cy, 0, -1, -1, 0, 2 * cy], [-cx, -cy, 2], [-cx, -cy - q, 1, 0, 0, -1, 2 * cx], [cx, -cy, 3]], all = 4 * (cx + cy) + 4 * A, n = Math.floor(all / 1.95);
      for (let i = 0; i < n; i++) {
        let d = (i + rnd() * 0.16) / n * all, x = 0, y = 0, nx = 0, ny = 0, gap = false; for (const s of L) { const l = s.length > 3 ? s[6] : A; if (d >= l) { d -= l; continue; } if (s.length > 3) { x = s[0] + s[2] * d; y = s[1] + s[3] * d; nx = s[4]; ny = s[5]; const a = Math.abs(nx) > 0.5 ? y : x; gap = Math.abs((((a + 18) % 36) + 36) % 36 - 18) < 1.7; } else { const a = s[2] * Math.PI / 2 + d / q; nx = Math.cos(a); ny = Math.sin(a); x = s[0] + nx * q; y = s[1] + ny * q; gap = Math.abs(d - A / 2) < 1.7; } break; }
        if (gap || rnd() < 0.07 || Math.abs(x) < 11.5 && Math.abs(y) > SCREEN - 1.5 || r < 2 && Math.abs(x) > 42 && Math.abs(y) < (x < 0 ? 31 : 18)) continue;
        const id = Math.min(0.9999, (Math.floor(rnd() * KINDS) + rnd() * 0.98) / KINDS), light = 1.12 - r * 0.052 + (rnd() - 0.5) * 0.12, zz = z + (rnd() - 0.5) * 0.25; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { at.push(x, y, zz); who.push(u, v, id, light); out.push(nx, ny); }
      } this.rows.push(at.length / 3);
    }
    this.full = this.sit(at, who, out, this.rows); this.seated = new Map(); this.place = null; this.now = this.full;
    // the cube over centre ice, a little wider at the top, and a screen in the stand behind each net, which is the one that is seen in play. Frames are where the texture coordinate is below nought
    const make = list => { const P = [], T = [], quad = (a, b, c, d, pic) => { const uv = pic ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[-1, 0], [-1, 0], [-1, 0], [-1, 0]]; for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...[a, b, c, d][i]); T.push(...uv[i]); } }; list(quad); const a = g.createVertexArray(); g.bindVertexArray(a); [[P, 3], [T, 2]].forEach(([d, n], i) => { g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(d), g.STATIC_DRAW); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 0, 0); }); g.bindVertexArray(null); return { a, n: P.length / 3 }; };
    const Z0 = 24, Z1 = 37, W0 = 9.6, W1 = 11.2; this.cube = make(quad => {
      for (let i = 0; i < 4; i++) { const c = [1, 0, -1, 0][i], s = [0, 1, 0, -1][i], p = (out, along, z) => [c * out - s * along, s * out + c * along, z]; quad(p(W0, -W0, Z0 - 1), p(W0, W0, Z0 - 1), p(W1, W1, Z1 + 1), p(W1, -W1, Z1 + 1)); quad(p(W0 + 0.15, -W0 + 0.5, Z0), p(W0 + 0.15, W0 - 0.5, Z0), p(W1 + 0.05, W1 - 0.6, Z1), p(W1 + 0.05, -W1 + 0.6, Z1), true); }
      quad([-W0, -W0, Z0 - 1], [-W0, W0, Z0 - 1], [W0, W0, Z0 - 1], [W0, -W0, Z0 - 1]); quad([-W1, -W1, Z1 + 1], [W1, -W1, Z1 + 1], [W1, W1, Z1 + 1], [-W1, W1, Z1 + 1]); for (const s of [-1, 1]) for (const t of [-1, 1]) quad([s * 6 - 0.1, t * 6, Z1], [s * 6 + 0.1, t * 6, Z1], [s * 6 + 0.1, t * 6, 90], [s * 6 - 0.1, t * 6, 90]); });
    this.ends = make(quad => { for (const e of [1, -1]) { const y = e * SCREEN, w = 9.6; quad([e * -(w + 0.8), y, 9.4], [e * (w + 0.8), y, 9.4], [e * (w + 0.8), y + e * 1.4, 23.2], [e * -(w + 0.8), y + e * 1.4, 23.2]); const f = y - e * 0.25; quad([e * -w, f, 10.4], [e * w, f, 10.4], [e * w, f + e * 1.25, 22.4], [e * -w, f + e * 1.25, 22.4], true); } });
    this.cv = document.createElement('canvas'); this.cv.width = 384; this.cv.height = 240; this.pic = null; this.faces = null; this.key = '';
  }
  // people for the chip. at, who, out: as the shader takes them, rows: how many corners up to the end of each row
  sit(at, who, out, rows) { const g = this.stage.g, a = g.createVertexArray(); g.bindVertexArray(a); [[at, 3], [who, 4], [out, 2]].forEach(([d, n], i) => { g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(d), g.STATIC_DRAW); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 0, 0); }); g.bindVertexArray(null); return { a, rows }; }
  // the home club's people, and in the career the rink they come to: place is one of places.js, fill how full it is
  dress(crest, place, fill) { this.place = place || null; this.fill = place ? fill : 2; const kind = place && place.crowd; if (!kind) this.now = this.full; else { if (!this.seated.has(kind)) this.seated.set(kind, this.sit(...root.Places3D.crowd(kind, KINDS))); this.now = this.seated.get(kind); } const S = Object.create(root.HockeySide.prototype); S.v = { crest }; S.people(); if (place) root.Places3D.guise(S.crowd, place, KINDS); const t = this.faces; if (t) this.stage.g.deleteTexture(t); this.faces = this.stage.picture(S.crowd); this.key = ''; this.crest = crest; }
  // what is on the screens. Painted again only when something on it changes, so about once a second
  board(M, crest) {
    const [A, B] = M.teams, drill = M.wins >= 0 || !!M.pucks, s = Math.max(0, Math.floor(M.clock)), flash = this.flash && this.flash.t > 0 ? this.flash : null, ad = !flash && drill ? 1 + Math.floor(this.time / 6) % 1000 /* practice has no clock and no score of its own */ : !flash && M.state !== 'play' && M.state !== 'faceoff' && !M.phase && M.why !== 'goal' ? 1 + Math.floor(this.time / 4) % 1000 : 0, per = M.phase ? M.free ? 'PENALTY SHOT' : 'SHOOTOUT' : M.period > 3 ? 'OVERTIME' : ['', '1ST', '2ND', '3RD'][M.period];
    const key = drill ? 'drill' + ad + (flash ? flash.a + Math.floor(flash.t * 5) % 2 : '') : [A.score, B.score, A.st.shots, B.st.shots, M.phase ? 0 : s, per, flash ? flash.a + Math.floor(flash.t * 5) % 2 : '', ad].join(); if (key === this.key && this.pic) return; this.key = key;
    const g = this.cv.getContext('2d'), W = 384, H = 240, F = '"Sofia Sans Extra Condensed","Arial Narrow",sans-serif', text = (t, x, y, px, col, max, al = 'center') => { g.font = `800 ${px}px ` + F; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; const l = g.measureText(t).width; g.save(); g.translate(x, y); g.scale(Math.min(1.15, max / l), 1); g.fillText(t, 0, 0); g.restore(); };
    g.fillStyle = '#07090c'; g.fillRect(0, 0, W, H);
    if (flash) { const on = Math.floor(flash.t * 5) % 2; g.fillStyle = on ? flash.c : '#f4f7f9'; g.fillRect(0, 0, W, H); text(flash.a, W / 2, 96, 132, on ? '#ffffff' : flash.c, W - 40); text(flash.b, W / 2, 198, 46, on ? '#ffffff' : '#14181d', W - 40); }
    else if (ad) { const i = (ad * 5) % root.HockeyAds.COUNT, C = root.HockeyAds.ADS[i]; g.fillStyle = C.bg; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, 78); g.scale(58, 58); C.m(g, C.ink, C.two); g.restore(); text(C.n, W / 2, 168, 58, C.ink, W - 36); text(C.t, W / 2, 212, 30, C.ink, W - 60); }
    else {
      [[A, 0], [B, W / 2]].forEach(([T, x]) => { g.fillStyle = T.def.color; g.fillRect(x + 4, 4, W / 2 - 8, 52); text(T.def.short, x + W / 4, 32, 46, '#ffffff', 130); text(String(T.score), x + W / 4, 108, 104, '#ffffff', 120); });
      g.fillStyle = '#1b2027'; g.fillRect(4, 164, W - 8, 72); if (M.phase) text(per, W / 2, 201, 52, '#ffd166', W - 40); else { text(Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), W / 2, 202, 66, '#ffd166', 150); text(per, W / 2, 80, 26, '#c3ccd3', 70); text('SHOTS', 44, 182, 20, '#8b97a2', 60); text(String(A.st.shots), 44, 212, 36, '#ffffff', 60); text('SHOTS', W - 44, 182, 20, '#8b97a2', 60); text(String(B.st.shots), W - 44, 212, 36, '#ffffff', 60); }
    }
    const G = this.stage.g; if (!this.pic) this.pic = this.stage.picture(this.cv); else { G.activeTexture(G.TEXTURE1); G.bindTexture(G.TEXTURE_2D, this.pic); G.pixelStorei(G.UNPACK_FLIP_Y_WEBGL, true); G.texSubImage2D(G.TEXTURE_2D, 0, 0, 0, G.RGBA, G.UNSIGNED_BYTE, this.cv); G.pixelStorei(G.UNPACK_FLIP_Y_WEBGL, false); G.generateMipmap(G.TEXTURE_2D); }
  }
  event(e, M) { const f = (a, b, c, t) => { this.flash = { a, b, c, t }; }; if (e.k === 'mark' && e.r.hit) f(e.r.one ? 'TWO' : 'HIT', M.part.name.toUpperCase(), M.teams[0].def.color, 1.3); if (e.k === 'goal' && e.g) f('GOAL', (e.g.who.num + ' ' + e.g.who.name).toUpperCase(), M.teams[e.team].def.color, 3.4); else if (e.k === 'hit' && e.big && !(this.flash && this.flash.t > 0)) { f('BIG HIT', e.by.a.name.toUpperCase(), e.by.T.def.color, 1.7); this.rouse = 0.35; } else if (e.k === 'save' && e.g && (e.solo || e.d < 16)) { f('SAVE', e.g.a.name.toUpperCase(), e.g.T.def.color, 1.5); this.rouse = 0.22; } }
  // joy: how many of them are on their feet with their arms up, 0 to 1. sharp: 1, or less when the phone has trouble keeping up: then fewer rows
  tick(dt, joy, sharp) { this.time += dt; if (this.flash) this.flash.t -= dt; this.rouse = Math.max(0, (this.rouse || 0) - dt * 0.2); this.joy += (Math.max(joy, this.rouse) - this.joy) * Math.min(1, dt * 5); const all = this.place ? this.place.rows : ROWS; this.many = sharp > 0.8 ? all : Math.min(all, sharp > 0.6 ? 9 : 5); }
  // how far up the stand the seats are taken by real pictures, for the painted ones to begin there
  get seats() { return (1.4 + (this.many || ROWS) * STEP) * 62 / 54 - 2.5; }
  draw(VP, eye, cube, side) {
    const g = this.stage.g; if (!this.faces) return; g.disable(g.CULL_FACE); g.activeTexture(g.TEXTURE1);
    { const { p, u } = this.crowd; g.useProgram(p); g.uniformMatrix4fv(u.uVP, false, VP); g.uniform3fv(u.uEye, eye); g.uniform1f(u.uTime, this.time % 1000); g.uniform1f(u.uJoy, this.joy); g.uniform1f(u.uCut, side ? 12.5 : 99); g.uniform1f(u.uFill, this.fill === undefined ? 2 : this.fill); g.uniform1i(u.uPic, 1); g.bindTexture(g.TEXTURE_2D, this.faces); const { a, rows } = this.now; g.bindVertexArray(a); g.drawArrays(g.TRIANGLES, 0, rows[Math.min(rows.length, this.many || ROWS) - 1]); }
    if (this.pic && !(this.place && this.place.dark)) { const { p, u } = this.screen; g.useProgram(p); g.uniformMatrix4fv(u.uVP, false, VP); g.uniform1i(u.uPic, 1); g.bindTexture(g.TEXTURE_2D, this.pic); for (const m of cube && !(this.place && this.place.low) ? [this.ends, this.cube] : [this.ends]) { g.bindVertexArray(m.a); g.drawArrays(g.TRIANGLES, 0, m.n); } }
    g.enable(g.CULL_FACE);
  }
}
root.Hall3D = Hall;
})(window);
