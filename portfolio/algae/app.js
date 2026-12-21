const $ = selector => document.querySelector(selector);
const pool = $('#pool');
const canvas = $('canvas');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const tint = [.035, .24, .155];
const motion = .83;
const algae = createAlgae();
let water;
let frame;
let lastFrame = 0;
let time = 0;
const drops = [];
const uniforms = new Float32Array(12 * 4);
const type = document.createElement('canvas');
const ctx = type.getContext('2d');

// Fit the visible glyph outlines instead of the font's line box, so the
// composition still works when the face or viewport aspect ratio changes.
function drawTitle() {
  if (!water) return;
  const w = type.width = canvas.width;
  const h = type.height = canvas.height;
  ctx.font = '240px Anton, Impact, sans-serif';
  ctx.fillStyle = 'white';
  const text = $('h1').textContent.toUpperCase();
  const metrics = ctx.measureText(text);
  const natural = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
  const size = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
  const height = Math.min(h * .46, w * .47);
  const width = Math.min(w * .86, height * natural / size);
  ctx.translate((w - width) / 2, (h - height) / 2);
  ctx.scale(width / natural, height / size);
  ctx.fillText(text, metrics.actualBoundingBoxLeft, metrics.actualBoundingBoxAscent);
  water.lettering(type);
}

function resize() {
  if (!water) return;
  water.resize(pool.clientWidth, pool.clientHeight);
  algae.resize(pool.clientWidth, pool.clientHeight);
  drawTitle();
  drops.length = 0;
  schedule();
}

function schedule() {
  if (water && !frame && !document.hidden) frame = requestAnimationFrame(tick);
}

function tick(now) {
  frame = null;
  const dt = Math.min(.05, (now - lastFrame)/1000);
  lastFrame = now;
  if (!reduced.matches) time += dt;
  while (drops.length && now - drops[0].start > 2100) drops.shift();
  uniforms.fill(0);
  drops.forEach(({x,y,start,power}, i) => {
    uniforms[i*4] = x;
    uniforms[i*4+1] = y;
    uniforms[i*4+2] = Math.max(0, (now-start)/1000);
    uniforms[i*4+3] = power;
  });
  water.draw(time, uniforms, tint, motion, algae.update(time, reduced.matches ? 0 : dt));
  pool.classList.add('live');
  if (!reduced.matches || drops.length) schedule();
}

let lastMove = 0;
function drop(x, y, tap) {
  const short = Math.min(pool.clientWidth, pool.clientHeight);
  const start = performance.now();
  if (!reduced.matches) algae.interact(x / short, y / short, time, tap);
  if (!tap && start - lastMove < 55) return;
  lastMove = start;
  const power = reduced.matches ? .6 : tap ? 2.7 : .62;
  if (drops.length === 12) drops.shift();
  drops.push({ x: x/short, y: y/short, start, power });
  schedule();
}

canvas.addEventListener('pointermove', e => {
  $('#cursor').style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
  if (water && !reduced.matches) drop(e.clientX, e.clientY, false);
});
canvas.addEventListener('pointerdown', e => {
  if (water && e.button === 0) drop(e.clientX, e.clientY, true);
});
canvas.addEventListener('pointerleave', algae.endTrail);

function init() {
  try {
    water = createWater(canvas);
    resize();
  } catch (error) {
    console.error(error);
    water = null;
  }
}
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  cancelAnimationFrame(frame);
  frame = null;
  water = null;
  pool.classList.remove('live');
});
canvas.addEventListener('webglcontextrestored', init);
new ResizeObserver(resize).observe(pool);
document.addEventListener('visibilitychange', schedule);
reduced.addEventListener('change', resize);
document.fonts.load('240px Anton').catch(() => {}).then(init);
