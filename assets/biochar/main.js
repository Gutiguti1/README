/* Biochar 3D model for portfolio/biochar.html. Draws the scene into #biochar-canvas, sized to its
   frame (#biochar-view), and wires up the stage buttons, the wooden signs and the detail panel.
   three.js is bundled under assets/vendor/three and mapped in by the page's import map. */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { STAGES, OVERVIEW } from './stages.js';
import { HALF, DETAIL_LAYER } from './layout.js';
import { createMaterials } from './materials.js';
import { wind } from './util.js';
import { buildIsland } from './world/island.js';
import { buildCropland, buildScenery } from './world/cropland.js';
import { buildProcessing } from './world/processing.js';
import { buildReactor } from './world/reactor.js';
import { buildSoil } from './world/soil.js';
import { buildCloud } from './world/sky.js';
import { buildFlow } from './world/flow.js';

const params = new URLSearchParams(location.search);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const BACKGROUND = '#62788c';
const rad = THREE.MathUtils.degToRad;

/* ------------------------------------------------------------------ renderer */

const app = document.getElementById('biochar-app');
const view = document.getElementById('biochar-view');
const canvas = document.getElementById('biochar-canvas');
const status = document.getElementById('biochar-status');
// three's soft shadow filter reads the shadow map 16 times for every pixel on screen. This swaps
// its plain one-read mode for a four-read bilinear filter: edges stay crisp and anti-aliased at a
// quarter of the reads.
{
  const plain = 'shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );';
  const bilinear = /* glsl */ `
    vec2 st = shadowCoord.xy * shadowMapSize - 0.5;
    vec2 f = fract( st );
    vec2 px = 1.0 / shadowMapSize;
    vec2 uv = ( floor( st ) + 0.5 ) * px;
    shadow = mix(
      mix( texture2DCompare( shadowMap, uv, shadowCoord.z ), texture2DCompare( shadowMap, uv + vec2( px.x, 0.0 ), shadowCoord.z ), f.x ),
      mix( texture2DCompare( shadowMap, uv + vec2( 0.0, px.y ), shadowCoord.z ), texture2DCompare( shadowMap, uv + px, shadowCoord.z ), f.x ),
      f.y
    );`;
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  if (!chunk.includes(plain)) throw new Error('shadow filter: three.js shader chunk has changed');
  THREE.ShaderChunk.shadowmap_pars_fragment = chunk.replace(plain, bilinear);
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  window.biocharFailed?.('It needs WebGL, which this browser or device has switched off.');
  throw error;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap; // the mode patched above
// Nothing that casts a shadow moves quickly, so the shadow map is redrawn every third frame (see frame()).
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;

/** What the renderer's neutral tone mapping does to a colour, for colours that bypass it. */
function neutralToneMapped(color, exposure) {
  const c = color.clone().multiplyScalar(exposure);
  const start = 0.8 - 0.04;
  const low = Math.min(c.r, c.g, c.b);
  const offset = low < 0.08 ? low - 6.25 * low * low : 0.04;
  c.r -= offset;
  c.g -= offset;
  c.b -= offset;
  const peak = Math.max(c.r, c.g, c.b);
  if (peak < start) return c;
  const d = 1 - start;
  const newPeak = 1 - (d * d) / (peak + d - start);
  c.multiplyScalar(newPeak / peak);
  const grey = 1 - 1 / (0.15 * (peak - newPeak) + 1);
  return c.lerp(new THREE.Color(newPeak, newPeak, newPeak), grey);
}

const background = new THREE.Color(BACKGROUND);
// Drawn straight to the screen, the sky skips tone mapping while everything else gets it.
// This is the sky colour with the tone mapping already applied, so sky and distant water still meet.
const backgroundDirect = neutralToneMapped(background, renderer.toneMappingExposure);

const scene = new THREE.Scene();
scene.background = background;
scene.fog = new THREE.Fog(BACKGROUND, 150, 420);
// reflections for metal, paint and glass; handed to those materials only (see materials.js)
const environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(24, view.clientWidth / view.clientHeight, 2, 900);
camera.layers.enable(DETAIL_LAYER);

scene.add(new THREE.HemisphereLight('#e4eefa', '#a08c6c', 1.75));
const sun = new THREE.DirectionalLight('#fff2dc', 3.1);
sun.position.set(-18, 48, 34);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.camera.left = -31;
sun.shadow.camera.right = 31;
sun.shadow.camera.top = 31;
sun.shadow.camera.bottom = -31;
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 130;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.04;
scene.add(sun);

/* --------------------------------------------------------------------- world */

const mats = createMaterials(environment);
const updaters = [];
const pickTargets = [];

const island = buildIsland(mats, { grassCount: params.get('quality') === 'low' ? 9000 : 22000 });
scene.add(island.group);
scene.add(buildScenery(mats).group);

// The water tone maps its reflection itself, so the reflection is drawn with the untouched sky colour.
function renderReflection(time) {
  const current = scene.background;
  scene.background = background;
  island.water.userData.renderReflection(renderer, scene, camera, time);
  scene.background = current;
}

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

const flow = buildFlow(mats);
scene.add(flow.group);
updaters.push(flow.update);

/* -------------------------------------------------------------------- labels */

const labelRenderer = new CSS2DRenderer({ element: document.getElementById('biochar-labels') });
const signs = new Map();
for (const stage of STAGES) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'biochar-sign';
  el.tabIndex = -1; // the stage buttons above the scene do the same job for keyboards
  el.dataset.stage = stage.id;
  const plank = document.createElement('span');
  plank.textContent = stage.sign;
  el.append(plank);
  el.addEventListener('click', () => select(stage.id));
  const label = new CSS2DObject(el);
  label.position.set(...stage.anchor);
  scene.add(label);
  signs.set(stage.id, el);
}

/* ----------------------------------------------------------- post-processing */

// Picture quality. The scene renders at the display's own resolution up to a pixel budget, and
// contact shading (ambient occlusion, a second pass over the whole scene) is added on machines
// with speed to spare. Both are chosen in watchPace() below; ?ao=0 or ?ao=1 fixes contact shading.
const PIXEL_BUDGETS = [5.5e6, 3.6e6, 2.4e6, 1.6e6];
const aoParam = params.get('ao');
let budget = 0; // index into PIXEL_BUDGETS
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
  ao.blendIntensity = 0.85;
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

/** Step down to the next budget that actually lowers the resolution; false if there is none. */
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
    // contact shading is soft by nature, so it is worked out at half resolution
    ao.setSize(Math.ceil((w * pixelRatio) / 2), Math.ceil((h * pixelRatio) / 2));
    scene.background = background;
  } else {
    if (composer) {
      ao.dispose();
      composer.dispose();
      composer = null;
      ao = null;
    }
    scene.background = backgroundDirect;
  }
}

function resize() {
  applyQuality();
  labelRenderer.setSize(view.clientWidth, view.clientHeight);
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
const targetMin = new THREE.Vector3(-HALF, 0, -HALF);
const targetMax = new THREE.Vector3(HALF, 8, HALF);

const UP = new THREE.Vector3(0, 1, 0);
const tanV = () => Math.tan(rad(camera.fov) / 2);
// Same width as in biochar.css: below it the panel sits under the scene instead of over it.
const panelBelow = window.matchMedia('(max-width: 900px)');

/** How much of the scene the open panel covers: [fraction of width, fraction of height]. */
function panelCover() {
  if (panel.hidden || panelBelow.matches) return [0, 0];
  return [Math.min(0.45, (panel.offsetWidth + 24) / view.clientWidth), 0];
}

/** Camera distance at which the whole island fits in the part of the screen the panel leaves free. */
function overviewDistance(coverX = 0, coverY = 0) {
  const fitV = 25 / (tanV() * (1 - coverY));
  const fitH = 31 / (tanV() * camera.aspect * (1 - coverX));
  return Math.min(Math.max(fitV, fitH), 380);
}

function overviewView() {
  return shifted(
    new THREE.Vector3(...OVERVIEW.target),
    new THREE.Spherical(overviewDistance(...panelCover()), rad(90 - OVERVIEW.elevation), rad(OVERVIEW.azimuth))
  );
}

/** The zoom limit and the haze follow the overview distance, which is far larger on tall, narrow screens. */
function fitRange() {
  const distance = overviewDistance();
  controls.maxDistance = Math.max(190, distance * 1.15);
  scene.fog.near = distance + 45;
  scene.fog.far = distance + 310;
  island.water.material.uniforms.uFogNear.value = scene.fog.near;
  island.water.material.uniforms.uFogFar.value = scene.fog.far;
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

/** Slide the view sideways (or up) so the subject sits in the part of the screen the panel leaves free. */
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
const playBtn = document.getElementById('biochar-play');
const playLabel = playBtn.querySelector('span');
const hint = document.getElementById('biochar-hint');
if (window.matchMedia('(pointer: coarse)').matches) {
  hint.textContent = 'Drag to turn · Pinch to zoom · Tap a stage';
}
const navButtons = [...app.querySelectorAll('.biochar-stages button')];
const order = STAGES.map((s) => s.id);

let activeId = null;
let playing = false;
let playClock = 0;
const PLAY_STEP = 7;

function select(id, { fromPlay = false } = {}) {
  const stage = STAGES.find((s) => s.id === id);
  if (!stage) return;
  if (!fromPlay && playing) stopCycle();
  activeId = id;

  navButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.stage === id)));
  signs.forEach((el, key) => el.classList.toggle('is-active', key === id));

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
  if (playing) stopCycle();
  activeId = null;
  panel.hidden = true;
  navButtons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
  signs.forEach((el) => el.classList.remove('is-active'));
  flyTo(overviewView());
}

function step(direction) {
  const i = activeId ? order.indexOf(activeId) : direction > 0 ? -1 : 0;
  select(order[(i + direction + order.length) % order.length]);
}

function startCycle() {
  playing = true;
  playClock = 0;
  playBtn.setAttribute('aria-pressed', 'true');
  playLabel.textContent = 'Stop cycle';
  flow.setActive(true);
  select(order[0], { fromPlay: true });
}

function stopCycle() {
  playing = false;
  playBtn.setAttribute('aria-pressed', 'false');
  playLabel.textContent = 'Play cycle';
  flow.setActive(false);
}

navButtons.forEach((b) => b.addEventListener('click', () => select(b.dataset.stage)));
document.getElementById('biochar-panel-close').addEventListener('click', closePanel);
document.getElementById('biochar-panel-next').addEventListener('click', () => step(1));
document.getElementById('biochar-panel-prev').addEventListener('click', () => step(-1));
document.getElementById('biochar-overview').addEventListener('click', closePanel);
playBtn.addEventListener('click', () => (playing ? stopCycle() : startCycle()));
// keys work while the focus is on the model's buttons or panel, so they never hijack the rest of the page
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
  signs.forEach((el, key) => el.classList.toggle('is-hover', key === id));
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
signs.forEach((el, key) => {
  el.addEventListener('pointerenter', () => setHover(key));
  el.addEventListener('pointerleave', () => setHover(null));
});

/* ---------------------------------------------------------------------- loop */

// While the loader is up the camera sits on the overview, which is what the pace check measures.
{
  fitRange();
  const home = overviewView();
  controls.target.copy(home.target);
  camera.position.setFromSpherical(home.spherical).add(home.target);
  camera.lookAt(home.target);
}

/** Reveal the scene, opening on a slow push-in from a wider, slightly rotated view. */
function reveal() {
  status.classList.add('is-hidden');
  // a stage picked while the loader was still up keeps its own view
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

// Frame pacing, in three phases:
//   fit     behind the loader, lower the pixel budget until the overview holds about 54 frames a second
//   shading if the full budget ran with room to spare, try contact shading and keep it if it holds up
//   watch   after the reveal, give up more quality only if the scene stays well below that
// The first two together are capped at four seconds.
const pace = { phase: 'fit', skip: 12, samples: [], startedAt: 0 };

function setQuality(change) {
  change();
  applyQuality();
  pace.skip = 12; // let the new setting settle before timing it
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
  if (raw > 0.25) return; // the tab was in the background
  if (pace.skip > 0) {
    pace.skip--;
    return;
  }
  pace.samples.push(raw);
  if (pace.samples.length < (pace.phase === 'watch' ? 150 : 36)) return;

  // average frame time, ignoring the odd hitch
  const kept = pace.samples.sort((a, b) => a - b).slice(0, -2);
  const average = kept.reduce((sum, v) => sum + v, 0) / kept.length;
  pace.samples.length = 0;

  // The overview is the lightest view; close-ups that fill the screen with grass and crops run
  // about 15% slower, so the overview has to clear the bar with some room.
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

// Nothing is drawn while the model is scrolled out of view.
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

  if (playing) {
    playClock += dt;
    if (playClock >= PLAY_STEP) {
      playClock = 0;
      select(order[(order.indexOf(activeId) + 1) % order.length], { fromPlay: true });
    }
  }

  stepTween(dt);
  controls.target.clamp(targetMin, targetMax);
  controls.update();

  if (pendingHover) {
    setHover(stageAt(pendingHover.x, pendingHover.y));
    pendingHover = null;
  }

  if (frames % 3 === 0) renderer.shadowMap.needsUpdate = true;
  renderReflection(time);
  if (composer) composer.render();
  else renderer.render(scene, camera);
  labelRenderer.render(scene, camera);

  frames++;
  watchPace(raw);
}

// The frame changes size with the window, and when the panel moves between beside and below the scene.
let sized = `${view.clientWidth}x${view.clientHeight}`;
new ResizeObserver(() => {
  const now = `${view.clientWidth}x${view.clientHeight}`;
  if (now === sized || !view.clientWidth || !view.clientHeight) return;
  sized = now;
  resize();
  fitRange();
  if (!tween.active) flyTo(activeId ? stageView(STAGES.find((s) => s.id === activeId)) : overviewView(), 0.6);
}).observe(view);

// handle for debugging from the console
window.biochar = {
  scene,
  camera,
  renderer,
  controls,
  select,
  closePanel,
  startCycle,
  stopCycle,
  quality: () => ({
    phase: pace.phase,
    pixelBudget: PIXEL_BUDGETS[budget],
    contactShading,
    pixelRatio: +pixelRatio.toFixed(2),
    size: [canvas.width, canvas.height],
  }),
};

frame();
