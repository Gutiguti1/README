import * as THREE from 'three';
import { makeRng, range, fuse, paint, place, dapple, roundedRectShape, boxProjectUVs, mesh } from '../util.js?v=20261216b';

/**
 * Tactile polymer-clay tree:
 * Sturdy rounded tapered brown trunk + bumpy clustered multi-sphere matte green clay crown.
 */
export function clayTreeGeometry(seed = 1) {
  const rng = makeRng(seed);
  const parts = [];

  // Sturdy smooth rounded trunk with a softly flared root base
  const trunkH = range(rng, 1.15, 1.48);
  const trunk = new THREE.CylinderGeometry(0.18, 0.28, trunkH + 0.45, 14, 1);
  paint(trunk, '#5d3d26', '#7b5538');
  parts.push(place(trunk, { p: [0, (trunkH + 0.45) / 2 - 0.06, 0] }));

  // Soft root flare collar
  const root = new THREE.SphereGeometry(0.32, 14, 10);
  root.scale(1.1, 0.45, 1.1);
  paint(root, '#5a3b24', '#6d4a2f');
  parts.push(place(root, { p: [0, 0.04, 0] }));

  // Bumpy multi-sphere clay crown (broad rounded ovoid tapering gently at top)
  const baseY = trunkH + 0.52;
  const crownScale = range(rng, 0.92, 1.14);

  const addBall = (x, y, z, r, shadeBias = 0) => {
    const g = new THREE.SphereGeometry(r, 14, 11);
    const low = new THREE.Color('#2f591d').offsetHSL(0, 0, shadeBias * 0.045);
    const high = new THREE.Color('#5d8c32').offsetHSL(range(rng, -0.015, 0.015), 0, shadeBias * 0.06);
    paint(g, low, high);
    dapple(g, 0.12, 2.2 / Math.max(0.3, r), seed + x * 3 + z * 5);
    parts.push(place(g, { p: [x * crownScale, baseY + y * crownScale, z * crownScale] }));
  };

  // Solid inner core so there are never hollow gaps between bumps
  addBall(0, 0.65, 0, 0.82 * crownScale, 0.0);

  // Lower ring of plump clay foliage bumps (6 spheres)
  const lowerN = 6;
  const phase0 = rng() * Math.PI * 2;
  for (let i = 0; i < lowerN; i++) {
    const a = phase0 + (i / lowerN) * Math.PI * 2 + range(rng, -0.18, 0.18);
    const rad = range(rng, 0.56, 0.72);
    const dist = range(rng, 0.58, 0.72);
    addBall(Math.cos(a) * dist, range(rng, 0.08, 0.3), Math.sin(a) * dist, rad * crownScale, -0.25);
  }

  // Middle ring of plump clay bumps (6 spheres, offset in angle)
  const midN = 6;
  const phase1 = phase0 + Math.PI / midN;
  for (let i = 0; i < midN; i++) {
    const a = phase1 + (i / midN) * Math.PI * 2 + range(rng, -0.2, 0.2);
    const rad = range(rng, 0.48, 0.64);
    const dist = range(rng, 0.44, 0.58);
    addBall(Math.cos(a) * dist, range(rng, 0.68, 0.98), Math.sin(a) * dist, rad * crownScale, 0.15);
  }

  // Upper crown cluster (3 bumps + rounded top puff)
  for (let i = 0; i < 3; i++) {
    const a = phase0 + (i / 3) * Math.PI * 2 + range(rng, -0.25, 0.25);
    const rad = range(rng, 0.42, 0.54);
    const dist = range(rng, 0.24, 0.34);
    addBall(Math.cos(a) * dist, range(rng, 1.24, 1.44), Math.sin(a) * dist, rad * crownScale, 0.35);
  }
  addBall(0, 1.62, 0, range(rng, 0.48, 0.58) * crownScale, 0.45);

  return fuse(parts);
}

/**
 * Plump sculpted clay leaf lobe (thick rounded capsule-teardrop curved outward)
 * so crops read as handcrafted clay miniatures rather than paper-thin polygons.
 */
function clayLeafLobe({ length = 0.62, radius = 0.075, pitch = 0.95, bend = 0.55, base = '#3e6e24', tip = '#72a33d' }) {
  const pts = [];
  const segs = 5;
  let x = 0;
  let y = 0;
  let a = pitch;
  const step = length / segs;
  for (let i = 0; i <= segs; i++) {
    pts.push(new THREE.Vector3(x, y, 0));
    x += Math.cos(a) * step;
    y += Math.sin(a) * step;
    a -= (bend / segs) * (0.6 + (i / segs) * 0.9);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, 6, radius, 6, false);
  // Gently flatten and taper toward the tip for a plump sculpted clay leaf
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const dist = Math.hypot(px, py);
    const t = Math.min(1, dist / Math.max(0.01, length));
    const taper = 0.55 + 0.65 * Math.sin(Math.PI * Math.pow(t, 0.72));
    pos.setZ(i, pz * (0.65 + 0.55 * taper));
  }
  g.computeVertexNormals();
  return paint(g, base, tip);
}

/** Bed 1 crop: leafy green clay corn/sorghum stalk with plump curved leaves and warm golden tip. */
export function clayCornGeometry(seed = 1) {
  const rng = makeRng(seed);
  const parts = [];
  const h = range(rng, 1.25, 1.58);

  const stalk = new THREE.CapsuleGeometry(0.068, h, 4, 8);
  paint(stalk, '#487628', '#7ba43e');
  parts.push(place(stalk, { p: [0, h / 2 + 0.04, 0] }));

  const leaves = 6;
  const phase = rng() * Math.PI * 2;
  for (let i = 0; i < leaves; i++) {
    const t = (i + 0.4) / leaves;
    const leaf = clayLeafLobe({
      length: range(rng, 0.56, 0.78) * (0.78 + 0.35 * Math.sin(Math.PI * t)),
      radius: range(rng, 0.052, 0.068),
      pitch: range(rng, 0.72, 1.05),
      bend: range(rng, 0.65, 1.15),
      base: '#3b6a22',
      tip: i >= leaves - 2 ? '#98b447' : '#6f9f3b',
    });
    parts.push(place(leaf, { p: [0, h * (0.18 + 0.68 * t), 0], r: [0, phase + i * 2.25 + range(rng, -0.25, 0.25), 0] }));
  }

  // Plump golden-olive clay tassel puff at top
  const tassel = new THREE.CapsuleGeometry(0.055, 0.22, 4, 7);
  paint(tassel, '#a99a3f', '#d5be5a');
  parts.push(place(tassel, { p: [0, h + 0.14, 0] }));

  return fuse(parts);
}

/** Bed 2 crop: dense taller olive-golden clay grass/grain clump (matching middle cropland bed). */
export function clayTallGrassGeometry(seed = 1) {
  const rng = makeRng(seed);
  const parts = [];
  const blades = 7;
  const phase = rng() * Math.PI * 2;
  for (let i = 0; i < blades; i++) {
    const a = phase + (i / blades) * Math.PI * 2 + range(rng, -0.2, 0.2);
    const blade = clayLeafLobe({
      length: range(rng, 1.15, 1.62),
      radius: range(rng, 0.045, 0.062),
      pitch: range(rng, 1.15, 1.42),
      bend: range(rng, 0.48, 0.82),
      base: '#4b6c26',
      tip: rng() > 0.35 ? '#9c9e47' : '#7b9339',
    });
    parts.push(place(blade, { p: [Math.cos(a) * 0.08, 0.02, Math.sin(a) * 0.08], r: [0, a, 0] }));
  }
  return fuse(parts);
}

/** Bed 3 & foreground crop: lush bushy green clay rosette plant (plump radial leaves). */
export function clayRosetteGeometry(seed = 1, { scale = 1.0, dark = false } = {}) {
  const rng = makeRng(seed);
  const parts = [];
  const baseCol = dark ? '#2f5d1e' : '#3a6c23';
  const midCol = dark ? '#4d822c' : '#5e9234';
  const tipCol = dark ? '#679b39' : '#78a842';

  // Outer ring of 6 plump spreading clay leaves
  const outer = 6;
  const phase = rng() * Math.PI * 2;
  for (let i = 0; i < outer; i++) {
    const a = phase + (i / outer) * Math.PI * 2 + range(rng, -0.22, 0.22);
    const leaf = clayLeafLobe({
      length: range(rng, 0.56, 0.74) * scale,
      radius: range(rng, 0.068, 0.088) * scale,
      pitch: range(rng, 0.62, 0.88),
      bend: range(rng, 0.6, 0.95),
      base: baseCol,
      tip: midCol,
    });
    parts.push(place(leaf, { p: [0, 0.05, 0], r: [0, a, 0] }));
  }

  // Inner upright ring of 4 lighter leaves
  const inner = 4;
  for (let i = 0; i < inner; i++) {
    const a = phase + 0.5 + (i / inner) * Math.PI * 2 + range(rng, -0.25, 0.25);
    const leaf = clayLeafLobe({
      length: range(rng, 0.38, 0.52) * scale,
      radius: range(rng, 0.056, 0.072) * scale,
      pitch: range(rng, 1.05, 1.3),
      bend: range(rng, 0.42, 0.68),
      base: midCol,
      tip: tipCol,
    });
    parts.push(place(leaf, { p: [0, 0.08, 0], r: [0, a, 0] }));
  }

  return fuse(parts);
}

/** Softly beveled rounded clay soil bed sitting neatly on the grass surface. */
export function buildSoilBed(rect, material, { height = 0.14, bevel = 0.12, cornerR = 0.45 } = {}) {
  const w = rect.x1 - rect.x0;
  const d = rect.z1 - rect.z0;
  const shape = roundedRectShape(w, d, cornerR);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, height),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 14,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -0.06, 0);
  g.computeVertexNormals();
  boxProjectUVs(g, 0.22);
  const m = mesh(g, material, { cast: false, receive: true });
  m.position.set((rect.x0 + rect.x1) / 2, 0, (rect.z0 + rect.z1) / 2);
  return m;
}
