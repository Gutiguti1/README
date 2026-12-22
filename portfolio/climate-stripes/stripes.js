// Global warming stripes, 1850–2022. One palette index per year.
const start = 1850;
const bands = '13333321232102122222222222156333321111230201113312331002200000113410123322335342454244466576667655543567543565565534454654564547678968667898a9788a9ac99bccbcccbcdccddfffeffee';
const palette = '08306b 08519c 2171b5 4292c6 6baed6 9ecae1 c6dbef deebf7 fee0d2 fcbba1 fc9272 fb6a4a ef3b2c cb181d a50f15 67000d'.split(' ');
const colors = Array.from(bands, digit => '#' + palette[parseInt(digit, 16)]);
// HadCRUT.5.0.2.0.analysis.summary_series.global.annual.csv: subtract the
// 1971–2000 mean before rounding to hundredths of a degree Celsius.
const anomalies = [
  -57,-39,-38,-42,-44,-45,-47,-62,-54,-43,-54,-58,-69,-50,-62,-49,-49,-51,-50,-47,
  -48,-52,-48,-49,-53,-53,-58,-25,-16,-46,-47,-39,-45,-50,-65,-62,-57,-65,-53,-40,
  -66,-55,-66,-65,-64,-60,-44,-41,-64,-51,-39,-45,-59,-69,-75,-56,-47,-66,-67,-69,
  -68,-69,-63,-62,-42,-34,-57,-70,-58,-48,-45,-39,-49,-47,-46,-43,-28,-38,-36,-55,
  -33,-26,-30,-48,-33,-36,-32,-17,-17,-19,-8,-11,-15,-15,-1,-11,-27,-24,-28,-30,
  -38,-21,-14,-8,-27,-35,-42,-19,-17,-20,-27,-17,-22,-19,-46,-36,-30,-27,-32,-18,
  -24,-36,-25,-10,-33,-26,-37,-5,-15,-6,4,10,-12,7,-10,-10,-6,9,13,3,
  21,19,-3,1,8,22,12,27,42,17,18,34,39,39,31,45,42,44,31,44,
  53,38,42,47,52,67,78,69,61,74,77,61,65
];
const count = anomalies.length;
const plot = document.querySelector('#plot');
const bars = document.querySelector('canvas');
const ctx = bars.getContext('2d');
const grid = document.querySelector('#grid');
const axis = document.querySelector('#axis');
const marker = document.querySelector('#marker');
const toggle = document.querySelector('#toggle');
const dialog = document.querySelector('dialog');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = v => Math.max(0, Math.min(1, v));
const smooth = v => clamp(v)**2 * (3 - 2*clamp(v));
const center = i => (i + .5) / count;
const signed = (v, digits) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v/100).toFixed(digits)}°C`;
const extent = 80; // hundredths of a degree on either side of the reference mean
const yAt = value => .5 - value / (2*extent);

for (let v = extent; v >= -extent; v -= 40) {
  const line = document.createElement('div');
  if (!v) line.className = 'zero';
  line.style.top = `${100*yAt(v)}%`;
  const label = document.createElement('span');
  label.textContent = signed(v, v ? 1 : 0);
  line.append(label);
  grid.append(line);
}
for (const year of [1850,1890,1930,1970,2022]) {
  const label = document.createElement('span');
  label.textContent = year;
  if (year !== start && year !== start+count-1) {
    label.style.left = `${100*center(year-start)}%`;
  }
  axis.append(label);
}

let gutter, inset, scrollRange, selected = 0, progress = 0, animation;
function resize() {
  const ratio = Math.min(3, devicePixelRatio);
  bars.width = Math.round(plot.clientWidth*ratio);
  bars.height = Math.round(plot.clientHeight*ratio);
  gutter = Math.ceil(grid.querySelector('span').getBoundingClientRect().width +
                     parseFloat(getComputedStyle(grid).fontSize)*.7);
  scrollRange = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  render();
}

function render() {
  progress = clamp(scrollY / scrollRange);
  const t = reduced.matches ? Math.round(progress) : clamp((progress-.04)/.92);
  inset = gutter*smooth(t/.26);
  grid.style.left = axis.style.marginLeft = `${inset}px`;
  grid.style.opacity = smooth((t-.16)/.2);
  const w = bars.width, h = bars.height;
  const left = Math.round(inset*w/plot.clientWidth);
  const xAt = i => Math.round(left + (w-left)*i/count);
  const mid = h/2;
  ctx.clearRect(0,0,w,h);

  // Gather each stripe into the zero line, then extend it by its anomaly.
  for (let i = 0; i < count; i++) {
    const local = clamp((t - .56*i/(count-1))/.44);
    const gather = smooth(local/.64);
    const expand = smooth((local-.49)/.51);
    const half = (mid-1)*(1-gather) + (1-expand);
    const offset = h*(yAt(anomalies[i])-.5)*expand;
    const y = mid - half + Math.min(0, offset);
    const height = half*2 + Math.abs(offset);
    const gap = expand*Math.min(1.5, (w-left)/count*.13);
    const x = xAt(i)+gap/2;
    const width = xAt(i+1)-xAt(i)-gap;
    ctx.fillStyle = colors[i];
    ctx.fillRect(x, y, width, height);
    if (expand) {
      ctx.fillStyle = `rgba(255,255,255,${.115*expand})`;
      ctx.fillRect(x, y, width, height);
    }
  }
  const back = t === 1;
  if (toggle.classList.contains('back') !== back) {
    toggle.classList.toggle('back', back);
    toggle.querySelector('span').textContent = back ? 'Back to stripes' : 'Scroll to reveal';
  }
  if (!marker.hidden) positionMarker();
}

function stopTransition() {
  cancelAnimationFrame(animation);
  animation = undefined;
}
toggle.onclick = () => {
  stopTransition();
  const target = toggle.classList.contains('back') ? 0 : 1;
  const from = progress;
  const duration = 2000 * Math.abs(target-from);
  marker.hidden = true;
  if (reduced.matches || duration < 50) {
    scrollTo(0, target*scrollRange);
    return;
  }
  const began = performance.now();
  function tick(now) {
    const t = clamp((now-began)/duration);
    scrollTo(0, scrollRange*(from + (target-from)*smooth(t)));
    animation = t < 1 ? requestAnimationFrame(tick) : undefined;
  }
  animation = requestAnimationFrame(tick);
};
for (const event of ['wheel','pointerdown','touchstart','keydown']) {
  window.addEventListener(event, stopTransition, {passive:true});
}
window.addEventListener('scroll', () => {
  marker.hidden = true;
  render();
}, {passive:true});
reduced.onchange = () => { stopTransition(); render(); };

function positionMarker() {
  const x = inset + center(selected)*(plot.clientWidth-inset);
  marker.style.left = `${x}px`;
  marker.classList.toggle('flip', x > plot.clientWidth/2);
}
function inspect(i) {
  selected = Math.min(count-1, Math.max(0, i));
  const value = `${start+selected} · ${signed(anomalies[selected],2)}`;
  marker.querySelector('output').textContent = value;
  plot.setAttribute('aria-valuenow', start+selected);
  plot.setAttribute('aria-valuetext', value);
  positionMarker();
  marker.hidden = false;
}
plot.onpointermove = plot.onpointerdown = event => {
  const x = event.clientX - plot.getBoundingClientRect().left - inset;
  if (x < 0 || animation !== undefined) marker.hidden = true;
  else inspect(Math.floor(x/(plot.clientWidth-inset)*count));
};
plot.onpointerleave = event => { if (event.pointerType === 'mouse') marker.hidden = true; };
plot.onfocus = () => { if (plot.matches(':focus-visible')) inspect(selected); };
plot.onblur = () => marker.hidden = true;
plot.onkeydown = event => {
  const next = {Home:0, End:count-1, ArrowLeft:selected-1, ArrowDown:selected-1,
    ArrowRight:selected+1, ArrowUp:selected+1};
  if (Object.hasOwn(next,event.key)) {
    event.preventDefault();
    inspect(next[event.key]);
  }
  if (event.key === 'Escape') marker.hidden = true;
};
document.querySelector('#about').onclick = () => dialog.showModal();
dialog.querySelector('button').onclick = () => dialog.close();
new ResizeObserver(resize).observe(plot);
resize();
