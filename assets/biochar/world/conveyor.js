import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeRng, range, pick, mesh, fuse, clayRod } from '../util.js?v=20261216b';

/**
 * Handcrafted polymer-clay sloped conveyor ramp carrying animated biomass stalks/twigs.
 * Rounded silver-gray rails, plump legs resting on the plateau, and woody clay twigs riding smoothly up.
 */
export function makeBiomassConveyor({
  from,
  to,
  width = 1.25,
  ground = 0,
  speed = 0.85,
  mats,
  seed = 3,
}) {
  const group = new THREE.Group();
  const A = new THREE.Vector3(...from);
  const B = new THREE.Vector3(...to);
  const length = A.distanceTo(B);

  const xAxis = B.clone().sub(A).normalize();
  const zAxis = new THREE.Vector3().crossVectors(xAxis, new THREE.Vector3(0, 1, 0)).normalize();
  const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();

  const tilted = new THREE.Group();
  tilted.position.copy(A);
  tilted.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
  group.add(tilted);

  // Dark matte trough bed
  const bed = mesh(new RoundedBoxGeometry(length + 0.1, 0.12, width, 3, 0.04), mats.chuteDark);
  bed.position.set(length / 2, -0.02, 0);
  tilted.add(bed);

  // Chunky rounded silver-gray clay side rails & cross slats
  const railZ = width / 2 + 0.08;
  const frameParts = [];
  for (const sz of [-1, 1]) {
    const rail = new RoundedBoxGeometry(length + 0.25, 0.34, 0.14, 3, 0.06);
    rail.translate(length / 2, 0.06, sz * railZ);
    frameParts.push(rail);
  }
  for (let x = 0.35; x <= length - 0.2; x += 0.72) {
    frameParts.push(clayRod([x, -0.08, -railZ], [x, -0.08, railZ], 0.045, 8));
  }
  // Rounded intake roller bar at the lower end
  frameParts.push(clayRod([-0.08, -0.02, -railZ], [-0.08, -0.02, railZ], 0.09, 12));
  tilted.add(mesh(fuse(frameParts), mats.silverClayDark));

  // Vertical rounded clay support legs down to the plateau grass
  const legParts = [];
  for (const f of [0.1, 0.45, 0.78]) {
    const top = A.clone().lerp(B, f).addScaledVector(yAxis, -0.08);
    if (top.y - ground < 0.2) continue;
    const tl = top.clone().addScaledVector(zAxis, railZ);
    const tr = top.clone().addScaledVector(zAxis, -railZ);
    const bl = tl.clone().setY(ground - 0.04);
    const br = tr.clone().setY(ground - 0.04);
    legParts.push(clayRod(tl, bl, 0.068, 10), clayRod(tr, br, 0.068, 10));
    if (top.y - ground > 0.7) {
      const ml = tl.clone().lerp(bl, 0.52);
      const mr = tr.clone().lerp(br, 0.52);
      legParts.push(clayRod(ml, mr, 0.048, 8));
    }
  }
  if (legParts.length) group.add(mesh(fuse(legParts), mats.silverClayDark));

  // Animated stream of biomass stalks/twigs riding up the ramp into the barn
  const rng = makeRng(seed * 41 + 9);
  const count = 95;
  const twigGeo = new THREE.CapsuleGeometry(0.055, 0.52, 4, 8);
  twigGeo.rotateZ(Math.PI / 2);
  const twigMesh = new THREE.InstancedMesh(twigGeo, mats.twigPieces, count);
  twigMesh.castShadow = true;
  twigMesh.receiveShadow = true;
  twigMesh.frustumCulled = false;

  const twigColors = ['#6d4827', '#845932', '#5b3b1f', '#986b3d', '#76502d'];
  const c = new THREE.Color();
  const baseBasis = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
  const data = [];

  for (let i = 0; i < count; i++) {
    const localRot = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(range(rng, -0.25, 0.25), range(rng, -0.65, 0.65), range(rng, -0.18, 0.18))
    );
    data.push({
      offset: (i / count) * length + range(rng, -0.06, 0.06),
      side: range(rng, -1, 1) * (width * 0.34),
      lift: range(rng, 0.06, 0.22),
      sx: range(rng, 0.8, 1.45),
      sy: range(rng, 0.75, 1.25),
      q: baseBasis.clone().multiply(localRot),
    });
    twigMesh.setColorAt(i, c.set(pick(rng, twigColors)).multiplyScalar(range(rng, 0.88, 1.12)));
  }
  twigMesh.instanceColor.needsUpdate = true;
  group.add(twigMesh);

  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();

  function update(dt, time) {
    for (let i = 0; i < count; i++) {
      const d = data[i];
      const along = (((d.offset + time * speed) % length) + length) % length;
      p.copy(A)
        .addScaledVector(xAxis, along)
        .addScaledVector(yAxis, d.lift)
        .addScaledVector(zAxis, d.side);
      // Smoothly grow in at intake and tuck into the barn opening at top
      const fadeIn = Math.min(1, along / 0.45);
      const fadeOut = Math.min(1, (length - along) / 0.45);
      const k = Math.max(0.001, Math.min(fadeIn, fadeOut));
      s.set(d.sx * k, d.sy * k, d.sy * k);
      m.compose(p, d.q, s);
      twigMesh.setMatrixAt(i, m);
    }
    twigMesh.instanceMatrix.needsUpdate = true;
  }
  update(0, 0);

  return { group, update };
}
