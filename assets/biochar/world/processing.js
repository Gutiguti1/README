import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BARN, CONVEYOR, PLATEAU_Y } from '../layout.js?v=20261216b';
import { makeRng, range, pick, mesh, fuse, instanced, boxProjectUVs } from '../util.js?v=20261216b';
import { makeClayBale, makeClayFence } from './props.js?v=20261216b';
import { makeBiomassConveyor } from './conveyor.js?v=20261216b';

/** 2D Quonset arch outline in XY plane (centered on x=0, resting at y=floor). */
function archShape(target, radius, wall, floor = 0) {
  target.moveTo(-radius, floor);
  target.lineTo(-radius, wall);
  target.absarc(0, wall, radius, Math.PI, 0, true);
  target.lineTo(radius, floor);
  target.closePath();
  return target;
}

/**
 * Handcrafted satin silver-gray clay Quonset hut barn.
 * Local coordinates: barrel axis runs along +x (from -length/2 to +length/2),
 * open dark arched doorway faces +x, conveyor & window sit on the +z side wall.
 */
function buildClayBarn(mats) {
  const { radius: R, wall, length } = BARN;
  const barn = new THREE.Group();
  barn.position.set(BARN.x, BARN.y, BARN.z);

  const extrudeAlongX = (shape, depth, bevel = 0.16) => {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 6,
      curveSegments: 36,
    });
    // ExtrudeGeometry extrudes along +z -> rotateY(PI/2) maps local +z to +x and local +x to -z
    g.rotateY(Math.PI / 2);
    g.computeVertexNormals();
    return boxProjectUVs(g, 0.16);
  };

  // Smooth rounded stone foundation plinth underneath the barn
  const plinth = mesh(
    new RoundedBoxGeometry(length + 0.55, 0.34, R * 2 + 0.55, 4, 0.12),
    mats.pad,
    { cast: true, receive: true }
  );
  plinth.position.set(0, 0.05, 0);
  barn.add(plinth);

  // Main outer satin silver-gray clay barrel shell (hollow arched tube so interior is deeply recessed)
  const shellThickness = 0.42;
  const outerShellShape = archShape(new THREE.Shape(), R, wall, 0);
  outerShellShape.holes.push(archShape(new THREE.Path(), R - shellThickness, wall, 0.08));
  const shellGeo = extrudeAlongX(outerShellShape, length - 0.36, 0.18);
  shellGeo.translate(-(length - 0.36) / 2, 0.08, 0);
  barn.add(mesh(shellGeo, mats.silverClay));

  // Solid rounded back wall (-x end)
  const backShape = archShape(new THREE.Shape(), R - 0.06, wall, 0);
  const backGeo = extrudeAlongX(backShape, 0.45, 0.16);
  backGeo.translate(-length / 2, 0.08, 0);
  barn.add(mesh(backGeo, mats.silverClay));

  // Deep dark recessed interior lining so the open doorway reads rich and dramatic
  const innerBackingShape = archShape(new THREE.Shape(), R - shellThickness + 0.04, wall, 0);
  const innerGeo = extrudeAlongX(innerBackingShape, 0.3, 0);
  innerGeo.translate(-length / 2 + 0.65, 0.08, 0);
  barn.add(mesh(innerGeo, mats.interiorDark, { cast: false, receive: false }));

  // Dark arched inner tunnel walls just behind the doorway
  const tunnelShape = archShape(new THREE.Shape(), R - shellThickness + 0.03, wall, 0);
  tunnelShape.holes.push(archShape(new THREE.Path(), R - shellThickness - 0.06, wall, 0.08));
  const tunnelGeo = extrudeAlongX(tunnelShape, length - 1.1, 0);
  tunnelGeo.translate(-length / 2 + 0.75, 0.08, 0);
  barn.add(mesh(tunnelGeo, mats.interiorDark, { cast: false, receive: false }));

  // Dark interior floor inside the doorway
  const darkFloor = mesh(
    new THREE.BoxGeometry(length - 0.8, 0.1, (R - shellThickness) * 2),
    mats.interiorDark,
    { cast: false, receive: false }
  );
  darkFloor.position.set(0.1, 0.21, 0);
  barn.add(darkFloor);

  // Two plump raised structural clay ribs arching over the Quonset barrel + front doorway lip
  const ribParts = [];
  for (const rx of [-0.95, 1.35]) {
    const ribShape = archShape(new THREE.Shape(), R + 0.13, wall, 0);
    ribShape.holes.push(archShape(new THREE.Path(), R - 0.08, wall, 0.08));
    const rib = extrudeAlongX(ribShape, 0.28, 0.1);
    rib.translate(rx - 0.14, 0.08, 0);
    ribParts.push(rib);
  }
  // Thick rounded front arch surround lip at +x
  const frontLipShape = archShape(new THREE.Shape(), R + 0.15, wall, 0);
  frontLipShape.holes.push(archShape(new THREE.Path(), R - shellThickness - 0.02, wall, 0.08));
  const frontLip = extrudeAlongX(frontLipShape, 0.26, 0.12);
  frontLip.translate(length / 2 - 0.24, 0.08, 0);
  ribParts.push(frontLip);
  barn.add(mesh(fuse(ribParts), mats.silverClay));

  // Small recessed square side window/vent on the +z wall (facing down-left toward viewer)
  const winX = 1.05;
  const winY = 1.55;
  const winFrame = mesh(new RoundedBoxGeometry(1.05, 1.05, 0.28, 4, 0.09), mats.silverClay);
  winFrame.position.set(winX, winY, R + 0.14);
  barn.add(winFrame);

  const winPane = mesh(new RoundedBoxGeometry(0.68, 0.68, 0.18, 3, 0.05), mats.interiorDark, { cast: false });
  winPane.position.set(winX, winY, R + 0.24);
  barn.add(winPane);

  // Side conveyor intake collar/hood on the +z wall where the biomass ramp enters
  const chuteX = CONVEYOR.to[0] - BARN.x;
  const chuteY = CONVEYOR.to[1] - BARN.y;
  const hood = mesh(new RoundedBoxGeometry(1.65, 1.25, 0.62, 4, 0.12), mats.silverClay);
  hood.position.set(chuteX, chuteY + 0.1, R - 0.12);
  barn.add(hood);

  const mouth = mesh(new RoundedBoxGeometry(1.22, 0.78, 0.2, 3, 0.06), mats.interiorDark, { cast: false });
  mouth.position.set(chuteX, chuteY + 0.06, R + 0.15);
  barn.add(mouth);

  return barn;
}

/** Loose heap of clay straw/twigs sitting beside the foreground bales on the plateau. */
function buildLooseTwigs(mats, cx, cy, cz) {
  const rng = makeRng(88);
  const count = 48;
  const geo = new THREE.CapsuleGeometry(0.048, 0.5, 4, 7);
  geo.rotateZ(Math.PI / 2);
  const colors = ['#8b6233', '#a67b3d', '#6e4b25', '#c19448'];
  const items = [];
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 1.15;
    items.push({
      p: new THREE.Vector3(cx + Math.cos(a) * r, cy + range(rng, 0.04, 0.28) * (1 - r / 1.4), cz + Math.sin(a) * r),
      q: new THREE.Quaternion().setFromEuler(
        new THREE.Euler(range(rng, -0.35, 0.35), rng() * Math.PI * 2, range(rng, -0.3, 0.3))
      ),
      s: new THREE.Vector3(range(rng, 0.75, 1.45), range(rng, 0.8, 1.2), range(rng, 0.8, 1.2)),
      color: pick(rng, colors),
    });
  }
  return instanced(geo, mats.twigPieces, items);
}

export function buildProcessing(mats) {
  const group = new THREE.Group();
  group.add(buildClayBarn(mats));

  // Animated sloped biomass conveyor ramp on the +z side of the barn
  const conveyor = makeBiomassConveyor({
    from: CONVEYOR.from,
    to: CONVEYOR.to,
    width: 1.24,
    ground: PLATEAU_Y,
    speed: 0.9,
    mats,
    seed: 3,
  });
  group.add(conveyor.group);

  // Stacked pyramid of plump clay round straw bales right outside the barn's +x open doorway.
  // Bales lie along +x (spiral circular ends face +x down-right), lined up along z.
  const R = 0.68;
  const L = 1.62;
  const stackBaseX = -2.7;
  const stackCenterZ = -10.8;
  const rowZStep = R * 2.02;
  const tierY = R * 1.68;

  // Bottom tier: 3 bales side-by-side along z (2 columns deep along x -> 6 bales on bottom, 4 on top)
  for (const colX of [stackBaseX - L * 0.54, stackBaseX + L * 0.54]) {
    for (let i = -1; i <= 1; i++) {
      const bale = makeClayBale(mats, { radius: R, length: L });
      bale.position.set(colX, PLATEAU_Y, stackCenterZ + i * rowZStep);
      group.add(bale);
    }
    // Second tier: 2 bales nestled in the valleys on top
    for (const zi of [-0.5, 0.5]) {
      const bale = makeClayBale(mats, { radius: R, length: L });
      bale.position.set(colX, PLATEAU_Y + tierY, stackCenterZ + zi * rowZStep);
      group.add(bale);
    }
    // Top crest bale completing the classic 3-2-1 pyramid
    const crest = makeClayBale(mats, { radius: R, length: L });
    crest.position.set(colX, PLATEAU_Y + tierY * 2, stackCenterZ);
    group.add(crest);
  }

  // Two extra plump clay straw bales resting near the front-left of the plateau yard
  for (const [bx, bz, rot] of [
    [-7.4, -5.6, 0.06],
    [-6.1, -4.75, -0.05],
  ]) {
    const bale = makeClayBale(mats, { radius: 0.72, length: 1.75 });
    bale.position.set(bx, PLATEAU_Y, bz);
    bale.rotation.y = rot;
    group.add(bale);
  }

  // Loose straw/twig scatter beside the front bales
  group.add(buildLooseTwigs(mats, -5.0, PLATEAU_Y, -5.3));

  // Low rustic handcrafted clay wooden fence along the back-right rim of the plateau
  const fencePosts = [
    [-4.8, PLATEAU_Y, -17.3],
    [-3.1, PLATEAU_Y, -17.3],
    [-1.4, PLATEAU_Y, -17.3],
    [0.2, PLATEAU_Y, -16.9],
  ];
  group.add(makeClayFence(mats, fencePosts, { height: 0.78 }));

  return { group, update: conveyor.update };
}
