import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.181.0/build/three.module.js";

const cards = [
  {
    title: "Taste",
    color: "#171715",
    ink: "#f7f7f2",
    intro: "Taste is the point of view that turns competent work into memorable work.",
    callouts: [
      "Notice what you return to. Repetition reveals preference.",
      "Name why something works before borrowing the move.",
      "Build a point of view strong enough to edit with."
    ]
  },
  {
    title: "Afforestation, reforestation, and revegetation (ARR)",
    label: "ARR",
    color: "#20c763",
    ink: "#ffffff",
    meta: { permanence: "Reversible", cost: "Low", maturity: "Established" },
    intro: "Planting or restoring forests is the oldest and most common source of removal credits. It's cheap and easy to explain, but the carbon can be released again by fire, drought, or logging, and measuring it is hard.",
    callouts: []
  },
  {
    title: "Biochar",
    label: "Biochar",
    color: "#27272a",
    ink: "#f5f1e8",
    meta: { permanence: "100–1,000 years", cost: "Medium", maturity: "Scaling" },
    intro: "Biomass such as wood waste or crop residue is heated with little oxygen to make a stable charcoal-like material that holds its carbon for centuries. It's one of the largest sources of delivered durable removal credits today.",
    callouts: []
  },
  {
    title: "Direct air capture with storage (DACCS)",
    label: "DACCS",
    color: "#7c5cfc",
    ink: "#ffffff",
    meta: { permanence: "10,000+ years", cost: "Very high", maturity: "Early commercial" },
    intro: "Machines pull CO₂ from the air, and it's injected deep underground. It has the strongest permanence and the easiest measurement, but it's the most expensive route per tonne.",
    callouts: []
  },
  {
    title: "Ocean alkalinity enhancement (OAE)",
    label: "OAE",
    color: "#0ea5e9",
    ink: "#ffffff",
    meta: { permanence: "10,000+ years", cost: "Medium", maturity: "Pilot" },
    intro: "Alkaline materials are added to the ocean's surface, which increases its ability to react with atmospheric CO2, converting it into bicarbonate and carbonate ions for storage. Researchers rank it among the most actively studied marine CDR approaches.",
    callouts: []
  },
  {
    title: "Enhanced rock weathering (ERW)",
    label: "ERW",
    color: "#ff5733",
    ink: "#ffffff",
    meta: { permanence: "1,000+ years", cost: "Medium", maturity: "Early commercial" },
    intro: "Crushed silicate rock is spread on farmland, where it reacts with CO₂ and locks it into carbonate minerals. It's growing quickly, but it's hard to verify how much carbon is actually captured.",
    callouts: []
  }
];

const state = {
  count: 5,
  order: [1, 2, 3, 4, 5],
  selected: 2,
  animating: false,
  lift: false,
  detailOpen: false,
  spread: false,
  face: false,
  depth: false,
  aside: false,
  headline: true,
  callouts: true,
  theme: false
};

const experience = document.querySelector("#experience");
const host = document.querySelector("[data-card-stack]");
const title = document.querySelector("[data-detail-title]");
const intro = document.querySelector("[data-detail-intro]");
const layerNumber = document.querySelector("[data-layer-number]");
const layerCount = document.querySelector("[data-layer-count]");
const leftCallouts = document.querySelector("[data-callouts]");
const rightCallouts = document.querySelector("[data-callouts-right]");
const methodMeta = document.querySelector("[data-method-meta]");
const detailPanel = document.querySelector(".detail--left");
const stageElement = document.querySelector(".stage");
const introSection = document.querySelector(".intro");
const pathwayBar = document.querySelector("[data-pathway-bar]");
const closeDetailButton = document.querySelector("[data-close-detail]");
const themeMeta = document.querySelector('meta[name="theme-color"]');
const compact = document.documentElement.classList.contains("compact");

const stackedMediaQuery = window.matchMedia("(max-width: 679px)");
const threeColumnMediaQuery = window.matchMedia("(min-width: 900px)");

function isStackedLayout() {
  return stackedMediaQuery.matches;
}

function isThreeColumnLayout() {
  return threeColumnMediaQuery.matches;
}

let lastReportedHeight = 0;
let lastReportedStacked = null;

function notifyParentHeight() {
  if (compact || window.parent === window) return;
  const stacked = isStackedLayout();
  const height = stacked
    ? Math.ceil(experience.getBoundingClientRect().height)
    : 0;
  if (stacked === lastReportedStacked && height === lastReportedHeight) return;
  lastReportedStacked = stacked;
  lastReportedHeight = height;
  const targetOrigin =
    window.location.origin && window.location.origin !== "null"
      ? window.location.origin
      : "*";
  window.parent.postMessage(
    { type: "cdr-stack:height", stacked, height },
    targetOrigin
  );
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 100);
camera.up.set(0, 0, 1);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.setAttribute("aria-label", "Interactive stack of carbon removal methods");
host.replaceChildren(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 2.15));
const keyLight = new THREE.DirectionalLight(0xffffff, 3.8);
keyLight.position.set(-4, -5, 9);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.intensity = 0.18;
keyLight.shadow.bias = -0.0004;
keyLight.shadow.camera.left = -6;
keyLight.shadow.camera.right = 6;
keyLight.shadow.camera.top = 6;
keyLight.shadow.camera.bottom = -6;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xffb49f, 0.75);
fillLight.position.set(4, 2, 5);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xccecff, 0.45);
rimLight.position.set(5, 4, 8);
scene.add(rimLight);

const cursorLight = new THREE.PointLight(0xfff5df, 0.55, 14, 2);
cursorLight.position.set(0, -1, 8);
scene.add(cursorLight);

const stackGroup = new THREE.Group();
stackGroup.rotation.z = -0.08;
scene.add(stackGroup);

const shadowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(4.6, 4.6),
  new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.1 })
);
shadowPlane.position.z = -0.42;
shadowPlane.receiveShadow = true;
shadowPlane.visible = false;

const CARD_SIZE = 2.75;
const CARD_DEPTH = 0.24;
const CORNER_RADIUS = 0.32;
const cardObjects = [];
const tweens = [];
const pointer = new THREE.Vector2();
const pointerNormalized = new THREE.Vector2();
const tiltTarget = new THREE.Vector2();
const tiltCurrent = new THREE.Vector2();
const tiltVelocity = new THREE.Vector2();
let faceViewTilt = 0;
let viewYaw = -0.08;
let compositionShift = 0;
let panelAlignY = 0;
let hoveredCard = null;
const raycaster = new THREE.Raycaster();

function roundedRectShape(size, radius) {
  const half = size / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-half + radius, -half);
  shape.lineTo(half - radius, -half);
  shape.quadraticCurveTo(half, -half, half, -half + radius);
  shape.lineTo(half, half - radius);
  shape.quadraticCurveTo(half, half, half - radius, half);
  shape.lineTo(-half + radius, half);
  shape.quadraticCurveTo(-half, half, -half, half - radius);
  shape.lineTo(-half, -half + radius);
  shape.quadraticCurveTo(-half, -half, -half + radius, -half);
  return shape;
}

function drawTopographicField(context, card, index) {
  const centerX = 512;
  const centerY = 500;
  context.save();
  context.strokeStyle = new THREE.Color(card.ink).getStyle();
  context.globalAlpha = 0.13;
  context.lineWidth = 4;

  for (let ring = 0; ring < 7; ring += 1) {
    const radiusX = 170 + ring * 55;
    const radiusY = 135 + ring * 44;
    context.beginPath();
    for (let point = 0; point <= 96; point += 1) {
      const angle = (point / 96) * Math.PI * 2;
      const wobble =
        Math.sin(angle * 3 + index * 0.9 + ring * 0.7) * (8 + ring * 1.8) +
        Math.sin(angle * 5 - index * 0.5) * 4;
      const x = centerX + Math.cos(angle) * (radiusX + wobble);
      const y = centerY + Math.sin(angle) * (radiusY + wobble * 0.65);
      if (point === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.stroke();
  }
  context.restore();
}

function drawScientificTicks(context, card) {
  context.save();
  context.strokeStyle = new THREE.Color(card.ink).getStyle();
  context.globalAlpha = 0.72;
  context.lineWidth = 6;
  context.lineCap = "round";

  for (let tick = 0; tick < 27; tick += 1) {
    const y = 96 + tick * 31;
    const majorTick = tick % 5 === 0;
    const length = majorTick ? 40 : 17;
    context.lineWidth = majorTick ? 6 : 4;
    context.beginPath();
    context.moveTo(58, y);
    context.lineTo(58 + length, y);
    context.moveTo(966, y);
    context.lineTo(966 - length, y);
    context.stroke();
  }

  context.globalAlpha = 0.7;
  [[58, 76], [966, 76], [58, 678], [966, 678]].forEach(([x, y], markerIndex) => {
    const horizontalDirection = markerIndex % 2 === 0 ? 1 : -1;
    const verticalDirection = markerIndex < 2 ? 1 : -1;
    context.beginPath();
    context.moveTo(x, y + verticalDirection * 24);
    context.lineTo(x, y);
    context.lineTo(x + horizontalDirection * 24, y);
    context.stroke();
  });
  context.restore();
}

function drawMethodBadge(context, card, index, part = "all") {
  const x = 0;
  const y = 0;
  const width = 250;
  const height = 220;
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  const scale = 2.05;

  context.save();
  context.translate(
    (context.canvas.width - width * scale) / 2,
    (context.canvas.height - height * scale) / 2
  );
  context.scale(scale, scale);
  context.strokeStyle = new THREE.Color(card.ink).getStyle();
  context.fillStyle = new THREE.Color(card.ink).getStyle();
  context.lineWidth = 10;
  context.lineCap = "round";
  context.lineJoin = "round";
  if (part !== "symbol") {
    context.beginPath();
    if (index === 1) {
      context.arc(centerX, centerY, 101, 0, Math.PI * 2);
    } else if (index === 2) {
      context.moveTo(centerX - 92, centerY - 52);
      context.lineTo(centerX, centerY - 104);
      context.lineTo(centerX + 92, centerY - 52);
      context.lineTo(centerX + 92, centerY + 52);
      context.lineTo(centerX, centerY + 104);
      context.lineTo(centerX - 92, centerY + 52);
      context.closePath();
    } else if (index === 3) {
      context.roundRect(x + 24, y + 7, width - 48, height - 14, 34);
    } else if (index === 4) {
      context.moveTo(x + 28, y + 35);
      context.lineTo(x + 28, y + 8);
      context.lineTo(x + 66, y + 8);
      context.moveTo(x + 184, y + 8);
      context.lineTo(x + 222, y + 8);
      context.lineTo(x + 222, y + 35);
      context.moveTo(x + 28, y + 185);
      context.lineTo(x + 28, y + 212);
      context.lineTo(x + 66, y + 212);
      context.moveTo(x + 184, y + 212);
      context.lineTo(x + 222, y + 212);
      context.lineTo(x + 222, y + 185);
    } else if (index === 5) {
      context.moveTo(centerX - 92, centerY - 52);
      context.lineTo(centerX, centerY - 104);
      context.lineTo(centerX + 92, centerY - 52);
      context.lineTo(centerX + 92, centerY + 52);
      context.lineTo(centerX, centerY + 104);
      context.lineTo(centerX - 92, centerY + 52);
      context.closePath();
    } else {
      context.arc(centerX, centerY, 101, 0, Math.PI * 2);
    }
    context.stroke();
  }
  if (part === "frame") {
    context.restore();
    return;
  }

  if (index === 1) {
    // Afforestation: a restored stand of trees with visible growth.
    const drawTree = (treeX, treeTop, treeWidth, treeBottom) => {
      context.beginPath();
      context.moveTo(treeX, treeTop);
      context.lineTo(treeX - treeWidth * 0.42, treeTop + 43);
      context.lineTo(treeX - treeWidth * 0.2, treeTop + 43);
      context.lineTo(treeX - treeWidth * 0.52, treeTop + 78);
      context.lineTo(treeX - 7, treeTop + 78);
      context.lineTo(treeX - 7, treeBottom);
      context.moveTo(treeX, treeTop);
      context.lineTo(treeX + treeWidth * 0.42, treeTop + 43);
      context.lineTo(treeX + treeWidth * 0.2, treeTop + 43);
      context.lineTo(treeX + treeWidth * 0.52, treeTop + 78);
      context.lineTo(treeX + 7, treeTop + 78);
      context.lineTo(treeX + 7, treeBottom);
      context.stroke();
    };
    drawTree(x + 78, y + 78, 46, y + 176);
    drawTree(centerX, y + 42, 57, y + 176);
    drawTree(x + 176, y + 88, 42, y + 176);
    context.beginPath();
    context.moveTo(x + 49, y + 178);
    context.bezierCurveTo(x + 86, y + 164, x + 153, y + 188, x + 201, y + 174);
    context.stroke();
  } else if (index === 2) {
    // Biochar: charcoal pieces with rising heat.
    context.beginPath();
    context.moveTo(x + 67, y + 144);
    context.lineTo(x + 92, y + 116);
    context.lineTo(x + 131, y + 124);
    context.lineTo(x + 143, y + 159);
    context.lineTo(x + 112, y + 177);
    context.lineTo(x + 76, y + 168);
    context.closePath();
    context.moveTo(x + 142, y + 138);
    context.lineTo(x + 163, y + 114);
    context.lineTo(x + 194, y + 126);
    context.lineTo(x + 188, y + 163);
    context.lineTo(x + 154, y + 171);
    context.closePath();
    context.stroke();
    [91, 126, 163].forEach((offset, heatIndex) => {
      context.beginPath();
      context.moveTo(x + offset, y + 96);
      context.bezierCurveTo(
        x + offset - 14,
        y + 78,
        x + offset + 17,
        y + 68,
        x + offset + (heatIndex % 2 ? -2 : 8),
        y + 47
      );
      context.stroke();
    });
  } else if (index === 3) {
    // DACCS: an intake fan sending captured CO₂ underground.
    context.beginPath();
    context.arc(centerX, y + 83, 43, 0, Math.PI * 2);
    context.stroke();
    for (let blade = 0; blade < 4; blade += 1) {
      context.save();
      context.translate(centerX, y + 83);
      context.rotate((Math.PI / 2) * blade);
      context.beginPath();
      context.moveTo(6, -7);
      context.quadraticCurveTo(35, -29, 34, 3);
      context.quadraticCurveTo(18, 19, 6, 8);
      context.stroke();
      context.restore();
    }
    context.beginPath();
    context.moveTo(centerX, y + 132);
    context.lineTo(centerX, y + 174);
    context.moveTo(centerX - 18, y + 156);
    context.lineTo(centerX, y + 175);
    context.lineTo(centerX + 18, y + 156);
    context.moveTo(x + 57, y + 184);
    context.lineTo(x + 193, y + 184);
    context.stroke();
  } else if (index === 4) {
    // OAE: mineral particles entering ocean waves.
    [0, 27, 54].forEach((offset) => {
      context.beginPath();
      context.moveTo(x + 48, y + 112 + offset);
      context.bezierCurveTo(
        x + 78,
        y + 91 + offset,
        x + 105,
        y + 133 + offset,
        x + 134,
        y + 112 + offset
      );
      context.bezierCurveTo(
        x + 160,
        y + 92 + offset,
        x + 181,
        y + 126 + offset,
        x + 202,
        y + 111 + offset
      );
      context.stroke();
    });
    [[79, 58], [124, 76], [171, 53]].forEach(([dotX, dotY]) => {
      context.beginPath();
      context.arc(x + dotX, y + dotY, 8, 0, Math.PI * 2);
      context.fill();
    });
  } else if (index === 5) {
    // ERW: a fractured mineral with fragments breaking away.
    context.beginPath();
    context.moveTo(x + 58, y + 143);
    context.lineTo(x + 72, y + 98);
    context.lineTo(x + 108, y + 70);
    context.lineTo(x + 148, y + 91);
    context.lineTo(x + 162, y + 133);
    context.lineTo(x + 132, y + 169);
    context.lineTo(x + 84, y + 164);
    context.closePath();
    context.moveTo(x + 111, y + 72);
    context.lineTo(x + 103, y + 105);
    context.lineTo(x + 132, y + 111);
    context.lineTo(x + 120, y + 145);
    context.lineTo(x + 135, y + 166);
    context.stroke();

    [
      [[157, 59], [170, 47], [183, 57], [178, 73], [163, 75]],
      [[190, 79], [204, 74], [212, 87], [204, 101], [190, 96]],
      [[173, 101], [187, 98], [195, 110], [187, 122], [172, 118]],
      [[205, 124], [216, 119], [223, 132], [215, 143], [203, 138]]
    ].forEach((fragment) => {
      context.beginPath();
      fragment.forEach(([fragmentX, fragmentY], pointIndex) => {
        const method = pointIndex === 0 ? "moveTo" : "lineTo";
        context[method](x + fragmentX, y + fragmentY);
      });
      context.closePath();
      context.fill();
    });
  } else {
    // Hidden sixth card fallback.
    context.beginPath();
    context.moveTo(x + 58, centerY);
    context.lineTo(centerX, y + 56);
    context.lineTo(x + 192, centerY);
    context.lineTo(centerX, y + 166);
    context.closePath();
    context.stroke();
  }
  context.restore();
}

function makeLabelTexture(card, index) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = new THREE.Color(card.ink).getStyle();
  context.font = "600 38px 'DM Sans', sans-serif";
  const layerLabel = String(Math.max(1, index)).padStart(2, "0");
  context.fillText(layerLabel, 112, 850);
  const methodLabel = card.label ?? card.title;
  let methodLabelSize = 72;
  context.font = `600 ${methodLabelSize}px 'DM Sans', sans-serif`;
  while (context.measureText(methodLabel).width > 800 && methodLabelSize > 38) {
    methodLabelSize -= 2;
    context.font = `600 ${methodLabelSize}px 'DM Sans', sans-serif`;
  }
  context.fillText(methodLabel, 112, 930);

  drawMethodBadge(context, card, index, "frame");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

function makeBadgeTexture(card, index) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
  drawMethodBadge(context, card, index, "symbol");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

function createCardObject(card, index) {
  const shape = roundedRectShape(CARD_SIZE, CORNER_RADIUS);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: CARD_DEPTH,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.015,
    bevelThickness: 0.02,
    curveSegments: 12
  });
  geometry.translate(0, 0, -CARD_DEPTH / 2);

  const faceColor = new THREE.Color(card.color);
  const sideColor = faceColor.clone().multiplyScalar(0.68);
  const capMaterial = new THREE.MeshPhysicalMaterial({
    color: faceColor,
    roughness: 0.92,
    metalness: 0,
    clearcoat: 0.04,
    clearcoatRoughness: 0.9,
    transparent: true
  });
  const sideMaterial = new THREE.MeshPhysicalMaterial({
    color: sideColor,
    roughness: 0.96,
    metalness: 0,
    clearcoat: 0,
    clearcoatRoughness: 1,
    transparent: true
  });

  const slab = new THREE.Mesh(geometry, [capMaterial, sideMaterial]);
  slab.castShadow = true;
  slab.receiveShadow = true;
  slab.userData.cardIndex = index;

  const labelMaterial = new THREE.MeshBasicMaterial({
    map: makeLabelTexture(card, index),
    transparent: true,
    depthWrite: false,
    opacity: 1
  });
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(CARD_SIZE, CARD_SIZE),
    labelMaterial
  );
  label.position.z = CARD_DEPTH / 2 + 0.035;
  label.userData.cardIndex = index;

  const badgeMaterial = new THREE.MeshBasicMaterial({
    map: makeBadgeTexture(card, index),
    transparent: true,
    depthWrite: false,
    opacity: 1
  });
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(CARD_SIZE, CARD_SIZE),
    badgeMaterial
  );
  badge.position.z = label.position.z + 0.004;
  badge.userData.cardIndex = index;

  const group = new THREE.Group();
  group.add(slab, label, badge);
  group.userData.cardIndex = index;
  group.userData.materials = [capMaterial, sideMaterial, labelMaterial, badgeMaterial];
  group.userData.baseColors = [faceColor.clone(), sideColor.clone()];
  group.userData.targetOpacity = 1;
  group.userData.hoverOffset = 0;
  group.userData.labelBaseZ = label.position.z;
  group.userData.badgeBaseZ = badge.position.z;
  stackGroup.add(group);
  return group;
}

cards.forEach((card, index) => {
  cardObjects[index] = createCardObject(card, index);
});

function visibleCards() {
  return state.count === 5 ? state.order.map((index) => cards[index]) : cards;
}

function visibleIndices() {
  return state.count === 5 ? [...state.order] : [0, 1, 2, 3, 4, 5];
}

function easeOutQuint(value) {
  return 1 - Math.pow(1 - value, 5);
}

function easeOutPremium(value) {
  const c1 = 0.72;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(value - 1, 3) + c1 * Math.pow(value - 1, 2);
}

function easeInOutCubic(value) {
  return value < 0.5
    ? 4 * value * value * value
    : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

function tweenVector(vector, target, duration, easing = easeOutQuint, delay = 0) {
  const from = { x: vector.x, y: vector.y, z: vector.z };
  tweens.push({
    start: performance.now() + delay,
    duration,
    easing,
    update(progress) {
      vector.set(
        THREE.MathUtils.lerp(from.x, target.x, progress),
        THREE.MathUtils.lerp(from.y, target.y, progress),
        THREE.MathUtils.lerp(from.z, target.z, progress)
      );
    }
  });
}

function tweenOpacity(object, target, duration, delay = 0) {
  const [capMaterial, sideMaterial, labelMaterial, badgeMaterial] =
    object.userData.materials;
  const fromCap = capMaterial.color.clone();
  const fromSide = sideMaterial.color.clone();
  const fromOpacity = capMaterial.opacity;
  const fromLabel = labelMaterial.opacity;
  const dimmed = target < 1;
  const targetCap = object.userData.baseColors[0].clone();
  const targetSide = object.userData.baseColors[1].clone();
  const targetOpacity = dimmed ? 0.16 : 1;
  const targetLabel = dimmed ? 0.08 : 1;
  tweens.push({
    start: performance.now() + delay,
    duration,
    easing: easeInOutCubic,
    update(progress) {
      capMaterial.color.copy(fromCap).lerp(targetCap, progress);
      sideMaterial.color.copy(fromSide).lerp(targetSide, progress);
      const opacity = THREE.MathUtils.lerp(fromOpacity, targetOpacity, progress);
      capMaterial.opacity = opacity;
      sideMaterial.opacity = opacity;
      labelMaterial.opacity = THREE.MathUtils.lerp(fromLabel, targetLabel, progress);
      badgeMaterial.opacity = THREE.MathUtils.lerp(fromLabel, targetLabel, progress);
      capMaterial.depthWrite = opacity > 0.95;
      sideMaterial.depthWrite = opacity > 0.95;
    }
  });
}

function tweenPullbackPulse(object, restingPosition, direction, duration, delay) {
  tweens.push({
    start: performance.now() + delay,
    duration,
    easing: (value) => value,
    update(progress) {
      const smoothProgress = easeInOutCubic(progress);
      const wave = Math.sin(smoothProgress * Math.PI);
      object.position.copy(restingPosition).addScaledVector(direction, wave);
      const scale = 1 - wave * 0.015;
      object.scale.set(scale, scale, scale);
    }
  });
}

function stackPosition(cardIndex, lifted = false) {
  const indices = visibleIndices();
  const position = indices.indexOf(cardIndex);
  const spacing = state.spread ? 0.92 : 0.62;
  const baseZ = position * spacing;
  if (lifted) {
    const compactScene = compact || isStackedLayout() || isThreeColumnLayout();
    const stackTop = new THREE.Vector3(0, 0, ((indices.length - 1) * spacing) / 2);
    const towardViewer = cameraTarget()
      .sub(stackTop)
      .normalize()
      .multiplyScalar(compactScene ? 1.25 : 1.55);
    return stackTop.add(towardViewer);
  }
  return new THREE.Vector3(
    0,
    0,
    baseZ
  );
}

function layoutCards(duration = 700, accordion = null, changingView = false) {
  const indices = visibleIndices();
  cardObjects.forEach((object, cardIndex) => {
    const visible = indices.includes(cardIndex);
    object.visible = visible;
    if (!visible) return;
    const position = indices.indexOf(cardIndex);
    const delay =
      accordion === "top-down"
        ? (indices.length - 1 - position) * 42
        : accordion === "bottom-up"
          ? position * 34
          : 0;
    const lifted = state.lift && cardIndex === state.selected;
    object.traverse((child) => {
      if (!child.isMesh) return;
      child.renderOrder = lifted ? 100 : 0;
      if (child === object.children[0]) {
        child.castShadow = !state.lift || lifted;
        child.receiveShadow = !lifted;
      }
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.filter(Boolean).forEach((material) => {
        material.depthTest = !lifted;
      });
    });
    // Keep the foreground tile in sync with the camera during a view change.
    const motionEase = state.lift && !changingView ? easeOutPremium : easeInOutCubic;
    tweenVector(
      object.position,
      stackPosition(cardIndex, lifted),
      duration,
      motionEase,
      delay
    );
    const compactScene = compact || isStackedLayout() || isThreeColumnLayout();
    const scale = lifted ? (compactScene ? 1.08 : 1.1) : 1;
    tweenVector(
      object.scale,
      new THREE.Vector3(scale, scale, scale),
      duration,
      motionEase,
      delay
    );
    const flip = state.face && lifted ? 0.72 : 0;
    tweenVector(
      object.rotation,
      new THREE.Vector3(flip, 0, 0),
      duration,
      motionEase,
      delay
    );
    tweenOpacity(object, state.lift && !lifted ? 0.34 : 1, duration, delay);
  });
}

function wait(duration) {
  return new Promise((resolve) => window.setTimeout(resolve, duration));
}

async function runSequentialPullbackOnce() {
  await wait(850);
  if (state.lift || state.animating || state.count !== 5) return;

  state.animating = true;
  const order = [...visibleIndices()].reverse();
  const cameraPosition = cameraTarget();
  const pullbackDirection = new THREE.Vector3(
    -cameraPosition.x,
    -cameraPosition.y,
    0
  )
    .normalize()
    .multiplyScalar(0.24);

  const pulseDuration = 820;
  const slabStagger = 165;
  const cycleDuration = pulseDuration + slabStagger * (order.length - 1);
  const cycleInterval = slabStagger * order.length;

  for (let cycle = 0; cycle < 2; cycle += 1) {
    const cycleOffset = cycle * cycleInterval;
    order.forEach((cardIndex, position) => {
      const object = cardObjects[cardIndex];
      tweenPullbackPulse(
        object,
        stackPosition(cardIndex, false),
        pullbackDirection,
        pulseDuration,
        cycleOffset + position * slabStagger
      );
    });
  }
  await wait(cycleInterval + cycleDuration + 40);
  state.animating = false;
}

function renderCallouts(card) {
  leftCallouts.replaceChildren();
  rightCallouts.replaceChildren();
  card.callouts.forEach((text, index) => {
    const item = document.createElement("li");
    item.dataset.number = index + 1;
    item.textContent = text;
    item.style.transitionDelay = `${180 + index * 80}ms`;
    (index === 0 ? leftCallouts : rightCallouts).appendChild(item);
  });
}

function updateDetails() {
  if (compact) detailPanel.parentElement.scrollTop = 0;
  const list = visibleCards();
  const card = cards[state.selected];
  const visibleIndex = Math.max(0, list.indexOf(card));
  title.textContent = card.title;
  intro.textContent = card.intro;
  layerNumber.textContent = visibleIndex + 1;
  layerCount.textContent = list.length;
  methodMeta.replaceChildren();
  if (card.meta) {
    Object.entries(card.meta).forEach(([label, value]) => {
      const item = document.createElement("li");
      item.className = "meta-point";
      const strong = document.createElement("strong");
      const formattedLabel = label.charAt(0).toUpperCase() + label.slice(1);
      strong.textContent = `${formattedLabel}.`;
      item.append(strong, document.createTextNode(` ${value}`));
      methodMeta.appendChild(item);
    });
  }
  renderCallouts(card);
}

function renderPathwayBar() {
  if (!pathwayBar) return;
  pathwayBar.replaceChildren();
  visibleIndices().forEach((cardIndex) => {
    const card = cards[cardIndex];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pathway-pill";
    button.dataset.pathwayIndex = String(cardIndex);
    button.setAttribute("aria-pressed", "false");
    button.style.setProperty("--pill-color", card.color);

    const dot = document.createElement("span");
    dot.className = "pathway-pill__dot";
    dot.setAttribute("aria-hidden", "true");

    const label = document.createElement("span");
    label.textContent = card.label ?? card.title;

    button.append(dot, label);
    button.addEventListener("click", () => selectCard(cardIndex));
    pathwayBar.appendChild(button);
  });
}

function updatePathwayBar() {
  if (!pathwayBar) return;
  pathwayBar.querySelectorAll("[data-pathway-index]").forEach((button) => {
    const cardIndex = Number(button.dataset.pathwayIndex);
    const active = state.detailOpen && cardIndex === state.selected;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function updateClasses() {
  experience.classList.toggle("has-lift", state.lift);
  experience.classList.toggle("has-detail", state.detailOpen);
  experience.classList.toggle("is-face-on", state.face);
  experience.classList.toggle("has-depth", state.depth);
  experience.classList.toggle("is-aside", state.aside);
  experience.classList.toggle("has-headline", state.headline);
  experience.classList.toggle("has-callouts", state.callouts);
  document.body.classList.toggle("is-dark", state.theme);
  themeMeta.content = state.theme ? "#11110f" : "#ffffff";
  updatePathwayBar();
  requestAnimationFrame(notifyParentHeight);
}

function updateControls() {
  document.querySelectorAll("[data-count]").forEach((button) => {
    const active = Number(button.dataset.count) === state.count;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", active);
  });
  document.querySelectorAll("[data-toggle]").forEach((button) => {
    const key = button.dataset.toggle;
    const active = Boolean(state[key]);
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", active);
    if (key === "face") button.textContent = active ? "Angle view" : "Front view";
  });
}

function cameraTarget() {
  return state.face
    ? new THREE.Vector3(0, -10.8, 4)
    : new THREE.Vector3(5, -7.2, 6.8);
}

function moveCamera(duration = 850) {
  tweenVector(camera.position, cameraTarget(), duration, easeInOutCubic);
}

async function swapCompactCopy(cardIndex) {
  const column = detailPanel.parentElement;
  const outgoing = state.detailOpen ? column : introSection;
  const incoming = cardIndex === null ? introSection : column;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduceMotion) {
    await outgoing.animate({ opacity: [1, 0] }, { duration: 140, easing: "ease-in" }).finished;
  }

  // Update the text only between fades, including when switching between layers.
  state.detailOpen = cardIndex !== null;
  if (state.detailOpen) {
    state.selected = cardIndex;
    updateDetails();
  }
  updateClasses();
  if (!reduceMotion) {
    incoming.animate({ opacity: [0, 1] }, { duration: 220, easing: "ease-out" });
  }
}

async function selectCard(cardIndex) {
  if (state.animating || !visibleIndices().includes(cardIndex)) return;
  if (cardIndex === state.selected && state.lift) {
    state.animating = true;
    experience.classList.add("is-switching");
    if (compact && detailPanel.contains(document.activeElement)) {
      pathwayBar.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    }

    // Return the foreground slab to its open slot before closing the stack.
    state.lift = false;
    if (!compact) state.detailOpen = false;
    updateClasses();
    layoutCards(340);
    await Promise.all([wait(365), compact && swapCompactCopy(null)]);

    state.spread = false;
    layoutCards(300, "bottom-up");
    await wait(460);

    experience.classList.remove("is-switching");
    state.animating = false;
    notifyParentHeight();
    return;
  }

  state.animating = true;
  experience.classList.add("is-switching");

  // Open the stack first so no slab has to travel through another slab.
  state.spread = true;
  state.lift = false;
  updateClasses();
  layoutCards(300, "top-down");
  await Promise.all([wait(490), compact && swapCompactCopy(cardIndex)]);

  if (!compact) {
    state.selected = cardIndex;
    updateDetails();
    await wait(70);
  }

  // Keep the slab in its layer and make it feel closer by scaling it toward
  // the camera while the surrounding slabs dim.
  state.lift = true;
  state.detailOpen = true;
  updateClasses();
  layoutCards(400);
  await wait(425);
  experience.classList.remove("is-switching");
  state.animating = false;
  notifyParentHeight();
}

async function changeCardCount(count) {
  if (state.animating || count === state.count) return;
  state.animating = true;
  experience.classList.add("is-switching");
  state.lift = false;
  state.detailOpen = false;
  updateClasses();
  layoutCards(430);
  await wait(450);

  state.count = count;
  if (!visibleIndices().includes(state.selected)) state.selected = visibleIndices()[0];
  renderPathwayBar();
  updateDetails();
  updateControls();
  layoutCards(620);
  await wait(640);
  experience.classList.remove("is-switching");
  state.animating = false;
  notifyParentHeight();
}

if (closeDetailButton) {
  closeDetailButton.addEventListener("click", () => {
    if (state.lift && !state.animating) selectCard(state.selected);
  });
}

document.querySelectorAll("[data-count]").forEach((button) => {
  button.addEventListener("click", () => changeCardCount(Number(button.dataset.count)));
});

document.querySelectorAll("[data-toggle]").forEach((button) => {
  button.addEventListener("click", () => {
    const key = button.dataset.toggle;
    state[key] = !state[key];
    updateClasses();
    updateControls();
    if (key === "lift" || key === "depth") layoutCards(720);
    if (key === "face") {
      camera.up.set(0, 0, 1);
      moveCamera();
      layoutCards(850, null, compact);
    }
  });
});

let pointerDownState = null;

renderer.domElement.addEventListener("pointerdown", (event) => {
  if (event.isPrimary === false) return;
  pointerDownState = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY
  };
});

renderer.domElement.addEventListener("pointerup", (event) => {
  if (!pointerDownState || pointerDownState.id !== event.pointerId) return;
  const moved = Math.hypot(
    event.clientX - pointerDownState.x,
    event.clientY - pointerDownState.y
  );
  pointerDownState = null;
  if (moved > 10) return;

  const rect = renderer.domElement.getBoundingClientRect();
  const clickX = event.clientX - rect.left;
  const clickY = event.clientY - rect.top;
  pointer.x = (clickX / rect.width) * 2 - 1;
  pointer.y = -(clickY / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const slabMeshes = visibleIndices().map((cardIndex) => cardObjects[cardIndex].children[0]);
  const directHit = raycaster.intersectObjects(slabMeshes, false)[0];
  if (directHit) selectCard(directHit.object.userData.cardIndex);
});

renderer.domElement.addEventListener("pointercancel", () => {
  pointerDownState = null;
});

renderer.domElement.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch") return;
  const rect = renderer.domElement.getBoundingClientRect();
  const normalizedX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  const normalizedY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  pointerNormalized.set(normalizedX, normalizedY);
  const tiltStrength = state.face ? 0.05 : 0.085;
  const verticalPointer = state.face
    ? THREE.MathUtils.clamp(normalizedY, -0.65, 0.2)
    : normalizedY;
  tiltTarget.set(verticalPointer * tiltStrength, normalizedX * tiltStrength);

  pointer.set(normalizedX, -normalizedY);
  raycaster.setFromCamera(pointer, camera);
  const slabMeshes = visibleIndices().map((cardIndex) => cardObjects[cardIndex].children[0]);
  const hoverHit = raycaster.intersectObjects(slabMeshes, false)[0];
  hoveredCard = hoverHit?.object.userData.cardIndex ?? null;
  renderer.domElement.style.cursor = hoveredCard === null ? "default" : "pointer";
});

renderer.domElement.addEventListener("pointerleave", () => {
  pointerNormalized.set(0, 0);
  tiltTarget.set(0, 0);
  hoveredCard = null;
  renderer.domElement.style.cursor = "default";
});

document.addEventListener("keydown", (event) => {
  if (compact && event.key === "Escape" && state.detailOpen) {
    selectCard(state.selected);
    return;
  }
  if (compact && detailPanel.contains(event.target)) return;
  if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
  const indices = visibleIndices();
  const current = Math.max(0, indices.indexOf(state.selected));
  const direction = event.key === "ArrowUp" ? 1 : -1;
  selectCard(indices[(current + direction + indices.length) % indices.length]);
});

let lastStackedState = isStackedLayout();
let lastThreeColState = isThreeColumnLayout();

function resize() {
  const width = Math.max(1, host.clientWidth);
  const height = Math.max(1, host.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  const stacked = isStackedLayout();
  const threeCol = isThreeColumnLayout();
  if (compact) {
    // Leave room for the lifted tile's corners throughout rotation and tilt.
    const halfAngle = THREE.MathUtils.degToRad(17);
    const widthCorrection = Math.max(1, 0.94 / camera.aspect);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfAngle) * widthCorrection));
  } else if (threeCol) {
    const baseFov = 36.5;
    const minAspect = 0.96;
    const baseTan = Math.tan(THREE.MathUtils.degToRad(baseFov / 2));
    const neededTan = camera.aspect < minAspect
      ? baseTan * (minAspect / camera.aspect)
      : baseTan;
    camera.fov = THREE.MathUtils.clamp(
      THREE.MathUtils.radToDeg(2 * Math.atan(neededTan)),
      36.5,
      46
    );
  } else if (stacked) {
    const baseFov = 36.5;
    const minAspect = 0.96;
    const baseTan = Math.tan(THREE.MathUtils.degToRad(baseFov / 2));
    const neededTan = camera.aspect < minAspect
      ? baseTan * (minAspect / camera.aspect)
      : baseTan;
    camera.fov = THREE.MathUtils.clamp(
      THREE.MathUtils.radToDeg(2 * Math.atan(neededTan)),
      36.5,
      46
    );
  } else {
    const baseFov = 39;
    camera.fov = camera.aspect < 0.82 ? 43 : baseFov;
  }
  camera.updateProjectionMatrix();
  if (stacked !== lastStackedState || threeCol !== lastThreeColState) {
    lastStackedState = stacked;
    lastThreeColState = threeCol;
    layoutCards(0);
  }
  notifyParentHeight();
}

new ResizeObserver(resize).observe(host);
new ResizeObserver(notifyParentHeight).observe(experience);
window.addEventListener("load", notifyParentHeight);
document.fonts?.ready.then(notifyParentHeight);

let lookAtZ = 1.45;
camera.position.copy(cameraTarget());
camera.lookAt(0, 0, lookAtZ);
renderPathwayBar();
updateDetails();
updateClasses();
updateControls();
layoutCards(0);
resize();

function animate(now) {
  for (let index = tweens.length - 1; index >= 0; index -= 1) {
    const tween = tweens[index];
    if (now < tween.start) continue;
    const elapsed = Math.min(1, (now - tween.start) / Math.max(1, tween.duration));
    tween.update(tween.easing(elapsed));
    if (elapsed === 1) tweens.splice(index, 1);
  }
  tiltVelocity.x = (tiltVelocity.x + (tiltTarget.x - tiltCurrent.x) * 0.018) * 0.84;
  tiltVelocity.y = (tiltVelocity.y + (tiltTarget.y - tiltCurrent.y) * 0.018) * 0.84;
  tiltCurrent.add(tiltVelocity);

  cardObjects.forEach((object, cardIndex) => {
    const hoverTarget =
      hoveredCard === cardIndex && !state.lift && !state.animating ? 0.09 : 0;
    object.userData.hoverOffset = THREE.MathUtils.lerp(
      object.userData.hoverOffset,
      hoverTarget,
      0.14
    );
    object.children[0].position.z = object.userData.hoverOffset;
    object.children[1].position.z =
      object.userData.labelBaseZ + object.userData.hoverOffset;
    const badge = object.children[2];
    badge.position.z = object.userData.badgeBaseZ + object.userData.hoverOffset;
    badge.position.x = 0;
    badge.position.y = 0;
    badge.rotation.z = 0;
    badge.scale.set(1, 1, 1);
  });

  cursorLight.position.x = THREE.MathUtils.lerp(
    cursorLight.position.x,
    pointerNormalized.x * 4.2,
    0.08
  );
  cursorLight.position.y = THREE.MathUtils.lerp(
    cursorLight.position.y,
    -1 - pointerNormalized.y * 3.2,
    0.08
  );
  if (compact) {
    // Tilt with the camera, not ahead of it: the top layer otherwise swings
    // past the left edge while the camera is still at the angled position.
    const frontProgress = 1 - camera.position.x / 5;
    faceViewTilt = 0.34 * frontProgress;
    viewYaw = -0.08 * (1 - frontProgress);
  } else {
    faceViewTilt = THREE.MathUtils.lerp(faceViewTilt, state.face ? 0.34 : 0, 0.08);
    viewYaw = THREE.MathUtils.lerp(viewYaw, state.face ? 0 : -0.08, 0.08);
  }
  const stacked = isStackedLayout();
  const threeCol = isThreeColumnLayout();
  const compositionTarget = state.lift
    ? compact || stacked || threeCol
      ? 0
      : -2.5
    : 0;
  compositionShift = THREE.MathUtils.lerp(compositionShift, compositionTarget, 0.08);
  stackGroup.position.x = compositionShift;
  stackGroup.rotation.x = tiltCurrent.x + faceViewTilt;
  stackGroup.rotation.y = tiltCurrent.y;
  stackGroup.rotation.z = viewYaw;
  lookAtZ = THREE.MathUtils.lerp(lookAtZ, state.spread ? 1.98 : 1.45, 0.22);
  camera.lookAt(0, 0, lookAtZ);

  let panelTargetY = panelAlignY;
  if (state.lift && !compact && !stacked && !threeCol) {
    camera.updateMatrixWorld();
    stackGroup.updateMatrixWorld(true);
    const selectedWorldPosition = new THREE.Vector3();
    cardObjects[state.selected].getWorldPosition(selectedWorldPosition);
    const projectedPosition = selectedWorldPosition.project(camera);
    const selectedScreenY = ((1 - projectedPosition.y) / 2) * host.clientHeight;
    panelTargetY = THREE.MathUtils.clamp(
      selectedScreenY - host.clientHeight / 2,
      -36,
      36
    );

    const stageRect = stageElement.getBoundingClientRect();
    const introRect = introSection.getBoundingClientRect();
    const panelHeight = detailPanel.offsetHeight;
    const basePanelTop = stageRect.top + (stageRect.height - panelHeight) / 2;
    const minimumOffset = stageRect.top + 12 - basePanelTop;
    const maximumOffset =
      introRect.top - 24 - (basePanelTop + panelHeight);
    panelTargetY = THREE.MathUtils.clamp(
      panelTargetY,
      minimumOffset,
      Math.max(minimumOffset, maximumOffset)
    );

    if (experience.classList.contains("is-switching")) {
      panelAlignY = panelTargetY;
    }
  } else {
    panelAlignY = 0;
  }
  experience.style.setProperty("--panel-align-y", `${panelAlignY.toFixed(2)}px`);

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
