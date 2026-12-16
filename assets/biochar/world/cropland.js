import * as THREE from 'three';
import { CROP_BEDS, PLATEAU_Y } from '../layout.js?v=20261216b';
import { makeRng, range, mesh, instanced, yaw } from '../util.js?v=20261216b';
import {
  clayTreeGeometry,
  clayCornGeometry,
  clayTallGrassGeometry,
  clayRosetteGeometry,
  buildSoilBed,
} from './plants.js?v=20261216b';

/** Build the 3 neatly planted cropland beds and outer-left clay tree row in (-x, +z). */
export function buildCropland(mats) {
  const group = new THREE.Group();
  const rng = makeRng(17);

  // Softly beveled clay tilled soil beds
  for (const bed of CROP_BEDS) {
    group.add(buildSoilBed(bed, mats.soil, { height: 0.14, bevel: 0.11, cornerR: 0.42 }));
  }

  // Bed 1 (outer-left): neat rows of leafy green clay corn/sorghum stalks
  {
    const bed = CROP_BEDS[0];
    const variants = [[], []];
    for (let x = bed.x0 + 0.65; x <= bed.x1 - 0.5; x += 0.92) {
      for (let z = bed.z0 + 0.55; z <= bed.z1 - 0.45; z += 0.85) {
        const shade = range(rng, 0.9, 1.1);
        variants[Math.floor(rng() * 2)].push({
          p: new THREE.Vector3(x + range(rng, -0.07, 0.07), 0.12, z + range(rng, -0.08, 0.08)),
          q: yaw(rng() * Math.PI * 2),
          s: new THREE.Vector3(1, range(rng, 0.88, 1.15), 1).multiplyScalar(range(rng, 0.92, 1.08)),
          color: new THREE.Color(shade, shade, shade * 0.96),
        });
      }
    }
    variants.forEach((items, i) => {
      group.add(instanced(clayCornGeometry(301 + i * 19), mats.cropClay, items));
    });
  }

  // Bed 2 (middle): dense taller olive-golden clay grass/grain stalks
  {
    const bed = CROP_BEDS[1];
    const variants = [[], []];
    for (let x = bed.x0 + 0.55; x <= bed.x1 - 0.45; x += 0.78) {
      for (let z = bed.z0 + 0.5; z <= bed.z1 - 0.45; z += 0.72) {
        const shade = range(rng, 0.88, 1.12);
        variants[Math.floor(rng() * 2)].push({
          p: new THREE.Vector3(x + range(rng, -0.08, 0.08), 0.12, z + range(rng, -0.08, 0.08)),
          q: yaw(rng() * Math.PI * 2),
          s: new THREE.Vector3(1, range(rng, 0.92, 1.18), 1).multiplyScalar(range(rng, 0.9, 1.1)),
          color: new THREE.Color(shade, shade * 0.99, shade * 0.94),
        });
      }
    }
    variants.forEach((items, i) => {
      group.add(instanced(clayTallGrassGeometry(401 + i * 23), mats.cropClay, items));
    });
  }

  // Bed 3 (inner-right): lush neatly planted rows of bushy green clay crop rosettes
  {
    const bed = CROP_BEDS[2];
    const variants = [[], []];
    for (let x = bed.x0 + 0.65; x <= bed.x1 - 0.55; x += 0.92) {
      for (let z = bed.z0 + 0.6; z <= bed.z1 - 0.5; z += 0.92) {
        const shade = range(rng, 0.9, 1.12);
        variants[Math.floor(rng() * 2)].push({
          p: new THREE.Vector3(x + range(rng, -0.06, 0.06), 0.12, z + range(rng, -0.06, 0.06)),
          q: yaw(rng() * Math.PI * 2),
          s: range(rng, 0.95, 1.16),
          color: new THREE.Color(shade, shade, shade),
        });
      }
    }
    variants.forEach((items, i) => {
      group.add(instanced(clayRosetteGeometry(501 + i * 29, { scale: 1.05 }), mats.cropClay, items));
    });
  }

  // Invisible picking proxy covering the cropland beds for effortless click selection
  const proxy = new THREE.Mesh(
    new THREE.BoxGeometry(16.2, 2.2, 16.8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  proxy.position.set(-8.9, 1.1, 9.6);
  group.add(proxy);

  // Outer-left tree row framing the cropland (6 plump bumpy clay trees along x = -18.2)
  const treeGeos = [clayTreeGeometry(51), clayTreeGeometry(52), clayTreeGeometry(53)];
  const leftTrees = [
    [-18.2, 16.5, 0.95],
    [-18.2, 13.5, 1.12],
    [-18.2, 10.4, 1.08],
    [-18.2, 7.2, 0.98],
    [-18.2, 4.1, 0.94],
    [-18.0, 1.2, 0.92],
  ];
  leftTrees.forEach(([x, z, s], i) => {
    const tree = mesh(treeGeos[i % 3], mats.treeClay);
    tree.position.set(x, 0, z);
    tree.rotation.y = rng() * Math.PI * 2;
    tree.scale.setScalar(s);
    group.add(tree);
  });

  return { group };
}

/** Bumpy polymer-clay trees distributed around the plateau rim, reactor orchard, and back-right edge. */
export function buildScenery(mats) {
  const group = new THREE.Group();
  const rng = makeRng(33);
  const treeGeos = [clayTreeGeometry(61), clayTreeGeometry(62), clayTreeGeometry(63), clayTreeGeometry(64)];

  const spots = [
    // Raised Processing plateau rim (behind & beside the barn, at y = PLATEAU_Y)
    [-15.6, PLATEAU_Y, -14.8, 0.92],
    [-16.2, PLATEAU_Y, -11.4, 0.88],
    [-15.8, PLATEAU_Y, -7.8, 0.85],
    [-10.2, PLATEAU_Y, -17.1, 0.94],
    [-7.1, PLATEAU_Y, -17.2, 0.98],
    [-4.1, PLATEAU_Y, -17.0, 0.9],
    [-1.4, PLATEAU_Y, -17.0, 0.86],

    // Charming clay tree grove between the winding dirt path and the Biochar reactor (+x, near center-right)
    [6.5, 0, -2.2, 0.72],
    [8.2, 0, -0.4, 0.76],
    [9.4, 0, -3.1, 0.74],
    [10.8, 0, -1.0, 0.78],
    [12.2, 0, 1.2, 0.76],
    [14.2, 0, 2.8, 0.78],
    [15.8, 0, 0.4, 0.74],
    [12.9, 0, -2.5, 0.72],

    // Back-right trees framing behind the Biochar reactor
    [8.5, 0, -16.8, 0.92],
    [13.4, 0, -16.5, 0.88],
    [16.8, 0, -15.6, 0.9],
    [18.1, 0, -11.8, 0.86],
    [18.2, 0, -8.5, 0.84],
  ];

  spots.forEach(([x, y, z, s], i) => {
    const tree = mesh(treeGeos[i % treeGeos.length], mats.treeClay);
    tree.position.set(x + range(rng, -0.15, 0.15), y, z + range(rng, -0.15, 0.15));
    tree.rotation.y = rng() * Math.PI * 2;
    tree.scale.setScalar(s * range(rng, 0.94, 1.07));
    group.add(tree);
  });

  return { group };
}
