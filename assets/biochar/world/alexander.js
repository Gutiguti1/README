import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { beam, mesh, rod } from '../util.js';

const matte = (color, roughness = 0.86) =>
  new THREE.MeshStandardMaterial({ color, roughness, flatShading: true });

/**
 * A small, deliberately stylized Alexander based on the supplied portrait.
 * The stronger-than-life facial contrasts keep his dark hair, blue eyes and
 * moustache legible from the island camera without introducing a photo cutout.
 */
export function buildAlexander() {
  const person = new THREE.Group();
  person.name = 'Alexander';

  const navy = matte('#142f58', 0.74);
  const navyLight = matte('#244a78', 0.76);
  const shirt = matte('#f4f7f5', 0.82);
  const skin = matte('#d9a782', 0.9);
  const skinShade = matte('#bd8064', 0.92);
  const hair = matte('#182321', 0.95);
  const eyeWhite = matte('#e9f1ed', 0.9);
  const eyeBlue = matte('#7699a4', 0.78);
  const shoe = matte('#171b20', 0.76);

  // Shoes and a relaxed, slightly open stance.
  for (const [x, angle] of [
    [-0.18, 0.1],
    [0.18, -0.08],
  ]) {
    const foot = mesh(new RoundedBoxGeometry(0.24, 0.13, 0.4, 3, 0.045), shoe);
    foot.position.set(x, 0.1, 0.09);
    foot.rotation.y = angle;
    person.add(foot);
  }

  person.add(
    mesh(rod([-0.18, 0.2, 0], [-0.14, 1.04, 0], 0.12, 8, 0.15), navy),
    mesh(rod([0.18, 0.2, 0], [0.14, 1.04, 0], 0.12, 8, 0.15), navy)
  );

  // Jacket, white open shirt and simple lapels mirror the portrait's strongest silhouette.
  const torso = mesh(new RoundedBoxGeometry(0.78, 0.86, 0.34, 4, 0.1), navy);
  torso.position.set(0, 1.43, 0);
  person.add(torso);

  const shirtFront = mesh(new RoundedBoxGeometry(0.23, 0.65, 0.055, 2, 0.018), shirt, {
    cast: false,
  });
  shirtFront.position.set(0, 1.55, 0.19);
  person.add(shirtFront);
  person.add(
    mesh(beam([-0.3, 1.77, 0.21], [-0.07, 1.5, 0.23], 0.12, 0.04), navyLight),
    mesh(beam([0.3, 1.77, 0.21], [0.07, 1.5, 0.23], 0.12, 0.04), navyLight)
  );

  // Arms hang asymmetrically so the pose reads as a person rather than a marker.
  person.add(
    mesh(rod([-0.34, 1.68, 0], [-0.43, 1.08, 0.04], 0.105, 8, 0.14), navy),
    mesh(rod([0.34, 1.68, 0], [0.43, 1.3, 0.03], 0.105, 8, 0.14), navy),
    mesh(rod([0.43, 1.3, 0.03], [0.38, 1.05, 0.17], 0.095, 8, 0.105), navy)
  );
  for (const [x, y, z] of [
    [-0.43, 1.03, 0.05],
    [0.38, 1.01, 0.19],
  ]) {
    const hand = mesh(new THREE.IcosahedronGeometry(0.115, 1), skin);
    hand.position.set(x, y, z);
    hand.scale.set(0.82, 1.05, 0.76);
    person.add(hand);
  }

  const neck = mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.2, 8), skinShade);
  neck.position.set(0, 1.91, 0);
  person.add(neck);

  const head = mesh(new THREE.SphereGeometry(0.29, 12, 8), skin);
  head.position.set(0, 2.15, 0);
  head.scale.set(0.9, 1.08, 0.86);
  person.add(head);

  for (const x of [-0.27, 0.27]) {
    const ear = mesh(new THREE.IcosahedronGeometry(0.065, 1), skinShade);
    ear.position.set(x, 2.16, 0);
    ear.scale.set(0.48, 1, 0.72);
    person.add(ear);
  }

  // Tousled dark hair: one low-poly cap with a few uneven locks.
  const hairCap = mesh(
    new THREE.SphereGeometry(0.3, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.43),
    hair
  );
  hairCap.position.set(0, 2.24, -0.005);
  hairCap.scale.set(0.94, 0.86, 0.91);
  person.add(hairCap);
  for (const [x, y, scale, tilt] of [
    [-0.18, 2.38, 0.1, 0.35],
    [-0.06, 2.43, 0.12, -0.2],
    [0.07, 2.42, 0.105, 0.25],
    [0.18, 2.37, 0.09, -0.25],
  ]) {
    const lock = mesh(new THREE.IcosahedronGeometry(scale, 1), hair);
    lock.position.set(x, y, 0.14);
    lock.scale.set(0.72, 1.05, 0.56);
    lock.rotation.z = tilt;
    person.add(lock);
  }

  // High-contrast features remain geometric and toy-like, not photorealistic.
  for (const x of [-0.09, 0.09]) {
    const white = mesh(new THREE.SphereGeometry(0.038, 8, 5), eyeWhite, { cast: false });
    white.position.set(x, 2.19, 0.252);
    white.scale.set(1, 0.72, 0.34);
    person.add(white);

    const iris = mesh(new THREE.SphereGeometry(0.021, 7, 5), eyeBlue, { cast: false });
    iris.position.set(x, 2.19, 0.266);
    iris.scale.z = 0.32;
    person.add(iris);
  }
  person.add(
    mesh(beam([-0.135, 2.245, 0.258], [-0.045, 2.235, 0.268], 0.022, 0.018), hair, {
      cast: false,
    }),
    mesh(beam([0.045, 2.235, 0.268], [0.135, 2.245, 0.258], 0.022, 0.018), hair, {
      cast: false,
    })
  );

  const nose = mesh(new THREE.IcosahedronGeometry(0.045, 1), skinShade);
  nose.position.set(0, 2.11, 0.27);
  nose.scale.set(0.72, 1.15, 0.75);
  person.add(nose);

  person.add(
    mesh(beam([-0.115, 2.055, 0.274], [-0.005, 2.035, 0.282], 0.036, 0.026), hair),
    mesh(beam([0.005, 2.035, 0.282], [0.115, 2.055, 0.274], 0.036, 0.026), hair)
  );
  const smile = mesh(beam([-0.07, 1.995, 0.268], [0.07, 1.995, 0.268], 0.018, 0.018), skinShade, {
    cast: false,
  });
  person.add(smile);

  // Stand in the open foreground grass, turned toward the default camera. The slight
  // exaggeration keeps the face and suit readable in the whole-island view.
  person.position.set(-0.35, 0.02, 2.15);
  person.rotation.y = Math.PI / 4;
  person.scale.setScalar(1.18);
  return person;
}
