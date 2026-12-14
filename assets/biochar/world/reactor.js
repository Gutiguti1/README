import * as THREE from 'three';
import { PAD, HOPPER, KILN, CHAR_CONVEYOR, CHAR_PILE, SACKS, TROUGH, DETAIL_LAYER } from '../layout.js';
import { beam, rod, mesh, fuse, faceted } from '../util.js';
import { makePile, makeSack, makeCabinet, chunkGeometry, chipGeometry } from './props.js';
import { makeConveyor } from './conveyor.js';

const CHAR_COLORS = ['#1b1a19', '#262422', '#121110', '#2e2b28'];

function buildHopper(mats) {
  const hopper = new THREE.Group();
  hopper.position.set(HOPPER.x, PAD.top, HOPPER.z);

  const bin = new THREE.CylinderGeometry(1.5, 0.42, 1.25, 4, 1, true);
  bin.rotateY(Math.PI / 4);
  bin.translate(0, 1.4, 0);
  const collar = new THREE.CylinderGeometry(1.5, 1.5, 0.36, 4, 1, true);
  collar.rotateY(Math.PI / 4);
  collar.translate(0, 2.205, 0);
  hopper.add(mesh(fuse([faceted(bin), faceted(collar)]), mats.steel));

  const h = 1.06; // half the side of the square bin
  const rimY = 2.4;
  const legY = 2.03;
  const frame = [
    beam([-h, rimY, -h], [h, rimY, -h], 0.1),
    beam([-h, rimY, h], [h, rimY, h], 0.1),
    beam([-h, rimY, -h], [-h, rimY, h], 0.1),
    beam([h, rimY, -h], [h, rimY, h], 0.1),
  ];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      frame.push(beam([sx * h, 0, sz * h], [sx * h, legY, sz * h], 0.12));
    }
    frame.push(beam([sx * h, 0.25, -h], [sx * h, 1.2, h], 0.06));
    frame.push(beam([-h, 0.9, sx * h], [h, 0.9, sx * h], 0.07));
  }
  hopper.add(mesh(fuse(frame), mats.frame));

  const heap = makePile({
    radius: 0.98,
    height: 0.36,
    seed: 6,
    detail: 3,
    scatter: false,
    moundMaterial: mats.biomass,
    pieceMaterial: mats.pieces,
    pieces: {
      geometry: chipGeometry(),
      count: 150,
      colors: ['#b9853a', '#9a682a', '#cf9d4b', '#7d5522'],
      size: [0.09, 0.17],
    },
  });
  heap.position.y = 1.98;
  hopper.add(heap);

  return hopper;
}

function buildKiln(mats) {
  const kiln = new THREE.Group();
  kiln.position.set(0, KILN.y, KILN.z);
  const r = KILN.r;
  const length = KILN.x1 - KILN.x0;
  const cx = (KILN.x0 + KILN.x1) / 2;
  const floor = PAD.top - KILN.y;
  const alongX = (g, x = 0) => {
    g.rotateZ(Math.PI / 2);
    g.translate(x, 0, 0);
    return g;
  };

  // --- rotating drum
  const drum = new THREE.Group();
  drum.position.x = cx;
  drum.add(mesh(alongX(new THREE.CylinderGeometry(r, r, length, 72, 1)), mats.stainless));

  const dark = [];
  for (const x of [-2.8, 0.35, 2.8]) {
    dark.push(alongX(new THREE.CylinderGeometry(r + 0.13, r + 0.13, 0.3, 72), x));
  }
  const gearX = -1.5;
  dark.push(alongX(new THREE.CylinderGeometry(r + 0.1, r + 0.1, 0.26, 72), gearX));
  const teeth = 52;
  for (let i = 0; i < teeth; i++) {
    const tooth = new THREE.BoxGeometry(0.26, 0.14, 0.1);
    tooth.translate(gearX, r + 0.19, 0);
    tooth.rotateX((i / teeth) * Math.PI * 2);
    dark.push(tooth);
  }
  drum.add(mesh(fuse(dark), mats.steelDark));

  const seams = [];
  for (let i = 0; i < 8; i++) {
    const seam = new THREE.BoxGeometry(length - 0.3, 0.035, 0.09);
    seam.translate(0, r + 0.006, 0);
    seam.rotateX((i / 8) * Math.PI * 2);
    seams.push(seam);
  }
  drum.add(mesh(fuse(seams), mats.steel, { cast: false }));
  kiln.add(drum);

  // --- fixed hoods at each end
  const inletX = KILN.x0 - 0.15;
  const outletX = KILN.x1 + 0.3;
  kiln.add(
    mesh(
      fuse([
        alongX(new THREE.CylinderGeometry(r + 0.24, r + 0.24, 0.7, 64), inletX),
        alongX(new THREE.CylinderGeometry(r + 0.26, r + 0.26, 1.0, 64), outletX),
        // discharge spout under the outlet hood
        beam([outletX - 0.1, -1.05, 1.0], [outletX - 0.1, -0.85, 1.75], 0.7, 0.5),
      ]),
      mats.frame
    )
  );

  // --- chimney
  const stackTop = r + 3.05;
  kiln.add(
    mesh(
      fuse([
        rod([outletX, r, 0], [outletX, stackTop, 0], 0.27, 28),
        rod([outletX, r + 0.2, 0], [outletX, r + 0.42, 0], 0.4, 28),
        rod([outletX, stackTop - 0.12, 0], [outletX, stackTop, 0], 0.33, 28),
      ]),
      mats.stainless
    )
  );

  // --- saddle stands with support rollers
  const stands = [];
  const rollers = [];
  const reach = r + 0.13 + 0.28;
  const ang = (40 * Math.PI) / 180;
  for (const x of [cx - 2.8, cx + 2.8]) {
    stands.push(beam([x, floor, 0], [x, floor + 0.5, 0], 0.7, 3.3));
    for (const side of [-1, 1]) {
      const y = -reach * Math.cos(ang);
      const z = side * reach * Math.sin(ang);
      rollers.push(alongX(new THREE.CylinderGeometry(0.28, 0.28, 0.42, 24), 0).translate(x, y, z));
      stands.push(beam([x, floor + 0.4, z], [x, y - 0.05, z], 0.5, 0.34));
    }
  }
  // drive motor base
  stands.push(beam([cx + gearX + 0.55, floor, 1.5], [cx + gearX + 0.55, floor + 0.45, 1.5], 1.5, 0.8));
  kiln.add(mesh(fuse(stands), mats.frame));

  const pinionY = -(r + 0.26 + 0.24) * Math.cos((50 * Math.PI) / 180);
  const pinionZ = (r + 0.26 + 0.24) * Math.sin((50 * Math.PI) / 180);
  rollers.push(alongX(new THREE.CylinderGeometry(0.24, 0.24, 0.3, 20), 0).translate(cx + gearX, pinionY, pinionZ));
  kiln.add(mesh(fuse(rollers), mats.steelDark));
  kiln.add(
    mesh(
      alongX(new THREE.CylinderGeometry(0.3, 0.3, 0.95, 24), 0).translate(cx + gearX + 0.75, pinionY, pinionZ),
      mats.yellow
    )
  );

  // --- syngas line running back along the drum to the inlet
  const pipeY = r + 0.48;
  const pipe = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      [
        [outletX - 0.25, r + 0.15, 0.5],
        [outletX - 0.45, pipeY - 0.05, 0.62],
        [outletX - 1.2, pipeY, 0.65],
        [inletX + 1.2, pipeY, 0.65],
        [inletX + 0.3, pipeY - 0.05, 0.62],
        [inletX + 0.1, r + 0.15, 0.5],
      ].map((p) => new THREE.Vector3(...p)),
      false,
      'catmullrom',
      0.2
    ),
    120,
    0.07,
    12
  );
  kiln.add(mesh(pipe, mats.copper));

  return { kiln, drum, stackTop: KILN.y + stackTop, stackX: outletX };
}

function buildFlame(mats, x, y, z) {
  const flame = new THREE.Group();
  flame.position.set(x, y, z);

  // teardrop: narrow at the pipe, swelling, then drawn out to a point
  const layer = (radius, height, color, opacity) => {
    const profile = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const r = radius * Math.sin(Math.PI * Math.pow(t, 0.55)) * (1 - 0.3 * t) + 0.001;
      profile.push(new THREE.Vector2(r, t * height));
    }
    const m = new THREE.Mesh(
      new THREE.LatheGeometry(profile, 24),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    flame.add(m);
    return m;
  };
  const layers = [
    layer(0.3, 1.15, '#ff5a0c', 0.55),
    layer(0.21, 0.82, '#ff9a1f', 0.8),
    layer(0.12, 0.5, '#ffe48a', 0.95),
  ];

  // soft halo: a single point sprite (points are skipped by the contact-shading pass)
  const glow = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0.45, 0], 3)),
    new THREE.PointsMaterial({
      map: mats.tex.glow,
      color: '#ff8a2a',
      size: 12,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.frustumCulled = false;
  glow.layers.set(DETAIL_LAYER); // mirrored in the water it reads as an orange smudge
  flame.add(glow);

  const light = new THREE.PointLight('#ff9440', 24, 10, 2);
  light.position.y = 0.5;
  flame.add(light);
  return { flame, layers, light, glow };
}

function buildTrough(mats) {
  const { w, d } = TROUGH;
  const h = 0.62;
  const t = 0.16;
  const trough = new THREE.Group();
  trough.position.set(TROUGH.x, 0, TROUGH.z);
  trough.add(
    mesh(
      fuse([
        beam([-w / 2, h / 2, -d / 2 + t / 2], [w / 2, h / 2, -d / 2 + t / 2], h, t),
        beam([-w / 2, h / 2, d / 2 - t / 2], [w / 2, h / 2, d / 2 - t / 2], h, t),
        beam([-w / 2 + t / 2, h / 2, -d / 2], [-w / 2 + t / 2, h / 2, d / 2], t, h),
        beam([w / 2 - t / 2, h / 2, -d / 2], [w / 2 - t / 2, h / 2, d / 2], t, h),
        new THREE.BoxGeometry(w - 0.1, 0.1, d - 0.1).translate(0, 0.05, 0),
      ]),
      mats.concrete
    )
  );
  const water = mesh(new THREE.BoxGeometry(w - t * 2, 0.04, d - t * 2), mats.troughWater, { cast: false });
  water.position.y = h - 0.12;
  trough.add(water);
  return trough;
}

export function buildReactor(mats) {
  const group = new THREE.Group();

  const pad = mesh(
    new THREE.BoxGeometry(PAD.x1 - PAD.x0, PAD.top + 0.1, PAD.z1 - PAD.z0),
    mats.concrete,
    { cast: false }
  );
  pad.position.set((PAD.x0 + PAD.x1) / 2, PAD.top / 2 - 0.05, (PAD.z0 + PAD.z1) / 2);
  group.add(pad);

  group.add(buildHopper(mats));

  // inclined feed auger from the hopper into the kiln, with its motor
  const augerFrom = [HOPPER.x, PAD.top + 0.7, HOPPER.z];
  const augerTo = [KILN.x0 + 0.05, KILN.y - 0.35, KILN.z];
  group.add(mesh(rod(augerFrom, augerTo, 0.3, 24), mats.steelDark));
  group.add(mesh(rod([HOPPER.x - 0.75, PAD.top + 0.42, HOPPER.z], [HOPPER.x - 0.1, PAD.top + 0.66, HOPPER.z], 0.24, 20), mats.yellow));

  const { kiln, drum, stackTop, stackX } = buildKiln(mats);
  group.add(kiln);

  const { flame, layers, light, glow } = buildFlame(mats, stackX, stackTop - 0.05, KILN.z);
  group.add(flame);

  const conveyor = makeConveyor({
    from: CHAR_CONVEYOR.from,
    to: CHAR_CONVEYOR.to,
    width: 0.75,
    mats,
    legs: [0.5, 0.93],
    speed: 0.9,
    drop: 0.95,
    seed: 8,
    lumps: { count: 44, colors: CHAR_COLORS, size: [0.07, 0.13] },
  });
  group.add(conveyor.group);

  const pile = makePile({
    radius: CHAR_PILE.r,
    height: 1.0,
    seed: 9,
    moundMaterial: mats.char,
    pieceMaterial: mats.pieces,
    pieces: { geometry: chunkGeometry(5), count: 420, colors: CHAR_COLORS, size: [0.07, 0.15] },
  });
  pile.position.set(CHAR_PILE.x, 0, CHAR_PILE.z);
  group.add(pile);

  SACKS.forEach((s, i) => {
    const sack = makeSack(mats, i + 1);
    sack.position.set(s.x, 0, s.z);
    sack.rotation.y = s.r;
    group.add(sack);
  });

  group.add(buildTrough(mats));

  const cabinet = makeCabinet(mats);
  cabinet.position.set(10.6, PAD.top, -7.75);
  group.add(cabinet);

  function update(dt, time) {
    drum.rotation.x += dt * 0.3;
    conveyor.update(dt, time);
    const a = Math.sin(time * 17.0) * 0.5 + Math.sin(time * 29.3 + 1.7) * 0.3 + Math.sin(time * 7.1) * 0.2;
    layers.forEach((m, i) => {
      const k = 1 + a * (0.16 + i * 0.05);
      m.scale.set(1 + Math.sin(time * 23 + i) * 0.07, k, 1 + Math.cos(time * 19 + i) * 0.07);
      m.rotation.y = time * (1.5 + i);
    });
    light.intensity = 22 + a * 9;
    glow.material.size = 12 + a * 1.6;
  }

  return { group, update };
}
