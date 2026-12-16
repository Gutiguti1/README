import * as THREE from 'three';
import { fuse, mesh } from '../util.js?v=20261216b';

/** Build plump rolled-clay 3D lettering "CO₂" using smooth tubes and rounded end caps. */
function buildCO2Letters(material) {
  const parts = [];
  const cap = (p, r) => new THREE.SphereGeometry(r, 18, 14).translate(p.x, p.y, p.z);

  const tubeFromPoints = (pts, radius, tubularSegments = 42, closed = false) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)), closed, 'centripetal');
    parts.push(new THREE.TubeGeometry(curve, tubularSegments, radius, 18, closed));
    if (!closed) {
      parts.push(cap(curve.getPoint(0), radius));
      parts.push(cap(curve.getPoint(1), radius));
    }
  };

  // --- "C" (centered around x = -1.62, y = 0.08)
  const cPts = [];
  const cSteps = 18;
  const aStart = 0.6;
  const aEnd = Math.PI * 2 - 0.6;
  for (let i = 0; i <= cSteps; i++) {
    const a = aStart + ((aEnd - aStart) * i) / cSteps;
    cPts.push([-1.62 + Math.cos(a) * 0.96, 0.1 + Math.sin(a) * 1.12, 0]);
  }
  tubeFromPoints(cPts, 0.31, 44, false);

  // --- "O" (centered around x = 0.48, y = 0.1)
  const oPts = [];
  const oSteps = 22;
  for (let i = 0; i < oSteps; i++) {
    const a = (i / oSteps) * Math.PI * 2;
    oPts.push([0.48 + Math.cos(a) * 0.96, 0.1 + Math.sin(a) * 1.12, 0]);
  }
  tubeFromPoints(oPts, 0.31, 48, true);

  // --- Subscript "2" (centered around x = 2.12, y = -0.78)
  const twoPts = [
    [1.76, -0.38, 0],
    [1.9, -0.18, 0],
    [2.22, -0.14, 0],
    [2.48, -0.28, 0],
    [2.5, -0.54, 0],
    [2.26, -0.82, 0],
    [1.78, -1.24, 0],
    [2.56, -1.24, 0],
  ];
  tubeFromPoints(twoPts, 0.19, 44, false);

  return mesh(fuse(parts), material, { cast: true, receive: true });
}

/**
 * Puffy multi-sphere matte orange polymer-clay CO₂ thought-bubble cloud
 * with rounded white clay lettering and 3 small trailing clay bubbles underneath.
 */
export function buildCloud(mats) {
  const root = new THREE.Group();
  const home = new THREE.Vector3(-11.8, 10.6, 3.6);
  root.position.copy(home);
  root.scale.setScalar(1.16);
  // Face the default isometric camera (+x, +z) cleanly while staying full 3D when orbiting
  root.rotation.y = Math.PI / 4;

  // Main puffy clay thought-bubble cloud body
  const puffs = [
    // [x, y, z, radius, scaleX, scaleY, scaleZ]
    [0.0, 1.55, 0.0, 2.05, 1.12, 1.05, 0.72], // top-center crest
    [-1.95, 0.55, 0.05, 1.8, 1.08, 1.02, 0.7], // upper-left lobe
    [1.85, 0.5, 0.05, 1.72, 1.08, 1.0, 0.7], // upper-right lobe
    [-2.75, -0.75, 0.0, 1.52, 1.12, 0.94, 0.68], // bottom-left plump puff
    [2.65, -0.72, 0.0, 1.52, 1.12, 0.94, 0.68], // bottom-right plump puff
    [-1.05, -1.05, 0.08, 1.65, 1.18, 0.88, 0.72], // bottom-mid-left
    [1.05, -1.05, 0.08, 1.65, 1.18, 0.88, 0.72], // bottom-mid-right
    [0.0, -0.1, 0.22, 2.15, 1.25, 0.92, 0.62], // smooth plump front-center core for letters
    [0.0, -0.1, -0.22, 2.05, 1.2, 0.9, 0.62], // smooth back core
  ];

  const puffGeos = puffs.map(([x, y, z, r, sx, sy, sz]) => {
    const g = new THREE.SphereGeometry(r, 36, 28);
    g.scale(sx, sy, sz);
    g.translate(x, y, z);
    return g;
  });

  const cloudBody = new THREE.Group();
  cloudBody.add(mesh(fuse(puffGeos), mats.cloudOrange, { cast: true, receive: true }));

  // Puffy white clay "CO₂" letters nestled proudly on the front of the cloud
  const letters = buildCO2Letters(mats.cloudWhite);
  letters.position.set(0.02, -0.08, 1.48);
  letters.scale.set(0.95, 0.95, 0.95);
  cloudBody.add(letters);

  root.add(cloudBody);

  // Three small trailing matte orange clay bubbles descending diagonally down-right toward cropland
  const trailSpecs = [
    { pos: [1.35, -2.95, 0.15], r: 0.74, squash: [1.08, 0.92, 0.86] },
    { pos: [2.25, -4.05, 0.22], r: 0.48, squash: [1.06, 0.92, 0.86] },
    { pos: [2.9, -4.85, 0.28], r: 0.29, squash: [1.04, 0.94, 0.88] },
  ];
  const trailBubbles = trailSpecs.map((spec) => {
    const g = new THREE.SphereGeometry(spec.r, 24, 18);
    g.scale(...spec.squash);
    const m = mesh(g, mats.cloudOrange, { cast: true, receive: true });
    m.position.set(...spec.pos);
    root.add(m);
    return { mesh: m, baseY: spec.pos[1] };
  });

  function update(dt, time) {
    cloudBody.position.y = Math.sin(time * 0.85) * 0.22;
    trailBubbles.forEach((b, i) => {
      b.mesh.position.y = b.baseY + Math.sin(time * 0.85 - (i + 1) * 0.45) * (0.14 - i * 0.03);
    });
  }

  return { group: root, update, home };
}
