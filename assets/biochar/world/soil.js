import * as THREE from 'three';
import { SOIL_BEDS } from '../layout.js?v=20261216b';
import { makeRng, range, pick, mesh, instanced, yaw, randomQuat } from '../util.js?v=20261216b';
import { clayRosetteGeometry, buildSoilBed } from './plants.js?v=20261216b';
import { makeCharcoalMound, nuggetGeometry } from './props.js?v=20261216b';

const CHAR_COLORS = ['#252423', '#2f2e2d', '#1f1e1d', '#3a3937'];

/** Build the foreground (+x, +z) biochar soil return beds, lush dark-green crop rows, and charcoal mounds. */
export function buildSoil(mats) {
  const group = new THREE.Group();
  const rng = makeRng(29);

  // 1. Foreground main biochar-amended crop bed (5 neat rows running along +x)
  const front = SOIL_BEDS.frontCrops;
  group.add(buildSoilBed(front, mats.soilDark, { height: 0.14, bevel: 0.11, cornerR: 0.42 }));

  const rowVariants = [[], []];
  const rowCount = 5;
  const zSpan = front.z1 - front.z0 - 1.1;
  for (let r = 0; r < rowCount; r++) {
    const z = front.z0 + 0.55 + (r / (rowCount - 1)) * zSpan;
    for (let x = front.x0 + 0.65; x <= front.x1 - 0.55; x += 0.86) {
      const shade = range(rng, 0.88, 1.1);
      rowVariants[Math.floor(rng() * 2)].push({
        p: new THREE.Vector3(x + range(rng, -0.06, 0.06), 0.13, z + range(rng, -0.05, 0.05)),
        q: yaw(rng() * Math.PI * 2),
        s: range(rng, 0.92, 1.12),
        color: new THREE.Color(shade, shade, shade),
      });
    }
  }
  rowVariants.forEach((items, i) => {
    group.add(instanced(clayRosetteGeometry(601 + i * 17, { scale: 0.98, dark: true }), mats.cropClay, items));
  });

  // 2. Rear smaller lush crop patch behind the main foreground bed (near the S-curve of the path)
  const mid = SOIL_BEDS.midCrops;
  group.add(buildSoilBed(mid, mats.soilDark, { height: 0.12, bevel: 0.1, cornerR: 0.45 }));
  const midItems = [];
  for (let z = mid.z0 + 0.55; z <= mid.z1 - 0.5; z += 0.92) {
    for (let x = mid.x0 + 0.6; x <= mid.x1 - 0.5; x += 0.9) {
      const shade = range(rng, 0.86, 1.08);
      midItems.push({
        p: new THREE.Vector3(x + range(rng, -0.08, 0.08), 0.12, z + range(rng, -0.08, 0.08)),
        q: yaw(rng() * Math.PI * 2),
        s: range(rng, 0.92, 1.14),
        color: new THREE.Color(shade, shade, shade),
      });
    }
  }
  group.add(instanced(clayRosetteGeometry(640, { scale: 1.0, dark: true }), mats.cropClay, midItems));

  // Small decorative strip of low green clay tufts beside the path bend
  const side = SOIL_BEDS.sidePatch;
  const sideItems = [];
  for (let x = side.x0 + 0.4; x <= side.x1 - 0.3; x += 0.85) {
    for (let z = side.z0 + 0.4; z <= side.z1 - 0.3; z += 0.85) {
      sideItems.push({
        p: new THREE.Vector3(x + range(rng, -0.1, 0.1), 0.02, z + range(rng, -0.1, 0.1)),
        q: yaw(rng() * Math.PI * 2),
        s: range(rng, 0.68, 0.86),
        color: new THREE.Color(0.95, 0.98, 0.95),
      });
    }
  }
  group.add(instanced(clayRosetteGeometry(670, { scale: 0.85, dark: true }), mats.cropClay, sideItems));

  // 3. Foreground dark biochar soil strip along the bottom-right slab edge (x ~ 13.7..19.3, z ~ 9.4..19.2)
  const strip = SOIL_BEDS.charStrip;
  group.add(buildSoilBed(strip, mats.soilDark, { height: 0.14, bevel: 0.12, cornerR: 0.45 }));

  // Distinct plump dark matte charcoal nugget mounds dotted across the dark soil bed
  const moundGrid = [
    [15.2, 10.6, 0.64],
    [17.4, 10.4, 0.7],
    [18.5, 12.0, 0.62],
    [16.2, 12.5, 0.72],
    [14.9, 13.8, 0.66],
    [17.6, 13.8, 0.68],
    [18.6, 15.4, 0.64],
    [16.3, 15.6, 0.74],
    [15.0, 17.0, 0.66],
    [17.6, 17.1, 0.72],
    [18.6, 18.4, 0.64],
    [16.1, 18.4, 0.7],
    [14.8, 11.9, 0.56],
    [17.2, 15.2, 0.58],
    [17.2, 12.0, 0.56],
  ];

  moundGrid.forEach(([mx, mz, mr], idx) => {
    const m = makeCharcoalMound(mats, {
      radius: mr,
      height: mr * 0.78,
      count: 32,
      nuggetSize: [0.11, 0.19],
      scatter: 1.38,
      seed: 100 + idx * 7,
    });
    m.position.set(mx, 0.12, mz);
    group.add(m);
  });

  // Scattered loose clay charcoal pebbles mixed into the dark soil bed & between foreground crop rows
  const pebbles = [];
  for (let i = 0; i < 180; i++) {
    pebbles.push({
      p: new THREE.Vector3(
        range(rng, strip.x0 + 0.35, strip.x1 - 0.35),
        0.16,
        range(rng, strip.z0 + 0.35, strip.z1 - 0.35)
      ),
      q: randomQuat(rng),
      s: range(rng, 0.06, 0.11),
      color: pick(rng, CHAR_COLORS),
      tint: range(rng, 0.9, 1.15),
    });
  }
  for (let i = 0; i < 120; i++) {
    pebbles.push({
      p: new THREE.Vector3(
        range(rng, front.x0 + 0.4, front.x1 - 0.4),
        0.15,
        range(rng, front.z0 + 0.4, front.z1 - 0.4)
      ),
      q: randomQuat(rng),
      s: range(rng, 0.045, 0.08),
      color: pick(rng, CHAR_COLORS),
    });
  }
  group.add(instanced(nuggetGeometry(91), mats.charPieces, pebbles, { cast: false }));

  // Invisible picking proxy over the soil-return area
  const proxy = new THREE.Mesh(
    new THREE.BoxGeometry(17.5, 1.6, 13.5),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  proxy.position.set(10.5, 0.8, 12.6);
  group.add(proxy);

  return { group };
}
