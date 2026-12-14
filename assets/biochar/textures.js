import * as THREE from 'three';
import { makeRng, range, pick } from './util.js';

/* Procedural textures drawn to canvases, so the project needs no image downloads. */

function makeCanvas(size, height = size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

function toTexture(canvas, { repeat = [1, 1], srgb = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const hex = (h) => {
  const c = parseInt(h.slice(1), 16);
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
};

/** Fill with per-pixel grain around a base colour. */
function grain(ctx, size, base, amount, rng) {
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const [r, g, b] = hex(base);
  for (let i = 0; i < size * size; i++) {
    const n = (rng() - 0.5) * amount;
    d[i * 4] = r + n;
    d[i * 4 + 1] = g + n;
    d[i * 4 + 2] = b + n;
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

/** Draw something at (x, y) and repeat it across the edges so the texture tiles. */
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

function grassTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(11);
  grain(ctx, size, '#4f9433', 12, rng);
  const greens = ['#44862c', '#5aa23a', '#66ad42', '#4a8d30', '#70b84a', '#3f7d29'];
  ctx.lineCap = 'round';
  for (let i = 0; i < 9000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = range(rng, 3, 9);
    const a = range(rng, -0.6, 0.6) - Math.PI / 2;
    ctx.strokeStyle = pick(rng, greens);
    ctx.globalAlpha = range(rng, 0.35, 0.9);
    ctx.lineWidth = range(rng, 0.8, 1.8);
    tiled(size, x, y, 10, (px, py) => {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
      ctx.stroke();
    });
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeat: [10, 10] });
}

function soilTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(23);
  grain(ctx, size, '#6b4a30', 26, rng);
  const tones = ['#4f3421', '#7c5838', '#5c3f29', '#8a6642', '#44301f'];
  for (let i = 0; i < 5200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = range(rng, 0.8, 3.4);
    ctx.fillStyle = pick(rng, tones);
    ctx.globalAlpha = range(rng, 0.3, 0.85);
    tiled(size, x, y, 5, (px, py) => {
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * range(rng, 0.5, 1), rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeat: [4, 4] });
}

/** Cut face of the island: stacked soil layers with stones. */
function strataTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(37);
  const bands = [
    [0.0, '#3a2a1c'],
    [0.07, '#4a3220'],
    [0.09, '#7a5230'],
    [0.26, '#8d5f36'],
    [0.29, '#6f4a2b'],
    [0.47, '#7b532f'],
    [0.5, '#99693b'],
    [0.68, '#8a5d34'],
    [0.71, '#63432a'],
    [0.88, '#573a25'],
    [1.0, '#3f2b1c'],
  ].map(([t, c]) => [t, hex(c)]);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const wave = Math.sin(u * 2) * 0.012 + Math.sin(u * 5 + 1.3) * 0.007 + Math.sin(u * 11 + 0.4) * 0.003;
      const v = Math.min(0.999, Math.max(0, y / size + wave));
      let k = 0;
      while (k < bands.length - 2 && v > bands[k + 1][0]) k++;
      const [t0, c0] = bands[k];
      const [t1, c1] = bands[k + 1];
      const f = (v - t0) / (t1 - t0);
      const n = (rng() - 0.5) * 22;
      const i = (y * size + x) * 4;
      d[i] = c0[0] + (c1[0] - c0[0]) * f + n;
      d[i + 1] = c0[1] + (c1[1] - c0[1]) * f + n;
      d[i + 2] = c0[2] + (c1[2] - c0[2]) * f + n;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const stones = ['#b79a78', '#a58a69', '#c9b08c', '#8c7458', '#5a4130'];
  for (let i = 0; i < 520; i++) {
    const x = rng() * size;
    const y = range(rng, 0.1, 1) * size;
    const r = range(rng, 1.5, 7);
    ctx.fillStyle = pick(rng, stones);
    ctx.globalAlpha = range(rng, 0.45, 0.95);
    tiled(size, x, y, 8, (px, py) => {
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * range(rng, 0.45, 0.8), range(rng, -0.3, 0.3), 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeat: [5, 1] });
}

function strawTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(41);
  grain(ctx, size, '#d6ad4c', 20, rng);
  const tones = ['#e8c869', '#c29436', '#f0d98a', '#b0852f', '#dcb857', '#9a7228'];
  for (let i = 0; i < 4200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = range(rng, 18, 70);
    ctx.strokeStyle = pick(rng, tones);
    ctx.globalAlpha = range(rng, 0.35, 0.9);
    ctx.lineWidth = range(rng, 0.8, 2.2);
    const tilt = range(rng, -4, 4);
    tiled(size, x, y, 72, (px, py) => {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + len, py + tilt);
      ctx.stroke();
    });
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeat: [3, 1] });
}

/** End of a round bale: straw wound in rings. */
function strawEndTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(43);
  grain(ctx, size, '#d2a947', 18, rng);
  const tones = ['#e8c869', '#b98c33', '#f0d98a', '#a67b2b', '#dcb857'];
  const c = size / 2;
  for (let i = 0; i < 2600; i++) {
    const r = Math.sqrt(rng()) * c * 1.42;
    const a = rng() * Math.PI * 2;
    ctx.strokeStyle = pick(rng, tones);
    ctx.globalAlpha = range(rng, 0.35, 0.9);
    ctx.lineWidth = range(rng, 0.8, 2.4);
    ctx.beginPath();
    ctx.arc(c, c, r, a, a + range(rng, 0.08, 0.5));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas);
}

function fabricTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(53);
  grain(ctx, size, '#f1f0ea', 8, rng);
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#9a9890';
  for (let i = 0; i < size; i += 4) {
    ctx.fillRect(i, 0, 1, size);
    ctx.fillRect(0, i, size, 1);
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { repeat: [3, 3] });
}

function beltTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(61);
  grain(ctx, size, '#232527', 10, rng);
  ctx.strokeStyle = '#3a3d40';
  ctx.lineWidth = 7;
  for (let x = 16; x < size; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x - 14, 22);
    ctx.lineTo(x + 14, size / 2);
    ctx.lineTo(x - 14, size - 22);
    ctx.stroke();
  }
  return toTexture(canvas);
}

function concreteTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);
  const rng = makeRng(71);
  grain(ctx, size, '#a3a19b', 16, rng);
  const tones = ['#929089', '#b3b1aa', '#87857f', '#bcbab3'];
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = pick(rng, tones);
    ctx.globalAlpha = range(rng, 0.15, 0.5);
    ctx.beginPath();
    ctx.arc(rng() * size, rng() * size, range(rng, 0.8, 5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = '#787670';
  ctx.lineWidth = 2;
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

function glowTexture() {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createTextures() {
  return {
    grass: grassTexture(),
    soil: soilTexture(),
    strata: strataTexture(),
    straw: strawTexture(),
    strawEnd: strawEndTexture(),
    fabric: fabricTexture(),
    belt: beltTexture(),
    concrete: concreteTexture(),
    glow: glowTexture(),
  };
}
