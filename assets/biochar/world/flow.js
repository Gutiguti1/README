import * as THREE from 'three';
import { CONVEYOR, HOPPER, KILN, CHAR_CONVEYOR, CHAR_PILE, HARVEST_PILE, DETAIL_LAYER } from '../layout.js';
import { lerp, smoothstep } from '../util.js';

/*
 * The carbon story as a stream of glowing dots: CO2 comes down from the air into the crop,
 * rides through processing and the kiln, and ends up in the soil.
 */

const ROUTE = [
  // [x, y, z, colour]
  [-23, 11, 4, '#d8ecff'], // out of the cloud
  [-18, 8, 7, '#d8ecff'],
  [-12, 4.2, 9.5, '#bfeeb0'],
  [-9.5, 2.3, 10.5, '#6fe36a'], // into the corn
  [-10, 1.9, 5.5, '#6fe36a'],
  [HARVEST_PILE.x, 1.3, HARVEST_PILE.z, '#b9e04f'], // harvested residue
  [-10.2, 1.6, -6.8, '#e6cf4a'], // through the barn door
  [-10.4, 2.3, -10.6, '#f0c040'],
  [CONVEYOR.from[0], CONVEYOR.from[1] + 0.45, CONVEYOR.from[2], '#f0b23c'],
  [CONVEYOR.to[0], CONVEYOR.to[1] + 0.45, CONVEYOR.to[2], '#f6a437'],
  [HOPPER.x, 2.4, HOPPER.z, '#fa9632'],
  [KILN.x0, KILN.y, KILN.z, '#ff7a26'], // into the kiln
  [KILN.x1, KILN.y, KILN.z, '#ff5a1e'],
  [CHAR_CONVEYOR.from[0], 1.5, CHAR_CONVEYOR.from[2], '#ff9a52'],
  [CHAR_CONVEYOR.to[0], CHAR_CONVEYOR.to[1] + 0.4, CHAR_CONVEYOR.to[2], '#9ff0c8'], // now stable char
  [CHAR_PILE.x, 1.6, CHAR_PILE.z, '#63efb5'],
  [15.6, 2.4, 0.5, '#63efb5'],
  [14.8, 1.8, 6.5, '#63efb5'],
  [14.6, 0.9, 11, '#4fe6a6'], // onto the field
  [12.4, 0.35, 13.6, '#4fe6a6'],
  [9.2, 0.15, 14.6, '#3fd596'], // into the soil
];

export function buildFlow(mats, count = 150) {
  const curve = new THREE.CatmullRomCurve3(
    ROUTE.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal'
  );
  const SAMPLES = 600;
  const samples = curve.getSpacedPoints(SAMPLES);

  // colour ramp, matched to arc length so each colour lands on its waypoint
  const stops = [];
  {
    const lengths = curve.getLengths(SAMPLES);
    const total = lengths[lengths.length - 1];
    const fine = curve.getPoints(SAMPLES);
    ROUTE.forEach(([x, y, z, color]) => {
      const p = new THREE.Vector3(x, y, z);
      let best = 0;
      let bestD = Infinity;
      fine.forEach((q, i) => {
        const d = q.distanceToSquared(p);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      stops.push({ u: lengths[best] / total, color: new THREE.Color(color) });
    });
  }
  const colorAt = (u, out) => {
    let k = 0;
    while (k < stops.length - 2 && u > stops[k + 1].u) k++;
    const a = stops[k];
    const b = stops[k + 1];
    return out.copy(a.color).lerp(b.color, Math.min(1, Math.max(0, (u - a.u) / (b.u - a.u || 1))));
  };

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 4);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));

  const material = new THREE.PointsMaterial({
    map: mats.tex.glow,
    size: 3.4,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    opacity: 0,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  points.renderOrder = 5;
  points.layers.set(DETAIL_LAYER);

  const seeds = Array.from({ length: count }, (_, i) => ({
    offset: i / count,
    wobble: Math.random() * Math.PI * 2,
    radius: 0.12 + Math.random() * 0.28,
  }));

  let target = 0;
  const c = new THREE.Color();
  const period = 26; // seconds for one dot to travel the whole route

  function update(dt, time) {
    material.opacity = lerp(material.opacity, target, 1 - Math.exp(-dt * 4));
    points.visible = material.opacity > 0.01;
    if (!points.visible) return;

    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const u = (s.offset + time / period) % 1;
      const f = u * SAMPLES;
      const i0 = Math.floor(f);
      const a = samples[i0];
      const b = samples[Math.min(SAMPLES, i0 + 1)];
      const t = f - i0;
      const w = time * 1.6 + s.wobble;
      positions[i * 3] = lerp(a.x, b.x, t) + Math.cos(w) * s.radius;
      positions[i * 3 + 1] = lerp(a.y, b.y, t) + Math.sin(w * 1.3) * s.radius * 0.6;
      positions[i * 3 + 2] = lerp(a.z, b.z, t) + Math.sin(w) * s.radius;
      colorAt(u, c);
      colors[i * 4] = c.r;
      colors[i * 4 + 1] = c.g;
      colors[i * 4 + 2] = c.b;
      colors[i * 4 + 3] = smoothstep(0, 0.03, u) * (1 - smoothstep(0.965, 1, u));
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
  }

  return {
    group: points,
    update,
    setActive(on) {
      target = on ? 1 : 0;
    },
  };
}
