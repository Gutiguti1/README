import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FIELD } from '../layout.js';
import { makeRng, range, pick, beam, rod, mesh, fuse, instanced, yaw, randomQuat, fbm3 } from '../util.js';
import { makePile, chunkGeometry } from './props.js';
import { sproutGeometry, rockGeometry } from './plants.js';

const CHAR_COLORS = ['#1b1a19', '#262422', '#121110', '#2e2b28'];
const FIELD_TOP = 0.06;
const RIDGE_STEP = 0.75;

/** Tyre with tread lugs, plus rim and hub. Axis along z, centred on the origin. */
function makeWheel(mats, radius, width, lugs = 22) {
  const wheel = new THREE.Group();
  const inner = radius * 0.58;
  const profile = [
    [inner, -width / 2],
    [radius * 0.9, -width / 2],
    [radius, -width * 0.3],
    [radius, width * 0.3],
    [radius * 0.9, width / 2],
    [inner, width / 2],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const tyre = new THREE.LatheGeometry(profile, 40);
  tyre.rotateX(Math.PI / 2);

  const parts = [tyre];
  for (let i = 0; i < lugs; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const lug = new THREE.BoxGeometry(radius * 0.16, radius * 0.1, width * 0.52);
    lug.rotateY(side * 0.45);
    lug.translate(0, radius + radius * 0.02, side * width * 0.2);
    lug.rotateZ((i / lugs) * Math.PI * 2);
    parts.push(lug);
  }
  wheel.add(mesh(fuse(parts), mats.rubber));

  const rim = new THREE.CylinderGeometry(inner * 1.03, inner * 1.03, width * 0.62, 28);
  rim.rotateX(Math.PI / 2);
  wheel.add(mesh(rim, mats.cream));
  const hub = new THREE.CylinderGeometry(inner * 0.34, inner * 0.34, width * 0.74, 16);
  hub.rotateX(Math.PI / 2);
  wheel.add(mesh(hub, mats.steelDark));
  return wheel;
}

/** Tractor facing +x, origin on the ground under its centre. */
function buildTractor(mats) {
  const tractor = new THREE.Group();
  const wheels = [];
  const addWheel = (radius, width, x, z) => {
    const w = makeWheel(mats, radius, width, radius > 0.5 ? 24 : 18);
    w.position.set(x, radius, z);
    w.userData.radius = radius;
    tractor.add(w);
    wheels.push(w);
  };
  addWheel(0.62, 0.44, -0.7, 0.8);
  addWheel(0.62, 0.44, -0.7, -0.8);
  addWheel(0.36, 0.26, 1.02, 0.68);
  addWheel(0.36, 0.26, 1.02, -0.68);

  const box = (w, h, d, x, y, z, radius = 0.06) => {
    const g = new RoundedBoxGeometry(w, h, d, 4, radius);
    g.translate(x, y, z);
    return g;
  };

  tractor.add(
    mesh(
      fuse([
        box(1.5, 0.62, 0.74, 0.74, 1.06, 0, 0.14), // hood
        box(1.25, 0.56, 1.1, -0.55, 0.98, 0, 0.1), // cab base
        box(1.36, 0.12, 1.24, -0.55, 2.13, 0, 0.05), // roof
      ]),
      mats.orange
    )
  );

  // fenders over the rear wheels
  const fenders = [];
  for (const z of [0.8, -0.8]) {
    const f = new THREE.CylinderGeometry(0.74, 0.74, 0.52, 28, 1, true, Math.PI * 0.5, Math.PI);
    f.rotateX(Math.PI / 2);
    f.translate(-0.7, 0.62, z);
    fenders.push(f);
  }
  tractor.add(mesh(fuse(fenders), mats.orangeShell));

  tractor.add(
    mesh(
      fuse([
        beam([-1.0, 0.62, 0], [1.5, 0.62, 0], 0.24, 0.5), // chassis
        box(0.08, 0.44, 0.6, 1.5, 1.04, 0, 0.02), // grille
        box(0.26, 0.26, 0.62, 1.58, 0.62, 0, 0.04), // front weight
        rod([1.02, 0.36, -0.6], [1.02, 0.36, 0.6], 0.05), // front axle
        rod([-0.7, 0.62, -0.7], [-0.7, 0.62, 0.7], 0.08), // rear axle
        rod([1.0, 1.36, 0.22], [1.0, 2.05, 0.22], 0.04), // exhaust
        rod([1.0, 2.0, 0.22], [1.0, 2.12, 0.22], 0.055),
        // cab pillars
        beam([-0.02, 1.25, 0.5], [-0.02, 2.08, 0.5], 0.07),
        beam([-0.02, 1.25, -0.5], [-0.02, 2.08, -0.5], 0.07),
        beam([-1.1, 1.25, 0.5], [-1.1, 2.08, 0.5], 0.07),
        beam([-1.1, 1.25, -0.5], [-1.1, 2.08, -0.5], 0.07),
        box(0.36, 0.42, 0.42, -0.78, 1.42, 0, 0.06), // seat
        beam([-1.2, 0.55, 0], [-1.55, 0.55, 0], 0.1, 0.14), // hitch
      ]),
      mats.steelDark
    )
  );

  const steering = new THREE.TorusGeometry(0.14, 0.022, 8, 20);
  steering.rotateY(Math.PI / 2);
  steering.rotateZ(-0.5);
  steering.translate(-0.22, 1.55, 0);
  tractor.add(mesh(steering, mats.dark));

  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.84, 0.98), mats.glass);
  glass.position.set(-0.56, 1.67, 0);
  tractor.add(glass);

  for (const z of [0.25, -0.25]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), mats.lamp);
    lamp.position.set(1.52, 1.22, z);
    tractor.add(lamp);
  }
  return { tractor, wheels };
}

/** Trailer facing +x, origin on the ground under its axle. The drawbar reaches x = +DRAWBAR. */
const DRAWBAR = 2.0;
function buildTrailer(mats) {
  const trailer = new THREE.Group();
  const wheels = [];
  for (const z of [0.82, -0.82]) {
    const w = makeWheel(mats, 0.36, 0.24, 18);
    w.position.set(-0.15, 0.36, z);
    w.userData.radius = 0.36;
    trailer.add(w);
    wheels.push(w);
  }
  const L = 2.4;
  const W = 1.36;
  const floorY = 0.66;
  const wallH = 0.56;
  const cx = -0.15;
  trailer.add(
    mesh(
      fuse([
        new THREE.BoxGeometry(L, 0.08, W).translate(cx, floorY, 0),
        new THREE.BoxGeometry(0.06, wallH, W).translate(cx - L / 2, floorY + wallH / 2, 0),
        new THREE.BoxGeometry(0.06, wallH, W).translate(cx + L / 2, floorY + wallH / 2, 0),
        new THREE.BoxGeometry(L, wallH, 0.06).translate(cx, floorY + wallH / 2, W / 2),
        new THREE.BoxGeometry(L, wallH, 0.06).translate(cx, floorY + wallH / 2, -W / 2),
        // top rail
        new THREE.BoxGeometry(L + 0.1, 0.07, 0.1).translate(cx, floorY + wallH, W / 2),
        new THREE.BoxGeometry(L + 0.1, 0.07, 0.1).translate(cx, floorY + wallH, -W / 2),
      ]),
      mats.trailer
    )
  );
  trailer.add(
    mesh(
      fuse([
        beam([cx - L / 2, 0.56, 0], [DRAWBAR, 0.56, 0], 0.1, 0.16),
        beam([cx + L / 2, 0.56, 0.5], [DRAWBAR - 0.1, 0.56, 0], 0.08, 0.1),
        beam([cx + L / 2, 0.56, -0.5], [DRAWBAR - 0.1, 0.56, 0], 0.08, 0.1),
        rod([-0.15, 0.36, -0.75], [-0.15, 0.36, 0.75], 0.06),
        beam([-0.15, 0.36, 0], [-0.15, 0.6, 0], 0.5, 0.3),
        // spreader housing at the back
        beam([cx - L / 2 - 0.3, 0.52, -0.5], [cx - L / 2 - 0.3, 0.52, 0.5], 0.3, 0.2),
      ]),
      mats.steelDark
    )
  );

  const load = makePile({
    radius: 1.12,
    height: 0.5,
    seed: 12,
    detail: 3,
    scatter: false,
    moundMaterial: mats.char,
    pieceMaterial: mats.pieces,
    pieces: { geometry: chunkGeometry(7), count: 190, colors: CHAR_COLORS, size: [0.06, 0.12] },
  });
  load.scale.set(1, 1, 0.56);
  load.position.set(cx, floorY + wallH - 0.2, 0);
  trailer.add(load);

  // spinning spreader discs
  const discs = [];
  for (const z of [0.32, -0.32]) {
    const disc = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 8), mats.yellow);
    disc.position.set(cx - L / 2 - 0.32, 0.4, z);
    trailer.add(disc);
    discs.push(disc);
  }
  return { trailer, wheels, discs, spreaderX: cx - L / 2 - 0.35 };
}

function buildField(mats) {
  const field = new THREE.Group();
  const rng = makeRng(29);
  const depth = FIELD.z1 - FIELD.z0;
  const cz = (FIELD.z0 + FIELD.z1) / 2;

  const slab = (x0, x1, material) => {
    const m = mesh(new THREE.BoxGeometry(x1 - x0, 0.2, depth), material, { cast: false });
    m.position.set((x0 + x1) / 2, FIELD_TOP - 0.1, cz);
    field.add(m);
  };
  slab(FIELD.x0, FIELD.split, mats.soil);
  slab(FIELD.split, FIELD.x1, mats.soilChar);

  // furrow ridges running along z
  const ridge = (x) => {
    const g = new THREE.CylinderGeometry(0.25, 0.25, depth - 0.3, 10, 48, true, Math.PI / 2, Math.PI);
    g.rotateX(Math.PI / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const n = fbm3((x + px) * 1.7, py * 3, (cz + pz) * 1.1, 3) - 0.5;
      pos.setXYZ(i, px + n * 0.07, Math.max(0, py) * 0.42 * (1 + n * 0.9), pz);
    }
    g.computeVertexNormals();
    g.translate(x, FIELD_TOP, cz);
    return g;
  };
  const planted = [];
  const bare = [];
  const ridgeXs = [];
  for (let x = FIELD.x0 + 0.5; x < FIELD.x1 - 0.3; x += RIDGE_STEP) {
    (x < FIELD.split ? planted : bare).push(ridge(x));
    if (x < FIELD.split - 0.3) ridgeXs.push(x);
  }
  const ridgeSoil = mats.soil.clone();
  ridgeSoil.side = THREE.DoubleSide;
  const ridgeChar = mats.soilChar.clone();
  ridgeChar.side = THREE.DoubleSide;
  field.add(mesh(fuse(planted), ridgeSoil));
  field.add(mesh(fuse(bare), ridgeChar));

  // young crop on the amended rows
  const sprouts = [[], []];
  for (const x of ridgeXs) {
    for (let z = FIELD.z0 + 0.5; z < FIELD.z1 - 0.3; z += 0.62) {
      const shade = range(rng, 0.85, 1.12);
      sprouts[Math.floor(rng() * 2)].push({
        p: new THREE.Vector3(x + range(rng, -0.05, 0.05), FIELD_TOP + 0.08, z + range(rng, -0.1, 0.1)),
        q: yaw(rng() * Math.PI * 2),
        s: range(rng, 0.75, 1.25),
        color: new THREE.Color(shade, shade, shade),
      });
    }
  }
  sprouts.forEach((items, i) => field.add(instanced(sproutGeometry(80 + i), mats.sprout, items)));

  // biochar already spread on the bare half
  const grains = [];
  for (let i = 0; i < 1100; i++) {
    const x = range(rng, FIELD.split + 0.3, FIELD.x1 - 0.3);
    const z = range(rng, FIELD.z0 + 0.3, FIELD.z1 - 0.3);
    grains.push({
      p: new THREE.Vector3(x, FIELD_TOP + range(rng, 0.03, 0.1), z),
      q: randomQuat(rng),
      s: range(rng, 0.04, 0.085),
      color: pick(rng, CHAR_COLORS),
    });
  }
  field.add(instanced(chunkGeometry(3), mats.pieces, grains, { cast: false }));

  // a few stones at the field margin
  const rock = rockGeometry(4);
  for (const [x, z, s] of [
    [1.5, 4.2, 1],
    [1.4, 4.9, 0.6],
    [9.9, 19.5, 0.8],
    [19.5, 9.5, 0.9],
    [1.5, 15.8, 0.7],
  ]) {
    const r = mesh(rock, mats.matte);
    r.position.set(x, 0, z);
    r.rotation.y = rng() * 6;
    r.scale.setScalar(s);
    field.add(r);
  }
  return field;
}

export function buildSoil(mats) {
  const group = new THREE.Group();
  group.add(buildField(mats));

  const { tractor, wheels: tractorWheels } = buildTractor(mats);
  const { trailer, wheels: trailerWheels, discs, spreaderX } = buildTrailer(mats);
  group.add(tractor, trailer);

  // closed loop the tractor drives: up one lane, back down the next
  const y = FIELD_TOP + 0.05;
  const path = new THREE.CatmullRomCurve3(
    [
      [12.6, 5.6],
      [12.6, 10.5],
      [12.6, 15.4],
      [13.4, 17.3],
      [14.7, 17.9],
      [16.0, 17.3],
      [16.8, 15.4],
      [16.8, 10.5],
      [16.8, 5.6],
      [16.0, 3.9],
      [14.7, 3.4],
      [13.4, 3.9],
    ].map(([x, z]) => new THREE.Vector3(x, y, z)),
    true,
    'catmullrom',
    0.5
  );
  const pathLength = path.getLength();
  const speed = 1.5;
  let u = 0.12;

  // char thrown from the spreader
  const POOL = 90;
  const spray = new THREE.InstancedMesh(chunkGeometry(9), mats.char, POOL);
  spray.frustumCulled = false;
  spray.castShadow = true;
  const rng = makeRng(77);
  const bits = Array.from({ length: POOL }, () => ({
    p: new THREE.Vector3(0, -10, 0),
    v: new THREE.Vector3(),
    life: 0,
    size: range(rng, 0.035, 0.07),
    q: randomQuat(rng),
  }));
  group.add(spray);
  let emit = 0;
  let next = 0;

  const pos = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const hitch = new THREE.Vector3();
  const axle = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const back = new THREE.Vector3();
  const sideways = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const s = new THREE.Vector3();

  function update(dt) {
    u = (u + (speed * dt) / pathLength) % 1;
    path.getPointAt(u, pos);
    path.getTangentAt(u, tan);
    tractor.position.copy(pos);
    tractor.rotation.y = Math.atan2(-tan.z, tan.x);

    hitch.copy(pos).addScaledVector(tan, -1.55);
    path.getPointAt((u - (1.55 + DRAWBAR) / pathLength + 1) % 1, axle);
    dir.subVectors(hitch, axle).setY(0).normalize();
    trailer.position.copy(hitch).addScaledVector(dir, -DRAWBAR);
    trailer.position.y = y;
    trailer.rotation.y = Math.atan2(-dir.z, dir.x);

    const roll = speed * dt;
    for (const w of tractorWheels) w.rotation.z -= roll / w.userData.radius;
    for (const w of trailerWheels) w.rotation.z -= roll / w.userData.radius;
    discs[0].rotation.y += dt * 14;
    discs[1].rotation.y -= dt * 14;

    // emit
    back.copy(dir).negate();
    sideways.set(-dir.z, 0, dir.x);
    emit += dt * 46;
    while (emit >= 1) {
      emit -= 1;
      const b = bits[next];
      next = (next + 1) % POOL;
      b.p.copy(trailer.position).addScaledVector(dir, spreaderX).setY(y + 0.42);
      b.v
        .copy(back)
        .multiplyScalar(range(rng, 0.6, 1.8))
        .addScaledVector(sideways, range(rng, -2.1, 2.1));
      b.v.y = range(rng, 0.6, 1.9);
      b.life = 1.6;
    }
    for (let i = 0; i < POOL; i++) {
      const b = bits[i];
      if (b.life > 0) {
        b.life -= dt;
        if (b.p.y > FIELD_TOP + 0.06) {
          b.v.y -= 7.5 * dt;
          b.p.addScaledVector(b.v, dt);
          if (b.p.y < FIELD_TOP + 0.06) b.p.y = FIELD_TOP + 0.06;
        }
        s.setScalar(b.size * Math.min(1, b.life / 0.3));
      } else {
        s.setScalar(0.0001);
      }
      m.compose(b.p, b.q, s);
      spray.setMatrixAt(i, m);
    }
    spray.instanceMatrix.needsUpdate = true;
  }
  update(0);

  return { group, update };
}
