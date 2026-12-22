const $ = selector => document.querySelector(selector);
const budget = Number($('#budget').textContent);
const baseline = Number($('#baseline').textContent);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const slider = $('#emissions');
const current = $('#current');
const info = $('dialog');
const canvas = $('canvas');
const hourglass = makeFlatHourglass(canvas);
let rate = baseline;
let flow = 0;
let last, frame;
let visible = true;

function updateEstimate() {
  rate = slider.valueAsNumber;
  const years = rate ? budget / rate : 0;
  $('.time').classList.toggle('message', !rate);
  $('.time').classList.toggle('long', years >= 9.95);
  $('#years').textContent = rate ? years.toFixed(years >= 100 ? 0 : 1) : 'Net zero';
  $('#unit').textContent = rate ? 'years left' : '';
  slider.setAttribute('aria-valuetext', `${rate.toFixed(1)} billion tonnes of carbon dioxide per year`);
  current.setAttribute('aria-pressed', String(rate === baseline));
  current.textContent = rate === baseline ? 'Current rate' : `${rate.toFixed(1)} GtCO₂/yr ↺`;
  sync();
}

// Only the grain flow loops. The estimate always uses the full published
// budget, independent of how long the page has been open.
function draw() {
  hourglass.draw(rate, flow);
}

function tick(now) {
  const dt = last === undefined ? 0 : (now-last)/1000;
  last = now;
  flow += dt*Math.sqrt(rate/baseline);
  draw();
  frame = requestAnimationFrame(tick);
}

function sync() {
  cancelAnimationFrame(frame);
  if (visible && !document.hidden && !info.open && !reduced.matches && rate) {
    frame = requestAnimationFrame(tick);
  } else {
    last = undefined;
    draw();
  }
}
slider.oninput = updateEstimate;
current.onclick = () => {
  slider.value = baseline;
  updateEstimate();
};
$('#about').onclick = () => { info.showModal(); sync(); };
$('#close').onclick = () => info.close();
info.onclose = sync;
document.addEventListener('visibilitychange',sync);
reduced.onchange = sync;
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  sync();
}).observe($('canvas'));
new ResizeObserver(() => {
  hourglass.resize();
  draw();
}).observe(canvas);
hourglass.resize();
slider.value = baseline;
updateEstimate();
