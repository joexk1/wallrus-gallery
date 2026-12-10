// Living Ink — 3D ink blooming through dark water (or a lava lamp, key L),
// drawn as living ASCII: every 5×7 cell picks a stroke glyph turned to the
// ink's flow as seen on screen, so the strokes stream with the swirls.
// Real 3D: Interactive Mode (⌃⌥I) flies the engine camera through the ink with
// WASD / drag / scroll; pinned, the cursor orbits the view for parallax.
//
// Loop: the noise tiles, and every scroll and warp term moves a whole number
// of tiles per loop, so it loops with no seam.
//
// Glyph atlas and per-cell colour solve ported from
// github.com/yusen-dev/living-ascii:
// MIT License
//
// Copyright (c) 2026 Yusen
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.
import * as THREE from 'three';

const LOOP = 30;            // seconds per seamless loop
const MARCH_SCALE = 0.4;    // the ink is smooth: march it at 0.4× res, glyphs stay full res
const STEPS = 72;
const RADIUS = 18;          // the ink lives inside this sphere around the origin
const ORBIT = [0.16, 0.07]; // pinned cursor orbit (yaw, pitch radians)

const PALETTES = [
  { key: '1', label: 'Ink Bloom', name: 'ink-bloom', bg: '#04060c', a: '#ff3d8b', b: '#38d4ff' },
  { key: '2', label: 'Lava Lamp', name: 'lava-lamp', bg: '#10030a', a: '#ff5a00', b: '#ffcc1a' },
  { key: '3', label: 'Abyss', name: 'abyss', bg: '#010910', a: '#00ffc0', b: '#2f6bff' },
  { key: '4', label: 'Nebula', name: 'nebula', bg: '#06020e', a: '#b04bff', b: '#ff9ee0' },
  { key: '5', label: 'Sumi', name: 'sumi', bg: '#0b0b0d', a: '#e8e2d4', b: '#8a95a8' },
];

export const meta = {
  title: 'Living Ink',
  category: 'Space & Shaders',
  description: '3D ink blooming through dark water, or a lava lamp, drawn as living ASCII glyphs that turn with the flow. Fly through it in Interactive Mode; the cursor orbits it when pinned. Seamless loop, five palettes.',
  controls: [
    { key: '1', label: 'Ink Bloom' },
    { key: '2', label: 'Lava Lamp' },
    { key: '3', label: 'Abyss' },
    { key: '4', label: 'Nebula' },
    { key: '5', label: 'Sumi' },
    { key: 'L', label: 'Ink / Lava' },
  ],
};

// ---------------------------------------------------------------- tiling noise
// 64³, periodic: R fbm (density), G mix noise (which ink), BA + G warp
function noiseVolume(N = 64) {
  const hash = (x, y, z, s) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(s, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const sm = (f) => f * f * (3 - 2 * f);
  // value noise with `cells` lattice cells across the tile, wrapping
  const vnoise = (x, y, z, cells, s) => {
    const fx = (x / N) * cells, fy = (y / N) * cells, fz = (z / N) * cells;
    const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
    const ux = sm(fx - ix), uy = sm(fy - iy), uz = sm(fz - iz);
    const h = (a, b, c) => hash(((ix + a) % cells), ((iy + b) % cells), ((iz + c) % cells), s);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(h(0, 0, 0), h(1, 0, 0), ux), l(h(0, 1, 0), h(1, 1, 0), ux), uy),
             l(l(h(0, 0, 1), h(1, 0, 1), ux), l(h(0, 1, 1), h(1, 1, 1), ux), uy), uz);
  };
  const data = new Uint8Array(N * N * N * 4);
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = ((z * N + y) * N + x) * 4;
    let f = 0, a = 0.5;
    for (const c of [4, 8, 16, 32]) { f += a * vnoise(x, y, z, c, c); a *= 0.5; }
    data[o] = (f / 0.9375) * 255;
    data[o + 1] = vnoise(x, y, z, 4, 101) * 255;
    data[o + 2] = vnoise(x, y, z, 4, 202) * 255;
    data[o + 3] = vnoise(x, y, z, 4, 303) * 255;
  }
  const tex = new THREE.Data3DTexture(data, N, N, N);
  tex.format = THREE.RGBAFormat;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------- the ink
const MARCH_FS = /* glsl */`
  precision highp sampler3D;
  uniform sampler3D tNoise;
  uniform mat4 uInvProj, uCamWorld, uViewProj;
  uniform vec3 uCamPos, uBg, uInkA, uInkB;
  uniform float uT, uLava, uAspect;
  varying vec2 vUv;
  layout(location = 0) out vec4 oColor;
  layout(location = 1) out vec4 oDir;
  const float TAU = 6.28318530718, R = ${RADIUS.toFixed(1)};

  // density + flow at p. Every time term shifts by whole tiles over a loop.
  float ink(vec3 p, out vec3 flow, out float which) {
    vec3 q = p / 22.0;
    float rise = mix(-1.0, 1.0, uLava);                     // ink sinks, lava rises
    // two-level domain warp: big slow curls, then finer curls riding on them
    vec3 w1 = texture(tNoise, q * 0.5 + vec3(uT, 0.0, -uT)).gba - 0.5;
    vec3 w2 = texture(tNoise, q + w1 * 0.9 + vec3(0.0, -rise * uT, 2.0 * uT)).gba - 0.5;
    vec3 r = q + (w1 * 0.9 + w2 * 0.5) * mix(1.0, 0.45, uLava) + vec3(0.0, -rise * uT, 0.0);
    float n = texture(tNoise, r).r;
    // ink: ridged noise folds into thin sheets and filaments; lava: soft blobs
    float ridge = 1.0 - abs(2.0 * n - 1.0);
    float sheets = pow(ridge, 4.0) * smoothstep(0.35, 0.65, texture(tNoise, q * 0.6 + vec3(0.0, -rise * uT, 0.0)).r);
    // lava: one smooth octave, thresholded into separate rounded blobs
    float blob = texture(tNoise, r * 0.8 + vec3(0.21, 0.5, 0.7)).g;
    float d = mix(sheets * 1.5, blob * 1.05, uLava);
    float rr = mix(length(p * vec3(1.0, 1.15, 1.0)), max(length(p.xz) * 1.35, abs(p.y) * 0.75), uLava) * (1.0 + 0.05 * sin(TAU * uT)) + (texture(tNoise, q * 0.35 + w1 * 0.5).r - 0.5) * R * 0.9;   // ragged, not a ball
    float shape = 1.0 - smoothstep(R * 0.3, R, rr);
    which = smoothstep(0.3, 0.7, texture(tNoise, q * 0.7 + w2 * 0.6 + vec3(-uT, 0.0, 0.0)).g);
    flow = (w1 + w2) * vec3(1.0, 0.7, 1.0) + vec3(0.0, rise * 0.35, 0.0);
    float thr = mix(0.45, 0.55, uLava), soft = mix(0.3, 0.04, uLava);
    return smoothstep(thr, thr + soft, d * (0.4 + 0.75 * shape)) * shape;
  }

  vec2 screenDir(vec3 p, vec3 v) {
    vec4 a = uViewProj * vec4(p, 1.0), b = uViewProj * vec4(p + v, 1.0);
    vec2 d = (b.xy / b.w - a.xy / a.w) * vec2(uAspect, 1.0);
    float l = length(d);
    return l > 1e-5 ? d / l : vec2(0.0);
  }

  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

  void main() {
    vec2 ndc = vUv * 2.0 - 1.0;
    vec4 v = uInvProj * vec4(ndc, 1.0, 1.0);
    vec3 rd = normalize((uCamWorld * vec4(v.xyz / v.w, 0.0)).xyz), ro = uCamPos;
    // water: deep below, a little light from above
    vec3 bg = uBg * (0.7 + 0.6 * smoothstep(-0.6, 0.8, rd.y));
    // the sphere the ink lives in
    float b = dot(ro, rd), c = dot(ro, ro) - R * R, h = b * b - c;
    vec3 col = vec3(0.0); float T = 1.0; vec3 dacc = vec3(0.0);
    if (h > 0.0) {
      float t0 = max(-b - sqrt(h), 0.0), t1 = -b + sqrt(h);
      float dt = (t1 - t0) / float(${STEPS});
      float t = t0 + dt * hash(gl_FragCoord.xy);
      vec3 L = normalize(vec3(0.3, 1.0, 0.2));
      for (int i = 0; i < ${STEPS}; i++) {
        if (t > t1 || T < 0.02) break;
        vec3 p = ro + rd * t, flow; float which;
        float d = ink(p, flow, which);
        if (d > 0.002) {
          vec3 f2; float w2;
          // ink: moonlight from above; lava: a warm bulb below, wider taps so blobs read round
          vec3 Ld = normalize(mix(L, vec3(0.2, -1.0, 0.3), uLava));
          float sh = ink(p + Ld * mix(1.6, 2.6, uLava), f2, w2) + uLava * ink(p + Ld * 5.0, f2, w2);
          float lit = exp(-sh * mix(2.2, 1.6, uLava));
          vec3 inkCol = mix(uInkA, uInkB, which);
          // thin ink edges glow, dense cores go deep
          vec3 e = inkCol * (0.3 + 1.3 * lit) * (1.35 - 0.7 * d);
          float a = 1.0 - exp(-d * dt * mix(0.45, 1.4, uLava));
          col += T * a * e;
          vec2 sd = screenDir(p, flow);
          dacc += T * a * vec3(sd.x * sd.x - sd.y * sd.y, 2.0 * sd.x * sd.y, 1.0);
          T *= 1.0 - a;
        }
        t += dt;
      }
    }
    oColor = vec4(col + T * bg, 1.0);
    // heading as a doubled-angle vector; weight = how much ink is in front
    float wsum = max(1.0 - T, 1e-4);
    oDir = vec4(dacc.xy / wsum * (1.0 - T) * 1.4, (1.0 - T) * 1.4, 1.0);
  }`;

// ---------------------------------------------------------------- glyphs
const CELL_W = 5, CELL_H = 7, BINS = 8, RAMP = ' .:-+=o*#@';
const WEIGHTS = [[1.6, 3], [3.6, 6], [3.6, 10], [3.6, 14]];
const FONT = {
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '..#..', '.....'],
  ':': ['.....', '.....', '..#..', '.....', '.....', '..#..', '.....'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  '+': ['.....', '.....', '..#..', '.###.', '..#..', '.....', '.....'],
  '=': ['.....', '.....', '.###.', '.....', '.###.', '.....', '.....'],
  'o': ['.....', '.....', '..##.', '.#..#', '.#..#', '..##.', '.....'],
  '*': ['.....', '..#..', '#.#.#', '.###.', '#.#.#', '..#..', '.....'],
  '#': ['.....', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.....'],
  '@': ['..##.', '.#..#', '.#.##', '.#.##', '.#...', '..###', '.....'],
};
function strokeGlyph(theta, halfLen, halfThick) {
  const rows = [], dx = Math.cos(theta), dy = Math.sin(theta);
  for (let y = 0; y < CELL_H; y++) {
    let row = '';
    for (let x = 0; x < CELL_W; x++) {
      let hit = 0;
      for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
        if (x === CELL_W - 1 || y === 0) continue;
        const px = x + (sx + 0.5) / 4 - 1.5, py = y + (sy + 0.5) / 4 - 3.5;
        if (Math.abs(-px * dy + py * dx) <= halfThick && Math.abs(px * dx + py * dy) <= halfLen) hit++;
      }
      row += hit >= 5 ? '#' : '.';
    }
    rows.push(row);
  }
  return rows;
}
const litCount = (rows) => rows.join('').split('#').length - 1;
function fitStroke(theta, halfLen, target) {
  let best = null, bestCost = Infinity;
  for (let hl = 0.8; hl <= 4.6; hl += 0.1) for (let ht = 0.2; ht <= hl * 0.5; ht += 0.05) {
    const g = strokeGlyph(theta, hl, ht);
    const cost = Math.abs(litCount(g) - target) * 10 + Math.abs(hl - halfLen) + ht * 0.1;
    if (cost < bestCost) { best = g; bestCost = cost; }
  }
  return best;
}
function buildAtlas() {
  const glyphs = [...RAMP].map((ch) => FONT[ch].slice().reverse());
  for (const [hl, n] of WEIGHTS) for (let b = 0; b < BINS; b++) glyphs.push(fitStroke((b / BINS) * Math.PI, hl, n));
  const W = CELL_W * glyphs.length, data = new Uint8Array(W * CELL_H * 4);
  glyphs.forEach((g, gi) => {
    for (let y = 0; y < CELL_H; y++) for (let x = 0; x < CELL_W; x++) {
      if (g[y][x] === '#') data.fill(255, (y * W + gi * CELL_W + x) * 4, (y * W + gi * CELL_W + x) * 4 + 4);
    }
  });
  const tex = new THREE.DataTexture(data, W, CELL_H, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return { tex, covers: glyphs.map((g) => litCount(g) / (CELL_W * CELL_H)) };
}

const REDUCE_FS = /* glsl */`
  uniform sampler2D tColor, tDir; uniform vec2 uRes;
  void main() {
    vec2 cell = floor(gl_FragCoord.xy);
    vec3 sum = vec3(0.0), mx = vec3(0.0), dir = vec3(0.0);
    for (int y = 0; y < ${CELL_H}; y++) for (int x = 0; x < ${CELL_W}; x++) {
      vec2 uv = (cell * vec2(${CELL_W}.0, ${CELL_H}.0) + vec2(x, y) + 0.5) / uRes;
      vec3 c = clamp(texture(tColor, uv).rgb, 0.0, 16.0);
      sum += c; mx = max(mx, c);
      dir += texture(tDir, uv).rgb;
    }
    float coh = dir.z > 1e-4 ? length(dir.xy) / dir.z : 0.0;
    float cover = dir.z / ${CELL_W * CELL_H}.0;
    float theta = dir.z > 1e-4 ? mod(0.5 * atan(dir.y, dir.x), 3.14159265) : 0.0;
    float bin = mod(floor(theta / (3.14159265 / ${BINS}.0) + 0.5), ${BINS}.0);
    gl_FragColor = vec4(mix(sum / ${CELL_W * CELL_H}.0, mx, 0.3), bin + 0.9 * clamp(coh * smoothstep(0.15, 0.6, cover), 0.0, 1.0));
  }`;

const NG = RAMP.length + BINS * WEIGHTS.length;
const DRAW_FS = /* glsl */`
  uniform sampler2D tCells, tAtlas; uniform vec2 uGrid, uRes;
  uniform float uCover[${NG}], uDpr;
  float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  void main() {
    vec2 fc = floor(gl_FragCoord.xy / uDpr) + 0.5;
    vec2 cell = floor(fc / vec2(${CELL_W}.0, ${CELL_H}.0));
    vec2 local = fract(fc / vec2(${CELL_W}.0, ${CELL_H}.0));
    vec4 texel = texture(tCells, (cell + 0.5) / uGrid);
    vec3 c = pow(max(texel.rgb, 0.0), vec3(1.0 / 2.2));
    c = clamp(mix(vec3(luma(c)), c, 1.15) * 1.04, 0.0, 1.0);
    float l = luma(c);
    float bin = floor(texel.a), conf = fract(texel.a) / 0.9;
    float v = smoothstep(0.0, 0.8, l), idx;
    if (conf > 0.3 && v > 0.03) {
      float weight = v < 0.12 ? 0.0 : v < 0.35 ? 1.0 : v < 0.65 ? 2.0 : 3.0;
      idx = ${RAMP.length}.0 + weight * ${BINS}.0 + bin;
    } else {
      idx = clamp(floor(pow(v, 1.3) * ${RAMP.length}.0), 0.0, ${RAMP.length - 1}.0);
    }
    float m = texture(tAtlas, vec2((idx + local.x) / ${NG}.0, local.y)).r;
    float f = uCover[int(idx + 0.5)];
    float target = l * (0.82 + 0.17 * smoothstep(0.15, 0.7, l));
    float mx = max(c.r, max(c.g, c.b));
    vec3 hue = c / max(mx, 1e-4);
    float boost = mix(2.0, 1.3, smoothstep(0.2, 0.7, l));
    float gv = min(min(1.0, mx * boost), target / max(f * max(luma(hue), 1e-4), 1e-4));
    vec3 ink = hue * gv;
    float b = f < 0.999 ? clamp((target - f * luma(ink)) / ((1.0 - f) * max(l, 1e-4)), 0.0, 1.0 / max(mx, 1e-4)) : 0.0;
    b = min(b, 0.32);   // keep the glow behind strokes low so the glyphs carry the ink on black
    vec3 col = m > 0.5 ? ink : c * b;
    vec2 vg = (fc / uRes - 0.5) * vec2(1.15, 0.85);
    col *= 1.0 - 0.22 * pow(clamp(dot(vg, vg) * 2.4, 0.0, 1.0), 1.6);
    gl_FragColor = vec4(col, 1.0);
  }`;

// ---------------------------------------------------------------- scene
export function setup(ctx) {
  const { renderer, camera, controls } = ctx;
  camera.position.set(0, 2, 27);
  controls.target.set(0, 0, 0);
  controls.update();

  const dpr = renderer.getPixelRatio();
  const size = renderer.getSize(new THREE.Vector2());
  const W = Math.round(size.x), H = Math.round(size.y);
  const MW = Math.round(W * MARCH_SCALE), MH = Math.round(H * MARCH_SCALE);
  const cols = Math.ceil(W / CELL_W), rows = Math.ceil(H / CELL_H);

  const pal = { bg: new THREE.Color(), a: new THREE.Color(), b: new THREE.Color() };
  const palTarget = { bg: new THREE.Color(), a: new THREE.Color(), b: new THREE.Color() };
  const toLin = (hex) => new THREE.Color(hex);   // THREE.Color parses sRGB hex into linear
  let lava = 0, lavaTarget = 0;
  const setPalette = (i, quiet) => {
    const p = PALETTES[i];
    if (!p) return;
    palTarget.bg.copy(toLin(p.bg)); palTarget.a.copy(toLin(p.a)); palTarget.b.copy(toLin(p.b));
    if (p.name === 'lava-lamp') lavaTarget = 1;
    try { localStorage.setItem('living-ink-palette', p.name); } catch {}
    if (!quiet) ctx.toast?.(`Palette: ${p.label}`);
  };
  let saved = 0;
  try { saved = Math.max(0, PALETTES.findIndex((p) => p.name === localStorage.getItem('living-ink-palette'))); } catch {}
  setPalette(saved, true);
  for (const k of ['bg', 'a', 'b']) pal[k].copy(palTarget[k]);
  lava = lavaTarget;

  ctx.onKey?.((key) => {
    if (key === 'l' || key === 'L') { lavaTarget = lavaTarget > 0.5 ? 0 : 1; ctx.toast?.(lavaTarget ? 'Lava lamp' : 'Ink'); return; }
    setPalette(PALETTES.findIndex((p) => p.key === key));
  });
  ctx.onEvent?.((name, p) => {
    if (name === 'palette') setPalette(typeof p === 'number' ? p : PALETTES.findIndex((x) => x.name === (p?.name ?? p)));
    if (name === 'lava') lavaTarget = p?.on ?? (lavaTarget > 0.5 ? 0 : 1) ? 1 : 0;
  });

  const marchUniforms = {
    tNoise: { value: noiseVolume() },
    uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uViewProj: { value: new THREE.Matrix4() },
    uCamPos: { value: new THREE.Vector3() }, uBg: { value: pal.bg }, uInkA: { value: pal.a }, uInkB: { value: pal.b },
    uT: { value: 0 }, uLava: { value: lava }, uAspect: { value: W / H },
  };
  const quad = (mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); m.frustumCulled = false; return m; };
  const fsVS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const marchScene = new THREE.Scene().add(quad(new THREE.ShaderMaterial({
    uniforms: marchUniforms, vertexShader: fsVS, fragmentShader: MARCH_FS,
    depthTest: false, depthWrite: false, glslVersion: THREE.GLSL3,
  })));
  // [0] colour, [1] heading
  const rt = new THREE.WebGLRenderTarget(MW, MH, { type: THREE.HalfFloatType, count: 2, depthBuffer: false });
  const cellRT = new THREE.WebGLRenderTarget(cols, rows, {
    type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false,
  });
  const reduceScene = new THREE.Scene().add(quad(new THREE.ShaderMaterial({
    uniforms: { tColor: { value: rt.textures[0] }, tDir: { value: rt.textures[1] }, uRes: { value: new THREE.Vector2(W, H) } },
    vertexShader: fsVS, fragmentShader: REDUCE_FS, depthTest: false, depthWrite: false,
  })));
  const atlas = buildAtlas();
  const display = quad(new THREE.ShaderMaterial({
    uniforms: {
      tCells: { value: cellRT.texture }, tAtlas: { value: atlas.tex }, uGrid: { value: new THREE.Vector2(cols, rows) },
      uRes: { value: new THREE.Vector2(W, H) }, uCover: { value: atlas.covers }, uDpr: { value: dpr },
    },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: DRAW_FS, depthTest: false, depthWrite: false,
  }));
  display.renderOrder = 1e6;
  ctx.scene.add(display);

  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const view = new THREE.PerspectiveCamera();
  const ptr = new THREE.Vector2(), off = new THREE.Vector3(), axis = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const prevClear = new THREE.Color();
  ctx.onTick(({ dt, elapsed, pointer, interactive }) => {
    const k = 1 - Math.exp(-dt * 3);
    for (const key of ['bg', 'a', 'b']) pal[key].lerp(palTarget[key], k);
    lava += (lavaTarget - lava) * (1 - Math.exp(-dt * 1.2));

    // the engine camera, plus our own cursor orbit while pinned (the engine's
    // parallax never reaches this offscreen march)
    view.copy(camera);
    let nx = 0, ny = 0;
    const live = interactive ?? ctx.interactive;
    if (pointer && !live && Number.isFinite(pointer.nx) && Number.isFinite(pointer.ny)) {
      nx = THREE.MathUtils.clamp(pointer.nx, -1, 1); ny = THREE.MathUtils.clamp(pointer.ny, -1, 1);
    }
    const pk = 1 - Math.exp(-dt * 4);
    ptr.x += (nx - ptr.x) * pk;
    ptr.y += (ny - ptr.y) * pk;
    if (!live && Math.abs(ptr.x) + Math.abs(ptr.y) > 1e-4) {
      off.subVectors(view.position, controls.target).applyAxisAngle(UP, -ptr.x * ORBIT[0]);
      axis.crossVectors(off, UP).normalize();
      off.applyAxisAngle(axis, ptr.y * ORBIT[1]);
      view.position.copy(controls.target).add(off);
      view.up.set(0, 1, 0);
      view.lookAt(controls.target);
    }
    view.aspect = W / H;
    view.updateProjectionMatrix();
    view.updateMatrixWorld(true);
    const u = marchUniforms;
    u.uInvProj.value.copy(view.projectionMatrixInverse);
    u.uCamWorld.value.copy(view.matrixWorld);
    u.uViewProj.value.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse);
    u.uCamPos.value.copy(view.position);
    u.uT.value = (elapsed % LOOP) / LOOP;
    u.uLava.value = lava;

    const prevTarget = renderer.getRenderTarget(), prevAlpha = renderer.getClearAlpha(), prevAuto = renderer.autoClear;
    renderer.getClearColor(prevClear);
    renderer.autoClear = true;
    renderer.setClearColor(0x000000, 1);
    renderer.setRenderTarget(rt);
    renderer.render(marchScene, fsCam);
    renderer.setRenderTarget(cellRT);
    renderer.render(reduceScene, fsCam);
    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevClear, prevAlpha);
    renderer.autoClear = prevAuto;
  });
}
