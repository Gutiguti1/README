/* Reef dive: a small canvas game for portfolio/walk.html. No dependencies, all art drawn in code. */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const canvas = $('dive-canvas');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const game = $('dive-game');
  const stage = $('dive-stage');
  const ui = {
    score: $('dive-score'), best: $('dive-best'), zone: $('dive-zone'), air: $('dive-air'), airFill: $('dive-air-fill'),
    pause: $('dive-pause'), restart: $('dive-restart'), identify: $('dive-identify'),
    start: $('dive-start'), go: $('dive-go'),
    question: $('dive-question'), qthumb: $('dive-qthumb'), options: $('dive-options'),
    result: $('dive-result'), verdict: $('dive-verdict'), fact: $('dive-fact'), cont: $('dive-continue'),
    paused: $('dive-paused'), resume: $('dive-resume'), restart2: $('dive-restart-2'),
    over: $('dive-over'), overTitle: $('dive-over-title'), final: $('dive-final'), summary: $('dive-summary'), again: $('dive-again'),
    live: $('dive-live'), log: $('dive-log-groups'), logCount: $('dive-log-count')
  };

  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduce = reduceMQ.matches;
  if (reduceMQ.addEventListener) reduceMQ.addEventListener('change', (e) => { reduce = e.matches; });
  const coarse = window.matchMedia('(pointer: coarse)').matches;

  const STATUS = {
    CR: ['Critically Endangered', 'cr'],
    EN: ['Endangered', 'en'],
    VU: ['Vulnerable', 'vu'],
    LC: ['Least Concern', 'lc'],
    DD: ['Data Deficient', 'ne'],
    NE: ['Not Evaluated', 'ne']
  };

  const ZONES = [
    { id: 'open', name: 'Open water' },
    { id: 'reef', name: 'Coral reef' },
    { id: 'cave', name: 'Cave' }
  ];
  const ZONE_NAME = Object.fromEntries(ZONES.map((z) => [z.id, z.name]));
  const PLACE_NAME = { ...ZONE_NAME, shore: 'Rocky shore' };
  // Which species zones may swim through each place.
  const PLACE_POOL = { open: ['open'], reef: ['reef'], shore: ['open', 'reef'], cave: ['cave'] };

  // move: swim (crosses the view), drift, home (stays near a fixed spot), fixed (does not move)
  const SPECIES = [
    { id: 'turtle', zone: 'open', move: 'swim', name: 'Green sea turtle', sci: 'Chelonia mydas', status: 'EN', r: 46, speed: [36, 52], band: [0.1, 0.6], weight: 3,
      fact: 'Adults graze seagrass meadows and keep them healthy; bycatch, egg harvesting and plastic still threaten them.' },
    { id: 'manta', zone: 'open', move: 'swim', name: 'Giant manta ray', sci: 'Mobula birostris', status: 'EN', r: 72, speed: [40, 55], band: [0.05, 0.45], weight: 2,
      fact: 'A female has a single pup every few years, so fishing for its gill plates pushes numbers down fast.' },
    { id: 'hammerhead', zone: 'open', move: 'swim', name: 'Scalloped hammerhead', sci: 'Sphyrna lewini', status: 'CR', r: 62, speed: [60, 80], band: [0.25, 0.75], weight: 2,
      fact: 'Prized in the shark-fin trade, it has declined by more than 80% across much of its range.' },
    { id: 'jellyfish', zone: 'open', move: 'drift', name: 'Moon jellyfish', sci: 'Aurelia aurita', status: 'NE', r: 32, speed: [8, 16], band: [0.05, 0.5], weight: 2,
      fact: 'It thrives as seas warm and its predators are overfished; sea turtles often mistake plastic bags for it.' },
    { id: 'whaleshark', zone: 'open', move: 'swim', name: 'Whale shark', sci: 'Rhincodon typus', status: 'EN', r: 112, speed: [28, 38], band: [0.2, 0.55], weight: 0.8,
      fact: 'The largest fish alive eats plankton; ship strikes and fisheries have halved its numbers in 75 years.' },
    { id: 'sunfish', zone: 'open', move: 'swim', name: 'Ocean sunfish', sci: 'Mola mola', status: 'VU', r: 56, speed: [18, 28], band: [0.05, 0.4], weight: 1.2,
      fact: 'The world’s heaviest bony fish is a common bycatch in drift nets and swallows plastic bags it mistakes for jellyfish.' },

    { id: 'clownfish', zone: 'reef', move: 'home', wander: [26, 10], name: 'Clownfish', sci: 'Amphiprion ocellaris', status: 'LC', r: 24,
      fact: 'It lives only among host sea anemones, which bleach and die with the reef when the water gets too warm.' },
    { id: 'parrotfish', zone: 'reef', move: 'swim', name: 'Bumphead parrotfish', sci: 'Bolbometopon muricatum', status: 'VU', r: 50, speed: [45, 60], band: [0.45, 0.85], weight: 3,
      fact: 'It grinds coral and algae into fine sand; night spearfishing has wiped it out from many reefs.' },
    { id: 'seahorse', zone: 'reef', move: 'home', wander: [10, 12], name: 'Lined seahorse', sci: 'Hippocampus erectus', status: 'VU', r: 30,
      fact: 'Fathers carry the young; bottom trawling and the dried-seahorse trade take millions of seahorses a year.' },
    { id: 'coral', zone: 'reef', move: 'fixed', name: 'Elkhorn coral', sci: 'Acropora palmata', status: 'CR', r: 62,
      fact: 'It once built the Caribbean’s reef crests; disease and marine heatwaves have killed most of it since the 1980s.' },
    { id: 'hawksbill', zone: 'reef', move: 'swim', name: 'Hawksbill turtle', sci: 'Eretmochelys imbricata', status: 'CR', r: 44, speed: [32, 46], band: [0.4, 0.8], weight: 2,
      fact: 'Its narrow beak picks sponges out of reef crevices; the tortoiseshell trade drove it close to extinction.' },
    { id: 'wrasse', zone: 'reef', move: 'swim', name: 'Napoleon wrasse', sci: 'Cheilinus undulatus', status: 'EN', r: 56, speed: [30, 45], band: [0.35, 0.8], weight: 2,
      fact: 'One of the few predators of crown-of-thorns starfish, it is targeted by the live reef-fish trade for luxury restaurants.' },
    { id: 'blacktip', zone: 'reef', move: 'swim', name: 'Blacktip reef shark', sci: 'Carcharhinus melanopterus', status: 'VU', r: 58, speed: [55, 75], band: [0.3, 0.75], weight: 2,
      fact: 'A shy, small reef predator; heavy inshore fishing has wiped it out from many reefs it once patrolled.' },
    { id: 'lionfish', zone: 'reef', move: 'home', wander: [30, 10], name: 'Red lionfish', sci: 'Pterois volitans', status: 'LC', r: 34,
      fact: 'Native to the Indo-Pacific, it is invasive in the Atlantic and Caribbean, where divers cull it to protect native reef fish.' },
    { id: 'clam', zone: 'reef', move: 'fixed', name: 'Giant clam', sci: 'Tridacna gigas', status: 'VU', r: 38,
      fact: 'It can live over 100 years and weigh 200 kg, fed by algae in its mantle; overharvesting has emptied many reefs.' },
    { id: 'nassau', zone: 'reef', move: 'swim', name: 'Nassau grouper', sci: 'Epinephelus striatus', status: 'CR', r: 44, speed: [26, 38], band: [0.55, 0.9], weight: 2,
      fact: 'It gathers in huge spawning crowds at the same sites every year, which made it easy to overfish; seasonal closures now protect them.' },

    { id: 'cavefish', zone: 'cave', move: 'swim', name: 'Blind cave fish', sci: 'Astyanax mexicanus', status: 'LC', r: 32, speed: [30, 44], band: [0.2, 0.8], weight: 3,
      fact: 'Cave populations in Mexico lost their eyes and colour over generations; they depend on clean, untouched groundwater.' },
    { id: 'lobster', zone: 'cave', move: 'home', wander: [6, 0], name: 'Caribbean spiny lobster', sci: 'Panulirus argus', status: 'DD', r: 36,
      fact: 'It hides in crevices by day and migrates in single-file lines; it supports one of the Caribbean’s most valuable fisheries.' },
    { id: 'moray', zone: 'cave', move: 'fixed', name: 'Green moray', sci: 'Gymnothorax funebris', status: 'LC', r: 36,
      fact: 'Its green colour is yellow mucus over blue skin, and it gapes to pump water over its gills, not to threaten you.' },
    { id: 'nurseshark', zone: 'cave', move: 'swim', name: 'Nurse shark', sci: 'Ginglymostoma cirratum', status: 'VU', r: 58, speed: [16, 26], band: [0.7, 0.9], weight: 2,
      fact: 'It rests in caves and under ledges by day; slow and easy to approach, it is heavily fished in coastal waters.' },
    { id: 'shrimp', zone: 'cave', move: 'home', wander: [5, 2], name: 'Banded coral shrimp', sci: 'Stenopus hispidus', status: 'NE', r: 26,
      fact: 'A cleaner that picks parasites off fish from its crevice; it is widely collected for the aquarium trade.' },
    { id: 'octopus', zone: 'cave', move: 'home', wander: [24, 0], name: 'Common octopus', sci: 'Octopus vulgaris', status: 'LC', r: 32,
      fact: 'Three hearts, blue blood and a life of one to two years; rising demand has sparked a fight over octopus farming.' },
    { id: 'goliath', zone: 'cave', move: 'swim', name: 'Atlantic goliath grouper', sci: 'Epinephelus itajara', status: 'VU', r: 66, speed: [14, 22], band: [0.4, 0.7], weight: 1.3,
      fact: 'It can top 360 kg and lurks in caves and wrecks; a US fishing ban since 1990 helped it recover from near-collapse.' }
  ];
  const BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

  // Home and fixed creatures: species id, world x, offset from the floor (the tunnel floor for cave species).
  const HOMES = [
    ['coral', 1960, 8], ['clownfish', 1780, -40], ['clam', 2140, 4], ['seahorse', 2330, -64],
    ['lionfish', 2470, -80], ['coral', 2560, 8], ['clownfish', 2720, -40],
    ['lobster', 3440, -8], ['shrimp', 3660, -14], ['moray', 3850, -6], ['octopus', 4100, -16], ['shrimp', 4520, -14]
  ];
  const ANEMONES = [1780, 2020, 2720];
  const BOMMIES = [[1960, 52, 190], [2560, 64, 230]];
  const CHANNELS = [[2140, 40, 70], [2420, 36, 64]];

  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ } }
  };

  const BASE_SPEED = 170;
  const AIR_MAX = 100;
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (v) => { const x = clamp(v, 0, 1); return x * x * (3 - 2 * x); };
  const bump = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));

  // ---------- world ----------
  // The outer ground runs open water -> hilly reef -> a rocky slope that rises to a beach. The cave is a
  // tunnel inside that slope, so a point is open water if it is above the ground or inside the tunnel.
  const WW = 4750, WH = 1000, SURF = 44, SKY = 120, REEF_X = 1400, SHORE_X = 2900, LAND_X = 4150;
  const TUN_X = 3060, TUN_END = 4640, POCKET_X = 4380, POCKET_Y = 440;

  function reefFloor(x) {
    let y = 795 + 50 * Math.sin((x - REEF_X) / 210) + 20 * Math.sin(x / 83) + 5 * Math.sin(x / 23);
    y -= 100 * bump(x, 2300, 110);
    for (const [c, w, h] of BOMMIES) y -= h * Math.exp(-(((x - c) / w) ** 4));
    for (const [c, w, d] of CHANNELS) y += d * bump(x, c, w);
    return y;
  }
  function seaFloor(x) {
    const open = 930 + 10 * Math.sin(x / 90) + 4 * Math.sin(x / 37);
    const m = smooth((x - 1250) / 300);
    return m <= 0 ? open : open + (reefFloor(x) - open) * m;
  }
  function landY(x) {
    const u = (x - SHORE_X) / (LAND_X - SHORE_X);
    const rocky = 1 - smooth((x - LAND_X + 260) / 220);
    const y = 840 - (840 - SURF) * u + (16 * Math.sin(x / 61) + 24 * Math.sin(x / 173)) * rocky;
    return Math.max(y, -22 + 4 * Math.sin(x / 90));
  }
  function floorY(x) {
    if (x < 2850) return seaFloor(x);
    const land = landY(x);
    return x < 3000 ? seaFloor(x) + (land - seaFloor(x)) * smooth((x - 2850) / 150) : land;
  }
  function tunnelBot(x) {
    const u = x - TUN_X, e = smooth(u / 300);
    return floorY(TUN_X) + 140 * smooth(u / 450) + (30 * Math.sin(u / 160) + 14 * Math.sin(u / 57)) * e;
  }
  function tunnelTop(x) {
    const u = x - TUN_X;
    const gap = Math.max(112, 230 + 50 * Math.sin(u / 210 + 0.8) - 125 * bump(u, 540, 70) - 125 * bump(u, 1000, 70))
      * (1 - smooth((x - (TUN_END - 130)) / 110));
    return Math.min(tunnelBot(x) - gap, 380 + 500 * (((x - POCKET_X) / 120) ** 4));
  }
  const inTunnelX = (x) => x > TUN_X && x < TUN_END;
  let SHORELINE = LAND_X;
  function inTunnel(x, y) { return inTunnelX(x) && y > floorY(x) - 4 && y < tunnelBot(x) + 4; }
  // Ceiling for something inside the tunnel: the rock, or the air pocket's waterline.
  function tunnelCeil(x) { return Math.max(tunnelTop(x), floorY(x), POCKET_Y - 10); }
  function zoneAt(x, y) {
    if (y !== undefined && inTunnel(x, y)) return 'cave';
    return x < REEF_X ? 'open' : x < SHORE_X ? 'reef' : 'shore';
  }
  function solid(x, y) {
    if (x < 24 || x > WW - 24 || y < SURF - 10) return true;
    if (y <= floorY(x)) return false;
    if (inTunnelX(x)) { const t = tunnelTop(x); return !(y < tunnelBot(x) && y > Math.max(t, POCKET_Y - 10)); }
    return true;
  }
  for (let x = SHORE_X; x < WW; x += 2) if (floorY(x) <= SURF) { SHORELINE = x; break; }
  function pocketAir(x) { return inTunnelX(x) && tunnelTop(x) < POCKET_Y && floorY(x) < tunnelTop(x); }

  const TURTLE = {
    green: { rear: '#6a9150', far: '#557a3f', plas: '#e2d29a', shell: '#5b7f3c', edge: '#34501f', scute: '#7a9b4a', skin: '#7fa760', skinEdge: '#4c6e36' },
    hawksbill: { rear: '#8c7a55', far: '#76663f', plas: '#ead39a', shell: '#7a4a22', edge: '#45260e', scute: '#b0742f', skin: '#a08a5c', skinEdge: '#5e4c2c' }
  };

  // ---------- drawing helpers ----------
  function ellP(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function eye(g, x, y, r) {
    g.fillStyle = '#fff'; ellP(g, x, y, r, r); g.fill();
    g.fillStyle = '#111'; ellP(g, x + r * 0.2, y, r * 0.6, r * 0.6); g.fill();
  }

  const ART = {
    turtle(g, t, p = TURTLE.green) {
      const f = Math.sin(t * 2.4);
      g.fillStyle = p.rear;
      g.save(); g.translate(-34, 6); g.rotate(2.7 + f * 0.2); ellP(g, 12, 0, 14, 6); g.fill(); g.restore();
      g.fillStyle = p.far;
      g.save(); g.translate(14, 6); g.rotate(2.0 - f * 0.45); ellP(g, 22, 0, 25, 7); g.fill(); g.restore();
      g.fillStyle = p.plas; ellP(g, 0, 8, 41, 8); g.fill();
      g.beginPath(); g.moveTo(-45, 8); g.bezierCurveTo(-42, -32, 32, -36, 45, 6); g.closePath();
      g.fillStyle = p.shell; g.fill(); g.lineWidth = 2; g.strokeStyle = p.edge; g.stroke();
      g.fillStyle = p.scute;
      [[-22, -6, 11, 8], [0, -15, 12, 9], [22, -6, 11, 8], [-34, 2, 6, 4], [34, 1, 6, 4]].forEach(([x, y, a, b]) => {
        ellP(g, x, y, a, b); g.fill(); g.lineWidth = 1.4; g.stroke();
      });
      g.fillStyle = p.skin; ellP(g, 47, 1, 9, 6.5); g.fill();
      ellP(g, 57, -2, 11, 8.5, -0.15); g.fill(); g.strokeStyle = p.skinEdge; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = '#111'; ellP(g, 61, -5, 2, 2); g.fill();
      g.fillStyle = p.skin;
      g.save(); g.translate(22, 8); g.rotate(2.3 + f * 0.55); ellP(g, 25, 0, 28, 7.5); g.fill(); g.stroke(); g.restore();
    },
    clownfish(g, t) {
      const w = Math.sin(t * 10) * 0.28;
      g.lineWidth = 1.5; g.strokeStyle = '#24160c';
      g.save(); g.translate(-17, 0); g.rotate(w);
      g.beginPath(); g.moveTo(2, 0); g.lineTo(-12, -10); g.quadraticCurveTo(-8, 0, -12, 10); g.closePath();
      g.fillStyle = '#f07a1a'; g.fill(); g.stroke(); g.restore();
      g.beginPath(); g.moveTo(-10, -8); g.quadraticCurveTo(-2, -19, 10, -9); g.closePath(); g.fillStyle = '#f07a1a'; g.fill(); g.stroke();
      ellP(g, 0, 0, 21, 11.5); g.fillStyle = '#f5801f'; g.fill();
      g.save(); ellP(g, 0, 0, 21, 11.5); g.clip();
      g.fillStyle = '#fff';
      [[7, 6], [-5, 6], [-18, 4]].forEach(([x, w2]) => { g.fillRect(x, -13, w2, 26); g.strokeRect(x, -13, w2, 26); });
      g.restore();
      ellP(g, 0, 0, 21, 11.5); g.stroke();
      eye(g, 15, -3, 2.8);
    },
    manta(g, t) {
      const s = 0.8 + 0.2 * Math.cos(t * 1.8);
      g.strokeStyle = '#1b2833'; g.lineWidth = 2.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-28, 0); g.quadraticCurveTo(-64, Math.sin(t * 2) * 6, -96, 0); g.stroke();
      g.save(); g.scale(1, s);
      g.beginPath(); g.moveTo(34, 0);
      g.bezierCurveTo(30, -34, 2, -62, -24, -84);
      g.bezierCurveTo(-18, -52, -30, -22, -36, 0);
      g.bezierCurveTo(-30, 22, -18, 52, -24, 84);
      g.bezierCurveTo(2, 62, 30, 34, 34, 0); g.closePath();
      g.fillStyle = '#26333f'; g.fill();
      g.fillStyle = '#dfe5e8';
      [-1, 1].forEach((d) => {
        g.beginPath(); g.moveTo(14, d * 14); g.quadraticCurveTo(0, d * 40, -14, d * 52); g.quadraticCurveTo(-6, d * 30, -4, d * 14); g.closePath(); g.fill();
      });
      g.restore();
      g.fillStyle = '#1b2833';
      [-1, 1].forEach((d) => { ellP(g, 38, d * 9, 9, 4, d * 0.5); g.fill(); });
      g.fillStyle = '#9fb2bd'; ellP(g, 30, -12, 1.8, 1.8); g.fill(); ellP(g, 30, 12, 1.8, 1.8); g.fill();
    },
    parrotfish(g, t) {
      const w = Math.sin(t * 5) * 0.2;
      g.lineWidth = 1.6; g.strokeStyle = '#2b5550';
      g.save(); g.translate(-42, 0); g.rotate(w);
      g.beginPath(); g.moveTo(4, -4); g.lineTo(-20, -20); g.quadraticCurveTo(-12, 0, -20, 20); g.lineTo(4, 4); g.closePath();
      g.fillStyle = '#3f7a72'; g.fill(); g.stroke(); g.restore();
      g.beginPath(); g.moveTo(-6, -27); g.quadraticCurveTo(-24, -26, -40, -8); g.lineTo(-30, -10); g.closePath(); g.fillStyle = '#3f7a72'; g.fill();
      g.beginPath();
      g.moveTo(50, 8); g.bezierCurveTo(54, -12, 44, -32, 26, -30);
      g.bezierCurveTo(6, -30, -26, -22, -44, -4); g.lineTo(-44, 4);
      g.bezierCurveTo(-26, 22, 10, 26, 30, 22); g.bezierCurveTo(42, 20, 50, 16, 50, 8); g.closePath();
      g.fillStyle = '#4f8f84'; g.fill();
      g.save(); g.clip();
      g.fillStyle = '#86b9a5'; ellP(g, 0, 22, 50, 12); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1.2;
      for (let x = -30; x < 30; x += 9) for (let y = -16; y < 14; y += 8) { g.beginPath(); g.arc(x + (y % 16 ? 4 : 0), y, 4, -1.2, 1.2); g.stroke(); }
      g.restore();
      g.strokeStyle = '#2b5550'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(50, 8); g.bezierCurveTo(54, -12, 44, -32, 26, -30); g.bezierCurveTo(6, -30, -26, -22, -44, -4); g.stroke();
      g.fillStyle = '#efe4c8'; ellP(g, 50, 10, 5, 4.5); g.fill(); g.stroke();
      g.fillStyle = '#3f7a72'; g.save(); g.translate(16, 6); g.rotate(0.5 + Math.sin(t * 6) * 0.2); ellP(g, -8, 0, 11, 4.5); g.fill(); g.restore();
      eye(g, 33, -8, 3.2);
    },
    hammerhead(g, t) {
      const w = Math.sin(t * 4) * 0.14;
      g.save(); g.rotate(w * 0.25);
      g.fillStyle = '#8796a0'; g.strokeStyle = '#5c6a73'; g.lineWidth = 1.5;
      g.save(); g.translate(-58, 0); g.rotate(w);
      g.beginPath(); g.moveTo(2, 0); g.lineTo(-28, -11); g.lineTo(-19, 0); g.lineTo(-24, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
      [-1, 1].forEach((d) => { g.beginPath(); g.moveTo(20, d * 8); g.lineTo(-6, d * 32); g.lineTo(4, d * 8); g.closePath(); g.fill(); g.stroke(); });
      [-1, 1].forEach((d) => { g.beginPath(); g.moveTo(-26, d * 5); g.lineTo(-38, d * 15); g.lineTo(-34, d * 4); g.closePath(); g.fill(); });
      g.beginPath(); g.moveTo(48, -7); g.bezierCurveTo(20, -14, -30, -10, -60, -2); g.lineTo(-60, 2); g.bezierCurveTo(-30, 10, 20, 14, 48, 7); g.closePath();
      g.fill(); g.stroke();
      g.beginPath(); g.moveTo(44, -4); g.quadraticCurveTo(46, -28, 54, -29); g.quadraticCurveTo(61, -28, 60, -20);
      g.quadraticCurveTo(62, 0, 60, 20); g.quadraticCurveTo(61, 28, 54, 29); g.quadraticCurveTo(46, 28, 44, 4); g.closePath();
      g.fill(); g.stroke();
      g.strokeStyle = '#6b7a84'; g.lineWidth = 3; g.beginPath(); g.moveTo(30, 0); g.lineTo(-40, 0); g.stroke();
      g.fillStyle = '#111'; ellP(g, 55, -26, 2, 2); g.fill(); ellP(g, 55, 26, 2, 2); g.fill();
      g.restore();
    },
    octopus(g, t) {
      g.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const spread = (i - 3.5) / 3.5;
        g.strokeStyle = i % 2 ? '#b24d34' : '#c45a3e';
        g.lineWidth = 4.5;
        g.beginPath(); g.moveTo(spread * 8, 2);
        let x = spread * 8, y = 2;
        for (let j = 1; j <= 7; j++) {
          x += spread * 4.2 + Math.sin(t * 3 + i * 1.3 + j * 0.7) * 1.6;
          y += 2.6 - j * 0.15;
          g.lineTo(x, y);
          if (j === 4) { g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); }
        }
        g.quadraticCurveTo(x + spread * 6, y - 2, x + spread * 5, y - 6);
        g.stroke();
      }
      g.fillStyle = '#cf6145';
      ellP(g, 0, -2, 16, 9); g.fill();
      g.save(); g.translate(-5, -16); g.rotate(-0.45 + Math.sin(t * 1.5) * 0.06); ellP(g, 0, 0, 15, 20); g.fill();
      g.fillStyle = 'rgba(255,220,200,0.35)'; ellP(g, -4, -6, 3, 2); g.fill(); ellP(g, 4, 2, 2.5, 2); g.fill(); ellP(g, -2, 7, 2, 1.6); g.fill();
      g.restore();
      g.fillStyle = '#fff3d6'; ellP(g, 8, -6, 4.2, 4.2); g.fill();
      g.fillStyle = '#111'; g.fillRect(5.6, -6.8, 5, 1.8);
    },
    seahorse(g, t) {
      g.save(); g.rotate(Math.sin(t * 1.6) * 0.06);
      g.fillStyle = '#f0b44a'; g.strokeStyle = '#9a6418'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(-9, -4); g.quadraticCurveTo(-20 + Math.sin(t * 12) * 2, 0, -9, 6); g.closePath(); g.fillStyle = '#f6d48a'; g.fill();
      g.fillStyle = '#f0b44a';
      g.beginPath();
      g.moveTo(22, -26); g.lineTo(10, -28); g.quadraticCurveTo(6, -38, -2, -34);
      g.quadraticCurveTo(-10, -27, -8, -14); g.quadraticCurveTo(-12, 0, -6, 12); g.quadraticCurveTo(-3, 20, 3, 23);
      g.quadraticCurveTo(14, 10, 12, -6); g.quadraticCurveTo(10, -16, 8, -20); g.lineTo(22, -21); g.closePath();
      g.fill(); g.stroke();
      g.lineWidth = 4.5; g.strokeStyle = '#f0b44a'; g.lineCap = 'round';
      g.beginPath(); g.moveTo(2, 21); g.quadraticCurveTo(-1, 33, 7, 35); g.quadraticCurveTo(14, 35, 12, 28); g.quadraticCurveTo(10, 23, 6, 27); g.stroke();
      g.strokeStyle = '#c98a2a'; g.lineWidth = 1.2;
      for (let y = -12; y < 18; y += 5) { g.beginPath(); g.moveTo(-7 + (y > 6 ? 2 : 0), y); g.lineTo(10 - (y > 6 ? 4 : 0), y + 1); g.stroke(); }
      g.fillStyle = '#c98a2a'; g.beginPath(); g.moveTo(-1, -34); g.lineTo(1, -40); g.lineTo(4, -35); g.fill();
      eye(g, 4, -27, 2.4);
      g.restore();
    },
    jellyfish(g, t) {
      const p = Math.sin(t * 2.2);
      const bw = 26 + p * 3, bh = 18 - p * 2.5;
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(235,240,255,0.55)'; g.lineWidth = 1.2;
      for (let i = -4; i <= 4; i++) {
        g.beginPath(); g.moveTo(i * bw / 4.4, 2);
        for (let j = 1; j <= 6; j++) g.lineTo(i * bw / 4.4 + Math.sin(t * 3 + i + j) * 3, 2 + j * 6);
        g.stroke();
      }
      g.strokeStyle = 'rgba(240,190,220,0.7)'; g.lineWidth = 3;
      [-6, -2, 2, 6].forEach((x, i) => {
        g.beginPath(); g.moveTo(x, 0);
        g.bezierCurveTo(x + Math.sin(t * 2 + i) * 6, 10, x - Math.sin(t * 2 + i) * 6, 18, x + Math.sin(t * 2.4 + i) * 4, 26);
        g.stroke();
      });
      g.beginPath(); g.moveTo(-bw, 2); g.bezierCurveTo(-bw, -bh * 1.7, bw, -bh * 1.7, bw, 2); g.quadraticCurveTo(0, -3, -bw, 2); g.closePath();
      g.fillStyle = 'rgba(214,232,250,0.62)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.5; g.stroke();
      g.strokeStyle = 'rgba(226,120,180,0.85)'; g.lineWidth = 2.4;
      [[-11, -6], [-4, -11], [4, -11], [11, -6]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 3.6, 0.4, TAU - 0.4); g.stroke(); });
    },
    coral(g, t) {
      const segs = [
        [0, 0, 0, -26, 15], [0, -26, -28, -52, 12], [-28, -52, -52, -60, 9], [-28, -52, -34, -84, 9], [-52, -60, -66, -76, 7],
        [0, -26, 26, -56, 12], [26, -56, 52, -66, 9], [26, -56, 22, -90, 9], [52, -66, 68, -62, 7], [22, -90, 30, -104, 6], [-34, -84, -26, -96, 6]
      ];
      g.lineCap = 'round';
      const sway = reduce ? 0 : Math.sin(t * 0.8) * 0.6;
      const pass = (extra, color) => {
        g.strokeStyle = color;
        segs.forEach(([x1, y1, x2, y2, w]) => {
          g.lineWidth = w + extra; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2 + sway * (-y2 / 100), y2); g.stroke();
        });
      };
      pass(3, '#9c6533'); pass(0, '#d4975a'); pass(-6, '#e8b67c');
      g.fillStyle = '#f6d6a6';
      segs.forEach(([, , x2, y2, w]) => { if (w <= 9) { ellP(g, x2 + sway * (-y2 / 100), y2, w * 0.45, w * 0.45); g.fill(); } });
      g.fillStyle = 'rgba(120,70,30,0.45)';
      for (let i = 0; i < 26; i++) { const s = segs[i % segs.length]; const f = (i * 0.37) % 1; ellP(g, s[0] + (s[2] - s[0]) * f, s[1] + (s[3] - s[1]) * f, 1, 1); g.fill(); }
    },
    whaleshark(g, t) {
      const w = Math.sin(t * 1.6) * 0.12;
      const body = () => {
        g.beginPath(); g.moveTo(130, 4);
        g.bezierCurveTo(130, -22, 90, -36, 40, -38); g.bezierCurveTo(-20, -40, -80, -20, -112, -6); g.lineTo(-112, 6);
        g.bezierCurveTo(-80, 18, -10, 30, 40, 30); g.bezierCurveTo(90, 30, 128, 22, 130, 4); g.closePath();
      };
      g.fillStyle = '#3a5367';
      g.save(); g.translate(-108, 0); g.rotate(w);
      g.beginPath(); g.moveTo(4, -8); g.quadraticCurveTo(-16, -30, -38, -58); g.quadraticCurveTo(-26, -20, -26, -2); g.quadraticCurveTo(-28, 16, -36, 34); g.quadraticCurveTo(-14, 18, 4, 8); g.closePath(); g.fill();
      g.restore();
      g.beginPath(); g.moveTo(-6, -38); g.lineTo(-30, -68); g.lineTo(-44, -34); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(54, 22); g.lineTo(18, 56); g.lineTo(28, 22); g.closePath(); g.fill();
      body(); g.fill();
      g.save(); body(); g.clip();
      g.fillStyle = '#d8e1e5'; ellP(g, 20, 34, 130, 18); g.fill();
      g.fillStyle = 'rgba(240,246,248,0.9)';
      for (let x = -100, row = 0; x < 124; x += 13, row++) {
        for (let y = -34 + (row % 2) * 6; y < 14; y += 12) { ellP(g, x, y, 2.2, 2.2); g.fill(); }
      }
      g.strokeStyle = 'rgba(240,246,248,0.55)'; g.lineWidth = 1.2;
      for (let y = -24; y < 10; y += 12) { g.beginPath(); g.moveTo(-100, y + 4); g.quadraticCurveTo(10, y - 6, 100, y); g.stroke(); }
      g.restore();
      g.strokeStyle = '#1d2e3b'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(130, 6); g.lineTo(108, 9); g.stroke();
      g.lineWidth = 1.3;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(84 - i * 6, -14); g.quadraticCurveTo(80 - i * 6, 0, 84 - i * 6, 14); g.stroke(); }
      g.fillStyle = '#111'; ellP(g, 112, -6, 2.4, 2.4); g.fill();
    }
,
    hawksbill(g, t) { ART.turtle(g, t, TURTLE.hawksbill); },
    sunfish(g, t) {
      const f = Math.sin(t * 2) * 0.22;
      g.fillStyle = '#7f8e98';
      g.save(); g.translate(-4, -26); g.rotate(-0.12 + f);
      g.beginPath(); g.moveTo(-9, 4); g.lineTo(-5, -46); g.quadraticCurveTo(4, -48, 9, 4); g.closePath(); g.fill(); g.restore();
      g.save(); g.translate(-4, 26); g.rotate(0.12 - f);
      g.beginPath(); g.moveTo(-9, -4); g.lineTo(-5, 46); g.quadraticCurveTo(4, 48, 9, -4); g.closePath(); g.fill(); g.restore();
      g.beginPath(); g.moveTo(-30, -26);
      for (let i = 0; i <= 8; i++) g.quadraticCurveTo(-44, -26 + i * 6.5 - 3, -32, -26 + i * 6.5);
      g.lineTo(-20, 26); g.lineTo(-20, -26); g.closePath(); g.fill();
      ellP(g, 0, 0, 36, 31); g.fillStyle = '#aab7be'; g.fill();
      g.save(); ellP(g, 0, 0, 36, 31); g.clip();
      g.fillStyle = '#d3dbdf'; ellP(g, 6, 22, 34, 14); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 14; i++) { ellP(g, -24 + (i * 37) % 48, -20 + (i * 23) % 36, 1.6, 1.6); g.fill(); }
      g.restore();
      g.fillStyle = '#8c9aa3'; ellP(g, 10, 2, 7, 4, 0.4); g.fill();
      g.fillStyle = '#3d4a52'; ellP(g, 35, 4, 2.6, 2.2); g.fill();
      eye(g, 22, -6, 3.2);
    },
    blacktip(g, t) {
      const w = Math.sin(t * 4) * 0.15;
      const tip = (path, x, y, r) => { g.save(); path(); g.clip(); g.fillStyle = '#15191c'; ellP(g, x, y, r, r); g.fill(); g.restore(); };
      g.fillStyle = '#93a2ab';
      g.save(); g.translate(-56, 0); g.rotate(w);
      const tail = () => { g.beginPath(); g.moveTo(4, -4); g.lineTo(-26, -34); g.quadraticCurveTo(-18, -8, -20, 0); g.lineTo(-16, 18); g.lineTo(4, 6); g.closePath(); };
      tail(); g.fill(); tip(tail, -26, -34, 9); tip(tail, -16, 18, 6);
      g.restore();
      const dorsal = () => { g.beginPath(); g.moveTo(12, -15); g.lineTo(-6, -44); g.lineTo(-14, -14); g.closePath(); };
      g.fillStyle = '#93a2ab'; dorsal(); g.fill(); tip(dorsal, -6, -44, 9);
      const pec = () => { g.beginPath(); g.moveTo(30, 10); g.lineTo(8, 34); g.lineTo(16, 10); g.closePath(); };
      g.fillStyle = '#93a2ab'; pec(); g.fill(); tip(pec, 8, 34, 6);
      g.beginPath(); g.moveTo(-36, -6); g.lineTo(-42, -16); g.lineTo(-46, -4); g.closePath(); g.fill();
      const body = () => { g.beginPath(); g.moveTo(66, 2); g.bezierCurveTo(60, -14, 30, -18, 0, -16); g.bezierCurveTo(-30, -14, -50, -6, -60, -2); g.lineTo(-60, 3); g.bezierCurveTo(-40, 10, 0, 16, 30, 14); g.bezierCurveTo(50, 12, 64, 8, 66, 2); g.closePath(); };
      g.fillStyle = '#9fadb5'; body(); g.fill();
      g.save(); body(); g.clip(); g.fillStyle = '#e9eef0'; ellP(g, 10, 15, 64, 8); g.fill(); g.restore();
      g.strokeStyle = '#5d6a72'; g.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(36 - i * 4, -6); g.lineTo(34 - i * 4, 4); g.stroke(); }
      g.fillStyle = '#111'; ellP(g, 50, -3, 2.2, 2.2); g.fill();
    },
    wrasse(g, t) {
      const w = Math.sin(t * 4) * 0.18;
      g.fillStyle = '#2f7282';
      g.save(); g.translate(-42, 0); g.rotate(w);
      g.beginPath(); g.moveTo(4, -6); g.quadraticCurveTo(-24, -26, -22, 0); g.quadraticCurveTo(-24, 26, 4, 6); g.closePath(); g.fill(); g.restore();
      g.beginPath(); g.moveTo(14, -32); g.quadraticCurveTo(-20, -30, -40, -8); g.lineTo(-30, -10); g.closePath(); g.fill();
      const body = () => {
        g.beginPath(); g.moveTo(50, 10); g.bezierCurveTo(54, -4, 50, -38, 26, -36);
        g.bezierCurveTo(2, -34, -28, -22, -44, -4); g.lineTo(-44, 4);
        g.bezierCurveTo(-26, 24, 10, 28, 30, 24); g.bezierCurveTo(42, 22, 50, 18, 50, 10); g.closePath();
      };
      body(); g.fillStyle = '#3f93a3'; g.fill();
      g.save(); body(); g.clip();
      g.strokeStyle = 'rgba(20,60,70,0.35)'; g.lineWidth = 1.4;
      for (let x = -36; x < 24; x += 7) { g.beginPath(); g.moveTo(x, -30); g.lineTo(x + 4, 24); g.stroke(); }
      g.strokeStyle = '#e3cf7a'; g.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(26, -14 + i * 6); g.bezierCurveTo(34, -18 + i * 6, 38, -10 + i * 6, 46, -12 + i * 6); g.stroke(); }
      g.restore();
      g.fillStyle = '#2a6774'; ellP(g, 50, 11, 6, 5); g.fill();
      g.fillStyle = '#2f7282'; g.save(); g.translate(16, 8); g.rotate(0.5 + Math.sin(t * 5) * 0.2); ellP(g, -8, 0, 12, 5); g.fill(); g.restore();
      eye(g, 34, -10, 3.2);
    },
    lionfish(g, t) {
      const f = Math.sin(t * 2) * 0.12;
      g.lineCap = 'round';
      [0.9, 1.35].forEach((base, side) => {
        g.save(); g.translate(4, 4); g.rotate(base + f * (side ? -1 : 1));
        g.fillStyle = 'rgba(240,200,190,0.28)';
        g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 34, -0.7, 0.7); g.closePath(); g.fill();
        g.setLineDash([4, 3]); g.lineWidth = 1.8;
        for (let i = 0; i < 9; i++) {
          const a = -0.65 + i * 0.16;
          g.strokeStyle = i % 2 ? '#fbeee6' : '#b33a22';
          g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 36, Math.sin(a) * 36); g.stroke();
        }
        g.setLineDash([]); g.restore();
      });
      g.setLineDash([3, 3]); g.lineWidth = 1.8;
      for (let i = 0; i < 12; i++) {
        g.strokeStyle = i % 2 ? '#fbeee6' : '#b33a22';
        g.beginPath(); g.moveTo(-14 + i * 2.8, -7); g.lineTo(-20 + i * 2.8, -30 - Math.sin(i * 0.9) * 4); g.stroke();
      }
      g.setLineDash([]);
      g.fillStyle = 'rgba(240,210,200,0.4)';
      g.beginPath(); g.moveTo(-20, 0); g.lineTo(-38, -10); g.quadraticCurveTo(-34, 0, -38, 10); g.closePath(); g.fill();
      ellP(g, 0, 0, 22, 10.5); g.fillStyle = '#f6e7da'; g.fill();
      g.save(); ellP(g, 0, 0, 22, 10.5); g.clip();
      g.fillStyle = '#a8321f';
      for (let x = -22; x < 22; x += 6) { g.beginPath(); g.moveTo(x, -12); g.lineTo(x + 3, -12); g.lineTo(x + 6, 12); g.lineTo(x + 3, 12); g.closePath(); g.fill(); }
      g.restore();
      g.strokeStyle = '#b33a22'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(14, -8); g.lineTo(16, -15); g.stroke();
      eye(g, 15, -3, 2.6);
    },
    clam(g, t) {
      const open = reduce ? 1 : 0.9 + Math.sin(t * 0.8) * 0.08;
      const edge = (inset) => {
        for (let i = 0; i <= 8; i++) {
          const x = -36 + inset + i * (72 - inset * 2) / 8;
          g.lineTo(x, (-15 + inset * 0.6) * open + (i % 2 ? -5 : 3));
        }
      };
      g.beginPath(); g.moveTo(38, 0); g.quadraticCurveTo(0, 16, -38, 0); edge(0); g.closePath();
      g.fillStyle = '#ddd5c0'; g.fill(); g.strokeStyle = '#9c927a'; g.lineWidth = 1.5; g.stroke();
      g.strokeStyle = 'rgba(120,110,90,0.5)';
      for (let x = -28; x <= 28; x += 9) { g.beginPath(); g.moveTo(x * 0.6, 8); g.lineTo(x, -8 * open); g.stroke(); }
      g.beginPath(); g.moveTo(31, -4); g.quadraticCurveTo(0, 4, -31, -4); edge(5); g.closePath();
      g.fillStyle = '#2b8fb3'; g.fill();
      g.fillStyle = '#7fe0e6';
      for (let i = 0; i < 10; i++) { ellP(g, -24 + i * 5.4, -8 * open + (i % 3) * 2, 1.6, 1.6); g.fill(); }
      g.strokeStyle = '#1d5f7a'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-31, -4); edge(5); g.stroke();
    },
    nassau(g, t) { ART.grouper(g, t, { body: '#cfae86', fin: '#a68560', bars: 'rgba(95,62,36,0.7)', saddle: true }); },
    goliath(g, t) { g.save(); g.scale(1.4, 1.4); ART.grouper(g, t, { body: '#8f7f4c', fin: '#78693c', mottle: '#5b4d2c' }); g.restore(); },
    grouper(g, t, o) {
      const w = Math.sin(t * 4) * 0.16;
      g.fillStyle = o.fin;
      g.save(); g.translate(-38, 0); g.rotate(w);
      g.beginPath(); g.moveTo(2, -6); g.quadraticCurveTo(-22, -20, -20, 0); g.quadraticCurveTo(-22, 20, 2, 6); g.closePath(); g.fill(); g.restore();
      g.beginPath(); g.moveTo(22, -24); g.quadraticCurveTo(0, -36, -30, -14); g.lineTo(-28, -8); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-6, 20); g.quadraticCurveTo(-22, 30, -30, 12); g.closePath(); g.fill();
      const body = () => {
        g.beginPath(); g.moveTo(46, 4); g.bezierCurveTo(46, -16, 28, -26, 4, -26);
        g.bezierCurveTo(-18, -26, -34, -14, -40, -2); g.lineTo(-40, 4);
        g.bezierCurveTo(-30, 18, -10, 24, 10, 22); g.bezierCurveTo(30, 20, 46, 14, 46, 4); g.closePath();
      };
      body(); g.fillStyle = o.body; g.fill();
      g.save(); body(); g.clip();
      if (o.bars) {
        g.fillStyle = o.bars;
        [-26, -12, 2, 16].forEach((x) => { g.beginPath(); g.moveTo(x, -28); g.lineTo(x + 7, -28); g.lineTo(x + 3, 26); g.lineTo(x - 4, 26); g.closePath(); g.fill(); });
        g.strokeStyle = o.bars; g.lineWidth = 3; g.beginPath(); g.moveTo(44, -16); g.lineTo(24, 4); g.stroke();
      }
      if (o.saddle) { g.fillStyle = '#1a120c'; ellP(g, -34, -10, 6, 5); g.fill(); }
      if (o.mottle) {
        g.fillStyle = o.mottle;
        for (let i = 0; i < 16; i++) { ellP(g, -34 + (i * 29) % 74, -20 + (i * 17) % 38, 3 + (i % 3), 2.4 + (i % 2)); g.fill(); }
      }
      g.restore();
      g.fillStyle = o.fin; g.beginPath(); g.moveTo(46, 6); g.quadraticCurveTo(40, 14, 30, 12); g.lineTo(44, 4); g.closePath(); g.fill();
      g.save(); g.translate(14, 6); g.rotate(0.4 + Math.sin(t * 4) * 0.15); ellP(g, -9, 0, 12, 6); g.fill(); g.restore();
      eye(g, 32, -8, 3);
    },
    cavefish(g, t) {
      [[0, 0, 0], [-26, -14, 1.7], [-20, 15, 3.1]].forEach(([x, y, ph]) => {
        const w = Math.sin(t * 9 + ph) * 0.3;
        g.save(); g.translate(x, y + Math.sin(t * 2 + ph) * 2);
        g.fillStyle = 'rgba(244,206,200,0.9)';
        g.save(); g.translate(-10, 0); g.rotate(w); g.beginPath(); g.moveTo(2, 0); g.lineTo(-9, -6); g.lineTo(-9, 6); g.closePath(); g.fill(); g.restore();
        ellP(g, 0, 0, 13, 5.5); g.fill();
        g.fillStyle = 'rgba(230,140,140,0.6)'; ellP(g, 6, 0, 2.5, 3.5); g.fill();
        g.restore();
      });
    },
    lobster(g, t) {
      const a = reduce ? 0 : Math.sin(t * 1.5) * 4;
      g.lineCap = 'round';
      g.strokeStyle = '#c9773a'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(26, -6); g.quadraticCurveTo(54, -30 + a, 84, -24 + a); g.stroke();
      g.beginPath(); g.moveTo(26, -2); g.quadraticCurveTo(56, -16 - a, 86, -6 - a); g.stroke();
      g.strokeStyle = '#a65a28'; g.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(16 - i * 6, 6); g.lineTo(20 - i * 6, 14); g.lineTo(16 - i * 7, 18); g.stroke(); }
      g.fillStyle = '#b8682f';
      for (let i = 4; i >= 0; i--) { ellP(g, -6 - i * 8, 1 + i * 0.6, 9 - i * 0.7, 7 - i * 0.5); g.fill(); }
      g.beginPath(); g.moveTo(-42, 2); g.lineTo(-56, -6); g.lineTo(-58, 10); g.closePath(); g.fill();
      g.fillStyle = '#f1d39a';
      for (let i = 0; i < 5; i++) { ellP(g, -6 - i * 8, -2, 1.8, 1.8); g.fill(); }
      ellP(g, 12, 0, 17, 9); g.fillStyle = '#a85a28'; g.fill();
      g.fillStyle = '#7d3f18';
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(2 + i * 6, -8); g.lineTo(4 + i * 6, -13); g.lineTo(6 + i * 6, -8); g.fill(); }
      g.fillStyle = '#111'; ellP(g, 25, -6, 2, 2); g.fill();
    },
    moray(g, t) {
      const sw = reduce ? 0 : Math.sin(t * 1.4) * 4;
      const gape = 0.5 + Math.sin(t * 2.2) * 0.5;
      g.fillStyle = '#081216'; ellP(g, -24, 12, 22, 10); g.fill();
      g.lineCap = 'round';
      const path = () => { g.beginPath(); g.moveTo(-24, 14); g.bezierCurveTo(-24, -18, -6, -26 + sw, 10, -30 + sw); };
      g.strokeStyle = '#3f6e1e'; g.lineWidth = 19; path(); g.stroke();
      g.strokeStyle = '#679a30'; g.lineWidth = 13; path(); g.stroke();
      g.strokeStyle = '#86b84a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-30, 0); g.bezierCurveTo(-28, -24, -8, -34 + sw, 8, -38 + sw); g.stroke();
      g.save(); g.translate(14, -30 + sw);
      g.fillStyle = '#679a30';
      g.beginPath(); g.moveTo(-8, -9); g.quadraticCurveTo(12, -10, 18, -3); g.lineTo(-4, -1); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-8, 8); g.quadraticCurveTo(10, 8, 16, 2 + gape * 5); g.lineTo(-4, 1); g.closePath(); g.fill();
      g.fillStyle = '#2a1414'; g.beginPath(); g.moveTo(16, -3); g.lineTo(-2, 0); g.lineTo(15, 2 + gape * 5); g.closePath(); g.fill();
      g.fillStyle = '#111'; ellP(g, 4, -6, 2.2, 2.2); g.fill();
      g.restore();
    },
    nurseshark(g, t) {
      const w = Math.sin(t * 2.5) * 0.12;
      g.fillStyle = '#9c7b52';
      g.save(); g.translate(-60, 0); g.rotate(w);
      g.beginPath(); g.moveTo(4, -4); g.lineTo(-42, -12); g.quadraticCurveTo(-46, -4, -38, 3); g.lineTo(4, 6); g.closePath(); g.fill(); g.restore();
      g.beginPath(); g.moveTo(-4, -15); g.lineTo(-16, -34); g.lineTo(-28, -13); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-34, -10); g.lineTo(-44, -25); g.lineTo(-52, -7); g.closePath(); g.fill();
      const body = () => { g.beginPath(); g.moveTo(64, 4); g.bezierCurveTo(64, -10, 40, -16, 10, -16); g.bezierCurveTo(-20, -16, -50, -8, -62, -3); g.lineTo(-62, 4); g.bezierCurveTo(-40, 12, 10, 16, 40, 14); g.bezierCurveTo(56, 12, 64, 10, 64, 4); g.closePath(); };
      g.fillStyle = '#ab895d'; body(); g.fill();
      g.save(); body(); g.clip(); g.fillStyle = '#d8c3a0'; ellP(g, 10, 15, 60, 7); g.fill(); g.restore();
      g.fillStyle = '#9c7b52'; ellP(g, 24, 13, 15, 6, 0.6); g.fill();
      g.strokeStyle = '#6d5435'; g.lineWidth = 1.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(62, 7); g.lineTo(66, 14); g.moveTo(58, 8); g.lineTo(60, 15); g.stroke();
      g.fillStyle = '#111'; ellP(g, 48, -4, 1.8, 1.8); g.fill();
    },
    shrimp(g, t) {
      const a = reduce ? 0 : Math.sin(t * 2) * 5;
      g.lineCap = 'round';
      g.strokeStyle = '#f7f2ea'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(14, -4); g.quadraticCurveTo(40, -30, 64, -34 + a); g.stroke();
      g.beginPath(); g.moveTo(14, -2); g.quadraticCurveTo(44, -14, 66, -12 - a); g.stroke();
      g.beginPath(); g.moveTo(-4, 4); g.quadraticCurveTo(-30, 30, -50, 30 + a); g.stroke();
      g.setLineDash([3, 3]); g.lineWidth = 3;
      [[-1, -16], [1, -8]].forEach(([d, ty]) => {
        g.strokeStyle = '#c8282a'; g.beginPath(); g.moveTo(8, 2); g.lineTo(24, ty); g.stroke();
      });
      g.setLineDash([]);
      g.fillStyle = '#f7f2ea'; ellP(g, 27, -17, 5, 2.6, -0.5); g.fill(); ellP(g, 27, -9, 5, 2.6, -0.2); g.fill();
      for (let i = 0; i < 6; i++) {
        g.fillStyle = i % 2 ? '#f7f2ea' : '#c8282a';
        ellP(g, 10 - i * 6, -Math.sin(i * 0.5) * 3, 7 - i * 0.6, 5.5 - i * 0.4); g.fill();
      }
      g.fillStyle = '#c8282a'; g.beginPath(); g.moveTo(-24, -2); g.lineTo(-34, -8); g.lineTo(-34, 6); g.closePath(); g.fill();
      g.strokeStyle = '#f7f2ea'; g.lineWidth = 1;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(8 - i * 5, 4); g.lineTo(6 - i * 5, 12); g.stroke(); }
      g.fillStyle = '#111'; ellP(g, 15, -5, 1.6, 1.6); g.fill();
    }
  };

  const THUMB = {
    turtle: [0.95, 4, 8], clownfish: [2.1, 4, 0], manta: [0.56, 6, 0], parrotfish: [0.95, 0, 2],
    hammerhead: [0.68, 2, 0], octopus: [1.35, 0, 14], seahorse: [1.25, -4, 0], jellyfish: [1.35, 0, -6],
    coral: [0.8, 0, 46], whaleshark: [0.46, 2, 4], hawksbill: [0.95, 4, 8], sunfish: [0.68, 2, 0],
    blacktip: [0.7, 4, 4], wrasse: [0.95, 0, 4], lionfish: [1.2, 0, 2], clam: [1.6, 0, 8], nassau: [1.15, 0, 0],
    goliath: [0.8, 0, 0], cavefish: [1.7, 10, 0], lobster: [0.95, -12, 8], moray: [1.5, 6, 14],
    nurseshark: [0.78, 0, 4], shrimp: [1.15, -6, 2]
  };

  function drawDiver(g, t, moving) {
    const kick = Math.sin(t * (moving ? 9 : 3)) * (moving ? 0.32 : 0.14);
    [-1, 1].forEach((leg) => {
      g.save(); g.translate(-14, 3 + leg); g.rotate(kick * leg);
      g.strokeStyle = leg < 0 ? '#15232a' : '#22343d'; g.lineWidth = 8.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(-26, 0); g.stroke();
      g.beginPath(); g.moveTo(-25, -4); g.lineTo(-50, -10); g.quadraticCurveTo(-54, -2, -51, 7); g.lineTo(-25, 5); g.closePath();
      g.fillStyle = leg < 0 ? '#b6531c' : '#e8742a'; g.fill();
      g.restore();
    });
    g.strokeStyle = '#3b3b3b'; g.lineWidth = 2; g.beginPath(); g.moveTo(20, -13); g.quadraticCurveTo(34, -16, 38, 2); g.stroke();
    rr(g, -20, -20, 38, 11, 5); g.fillStyle = '#f2c230'; g.fill(); g.strokeStyle = '#a07c12'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#9aa3a8'; g.fillRect(17, -17, 5, 5);
    ellP(g, 0, 0, 23, 10); g.fillStyle = '#22343d'; g.fill();
    g.strokeStyle = '#3fb1aa'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-18, 2); g.lineTo(16, 2); g.stroke();
    g.save(); g.translate(14, 2); g.rotate(0.25 + Math.sin(t * 2) * 0.08);
    g.strokeStyle = '#22343d'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(20, 0); g.stroke();
    g.fillStyle = '#e0ad85'; ellP(g, 23, 0, 3.6, 3.6); g.fill();
    g.restore();
    g.fillStyle = '#22343d'; ellP(g, 30, -4, 9.5, 9.5); g.fill();
    g.fillStyle = '#e0ad85'; ellP(g, 34, -1, 6, 6.5); g.fill();
    rr(g, 30, -10, 10, 7.5, 2.5); g.fillStyle = '#a8e6f2'; g.fill(); g.strokeStyle = '#101b20'; g.lineWidth = 2; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(32, -8.5, 2.5, 2.5);
    g.fillStyle = '#4a4a4a'; ellP(g, 38.5, 2, 3, 3); g.fill();
  }

  // ---------- state ----------
  let W = 960, H = 560, k = 1;
  let state = 'start';
  let time = 0;
  let best = Number(store.get('reefDive.best', 0)) || 0;
  let logbook = store.get('reefDive.logbook', {}) || {};
  const cam = { x: 0, y: 0 };
  const diver = { x: 260, y: 230, vx: 0, vy: 0, dir: 1, air: AIR_MAX };
  let creatures = [], bubbles = [], trail = [], floats = [];
  let score = 0, elapsed = 0, spawnIn = 0, bubbleIn = 0, trailIn = 0;
  let diveLog = [], answered = 0, lowWarned = false, refillNoted = false;
  let current = null, nearby = null, lastNearby = null, zone = 'open', zoneHold = 0, toast = null;
  const keys = new Set();
  let pointer = null, target = null;
  let skyGrad = null, waterGrad = null, groundGrad = null, beachGrad = null, tunnelGrad = null;

  // ---------- scenery ----------
  function seeded(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  const VENTS = [{ x: 620 }, { x: 1160 }, { x: 2090 }, { x: 2660 }, { x: 3000 }, { x: 3720, cave: true }, { x: 4200, cave: true }];
  const ventY = (v) => (v.cave ? tunnelBot(v.x) : floorY(v.x));
  const slopeAt = (x) => Math.abs(floorY(x + 6) - floorY(x - 6)) / 12;
  const scenery = (() => {
    const r = seeded(11);
    const decor = [];
    for (let x = 30; x < REEF_X - 40; x += 18 + r() * 22) decor.push({ x, type: r() < 0.88 ? 'grass' : 'rock', s: 0.7 + r() * 0.8, c: r() < 0.5 ? '#3c8a52' : '#2f7445', p: r() * TAU });
    const reefColors = { branch: ['#e5739a', '#a77bd1', '#f2a65a', '#5fc4b4'], brain: ['#d9b45a', '#9fc06b', '#c98bb0'], fan: ['#8b5fbf', '#d0586a'], sponge: ['#e8a33c', '#c95a8a'] };
    for (let x = REEF_X + 40; x < SHORE_X + 40; x += 18 + r() * 16) {
      if (ANEMONES.some((a) => Math.abs(a - x) < 28) || HOMES.some(([id, hx]) => (id === 'coral' || id === 'clam') && Math.abs(hx - x) < 40)) continue;
      if (CHANNELS.some(([c, w]) => bump(x, c, w) > 0.3)) { if (r() < 0.5) decor.push({ x, type: 'ripple', s: 1, c: '#e6d3a0', p: 0 }); continue; }
      const steep = slopeAt(x) > 1.4;
      const roll = r();
      const type = steep ? (roll < 0.5 ? 'sponge' : 'fan') : roll < 0.28 ? 'branch' : roll < 0.52 ? 'brain' : roll < 0.67 ? 'fan' : roll < 0.82 ? 'sponge' : 'grass';
      const pal = reefColors[type] || ['#3c8a52'];
      decor.push({ x, type, s: (steep ? 0.5 : 0.7) + r() * 0.6, c: pal[Math.floor(r() * pal.length)], p: r() * TAU });
    }
    ANEMONES.forEach((x) => decor.push({ x, type: 'anemone', s: 1, c: '#f0a0bd', p: r() * TAU }));
    for (let x = SHORE_X + 60; x < LAND_X - 30; x += 26 + r() * 30) {
      if (x > TUN_X - 30 && x < 3370) continue;
      const depth = floorY(x) - SURF, roll = r();
      const type = depth > 220 && roll < 0.35 ? 'kelp' : roll < 0.7 ? 'boulder' : roll < 0.85 ? 'urchin' : 'grass';
      decor.push({ x, type, s: 0.6 + r() * 0.7, c: type === 'kelp' ? '#7d8a3a' : '#3c8a52', p: r() * TAU });
    }
    for (let x = TUN_X + 300; x < TUN_END - 60; x += 40 + r() * 60) {
      if (Math.abs(x - POCKET_X) < 140) continue;
      decor.push({ x, type: 'stalactite', s: 0.6 + r() * 0.9, c: '#3b484b', p: 0 });
      if (r() < 0.45) decor.push({ x: x + 20, type: 'stalagmite', s: 0.5 + r() * 0.7, c: '#36433f', p: 0 });
    }
    [4330, 4570].forEach((x, i) => decor.push({ x, type: 'palm', s: i ? 0.85 : 1, c: '#3f7d3a', p: r() * TAU }));
    for (let x = LAND_X + 80; x < WW - 20; x += 50 + r() * 60) decor.push({ x, type: 'tuft', s: 0.7 + r() * 0.5, c: '#8aa34f', p: r() * TAU });
    VENTS.forEach((v) => decor.push({ x: v.x, type: 'vent', s: 1, c: v.cave ? '#1f2a2c' : '#44504f', p: 0, cave: v.cave }));
    decor.sort((a, b) => a.x - b.x);
    const rays = [];
    for (let x = 40; x < LAND_X - 200; x += 160 + r() * 160) rays.push({ x, w: 40 + r() * 70, p: r() * TAU });
    const snow = [];
    for (let i = 0; i < 36; i++) snow.push({ x: r(), y: r(), s: 0.6 + r() * 1.4, p: r() * TAU });
    return { decor, rays, snow };
  })();

  function drawDecor(d, amb) {
    const g = ctx, s = d.s;
    const y = d.type === 'stalactite' ? tunnelTop(d.x) : d.type === 'stalagmite' || d.cave ? tunnelBot(d.x) : floorY(d.x);
    const sway = Math.sin(amb * 1.2 + d.p);
    g.lineCap = 'round';
    switch (d.type) {
      case 'grass':
        g.strokeStyle = d.c; g.lineWidth = 3;
        g.beginPath(); g.moveTo(d.x, y + 6); g.quadraticCurveTo(d.x + sway * 3, y - 30 * s, d.x + sway * 6, y - 60 * s); g.stroke();
        break;
      case 'rock':
        g.fillStyle = '#5b6b6c'; ellP(g, d.x, y + 6, 30 * s, 14 * s); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.12)'; ellP(g, d.x - 8 * s, y, 10 * s, 4 * s); g.fill();
        break;
      case 'brain':
        g.fillStyle = d.c; g.beginPath(); g.ellipse(d.x, y + 6, 24 * s, 22 * s, 0, Math.PI, TAU); g.fill();
        g.strokeStyle = 'rgba(60,40,20,0.3)'; g.lineWidth = 1.5;
        for (let i = -2; i <= 2; i++) {
          g.beginPath(); g.moveTo(d.x + i * 8 * s, y + 4);
          g.bezierCurveTo(d.x + i * 8 * s + 6, y - 6 * s, d.x + i * 6 * s - 6, y - 12 * s, d.x + i * 4 * s, y - 18 * s + Math.abs(i) * 4);
          g.stroke();
        }
        break;
      case 'branch': {
        g.strokeStyle = d.c; g.lineWidth = 5 * s;
        const tip = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
        const sw = sway * 2;
        tip(d.x, y + 4, d.x, y - 26 * s);
        tip(d.x, y - 14 * s, d.x - 16 * s + sw, y - 40 * s);
        tip(d.x, y - 20 * s, d.x + 14 * s + sw, y - 46 * s);
        tip(d.x, y - 26 * s, d.x + 2 * s + sw, y - 56 * s);
        tip(d.x - 9 * s, y - 28 * s, d.x - 22 * s + sw, y - 30 * s);
        g.fillStyle = 'rgba(255,255,255,0.35)';
        [[-16, -40], [14, -46], [2, -56]].forEach(([ox, oy]) => { ellP(g, d.x + ox * s + sw, y + oy * s, 2.2 * s, 2.2 * s); g.fill(); });
        break;
      }
      case 'fan': {
        g.strokeStyle = d.c; g.globalAlpha = 0.85; g.lineWidth = 1.6;
        const sw = sway * 3;
        for (let i = 0; i <= 8; i++) {
          const a = -1.15 + i * 0.29;
          g.beginPath(); g.moveTo(d.x, y + 4); g.quadraticCurveTo(d.x + Math.sin(a) * 26 * s, y - 24 * s, d.x + Math.sin(a) * 40 * s + sw, y - Math.cos(a) * 50 * s); g.stroke();
        }
        for (let j = 1; j <= 3; j++) { g.beginPath(); g.ellipse(d.x + sw * j / 3, y, 13 * j * s, 16 * j * s, 0, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
        g.lineWidth = 4; g.beginPath(); g.moveTo(d.x, y + 6); g.lineTo(d.x, y - 6 * s); g.stroke();
        g.globalAlpha = 1;
        break;
      }
      case 'sponge':
        [[-9, 34], [0, 46], [9, 28]].forEach(([ox, h]) => {
          rr(g, d.x + ox * s - 4.5 * s, y - h * s, 9 * s, h * s + 6, 4 * s); g.fillStyle = d.c; g.fill();
          g.fillStyle = 'rgba(40,20,10,0.45)'; ellP(g, d.x + ox * s, y - h * s + 2.5 * s, 3 * s, 1.6 * s); g.fill();
        });
        break;
      case 'anemone':
        g.fillStyle = '#b25a7a'; ellP(g, d.x, y + 2, 20, 8); g.fill();
        for (let i = 0; i < 18; i++) {
          const a = -1.35 + i * 0.16, w = Math.sin(amb * 2 + i * 0.7 + d.p) * 4;
          const ex = d.x + Math.sin(a) * 30 + w, ey = y - Math.cos(a) * 30 - 4;
          g.strokeStyle = d.c; g.lineWidth = 4.5;
          g.beginPath(); g.moveTo(d.x + Math.sin(a) * 8, y); g.quadraticCurveTo(d.x + Math.sin(a) * 18, ey + 12, ex, ey); g.stroke();
          g.fillStyle = '#ffd9e6'; ellP(g, ex, ey, 2.6, 2.6); g.fill();
        }
        break;
      case 'stalactite':
        g.fillStyle = d.c; g.beginPath(); g.moveTo(d.x - 12 * s, y - 4); g.lineTo(d.x + 2 * s, y + 46 * s); g.lineTo(d.x + 12 * s, y - 4); g.closePath(); g.fill();
        break;
      case 'stalagmite':
        g.fillStyle = d.c; g.beginPath(); g.moveTo(d.x - 14 * s, y + 6); g.lineTo(d.x - 2 * s, y - 40 * s); g.lineTo(d.x + 14 * s, y + 6); g.closePath(); g.fill();
        break;
      case 'ripple':
        g.strokeStyle = 'rgba(255,248,225,0.55)'; g.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(d.x + i * 7 - 7, y + 10 + i * 3, 9, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
        break;
      case 'boulder':
        g.fillStyle = '#56615f'; ellP(g, d.x, y + 4, 22 * s, 13 * s, 0.2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.1)'; ellP(g, d.x - 6 * s, y - 2 * s, 8 * s, 4 * s); g.fill();
        break;
      case 'urchin':
        g.strokeStyle = '#141a24'; g.lineWidth = 1.4;
        for (let i = 0; i < 12; i++) { const a = Math.PI + (i / 11) * Math.PI; g.beginPath(); g.moveTo(d.x, y - 3); g.lineTo(d.x + Math.cos(a) * 14 * s, y - 3 + Math.sin(a) * 14 * s); g.stroke(); }
        g.fillStyle = '#1d2433'; ellP(g, d.x, y - 2, 6 * s, 5 * s); g.fill();
        break;
      case 'kelp':
        g.strokeStyle = d.c; g.lineWidth = 4;
        for (let i = -1; i <= 1; i++) {
          const h = (120 + i * 30) * s;
          g.beginPath(); g.moveTo(d.x + i * 6, y + 4);
          g.bezierCurveTo(d.x + i * 6 + sway * 10, y - h * 0.35, d.x + i * 6 - sway * 10, y - h * 0.7, d.x + i * 8 + sway * 14, y - h); g.stroke();
          g.fillStyle = '#9aa84a';
          for (let j = 1; j <= 3; j++) { ellP(g, d.x + i * 7 + sway * 6 * j / 3 + 5, y - h * j / 3.4, 6, 2.6, -0.5); g.fill(); }
        }
        break;
      case 'palm': {
        const lean = 0.25 + sway * 0.03, h = 110 * s;
        const tx = d.x - Math.sin(lean) * h, ty = y - Math.cos(lean) * h;
        g.strokeStyle = '#8a6a44'; g.lineWidth = 8 * s;
        g.beginPath(); g.moveTo(d.x, y + 4); g.quadraticCurveTo(d.x - 4, y - h * 0.5, tx, ty); g.stroke();
        g.strokeStyle = 'rgba(60,40,20,0.35)'; g.lineWidth = 1.5;
        for (let i = 1; i < 8; i++) { const f = i / 8; g.beginPath(); g.moveTo(d.x + (tx - d.x) * f - 4, y + (ty - y) * f); g.lineTo(d.x + (tx - d.x) * f + 4, y + (ty - y) * f - 2); g.stroke(); }
        g.fillStyle = d.c;
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI + i * (Math.PI / 6) + sway * 0.05, len = 48 * s;
          g.beginPath(); g.moveTo(tx, ty);
          g.quadraticCurveTo(tx + Math.cos(a) * len * 0.6, ty + Math.sin(a) * len * 0.6 - 16 * s, tx + Math.cos(a) * len, ty + Math.sin(a) * len * 0.5 + 10 * s);
          g.quadraticCurveTo(tx + Math.cos(a) * len * 0.5, ty + Math.sin(a) * len * 0.3 - 4 * s, tx, ty);
          g.fill();
        }
        g.fillStyle = '#6b4a2a'; ellP(g, tx + 3, ty + 5, 4 * s, 4 * s); ellP(g, tx - 4, ty + 6, 4 * s, 4 * s); g.fill();
        break;
      }
      case 'tuft':
        g.strokeStyle = d.c; g.lineWidth = 2;
        for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(d.x + i * 2, y + 2); g.lineTo(d.x + i * 5 + sway * 2, y - 14 * s + Math.abs(i) * 3); g.stroke(); }
        break;
      case 'vent':
        g.fillStyle = d.c; ellP(g, d.x, y + 4, 18, 9); g.fill();
        g.fillStyle = '#121a1a'; ellP(g, d.x, y + 1, 6, 3); g.fill();
        break;
      default:
    }
  }

  // ---------- layout ----------
  function layout() {
    const cssW = stage.clientWidth || 960;
    const narrow = cssW < 600;
    W = narrow ? 600 : 960; H = narrow ? 880 : 560;
    canvas.style.aspectRatio = `${W} / ${H}`;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssW * dpr * H / W);
    k = canvas.width / W;
    skyGrad = ctx.createLinearGradient(0, -SKY, 0, SURF);
    skyGrad.addColorStop(0, '#f3ecdf'); skyGrad.addColorStop(1, '#cfe7e6');
    groundGrad = ctx.createLinearGradient(SHORE_X - 60, 0, SHORE_X + 140, 0);
    groundGrad.addColorStop(0, '#d6c08a'); groundGrad.addColorStop(1, 'rgba(214,192,138,0)');
    beachGrad = ctx.createLinearGradient(LAND_X - 320, 0, LAND_X - 120, 0);
    beachGrad.addColorStop(0, 'rgba(226,207,152,0)'); beachGrad.addColorStop(1, '#e2cf98');
    tunnelGrad = ctx.createLinearGradient(TUN_X, 0, TUN_X + 450, 0);
    tunnelGrad.addColorStop(0, '#174f63'); tunnelGrad.addColorStop(1, '#0a2632');
    waterGrad = ctx.createLinearGradient(0, SURF, 0, WH);
    waterGrad.addColorStop(0, '#4fb0c4'); waterGrad.addColorStop(0.45, '#1f7895'); waterGrad.addColorStop(1, '#0b3550');
    updateCamera(1, true);
    render();
  }

  function updateCamera(dt, snap) {
    const tx = clamp(diver.x - W / 2, 0, WW - W), ty = clamp(diver.y - H * 0.5, -SKY, WH - H);
    if (snap || reduce) { cam.x = tx; cam.y = ty; return; }
    const e = Math.min(1, dt * 5);
    cam.x += (tx - cam.x) * e; cam.y += (ty - cam.y) * e;
  }

  // ---------- entities ----------
  function center(c) {
    switch (c.sp.id) {
      case 'coral': return [c.x, c.y - 52];
      case 'clam': return [c.x, c.y - 8];
      case 'moray': return [c.x - 4 * c.dir, c.y - 10];
      case 'octopus': return [c.x, c.y - 4];
      case 'lobster': return [c.x + 10 * c.dir, c.y];
      default: return [c.x, c.y];
    }
  }

  function swimY(c) {
    const cave = c.sp.zone === 'cave';
    const r = c.sp.r, top = cave ? tunnelCeil(c.x) : SURF + 40, floor = cave ? tunnelBot(c.x) - 10 : floorY(c.x) - (c.sp.zone === 'reef' ? 30 : 10);
    const lo = top + r * 0.5, hi = floor - r * 0.6;
    return lo < hi ? lo + (hi - lo) * c.frac : (top + floor) / 2;
  }

  function blockedAhead(c) {
    const x = c.x + c.dir * (c.sp.r + 20);
    if (x < c.sp.r || x > WW - c.sp.r) return true;
    if (c.sp.zone === 'cave') return x < 3320 || x > TUN_END - 60;
    return !PLACE_POOL[zoneAt(x)].includes(c.sp.zone) || floorY(x) - SURF < c.sp.r * 2 + 80;
  }

  function spawnSwimmer(inside) {
    let x;
    if (inside) x = rand(cam.x + W * 0.15, cam.x + W * 0.85);
    else {
      const side = Math.random() < 0.5 ? -1 : 1;
      x = side < 0 ? cam.x - 150 : cam.x + W + 150;
      if (x < 40 || x > WW - 40) x = side < 0 ? cam.x + W + 150 : cam.x - 150;
      if (x < 40 || x > WW - 40) return;
    }
    const place = inTunnelX(x) && zone === 'cave' ? 'cave' : zoneAt(x);
    const pool = SPECIES.filter((s) => PLACE_POOL[place].includes(s.zone) && (s.move === 'swim' || s.move === 'drift') && !(s.r > 55 && creatures.some((c) => c.sp === s)));
    if (!pool.length) return;
    let pick = Math.random() * pool.reduce((a, s) => a + s.weight, 0), sp = pool[0];
    for (const s of pool) { pick -= s.weight; if (pick <= 0) { sp = s; break; } }
    if (place !== 'cave' && floorY(x) - SURF < sp.r * 2 + 80) return;
    const dir = inside ? (Math.random() < 0.5 ? 1 : -1) : (x < cam.x ? 1 : -1);
    const c = { sp, x, y: 0, dir, speed: rand(sp.speed[0], sp.speed[1]), t: rand(0, 10), frac: rand(sp.band[0], sp.band[1]), done: false };
    c.y = swimY(c);
    creatures.push(c);
  }

  function resetDive() {
    diver.x = 260; diver.y = 230; diver.vx = diver.vy = 0; diver.dir = 1; diver.air = AIR_MAX;
    updateCamera(1, true);
    creatures = HOMES.map(([id, x, off]) => {
      const sp = BY_ID[id], y = (sp.zone === 'cave' ? tunnelBot(x) : floorY(x)) + off;
      return { sp, x, y, hx: x, hy: y, dir: Math.random() < 0.5 ? 1 : -1, t: rand(0, 10), ph: rand(0, TAU), done: false };
    });
    for (let i = 0; i < 3; i++) spawnSwimmer(true);
    bubbles = []; trail = []; floats = [];
    score = 0; elapsed = 0; spawnIn = 2; bubbleIn = 7; trailIn = 0;
    diveLog = []; answered = 0; lowWarned = false; refillNoted = false;
    current = null; nearby = null; lastNearby = null; target = null; pointer = null; toast = null;
    zone = 'open'; ui.zone.textContent = PLACE_NAME.open;
    keys.clear();
  }

  function addFloat(text, x, y, color) { floats.push({ text, x, y, t: 0, color }); }

  function announce(msg) { ui.live.textContent = ''; window.setTimeout(() => { ui.live.textContent = msg; }, 30); }

  // ---------- update ----------
  function inputVector() {
    let dx = 0, dy = 0;
    if (keys.has('left')) dx -= 1;
    if (keys.has('right')) dx += 1;
    if (keys.has('up')) dy -= 1;
    if (keys.has('down')) dy += 1;
    if (dx || dy) {
      target = null;
      const l = Math.hypot(dx, dy), m = keys.has('fast') ? 1.65 : 1;
      return [dx / l * m, dy / l * m];
    }
    if (pointer && pointer.stick) {
      target = null;
      const ox = pointer.x - pointer.ox, oy = pointer.y - pointer.oy, l = Math.hypot(ox, oy);
      if (l < 6) return [0, 0];
      const m = Math.min(1, l / 70) * 1.6;
      return [ox / l * m, oy / l * m];
    }
    if (target) {
      const ox = target.x - diver.x, oy = target.y - diver.y, l = Math.hypot(ox, oy);
      if (l < 10) { target = null; return [0, 0]; }
      const m = Math.min(1, l / 60);
      return [ox / l * m, oy / l * m];
    }
    return [0, 0];
  }

  function blockedAt(x, y) { return solid(x, y - 14) || solid(x, y + 16) || solid(x + 28, y) || solid(x - 28, y); }

  function moveDiver(dx, dy) {
    const nx = diver.x + dx, ny = diver.y + dy;
    if (!blockedAt(nx, ny)) { diver.x = nx; diver.y = ny; return; }
    if (dx) {
      const first = dy > 0 ? 1 : -1;
      for (const s of [0, 4 * first, -4 * first, 8 * first, -8 * first, 12 * first, -12 * first]) {
        if (!blockedAt(nx, diver.y + s)) { diver.x = nx; diver.y += s; diver.vy *= 0.6; return; }
      }
    }
    if (dy && !blockedAt(diver.x, ny)) { diver.y = ny; diver.vx *= 0.3; return; }
    diver.vx *= 0.3; diver.vy *= 0.3;
  }

  function updateCreatures(dt) {
    const cx = cam.x + W / 2;
    for (const c of creatures) {
      c.t += dt;
      const m = c.sp.move;
      if (m === 'fixed') continue;
      if (m === 'home') {
        const [wx, wy] = c.sp.wander;
        const a = c.t * 0.35 + c.ph;
        c.x = c.hx + Math.sin(a) * wx;
        c.y = c.hy + Math.sin(c.t * 0.6 + c.ph) * wy;
        if (wx > 8) c.dir = Math.cos(a) >= 0 ? 1 : -1;
        continue;
      }
      c.x += c.dir * c.speed * (c.done ? 1.7 : 1) * dt;
      if (blockedAhead(c)) c.dir *= -1;
      const base = swimY(c);
      c.y = base + (m === 'drift' ? Math.sin(c.t * 0.7) * 30 : Math.sin(c.t * 0.9) * 8);
    }
    creatures = creatures.filter((c) => c.sp.move === 'home' || c.sp.move === 'fixed' || Math.abs(c.x - cx) < W * 1.6);
    spawnIn -= dt;
    if (spawnIn <= 0) {
      const swimmers = creatures.filter((c) => c.sp.move === 'swim' || c.sp.move === 'drift').length;
      if (swimmers < (W < 700 ? 5 : 6)) spawnSwimmer(false);
      spawnIn = rand(1.8, 3.8);
    }
  }

  function update(dt) {
    if (state === 'start') { time += dt; updateCreatures(dt); return; }
    if (state !== 'playing') return;
    time += dt; elapsed += dt;

    const [ix, iy] = inputVector();
    const ease = Math.min(1, dt * 4);
    diver.vx += (ix * BASE_SPEED - diver.vx) * ease;
    diver.vy += (iy * BASE_SPEED - diver.vy) * ease;
    moveDiver(diver.vx * dt, diver.vy * dt);
    if (diver.vx > 12) diver.dir = 1; else if (diver.vx < -12) diver.dir = -1;
    updateCamera(dt, false);

    const here = zoneAt(diver.x, diver.y);
    zoneHold = here === zone ? 0 : zoneHold + dt;
    if (zoneHold > 0.4) {
      zone = here; zoneHold = 0; ui.zone.textContent = PLACE_NAME[here];
      toast = { text: PLACE_NAME[here], t: 0 };
      announce(here === 'cave' ? 'Entering the cave. You cannot surface here; look for the air pocket.'
        : here === 'shore' ? 'Rocky shore. The slope rises to a beach; the cave opens into the slope.' : `Entering ${PLACE_NAME[here].toLowerCase()}.`);
    }
    const z = here;

    const speedFrac = Math.hypot(diver.vx, diver.vy) / BASE_SPEED;
    const atSurface = z !== 'cave' && diver.y <= SURF + 16;
    const inPocket = z === 'cave' && pocketAir(diver.x) && diver.y <= POCKET_Y + 18;
    if (atSurface || inPocket) {
      diver.air = Math.min(AIR_MAX, diver.air + 30 * dt);
      if (!refillNoted) { refillNoted = true; announce(inPocket ? 'Air pocket. Refilling air.' : 'At the surface, refilling air.'); }
    } else {
      refillNoted = false;
      diver.air -= ((1.7 + Math.min(1.3, elapsed * 0.01)) * (z === 'cave' ? 1.15 : 1) + 2.4 * speedFrac * speedFrac) * dt;
    }
    if (diver.air <= 25 && !lowWarned) {
      lowWarned = true;
      announce(z === 'cave' ? 'Air low. Find the air pocket or swim out of the cave.' : 'Air low. Head for the surface.');
    }
    if (diver.air > 40) lowWarned = false;
    if (diver.air <= 0) { diver.air = 0; gameOver(); return; }

    updateCreatures(dt);

    bubbleIn -= dt;
    if (bubbleIn <= 0) {
      const near = VENTS.filter((v) => v.x > cam.x - 150 && v.x < cam.x + W + 150 && !!v.cave === (zone === 'cave'));
      if (near.length) {
        const v = near[Math.floor(Math.random() * near.length)];
        bubbles.push({ x: v.x, y: ventY(v) - 6, r: 13, t: 0, cave: v.cave });
        bubbleIn = rand(9, 15) * (v.cave ? 1.3 : 1);
      } else bubbleIn = 2;
    }
    for (const b of bubbles) {
      b.t += dt; b.y -= 36 * dt; b.x += Math.sin(b.t * 2) * 18 * dt;
      if (Math.hypot(b.x - diver.x, b.y - diver.y) < b.r + 28) {
        b.caught = true;
        diver.air = Math.min(AIR_MAX, diver.air + 30);
        score += 10;
        addFloat('+30 air', b.x, b.y, '#e9fbff');
        announce('Air bubble caught. Plus 30 air.');
      }
    }
    bubbles = bubbles.filter((b) => !b.caught && b.y > (b.cave ? Math.max(tunnelTop(b.x), POCKET_Y) : SURF) + 6 && !(b.cave ? false : solid(b.x, b.y)));

    trailIn -= dt;
    if (trailIn <= 0 && !atSurface && !inPocket) {
      trail.push({ x: diver.x + diver.dir * 38, y: diver.y, t: 0, r: rand(1.5, 3.5) });
      trailIn = reduce ? 1.4 : rand(0.35, 0.8);
    }
    for (const p of trail) { p.t += dt; p.y -= 40 * dt; p.x += Math.sin(p.t * 5 + p.r) * 8 * dt; }
    trail = trail.filter((p) => p.t < 4 && !solid(p.x, p.y - 4) && p.y > SURF);
    for (const f of floats) f.t += dt;
    floats = floats.filter((f) => f.t < 1.4);
    if (toast) { toast.t += dt; if (toast.t > 2.4) toast = null; }

    nearby = findNearby();
    if (nearby !== lastNearby) {
      lastNearby = nearby;
      ui.identify.hidden = !nearby;
      if (nearby) announce(`A species is close. ${coarse ? 'Tap it or the Identify button' : 'Press Space'} to identify it.`);
    }
  }

  function findNearby() {
    let bestC = null, bestD = Infinity;
    for (const c of creatures) {
      if (c.done) continue;
      const [cx, cy] = center(c);
      const d = Math.hypot(cx - diver.x, cy - diver.y) - c.sp.r;
      if (d < 60 && d < bestD) { bestD = d; bestC = c; }
    }
    return bestC;
  }

  // ---------- render ----------
  function terrainPath(x0, x1, fn, step) {
    for (let x = x0; x < x1 + step; x += step) ctx.lineTo(Math.min(x, x1), fn(Math.min(x, x1)));
  }

  function render() {
    if (!waterGrad) return;
    const L = cam.x, R = cam.x + W, T = cam.y, B = cam.y + H;
    const amb = reduce ? 0 : time;
    const step = W < 700 ? 16 : 12;
    ctx.setTransform(k, 0, 0, k, -cam.x * k, -cam.y * k);

    if (T < SURF) { ctx.fillStyle = skyGrad; ctx.fillRect(L, T, W, SURF - T); }
    ctx.fillStyle = waterGrad; ctx.fillRect(L, Math.max(T, SURF), W, B - Math.max(T, SURF));

    if (T < SURF - 10 && R > LAND_X - 900) {
      ctx.fillStyle = 'rgba(246,217,139,0.9)'; ellP(ctx, WW - 300, -70, 24, 24); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      [[WW - 720, -80, 46], [WW - 520, -40, 34], [WW - 160, -96, 30]].forEach(([x, y, w]) => {
        ellP(ctx, x, y, w, 9); ctx.fill(); ellP(ctx, x + w * 0.3, y - 7, w * 0.45, 9); ctx.fill();
      });
    }

    const farR = Math.min(R, SHORE_X + 200);
    if (farR > L) {
      ctx.fillStyle = 'rgba(14,74,96,0.5)';
      ctx.beginPath(); ctx.moveTo(L, B);
      terrainPath(L, farR, (x) => { const px = x - cam.x * 0.5; return Math.min(floorY(x), 830) - 40 - 30 * Math.sin(px / 130) - 20 * Math.sin(px / 53); }, 30);
      ctx.lineTo(farR, B); ctx.closePath(); ctx.fill();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const ray of scenery.rays) {
      if (ray.x < L - 300 || ray.x > R) continue;
      const sway = Math.sin(amb * 0.3 + ray.p) * 30;
      const grad = ctx.createLinearGradient(0, SURF, 0, SURF + 560);
      grad.addColorStop(0, 'rgba(200,245,255,0.10)'); grad.addColorStop(1, 'rgba(200,245,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.moveTo(ray.x, SURF); ctx.lineTo(ray.x + ray.w, SURF);
      ctx.lineTo(ray.x + ray.w * 1.8 + sway + 80, SURF + 560); ctx.lineTo(ray.x + sway + 80, SURF + 560); ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    if (!reduce) {
      ctx.fillStyle = 'rgba(230,250,255,0.35)';
      for (const sn of scenery.snow) {
        const x = L + ((((sn.x * W - cam.x * 0.3 + Math.sin(amb * 0.5 + sn.p) * 6) % W) + W) % W);
        const y = T + ((((sn.y * H - cam.y * 0.3 + amb * 6 * sn.s) % H) + H) % H);
        if (y < SURF || solid(x, y)) continue;
        ellP(ctx, x, y, sn.s, sn.s); ctx.fill();
      }
    }

    const rockL = Math.max(L, SHORE_X - 120);
    if (R > rockL) {
      ctx.fillStyle = '#454d4e';
      ctx.beginPath(); ctx.moveTo(rockL, B + 10); terrainPath(rockL, R, floorY, step); ctx.lineTo(R, B + 10); ctx.closePath(); ctx.fill();
    }
    const sandR = Math.min(R, SHORE_X + 140);
    if (sandR > L) {
      ctx.fillStyle = groundGrad;
      ctx.beginPath(); ctx.moveTo(L, B + 10); terrainPath(L, sandR, floorY, step); ctx.lineTo(sandR, B + 10); ctx.closePath(); ctx.fill();
    }
    for (const [c, w, h] of BOMMIES) {
      const x0 = Math.max(L, c - w * 1.35), x1 = Math.min(R, c + w * 1.35);
      if (x1 <= x0) continue;
      const base = (x) => floorY(x) + h * Math.exp(-(((x - c) / w) ** 4));
      ctx.fillStyle = '#a58d6d';
      ctx.beginPath(); ctx.moveTo(x0, base(x0)); terrainPath(x0, x1, floorY, 6);
      for (let x = x1; x > x0 - 6; x -= 6) ctx.lineTo(Math.max(x, x0), base(Math.max(x, x0)) + 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(70,50,30,0.25)';
      for (let i = 0; i < 9; i++) { const x = c - w + (i * 0.23 % 1) * w * 2; ellP(ctx, x, floorY(x) + 20 + (i * 37) % (h - 30), 5, 3); ctx.fill(); }
    }
    const beachL = Math.max(L, LAND_X - 320);
    if (R > beachL) {
      ctx.fillStyle = beachGrad;
      ctx.beginPath(); ctx.moveTo(beachL, floorY(beachL)); terrainPath(beachL, R, floorY, step);
      for (let x = R; x > beachL - step; x -= step) { const xx = Math.max(x, beachL); ctx.lineTo(xx, floorY(xx) + 60 + 10 * Math.sin(xx / 40)); }
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(40,30,20,0.18)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(L, floorY(L)); terrainPath(L, R, floorY, step); ctx.stroke();

    const tL = Math.max(L, TUN_X), tR = Math.min(R, TUN_END);
    if (tR > tL) {
      const roof = (x) => Math.max(tunnelTop(x), floorY(x));
      ctx.fillStyle = tunnelGrad;
      ctx.beginPath(); ctx.moveTo(tL, roof(tL)); terrainPath(tL, tR, roof, 8);
      for (let x = tR; x > tL - 8; x -= 8) ctx.lineTo(Math.max(x, tL), tunnelBot(Math.max(x, tL)));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5b6567'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(tL, tunnelBot(tL)); terrainPath(tL, tR, tunnelBot, 8); ctx.stroke();
      ctx.beginPath();
      let on = false;
      for (let x = tL; x <= tR; x += 8) {
        const t = tunnelTop(x);
        if (t <= floorY(x)) { on = false; continue; }
        if (on) ctx.lineTo(x, t); else { ctx.moveTo(x, t); on = true; }
      }
      ctx.stroke();
      const pl = Math.max(tL, POCKET_X - 130), pr = Math.min(tR, POCKET_X + 130);
      if (pr > pl) {
        ctx.fillStyle = '#3e5157';
        ctx.beginPath(); ctx.moveTo(pl, POCKET_Y);
        terrainPath(pl, pr, (x) => Math.min(tunnelTop(x), POCKET_Y), 6);
        ctx.lineTo(pr, POCKET_Y); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(210,245,255,0.8)'; ctx.lineWidth = 2;
        ctx.beginPath();
        let started = false;
        for (let x = pl; x <= pr; x += 6) {
          if (tunnelTop(x) >= POCKET_Y) { started = false; continue; }
          const y = POCKET_Y + Math.sin(x / 14 + amb * 2) * 1.5;
          if (started) ctx.lineTo(x, y); else { ctx.moveTo(x, y); started = true; }
        }
        ctx.stroke();
      }
    }

    for (const d of scenery.decor) {
      if (d.x < L - 80) continue;
      if (d.x > R + 80) break;
      drawDecor(d, amb);
    }

    for (const c of creatures) {
      if (c.x < L - c.sp.r - 140 || c.x > R + c.sp.r + 140) continue;
      ctx.save(); ctx.translate(c.x, c.y);
      if (c.sp.id !== 'jellyfish' && c.sp.id !== 'coral' && c.sp.id !== 'clam') ctx.scale(c.dir, 1);
      if (c.done) ctx.globalAlpha = 0.85;
      ART[c.sp.id](ctx, c.t);
      ctx.restore();
    }

    bubbles.forEach((b) => {
      const glow = reduce ? 0.6 : 0.6 + Math.sin(b.t * 5) * 0.2;
      ctx.fillStyle = `rgba(235,250,255,${0.25 + glow * 0.2})`; ellP(ctx, b.x, b.y, b.r, b.r); ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${glow + 0.2})`; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ellP(ctx, b.x - 4, b.y - 5, 3.5, 2.5, -0.6); ctx.fill();
      ctx.fillStyle = '#0d4d63'; ctx.font = '600 10px "Source Sans 3", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('O₂', b.x + 1, b.y + 2);
    });

    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2;
    trail.forEach((p) => { ellP(ctx, p.x, p.y, p.r, p.r); ctx.stroke(); });

    if (state !== 'start') {
      ctx.save(); ctx.translate(diver.x, diver.y + (state === 'playing' && !reduce ? Math.sin(time * 2) * 1.5 : 0));
      ctx.scale(diver.dir, 1);
      ctx.rotate(clamp(diver.vy / BASE_SPEED, -1, 1) * 0.35 * diver.dir);
      drawDiver(ctx, time, Math.hypot(diver.vx, diver.vy) > 20);
      ctx.restore();
    }

    if (L < SHORELINE) {
      const x1 = Math.min(R, SHORELINE);
      const wave = (x) => SURF + Math.sin(x / 40 + amb * 1.5) * 2.5;
      ctx.fillStyle = 'rgba(220,245,250,0.55)';
      ctx.beginPath(); ctx.moveTo(L, SURF - 4); terrainPath(L, x1, wave, 16);
      ctx.lineTo(x1, SURF + 6); ctx.lineTo(L, SURF + 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(L, wave(L)); terrainPath(L, x1, wave, 16); ctx.stroke();
      if (R > SHORELINE - 40) {
        const f = reduce ? 0 : Math.sin(amb * 1.2) * 6;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ellP(ctx, SHORELINE - 14 + f, SURF + 1, 22, 3.5); ctx.fill(); ellP(ctx, SHORELINE - 46 - f, SURF + 2, 12, 2.5); ctx.fill();
      }
    }

    ctx.setTransform(k, 0, 0, k, 0, 0);
    const dk = state === 'start' || !inTunnel(diver.x, diver.y) ? 0 : smooth((diver.x - 3230) / 220);
    if (dk > 0) {
      const sx = diver.x - cam.x, sy = diver.y - cam.y, R0 = W < 700 ? 240 : 210;
      const v = ctx.createRadialGradient(sx, sy, R0 * 0.25, sx, sy, R0);
      v.addColorStop(0, 'rgba(2,8,12,0)'); v.addColorStop(0.6, `rgba(2,8,12,${0.25 * dk})`); v.addColorStop(1, `rgba(2,8,12,${0.95 * dk})`);
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    }

    ctx.setTransform(k, 0, 0, k, -cam.x * k, -cam.y * k);
    if (state === 'playing' && nearby) {
      const [cx, cy] = center(nearby);
      const rad = nearby.sp.r + 8;
      ctx.save();
      ctx.strokeStyle = '#fffaf2'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = reduce ? 0 : -time * 20;
      ellP(ctx, cx, cy, rad, rad); ctx.stroke();
      ctx.restore();
      label(coarse ? 'Tap to identify' : 'Space · Identify', cx, cy - rad - 14);
    }
    if (state === 'playing' && diver.air < AIR_MAX) {
      if (zone !== 'cave' && diver.y <= SURF + 16) label('Refilling air…', diver.x, SURF + 46);
      else if (zone === 'cave' && pocketAir(diver.x) && diver.y <= POCKET_Y + 18) label('Air pocket · refilling…', diver.x, POCKET_Y + 50);
    }
    if (target && state === 'playing') {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ellP(ctx, target.x, target.y, 10, 10); ctx.stroke();
    }
    floats.forEach((f) => {
      ctx.globalAlpha = 1 - f.t / 1.4;
      ctx.fillStyle = f.color; ctx.font = '600 18px "Source Sans 3", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y - (reduce ? 0 : f.t * 30));
      ctx.globalAlpha = 1;
    });

    ctx.setTransform(k, 0, 0, k, 0, 0);
    if (state !== 'start' && diver.air < 25) {
      const a = (reduce ? 0.35 : 0.3 + Math.sin(time * 6) * 0.12) * (1 - diver.air / 25);
      const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7);
      v.addColorStop(0, 'rgba(163,59,36,0)'); v.addColorStop(1, `rgba(163,59,36,${a})`);
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    }
    if (pointer && pointer.stick && state === 'playing') {
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
      ellP(ctx, pointer.ox, pointer.oy, 70, 70); ctx.fill(); ctx.stroke();
      const ox = pointer.x - pointer.ox, oy = pointer.y - pointer.oy, l = Math.hypot(ox, oy), m = Math.min(l, 70) / (l || 1);
      ctx.fillStyle = 'rgba(255,250,242,0.85)'; ellP(ctx, pointer.ox + ox * m, pointer.oy + oy * m, 26, 26); ctx.fill();
    }
    if (toast) {
      ctx.globalAlpha = reduce ? 1 : Math.min(1, toast.t * 4, (2.4 - toast.t) * 2);
      const fs = W < 700 ? 30 : 20;
      screenLabel(toast.text, W / 2, 12 + Math.round((W < 700 ? 230 : 200) * 0.23) + 14 + fs * 0.875, fs);
      ctx.globalAlpha = 1;
    }
    drawMinimap();
  }

  function screenLabel(text, x, y, fs) {
    const h = fs * 1.75;
    ctx.font = `600 ${fs}px "Source Sans 3", sans-serif`;
    const w = ctx.measureText(text).width + fs * 1.2;
    rr(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fillStyle = 'rgba(29,60,50,0.9)'; ctx.fill();
    ctx.fillStyle = '#fffaf2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
  }

  function label(text, x, y) {
    const fs = W < 700 ? 24 : 15, h = fs * 1.75;
    ctx.font = `600 ${fs}px "Source Sans 3", sans-serif`;
    const w = ctx.measureText(text).width + fs * 1.2;
    const lx = clamp(x - w / 2, cam.x + 6, cam.x + W - w - 6), ly = clamp(y - h / 2, cam.y + 4, cam.y + H - h - 6);
    rr(ctx, lx, ly, w, h, h / 2); ctx.fillStyle = 'rgba(29,60,50,0.88)'; ctx.fill();
    ctx.fillStyle = '#fffaf2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, lx + w / 2, ly + h / 2 + 0.5);
  }

  function drawMinimap() {
    const mw = W < 700 ? 230 : 200, mh = Math.round(mw * 0.23), mx = W - mw - 12, my = 12;
    const sx = mw / WW, sy = mh / (WH + SKY), Y = (y) => my + (y + SKY) * sy;
    rr(ctx, mx - 5, my - 5, mw + 10, mh + 10, 8); ctx.fillStyle = 'rgba(8,22,30,0.78)'; ctx.fill();
    [[0, REEF_X, '#3d9fb8'], [REEF_X, SHORE_X, '#47b39b'], [SHORE_X, SHORELINE, '#5aa9b8']].forEach(([x0, x1, col]) => {
      ctx.beginPath();
      for (let x = x0; x <= x1; x += 25) ctx.lineTo(mx + x * sx, Y(SURF));
      for (let x = x1; x >= x0; x -= 25) ctx.lineTo(mx + x * sx, Y(Math.max(SURF, floorY(x))));
      ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    });
    ctx.beginPath();
    for (let x = TUN_X; x <= TUN_END; x += 25) ctx.lineTo(mx + x * sx, Y(Math.max(tunnelTop(x), floorY(x))));
    for (let x = TUN_END; x >= TUN_X; x -= 25) ctx.lineTo(mx + x * sx, Y(tunnelBot(x)));
    ctx.closePath(); ctx.fillStyle = '#4d6e79'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(mx + SHORELINE * sx, Y(SURF));
    for (let x = SHORELINE; x <= WW; x += 25) ctx.lineTo(mx + x * sx, Y(floorY(x)));
    ctx.lineTo(mx + WW * sx, Y(SURF)); ctx.closePath(); ctx.fillStyle = '#e2cf98'; ctx.fill();
    ctx.fillStyle = '#d9f6ff'; ellP(ctx, mx + POCKET_X * sx, Y(POCKET_Y - 20), 2.2, 2.2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,250,242,0.75)'; ctx.lineWidth = 1;
    ctx.strokeRect(mx + cam.x * sx, Y(cam.y), W * sx, H * sy);
    if (state !== 'start') {
      ctx.fillStyle = '#e8643f'; ctx.strokeStyle = '#fffaf2'; ctx.lineWidth = 1.5;
      ellP(ctx, mx + diver.x * sx, Y(diver.y), 3.6, 3.6); ctx.fill(); ctx.stroke();
    }
  }

  function drawThumb(cv, sp, t, silhouette) {
    const g = cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cv.width, cv.height);
    const s = cv.width / 160;
    const [sc, ox, oy] = THUMB[sp.id];
    g.setTransform(s * sc, 0, 0, s * sc, s * (80 + ox * sc), s * (55 + oy * sc));
    ART[sp.id](g, t);
    if (silhouette) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#7d8c88'; g.fillRect(0, 0, cv.width, cv.height);
      g.globalCompositeOperation = 'source-over';
    }
  }

  // ---------- HUD & logbook ----------
  let shownAir = -1, shownScore = -1;
  function updateHud() {
    if (score !== shownScore) { shownScore = score; ui.score.textContent = score; }
    const a = Math.ceil(diver.air);
    ui.airFill.style.transform = `scaleX(${diver.air / AIR_MAX})`;
    ui.airFill.dataset.level = diver.air > 50 ? 'ok' : diver.air > 25 ? 'mid' : 'low';
    if (a !== shownAir) { shownAir = a; ui.air.setAttribute('aria-valuenow', a); ui.air.setAttribute('aria-valuetext', `${a}% air`); }
  }

  function statusBadge(code) {
    const [label2, cls] = STATUS[code];
    return `<span class="status status-${cls}">${label2}</span>`;
  }

  function renderLog() {
    const found = SPECIES.filter((s) => logbook[s.id]).length;
    ui.logCount.textContent = `${found} of ${SPECIES.length} species identified${found ? ' · saved in this browser' : ''}`;
    ui.log.innerHTML = '';
    ZONES.forEach((z) => {
      const list = SPECIES.filter((s) => s.zone === z.id);
      const got = list.filter((s) => logbook[s.id]).length;
      const sec = document.createElement('section');
      sec.className = 'dive-log-zone';
      sec.innerHTML = `<h4>${z.name} <span>${got} of ${list.length}${got === list.length ? ' · complete' : ''}</span></h4>`;
      const ol = document.createElement('ol');
      ol.className = 'dive-log-list';
      list.forEach((sp) => {
        const li = document.createElement('li');
        const cv = document.createElement('canvas');
        cv.width = 320; cv.height = 220; cv.setAttribute('aria-hidden', 'true');
        li.appendChild(cv);
        const text = document.createElement('div');
        if (logbook[sp.id]) {
          text.innerHTML = `<span class="dive-log-name">${sp.name}</span><span class="dive-log-sci">${sp.sci}</span>${statusBadge(sp.status)}`;
          li.title = sp.fact;
        } else {
          li.className = 'is-unknown';
          text.innerHTML = '<span class="dive-log-name">Not yet identified</span><span class="dive-log-sci">Keep exploring</span>';
        }
        li.appendChild(text);
        ol.appendChild(li);
        drawThumb(cv, sp, 1.2, !logbook[sp.id]);
      });
      sec.appendChild(ol);
      ui.log.appendChild(sec);
    });
  }

  // ---------- states ----------
  function showPanel(panel) {
    [ui.start, ui.question, ui.paused, ui.over].forEach((p) => { p.hidden = p !== panel; });
  }

  function setState(next) {
    state = next;
    stage.classList.toggle('is-playing', next === 'playing');
    ui.pause.disabled = !(next === 'playing' || next === 'paused');
    ui.restart.disabled = next === 'start';
    ui.pause.textContent = next === 'paused' ? 'Resume' : 'Pause';
    if (next !== 'playing') { ui.identify.hidden = true; lastNearby = null; keys.clear(); pointer = null; }
  }

  function startDive() {
    resetDive();
    showPanel(null);
    setState('playing');
    updateHud();
    canvas.focus({ preventScroll: true });
    announce('Dive started in open water. The coral reef and the cave lie to the east.');
  }

  function pause() {
    if (state !== 'playing') return;
    setState('paused'); showPanel(ui.paused); ui.resume.focus({ preventScroll: true });
  }

  function resume() {
    if (state !== 'paused') return;
    showPanel(null); setState('playing'); canvas.focus({ preventScroll: true });
  }

  function gameOver() {
    setState('over');
    const newBest = score > best;
    if (newBest) { best = score; store.set('reefDive.best', best); ui.best.textContent = best; }
    const right = diveLog.filter((d) => d.right).length;
    ui.overTitle.textContent = zone === 'cave' ? 'Out of air in the cave' : 'Out of air';
    ui.final.textContent = newBest && score > 0 ? `${score} points · new best!` : `${score} points · best ${best}`;
    ui.summary.textContent = answered
      ? `You named ${right} of ${answered} species correctly${right ? `: ${[...new Set(diveLog.filter((d) => d.right).map((d) => d.name))].join(', ')}` : ''}.`
      : 'No species identified this time. Swim close to one and press Space or tap it.';
    showPanel(ui.over);
    updateHud(); render();
    ui.again.focus({ preventScroll: true });
    announce(`${ui.overTitle.textContent}. ${ui.final.textContent}. ${ui.summary.textContent}`);
  }

  function shuffle(a) { return a.map((v) => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map((p) => p[1]); }

  function identify(c) {
    if (state !== 'playing' || !c || c.done) return;
    current = c;
    setState('question');
    const same = shuffle(SPECIES.filter((s) => s !== c.sp && s.zone === c.sp.zone));
    const rest = shuffle(SPECIES.filter((s) => s.zone !== c.sp.zone));
    const opts = shuffle([c.sp, ...same.concat(rest).slice(0, 2)]);
    ui.options.innerHTML = '';
    opts.forEach((sp, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'dive-option'; b.dataset.id = sp.id;
      b.innerHTML = `<kbd>${i + 1}</kbd><span>${sp.name}</span>`;
      b.addEventListener('click', () => answer(sp.id));
      ui.options.appendChild(b);
    });
    ui.result.hidden = true;
    drawThumb(ui.qthumb, c.sp, c.t, false);
    showPanel(ui.question);
    ui.options.firstChild.focus({ preventScroll: true });
  }

  function answer(id) {
    if (!current || !ui.result.hidden) return;
    const sp = current.sp, right = id === sp.id;
    current.done = true; answered++;
    const isNew = right && !logbook[sp.id];
    let gained = 0;
    if (right) {
      gained = 100 + (isNew ? 50 : 0);
      score += gained;
      logbook[sp.id] = (logbook[sp.id] || 0) + 1;
      store.set('reefDive.logbook', logbook);
      renderLog();
      const [cx, cy] = center(current);
      addFloat(`+${gained}`, cx, cy - sp.r, '#fff3c4');
    }
    diveLog.push({ name: sp.name, right });
    [...ui.options.children].forEach((b) => {
      b.disabled = true;
      if (b.dataset.id === sp.id) b.classList.add('is-right');
      else if (b.dataset.id === id) b.classList.add('is-wrong');
    });
    const zoneList = SPECIES.filter((s) => s.zone === sp.zone);
    const zoneGot = zoneList.filter((s) => logbook[s.id]).length;
    ui.verdict.className = `dive-verdict ${right ? 'is-right' : 'is-wrong'}`;
    ui.verdict.textContent = right
      ? `Correct! +${gained}${isNew ? ` · new logbook entry (${ZONE_NAME[sp.zone]} ${zoneGot}/${zoneList.length})` : ''}`
      : `Not quite. That was ${/^[aeiou]/i.test(sp.name) ? 'an' : 'a'} ${sp.name.toLowerCase()}.`;
    ui.fact.innerHTML = `<strong>${sp.name}</strong> <em>(${sp.sci})</em> · IUCN ${statusBadge(sp.status)}<br>${sp.fact}`;
    ui.result.hidden = false;
    updateHud();
    ui.cont.focus({ preventScroll: true });
    announce(`${ui.verdict.textContent} IUCN status: ${STATUS[sp.status][0]}. ${sp.fact}`);
  }

  function closeQuestion() {
    if (state !== 'question' || ui.result.hidden) return;
    current = null;
    showPanel(null); setState('playing');
    canvas.focus({ preventScroll: true });
  }

  // ---------- input ----------
  const KEYMAP = {
    ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right',
    ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down'
  };

  game.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const onButton = e.target.tagName === 'BUTTON';
    if (state === 'playing') {
      if (KEYMAP[e.key]) { keys.add(KEYMAP[e.key]); e.preventDefault(); }
      else if (e.key === 'Shift') keys.add('fast');
      else if ((e.key === ' ' || e.key === 'e' || e.key === 'E') && !onButton) { e.preventDefault(); if (nearby) identify(nearby); }
      else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); pause(); }
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); startDive(); }
    } else if (state === 'paused') {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); resume(); }
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); startDive(); }
    } else if (state === 'question') {
      const n = Number(e.key);
      if (n >= 1 && n <= 3 && ui.result.hidden) { e.preventDefault(); const b = ui.options.children[n - 1]; if (b) answer(b.dataset.id); }
    } else if (state === 'over' && (e.key === 'r' || e.key === 'R')) { e.preventDefault(); startDive(); }
  });

  game.addEventListener('keyup', (e) => {
    if (KEYMAP[e.key]) keys.delete(KEYMAP[e.key]);
    if (e.key === 'Shift') keys.delete('fast');
  });

  game.addEventListener('focusout', (e) => {
    if (!coarse && state === 'playing' && (!e.relatedTarget || !game.contains(e.relatedTarget))) {
      window.setTimeout(() => { if (state === 'playing' && !game.contains(document.activeElement)) pause(); }, 0);
    }
  });
  window.addEventListener('blur', () => { keys.clear(); pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  function toScreen(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    const [x, y] = toScreen(e);
    pointer = { id: e.pointerId, ox: x, oy: y, x, y, t0: performance.now(), stick: false };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already released */ }
    canvas.focus({ preventScroll: true });
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointer || pointer.id !== e.pointerId) return;
    [pointer.x, pointer.y] = toScreen(e);
    if (!pointer.stick && Math.hypot(pointer.x - pointer.ox, pointer.y - pointer.oy) > 12) pointer.stick = true;
  });
  const endPointer = (e) => {
    if (!pointer || pointer.id !== e.pointerId) return;
    const p = pointer; pointer = null;
    if (p.stick || state !== 'playing' || e.type === 'pointercancel' || performance.now() - p.t0 > 450) return;
    const wx = p.ox + cam.x, wy = p.oy + cam.y;
    const tapped = creatures.find((c) => { if (c.done) return false; const [cx, cy] = center(c); return Math.hypot(cx - wx, cy - wy) < c.sp.r + 16; });
    if (tapped && tapped === findNearby()) { identify(tapped); return; }
    if (nearby && Math.hypot(diver.x - wx, diver.y - wy) < 50) { identify(nearby); return; }
    target = { x: clamp(wx, 40, WW - 40), y: clamp(wy, SURF + 6, WH - 30) };
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  [ui.identify, ui.pause, ui.restart].forEach((b) => b.addEventListener('mousedown', (e) => { if (state === 'playing') e.preventDefault(); }));
  ui.identify.addEventListener('click', () => { if (nearby) identify(nearby); });
  ui.go.addEventListener('click', startDive);
  ui.again.addEventListener('click', startDive);
  ui.restart.addEventListener('click', startDive);
  ui.restart2.addEventListener('click', startDive);
  ui.resume.addEventListener('click', resume);
  ui.cont.addEventListener('click', closeQuestion);
  ui.pause.addEventListener('click', () => { if (state === 'playing') pause(); else resume(); });

  // ---------- boot ----------
  ui.best.textContent = best;
  layout();
  resetDive();
  updateHud();
  renderLog();
  if (window.ResizeObserver) new ResizeObserver(() => layout()).observe(stage);
  else window.addEventListener('resize', layout);

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state === 'playing' || state === 'start') {
      update(dt);
      if (state === 'playing') updateHud();
      render();
    }
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
})();
