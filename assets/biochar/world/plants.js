import * as THREE from 'three';
import { makeRng, range, fuse, paint, place, blob, dapple } from '../util.js';

/**
 * A single grass-type leaf: a creased ribbon that rises from the stem and droops.
 * Grows along +x from the origin; rotate it around y to aim it.
 */
export function leafGeometry({
  length = 1,
  width = 0.12,
  pitch = 1.1,
  droop = 1.8,
  segments = 7,
  base = '#3a8a2b',
  tip = '#a4d455',
} = {}) {
  const pos = [];
  const col = [];
  const uv = [];
  const idx = [];
  const cBase = new THREE.Color(base);
  const cTip = new THREE.Color(tip);
  const c = new THREE.Color();
  let x = 0;
  let y = 0;
  let angle = pitch;
  const step = length / segments;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const halfW = width * 0.5 * (0.35 * (1 - t) + Math.sin(Math.PI * Math.pow(t, 0.75)));
    const crease = halfW * 0.45;
    const px = Math.sin(angle);
    const py = -Math.cos(angle);
    pos.push(x, y, -halfW, x + px * crease, y + py * crease, 0, x, y, halfW);
    c.copy(cBase).lerp(cTip, t);
    col.push(c.r, c.g, c.b, c.r * 0.8, c.g * 0.8, c.b * 0.8, c.r, c.g, c.b);
    uv.push(t, 0, t, 0.5, t, 1);
    if (i < segments) {
      const a = i * 3;
      const b = a + 3;
      idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
    }
    x += Math.cos(angle) * step;
    y += Math.sin(angle) * step;
    angle -= (droop / segments) * (0.5 + t * 1.2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Mature corn: stalk, two ranks of leaves, golden tassel and an ear. */
export function cornGeometry(seed) {
  const rng = makeRng(seed);
  const parts = [];
  const height = range(rng, 2.05, 2.5);

  const stalk = paint(new THREE.CylinderGeometry(0.028, 0.055, height, 7, 1), '#7fa83f', '#a5c765');
  parts.push(place(stalk, { p: [0, height / 2, 0] }));

  const leaves = 8 + Math.floor(rng() * 3);
  const phase = rng() * Math.PI * 2;
  for (let i = 0; i < leaves; i++) {
    const t = (i + 0.5) / leaves;
    const leaf = leafGeometry({
      length: range(rng, 0.85, 1.25) * (0.7 + 0.55 * Math.sin(Math.PI * t)),
      width: range(rng, 0.12, 0.17),
      pitch: range(rng, 0.85, 1.25),
      droop: range(rng, 1.5, 2.4),
      base: '#2f8428',
      tip: i > leaves - 3 ? '#b9da5c' : '#8ccb4a',
    });
    parts.push(
      place(leaf, { p: [0, height * (0.1 + 0.8 * t), 0], r: [0, phase + i * Math.PI + range(rng, -0.4, 0.4), 0] })
    );
  }

  // tassel
  for (let k = 0; k < 7; k++) {
    const len = range(rng, 0.26, 0.4);
    const spike = paint(new THREE.CylinderGeometry(0.008, 0.016, len, 4, 1), '#c9a544', '#f0d679');
    spike.translate(0, len / 2, 0);
    const tilt = k === 0 ? 0 : range(rng, 0.35, 0.8);
    parts.push(place(spike, { p: [0, height - 0.02, 0], r: [0, (k / 6) * Math.PI * 2, tilt] }));
  }

  // ear with husk
  const ears = rng() < 0.75 ? 1 : 2;
  for (let e = 0; e < ears; e++) {
    const ear = paint(new THREE.CapsuleGeometry(0.06, 0.24, 3, 8), '#9fbf4f', '#e2d27a');
    ear.translate(0, 0.17, 0);
    parts.push(
      place(ear, {
        p: [0, height * (0.42 + e * 0.14), 0],
        r: [0, phase + 1.2 + e * 2.6, -0.55],
      })
    );
  }

  return fuse(parts);
}

/** Young crop plant for the freshly amended rows. */
export function sproutGeometry(seed) {
  const rng = makeRng(seed);
  const parts = [];
  const leaves = 5 + Math.floor(rng() * 2);
  for (let i = 0; i < leaves; i++) {
    const leaf = leafGeometry({
      length: range(rng, 0.42, 0.62),
      width: range(rng, 0.09, 0.12),
      pitch: range(rng, 1.0, 1.35),
      droop: range(rng, 1.3, 2.0),
      segments: 5,
      base: '#3f9a2c',
      tip: '#aee05c',
    });
    parts.push(place(leaf, { p: [0, 0.03, 0], r: [0, (i / leaves) * Math.PI * 2 + range(rng, -0.3, 0.3), 0] }));
  }
  return fuse(parts);
}

/** Round-crowned tree built from overlapping leafy lumps. */
export function treeGeometry(seed) {
  const rng = makeRng(seed);
  const parts = [];
  const trunkH = range(rng, 1.1, 1.5);
  const trunk = paint(new THREE.CylinderGeometry(0.1, 0.2, trunkH + 0.5, 9, 1), '#5a3d26', '#7a5636');
  parts.push(place(trunk, { p: [0, (trunkH + 0.5) / 2, 0] }));

  const R = range(rng, 1.0, 1.25);
  const crown = (radius, detail, x, y, z, s) => {
    const g = blob({ radius, detail, amp: 0.2, freq: 2.1 / radius, seed: s });
    paint(g, '#1c6426', '#63b541');
    dapple(g, 0.34, 3.2 / radius, s);
    parts.push(place(g, { p: [x, y, z] }));
  };
  crown(R, 3, 0, trunkH + R * 0.75, 0, seed);
  const lobes = 5 + Math.floor(rng() * 2);
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + rng();
    const r = R * range(rng, 0.5, 0.7);
    crown(
      r,
      2,
      Math.cos(a) * R * 0.62,
      trunkH + R * range(rng, 0.3, 1.0),
      Math.sin(a) * R * 0.62,
      seed + i + 1
    );
  }
  return fuse(parts);
}

export function bushGeometry(seed) {
  const g = blob({ radius: 0.55, detail: 3, amp: 0.22, freq: 3, seed, squash: [1.15, 0.8, 1.15] });
  paint(g, '#1f6a28', '#5fae3e');
  dapple(g, 0.3, 5, seed);
  return place(g, { p: [0, 0.3, 0] });
}

export function rockGeometry(seed) {
  const g = blob({ radius: 0.3, detail: 2, amp: 0.3, freq: 2.2, seed, squash: [1.2, 0.7, 1] });
  paint(g, '#6f6a63', '#a9a49b');
  return place(g, { p: [0, 0.08, 0] });
}
