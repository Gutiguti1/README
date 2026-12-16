import * as THREE from 'three';
import { HALF, SLAB_BOTTOM, PLATEAU, PATH_POINTS, PATH_BRANCH } from '../layout.js?v=20261216b';
import { roundedRectShape, boxProjectUVs, fbm3, mesh } from '../util.js?v=20261216b';

/**
 * Gently displace a clay slab's side walls with subtle organic hand-molded undulation
 * while keeping the top flat where props sit.
 */
function handMoldSlab(geometry, amp = 0.09, freq = 0.14, flatTopY = -0.05) {
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = fbm3(x * freq + 2.3, y * freq * 1.4, z * freq - 1.7, 3) - 0.5;
    if (y < flatTopY) {
      pos.setX(i, x + n * amp);
      pos.setZ(i, z + n * amp);
    }
  }
  geometry.computeVertexNormals();
  return boxProjectUVs(geometry, 0.085);
}

/** Build an extruded clay layer lying horizontally (extruded along +y from y = bottom to y = top). */
function clayLayer(shape, { bottom, top, bevel = 0.32, bevelSegments = 8, curveSegments = 24 }) {
  const depth = Math.max(0.05, top - bottom - bevel * 2);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments,
    curveSegments,
  });
  // ExtrudeGeometry extrudes along +z; rotateX(-PI/2) maps local (x, y, z) -> (x, z, -y)
  g.rotateX(-Math.PI / 2);
  g.translate(0, bottom + bevel, 0);
  g.computeVertexNormals();
  return boxProjectUVs(g, 0.08);
}

/** Build the chunky rounded isometric base slab (terracotta soil + plush matte green grass cap). */
function buildMainSlab(mats) {
  const group = new THREE.Group();
  const size = HALF * 2;
  const cornerR = 1.65;

  // Rich warm terracotta soil base block
  const soilShape = roundedRectShape(size - 0.55, size - 0.55, cornerR);
  const soilGeo = clayLayer(soilShape, {
    bottom: SLAB_BOTTOM,
    top: -0.32,
    bevel: 0.28,
    bevelSegments: 7,
    curveSegments: 24,
  });
  handMoldSlab(soilGeo, 0.14, 0.16, -0.45);
  group.add(mesh(soilGeo, mats.terracotta));

  // Plush rounded matte green clay grass cap, slightly overhanging the terracotta base
  const grassShape = roundedRectShape(size - 0.2, size - 0.2, cornerR + 0.08);
  const grassGeo = clayLayer(grassShape, {
    bottom: -0.82,
    top: 0.0,
    bevel: 0.34,
    bevelSegments: 9,
    curveSegments: 28,
  });
  group.add(mesh(grassGeo, mats.grass));

  return group;
}

/** Build the raised grassy plateau in the (-x, -z) quadrant for the Processing barn. */
function buildPlateau(mats) {
  const group = new THREE.Group();
  const w = PLATEAU.x1 - PLATEAU.x0;
  const d = PLATEAU.z1 - PLATEAU.z0;
  const cx = (PLATEAU.x0 + PLATEAU.x1) / 2;
  const cz = (PLATEAU.z0 + PLATEAU.z1) / 2;

  // Tapered terracotta clay cliff walls: wider at base, gently sloping inward toward the grass cap
  const baseShape = roundedRectShape(w - 0.15, d - 0.15, PLATEAU.radius);
  const cliffGeo = clayLayer(baseShape, {
    bottom: -0.25,
    top: PLATEAU.top - 0.38,
    bevel: 0.3,
    bevelSegments: 8,
    curveSegments: 28,
  });
  // Gently taper inward with height so cliffs read like hand-sculpted clay
  const pos = cliffGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, y / (PLATEAU.top - 0.35)));
    const shrink = 1 - t * 0.045;
    const n = (fbm3((x + cx) * 0.22, y * 0.38, (z + cz) * 0.22, 3) - 0.5) * 0.24 * Math.sin(t * Math.PI);
    pos.setX(i, x * shrink + n);
    pos.setZ(i, z * shrink + n);
  }
  cliffGeo.computeVertexNormals();
  boxProjectUVs(cliffGeo, 0.1);
  const cliff = mesh(cliffGeo, mats.terracotta);
  cliff.position.set(cx, 0, cz);
  group.add(cliff);

  // Thick plush rounded matte green clay grass cap overhanging the cliff slightly
  const capShape = roundedRectShape(w - 0.4, d - 0.4, PLATEAU.radius);
  const capGeo = clayLayer(capShape, {
    bottom: PLATEAU.top - 0.82,
    top: PLATEAU.top,
    bevel: 0.32,
    bevelSegments: 9,
    curveSegments: 28,
  });
  const cap = mesh(capGeo, mats.grass);
  cap.position.set(cx, 0, cz);
  group.add(cap);

  return group;
}

/**
 * Sculpted rounded-pillow clay ribbon along a 3D curve.
 * Flat across the road tread, rolling smoothly down into the grass along both shoulders.
 */
function buildRibbon(points, { halfWidth = 1.35, thickness = 0.22, steps = 96, embankment = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'catmullrom',
    0.45
  );

  // Cross-section profile across the road width: s in [-1, 1] -> [offsetFactor, yOffset]
  const profile = [
    [-1.12, -thickness],
    [-0.98, -thickness * 0.35],
    [-0.82, 0.0],
    [-0.45, 0.025],
    [0.0, 0.032],
    [0.45, 0.025],
    [0.82, 0.0],
    [0.98, -thickness * 0.35],
    [1.12, -thickness],
  ];

  const m = profile.length;
  const pos = [];
  const uv = [];
  const idx = [];
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3();
  const totalLen = curve.getLength();

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    right.crossVectors(tan, up);
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();

    // Slightly wider gentle flare near the plateau ramp
    const w = halfWidth * (1 + 0.08 * Math.sin(t * Math.PI));
    for (let j = 0; j < m; j++) {
      const [sf, dy] = profile[j];
      let y = p.y + dy;
      if (embankment && (j === 0 || j === m - 1)) {
        y = Math.min(y, -0.15);
      }
      pos.push(p.x + right.x * sf * w, y, p.z + right.z * sf * w);
      uv.push((j / (m - 1)) * 1.4, (t * totalLen) / 4.2);
    }
  }

  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < m - 1; j++) {
      const a = i * m + j;
      const b = a + 1;
      const c = a + m;
      const d = c + 1;
      // Front-facing (+Y normal): (b - a) x (c - a) = right x tan = +up
      idx.push(a, b, c, b, d, c);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Build the gently curving sandy-tan dirt path + earthen ramp embankment under the climb. */
function buildDirtPath(mats) {
  const group = new THREE.Group();

  // Main winding path from bottom-right edge up to the Processing plateau
  const pathGeo = buildRibbon(PATH_POINTS, { halfWidth: 1.4, thickness: 0.24, steps: 110 });
  group.add(mesh(pathGeo, mats.path, { cast: false, receive: true }));

  // Earthen terracotta support mound beneath the sloped ramp climbing onto the plateau
  const rampPoints = PATH_POINTS.slice(5);
  const rampEmbankment = buildRibbon(rampPoints, {
    halfWidth: 1.95,
    thickness: 0.35,
    steps: 44,
    embankment: true,
  });
  rampEmbankment.translate(0, -0.16, 0);
  group.add(mesh(rampEmbankment, mats.terracotta));

  // Soft grass curb lip flanking the ramp so it blends naturally into the plateau
  const curbGeo = buildRibbon(rampPoints, {
    halfWidth: 1.72,
    thickness: 0.3,
    steps: 44,
  });
  curbGeo.translate(0, -0.07, 0);
  group.add(mesh(curbGeo, mats.grass));

  // Short sandy-tan spur to the reactor pad
  const branchGeo = buildRibbon(PATH_BRANCH, { halfWidth: 1.15, thickness: 0.2, steps: 24 });
  group.add(mesh(branchGeo, mats.path, { cast: false, receive: true }));

  return group;
}

/** Invisible studio tabletop plane catching soft PCFSoftShadowMap shadow + baked soft contact AO. */
function buildStudioFloor(mats) {
  const group = new THREE.Group();

  const shadowFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.ShadowMaterial({ color: '#1b202b', opacity: 0.24 })
  );
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.position.y = SLAB_BOTTOM - 0.04;
  shadowFloor.receiveShadow = true;
  group.add(shadowFloor);

  // Soft ambient contact shadow directly underneath the clay slab for photographic grounding
  const aoDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF * 2 + 13.0, HALF * 2 + 13.0),
    new THREE.MeshBasicMaterial({
      map: mats.tex.slabShadow,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    })
  );
  aoDecal.rotation.x = -Math.PI / 2;
  aoDecal.position.set(0.8, SLAB_BOTTOM - 0.02, -0.6);
  group.add(aoDecal);

  return group;
}

export function buildIsland(mats) {
  const group = new THREE.Group();
  group.add(buildMainSlab(mats));
  group.add(buildPlateau(mats));
  group.add(buildDirtPath(mats));
  group.add(buildStudioFloor(mats));
  return { group };
}
