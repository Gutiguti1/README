import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- random + noise ---------- */

export function makeRng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const range = (rng, a, b) => a + (b - a) * rng();
export const pick = (rng, list) => list[Math.floor(rng() * list.length) % list.length];
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function hash(n) {
  const s = Math.sin(n) * 43758.5453123;
  return s - Math.floor(s);
}

export function noise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const n = ix + iy * 57 + iz * 113;
  const a = lerp(hash(n), hash(n + 1), ux);
  const b = lerp(hash(n + 57), hash(n + 58), ux);
  const c = lerp(hash(n + 113), hash(n + 114), ux);
  const d = lerp(hash(n + 170), hash(n + 171), ux);
  return lerp(lerp(a, b, uy), lerp(c, d, uy), uz);
}

export function fbm3(x, y, z, octaves = 4) {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3(x * freq, y * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

/* ---------- geometry helpers ---------- */

const v3 = (p) => (p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2]));

/** Bake a transform into a geometry. Rotation is XYZ euler in radians. */
export function place(geometry, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  const scale = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(s[0], s[1], s[2]);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2]));
  geometry.applyMatrix4(new THREE.Matrix4().compose(v3(p), q, scale));
  return geometry;
}

/** Set vertex colors: one flat color, or a bottom-to-top gradient when `top` is given. */
export function paint(geometry, bottom, top) {
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c1 = new THREE.Color(bottom);
  const c2 = top !== undefined ? new THREE.Color(top) : null;
  let min = Infinity;
  let max = -Infinity;
  if (c2) {
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < min) min = y;
      if (y > max) max = y;
    }
  }
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    if (c2) c.copy(c1).lerp(c2, (pos.getY(i) - min) / (max - min || 1));
    else c.copy(c1);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** Break up even vertex color with soft noise so clay foliage feels hand-blended. */
export function dapple(geometry, amount = 0.22, freq = 2.2, seed = 0) {
  const pos = geometry.attributes.position;
  const col = geometry.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    const n = fbm3(pos.getX(i) * freq + seed * 5.1, pos.getY(i) * freq, pos.getZ(i) * freq - seed * 3.7, 3);
    const k = 1 + (n - 0.5) * 2 * amount;
    col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
  }
  return geometry;
}

/** Merge geometries into one, normalizing them to position/normal/uv/color first. */
export function fuse(geometries) {
  const keep = ['position', 'normal', 'uv', 'color'];
  const list = geometries.map((g) => {
    const out = g.index ? g.toNonIndexed() : g;
    const count = out.attributes.position.count;
    if (!out.attributes.normal) out.computeVertexNormals();
    if (!out.attributes.uv) {
      out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (!out.attributes.color) {
      out.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
    }
    for (const name of Object.keys(out.attributes)) {
      if (!keep.includes(name)) out.deleteAttribute(name);
    }
    out.morphAttributes = {};
    return out;
  });
  return mergeGeometries(list, false);
}

/** Surface point of a noisy organic clay blob in a given (unit) direction. */
export function blobPoint(dir, o = {}) {
  const { radius = 1, amp = 0.14, freq = 1.5, seed = 0, squash = [1, 1, 1] } = o;
  const n = fbm3(
    dir.x * radius * freq + seed * 13.13,
    dir.y * radius * freq + seed * 7.71,
    dir.z * radius * freq + seed * 3.37
  );
  const r = radius * (1 + (n - 0.5) * 2 * amp);
  return new THREE.Vector3(dir.x * r * squash[0], dir.y * r * squash[1], dir.z * r * squash[2]);
}

/** Smooth organic clay lump: a subdivided sphere softly displaced by noise with smooth normals. */
export function blob(o = {}) {
  const { radius = 1, detail = 3 } = o;
  let g = new THREE.IcosahedronGeometry(radius, detail);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-4);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const p = blobPoint(v, o);
    pos.setXYZ(i, p.x, p.y, p.z);
    uvs[i * 2] = 0.5 + Math.atan2(v.z, v.x) / (Math.PI * 2);
    uvs[i * 2 + 1] = 0.5 - Math.asin(clamp(v.y, -1, 1)) / Math.PI;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

/** Rounded 2D rectangle Shape centered on (0, 0) for extruded clay slabs and pads. */
export function roundedRectShape(width, depth, radius) {
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(radius, hw - 0.01, hd - 0.01);
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hd);
  s.lineTo(hw - r, -hd);
  s.absarc(hw - r, -hd + r, r, -Math.PI / 2, 0, false);
  s.lineTo(hw, hd - r);
  s.absarc(hw - r, hd - r, r, 0, Math.PI / 2, false);
  s.lineTo(-hw + r, hd);
  s.absarc(-hw + r, hd - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-hw, -hd + r);
  s.absarc(-hw + r, -hd + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** Planar top-down / tri-scaled UVs in world-like units so clay grain tiles evenly without stretching. */
export function boxProjectUVs(geometry, scale = 0.14) {
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = x * scale;
      uvs[i * 2 + 1] = z * scale;
    } else if (nx >= nz) {
      uvs[i * 2] = z * scale;
      uvs[i * 2 + 1] = y * scale;
    } else {
      uvs[i * 2] = x * scale;
      uvs[i * 2 + 1] = y * scale;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geometry;
}

/** Smooth rounded capsule rod running from point a to point b. */
export function clayRod(a, b, radius = 0.06, radialSegments = 12) {
  const A = v3(a);
  const B = v3(b);
  const len = Math.max(0.01, A.distanceTo(B) - radius * 2);
  const g = new THREE.CapsuleGeometry(radius, len, 5, radialSegments);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    B.clone().sub(A).normalize()
  );
  g.applyMatrix4(
    new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1))
  );
  return g;
}

/** Box running from point a to point b. */
export function beam(a, b, width = 0.1, depth = width) {
  const A = v3(a);
  const B = v3(b);
  const g = new THREE.BoxGeometry(width, A.distanceTo(B), depth);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    B.clone().sub(A).normalize()
  );
  g.applyMatrix4(
    new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1))
  );
  return g;
}

/** Cylinder running from point a to point b. */
export function rod(a, b, radius = 0.05, segments = 14, radiusB = radius) {
  const A = v3(a);
  const B = v3(b);
  const g = new THREE.CylinderGeometry(radiusB, radius, A.distanceTo(B), segments);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    B.clone().sub(A).normalize()
  );
  g.applyMatrix4(
    new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1))
  );
  return g;
}

export function mesh(geometry, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

/** Fill an InstancedMesh from a list of { p, q, s, color } entries. */
export function instanced(geometry, material, items, { cast = true, receive = true } = {}) {
  const im = new THREE.InstancedMesh(geometry, material, items.length);
  const m = new THREE.Matrix4();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  items.forEach((it, i) => {
    if (typeof it.s === 'number') s.set(it.s, it.s, it.s);
    else s.copy(it.s);
    m.compose(it.p, it.q, s);
    im.setMatrixAt(i, m);
    if (it.color !== undefined) im.setColorAt(i, c.set(it.color).multiplyScalar(it.tint ?? 1));
  });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.castShadow = cast;
  im.receiveShadow = receive;
  im.computeBoundingSphere();
  return im;
}

export function randomQuat(rng) {
  return new THREE.Quaternion().setFromEuler(
    new THREE.Euler(rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2)
  );
}

export const yaw = (angle) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);

/* ---------- wind ---------- */

export const wind = { uTime: { value: 0 } };

/** Subtle miniature clay-plant sway with height, phased per instance. */
export function addWind(material, strength = 0.004) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime;
    shader.vertexShader =
      'uniform float uTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float windPhase = instanceMatrix[3][0] * 0.45 + instanceMatrix[3][2] * 0.31;
        #else
          float windPhase = 0.0;
        #endif
        float windAmt = (sin(uTime * 1.15 + windPhase) + 0.45 * sin(uTime * 2.4 + windPhase * 1.7))
          * ${strength.toFixed(4)} * transformed.y * transformed.y;
        transformed.x += windAmt;
        transformed.z += windAmt * 0.6;`
      );
  };
  material.customProgramCacheKey = () => `clay-wind-${strength}`;
  return material;
}
