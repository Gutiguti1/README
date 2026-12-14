import * as THREE from 'three';
import { CORN, HALF } from '../layout.js';
import { makeRng, range, mesh, instanced, yaw } from '../util.js';
import { cornGeometry, treeGeometry, bushGeometry } from './plants.js';

export function buildCropland(mats) {
  const group = new THREE.Group();
  const rng = makeRng(7);

  // tilled bed under the corn
  const w = CORN.x1 - CORN.x0;
  const d = CORN.z1 - CORN.z0;
  const bed = mesh(new THREE.BoxGeometry(w + 0.5, 0.14, d + 0.5), mats.soil, { cast: false });
  bed.position.set((CORN.x0 + CORN.x1) / 2, 0, (CORN.z0 + CORN.z1) / 2);
  group.add(bed);

  // corn, in rows, three plant shapes mixed
  const variants = [[], [], []];
  for (let x = CORN.x0 + 0.5; x <= CORN.x1 - 0.4; x += 0.86) {
    for (let z = CORN.z0 + 0.45; z <= CORN.z1 - 0.4; z += 0.52) {
      const shade = range(rng, 0.82, 1.12);
      variants[Math.floor(rng() * 3)].push({
        p: new THREE.Vector3(x + range(rng, -0.1, 0.1), 0.05, z + range(rng, -0.12, 0.12)),
        q: yaw(rng() * Math.PI * 2),
        s: new THREE.Vector3(1, range(rng, 0.88, 1.14), 1).multiplyScalar(range(rng, 0.9, 1.08)),
        color: new THREE.Color(shade, shade, shade * 0.96),
      });
    }
  }
  variants.forEach((items, i) => {
    group.add(instanced(cornGeometry(300 + i * 17), mats.foliage, items));
  });

  // an invisible block the size of the corn stand, used for clicking
  const proxy = new THREE.Mesh(
    new THREE.BoxGeometry(w, 2.3, d),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  proxy.position.set(bed.position.x, 1.15, bed.position.z);
  proxy.userData.pickProxy = true;
  group.add(proxy);

  // tree line along the outer edge of the field
  const treeGeos = [treeGeometry(51), treeGeometry(52), treeGeometry(53)];
  const edge = -(HALF - 1.45);
  let i = 0;
  for (let z = 1.6; z < HALF - 1; z += range(rng, 2.2, 2.7)) {
    const tree = mesh(treeGeos[i++ % 3], mats.matte);
    tree.position.set(edge + range(rng, -0.2, 0.25), 0, z);
    tree.rotation.y = rng() * Math.PI * 2;
    tree.scale.setScalar(range(rng, 0.85, 1.15));
    group.add(tree);
  }

  const bush = bushGeometry(9);
  for (const [x, z] of [
    [-17.9, 19.0],
    [-1.4, 18.9],
    [-1.3, 8.2],
  ]) {
    const b = mesh(bush, mats.matte);
    b.position.set(x, 0, z);
    b.rotation.y = rng() * 6;
    b.scale.setScalar(range(rng, 0.8, 1.2));
    group.add(b);
  }

  return { group };
}

/** Trees and shrubs that are scenery, not part of any stage. */
export function buildScenery(mats) {
  const group = new THREE.Group();
  const rng = makeRng(19);
  const treeGeos = [treeGeometry(61), treeGeometry(62), treeGeometry(63)];
  const spots = [
    // back-left edge, behind and beside the barn
    [-18.5, -17.6],
    [-18.4, -14.2],
    [-18.6, -10.8],
    [-18.3, -7.2],
    [-18.5, -3.4],
    // back-right edge
    [-15.4, -18.5],
    [-4.2, -18.3],
    [-1.2, -18.5],
    [1.8, -18.2],
    [18.3, -18.2],
    [18.5, -14.6],
    // behind the conveyor
    [0.8, -15.4],
    [-2.6, -15.6],
  ];
  spots.forEach(([x, z], i) => {
    const tree = mesh(treeGeos[i % 3], mats.matte);
    tree.position.set(x + range(rng, -0.25, 0.25), 0, z + range(rng, -0.25, 0.25));
    tree.rotation.y = rng() * Math.PI * 2;
    tree.scale.setScalar(range(rng, 0.8, 1.15));
    group.add(tree);
  });

  const bush = bushGeometry(13);
  for (const [x, z] of [
    [-16.2, -4.6],
    [-0.6, -17.2],
    [18.4, -1.6],
    [1.2, -2.2],
    [18.6, 1.2],
  ]) {
    const b = mesh(bush, mats.matte);
    b.position.set(x, 0, z);
    b.rotation.y = rng() * 6;
    b.scale.setScalar(range(rng, 0.75, 1.25));
    group.add(b);
  }
  return { group };
}
