import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BARN, BALES, HARVEST_PILE, CONVEYOR } from '../layout.js';
import { beam, mesh, fuse, faceted } from '../util.js';
import { makePile, makeBale, chipGeometry } from './props.js';
import { makeConveyor } from './conveyor.js';

/** Cross-section of the barn: short straight walls with a half-round roof. */
function archProfile(radius, wall, arcSteps = 48, wallSteps = 4) {
  const pts = [];
  for (let i = 0; i < wallSteps; i++) {
    pts.push({ x: -radius, y: (wall * i) / wallSteps, nx: -1, ny: 0 });
  }
  for (let i = 0; i <= arcSteps; i++) {
    const a = Math.PI - (Math.PI * i) / arcSteps;
    pts.push({ x: Math.cos(a) * radius, y: wall + Math.sin(a) * radius, nx: Math.cos(a), ny: Math.sin(a) });
  }
  for (let i = wallSteps - 1; i >= 0; i--) {
    pts.push({ x: radius, y: (wall * i) / wallSteps, nx: 1, ny: 0 });
  }
  let s = 0;
  pts.forEach((p, i) => {
    if (i > 0) s += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
    p.s = s;
  });
  return pts;
}

/** Corrugated sheet-metal shell: the profile swept along z with ribs running over the arch. */
function corrugatedShell(radius, wall, length, period = 0.3, depth = 0.05) {
  const profile = archProfile(radius, wall);
  const rows = Math.round(length / period) * 8;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let j = 0; j <= rows; j++) {
    const z = -length / 2 + (length * j) / rows;
    const k = depth * Math.cos((z / period) * Math.PI * 2);
    for (const p of profile) {
      pos.push(p.x + p.nx * k, p.y + p.ny * k, z);
      uv.push(p.s, j / rows);
    }
  }
  const m = profile.length;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < m - 1; i++) {
      const a = j * m + i;
      const b = a + 1;
      const c = a + m;
      const d = c + 1;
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

function archOutline(target, radius, wall, floor = 0) {
  target.moveTo(-radius, floor);
  target.lineTo(-radius, wall);
  target.absarc(0, wall, radius, Math.PI, 0, true);
  target.lineTo(radius, floor);
  target.closePath();
  return target;
}

function buildBarn(mats) {
  const { radius: R, wall, length } = BARN;
  const barn = new THREE.Group();
  barn.position.set(BARN.x, 0, BARN.z);

  barn.add(mesh(corrugatedShell(R, wall, length), mats.barn));

  const door = { half: 2.7, straight: 1.5 };
  const extrude = (shape, depth) =>
    new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 40 });

  // front wall with the big arched doorway
  const front = archOutline(new THREE.Shape(), R - 0.03, wall, -0.2);
  front.holes.push(archOutline(new THREE.Path(), door.half, door.straight, 0));
  const frontWall = mesh(extrude(front, 0.14), mats.barnFlat);
  frontWall.position.z = length / 2 - 0.16;
  barn.add(frontWall);

  // back wall
  const backWall = mesh(extrude(archOutline(new THREE.Shape(), R - 0.03, wall, -0.2), 0.14), mats.barnFlat);
  backWall.position.z = -length / 2 + 0.02;
  barn.add(backWall);

  // light trim: door surround and the roof edge at both ends
  const surround = archOutline(new THREE.Shape(), door.half + 0.24, door.straight, -0.2);
  surround.holes.push(archOutline(new THREE.Path(), door.half, door.straight, 0));
  const surroundGeo = extrude(surround, 0.26);
  surroundGeo.translate(0, 0, length / 2 - 0.18);

  const edge = archOutline(new THREE.Shape(), R + 0.12, wall, -0.2);
  edge.holes.push(archOutline(new THREE.Path(), R - 0.1, wall, 0));
  const edgeFront = extrude(edge, 0.22);
  edgeFront.translate(0, 0, length / 2 - 0.12);
  const edgeBack = extrude(edge, 0.22);
  edgeBack.translate(0, 0, -length / 2 - 0.1);
  barn.add(mesh(fuse([surroundGeo, edgeFront, edgeBack]), mats.trim));

  // floor slab and apron in front of the door
  const floor = mesh(new THREE.BoxGeometry(R * 2 - 0.1, 0.12, length), mats.concrete, { cast: false });
  floor.position.y = 0;
  barn.add(floor);
  const apron = mesh(new THREE.BoxGeometry(6.6, 0.1, 1.9), mats.concrete, { cast: false });
  apron.position.set(0, 0, length / 2 + 0.85);
  barn.add(apron);

  // shredder inside, visible through the doorway
  const shredder = new THREE.Group();
  shredder.position.set(-0.7, 0.06, 0.6);
  const body = mesh(new RoundedBoxGeometry(2.1, 1.45, 1.5, 4, 0.1), mats.machine);
  body.position.y = 1.05;
  shredder.add(body);
  const funnel = new THREE.CylinderGeometry(1.05, 0.5, 0.85, 4, 1, true);
  funnel.rotateY(Math.PI / 4);
  const funnelMesh = mesh(faceted(funnel), mats.steel);
  funnelMesh.position.y = 2.2;
  shredder.add(funnelMesh);
  const motor = new THREE.CylinderGeometry(0.34, 0.34, 0.9, 20);
  motor.rotateZ(Math.PI / 2);
  const motorMesh = mesh(motor, mats.yellow);
  motorMesh.position.set(-1.45, 0.7, 0.2);
  shredder.add(motorMesh);
  shredder.add(
    mesh(
      fuse([
        beam([-0.9, 0, -0.6], [-0.9, 0.35, -0.6], 0.14),
        beam([0.9, 0, -0.6], [0.9, 0.35, -0.6], 0.14),
        beam([-0.9, 0, 0.6], [-0.9, 0.35, 0.6], 0.14),
        beam([0.9, 0, 0.6], [0.9, 0.35, 0.6], 0.14),
        // chute from the shredder up to the conveyor that leaves through the wall
        beam([0.9, 1.6, 0.4], [3.8, 3.35, 0.4], 0.5, 0.7),
      ]),
      mats.steelDark
    )
  );
  barn.add(shredder);

  const chips = makePile({
    radius: 1.3,
    height: 0.75,
    seed: 4,
    moundMaterial: mats.biomass,
    pieceMaterial: mats.pieces,
    pieces: {
      geometry: chipGeometry(),
      count: 240,
      colors: ['#b9853a', '#9a682a', '#cf9d4b', '#7d5522'],
      size: [0.1, 0.2],
    },
  });
  chips.position.set(1.7, 0.06, 2.6);
  barn.add(chips);

  // housing where the conveyor comes out through the roof
  const exitZ = CONVEYOR.from[2] - BARN.z;
  const housing = mesh(new RoundedBoxGeometry(1.5, 1.3, 1.8, 3, 0.06), mats.barnFlat);
  housing.position.set(R - 0.55, CONVEYOR.from[1] - 0.05, exitZ);
  barn.add(housing);
  const mouth = mesh(new THREE.BoxGeometry(0.04, 0.72, 1.36), mats.dark, { cast: false });
  mouth.position.set(R + 0.2, CONVEYOR.from[1] + 0.12, exitZ);
  barn.add(mouth);

  return barn;
}

export function buildProcessing(mats) {
  const group = new THREE.Group();
  group.add(buildBarn(mats));

  // harvested residue waiting outside the door
  const harvest = makePile({
    radius: HARVEST_PILE.r,
    height: 0.95,
    seed: 2,
    moundMaterial: mats.harvest,
    pieceMaterial: mats.pieces,
    pieces: {
      geometry: new THREE.CapsuleGeometry(0.32, 1.1, 3, 8),
      count: 300,
      colors: ['#e9c545', '#d9a92f', '#f2d867', '#c7b24a', '#b8c35a'],
      size: [0.14, 0.2],
    },
  });
  harvest.position.set(HARVEST_PILE.x, 0, HARVEST_PILE.z);
  group.add(harvest);

  for (const b of BALES) {
    const bale = makeBale(mats);
    bale.position.set(b.x, 0, b.z);
    bale.rotation.y = b.r;
    group.add(bale);
  }

  // small stack of pallets beside the yard
  const pallets = [];
  for (let i = 0; i < 3; i++) {
    const y = 0.05 + i * 0.16;
    for (let k = -2; k <= 2; k++) pallets.push(beam([-0.55, y + 0.1, k * 0.24], [0.55, y + 0.1, k * 0.24], 0.03, 0.18));
    for (const z of [-0.5, 0, 0.5]) pallets.push(beam([-0.55, y + 0.04, z], [0.55, y + 0.04, z], 0.09, 0.09));
  }
  const palletMesh = mesh(fuse(pallets), new THREE.MeshStandardMaterial({ color: '#b98b55', roughness: 0.9 }));
  palletMesh.position.set(-14.6, 0, -4.4);
  palletMesh.rotation.y = 0.3;
  group.add(palletMesh);

  const conveyor = makeConveyor({
    from: CONVEYOR.from,
    to: CONVEYOR.to,
    width: 1.15,
    mats,
    legs: [0.22, 0.52, 0.84],
    speed: 1.5,
    drop: 0.85,
    seed: 3,
    lumps: {
      count: 110,
      colors: ['#a8732c', '#8c5d22', '#c08a3a', '#7a4f1d'],
      size: [0.09, 0.19],
    },
  });
  group.add(conveyor.group);

  return { group, update: conveyor.update };
}
