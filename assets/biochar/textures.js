import * as THREE from 'three';
import { makeRng, range, pick, fbm3 } from './util.js';

/* Procedural polymer-clay textures drawn to offscreen canvases (no image downloads). */

function makeCanvas(size, height = size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

function toTexture(canvas, { repeat = [1, 1], srgb = true, clamp = false } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const hex = (h) => {
  const c = parseInt(h.slice(1), 16);
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
};

function tiled(size, x, y, reach, draw) {
  for (const ox of [-size, 0, size]) {
    for (const oy of [-size, 0, size]) {
      const px = x + ox;
      const py = y + oy;
      if (px < -reach || px > size + reach || py < -reach || py > size + reach) continue;
      draw(px, py);
    }
  }
}

/** Seamless tileable 2D periodic noise for organic hand-sculpted clay micro-grain. */
function periodicNoise(u, v, freq, seed) {
  const ax = u * Math.PI * 2;
  const ay = v * Math.PI * 2;
  const r = freq / (Math.PI * 2);
  return fbm3(
    Math.cos(ax) * r + seed * 7.3,
    Math.sin(ax) * r + Math.cos(ay) * r,
    Math.sin(ay) * r - seed * 4.1,
    3
  );
}

/** Polymer-clay micro-grain + subtle thumb-smoothing & fingerprint-like relief bump map. */
function clayBumpTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(107);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const macro = periodicNoise(u, v, 6, 1.3);
      const mid = periodicNoise(u, v, 20, 4.7);
      // subtle hand-smoothed clay swirl ridges
      const swirl = Math.sin((u * 10 + v * 6 + macro * 2.2) * Math.PI * 2) * 0.045;
      const pore = (rng() - 0.5) * 0.14;
      const val = Math.max(
        0,
        Math.min(255, Math.round((0.5 + (macro - 0.5) * 0.52 + (mid - 0.5) * 0.34 + swirl + pore) * 255))
      );
      const i = (y * size + x) * 4;
      d[i] = val;
      d[i + 1] = val;
      d[i + 2] = val;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // delicate sculpted dimples
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = range(rng, 2, 7.5);
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
    tiled(size, x, y, 8, (px, py) => {
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * range(rng, 0.5, 1), rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  return toTexture(canvas, { repeat: [3, 3], srgb: false });
}

/** Matching roughness map so clay surfaces roll softly from matte to satin. */
function clayRoughnessTexture(minV = 196, maxV = 232) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(211);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n = periodicNoise(u, v, 8, 2.9);
      const fine = (rng() - 0.5) * 0.12;
      const t = Math.max(0, Math.min(1, n + fine));
      const val = Math.round(minV + (maxV - minV) * t);
      const i = (y * size + x) * 4;
      d[i] = val;
      d[i + 1] = val;
      d[i + 2] = val;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(canvas, { repeat: [3, 3], srgb: false });
}

/** Plush velvety olive-meadow polymer-clay grass texture. */
function grassTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(11);
  const base = hex('#5b7f33');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const patch = periodicNoise(u, v, 5, 3.1) - 0.5;
      const micro = periodicNoise(u, v, 20, 9.2) - 0.5;
      const speckle = (rng() - 0.5) * 7;
      const shift = patch * 22 + micro * 9 + speckle;
      const i = (y * size + x) * 4;
      d[i] = Math.max(0, Math.min(255, base[0] + shift * 0.85));
      d[i + 1] = Math.max(0, Math.min(255, base[1] + shift));
      d[i + 2] = Math.max(0, Math.min(255, base[2] + shift * 0.45));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const greens = ['#4e7029', '#698e3b', '#55772e', '#729743'];
  for (let i = 0; i < 3200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = range(rng, 1.0, 2.8);
    ctx.fillStyle = pick(rng, greens);
    ctx.globalAlpha = range(rng, 0.14, 0.36);
    tiled(size, x, y, 4, (px, py) => {
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * 0.65, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeat: [6, 6] });
}

/** Rich warm cocoa-brown tilled polymer-clay soil texture. */
function soilTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(23);
  const base = hex('#5f402b');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const mottle = (periodicNoise(u, v, 9, 4.1) - 0.5) * 20;
      const grain = (rng() - 0.5) * 14;
      const i = (y * size + x) * 4;
      d[i] = Math.max(0, Math.min(255, base[0] + mottle + grain));
      d[i + 1] = Math.max(0, Math.min(255, base[1] + (mottle + grain) * 0.8));
      d[i + 2] = Math.max(0, Math.min(255, base[2] + (mottle + grain) * 0.64));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tones = ['#49301f', '#724f36', '#543825', '#7e593e'];
  for (let i = 0; i < 2800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = range(rng, 1.0, 3.6);
    ctx.fillStyle = pick(rng, tones);
    ctx.globalAlpha = range(rng, 0.2, 0.55);
    tiled(size, x, y, 5, (px, py) => {
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * range(rng, 0.55, 1), rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeat: [4, 4] });
}

/** Cut face of the island: warm sculpted terracotta-brown polymer clay with gentle layered earth bands. */
function strataTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(37);
  const bands = [
    [0.0, '#5a3621'],
    [0.08, '#73482d'],
    [0.24, '#845437'],
    [0.44, '#7a4d31'],
    [0.64, '#88583a'],
    [0.82, '#70452b'],
    [1.0, '#5b3722'],
  ].map(([t, c]) => [t, hex(c)]);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const vy = y / size;
    for (let x = 0; x < size; x++) {
      const ux = x / size;
      const u = ux * Math.PI * 2;
      const wave = Math.sin(u * 2) * 0.015 + Math.sin(u * 4 + 1.1) * 0.008;
      const v = Math.min(0.999, Math.max(0, vy + wave));
      let k = 0;
      while (k < bands.length - 2 && v > bands[k + 1][0]) k++;
      const [t0, c0] = bands[k];
      const [t1, c1] = bands[k + 1];
      const f = (v - t0) / (t1 - t0);
      const mottle = (periodicNoise(ux, vy, 8, 5.2) - 0.5) * 18;
      const n = (rng() - 0.5) * 11;
      const i = (y * size + x) * 4;
      d[i] = Math.max(0, Math.min(255, c0[0] + (c1[0] - c0[0]) * f + mottle + n));
      d[i + 1] = Math.max(0, Math.min(255, c0[1] + (c1[1] - c0[1]) * f + (mottle + n) * 0.72));
      d[i + 2] = Math.max(0, Math.min(255, c0[2] + (c1[2] - c0[2]) * f + (mottle + n) * 0.54));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle warm sculpted clay earth flecks & soft rounded clay pebbles
  const flecks = ['#9a6948', '#623c25', '#a97957', '#6d442b'];
  for (let i = 0; i < 900; i++) {
    const x = rng() * size;
    const y = range(rng, 0.06, 0.98) * size;
    const r = range(rng, 1.1, 4.2);
    ctx.fillStyle = pick(rng, flecks);
    ctx.globalAlpha = range(rng, 0.16, 0.45);
    tiled(size, x, y, 6, (px, py) => {
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * range(rng, 0.5, 0.85), range(rng, -0.35, 0.35), 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeat: [4, 1] });
}

/** Sculpted golden-ochre polymer-clay straw bale side. */
function strawTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(41);
  ctx.fillStyle = '#cfa048';
  ctx.fillRect(0, 0, size, size);
  const tones = ['#e2b862', '#ba8b36', '#ebd082', '#a87a2d', '#d7aa52'];
  ctx.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = range(rng, 22, 82);
    ctx.strokeStyle = pick(rng, tones);
    ctx.globalAlpha = range(rng, 0.35, 0.82);
    ctx.lineWidth = range(rng, 1.4, 3.0);
    const tilt = range(rng, -3, 3);
    tiled(size, x, y, 86, (px, py) => {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + len, py + tilt);
      ctx.stroke();
    });
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeat: [3, 1] });
}

/** Sculpted clay round bale end: coiled golden spiral rings. */
function strawEndTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(43);
  ctx.fillStyle = '#cfa048';
  ctx.fillRect(0, 0, size, size);
  const c = size / 2;

  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    ctx.strokeStyle = pass === 0 ? 'rgba(110, 72, 20, 0.55)' : 'rgba(244, 212, 130, 0.45)';
    ctx.lineWidth = pass === 0 ? 7 : 4;
    const offset = pass === 0 ? 0 : 4;
    for (let t = 0; t < 1100; t++) {
      const a = t * 0.042;
      const r = 6 + a * 5.2 + offset;
      if (r > c * 1.05) break;
      const px = c + Math.cos(a) * r;
      const py = c + Math.sin(a) * r;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tones = ['#e4bc68', '#b58432', '#ecd084', '#9e7028'];
  for (let i = 0; i < 1600; i++) {
    const r = Math.sqrt(rng()) * c * 1.1;
    const a = rng() * Math.PI * 2;
    ctx.strokeStyle = pick(rng, tones);
    ctx.globalAlpha = range(rng, 0.3, 0.78);
    ctx.lineWidth = range(rng, 1.2, 2.6);
    ctx.beginPath();
    ctx.arc(c, c, r, a, a + range(rng, 0.12, 0.52));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas);
}

/** Soft warm off-white matte polymer-clay bulk-bag fabric texture. */
function fabricTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(53);
  const base = hex('#e8e2d5');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const n = (rng() - 0.5) * 9;
    d[i * 4] = Math.max(0, Math.min(255, base[0] + n));
    d[i * 4 + 1] = Math.max(0, Math.min(255, base[1] + n));
    d[i * 4 + 2] = Math.max(0, Math.min(255, base[2] + n));
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.globalAlpha = 0.15;
  ctx.fillStyle = '#9c9484';
  for (let i = 0; i < size; i += 5) {
    ctx.fillRect(i, 0, 1.5, size);
    ctx.fillRect(0, i, size, 1.5);
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeat: [3, 3] });
}

/** Matte dark-charcoal clay conveyor belt with softly molded chevrons. */
function beltTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(61);
  const base = hex('#34363a');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const n = (rng() - 0.5) * 9;
    d[i * 4] = Math.max(0, Math.min(255, base[0] + n));
    d[i * 4 + 1] = Math.max(0, Math.min(255, base[1] + n));
    d[i * 4 + 2] = Math.max(0, Math.min(255, base[2] + n));
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = '#4c4f56';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let x = 16; x < size; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x - 14, 24);
    ctx.lineTo(x + 14, size / 2);
    ctx.lineTo(x - 14, size - 24);
    ctx.stroke();
  }
  return toTexture(canvas);
}

/** Smooth handcrafted stone-gray polymer-clay concrete pad texture. */
function concreteTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(71);
  const base = hex('#868c95');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const mottle = (periodicNoise(u, v, 7, 2.3) - 0.5) * 14;
      const grain = (rng() - 0.5) * 8;
      const i = (y * size + x) * 4;
      d[i] = Math.max(0, Math.min(255, base[0] + mottle + grain));
      d[i + 1] = Math.max(0, Math.min(255, base[1] + mottle + grain));
      d[i + 2] = Math.max(0, Math.min(255, base[2] + (mottle + grain) * 1.03));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // ultra-soft clay slab score lines
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = '#686d76';
  ctx.lineWidth = 3;
  for (let i = 0; i <= size; i += size / 2) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeat: [3, 2] });
}

/** Smooth satin silver-gray clay texture for the barn and biochar reactor. */
function satinSilverTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(89);
  const base = hex('#b7bdc8');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n = (periodicNoise(u, v, 6, 3.7) - 0.5) * 12;
      const fine = (rng() - 0.5) * 5;
      const delta = n + fine;
      const i = (y * size + x) * 4;
      d[i] = Math.max(0, Math.min(255, base[0] + delta));
      d[i + 1] = Math.max(0, Math.min(255, base[1] + delta));
      d[i + 2] = Math.max(0, Math.min(255, base[2] + delta * 1.04));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(canvas, { repeat: [2, 2] });
}

/** Seamless cool slate-gray studio sweep backdrop vignette. */
function studioBackdropTexture() {
  const w = 1024;
  const h = 1024;
  const { canvas, ctx } = makeCanvas(w, h);
  const g = ctx.createRadialGradient(w * 0.5, h * 0.44, w * 0.05, w * 0.5, h * 0.5, w * 0.72);
  g.addColorStop(0, '#7d838f');
  g.addColorStop(0.45, '#727884');
  g.addColorStop(0.82, '#686e7a');
  g.addColorStop(1, '#5e6470');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  return toTexture(canvas, { clamp: true });
}

/** Soft rounded-square ambient contact shadow decal under the clay island block. */
function slabShadowTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.filter = 'blur(34px)';
  ctx.fillStyle = 'rgba(20, 24, 34, 0.48)';
  const m = 88;
  const r = 40;
  ctx.beginPath();
  ctx.roundRect(m, m, size - m * 2, size - m * 2, r);
  ctx.fill();
  ctx.restore();
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowTexture() {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.32)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return toTexture(canvas, { clamp: true });
}

export function createTextures() {
  return {
    clayBump: clayBumpTexture(),
    clayRoughMatte: clayRoughnessTexture(200, 236),
    clayRoughSatin: clayRoughnessTexture(152, 192),
    grass: grassTexture(),
    soil: soilTexture(),
    strata: strataTexture(),
    straw: strawTexture(),
    strawEnd: strawEndTexture(),
    fabric: fabricTexture(),
    belt: beltTexture(),
    concrete: concreteTexture(),
    satinSilver: satinSilverTexture(),
    backdrop: studioBackdropTexture(),
    slabShadow: slabShadowTexture(),
    glow: glowTexture(),
  };
}
