import * as THREE from 'three';
import { makeRng, range, pick, blob, mesh, instanced, randomQuat, fuse, clayRod } from '../util.js?v=20261216b';

/**
 * Smooth rounded polymer-clay charcoal nugget (never sharp low-poly!).
 * Used for the reactor chute, reactor mound, and foreground soil mounds.
 */
export function nuggetGeometry(seed = 1, squash = [1.05, 0.82, 0.94]) {
  return blob({ radius: 1, detail: 2, amp: 0.18, freq: 1.5, seed, squash });
}

/**
 * Plump handcrafted clay round straw bale lying on its side, axis along +x
 * (so circular coiled spiral ends face +x and -x).
 */
export function makeClayBale(mats, { radius = 0.72, length = 1.62 } = {}) {
  const group = new THREE.Group();
  const half = length / 2;
  const bevel = 0.11;

  // Rounded-shoulder cylindrical side using LatheGeometry so ends feel softly rolled in clay
  const sideProfile = [
    [radius - bevel, -half],
    [radius - bevel * 0.35, -half + bevel * 0.2],
    [radius, -half + bevel],
    [radius * 1.02, 0],
    [radius, half - bevel],
    [radius - bevel * 0.35, half - bevel * 0.2],
    [radius - bevel, half],
  ].map(([x, y]) => new THREE.Vector2(x, y));

  const sideGeo = new THREE.LatheGeometry(sideProfile, 36);
  sideGeo.rotateZ(-Math.PI / 2);
  const sideMesh = mesh(sideGeo, mats.strawSide);
  sideMesh.position.y = radius - 0.04;
  group.add(sideMesh);

  // Gently domed circular spiral ends
  const endGeo = new THREE.CircleGeometry(radius - bevel + 0.02, 36);
  const endPos = mesh(endGeo, mats.strawEnd);
  endPos.rotation.y = Math.PI / 2;
  endPos.position.set(half + 0.002, radius - 0.04, 0);
  group.add(endPos);

  const endNeg = mesh(endGeo.clone(), mats.strawEnd);
  endNeg.rotation.y = -Math.PI / 2;
  endNeg.position.set(-half - 0.002, radius - 0.04, 0);
  group.add(endNeg);

  // Subtle sculpted binding twine loops
  const bands = [];
  for (const x of [-length * 0.28, length * 0.28]) {
    const t = new THREE.TorusGeometry(radius + 0.012, 0.022, 8, 36);
    t.rotateY(Math.PI / 2);
    t.translate(x, radius - 0.04, 0);
    bands.push(t);
  }
  group.add(mesh(fuse(bands), mats.twine, { cast: false, receive: true }));

  return group;
}

/**
 * Mound of plump rounded matte dark charcoal clay nuggets.
 * Includes a sculpted core lump plus instanced smooth nuggets heaped over & around it.
 */
export function makeCharcoalMound(mats, {
  radius = 1.6,
  height = 0.85,
  count = 160,
  nuggetSize = [0.11, 0.21],
  scatter = 1.45,
  seed = 1,
} = {}) {
  const group = new THREE.Group();
  const rng = makeRng(seed * 73 + 11);
  const colors = ['#242423', '#2e2d2c', '#1e1e1d', '#383735', '#292827'];

  // Subtle recessed clay core so individual plump nuggets define the lumpy silhouette
  const core = mesh(
    blob({ radius: radius * 0.68, detail: 3, amp: 0.18, freq: 1.6, seed, squash: [1, (height * 0.76) / (radius * 0.68), 1] }),
    mats.charcoal
  );
  core.position.y = height * 0.14;
  group.add(core);

  const items = [];
  for (let i = 0; i < count; i++) {
    const stray = i > count * 0.72;
    let p;
    const s = range(rng, nuggetSize[0], nuggetSize[1]);
    if (stray) {
      const a = rng() * Math.PI * 2;
      const r = radius * range(rng, 0.85, scatter);
      p = new THREE.Vector3(Math.cos(a) * r, s * 0.55, Math.sin(a) * r);
    } else {
      const u = Math.pow(rng(), 0.72);
      const r = radius * 0.94 * u;
      const a = rng() * Math.PI * 2;
      const yMax = height * Math.cos(u * Math.PI * 0.48);
      p = new THREE.Vector3(
        Math.cos(a) * r,
        Math.max(s * 0.55, yMax * range(rng, 0.65, 1.06)),
        Math.sin(a) * r
      );
    }
    items.push({
      p,
      q: randomQuat(rng),
      s,
      color: pick(rng, colors),
      tint: range(rng, 0.88, 1.14),
    });
  }

  group.add(instanced(nuggetGeometry(seed + 5), mats.charPieces, items));
  return group;
}

/** Rustic low handcrafted polymer-clay post-and-rail wooden fence along a polyline. */
export function makeClayFence(mats, posts, { height = 0.78, postRadius = 0.08, railRadius = 0.048 } = {}) {
  const parts = [];
  for (let i = 0; i < posts.length; i++) {
    const [x, y, z] = posts[i];
    parts.push(clayRod([x, y - 0.06, z], [x, y + height, z], postRadius, 10));
    if (i > 0) {
      const [px, py, pz] = posts[i - 1];
      parts.push(clayRod([px, py + height * 0.72, pz], [x, y + height * 0.72, z], railRadius, 10));
      parts.push(clayRod([px, py + height * 0.36, pz], [x, y + height * 0.36, z], railRadius, 10));
    }
  }
  return mesh(fuse(parts), mats.wood);
}
