import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeRng, range, pick, blob, blobPoint, beam, mesh, instanced, randomQuat, fuse } from '../util.js';

/**
 * A heap of loose material: a smooth mound with individual pieces scattered over it.
 * `pieces` = { geometry, count, colors, size: [min, max] }
 */
export function makePile({
  radius = 1.5,
  height = 0.8,
  seed = 1,
  moundMaterial,
  pieceMaterial,
  pieces,
  detail = 4,
  scatter = true, // spill a few pieces onto the ground around the heap
}) {
  const group = new THREE.Group();
  const shape = { radius, detail, amp: 0.16, freq: 1.3 / radius, seed, squash: [1, height / radius, 1] };
  group.add(mesh(blob(shape), moundMaterial));

  if (pieces) {
    const rng = makeRng(seed * 97 + 5);
    const items = [];
    const dir = new THREE.Vector3();
    for (let i = 0; i < pieces.count; i++) {
      const onGround = scatter && i > pieces.count * 0.86;
      let p;
      if (onGround) {
        const a = rng() * Math.PI * 2;
        const r = radius * range(rng, 0.95, 1.3);
        p = new THREE.Vector3(Math.cos(a) * r, 0.03, Math.sin(a) * r);
      } else {
        const y = Math.pow(rng(), 0.7) * 0.97 + 0.03;
        const a = rng() * Math.PI * 2;
        const s = Math.sqrt(1 - y * y);
        dir.set(Math.cos(a) * s, y, Math.sin(a) * s);
        p = blobPoint(dir, shape);
        p.y += 0.01;
      }
      items.push({
        p,
        q: randomQuat(rng),
        s: range(rng, pieces.size[0], pieces.size[1]),
        color: pick(rng, pieces.colors),
        tint: range(rng, 0.8, 1.15),
      });
    }
    group.add(instanced(pieces.geometry, pieceMaterial, items));
  }
  return group;
}

/** Irregular chunk used for biochar, biomass lumps and wood chips. */
export function chunkGeometry(seed = 1, squash = [1, 0.75, 0.85]) {
  return blob({ radius: 1, detail: 1, amp: 0.32, freq: 1.4, seed, squash });
}

export function chipGeometry() {
  return new THREE.BoxGeometry(1, 0.28, 0.55);
}

/** Round hay bale lying on its side, axis along x. */
export function makeBale(mats, radius = 0.95, width = 1.25) {
  const group = new THREE.Group();
  const g = new THREE.CylinderGeometry(radius, radius, width, 48, 1);
  g.rotateZ(Math.PI / 2);
  const bale = mesh(g, [mats.strawSide, mats.strawEnd, mats.strawEnd]);
  bale.position.y = radius - 0.03;
  group.add(bale);

  // net wrap bands
  const bands = [];
  for (const x of [-width * 0.3, 0, width * 0.3]) {
    const t = new THREE.TorusGeometry(radius + 0.004, 0.012, 6, 48);
    t.rotateY(Math.PI / 2);
    t.translate(x, radius - 0.03, 0);
    bands.push(t);
  }
  group.add(mesh(fuse(bands), mats.cream, { cast: false }));
  return group;
}

/** White bulk bag filled with biochar. */
export function makeSack(mats, seed = 1) {
  const group = new THREE.Group();
  const size = 1.15;
  const g = new RoundedBoxGeometry(size, size, size, 6, 0.17);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const bulge = 1 + 0.07 * Math.sin((Math.PI * (y + size / 2)) / size);
    pos.setX(i, pos.getX(i) * bulge);
    pos.setZ(i, pos.getZ(i) * bulge);
  }
  g.computeVertexNormals();
  const bag = mesh(g, mats.fabric);
  bag.position.y = size / 2;
  group.add(bag);

  // lifting loops at the four corners
  const loops = [];
  for (const [sx, sz] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ]) {
    const loop = new THREE.TorusGeometry(0.15, 0.028, 6, 14, Math.PI);
    loop.rotateY(Math.atan2(sz, sx) + Math.PI / 2);
    loop.translate(sx * 0.42, size - 0.03, sz * 0.42);
    loops.push(loop);
  }
  group.add(mesh(fuse(loops), mats.cream));

  // char showing at the open top
  const fill = makePile({
    radius: 0.5,
    height: 0.2,
    seed: seed + 40,
    detail: 3,
    scatter: false,
    moundMaterial: mats.char,
    pieceMaterial: mats.pieces,
    pieces: { geometry: chunkGeometry(seed), count: 46, colors: ['#1b1a19', '#262422', '#121110'], size: [0.05, 0.1] },
  });
  fill.position.y = size - 0.06;
  group.add(fill);
  return group;
}

/** Small grey cabinet with a screen and buttons. */
export function makeCabinet(mats) {
  const group = new THREE.Group();
  const body = mesh(new RoundedBoxGeometry(0.8, 1.35, 0.42, 3, 0.04), mats.cabinet);
  body.position.y = 0.78;
  group.add(body);
  group.add(mesh(fuse([beam([-0.3, 0, 0], [-0.3, 0.12, 0], 0.08), beam([0.3, 0, 0], [0.3, 0.12, 0], 0.08)]), mats.steelDark));
  const screen = mesh(
    new THREE.BoxGeometry(0.46, 0.3, 0.02),
    new THREE.MeshStandardMaterial({ color: '#0f2b3a', emissive: '#2aa7c9', emissiveIntensity: 0.55, roughness: 0.3 }),
    { cast: false }
  );
  screen.position.set(0, 1.12, 0.215);
  group.add(screen);
  const buttons = [
    ['#39c26b', -0.18],
    ['#f2b91d', 0],
    ['#e2493b', 0.18],
  ];
  for (const [color, x] of buttons) {
    const b = new THREE.CylinderGeometry(0.045, 0.045, 0.04, 14);
    b.rotateX(Math.PI / 2);
    const button = mesh(b, new THREE.MeshStandardMaterial({ color, roughness: 0.4 }), { cast: false });
    button.position.set(x, 0.72, 0.225);
    group.add(button);
  }
  return group;
}
