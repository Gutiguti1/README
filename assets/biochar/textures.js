import * as THREE from 'three';
import { makeRng, range, pick, fbm3 } from './util.js?v=20261216b';

/* Procedural polymer-clay textures drawn to offscreen canvases (no external image downloads). */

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

/** Seamless tileable 2D periodic fbm for hand-sculpted polymer-clay micro-grain. */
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

/** Subtle matte polymer-clay bump map: gentle thumb undulations + fine matte mineral pores. */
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
      const macro = periodicNoise(u, v, 7, 1.3);
      const mid = periodicNoise(u, v, 21, 4.7);
      const pore = (rng() - 0.5) * 0.14;
      const val = Math.max(0, Math.min(255, Math.round((0.5 + (macro - 0.5) * 0.55 + (mid - 0.5) * 0.35 + pore) * 255)));
      const i = (y * size + x) * 4;
      d[i] = val;
      d[i + 1] = val;
      d[i + 2] = val;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // tiny soft sculpting dimples
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = range(rng, 2, 7);
    const shade = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
    ctx.fillStyle = shade;
    tiled(size, x, y, 8, (px, py) => {
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * range(rng, 0.5, 1), rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  return toTexture(canvas, { repeat: [3, 3], srgb: false });
}

/** Matching roughness variation texture so matte clay catches light with a soft velvety rolloff. */
function clayRoughnessTexture(minV = 192, maxV = 232) {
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

/** Plush velvety olive-meadow clay grass texture with soft mottled tonal patches. */
function clayGrassTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(31);
  const base = hex('#597d31');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const patch = periodicNoise(u, v, 6, 3.1) - 0.5;
      const micro = periodicNoise(u, v, 24, 9.2) - 0.5;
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

  // delicate soft grass-clay stippling
  const tones = ['#4b6d27', '#678c39', '#53752c', '#6e943f'];
  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = range(rng, 1.0, 2.8);
    ctx.fillStyle = pick(rng, tones);
    ctx.globalAlpha = range(rng, 0.12, 0.32);
    tiled(size, x, y, 4, (px, py) => {
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * 0.65, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeat: [1, 1] });
}

/** Warm terracotta-brown sculpted clay soil for the slab sides and plateau cliffs. */
function clayTerracottaTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(47);
  const base = hex('#7a4d32');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const band = Math.sin(v * Math.PI * 4 + periodicNoise(u, v, 5, 1.1) * 2.2) * 7;
      const mottle = (periodicNoise(u, v, 9, 5.4) - 0.5) * 24;
      const grain = (rng() - 0.5) * 12;
      const delta = band + mottle + grain;
      const i = (y * size + x) * 4;
      d[i] = Math.max(0, Math.min(255, base[0] + delta));
      d[i + 1] = Math.max(0, Math.min(255, base[1] + delta * 0.72));
      d[i + 2] = Math.max(0, Math.min(255, base[2] + delta * 0.52));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // subtle warm earth flecks
  const tones = ['#6a4027', '#9c6a47', '#5c3620', '#a97754'];
  for (let i = 0; i < 1900; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = range(rng, 0.9, 3.2);
    ctx.fillStyle = pick(rng, tones);
    ctx.globalAlpha = range(rng, 0.16, 0.45);
    tiled(size, x, y, 4, (px, py) => {
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * range(rng, 0.5, 0.95), rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeat: [1, 1] });
}

/** Rich tilled brown clay soil for crop beds and foreground biochar beds. */
function claySoilTexture(baseHex = '#5d3e2a', seed = 59) {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(seed);
  const base = hex(baseHex);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const mottle = (periodicNoise(u, v, 10, seed * 0.1) - 0.5) * 20;
      const grain = (rng() - 0.5) * 14;
      const i = (y * size + x) * 4;
      d[i] = Math.max(0, Math.min(255, base[0] + mottle + grain));
      d[i + 1] = Math.max(0, Math.min(255, base[1] + (mottle + grain) * 0.8));
      d[i + 2] = Math.max(0, Math.min(255, base[2] + (mottle + grain) * 0.65));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = range(rng, 1.0, 3.6);
    ctx.fillStyle = rng() > 0.5 ? 'rgba(30,18,10,0.28)' : 'rgba(155,112,78,0.22)';
    tiled(size, x, y, 5, (px, py) => {
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * range(rng, 0.55, 1), rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  return toTexture(canvas, { repeat: [2, 2] });
}

/** Warm sandy-tan clay dirt path texture. */
function clayPathTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(73);
  const base = hex('#b6916b');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const mottle = (periodicNoise(u, v, 8, 6.2) - 0.5) * 16;
      const grain = (rng() - 0.5) * 9;
      const i = (y * size + x) * 4;
      d[i] = Math.max(0, Math.min(255, base[0] + mottle + grain));
      d[i + 1] = Math.max(0, Math.min(255, base[1] + (mottle + grain) * 0.88));
      d[i + 2] = Math.max(0, Math.min(255, base[2] + (mottle + grain) * 0.72));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(canvas, { repeat: [2, 2] });
}

/** Sculpted polymer-clay straw bale side: warm golden ochre with soft parallel straw grooves. */
function strawSideTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(41);
  ctx.fillStyle = '#cfa048';
  ctx.fillRect(0, 0, size, size);
  const tones = ['#e0b65e', '#ba8a35', '#e8c474', '#a87b2d', '#d7aa52'];
  ctx.lineCap = 'round';
  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = range(rng, 24, 84);
    ctx.strokeStyle = pick(rng, tones);
    ctx.globalAlpha = range(rng, 0.35, 0.82);
    ctx.lineWidth = range(rng, 1.4, 3.2);
    const tilt = range(rng, -3, 3);
    tiled(size, x, y, 88, (px, py) => {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + len, py + tilt);
      ctx.stroke();
    });
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeat: [2, 1] });
}

/** Sculpted clay straw bale circular end: warm coiled spiral rings. */
function strawEndTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(43);
  ctx.fillStyle = '#cfa048';
  ctx.fillRect(0, 0, size, size);
  const c = size / 2;

  // prominent sculpted concentric spiral groove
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
  for (let i = 0; i < 1400; i++) {
    const r = Math.sqrt(rng()) * c * 1.05;
    const a = rng() * Math.PI * 2;
    ctx.strokeStyle = pick(rng, tones);
    ctx.globalAlpha = range(rng, 0.3, 0.78);
    ctx.lineWidth = range(rng, 1.3, 2.8);
    ctx.beginPath();
    ctx.arc(c, c, r, a, a + range(rng, 0.12, 0.55));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas);
}

/** Smooth satin silver-gray clay texture with ultra-subtle hand-burnished sheen variation. */
function satinSilverTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(89);
  const base = hex('#b3b9c4');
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

/** Warm glowing ember firebox texture for the reactor window. */
function emberTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size);
  const g = ctx.createRadialGradient(size * 0.5, size * 0.58, 8, size * 0.5, size * 0.5, size * 0.62);
  g.addColorStop(0, '#fff2b0');
  g.addColorStop(0.28, '#ffc145');
  g.addColorStop(0.62, '#f57c18');
  g.addColorStop(1, '#8c2808');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return toTexture(canvas, { clamp: true });
}

/** Seamless cool slate-gray studio backdrop vignette matching the reference sweep. */
function studioBackdropTexture() {
  const w = 1024;
  const h = 1024;
  const { canvas, ctx } = makeCanvas(w, h);
  const g = ctx.createRadialGradient(w * 0.5, h * 0.44, w * 0.05, w * 0.5, h * 0.5, w * 0.72);
  g.addColorStop(0, '#7c828e');
  g.addColorStop(0.45, '#727884');
  g.addColorStop(0.82, '#686e7a');
  g.addColorStop(1, '#5e6470');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  return toTexture(canvas, { clamp: true });
}

/** Soft rounded-square ambient contact shadow decal placed directly beneath the clay slab. */
function slabShadowTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.filter = 'blur(34px)';
  ctx.fillStyle = 'rgba(20, 24, 34, 0.46)';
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

/** Soft radial glow sprite for subtle firebox halo. */
function glowTexture() {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,235,175,0.95)');
  g.addColorStop(0.3, 'rgba(255,160,55,0.65)');
  g.addColorStop(0.65, 'rgba(255,105,20,0.2)');
  g.addColorStop(1, 'rgba(255,80,10,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return toTexture(canvas, { clamp: true });
}

export function createTextures() {
  return {
    clayBump: clayBumpTexture(),
    clayRoughMatte: clayRoughnessTexture(196, 232),
    clayRoughSatin: clayRoughnessTexture(96, 132),
    grass: clayGrassTexture(),
    terracotta: clayTerracottaTexture(),
    soil: claySoilTexture('#5d3e2a', 59),
    soilDark: claySoilTexture('#473326', 67),
    path: clayPathTexture(),
    strawSide: strawSideTexture(),
    strawEnd: strawEndTexture(),
    satinSilver: satinSilverTexture(),
    ember: emberTexture(),
    backdrop: studioBackdropTexture(),
    slabShadow: slabShadowTexture(),
    glow: glowTexture(),
  };
}
