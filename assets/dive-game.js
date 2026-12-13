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
    score: $('dive-score'), best: $('dive-best'), air: $('dive-air'), airFill: $('dive-air-fill'),
    pause: $('dive-pause'), restart: $('dive-restart'), identify: $('dive-identify'),
    start: $('dive-start'), go: $('dive-go'),
    question: $('dive-question'), qthumb: $('dive-qthumb'), options: $('dive-options'),
    result: $('dive-result'), verdict: $('dive-verdict'), fact: $('dive-fact'), cont: $('dive-continue'),
    paused: $('dive-paused'), resume: $('dive-resume'), restart2: $('dive-restart-2'),
    over: $('dive-over'), final: $('dive-final'), summary: $('dive-summary'), again: $('dive-again'),
    live: $('dive-live'), logList: $('dive-log-list'), logCount: $('dive-log-count')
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
    NE: ['Not Evaluated', 'ne']
  };

  const SPECIES = [
    { id: 'turtle', name: 'Green sea turtle', sci: 'Chelonia mydas', status: 'EN', r: 46, speed: [36, 52], zone: [0.15, 0.7], weight: 3,
      fact: 'Adults graze seagrass meadows and keep them healthy; bycatch, egg harvesting and plastic still threaten them.' },
    { id: 'clownfish', name: 'Clownfish', sci: 'Amphiprion ocellaris', status: 'LC', r: 24, speed: [50, 70], zone: [0.6, 0.9], weight: 3,
      fact: 'It lives only among host sea anemones, which bleach and die with the reef when the water gets too warm.' },
    { id: 'manta', name: 'Giant manta ray', sci: 'Mobula birostris', status: 'EN', r: 72, speed: [40, 55], zone: [0.1, 0.5], weight: 2,
      fact: 'A female has a single pup every few years, so fishing for its gill plates pushes numbers down fast.' },
    { id: 'parrotfish', name: 'Bumphead parrotfish', sci: 'Bolbometopon muricatum', status: 'VU', r: 50, speed: [45, 60], zone: [0.45, 0.85], weight: 3,
      fact: 'It grinds coral and algae into fine sand; night spearfishing has wiped it out from many reefs.' },
    { id: 'hammerhead', name: 'Scalloped hammerhead', sci: 'Sphyrna lewini', status: 'CR', r: 62, speed: [60, 80], zone: [0.2, 0.7], weight: 2,
      fact: 'Prized in the shark-fin trade, it has declined by more than 80% across much of its range.' },
    { id: 'octopus', name: 'Common octopus', sci: 'Octopus vulgaris', status: 'LC', r: 32, speed: [12, 20], zone: [1, 1], weight: 2, floor: true,
      fact: 'Three hearts, blue blood and a life of one to two years; rising demand has sparked a fight over octopus farming.' },
    { id: 'seahorse', name: 'Lined seahorse', sci: 'Hippocampus erectus', status: 'VU', r: 30, speed: [8, 14], zone: [0.82, 0.92], weight: 2,
      fact: 'Fathers carry the young; bottom trawling and the dried-seahorse trade take millions of seahorses a year.' },
    { id: 'jellyfish', name: 'Moon jellyfish', sci: 'Aurelia aurita', status: 'NE', r: 32, speed: [8, 16], zone: [0.1, 0.6], weight: 2,
      fact: 'It thrives as seas warm and its predators are overfished; sea turtles often mistake plastic bags for it.' },
    { id: 'coral', name: 'Elkhorn coral', sci: 'Acropora palmata', status: 'CR', r: 62, fixed: true,
      fact: 'It once built the Caribbean’s reef crests; disease and marine heatwaves have killed most of it since the 1980s.' },
    { id: 'whaleshark', name: 'Whale shark', sci: 'Rhincodon typus', status: 'EN', r: 112, speed: [28, 38], zone: [0.2, 0.55], weight: 0.7,
      fact: 'The largest fish alive eats plankton; ship strikes and fisheries have halved its numbers in 75 years.' }
  ];
  const BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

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

  let W = 960, H = 560, SURF = 44, BED = H - 74, k = 1;
  let state = 'start';
  let time = 0;
  let best = Number(store.get('reefDive.best', 0)) || 0;
  let logbook = store.get('reefDive.logbook', {}) || {};
  let bg = null;
  let scenery = null;

  const diver = { x: 0, y: 0, vx: 0, vy: 0, dir: 1, air: AIR_MAX };
  let creatures = [], bubbles = [], trail = [], floats = [];
  let score = 0, elapsed = 0, spawnIn = 0, bubbleIn = 0, trailIn = 0;
  let diveLog = [], answered = 0, lowWarned = false, surfaceNoted = false;
  let current = null, nearby = null, lastNearby = null;
  const keys = new Set();
  let pointer = null, target = null;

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
    turtle(g, t) {
      const f = Math.sin(t * 2.4);
      g.fillStyle = '#6a9150';
      g.save(); g.translate(-34, 6); g.rotate(2.7 + f * 0.2); ellP(g, 12, 0, 14, 6); g.fill(); g.restore();
      g.fillStyle = '#557a3f';
      g.save(); g.translate(14, 6); g.rotate(2.0 - f * 0.45); ellP(g, 22, 0, 25, 7); g.fill(); g.restore();
      g.fillStyle = '#e2d29a'; ellP(g, 0, 8, 41, 8); g.fill();
      g.beginPath(); g.moveTo(-45, 8); g.bezierCurveTo(-42, -32, 32, -36, 45, 6); g.closePath();
      g.fillStyle = '#5b7f3c'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#34501f'; g.stroke();
      g.fillStyle = '#7a9b4a';
      [[-22, -6, 11, 8], [0, -15, 12, 9], [22, -6, 11, 8], [-34, 2, 6, 4], [34, 1, 6, 4]].forEach(([x, y, a, b]) => {
        ellP(g, x, y, a, b); g.fill(); g.lineWidth = 1.4; g.stroke();
      });
      g.fillStyle = '#7fa760'; ellP(g, 47, 1, 9, 6.5); g.fill();
      ellP(g, 57, -2, 11, 8.5, -0.15); g.fill(); g.strokeStyle = '#4c6e36'; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = '#111'; ellP(g, 61, -5, 2, 2); g.fill();
      g.fillStyle = '#7fa760';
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
  };

  const THUMB = {
    turtle: [0.95, 4, 8], clownfish: [2.1, 4, 0], manta: [0.56, 6, 0], parrotfish: [0.95, 0, 2],
    hammerhead: [0.68, 2, 0], octopus: [1.35, 0, 14], seahorse: [1.25, -4, 0], jellyfish: [1.35, 0, -6],
    coral: [0.8, 0, 46], whaleshark: [0.46, 2, 4]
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

  // ---------- layout & scenery ----------
  function seeded(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  function buildScenery() {
    const r = seeded(7);
    const grass = [];
    for (let i = 0; i < Math.round(W / 26); i++) grass.push({ x: r() * W, h: 24 + r() * 46, c: r() < 0.5 ? '#3c8a52' : '#2f7445', p: r() * TAU });
    const rocks = [];
    for (let i = 0; i < Math.round(W / 150); i++) rocks.push({ x: r() * W, rx: 18 + r() * 26, ry: 10 + r() * 12 });
    const rays = [];
    for (let i = 0; i < 6; i++) rays.push({ x: r() * W, w: 40 + r() * 70, p: r() * TAU });
    const snow = [];
    for (let i = 0; i < 40; i++) snow.push({ x: r() * W, y: SURF + r() * (BED - SURF), s: 0.6 + r() * 1.4, p: r() * TAU });
    scenery = { grass, rocks, rays, snow, vents: [W * 0.22, W * 0.8], coralX: W * (W < 700 ? 0.5 : 0.62) };
  }

  function buildBackground() {
    bg = document.createElement('canvas');
    bg.width = canvas.width; bg.height = canvas.height;
    const g = bg.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, SURF);
    sky.addColorStop(0, '#f3ecdf'); sky.addColorStop(1, '#cfe7e6');
    g.fillStyle = sky; g.fillRect(0, 0, W, SURF);
    const water = g.createLinearGradient(0, SURF, 0, H);
    water.addColorStop(0, '#4fb0c4'); water.addColorStop(0.45, '#1f7895'); water.addColorStop(1, '#0c3c56');
    g.fillStyle = water; g.fillRect(0, SURF, W, H - SURF);
    const r = seeded(3);
    g.fillStyle = 'rgba(14,74,96,0.55)';
    g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W + 40; x += 40) g.lineTo(x, BED - 30 - r() * 50);
    g.lineTo(W, H); g.closePath(); g.fill();
    g.fillStyle = '#d6c08a';
    g.beginPath(); g.moveTo(0, H); g.lineTo(0, BED);
    for (let x = 0; x <= W; x += 20) g.lineTo(x, BED + Math.sin(x / 90) * 6 + Math.sin(x / 37) * 2);
    g.lineTo(W, H); g.closePath(); g.fill();
    g.fillStyle = 'rgba(160,130,80,0.35)';
    for (let i = 0; i < W / 6; i++) { ellP(g, r() * W, BED + 12 + r() * (H - BED), 1.2, 0.8); g.fill(); }
    scenery.rocks.forEach((rk) => {
      g.fillStyle = '#5b6b6c'; ellP(g, rk.x, BED + 6, rk.rx, rk.ry); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.12)'; ellP(g, rk.x - rk.rx * 0.3, BED + 2, rk.rx * 0.4, rk.ry * 0.35); g.fill();
    });
    scenery.vents.forEach((vx) => {
      g.fillStyle = '#44504f'; ellP(g, vx, BED + 4, 16, 8); g.fill();
      g.fillStyle = '#1f2827'; ellP(g, vx, BED + 1, 6, 3); g.fill();
    });
  }

  function layout() {
    const cssW = stage.clientWidth || 960;
    const narrow = cssW < 600;
    const nW = narrow ? 600 : 960, nH = narrow ? 880 : 560;
    if (nW !== W || nH !== H || !scenery) {
      const sx = nW / W, sy = nH / H;
      diver.x *= sx; diver.y *= sy;
      creatures.forEach((c) => { c.x *= sx; c.y *= sy; c.baseY *= sy; });
      bubbles.forEach((b) => { b.x *= sx; b.y *= sy; });
      W = nW; H = nH; BED = H - 74;
      buildScenery();
      creatures.forEach((c) => { if (c.sp.fixed) { c.x = scenery.coralX; c.y = BED + 8; } if (c.sp.floor) c.y = c.baseY = BED - 16; });
    }
    canvas.style.aspectRatio = `${W} / ${H}`;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssW * dpr * H / W);
    k = canvas.width / W;
    buildBackground();
    render();
  }

  // ---------- entities ----------
  function center(c) {
    if (c.sp.fixed) return [c.x, c.y - 52];
    if (c.sp.id === 'octopus') return [c.x, c.y - 4];
    return [c.x, c.y];
  }

  function spawnCreature(inside) {
    const pool = SPECIES.filter((s) => !s.fixed && !(s.r > 60 && creatures.some((c) => c.sp === s)));
    let total = pool.reduce((a, s) => a + s.weight, 0), pick = Math.random() * total, sp = pool[0];
    for (const s of pool) { pick -= s.weight; if (pick <= 0) { sp = s; break; } }
    const dir = Math.random() < 0.5 ? 1 : -1;
    const top = SURF + 60, bottom = BED - 40;
    const y = sp.floor ? BED - 16 : top + rand(sp.zone[0], sp.zone[1]) * (bottom - top);
    const margin = sp.r + 60;
    const x = inside ? rand(W * 0.15, W * 0.85) : (dir > 0 ? -margin : W + margin);
    creatures.push({ sp, x, y, baseY: y, dir, speed: rand(sp.speed[0], sp.speed[1]), t: rand(0, 10), done: false });
  }

  function resetDive() {
    diver.x = W * 0.3; diver.y = SURF + (BED - SURF) * 0.35; diver.vx = diver.vy = 0; diver.dir = 1; diver.air = AIR_MAX;
    creatures = [{ sp: BY_ID.coral, x: scenery.coralX, y: BED + 8, baseY: BED + 8, dir: 1, speed: 0, t: 0, done: false }];
    for (let i = 0; i < 3; i++) spawnCreature(true);
    bubbles = []; trail = []; floats = [];
    score = 0; elapsed = 0; spawnIn = 2; bubbleIn = 7; trailIn = 0;
    diveLog = []; answered = 0; lowWarned = false; surfaceNoted = false;
    current = null; nearby = null; lastNearby = null; target = null; pointer = null;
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

  function updateCreatures(dt) {
    for (const c of creatures) {
      c.t += dt;
      if (c.sp.fixed) continue;
      const sp = c.speed * (c.done ? 1.7 : 1);
      c.x += c.dir * sp * dt;
      if (c.sp.id === 'jellyfish') c.y = c.baseY + Math.sin(c.t * 0.7) * 34;
      else if (c.sp.id === 'seahorse') c.y = c.baseY + Math.sin(c.t * 1.2) * 8;
      else if (!c.sp.floor) c.y = c.baseY + Math.sin(c.t * 0.9) * 10;
    }
    creatures = creatures.filter((c) => c.sp.fixed || (c.x > -c.sp.r - 180 && c.x < W + c.sp.r + 180));
    spawnIn -= dt;
    const max = W < 700 ? 4 : 5;
    if (spawnIn <= 0) {
      if (creatures.filter((c) => !c.sp.fixed).length < max) spawnCreature(false);
      spawnIn = rand(2.2, 4.5);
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
    diver.x += diver.vx * dt; diver.y += diver.vy * dt;
    const minY = SURF + 6, maxY = BED - 22;
    if (diver.x < 40 || diver.x > W - 40) { diver.x = clamp(diver.x, 40, W - 40); diver.vx = 0; }
    if (diver.y < minY || diver.y > maxY) { diver.y = clamp(diver.y, minY, maxY); diver.vy = 0; }
    if (diver.vx > 12) diver.dir = 1; else if (diver.vx < -12) diver.dir = -1;

    const speedFrac = Math.hypot(diver.vx, diver.vy) / BASE_SPEED;
    const atSurface = diver.y <= SURF + 16;
    if (atSurface) {
      diver.air = Math.min(AIR_MAX, diver.air + 30 * dt);
      if (!surfaceNoted) { surfaceNoted = true; announce('At the surface, refilling air.'); }
    } else {
      surfaceNoted = false;
      diver.air -= (1.7 + Math.min(1.3, elapsed * 0.01) + 2.4 * speedFrac * speedFrac) * dt;
    }
    if (diver.air <= 25 && !lowWarned) { lowWarned = true; announce('Air low. Head for the surface.'); }
    if (diver.air > 40) lowWarned = false;
    if (diver.air <= 0) { diver.air = 0; gameOver(); return; }

    updateCreatures(dt);

    bubbleIn -= dt;
    if (bubbleIn <= 0) {
      const vx = scenery.vents[Math.floor(Math.random() * scenery.vents.length)];
      bubbles.push({ x: vx, y: BED - 4, r: 13, t: 0 });
      bubbleIn = rand(9, 15);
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
    bubbles = bubbles.filter((b) => !b.caught && b.y > SURF + 4);

    trailIn -= dt;
    if (trailIn <= 0 && !atSurface) {
      trail.push({ x: diver.x + diver.dir * 38, y: diver.y, t: 0, r: rand(1.5, 3.5) });
      trailIn = reduce ? 1.4 : rand(0.35, 0.8);
    }
    for (const p of trail) { p.t += dt; p.y -= 40 * dt; p.x += Math.sin(p.t * 5 + p.r) * 8 * dt; }
    trail = trail.filter((p) => p.y > SURF && p.t < 4);
    for (const f of floats) f.t += dt;
    floats = floats.filter((f) => f.t < 1.4);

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
  function render() {
    if (!bg) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(bg, 0, 0);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const amb = reduce ? 0 : time;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    scenery.rays.forEach((ray) => {
      const sway = Math.sin(amb * 0.3 + ray.p) * 30;
      const grad = ctx.createLinearGradient(0, SURF, 0, BED);
      grad.addColorStop(0, 'rgba(200,245,255,0.10)'); grad.addColorStop(1, 'rgba(200,245,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.moveTo(ray.x, SURF); ctx.lineTo(ray.x + ray.w, SURF);
      ctx.lineTo(ray.x + ray.w * 1.8 + sway + 60, BED); ctx.lineTo(ray.x + sway + 60, BED); ctx.closePath(); ctx.fill();
    });
    ctx.restore();

    if (!reduce) {
      ctx.fillStyle = 'rgba(230,250,255,0.35)';
      scenery.snow.forEach((s) => {
        const y = SURF + ((s.y - SURF + amb * 6 * s.s) % (BED - SURF));
        ellP(ctx, s.x + Math.sin(amb * 0.5 + s.p) * 6, y, s.s, s.s); ctx.fill();
      });
    }

    ctx.lineCap = 'round';
    scenery.grass.forEach((gr) => {
      const sw = Math.sin(amb * 1.2 + gr.p) * 6;
      ctx.strokeStyle = gr.c; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(gr.x, BED + 6); ctx.quadraticCurveTo(gr.x + sw * 0.5, BED - gr.h * 0.5, gr.x + sw, BED - gr.h); ctx.stroke();
    });

    const order = creatures.slice().sort((a, b) => (a.sp.fixed ? -1 : 0) - (b.sp.fixed ? -1 : 0));
    for (const c of order) {
      ctx.save(); ctx.translate(c.x, c.y);
      if (c.sp.id !== 'jellyfish' && c.sp.id !== 'coral') ctx.scale(c.dir, 1);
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

    trail.forEach((p) => {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2; ellP(ctx, p.x, p.y, p.r, p.r); ctx.stroke();
    });

    if (state !== 'start') {
      ctx.save(); ctx.translate(diver.x, diver.y + (state === 'playing' && !reduce ? Math.sin(time * 2) * 1.5 : 0));
      ctx.scale(diver.dir, 1);
      ctx.rotate(clamp(diver.vy / BASE_SPEED, -1, 1) * 0.35 * diver.dir);
      drawDiver(ctx, time, Math.hypot(diver.vx, diver.vy) > 20);
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(220,245,250,0.55)';
    ctx.beginPath(); ctx.moveTo(0, SURF - 4);
    for (let x = 0; x <= W; x += 16) ctx.lineTo(x, SURF + Math.sin(x / 40 + amb * 1.5) * 2.5);
    ctx.lineTo(W, SURF + 6); ctx.lineTo(0, SURF + 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) ctx[x ? 'lineTo' : 'moveTo'](x, SURF + Math.sin(x / 40 + amb * 1.5) * 2.5);
    ctx.stroke();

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

    if (state === 'playing' && diver.y <= SURF + 16 && diver.air < AIR_MAX) label('Refilling air…', diver.x, SURF + 46);

    if (pointer && pointer.stick && state === 'playing') {
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
      ellP(ctx, pointer.ox, pointer.oy, 70, 70); ctx.fill(); ctx.stroke();
      const ox = pointer.x - pointer.ox, oy = pointer.y - pointer.oy, l = Math.hypot(ox, oy), m = Math.min(l, 70) / (l || 1);
      ctx.fillStyle = 'rgba(255,250,242,0.85)'; ellP(ctx, pointer.ox + ox * m, pointer.oy + oy * m, 26, 26); ctx.fill();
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

    if (state !== 'start' && diver.air < 25) {
      const a = (reduce ? 0.35 : 0.3 + Math.sin(time * 6) * 0.12) * (1 - diver.air / 25);
      const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7);
      v.addColorStop(0, 'rgba(163,59,36,0)'); v.addColorStop(1, `rgba(163,59,36,${a})`);
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    }
  }

  function label(text, x, y) {
    const fs = W < 700 ? 24 : 15, h = fs * 1.75;
    ctx.font = `600 ${fs}px "Source Sans 3", sans-serif`;
    const w = ctx.measureText(text).width + fs * 1.2;
    const lx = clamp(x - w / 2, 6, W - w - 6), ly = clamp(y - h / 2, SURF + 4, H - h - 6);
    rr(ctx, lx, ly, w, h, h / 2); ctx.fillStyle = 'rgba(29,60,50,0.88)'; ctx.fill();
    ctx.fillStyle = '#fffaf2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, lx + w / 2, ly + h / 2 + 0.5);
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
    ui.logList.innerHTML = '';
    SPECIES.forEach((sp) => {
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
        text.innerHTML = '<span class="dive-log-name">Not yet identified</span><span class="dive-log-sci">Keep diving</span>';
      }
      li.appendChild(text);
      ui.logList.appendChild(li);
      drawThumb(cv, sp, 1.2, !logbook[sp.id]);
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
    announce('Dive started. Air is full.');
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
    ui.final.textContent = newBest && score > 0 ? `${score} points · new best!` : `${score} points · best ${best}`;
    ui.summary.textContent = answered
      ? `You named ${right} of ${answered} species correctly${right ? `: ${[...new Set(diveLog.filter((d) => d.right).map((d) => d.name))].join(', ')}` : ''}.`
      : 'No species identified this time. Swim close to one and press Space or tap it.';
    showPanel(ui.over);
    updateHud(); render();
    ui.again.focus({ preventScroll: true });
    announce(`Out of air. ${ui.final.textContent}. ${ui.summary.textContent}`);
  }

  function identify(c) {
    if (state !== 'playing' || !c || c.done) return;
    current = c;
    setState('question');
    const others = SPECIES.filter((s) => s !== c.sp).sort(() => Math.random() - 0.5).slice(0, 2);
    const opts = [c.sp, ...others].sort(() => Math.random() - 0.5);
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
    ui.verdict.className = `dive-verdict ${right ? 'is-right' : 'is-wrong'}`;
    ui.verdict.textContent = right
      ? `Correct! +${gained}${isNew ? ' (new logbook entry)' : ''}`
      : `Not quite. That was a ${sp.name.toLowerCase()}.`;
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

  function toWorld(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    const [x, y] = toWorld(e);
    pointer = { id: e.pointerId, ox: x, oy: y, x, y, t0: performance.now(), stick: false };
    canvas.setPointerCapture(e.pointerId);
    canvas.focus({ preventScroll: true });
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointer || pointer.id !== e.pointerId) return;
    [pointer.x, pointer.y] = toWorld(e);
    if (!pointer.stick && Math.hypot(pointer.x - pointer.ox, pointer.y - pointer.oy) > 12) pointer.stick = true;
  });
  const endPointer = (e) => {
    if (!pointer || pointer.id !== e.pointerId) return;
    const p = pointer; pointer = null;
    if (p.stick || state !== 'playing' || e.type === 'pointercancel' || performance.now() - p.t0 > 450) return;
    const tapped = creatures.find((c) => { if (c.done) return false; const [cx, cy] = center(c); return Math.hypot(cx - p.ox, cy - p.oy) < c.sp.r + 16; });
    if (tapped && tapped === findNearby()) { identify(tapped); return; }
    if (nearby && Math.hypot(diver.x - p.ox, diver.y - p.oy) < 50) { identify(nearby); return; }
    target = { x: clamp(p.ox, 40, W - 40), y: clamp(p.oy, SURF + 6, BED - 22) };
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
