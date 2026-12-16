/* Biochar 3D model for portfolio/biochar.html. Draws the scene into #biochar-canvas, sized to its
   frame (#biochar-view), and wires up the stage buttons and the detail panel.
   Preserves all original geometry and layout while applying handcrafted polymer-clay skins,
   diffused studio lighting, soft grounded shadows, and a cool slate-gray studio backdrop. */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { STAGES, OVERVIEW } from './stages.js?v=20261216a';
import { HALF, DETAIL_LAYER } from './layout.js';
import { createMaterials } from './materials.js?v=20261216c';
import { wind } from './util.js';
import { buildIsland } from './world/island.js';
import { buildCropland, buildScenery } from './world/cropland.js';
import { buildProcessing } from './world/processing.js';
import { buildReactor } from './world/reactor.js?v=20261214d';
import { buildSoil } from './world/soil.js';
import { buildCloud } from './world/sky.js?v=20261216c';

const params = new URLSearchParams(location.search);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const rad = THREE.MathUtils.degToRad;
const STUDIO_FLOOR_Y = -6.52;

/* ------------------------------------------------------------------ renderer */

const app = document.getElementById('biochar-app');
const view = document.getElementById('biochar-view');
const canvas = document.getElementById('biochar-canvas');
const status = document.getElementById('biochar-status');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  window.biocharFailed?.('It needs WebGL, which this browser or device has switched off.');
  throw error;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.03;

const scene = new THREE.Scene();

// Soft studio environment map for subtle matte-to-satin clay rolloff
const pmrem = new THREE.PMREMGenerator(renderer);
const environment = pmrem.fromScene(new RoomEnvironment(), 0.06).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(24, view.clientWidth / view.clientHeight, 2, 900);
camera.layers.enable(DETAIL_LAYER);

/* ----------------------------------------------------------- studio lighting */

// Diffused overhead studio hemisphere light (cool studio ceiling + warm terracotta clay bounce)
scene.add(new THREE.HemisphereLight('#e5ecf8', '#7d624e', 1.32));

// Soft overhead-left key softbox casting creamy PCFSoftShadowMap contact shadows
const keyLight = new THREE.DirectionalLight('#fff6ea', 2.3);
keyLight.position.set(-22, 48, 24);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -32;
keyLight.shadow.camera.right = 32;
keyLight.shadow.camera.top = 32;
keyLight.shadow.camera.bottom = -32;
keyLight.shadow.camera.near = 10;
keyLight.shadow.camera.far = 130;
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.045;
scene.add(keyLight);

// Gentle cool studio fill light from the right to soften shadows across sculpted clay forms
const fillLight = new THREE.DirectionalLight('#cad8f0', 0.75);
fillLight.position.set(32, 24, -10);
scene.add(fillLight);

// Subtle back-rim light separating clay silhouettes from the cool slate studio backdrop
const rimLight = new THREE.DirectionalLight('#dce5f5', 0.38);
rimLight.position.set(-10, 22, -36);
scene.add(rimLight);

/* --------------------------------------------------------------------- world */

const mats = createMaterials(environment);
scene.background = mats.tex.backdrop;

const updaters = [];
const pickTargets = [];

const island = buildIsland(mats, { grassCount: params.get('quality') === 'low' ? 9000 : 22000 });
// Replace the ocean mirror with a seamless cool slate-gray studio tabletop shadow under the island slab
if (island.water) island.water.visible = false;
island.group.traverse((o) => {
  if (o.isMesh && o.material && o.material.isShadowMaterial) {
    o.position.y = STUDIO_FLOOR_Y;
    o.material.color.set('#1a202b');
    o.material.opacity = 0.25;
  }
});
const studioAoDecal = new THREE.Mesh(
  new THREE.PlaneGeometry(HALF * 2 + 12, HALF * 2 + 12),
  new THREE.MeshBasicMaterial({
    map: mats.tex.slabShadow,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  })
);
studioAoDecal.rotation.x = -Math.PI / 2;
studioAoDecal.position.set(0.8, STUDIO_FLOOR_Y + 0.02, -0.6);
island.group.add(studioAoDecal);

scene.add(island.group);
scene.add(buildScenery(mats).group);

const cloud = buildCloud(mats);
scene.add(cloud.group);
updaters.push(cloud.update);

const builders = {
  cropland: buildCropland,
  processing: buildProcessing,
  reactor: buildReactor,
  soil: buildSoil,
};
for (const stage of STAGES) {
  const built = builders[stage.id](mats);
  scene.add(built.group);
  if (built.update) updaters.push(built.update);
  built.group.traverse((o) => {
    if (o.isMesh && !o.isInstancedMesh) {
      o.userData.stage = stage.id;
      pickTargets.push(o);
    }
  });
}

// Ensure inline MeshStandardMaterials inside unmodified world modules also pick up the clay micro-grain
scene.traverse((o) => {
  if (!o.isMesh || !o.material) return;
  const list = Array.isArray(o.material) ? o.material : [o.material];
  for (const m of list) {
    if (m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial && !m.bumpMap && !m.emissiveIntensity && !m.vertexColors) {
      m.bumpMap = mats.tex.clayBump;
      m.bumpScale = 0.035;
      m.roughness = Math.max(m.roughness, 0.86);
    }
  }
});

// each quarter of the lawn also counts as its stage, so near-misses still select something
{
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const quarter = new THREE.PlaneGeometry(HALF, HALF).rotateX(-Math.PI / 2);
  const zones = { cropland: [-1, 1], processing: [-1, -1], reactor: [1, -1], soil: [1, 1] };
  for (const [id, [sx, sz]] of Object.entries(zones)) {
    const zone = new THREE.Mesh(quarter, hidden);
    zone.position.set((sx * HALF) / 2, 0.02, (sz * HALF) / 2);
    zone.userData.stage = id;
    scene.add(zone);
    pickTargets.push(zone);
  }
}

/* ----------------------------------------------------------- post-processing */

const PIXEL_BUDGETS = [5.5e6, 3.6e6, 2.4e6, 1.6e6];
const aoParam = params.get('ao');
let budget = 0;
let contactShading = aoParam === '1';
let pixelRatio = 1;
let composer = null;
let ao = null;

function buildComposer() {
  composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
  );
  composer.addPass(new RenderPass(scene, camera));
  ao = new GTAOPass(scene, camera, 1, 1);
  ao.updateGtaoMaterial({ radius: 1.0, distanceExponent: 1.5, thickness: 1.3, scale: 1.15, samples: 16 });
  ao.updatePdMaterial({ radius: 6 });
  ao.blendIntensity = 0.78;
  composer.addPass(ao);
  composer.addPass(new OutputPass());
}

const pixelRatioFor = (index) =>
  Math.max(
    1,
    Math.min(
      window.devicePixelRatio || 1,
      2,
      Math.sqrt(PIXEL_BUDGETS[index] / (view.clientWidth * view.clientHeight))
    )
  );

function lowerResolution() {
  for (let i = budget + 1; i < PIXEL_BUDGETS.length; i++) {
    if (pixelRatioFor(i) < pixelRatio - 0.01) {
      budget = i;
      return true;
    }
  }
  return false;
}
const canLowerResolution = () => pixelRatioFor(PIXEL_BUDGETS.length - 1) < pixelRatio - 0.01;

function applyQuality() {
  const w = view.clientWidth;
  const h = view.clientHeight;
  pixelRatio = pixelRatioFor(budget);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(w, h, false);

  if (contactShading) {
    if (!composer) buildComposer();
    composer.setPixelRatio(pixelRatio);
    composer.setSize(w, h);
    ao.setSize(Math.ceil((w * pixelRatio) / 2), Math.ceil((h * pixelRatio) / 2));
  } else if (composer) {
    ao.dispose();
    composer.dispose();
    composer = null;
    ao = null;
  }
}

function resize() {
  applyQuality();
  camera.aspect = view.clientWidth / view.clientHeight;
  camera.updateProjectionMatrix();
}
resize();

/* -------------------------------------------------------------------- camera */

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 12;
controls.maxDistance = 190;
controls.minPolarAngle = 0.12;
controls.maxPolarAngle = 1.38;
controls.zoomToCursor = true;
controls.screenSpacePanning = false;
const targetMin = new THREE.Vector3(-HALF, -2, -HALF);
const targetMax = new THREE.Vector3(HALF, 8, HALF);

const UP = new THREE.Vector3(0, 1, 0);
const tanV = () => Math.tan(rad(camera.fov) / 2);
const panelBelow = window.matchMedia('(max-width: 900px)');

function panelCover() {
  if (panel.hidden || panelBelow.matches) return [0, 0];
  return [Math.min(0.45, (panel.offsetWidth + 24) / view.clientWidth), 0];
}

function overviewDistance(coverX = 0, coverY = 0) {
  const fitV = 28.5 / (tanV() * (1 - coverY));
  const fitH = 33.5 / (tanV() * camera.aspect * (1 - coverX));
  return Math.min(Math.max(fitV, fitH), 380);
}

function overviewView() {
  return shifted(
    new THREE.Vector3(...OVERVIEW.target),
    new THREE.Spherical(overviewDistance(...panelCover()), rad(90 - OVERVIEW.elevation), rad(OVERVIEW.azimuth))
  );
}

function fitRange() {
  const distance = overviewDistance();
  controls.maxDistance = Math.max(190, distance * 1.15);
}

function stageView(stage) {
  const f = stage.focus;
  const [coverX, coverY] = panelCover();
  const fitH = 14.5 / (tanV() * camera.aspect * (1 - coverX));
  const fitV = 9.5 / (tanV() * (1 - coverY));
  return shifted(
    new THREE.Vector3(...f.target),
    new THREE.Spherical(Math.max(f.distance, fitH, fitV), rad(90 - f.elevation), rad(f.azimuth))
  );
}

function shifted(target, spherical) {
  const [coverX, coverY] = panelCover();
  const toCamera = new THREE.Vector3().setFromSpherical(spherical).normalize();
  const right = new THREE.Vector3().crossVectors(UP, toCamera).normalize();
  const up = new THREE.Vector3().crossVectors(toCamera, right).normalize();
  target.addScaledVector(right, coverX * spherical.radius * tanV() * camera.aspect);
  target.addScaledVector(up, -coverY * spherical.radius * tanV());
  return { target, spherical };
}

const tween = {
  active: false,
  t: 0,
  duration: 1.4,
  fromTarget: new THREE.Vector3(),
  toTarget: new THREE.Vector3(),
  from: new THREE.Spherical(),
  to: new THREE.Spherical(),
};
const scratch = new THREE.Spherical();
const scratchV = new THREE.Vector3();

function flyTo({ target, spherical }, duration = 1.4) {
  if (reducedMotion) duration = 0.01;
  tween.fromTarget.copy(controls.target);
  tween.toTarget.copy(target);
  tween.from.setFromVector3(scratchV.copy(camera.position).sub(controls.target));
  tween.to.copy(spherical);
  const turn = tween.to.theta - tween.from.theta;
  tween.to.theta = tween.from.theta + Math.atan2(Math.sin(turn), Math.cos(turn));
  tween.t = 0;
  tween.duration = duration;
  tween.active = true;
}

function stepTween(dt) {
  if (!tween.active) return;
  tween.t = Math.min(1, tween.t + dt / tween.duration);
  const k = tween.t < 0.5 ? 4 * tween.t ** 3 : 1 - (-2 * tween.t + 2) ** 3 / 2;
  controls.target.lerpVectors(tween.fromTarget, tween.toTarget, k);
  scratch.radius = THREE.MathUtils.lerp(tween.from.radius, tween.to.radius, k);
  scratch.phi = THREE.MathUtils.lerp(tween.from.phi, tween.to.phi, k);
  scratch.theta = THREE.MathUtils.lerp(tween.from.theta, tween.to.theta, k);
  camera.position.setFromSpherical(scratch).add(controls.target);
  if (tween.t >= 1) tween.active = false;
}

controls.addEventListener('start', () => {
  tween.active = false;
  hint.classList.add('is-hidden');
});

/* ------------------------------------------------------------------------ UI */

const panel = document.getElementById('biochar-panel');
const panelStep = document.getElementById('biochar-panel-step');
const panelTitle = document.getElementById('biochar-panel-title');
const panelLead = document.getElementById('biochar-panel-lead');
const panelFacts = document.getElementById('biochar-panel-facts');
const hint = document.getElementById('biochar-hint');
if (window.matchMedia('(pointer: coarse)').matches) {
  hint.textContent = 'Drag to turn · Pinch to zoom · Tap a stage';
}
const navButtons = [...app.querySelectorAll('.biochar-stages button')];
const order = STAGES.map((s) => s.id);

let activeId = null;

function select(id) {
  const stage = STAGES.find((s) => s.id === id);
  if (!stage) return;
  activeId = id;

  navButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.stage === id)));

  panelStep.textContent = stage.step;
  panelTitle.textContent = stage.title;
  panelLead.textContent = stage.lead;
  panelFacts.replaceChildren(
    ...stage.facts.map((fact) => {
      const row = document.createElement('div');
      const dt = document.createElement('dt');
      dt.textContent = fact.label;
      const dd = document.createElement('dd');
      dd.textContent = fact.text;
      row.append(dt, dd);
      return row;
    })
  );
  panel.hidden = false;
  hint.classList.add('is-hidden');
  flyTo(stageView(stage));
}

function closePanel() {
  activeId = null;
  panel.hidden = true;
  navButtons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
  flyTo(overviewView());
}

function step(direction) {
  const i = activeId ? order.indexOf(activeId) : direction > 0 ? -1 : 0;
  select(order[(i + direction + order.length) % order.length]);
}

navButtons.forEach((b) => b.addEventListener('click', () => select(b.dataset.stage)));
document.getElementById('biochar-panel-close').addEventListener('click', closePanel);
document.getElementById('biochar-panel-next').addEventListener('click', () => step(1));
document.getElementById('biochar-panel-prev').addEventListener('click', () => step(-1));
document.getElementById('biochar-overview').addEventListener('click', closePanel);
app.addEventListener('keydown', (e) => {
  if (!activeId) return;
  if (e.key === 'Escape') closePanel();
  else if (e.key === 'ArrowRight') step(1);
  else if (e.key === 'ArrowLeft') step(-1);
});

/* ------------------------------------------------------------------- picking */

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pendingHover = null;
let hoverId = null;
let press = null;

function stageAt(x, y) {
  const rect = canvas.getBoundingClientRect();
  pointer.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(pickTargets, false)[0];
  return hit ? hit.object.userData.stage : null;
}

function setHover(id) {
  if (id === hoverId) return;
  hoverId = id;
  canvas.style.cursor = id ? 'pointer' : 'grab';
}

canvas.addEventListener('pointerdown', (e) => {
  press = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointermove', (e) => {
  pendingHover = e.buttons === 0 ? { x: e.clientX, y: e.clientY } : null;
});
canvas.addEventListener('pointerleave', () => {
  pendingHover = null;
  setHover(null);
});
canvas.addEventListener('pointerup', (e) => {
  if (!press) return;
  const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
  press = null;
  if (moved > 6) return;
  const id = stageAt(e.clientX, e.clientY);
  if (id) select(id);
});

/* ---------------------------------------------------------------------- loop */

{
  fitRange();
  const home = overviewView();
  controls.target.copy(home.target);
  camera.position.setFromSpherical(home.spherical).add(home.target);
  camera.lookAt(home.target);
}

function reveal() {
  status.classList.add('is-hidden');
  if (reducedMotion || activeId) return;
  const home = overviewView();
  const from = home.spherical.clone();
  from.radius *= 1.3;
  from.theta += 0.45;
  from.phi -= 0.12;
  camera.position.setFromSpherical(from).add(home.target);
  flyTo(home, 2.6);
}

const clock = new THREE.Clock();
let time = 0;
let frames = 0;

const pace = { phase: 'fit', skip: 12, samples: [], startedAt: 0 };

function setQuality(change) {
  change();
  applyQuality();
  pace.skip = 12;
}

function startWatching() {
  pace.phase = 'watch';
  pace.samples.length = 0;
  reveal();
}

function watchPace(raw) {
  if (!pace.startedAt) pace.startedAt = performance.now();
  if (pace.phase !== 'watch' && performance.now() - pace.startedAt > 4000) {
    if (pace.phase === 'shading') setQuality(() => (contactShading = false));
    startWatching();
    return;
  }
  if (raw > 0.25) return;
  if (pace.skip > 0) {
    pace.skip--;
    return;
  }
  pace.samples.push(raw);
  if (pace.samples.length < (pace.phase === 'watch' ? 150 : 36)) return;

  const kept = pace.samples.sort((a, b) => a - b).slice(0, -2);
  const average = kept.reduce((sum, v) => sum + v, 0) / kept.length;
  pace.samples.length = 0;

  const canLower = canLowerResolution();
  if (pace.phase === 'fit') {
    if (average > 1 / 54 && canLower) {
      setQuality(lowerResolution);
    } else if (average < 1 / 58 && budget === 0 && aoParam === null) {
      setQuality(() => (contactShading = true));
      pace.phase = 'shading';
    } else {
      startWatching();
    }
  } else if (pace.phase === 'shading') {
    if (average > 1 / 54) setQuality(() => (contactShading = false));
    startWatching();
  } else if (average > 1 / 34) {
    if (contactShading && aoParam === null) setQuality(() => (contactShading = false));
    else if (canLower) setQuality(lowerResolution);
  }
}

let onScreen = true;
new IntersectionObserver((entries) => {
  onScreen = entries[entries.length - 1].isIntersecting;
}).observe(view);

function frame() {
  requestAnimationFrame(frame);
  const raw = clock.getDelta();
  if (!onScreen) return;
  const dt = Math.min(raw, 0.05);
  time += dt;
  wind.uTime.value = time;

  for (const update of updaters) update(dt, time);

  stepTween(dt);
  controls.target.clamp(targetMin, targetMax);
  controls.update();

  if (pendingHover) {
    setHover(stageAt(pendingHover.x, pendingHover.y));
    pendingHover = null;
  }

  if (frames % 3 === 0) renderer.shadowMap.needsUpdate = true;
  if (composer) composer.render();
  else renderer.render(scene, camera);

  frames++;
  watchPace(raw);
}

let sized = `${view.clientWidth}x${view.clientHeight}`;
new ResizeObserver(() => {
  const now = `${view.clientWidth}x${view.clientHeight}`;
  if (now === sized || !view.clientWidth || !view.clientHeight) return;
  sized = now;
  resize();
  fitRange();
  if (!tween.active) flyTo(activeId ? stageView(STAGES.find((s) => s.id === activeId)) : overviewView(), 0.6);
}).observe(view);

window.biochar = {
  scene,
  camera,
  renderer,
  controls,
  select,
  closePanel,
  quality: () => ({
    phase: pace.phase,
    pixelBudget: PIXEL_BUDGETS[budget],
    contactShading,
    pixelRatio: +pixelRatio.toFixed(2),
    size: [canvas.width, canvas.height],
  }),
};

frame();
