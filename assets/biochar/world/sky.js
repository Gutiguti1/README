import * as THREE from 'three';
import { fuse, mesh } from '../util.js';

/** One soft cumulus cloud that drifts and bobs (original geometry, matte polymer-clay shading). */
export function buildCloud(mats) {
  const puffs = [
    [0, 0, 0, 2.2],
    [1.9, 0.3, 0.2, 1.8],
    [-1.9, 0.1, 0.3, 1.7],
    [0.9, 1.3, 0, 1.6],
    [-0.8, 1.2, -0.2, 1.5],
    [3.3, -0.2, 0, 1.25],
    [-3.3, -0.3, 0.1, 1.15],
    [0.2, 0.1, 1.3, 1.6],
    [0.5, 0, -1.3, 1.5],
    [2.2, 0.9, -0.6, 1.2],
  ];
  const parts = puffs.map(([x, y, z, r]) => new THREE.SphereGeometry(r, 36, 24).translate(x, y, z));
  const cloud = mesh(fuse(parts), mats.cloud, { cast: true, receive: true });
  const home = new THREE.Vector3(-23, 12, 4);
  cloud.position.copy(home);
  cloud.rotation.y = Math.PI / 4;

  function update(dt, time) {
    cloud.position.x = home.x + Math.sin(time * 0.11) * 1.4;
    cloud.position.z = home.z - Math.sin(time * 0.11) * 1.4;
    cloud.position.y = home.y + Math.sin(time * 0.37) * 0.35;
  }
  return { group: cloud, update, home };
}
