// Draws the 3D look straight on the graphics chip (WebGL 2, no library): one call per skater, a shadow map, the rink mirrored in the ice, and an arena
// worked out as a formula, so that helmets and visors have lamps to shine in.
(function (root) {
'use strict';
const { BONES } = root.Skater3D, NORTH = root.North3D, FACES = root.Faces3D, CLOTH = root.Cloth3D, STILL = new Float32Array(CLOTH.N * 3 + 3), hyp = Math.hypot;
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); }, ortho = (w, h, n, f) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
const unit = a => { const l = hyp(...a) || 1; return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const look = (e, t, up) => { const z = unit([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), x = unit(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
const rgb = h => { if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return [1, 3, 5].map(i => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2)); };

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`, LIGHT = `
uniform vec3 uEye, uSun; uniform mat4 uShadowM; uniform highp sampler2DShadow uShadow; uniform float uSoft, uRoof;
vec3 env(vec3 d, float r) {
  vec2 c = abs(fract(d.xy / max(d.z, .12) * .95 + .5) - .5); float b = .03 + r * .55, far = smoothstep(.42, .8, d.z) * smoothstep(.75, .3, r) * uRoof, lamp = (1. - smoothstep(.15 - b * .3, .15 + b, c.x)) * (1. - smoothstep(.36 - b * .3, .36 + b, c.y));
  vec3 up = mix(vec3(.06, .065, .08), vec3(6.2, 6.5, 6.9), mix(.13, lamp, far)), ice = vec3(.70, .76, .82), wall = vec3(.15, .16, .185);
  return d.z > 0. ? mix(wall, up, smoothstep(.06, .4 + r * .2, d.z)) : mix(ice, wall, smoothstep(-.16 - r * .4, 0., d.z));
}
vec3 sky(vec3 n) { float t = n.z * .5 + .5; return mix(vec3(.46, .5, .55), vec3(.98, 1., 1.05), t * t) * (.82 + .18 * abs(n.z)); }
#ifdef FINE
float shade(vec3 p) { vec4 q = uShadowM * vec4(p, 1.); vec3 c = q.xyz * .5 + .5; if (c.x < 0. || c.y < 0. || c.x > 1. || c.y > 1. || c.z > 1.) return 1.; c.z -= .0008; float s = 0.;
  for (int i = 0; i < 12; i++) { float a = float(i) * 2.4, r = sqrt((float(i) + .5) / 12.) * uSoft; s += texture(uShadow, vec3(c.xy + vec2(cos(a), sin(a)) * r, c.z)); } return s / 12.;
}
#endif
vec3 film(vec3 c) { c *= .86; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
`;
const SHADED = '\n#ifdef FINE\n nl > 0. ? shade(vW + N * .12 + uSun * (.08 + .3 * (1. - nl))) : 0.;\n#else\n .9;\n#endif\n';
const VERT = HEAD + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aBind; layout(location=3) in vec4 aBone; layout(location=4) in vec4 aWgt; layout(location=5) in float aMat; layout(location=6) in float aAo;
uniform mat4 uVP; uniform mat4 uB[${BONES}]; uniform float uSkin, uHand, uFlip; uniform vec3 uNet; out vec3 vW, vN, vB; out float vAo; flat out int vM;${FACES.GROW}${CLOTH.SWING}
void main() { vec3 p = aPos; if (uSkin > .5 && (aMat == 4. || aMat == 19. || (aMat == 7. || aMat == 59.) && aBone.x == 2.)) p = grow(p, aNor, aMat); if (uSkin > .5 && (aMat > 9.5 && aMat < 10.5 || aMat > 39.5 && aMat < 44.5)) p.y -= uHand * .2 * aBind.x * aBind.x; mat4 m = mat4(1.); if (uSkin > .5) m = uB[int(aBone.x)] * aWgt.x + uB[int(aBone.y)] * aWgt.y + uB[int(aBone.z)] * aWgt.z + uB[int(aBone.w)] * aWgt.w;
  vec4 w = m * vec4(p, 1.); if (uSkin < .5 && aMat > 25.5 && aMat < 26.5 && w.y * uNet.z > 0. && w.z < 4.7) { vec2 q = (w.xz - uNet.xy) / vec2(1.3, 1.6); w.y += uNet.z * exp(-dot(q, q)) * smoothstep(89., 90.5, abs(w.y)); } vN = mat3(m) * aNor; if (uSkin > .5 && aMat == 0.) swing(w.xyz, vN, mat3(m), aBind, aBone, aWgt); vW = w.xyz; vB = aBind; vAo = aAo; vM = int(aMat + .5); gl_Position = uVP * vec4(w.xy, w.z * uFlip, 1.); }`;
const FRAG = HEAD + LIGHT + `
in vec3 vW, vN, vB; in float vAo; flat in int vM; out vec4 o; ${FACES.FUZZ}uniform vec3 uFuzz, uGrow, uHairC, uBody, uDark, uTrim, uSecond, uYoke, uPants, uHelmet, uGlove, uSock, uNum, uName, uEdge, uShaft, uBrand, uTape, uSkinC, uLine, uArm[5], uHem[5], uHose[5], uPadA, uPadB, uHome, uHomeTrim; uniform float uZebra, uFade, uJob, uFrom, uSeats, uGap; uniform vec2 uGo; uniform vec3 uChest; uniform sampler2D uTag, uWord, uLogo;
vec3 crease(vec3 N, vec3 p, float amp) { float f = min(length(fwidth(p)) * 7., 1.); float h = noise(p.yz * vec2(5., 2.6) + p.x * 3.1) + .5 * noise(p.xz * 7.3 + p.y * 4.7); h = 1. - sqrt((h - .75) * (h - .75) + .012) * 1.5; h *= amp * (1. - f); vec3 a = dFdx(vW), b = dFdy(vW), r1 = cross(b, N), r2 = cross(N, a); float d = dot(a, r1); vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(d) * N - g); }
float band(float v, float a, float b) { float w = fwidth(v) + 1e-5; return smoothstep(a - w, a + w, v) * (1. - smoothstep(b - w, b + w, v)); }
// five stripes from 0 to 1 on a ground (HockeyBody.seams): from one to the next at once, so that two of one colour show no seam
vec3 stripes(vec3 a[5], vec3 ground, float v) { v *= 5.; float w = fwidth(v) + 1e-5; vec3 c = ground; for (int i = 0; i < 5; i++) c = mix(c, a[i], smoothstep(float(i) - w, float(i) + w, v)); return mix(c, ground, smoothstep(5. - w, 5. + w, v)); }
${root.Gear3D ? root.Gear3D.NORTH : ''}void main() {
#ifdef PANE
  if (vM == 80) { vec2 q = abs(fract(vec2(vB.x + vB.y, vB.x - vB.y) * 1.6) - .5), w = fwidth(vec2(vB.x + vB.y, vB.x - vB.y)) * 1.6; o = vec4(.5, .55, .6, mix(.75 * step(.42, max(q.x, q.y)), .14, smoothstep(.1, .5, max(w.x, w.y)))); return; } // a wire fence
  o = vec4(.74, .8, .84, .045 + .22 * band(fract(vB.x / 4.), .0, .03) + .3 * band(vB.y, 7.9, 9.)); return;
#endif
#ifdef FADE
  { vec2 q = mod(floor(gl_FragCoord.xy), 4.); float a = mod(q.x * 2. + q.y * 3. + floor(q.y * .5) * 5., 8.); if ((a + .5) / 8. > uFade) discard; }
#endif
  vec3 p = vB, px = dFdx(vB), py = dFdy(vB), N = normalize(vN), V = normalize(uEye - vW); if (dot(N, V) < 0. && vM != 11) N = -N; vec3 c = vec3(.5); float rough = .8, f0 = .04, metal = 0., sheen = 0., alpha = 1., emit = 0.; 
#ifdef FINE
  if (vM == 0) N = crease(N, p, .05); else if (vM == 1) N = crease(N, p + 3., .035); else if (vM == 2) N = crease(N, p + 5., .018);
#endif
#ifdef MEN
  if (vM < 20) {
  if (vM == 0) { float sd = sign(p.y), y = abs(p.y) - .63, z = p.z - 4.77, s = y * .669 - z * .743, t = y * .743 + z * .669, h = p.z - 3.5; bool arm = s > .3 && abs(t) < .43; c = uBody; sheen = .5; rough = .85;
    if (uZebra > .5) { float q = arm ? s * 2.6 : p.y * 3.1 + .5; c = mix(vec3(.86), vec3(.012), smoothstep(-.06, .06, sin(q * 6.2832))); }
    else if (arm) { c = stripes(uArm, c, (s - 1.44) / .42); }
    else { float e = h - 1.17 + abs(p.y) * .1 - p.x * .16; c = mix(c, uLine, band(e, -.035, 9.)); c = mix(c, uYoke, band(e, 0., 9.)); c = stripes(uHem, c, (h + .27) / .27);
      if (p.x > 0. && uChest.x > 0.) { vec2 k = .5 / uChest.xy, u = vec2(p.y, h - uChest.z) * k + .5; if (u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) { vec4 l = textureGrad(uLogo, u, px.yz * k, py.yz * k); c = mix(c, l.rgb, l.a); } } // a logo of one's own (Scene.logo), uChest: so far to each side, so far up, and its middle that high
      else {
      vec2 u = p.x < 0. ? vec2(.25 - p.y / 1.6 * .5, (h - .63) / 1.6 + .5) : vec2(.75 + p.y / 1.15 * .5, (h - .68) / 1.15 + .5); if (abs(p.y) < (p.x < 0. ? .74 : .55) && u.y > .02 && u.y < .98) { vec4 k = textureGrad(uTag, u, p.x < 0. ? vec2(-px.y / 3.2, px.z / 1.6) : vec2(px.y / 2.3, px.z / 1.15), p.x < 0. ? vec2(-py.y / 3.2, py.z / 1.6) : vec2(py.y / 2.3, py.z / 1.15)); c = mix(c, uEdge, k.g); c = mix(c, uNum, k.r); c = mix(c, uName, k.b); } } }
    float w = length(fwidth(p)) * 34.; if (w < 1.) { vec2 m = arm ? vec2(s, p.x) : vec2(p.y, p.z); c *= 1. - .17 * (1. - w) * smoothstep(.55, 1., sin(m.x * 214.) * sin(m.y * 214.)); } }
  else if (vM == 1) { float v = abs(p.y) - .335; c = uPants; rough = .74; sheen = .4; if (v > .1) { c = mix(c, uSecond, band(p.x, -.12, .12) * step(.5, 1. - uZebra)); c = mix(c, uTrim, band(p.x, -.075, .075) * step(.5, 1. - uZebra)); } c *= 1. - .25 * band(p.z, 2.62, 2.635); }
  else if (vM == 2) { c = uSock; sheen = .4; rough = .9; if (uZebra < .5) { c = stripes(uHose, c, (p.z - .98) / .44); } float w = length(fwidth(p)) * 60.; if (w < 1.) c *= 1. - .1 * (1. - w) * (.5 + .5 * sin(p.z * 380.)); }
  else if (vM == 3) { vec3 q = p - vec3(.13, 0., 5.52); float v = abs(q.y); c = uHelmet; rough = .3; f0 = .06; float d = 0.; for (int i = 0; i < 3; i++) { float x = .17 - float(i) * .19; d = max(d, band(q.x + (v - .2) * .25, x - .055, x + .055) * band(v, .185 + float(i) * .01, .215 + float(i) * .01)); } if (q.z > .12) { c = mix(c, vec3(.006), d); rough = mix(rough, .7, d); } }
  else if (vM == 4) { vec3 q = p - vec3(.13, 0., 5.52); c = uSkinC; rough = .5; float v = abs(q.y); c *= mix(vec3(1.), vec3(1.05, .93, .9), .5); if (q.x > .28) { c = mix(c, uSkinC * vec3(.62, .36, .36), .7 * band(q.z, -.272, -.222) * band(v, -1., .075)); c = mix(c, uHairC * .8, (.55 + .4 * uGrow.z) * band(q.z + v * .12, .035 - .018 * uGrow.z, .066 + .006 * uGrow.z) * band(v, .05, .19)); }
    float b = fuzz(q, uFuzz), w = clamp(length(fwidth(p)) * 30., 0., 1.); if (b > .01) { float s = noise(vec2(p.y * 70. + p.x * 40., p.z * 26.)), t = noise(vec2(p.y * 190. + p.x * 60., p.z * 170. + p.x * 40.)); b = clamp(b + (t - .5) * .8 * b * (1.15 - b) * (1. - w), 0., 1.); float h = (s - .5) * .8 + (noise(vec2(p.y * 170. + p.x * 110., p.z * 40.)) - .5) * .7; c = mix(c, uHairC * (1. + h * (1. - w)) * (.72 + .28 * smoothstep(-.5, -.2, q.z)), b); rough = mix(rough, .95, b); } } // the beard (faces.js)
  else if (vM == 5) { c = uGlove; rough = .66; sheen = .2; float palm = smoothstep(-.03, -.07, p.y); c = mix(c, vec3(.022, .018, .016), palm * step(-.2, p.x)); c = mix(c, uTrim, band(p.x, -.5, -.3)); c = mix(c, uSecond, band(p.x, -.3, -.265)); if (uZebra > .5) { c = uSkinC; if (p.x < -.2) c = vec3(.02); } }
  else if (vM == 6) { c = vec3(.017, .018, .021); rough = .42; float v = abs(p.y) - .31; c = mix(c, vec3(.62), band(p.z - p.x * .25, .4, .425) * step(p.x, .25)); if (p.x > .36) rough = .2; }
  else if (vM == 7) { c = vec3(.83); rough = .4; } else if (vM == 8) { c = vec3(.78, .8, .83); metal = 1.; rough = .14; }
  else if (vM == 9) { float t = p.x; c = mix(uShaft, vec3(.014, .015, .018), smoothstep(.9, .94, t)); /* bare where it runs into the blade */ rough = .24; c = mix(c, uBrand, band(t, .52, .84)); c = mix(c, uShaft, band(t, .6, .615) + band(t, .75, .765)); if (t < .085) { c = vec3(.8); rough = .9; c *= .82 + .18 * sin(t * 420.); } }
  else if (vM == 10) { // the blade: bare, glossy and black, and the tape on it (HockeyView.gear). u: heel to toe, v: from the ice up
    float u = (p.x - .1) / .92, v = p.z / .27, k = p.x * 9.5 + p.z * 3.2, turn = 1. - smoothstep(.0, .13, abs(fract(k) - .5)), k2 = p.x * 5.5 - p.z * 9., cross = 1. - smoothstep(.0, .09, abs(fract(k2) - .5)), far = clamp(fwidth(k) * 2.2, 0., 1.); turn = mix(turn, .13, far); cross = mix(cross, .09, far);
    vec3 bare = vec3(.014, .015, .018), white = vec3(.74, .75, .74), black = vec3(.03, .031, .034); float strip = band(v, .33, .68), on = 0.; vec3 t = black;
    if (uJob < .5) { on = 1.; t = black * (1. + 2.6 * turn); } else if (uJob < 1.5) { on = strip * band(u, .1, .93); t = white; }
    else if (uJob < 2.5) { on = step(.5, u); t = white * (1. - .62 * turn); float r = max(strip * band(u, .06, .47) - band(v, .38, .63) * band(u, .085, .445), 0.); bare = mix(bare, vec3(.5), r * (1. - far * .6)); }
    else if (uJob < 3.5) { on = 1.; float s = noise(vec2(u * 9. + v * 3., v * 13. - u * 4.)), s2 = noise(vec2(u * 21. - v * 5., v * 6.)); t = white * (1. - .55 * turn); t = mix(t, vec3(.05), .6 * smoothstep(.64, .84, s) + .35 * smoothstep(.72, .88, s2)); }
    else if (uJob < 4.5) { on = step(.33, u); t = mix(black, white * .85, max(turn * .8, cross * .9 * step(.45, u) * step(u, .82))); }
    else if (uJob < 5.5) { on = max(step(.58, u), strip * band(u, .1, .6)); t = white * (1. - .6 * turn * step(.58, u)); } else { on = 1.; t = white * (1. - .5 * turn); }
    if (p.x < uFrom + p.z * .12) on = 0.; /* a skater's tape begins past the bend */ if (p.x < .015 && uFrom < 0.) { c = uShaft; rough = .3; } else { c = mix(bare, t, on); rough = mix(.28, .92, on); } }
  else if (vM == 11) { c = vec3(.75, .85, .9); rough = .03; f0 = .05; alpha = .1; }
  else if (vM == 14) { c = vec3(.8, .81, .82); rough = .42; float t = (p.x + .52) / 2.2; if (p.z > .1) { float v = abs(p.y); c = mix(c, uPadA, band(t, .02, .13)); c = mix(c, uPadA, step(.26, v) * band(t + v * .5, .33, .78)); c = mix(c, uPadB, step(.2, v) * band(t + v * .5, .78, .82)); c = mix(c, uPadA, band(t, .88, 1.1)); c *= 1. - .3 * (band(t, .3, .306) + band(t, .52, .526) + band(t, .74, .746)); } else { float b = step(p.z, -.03); c = mix(c, uSock * .8, b); rough = mix(rough, .92, b); c = mix(c, vec3(.03), b * (band(p.x, .3, .36) + band(p.x, .75, .81) + band(p.x, 1.15, 1.2))); } }
  else if (vM == 15) { rough = .42; c = vec3(.8, .81, .82); if (p.x > .1) { vec2 q = abs(vec2(p.y, p.z - .08)); c = mix(c, uPadA, step(q.x, .25) * step(q.y, .5)); c = mix(c, vec3(.8), step(q.x, .25) * band(p.z, .02, .14)); } else if (p.x < .02) c = vec3(.03); }
  else if (vM == 16) { rough = .5; c = vec3(.8, .81, .82); vec2 q = vec2(p.y - .1, p.z - .2); float e = length(q / vec2(.3, .36)); if (p.x > -.04 && e < 1.) { c = mix(vec3(.62, .6, .56), vec3(.3, .29, .28), smoothstep(.95, .4, e)); vec2 w = abs(fract(vec2(q.x + q.y, q.x - q.y) * 7.) - .5); if (abs(q.x + .02) < .14 && q.y > -.02) c = mix(vec3(.02), vec3(.55), step(.38, max(w.x, w.y))); } else if (p.z > -.17) { c = mix(c, uPadA, step(.3, p.y) * step(abs(p.z - .2), .3) + band(p.y, -.34, -.24)); } if (p.z < -.2) c = mix(c, uPadB, band(p.z, -.5, -.42)); if (p.x < -.2) c = vec3(.03); }
  else if (vM == 17) { vec3 q = p - vec3(.13, 0., 5.52); rough = .2; f0 = .05; float v = abs(q.y), k = q.z + q.x * .55; c = uPadA; c = mix(c, uPadB, band(k, -.2, -.14) * step(.12, v)); c = mix(c, uHelmet, step(k, -.2) * step(.12, v)); c = mix(c, uHelmet, step(v, .07) * step(.12, q.z)); c = mix(c, uPadB, band(v, .07, .1) * step(.14, q.z)); c = mix(c, uHelmet, step(.18, q.x) * step(q.z, .2)); if (q.x < .3 && q.x > .1 && v < .2 && q.z < .1) c = vec3(.02); }
  else if (vM == 18) { c = vec3(.82); rough = .3; c = mix(c, uPadA, band(p.x, -1.75, -.95) * step(abs(p.y), .1)); c = mix(c, uShaft, step(p.x, -4.2)); }
  else if (vM == 12 || vM == 19) { float w = clamp(length(fwidth(p)) * 26., 0., 1.); c = uHairC * (.68 + (.4 * (noise(vec2(p.y * 46. + p.x * 9., p.z * 6.)) - .5) + .5 * (noise(vec2(p.y * 130. + p.x * 20., p.z * 9.)) - .5)) * (1. - w)); rough = .8; sheen = .4; } else if (vM == 13) { float o1 = length(p.yz + vec2(0., .06)) ; c = mix(vec3(.05, .07, .085), vec3(.42, .39, .37), smoothstep(.5, .56, o1)); c = mix(vec3(.004), c, smoothstep(.2, .26, o1)); rough = .12; float lid = max(smoothstep(.2, .27, p.z), smoothstep(-.42, -.5, p.z)); c = mix(c, uSkinC * vec3(.8, .68, .64), lid); c = mix(c, vec3(.02, .012, .01), band(p.z, .19, .27)); rough = mix(rough, .6, lid); }
  }
  if (vM == 29) { c = vec3(.012); rough = .6; } // the puck: a stuff of its own, or it is as blond as whoever was drawn before it
  if (vM == 47) {${root.Bench3D ? root.Bench3D.SUIT : ''}}
  else if (vM >= 30 && vM < 70) {${root.Gear3D ? root.Gear3D.PAINT : ''}}
#endif
#ifdef THINGS
  if (vM == 20) { c = vec3(.86, .87, .88); rough = .3; float seg = floor(p.x / 14.9), u = 1. - (fract(p.x / 14.9) * 14.9 - 1.6) / 11.7, v = (p.y - .84) / 2.44, id = mod(seg * 7. + 2., 18.); if (u > 0. && u < 1. && v > 0. && v < 1.) { vec2 k = vec2(11.7 * 2., 2.44 * 9.); c = textureGrad(uWord, vec2((mod(id, 2.) + clamp(u, .004, .996)) * .5, 1. - (floor(id * .5) + 1. - clamp(v, .02, .98)) / 9.), vec2(-px.x, px.y) / k, vec2(-py.x, py.y) / k).rgb; rough = .4; } /* adverts, js/ads.js */ c *= 1. - .3 * band(fract(p.x / 8.), .0, .004); }
  else if (vM == 21) { c = vec3(.86, .55, .04); rough = .35; } else if (vM == 22) { c = uHome; rough = .3; }
  else if (vM == 24) { vec2 q = vec2(p.x / 1.75, p.y / 2.6), id = floor(q), f = fract(q) - .5; float h = hash(id), h2 = hash(id + 7.3); vec3 coat = h < .3 ? uHome : h < .42 ? uHomeTrim : mix(vec3(.02, .025, .035), vec3(.2, .19, .18), h2 * h2); c = vec3(.012, .013, .016); f.x += (h2 - .5) * .2; if (h2 > uGap) { c = mix(c, coat, smoothstep(.36, .3, length(vec2(f.x, max(0., f.y + .22) * .9)))); c = mix(c, h2 < .3 ? uHome * .7 : vec3(.09, .05, .03) * (1. + h), smoothstep(.17, .13, length(f - vec2(0., .2)))); c = mix(c, vec3(.5, .3, .22), smoothstep(.13, .1, length(f - vec2(0., .15)))); } rough = 1.; float gr = dot(c, vec3(.3, .6, .1)); c = mix(vec3(gr), c, .8); float near = smoothstep(uSeats + 1., uSeats - 1., p.y); c = mix(c, vec3(.045, .048, .055) * (.7 + .3 * step(.5, fract(p.y / 2.8))), near); emit = .13 * smoothstep(95., 30., p.y); } // behind the rows of hall.js
  else if (vM == 25) { c = vec3(.6, .012, .022); rough = .3; } else if (vM == 26) { c = vec3(.84); rough = .5; } else if (vM == 27) { c = vec3(.012); rough = .55; } else if (vM == 28) { c = vec3(.02, .022, .027); rough = .9; }
  else if (vM >= 90) {${root.Bench3D ? root.Bench3D.PAINT : ''}}
  else if (vM >= 70) {${root.Places3D ? root.Places3D.PAINT : ''}}
  else if (vM == 23) { c = vec3(.7, .8, .85); rough = .04; alpha = .05 + .3 * band(fract(p.x / 4.), .0, .03) + .4 * band(p.y, 7.9, 9.); }
#endif
#ifdef MIRROR
  o = vec4(film(emit > 0. ? c * emit * 6. : c * (sky(N) * vAo + vec3(1.0, .97, .92) * max(dot(N, uSun), 0.)) + vec3(.02)), 1.); return;
#endif
  if (emit > 0.) { o = vec4(film(c * emit * 6.), 1.); return; }
  float nv = clamp(dot(N, V), .02, 1.), nl = max(dot(N, uSun), 0.), s = uSkinShadow(nl); vec3 R = reflect(-V, N), F0 = mix(vec3(f0), c, metal); float ao = vAo; vec3 F = F0 + (max(vec3(1. - rough), F0) - F0) * pow(1. - nv, 5.);
  vec3 lit = c * (1. - metal) * (sky(N) * ao + vec3(1.18, 1.14, 1.08) * nl * s); lit += sheen * c * pow(1. - nv, 3.) * ao; vec3 H = normalize(uSun + V); float a = rough * rough, d = max(dot(N, H), 0.), q = d * d * (a * a - 1.) + 1.;
  lit += F * env(R, rough) * mix(1., ao, .7) * mix(1., .3, smoothstep(.5, .75, rough)) + F0 * min(a * a / (3.14 * q * q), 40.) * nl * s * .5; 
#ifdef GLASS
  { float k = clamp(alpha + dot(F, vec3(.33)) * 1.2, 0., .9); vec3 g = env(R, rough); o = vec4(film(c * .25 * alpha + g * F * 1.6) , k * .75 + min(.25, dot(g * F, vec3(.4)))); return; }
#endif
 
  o = vec4(film(lit), 1.);
}`.replace('uSkinShadow(nl);', SHADED);
const ICEV = HEAD + `layout(location=0) in vec3 aPos; uniform mat4 uVP; out vec3 vW; out vec4 vC; void main() { vW = aPos; vC = uVP * vec4(aPos, 1.); gl_Position = vC; }`;
// The shadows on the ice are one small soft picture, made once a frame, seen from where the light comes from (uCover): read sharp for the shadow itself and blurred
// for the darker ice around a man. The ice is most of the screen, so whatever is done here is paid for a million times a frame
const ICEF = HEAD + LIGHT + `in vec3 vW; in vec4 vC; out vec4 o; uniform sampler2D uIce, uMirror, uCover; uniform vec2 uBlur; uniform float uMirrorOn;
void main() { vec3 V = normalize(uEye - vW); vec3 c = texture(uIce, vec2((vW.x + 52.5) / 105., (vW.y + 117.) / 234.)).rgb;
#ifdef FINE
  float n1 = noise(vW.xy * 3.1) - .5, n2 = (noise(vW.xy * 13.) - .5) * smoothstep(.12, .03, length(fwidth(vW.xy))); vec3 N = normalize(vec3(n1 * .012 + n2 * .012, n2 * .012 - n1 * .01, 1.));
#else
  const float n2 = 0.; const vec3 N = vec3(0., 0., 1.);
#endif
  vec2 q = (uShadowM * vec4(vW, 1.)).xy; float in1 = step(max(abs(q.x), abs(q.y)), .99); q = q * .5 + .5; float s = 1. - in1 * textureLod(uCover, q, uBlur.x).r, wide = 1. - in1 * textureLod(uCover, q, uBlur.y).r;
  float nv = clamp(dot(N, V), .03, 1.), F = .035 + .8 * pow(1. - nv, 4.); vec3 lit = c * (vec3(.62, .66, .7) * mix(.62, 1., wide) + vec3(.46, .44, .41) * s), R = reflect(-V, N), e = env(R, .22);
  if (uMirrorOn > .5) { vec2 k = vC.xy / vC.w * .5 + .5; k += N.xy * .25;
#ifdef FINE
    vec4 m = vec4(0.); float w = 0.; for (int i = 0; i < 5; i++) { float j = float(i) - 2., g = exp(-j * j * .3); m += g * texture(uMirror, k + vec2(n2 * .002, j * .0042)); w += g; } m /= w;
#else
    vec4 m = texture(uMirror, k);
#endif
    vec3 r = m.rgb * m.rgb; e = mix(e, r * 1.15, m.a); lit *= 1. - .1 * m.a * (1. - F); lit += r * m.a * .045; }
  o = vec4(film(lit + e * F), 1.); }`;
const SNOWV = HEAD + `layout(location=0) in vec4 aPos; uniform mat4 uVP; uniform float uPx; out float vA; out float vBig; void main() { gl_Position = uVP * vec4(aPos.xyz, 1.); float big = step(1.5, aPos.w); gl_PointSize = clamp(uPx * mix(.03 + .07 * fract(aPos.x * 13.7 + aPos.y * 7.1), .95, big) / gl_Position.w, 1., 90.); vA = aPos.w - 2. * big; vBig = big; }`, SNOWF = HEAD + `in float vA; in float vBig; out vec4 o; void main() { float d = length(gl_PointCoord - .5); o = vec4(mix(vec3(.97, .985, 1.), vec3(.9, .93, .97), vBig), smoothstep(.5, .1, d) * vA); }`;
// flat rings on the ice: whose man is whose, who has the puck, where a finger came down. uPart: how much of the ring is there, from the top round
const RINGV = HEAD + `layout(location=0) in vec2 aPos; uniform mat4 uVP; uniform vec4 uRing; out vec2 vQ; void main() { vQ = aPos * (uRing.z + uRing.w); gl_Position = uVP * vec4(uRing.xy + vQ, .04, 1.); }`;
const RINGF = HEAD + `in vec2 vQ; out vec4 o; uniform vec4 uRing, uColor; uniform float uPart, uDash; void main() { float d = abs(length(vQ) - uRing.z) - uRing.w * .5, w = fwidth(d), a = 1. - smoothstep(-w, w, d), t = fract(atan(-vQ.x, vQ.y) / 6.28318 + 1.); if (t > uPart) a = 0.; if (uDash > 0.) a *= step(fract(t * uDash), .58); o = vec4(uColor.rgb, uColor.a * a); }`;
const DEEPV = HEAD + `
layout(location=0) in vec3 aPos; layout(location=3) in vec4 aBone; layout(location=4) in vec4 aWgt; uniform mat4 uVP; uniform mat4 uB[${BONES}]; uniform float uSkin;
void main() { vec4 w = vec4(aPos, 1.); if (uSkin > .5) { ivec4 b = ivec4(aBone); w = (uB[b.x] * w) * aWgt.x + (uB[b.y] * w) * aWgt.y + (uB[b.z] * w) * aWgt.z + (uB[b.w] * w) * aWgt.w; } gl_Position = uVP * vec4(w.xyz, 1.); }`, DEPF = HEAD + `void main() { }`, COVF = HEAD + `out vec4 o; void main() { o = vec4(1.); }`;
const kind = (s, ...d) => s.replace('#version 300 es', '#version 300 es\n' + d.map(k => '#define ' + k + ' 1').join('\n'));

const CREST = 0.78; // how high on the chest the middle of a logo is, in feet over the hem: as high as goes, as whoever is bent over his stick folds the lower part of it away
const COVER = [512, 768]; // the picture of the shadows on the ice

class Stage {
  constructor(cv) {
    const g = this.g = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!g) throw new Error('This browser has no WebGL 2'); this.cv = cv; this.any = g.getExtension('EXT_texture_filter_anisotropic'); { const e = g.getExtension('WEBGL_provoking_vertex'); if (e) e.provokingVertexWEBGL(e.FIRST_VERTEX_CONVENTION_WEBGL); } // Metal takes flat values from the first corner of a triangle. All three have the same here, and it saves the browser from shuffling them
    const prog = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); const u = {}, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = g.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = g.getUniformLocation(p, a); } return { p, u }; };
    this.program = prog; this.men = prog(VERT, kind(FRAG, 'MEN')); this.near = prog(VERT, kind(FRAG, 'MEN', 'FINE')); this.things = prog(VERT, kind(FRAG, 'THINGS')); this.ghost = prog(VERT, kind(FRAG, 'MEN', 'FADE')); this.glass = prog(VERT, kind(FRAG, 'MEN', 'THINGS', 'GLASS')); this.twin = prog(VERT, kind(FRAG, 'MEN', 'THINGS', 'MIRROR')); this.deep = prog(DEEPV, DEPF); this.over = prog(DEEPV, COVF); this.pane = prog(VERT, kind(FRAG, 'PANE')); this.ice = prog(ICEV, ICEF); this.iceFine = prog(ICEV, kind(ICEF, 'FINE')); this.flake = prog(SNOWV, SNOWF); this.ring = prog(RINGV, RINGF); this.ringA = g.createVertexArray(); g.bindVertexArray(this.ringA); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindVertexArray(null); this.size = 1536; this.shadowT = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.shadowT); g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT16, this.size, this.size);
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE], [g.TEXTURE_COMPARE_FUNC, g.LEQUAL], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    this.shadowF = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.shadowF); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, this.shadowT, 0); g.drawBuffers([g.NONE]); g.readBuffer(g.NONE); g.bindFramebuffer(g.FRAMEBUFFER, null); this.coverT = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.coverT); g.texStorage2D(g.TEXTURE_2D, 10, g.R8, ...COVER); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); this.coverF = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.coverF); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.coverT, 0); g.bindFramebuffer(g.FRAMEBUFFER, null); this.mirror = null; this.snowB = g.createBuffer(); this.snowA = g.createVertexArray(); g.bindVertexArray(this.snowA); g.bindBuffer(g.ARRAY_BUFFER, this.snowB); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 0, 0); g.bindVertexArray(null);
    this.sun = unit([0.3, -0.34, 0.92]); this.detail = 1;
  }
  mesh(m) { // positions, normals and so on as model.js makes them
    { const P = m.pos, N = m.nor, I = m.idx; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; if ((uy * vz - uz * vy) * (N[a] + N[b] + N[c]) + (uz * vx - ux * vz) * (N[a + 1] + N[b + 1] + N[c + 1]) + (ux * vy - uy * vx) * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } } } // so that far sides need no painting
    const g = this.g, a = g.createVertexArray(), own = []; g.bindVertexArray(a); const at = (i, d, n, t, norm) => { const b = g.createBuffer(); own.push(b); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, t, !!norm, 0, 0); }; at(0, m.pos, 3, g.FLOAT); at(1, m.nor, 3, g.FLOAT); at(2, m.bind, 3, g.FLOAT); if (m.bone) { at(3, m.bone, 4, g.UNSIGNED_BYTE); at(4, m.wgt, 4, g.UNSIGNED_BYTE, true); } at(5, m.mat, 1, g.UNSIGNED_BYTE); at(6, m.ao, 1, g.FLOAT);
    const all = new Uint32Array(m.idx.length + m.glass.length); all.set(m.idx); all.set(m.glass, m.idx.length); const e = g.createBuffer(); own.push(e); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, e); g.bufferData(g.ELEMENT_ARRAY_BUFFER, all, g.STATIC_DRAW); g.bindVertexArray(null); return { a, n: m.idx.length, bare: m.bare, glass: m.glass.length, own };
  }
  // the light behind skates of the last step of the career (north.js): in triangles, as long as somebody wears them. Its shader is made when it is first wanted
  light(d, vp, t, puck) {
    const g = this.g; if (!this.north) { this.north = this.program(HEAD + NORTH.VERT, HEAD + NORTH.FRAG); this.northB = g.createBuffer(); this.northA = g.createVertexArray(); g.bindVertexArray(this.northA); g.bindBuffer(g.ARRAY_BUFFER, this.northB); for (const [i, n, o] of [[0, 4, 0], [1, 2, 16]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, NORTH.SIZE * 4, o); } }
    g.useProgram(this.north.p); g.uniformMatrix4fv(this.north.u.uVP, false, vp); g.uniform1f(this.north.u.uTime, t); g.uniform2fv(this.north.u.uPuck, puck); g.bindVertexArray(this.northA); g.bindBuffer(g.ARRAY_BUFFER, this.northB); g.bufferData(g.ARRAY_BUFFER, d, g.DYNAMIC_DRAW); g.drawArrays(g.TRIANGLE_STRIP, 0, d.length / NORTH.SIZE);
  }
  drop(m) { for (const b of m.own) this.g.deleteBuffer(b); this.g.deleteVertexArray(m.a); }
  picture(c, o = {}) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, o.colours ? g.SRGB8_ALPHA8 : g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); if (this.any) g.texParameterf(g.TEXTURE_2D, this.any.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; }
  reflect(w, h) { const g = this.g; if (this.mirror && this.mirror.w === w && this.mirror.h === h) return this.mirror; if (this.mirror) { g.deleteTexture(this.mirror.t); g.deleteRenderbuffer(this.mirror.d); g.deleteFramebuffer(this.mirror.f); } g.activeTexture(g.TEXTURE3); const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, w, h); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); const d = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, d); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT16, w, h); g.bindTexture(g.TEXTURE_2D, null); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, d); return this.mirror = { t, d, f, w, h }; }
  // S: eye, at, up, fov; men [{ mesh, lite, bones, look, tag, logo, hand, fine, turned, aside }]; props, the still things; doors, those that open; panes, their glass; flakes; focus and reach of the shadow
  // out: a small picture of its own instead of the screen (apart()), with the men in it and nothing else
  draw(S, out) {
    const g = this.g, W = (out || this.cv).width, H = (out || this.cv).height, LENS = persp(S.fov, W / H, S.near || 1, 420), VP = (LENS[9] = S.shift || 0, mul(LENS, look(S.eye, S.at, S.up || [0, 0, 1]))), sun = S.sun || this.sun, f = S.focus, r = S.reach, e = [0, 1, 2].map(i => f[i] + sun[i] * 60), ry = S.reachY || r, rz = Math.max(r, ry), SM = mul(ortho(r, ry, 60 - rz - 12, 60 + rz + 12), look(e, f, [0, 1, 0])), eye = S.eye, close = S.fine; SM[12] = Math.round(SM[12] * COVER[0] / 2) * 2 / COVER[0]; SM[13] = Math.round(SM[13] * COVER[1] / 2) * 2 / COVER[1]; // in whole pixels, or thin shadows flicker as the camera moves
    const use = (P, vp, from) => { const u = P.u; g.useProgram(P.p); g.uniformMatrix4fv(u.uVP, false, vp); if (u.uEye) g.uniform3fv(u.uEye, from); if (u.uSun) g.uniform3fv(u.uSun, sun); if (u.uShadowM) g.uniformMatrix4fv(u.uShadowM, false, SM); if (u.uShadow) { g.uniform1f(u.uSoft, 0.3 / r * 0.5); g.uniform1i(u.uShadow, 0); } if (u.uFlip) g.uniform1f(u.uFlip, from[2] < 0 ? -1 : 1); if (u.uRoof) g.uniform1f(u.uRoof, S.roof === undefined ? 1 : S.roof); if (u.uGap) g.uniform1f(u.uGap, S.gap === undefined ? .07 : S.gap); if (u.uTag) g.uniform1i(u.uTag, 1); if (u.uWord) g.uniform1i(u.uWord, 2); if (u.uLogo) g.uniform1i(u.uLogo, 4); if (u.uHome) { g.uniform3fv(u.uHome, S.home[0]); g.uniform3fv(u.uHomeTrim, S.home[1]); } if (u.uSkin) g.uniform1f(u.uSkin, 1); if (u.uNet) g.uniform3fv(u.uNet, S.net || [0, 0, 0]); };
    const men = (P, how) => { const u = P.u; for (const m of S.men) { const mesh = how === 'lite' || how === 'shadow' ? m.lite : m.mesh; if (m.aside && (how === 'lite' || how === 'shadow') || (how === 'lite' ? !m.twin : how !== 'shadow' && !m.on)) continue; /* aside: behind the boards, neither on the ice nor seen in it */ const faint = m.fade !== undefined && m.fade < 1; if (how === 'near' && (!m.fine || faint) || how === 'far' && (m.fine || faint || m.aside) || how === 'aside' && !m.aside || how === 'faint' && !faint || how === 'glass' && (!mesh.glass || faint)) continue; if (u.uFade) g.uniform1f(u.uFade, faint ? m.fade : 1); g.uniformMatrix4fv(u.uB, false, m.bones); if (u.uHand) g.uniform1f(u.uHand, m.hand); if (u.uGo) g.uniform2f(u.uGo, m.go || 0, S.time || 0); if (u.uCloth) g.uniform3fv(u.uCloth, m.cloth || STILL); if (how !== 'shadow') { for (const [k, v, one] of m.look) if (u[k]) one ? g.uniform1f(u[k], v) : g.uniform3fv(u[k], v); if (u.uChest) { const l = m.logo; g.uniform3f(u.uChest, l ? l.w : 0, l ? l.h : 0, m.high || CREST); g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D, l ? l.t : m.tag); /* something has to be there */ } g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, m.tag); } if (m.turned) g.disable(g.CULL_FACE); g.bindVertexArray(mesh.a); how === 'glass' ? g.drawElements(g.TRIANGLES, mesh.glass, g.UNSIGNED_INT, mesh.n * 4) : g.drawElements(g.TRIANGLES, m.bare ? mesh.bare : mesh.n, g.UNSIGNED_INT, 0); if (m.turned && how !== 'glass') g.enable(g.CULL_FACE); } }, still = (P, L) => { g.uniform1f(P.u.uSkin, 0); for (const m of L) { g.bindVertexArray(m.a); g.drawElements(g.TRIANGLES, m.n, g.UNSIGNED_INT, 0); } g.uniform1f(P.u.uSkin, 1); }, doors = P => { for (const m of S.doors || []) { g.uniformMatrix4fv(P.u.uB, false, m.at); g.bindVertexArray(m.mesh.a); g.drawElements(g.TRIANGLES, m.mesh.n, g.UNSIGNED_INT, 0); } };
    // who is in the picture, and who in its mirror image: a ball of six feet round each
    const sees = (x, y, z, r) => { const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15], a = VP[0] * x + VP[4] * y + VP[8] * z + VP[12], b = VP[1] * x + VP[5] * y + VP[9] * z + VP[13]; return w > -r && Math.abs(a) < w + r * LENS[0] && Math.abs(b) < w + r * (LENS[5] + Math.abs(LENS[9])); }; for (const m of S.men) { m.on = !m.at || sees(m.at[0], m.at[1], 3, 7); m.twin = !m.at || sees(m.at[0], m.at[1], -3, 7); }
    g.enable(g.DEPTH_TEST); g.disable(g.BLEND); g.enable(g.CULL_FACE); g.cullFace(g.BACK); g.frontFace(g.CCW); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, null);
    if (out) { g.bindFramebuffer(g.FRAMEBUFFER, out.f); g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); use(this.men, VP, eye); men(this.men, 'far'); g.bindVertexArray(null); g.bindFramebuffer(g.FRAMEBUFFER, null); return; }
    // shadows: on the ice, and only close up the finer ones that a man throws on himself
    g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, null); g.bindFramebuffer(g.FRAMEBUFFER, this.coverF); g.viewport(0, 0, ...COVER); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.disable(g.DEPTH_TEST); use(this.over, SM, eye); men(this.over, 'shadow'); still(this.over, S.cast || []); g.enable(g.DEPTH_TEST);
    if (close) { g.bindFramebuffer(g.FRAMEBUFFER, this.shadowF); g.viewport(0, 0, this.size, this.size); g.clear(g.DEPTH_BUFFER_BIT); use(this.deep, SM, eye); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.5, 3); men(this.deep, 'shadow'); g.disable(g.POLYGON_OFFSET_FILL); g.invalidateFramebuffer(g.FRAMEBUFFER, []); }
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.bindTexture(g.TEXTURE_2D, this.coverT); g.generateMipmap(g.TEXTURE_2D);
    g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, S.word); const mir = this.detail > 0;
    if (mir) { const M = this.reflect(Math.ceil(W / (S.fine ? 2 : 3)), Math.ceil(H / (S.fine ? 2 : 3))); g.bindFramebuffer(g.FRAMEBUFFER, M.f); g.viewport(0, 0, M.w, M.h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.frontFace(g.CW); use(this.twin, VP, [eye[0], eye[1], -eye[2]]); men(this.twin, 'lite'); still(this.twin, S.twins || S.props); doors(this.twin); g.frontFace(g.CCW); g.invalidateFramebuffer(g.FRAMEBUFFER, [g.DEPTH_ATTACHMENT]); }
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.clearColor(0.02, 0.022, 0.027, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.shadowT);
    if (close) { use(this.near, VP, eye); men(this.near, 'near'); } use(this.men, VP, eye); men(this.men, 'far'); if (S.men.some(m => m.fade < 1)) { use(this.ghost, VP, eye); men(this.ghost, 'faint'); } use(this.things, VP, eye); if (S.hall) g.uniform1f(this.things.u.uSeats, S.hall.seats); still(this.things, S.props.slice(0, 1)); doors(this.things); if (S.men.some(m => m.aside && m.on)) { use(this.twin, VP, eye); men(this.twin, 'aside'); use(this.things, VP, eye); if (S.hall) g.uniform1f(this.things.u.uSeats, S.hall.seats); } /* the boards first, which hide half of them; and in the plain light of the mirror, which nobody can tell from the other one at that size */ still(this.things, S.props.slice(1)); if (S.hall) S.hall.draw(VP, eye, S.cube, S.low);
    const I = S.fine ? this.iceFine : this.ice; use(I, VP, eye); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, S.iceT); g.uniform1i(I.u.uIce, 1); g.uniform1i(I.u.uMirror, 2); g.uniform1i(I.u.uCover, 3); g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, this.coverT); { const px = 2 * r / COVER[0]; g.uniform2f(I.u.uBlur, Math.max(0, Math.log2(0.3 / px)), Math.max(0, Math.log2(2.4 / px))); } g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, mir ? this.mirror.t : S.word); g.uniform1f(I.u.uMirrorOn, mir ? 1 : 0); g.disable(g.CULL_FACE); g.bindVertexArray(S.sheet.a); g.drawElements(g.TRIANGLES, S.sheet.n, g.UNSIGNED_INT, 0);
    g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false);
    if (S.light && S.light.length) this.light(S.light, VP, S.time || 0, S.puck); // under the rings
    if (S.rings && S.rings.length) { const K = this.ring; g.useProgram(K.p); g.uniformMatrix4fv(K.u.uVP, false, VP); g.bindVertexArray(this.ringA); for (const q of S.rings) { g.uniform4f(K.u.uRing, q.x, q.y, q.r, q.w); g.uniform4f(K.u.uColor, ...q.c, q.a); g.uniform1f(K.u.uPart, q.part === undefined ? 1 : q.part); g.uniform1f(K.u.uDash, q.dash || 0); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); } }
    if (S.flakes && S.flakes.length) { const K = this.flake; g.useProgram(K.p); g.uniformMatrix4fv(K.u.uVP, false, VP); g.uniform1f(K.u.uPx, H / Math.tan(S.fov / 2)); g.bindVertexArray(this.snowA); g.bindBuffer(g.ARRAY_BUFFER, this.snowB); g.bufferData(g.ARRAY_BUFFER, S.flakes, g.DYNAMIC_DRAW); g.drawArrays(g.POINTS, 0, S.flakes.length / 4); }
    use(this.glass, VP, eye); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, S.word); men(this.glass, 'glass'); if (S.panes) { g.enable(g.CULL_FACE); use(this.pane, VP, eye); still(this.pane, S.panes); g.disable(g.CULL_FACE); } g.depthMask(true); g.disable(g.BLEND); g.bindVertexArray(null);
  }
  // Some of the men by themselves, w by h pixels, see-through where nobody is. The chip is asked for the picture and says when it is there, a frame or two later, so that no frame waits for it.
  // done gets the pixels, from the bottom row up, each colour already mixed with how much of the pixel is covered. Whoever asks again before that gets only the later one
  apart(S, w, h, done) {
    const g = this.g, job = this.job = {}; let O = this.out;
    if (!O || O.width !== w || O.height !== h) {
      if (O) { g.deleteFramebuffer(O.f); g.deleteFramebuffer(O.flat); for (const b of O.own) g.deleteRenderbuffer(b); g.deleteBuffer(O.pixels); } O = this.out = { width: w, height: h, f: g.createFramebuffer(), flat: g.createFramebuffer(), own: [], pixels: g.createBuffer() };
      const n = Math.min(4, g.getParameter(g.MAX_SAMPLES)), part = (f, at, kind, n) => { const b = g.createRenderbuffer(); O.own.push(b); g.bindRenderbuffer(g.RENDERBUFFER, b); g.renderbufferStorageMultisample(g.RENDERBUFFER, n, kind, w, h); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferRenderbuffer(g.FRAMEBUFFER, at, g.RENDERBUFFER, b); };
      part(O.f, g.COLOR_ATTACHMENT0, g.RGBA8, n); part(O.f, g.DEPTH_ATTACHMENT, g.DEPTH_COMPONENT24, n); part(O.flat, g.COLOR_ATTACHMENT0, g.RGBA8, 0);
    }
    this.draw(S, O); g.bindFramebuffer(g.READ_FRAMEBUFFER, O.f); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, O.flat); g.blitFramebuffer(0, 0, w, h, 0, 0, w, h, g.COLOR_BUFFER_BIT, g.NEAREST);
    g.bindFramebuffer(g.READ_FRAMEBUFFER, O.flat); g.bindBuffer(g.PIXEL_PACK_BUFFER, O.pixels); g.bufferData(g.PIXEL_PACK_BUFFER, w * h * 4, g.STREAM_READ); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, 0); g.bindBuffer(g.PIXEL_PACK_BUFFER, null); g.bindFramebuffer(g.FRAMEBUFFER, null);
    const there = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush(); const ask = () => {
      if (g.isContextLost()) return; const q = this.job === job ? g.clientWaitSync(there, 0, 0) : 0; if (q === g.TIMEOUT_EXPIRED) { requestAnimationFrame(ask); return; } g.deleteSync(there); if (q !== g.ALREADY_SIGNALED && q !== g.CONDITION_SATISFIED) return;
      const px = new Uint8Array(w * h * 4); g.bindBuffer(g.PIXEL_PACK_BUFFER, O.pixels); g.getBufferSubData(g.PIXEL_PACK_BUFFER, 0, px); g.bindBuffer(g.PIXEL_PACK_BUFFER, null); done(px);
    }; requestAnimationFrame(ask);
  }
}
root.Stage3D = { Stage, rgb, unit, cross };
})(window);
