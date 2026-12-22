const $ = selector => document.querySelector(selector);
const tray = $("#tray");
const panel = $("dialog");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const count = birds.length;
const step = 2 * Math.PI / count;
const wrap = n => ((n % count) + count) % count;
const clamp = (n, limit) => Math.max(-limit, Math.min(n, limit));
let current = -1;

const cards = birds.map((bird, i) => {
  const card = document.createElement("button");
  card.className = "card";
  card.setAttribute("aria-label", `${bird.name}, ${i + 1} of ${count}`);
  card.setAttribute("aria-haspopup", "dialog");
  card.innerHTML = `<img src="assets/${bird.id}.webp" width="720" height="960" alt="" draggable="false">
    <span>${bird.name}</span>`;
  card.addEventListener("click", event => {
    if (event.detail && wasDragged) return;
    select(i);
    showNotes(bird);
  });
  tray.append(card);
  return card;
});

function showBird(index) {
  const bird = birds[index];
  if (current >= 0) cards[current].removeAttribute("aria-current");
  cards[index].setAttribute("aria-current", "true");
  $("h1 span").textContent = bird.name;
  $("h1 em").textContent = bird.latin;
  $(".details p").textContent = bird.season;
  $(".details strong").textContent = bird.habitat;
  if (!reduced.matches && current !== -1) {
    const caption = $(".caption");
    caption.getAnimations().forEach(animation => animation.cancel());
    caption.animate([{ opacity: .4, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }],
      { duration: 230, easing: "ease-out" });
  }
  current = index;
}

// Position is measured in card steps, unbounded so the last/first seam is invisible.
let position = 0, target = 0, speed = 0;
const sideBend = .12;
const backScale = .56;
const frontScale = 1.3;
let radiusX, radiusY, centerOffset, dragDistance, frontBend, cardHeight;
function resize() {
  const width = tray.clientWidth;
  cardHeight = cards[0].offsetHeight;
  // The base orbit fits the tray; the front card grows upward from its bottom edge.
  radiusX = width * .39;
  radiusY = (tray.clientHeight - cardHeight * (1 + backScale) / 2) / 2;
  centerOffset = cardHeight * (1 - backScale) / 4;
  const pitch = cards[0].offsetWidth * (frontScale + 1) / 2 + Math.min(18, width * .02);
  const minAngle = Math.asin(Math.min(1, pitch / radiusX));
  frontBend = Math.min(sideBend, (step - minAngle) / Math.sin(2 * step));
  dragDistance = Math.max(80, pitch, radiusX * Math.sin(step));
  render();
}

function render() {
  cards.forEach((card, i) => {
    const distance = wrap(i - position + count / 2) - count / 2;
    const phase = distance * step;
    const bend = Math.cos(phase) > 0 ? frontBend : sideBend;
    const angle = phase - bend * Math.sin(2 * phase);
    const z = Math.cos(angle);
    const depth = (z + 1) / 2;
    const x = radiusX * Math.sin(angle);
    // Crossfade the enlargement between adjacent cards as they pass the front.
    const zoom = Math.abs(distance) < 1
      ? (frontScale - 1) * (1 + Math.cos(Math.PI * distance)) / 2
      : 0;
    const y = radiusY * z - centerOffset - cardHeight * zoom / 2;
    const scale = backScale + (1 - backScale) * depth + zoom;
    card.style.transform = `translate(-50%, -50%) translate3d(${x}px, ${y}px, 0) scale(${scale})`;
    card.style.zIndex = Math.round(1000 * depth);
    card.style.filter = `brightness(${.77 + .23 * depth})`;
    card.classList.toggle("near", depth > .8);
  });
  const nearest = wrap(Math.round(position));
  if (current !== nearest) showBird(nearest);
}

let frame = 0, lastTime = 0;
let drag = null, wasDragged = false;
let wheelTimer;
function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  speed = 0;
}

// Closed-form critically damped spring; a flick keeps its release velocity.
function tick(time) {
  const dt = Math.max(0, (time - lastTime) / 1000);
  lastTime = time;
  const rate = 10.5;
  const offset = position - target;
  const slope = speed + rate * offset;
  const decay = Math.exp(-rate * dt);
  position = target + (offset + slope * dt) * decay;
  speed = (speed - rate * slope * dt) * decay;
  if (Math.abs(position - target) < .0004 && Math.abs(speed) < .005) {
    position = target;
    stop();
  } else {
    frame = requestAnimationFrame(tick);
  }
  render();
}

function moveTo(next, velocity = 0) {
  clearTimeout(wheelTimer);
  target = next;
  if (reduced.matches) {
    stop();
    position = target;
    render();
    return;
  }
  speed = velocity;
  if (!frame) {
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

function select(index) {
  const nearestTurn = Math.round((position - index) / count);
  moveTo(index + nearestTurn * count);
}

tray.addEventListener("pointerdown", event => {
  if (event.button !== 0 || !event.isPrimary || drag) return;
  clearTimeout(wheelTimer);
  stop();
  wasDragged = false;
  drag = { id: event.pointerId, start: event.clientX, x: event.clientX, time: event.timeStamp, velocity: 0 };
  const owner = event.target.closest(".card") || tray;
  owner.setPointerCapture(event.pointerId);
  tray.classList.add("dragging");
});

function track(event) {
  if (event.pointerId !== drag?.id || event.clientX === drag.x) return;
  if (!wasDragged && Math.abs(event.clientX - drag.start) < 5) return;
  wasDragged = true;
  const delta = (drag.x - event.clientX) / dragDistance;
  const dt = Math.max(1, event.timeStamp - drag.time);
  const blend = 1 - Math.exp(-dt / 45);
  drag.velocity += (delta * 1000 / dt - drag.velocity) * blend;
  drag.time = event.timeStamp;
  drag.x = event.clientX;
  position += delta;
  render();
}
tray.addEventListener("pointermove", track);

function release(event) {
  if (event.pointerId !== drag?.id) return;
  // A fast swipe can end between two pointermove samples.
  if (event.type === "pointerup") track(event);
  const coast = event.type === "pointerup" && !reduced.matches && event.timeStamp - drag.time < 85;
  const velocity = coast ? clamp(drag.velocity, 12) : 0;
  drag = null;
  tray.classList.remove("dragging");
  moveTo(Math.round(position + velocity * .19), velocity);
}
tray.addEventListener("pointerup", release);
tray.addEventListener("pointercancel", release);
tray.addEventListener("lostpointercapture", release);

$("main").addEventListener("wheel", event => {
  if (event.ctrlKey || drag || $("main").clientHeight > innerHeight) return;
  // Keep vertical scrolling available to the surrounding portfolio page.
  if (window !== window.parent && Math.abs(event.deltaY) >= Math.abs(event.deltaX)) return;
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (!delta) return;
  event.preventDefault();
  const units = [1, 32, 100][event.deltaMode];
  moveTo(target + clamp(delta * units / 110, 1), speed);
  wheelTimer = setTimeout(() => moveTo(Math.round(target), speed), 105);
}, { passive: false });

document.addEventListener("keydown", event => {
  if (panel.open || drag || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  const direction = event.key === "ArrowLeft" ? -1 : 1;
  moveTo(Math.round(target) + direction, speed);
});
$(".wordmark").onclick = () => select(0);

function showPanel(title, content, kind = "") {
  panel.className = kind;
  $("#panel-title").textContent = title;
  $("#items").innerHTML = content;
  panel.showModal();
  panel.scrollTop = 0;
}

function showNotes(bird) {
  const slug = bird.name.toLowerCase().replaceAll(" ", "-");
  const license = bird.publicDomain
    ? '<a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>'
    : '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>';
  showPanel(bird.name, `
    <em>${bird.latin}</em>
    <img class="specimen" src="assets/${bird.id}.webp" width="720" height="960" alt="${bird.name}">
    <h3>${bird.habitat}</h3>
    <p>${bird.season}</p>
    <p>${bird.note}</p>
    <div class="sources">
      <a href="https://www.audubon.org/field-guide/bird/${slug}" target="_blank" rel="noopener">Audubon ↗</a>
      <small>Photo: <a href="https://www.inaturalist.org/photos/${bird.photo}" target="_blank" rel="noopener">${bird.author}</a>
        via iNaturalist · ${license} · Cropped</small>
    </div>`, "notes");
}
$("#index").onclick = () => {
  showPanel("Species index", birds.map(bird => `
    <button class="row"><img src="assets/${bird.id}.webp" alt="">
      <span>${bird.name}<em>${bird.latin}</em></span></button>`).join(""));
  panel.querySelectorAll(".row").forEach((row, i) => {
    row.onclick = () => {
      panel.close();
      select(i);
    };
  });
};
$("#about").onclick = () => {
  showPanel("Birds of Florida", `
    <p>Meet ${count} birds photographed in Florida, from a jay found only in the state’s oak scrub to a winter visitor hiding in the thickets.</p>
    <p>Select any bird card for identification tips, photo credits and a link to Audubon’s species guide. Seasons describe when you might see the bird in Florida, not its entire range.</p>
    <p>The photographs come from Florida observations shared on iNaturalist.</p>`);
};
resize();
new ResizeObserver(resize).observe(tray);
