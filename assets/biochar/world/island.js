import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { HALF, WATER_Y, DETAIL_LAYER, grassAllowed } from '../layout.js';
import { makeRng, range, fbm3, smoothstep, mesh, instanced, yaw } from '../util.js';

/** One grass tuft: three tapered blades, normals pointing up so it lights like the lawn. */
function tuftGeometry() {
  const pos = [];
  const col = [];
  const idx = [];
  // neutral shading only (dark at the root, light at the tip); the green comes per tuft
  const base = new THREE.Color(0.5, 0.5, 0.5);
  const tip = new THREE.Color(1.25, 1.25, 1.25);
  const mid = base.clone().lerp(tip, 0.5);
  for (let b = 0; b < 3; b++) {
    const a = (b / 3) * Math.PI * 2 + 0.4;
    const h = 0.2 + b * 0.05;
    const w = 0.036;
    const lean = 0.05 + b * 0.025;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const ox = cos * 0.05;
    const oz = sin * 0.05;
    // local blade in its own plane (px along the blade width, lean pushes it outward)
    const pts = [
      [-w, 0, 0],
      [w, 0, 0],
      [-w * 0.7, h * 0.5, lean * 0.4],
      [w * 0.7, h * 0.5, lean * 0.4],
      [0, h, lean],
    ];
    const start = pos.length / 3;
    pts.forEach(([x, y, z], i) => {
      pos.push(ox + x * -sin + z * cos, y, oz + x * cos + z * sin);
      const c = i < 2 ? base : i < 4 ? mid : tip;
      col.push(c.r, c.g, c.b);
    });
    const tris = [0, 1, 3, 0, 3, 2, 2, 3, 4];
    for (const t of tris) idx.push(start + t);
    // reversed copies so both sides render with the same upward normal
    for (let i = tris.length - 1; i >= 0; i--) idx.push(start + tris[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const normals = new Float32Array(pos.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  g.setIndex(idx);
  return g;
}

function buildGrass(mats, count) {
  const rng = makeRng(101);
  const items = [];
  const limit = HALF - 0.45;
  let guard = 0;
  while (items.length < count && guard++ < count * 6) {
    const x = range(rng, -limit, limit);
    const z = range(rng, -limit, limit);
    if (!grassAllowed(x, z)) continue;
    // patchy colour so the lawn is not one flat green
    const patch = fbm3(x * 0.22, 0, z * 0.22, 3);
    const hue = 0.285 + (patch - 0.5) * 0.08 + range(rng, -0.012, 0.012);
    const light = 0.34 + (patch - 0.5) * 0.22 + range(rng, -0.035, 0.035);
    items.push({
      p: new THREE.Vector3(x, 0, z),
      q: yaw(rng() * Math.PI * 2),
      s: new THREE.Vector3(1, range(rng, 0.7, 1.5), 1).multiplyScalar(range(rng, 0.85, 1.35)),
      color: new THREE.Color().setHSL(hue, 0.56, light),
    });
  }
  const grass = instanced(tuftGeometry(), mats.grassBlade, items, { cast: false, receive: true });
  grass.layers.set(DETAIL_LAYER);
  return grass;
}

function buildEarth(mats) {
  const size = HALF * 2 - 0.5;
  const height = 6;
  const g = new THREE.BoxGeometry(size, height, size, 56, 10, 56);
  const pos = g.attributes.position;
  const half = size / 2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const edge = smoothstep(0.92, 1, Math.max(Math.abs(x), Math.abs(z)) / half);
    if (edge === 0) continue;
    const depth = (height / 2 - y) / height; // 0 at the top, 1 at the bottom
    const rough = (fbm3(x * 0.4, y * 0.9, z * 0.4, 3) - 0.5) * 0.5 * smoothstep(0, 0.12, depth);
    const k = 1 + ((rough - depth * depth * 1.3) * edge) / half;
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  g.computeVertexNormals();
  const earth = mesh(g, mats.strata);
  earth.position.y = -0.5 - height / 2;
  return earth;
}

const waterShader = {
  name: 'CalmWater',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uFogColor: { value: new THREE.Color('#62788c') },
    uFogNear: { value: 150 },
    uFogFar: { value: 420 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec3 uFogColor;
    uniform float uFogNear;
    uniform float uFogFar;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vec2 ripple = vec2(
        sin(vWorld.x * 0.9 + uTime * 0.6) + sin(vWorld.z * 1.4 - uTime * 0.45) + sin((vWorld.x + vWorld.z) * 2.3 + uTime * 0.8) * 0.5,
        cos(vWorld.z * 0.8 + uTime * 0.5) + sin(vWorld.x * 1.7 + uTime * 0.3) + cos((vWorld.x - vWorld.z) * 2.1 - uTime * 0.7) * 0.5
      ) * 0.0022;
      vec4 uv = vUv;
      uv.xy += ripple * uv.w;
      vec3 reflection = texture2DProj(tDiffuse, uv).rgb;
      vec3 toCamera = normalize(cameraPosition - vWorld);
      float fresnel = pow(1.0 - max(toCamera.y, 0.0), 3.0);
      vec3 col = mix(color, reflection, mix(0.3, 0.8, fresnel));
      float dist = distance(vWorld, cameraPosition);
      col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, dist));
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

function buildWater() {
  const water = new Reflector(new THREE.PlaneGeometry(1400, 1400), {
    color: '#4d6a82',
    textureWidth: 1024,
    textureHeight: 1024,
    multisample: 2,
    clipBias: 0.003,
    shader: waterShader,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER_Y;

  // The mirror normally redraws the scene from inside every draw that includes it, and the
  // contact-shading pass draws the scene a second time. Here the reflection is its own step
  // instead, so it happens exactly once: call water.userData.renderReflection() at the start
  // of every frame.
  const drawReflection = water.onBeforeRender;
  water.onBeforeRender = () => {};
  water.userData.renderReflection = (renderer, scene, camera, time) => {
    water.material.uniforms.uTime.value = time;
    water.updateMatrixWorld();
    camera.updateMatrixWorld();
    drawReflection.call(water, renderer, scene, camera);
  };

  // Soft shadow of the island on the water.
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160),
    new THREE.ShadowMaterial({ opacity: 0.2 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = WATER_Y + 0.02;
  shadow.receiveShadow = true;

  return { water, shadow };
}

export function buildIsland(mats, { grassCount = 22000 } = {}) {
  const group = new THREE.Group();

  const turf = mesh(new RoundedBoxGeometry(HALF * 2, 0.8, HALF * 2, 5, 0.38), mats.grass);
  turf.position.y = -0.4;
  group.add(turf);

  group.add(buildEarth(mats));
  group.add(buildGrass(mats, grassCount));

  const { water, shadow } = buildWater();
  group.add(water, shadow);

  return { group, water };
}
