import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PAD, REACTOR, REACTOR_CHUTE, CHAR_MOUND, DETAIL_LAYER } from '../layout.js?v=20261216b';
import { makeRng, range, pick, mesh, fuse, randomQuat, boxProjectUVs } from '../util.js?v=20261216b';
import { makeCharcoalMound, nuggetGeometry } from './props.js?v=20261216b';

const CHAR_COLORS = ['#252423', '#2f2e2d', '#1f1e1d', '#3a3937'];

/**
 * Chunky stationary satin silver-gray clay cylindrical biochar reactor.
 * Axis runs along Z: front circular end (+z) faces down-left toward camera with glowing amber firebox.
 * Sloped discharge chute exits the +x side (down-right) into a dark charcoal nugget mound.
 */
function buildStationaryDrum(mats) {
  const drum = new THREE.Group();
  drum.name = 'Biochar reactor drum (stationary)';
  drum.position.set(REACTOR.x, REACTOR.y, REACTOR.z);

  const R = REACTOR.radius;
  const L = REACTOR.length;
  const floor = PAD.top - REACTOR.y;

  // Main smooth horizontal silver-gray clay cylinder (axis along Z)
  const bodyGeo = new THREE.CylinderGeometry(R, R, L, 56, 1);
  bodyGeo.rotateX(Math.PI / 2);
  boxProjectUVs(bodyGeo, 0.18);
  drum.add(mesh(bodyGeo, mats.silverClay));

  // Thick raised rounded end rings & central band (TorusGeometry for true rolled-clay softness)
  const ringParts = [];
  for (const [rz, tubeR] of [
    [L / 2 - 0.1, 0.24],
    [-L / 2 + 0.1, 0.24],
    [0, 0.11],
  ]) {
    const ring = new THREE.TorusGeometry(R + 0.04, tubeR, 16, 56);
    ring.translate(0, 0, rz);
    ringParts.push(ring);
  }
  drum.add(mesh(fuse(ringParts), mats.silverClay));

  // Recessed circular end plates (+z front and -z back)
  const frontCapGeo = new THREE.CylinderGeometry(R - 0.22, R - 0.18, 0.26, 48);
  frontCapGeo.rotateX(Math.PI / 2);
  const frontCap = mesh(frontCapGeo, mats.silverClay);
  frontCap.position.z = L / 2 - 0.04;
  drum.add(frontCap);

  const backCap = mesh(frontCapGeo.clone(), mats.silverClay);
  backCap.position.z = -L / 2 + 0.04;
  drum.add(backCap);

  // Subtle recessed ring groove around the front door plate
  const innerRim = new THREE.TorusGeometry(R * 0.68, 0.09, 12, 44);
  innerRim.translate(0, 0, L / 2 + 0.08);
  drum.add(mesh(innerRim, mats.silverClayDark));

  // Raised beveled firebox door frame on the +z circular front face
  const doorOuter = mesh(new RoundedBoxGeometry(1.52, 1.62, 0.24, 4, 0.1), mats.silverClay);
  doorOuter.position.set(0, -0.05, L / 2 + 0.1);
  drum.add(doorOuter);

  const doorTrim = mesh(new RoundedBoxGeometry(1.02, 1.02, 0.22, 4, 0.08), mats.silverClayDark);
  doorTrim.position.set(0, -0.05, L / 2 + 0.16);
  drum.add(doorTrim);

  // Warm glowing amber/orange firebox window (animated ember flicker)
  const emberMat = mats.emberWindow.clone();
  const firebox = mesh(new RoundedBoxGeometry(0.68, 0.68, 0.14, 3, 0.06), emberMat, {
    cast: false,
    receive: false,
  });
  firebox.position.set(0, -0.05, L / 2 + 0.23);
  drum.add(firebox);

  // Subtle soft warm glow sprite right over the firebox window
  const glow = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, -0.05, L / 2 + 0.34], 3)),
    new THREE.PointsMaterial({
      map: mats.tex.glow,
      color: '#ff962a',
      size: 1.45,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.layers.set(DETAIL_LAYER);
  drum.add(glow);

  // Soft warm point light casting gentle amber light only onto the inner firebox bezel
  const emberLight = new THREE.PointLight('#ff8b1f', 2.4, 4.2, 2);
  emberLight.position.set(0, -0.05, L / 2 + 0.56);
  drum.add(emberLight);

  // Sturdy rounded clay cradle saddles holding the cylindrical drum onto the pad
  const saddles = [];
  for (const sz of [-L * 0.34, L * 0.34]) {
    const base = new RoundedBoxGeometry(R * 1.85, 0.65, 0.72, 4, 0.14);
    base.translate(0, floor + 0.3, sz);
    saddles.push(base);
    for (const sx of [-1, 1]) {
      const cheek = new RoundedBoxGeometry(0.75, 1.35, 0.62, 4, 0.14);
      cheek.translate(sx * (R * 0.62), floor + 0.85, sz);
      saddles.push(cheek);
    }
  }
  drum.add(mesh(fuse(saddles), mats.silverClayDark));

  // Chunky rectangular chute housing jutting out of the +x (down-right) side of the reactor
  const housing = mesh(new RoundedBoxGeometry(1.55, 1.55, 1.62, 4, 0.14), mats.silverClay);
  housing.position.set(R - 0.15, -0.1, 0.2);
  drum.add(housing);

  const housingDark = mesh(new RoundedBoxGeometry(0.45, 0.96, 1.15, 3, 0.08), mats.interiorDark, { cast: false });
  housingDark.position.set(R + 0.48, -0.22, 0.2);
  drum.add(housingDark);

  return { drum, emberMat, emberLight, glow };
}

/** Sloped dark-gray clay discharge chute spilling animated rounded charcoal nuggets into the mound. */
function buildCharChute(mats) {
  const group = new THREE.Group();
  const A = new THREE.Vector3(...REACTOR_CHUTE.from);
  const B = new THREE.Vector3(...REACTOR_CHUTE.to);
  const length = A.distanceTo(B);
  const width = 1.15;

  const xAxis = B.clone().sub(A).normalize();
  const zAxis = new THREE.Vector3().crossVectors(xAxis, new THREE.Vector3(0, 1, 0)).normalize();
  const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();

  const tilted = new THREE.Group();
  tilted.position.copy(A);
  tilted.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
  group.add(tilted);

  // Chute floor + raised chunky rounded clay side walls
  const floor = new RoundedBoxGeometry(length, 0.14, width, 3, 0.05);
  floor.translate(length / 2, -0.04, 0);
  const sideL = new RoundedBoxGeometry(length + 0.12, 0.42, 0.16, 3, 0.06);
  sideL.translate(length / 2, 0.12, width / 2 + 0.06);
  const sideR = new RoundedBoxGeometry(length + 0.12, 0.42, 0.16, 3, 0.06);
  sideR.translate(length / 2, 0.12, -(width / 2 + 0.06));
  tilted.add(mesh(fuse([floor, sideL, sideR]), mats.silverClayDark));

  // Chunky dark trough liner
  const liner = mesh(new RoundedBoxGeometry(length - 0.06, 0.08, width - 0.08, 2, 0.03), mats.chuteDark);
  liner.position.set(length / 2, 0.03, 0);
  tilted.add(liner);

  // Animated rounded charcoal clay nuggets tumbling gently down the chute into the mound
  const rng = makeRng(314);
  const count = 64;
  const nuggetMesh = new THREE.InstancedMesh(nuggetGeometry(14), mats.charPieces, count);
  nuggetMesh.castShadow = true;
  nuggetMesh.receiveShadow = true;
  nuggetMesh.frustumCulled = false;

  const c = new THREE.Color();
  const data = [];
  for (let i = 0; i < count; i++) {
    data.push({
      offset: (i / count) * (length + 0.7),
      side: range(rng, -1, 1) * (width * 0.34),
      size: range(rng, 0.11, 0.18),
      layer: range(rng, 0.05, 0.19),
      q: randomQuat(rng),
      spin: new THREE.Vector3(range(rng, -1, 1), range(rng, -1, 1), range(rng, -1, 1)).normalize(),
    });
    nuggetMesh.setColorAt(i, c.set(pick(rng, CHAR_COLORS)).multiplyScalar(range(rng, 0.9, 1.15)));
  }
  nuggetMesh.instanceColor.needsUpdate = true;
  group.add(nuggetMesh);

  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const dq = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const speed = 0.62;
  const cycle = length + 0.7;

  function update(dt, time) {
    for (let i = 0; i < count; i++) {
      const d = data[i];
      const along = (((d.offset + time * speed) % cycle) + cycle) % cycle;
      let scale = d.size;
      q.copy(d.q);
      if (along <= length) {
        p.copy(A)
          .addScaledVector(xAxis, along)
          .addScaledVector(yAxis, d.layer + d.size * 0.45)
          .addScaledVector(zAxis, d.side);
        scale *= Math.min(1, along / 0.35);
      } else {
        const t = (along - length) / 0.7;
        p.copy(B)
          .addScaledVector(xAxis, t * 0.55)
          .addScaledVector(yAxis, d.layer)
          .addScaledVector(zAxis, d.side * (1 + t * 0.35));
        p.y -= t * t * 0.55;
        dq.setFromAxisAngle(d.spin, t * 2.5);
        q.premultiply(dq);
        scale *= 1 - Math.max(0, (t - 0.65) / 0.35);
      }
      s.setScalar(Math.max(0.001, scale));
      m.compose(p, q, s);
      nuggetMesh.setMatrixAt(i, m);
    }
    nuggetMesh.instanceMatrix.needsUpdate = true;
  }
  update(0, 0);

  return { group, update };
}

export function buildReactor(mats) {
  const group = new THREE.Group();

  // Smooth rounded stone/concrete clay pad
  const padW = PAD.x1 - PAD.x0;
  const padD = PAD.z1 - PAD.z0;
  const pad = mesh(new RoundedBoxGeometry(padW, PAD.top + 0.24, padD, 5, 0.2), mats.pad, {
    cast: true,
    receive: true,
  });
  pad.position.set((PAD.x0 + PAD.x1) / 2, PAD.top / 2 - 0.12, (PAD.z0 + PAD.z1) / 2);
  group.add(pad);

  // Stationary satin silver-gray clay cylindrical reactor with glowing ember window
  const { drum, emberMat, emberLight, glow } = buildStationaryDrum(mats);
  group.add(drum);

  // Sloped charcoal discharge chute with gentle animated nugget flow
  const chute = buildCharChute(mats);
  group.add(chute.group);

  // Rich matte dark charcoal nugget mound spilling onto the grass at the base of the chute
  const mound = makeCharcoalMound(mats, {
    radius: CHAR_MOUND.r,
    height: 1.08,
    count: 270,
    nuggetSize: [0.14, 0.26],
    scatter: 1.75,
    seed: 19,
  });
  mound.position.set(CHAR_MOUND.x, 0, CHAR_MOUND.z);
  group.add(mound);

  function update(dt, time) {
    chute.update(dt, time);
    // Subtle warm firebox ember/flame pulse (reactor drum stays completely stationary)
    const flicker =
      Math.sin(time * 5.8) * 0.45 +
      Math.sin(time * 11.3 + 1.4) * 0.32 +
      Math.sin(time * 2.9 + 0.7) * 0.23;
    emberMat.emissiveIntensity = 1.42 + flicker * 0.28;
    emberLight.intensity = 2.3 + flicker * 0.7;
    glow.material.opacity = 0.22 + flicker * 0.06;
    glow.material.size = 1.45 + flicker * 0.14;
  }

  return { group, update };
}
