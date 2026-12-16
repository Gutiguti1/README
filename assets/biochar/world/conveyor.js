import * as THREE from 'three';
import { makeRng, range, pick, beam, mesh, fuse, randomQuat } from '../util.js';
import { chunkGeometry } from './props.js';

/**
 * Belt conveyor between two world points, with trestle legs and material riding the belt.
 * Lumps travel from `from` to `to`, then drop off the end and vanish into whatever is below.
 */
export function makeConveyor({
  from,
  to,
  width = 1.1,
  mats,
  legs = [0.3, 0.62, 0.9],
  ground = 0,
  speed = 1.5,
  drop = 0.8,
  lumps = { count: 60, colors: ['#a8732c'], size: [0.1, 0.2] },
  seed = 1,
}) {
  const group = new THREE.Group();
  const A = new THREE.Vector3(...from);
  const B = new THREE.Vector3(...to);
  const length = A.distanceTo(B);

  const xAxis = B.clone().sub(A).normalize();
  const zAxis = new THREE.Vector3().crossVectors(xAxis, new THREE.Vector3(0, 1, 0)).normalize();
  const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
  const forward = new THREE.Vector3(xAxis.x, 0, xAxis.z).normalize();

  // belt + frame, built along local +x then rotated into place
  const tilted = new THREE.Group();
  tilted.position.copy(A);
  tilted.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
  group.add(tilted);

  const beltMap = mats.tex.belt.clone();
  beltMap.needsUpdate = true;
  beltMap.repeat.set(length / 0.9, 1);
  const belt = mesh(
    new THREE.BoxGeometry(length, 0.05, width),
    new THREE.MeshStandardMaterial({ map: beltMap, roughness: 0.9 })
  );
  belt.position.set(length / 2, 0, 0);
  tilted.add(belt);

  const rail = width / 2 + 0.06;
  const frameParts = [
    beam([-0.2, -0.04, rail], [length + 0.2, -0.04, rail], 0.26, 0.07),
    beam([-0.2, -0.04, -rail], [length + 0.2, -0.04, -rail], 0.26, 0.07),
  ];
  for (let x = 0.6; x < length; x += 1.3) {
    frameParts.push(beam([x, -0.14, -rail], [x, -0.14, rail], 0.06, 0.08));
  }
  tilted.add(mesh(fuse(frameParts), mats.frame));

  const drums = [];
  for (const x of [0, length]) {
    const drum = new THREE.CylinderGeometry(0.14, 0.14, width + 0.02, 20);
    drum.rotateX(Math.PI / 2);
    drum.translate(x, -0.1, 0);
    drums.push(drum);
  }
  tilted.add(mesh(fuse(drums), mats.steelDark));

  // trestle legs stay vertical, so they are built in world space
  const legParts = [];
  for (const f of legs) {
    const top = A.clone().lerp(B, f).addScaledVector(yAxis, -0.16);
    const reach = rail + 0.02;
    const splay = rail + 0.34;
    const tl = top.clone().addScaledVector(zAxis, reach);
    const tr = top.clone().addScaledVector(zAxis, -reach);
    const bl = top.clone().addScaledVector(zAxis, splay).setY(ground);
    const br = top.clone().addScaledVector(zAxis, -splay).setY(ground);
    legParts.push(beam(tl, bl, 0.09), beam(tr, br, 0.09));
    const h = top.y - ground;
    if (h > 1) {
      const ml = tl.clone().lerp(bl, 0.5);
      const mr = tr.clone().lerp(br, 0.5);
      legParts.push(beam(ml, mr, 0.06), beam(tl, mr, 0.045), beam(tr, ml, 0.045));
    }
    legParts.push(beam(tl, tr, 0.07));
  }
  if (legParts.length) group.add(mesh(fuse(legParts), mats.frame));

  // material on the belt
  const rng = makeRng(seed * 31 + 3);
  const count = lumps.count;
  const lumpMesh = new THREE.InstancedMesh(chunkGeometry(seed + 2), mats.pieces, count);
  lumpMesh.castShadow = true;
  lumpMesh.receiveShadow = true;
  lumpMesh.frustumCulled = false;
  const fall = 1.3; // extra path length spent falling
  const cycle = length + fall;
  const data = [];
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const size = range(rng, lumps.size[0], lumps.size[1]);
    data.push({
      offset: (i / count) * cycle + range(rng, -0.1, 0.1),
      side: range(rng, -1, 1) * width * 0.3,
      size,
      q: randomQuat(rng),
      spin: new THREE.Vector3(range(rng, -1, 1), range(rng, -1, 1), range(rng, -1, 1)).normalize(),
      rate: range(rng, 3, 8),
    });
    lumpMesh.setColorAt(i, color.set(pick(rng, lumps.colors)).multiplyScalar(range(rng, 0.8, 1.15)));
  }
  lumpMesh.instanceColor.needsUpdate = true;
  group.add(lumpMesh);

  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const dq = new THREE.Quaternion();
  const s = new THREE.Vector3();

  function update(dt, time) {
    beltMap.offset.x = -((time * speed) / 0.9) % 1;
    for (let i = 0; i < count; i++) {
      const d = data[i];
      const along = (((d.offset + time * speed) % cycle) + cycle) % cycle;
      let scale = d.size;
      q.copy(d.q);
      if (along <= length) {
        p.copy(A)
          .addScaledVector(xAxis, along)
          .addScaledVector(yAxis, 0.03 + d.size * 0.55)
          .addScaledVector(zAxis, d.side);
        scale *= Math.min(1, along / 0.4); // grow in at the start
      } else {
        const t = (along - length) / fall;
        p.copy(B)
          .addScaledVector(yAxis, 0.03 + d.size * 0.55)
          .addScaledVector(zAxis, d.side)
          .addScaledVector(forward, t * 0.6);
        p.y -= t * t * drop;
        dq.setFromAxisAngle(d.spin, t * d.rate);
        q.premultiply(dq);
        scale *= 1 - Math.max(0, (t - 0.8) / 0.2);
      }
      s.setScalar(Math.max(scale, 0.0001));
      m.compose(p, q, s);
      lumpMesh.setMatrixAt(i, m);
    }
    lumpMesh.instanceMatrix.needsUpdate = true;
  }
  update(0, 0);

  return { group, update };
}
