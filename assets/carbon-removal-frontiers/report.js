(() => {
  const book = document.querySelector(".frontiers");
  const controls = book.querySelector(".book-controls");
  const previous = controls.querySelector(".previous");
  const next = controls.querySelector(".next");
  const jump = controls.querySelector("select");
  const zoomIn = controls.querySelector(".zoom-in");
  const zoomOut = controls.querySelector(".zoom-out");
  const fit = controls.querySelector(".fit");
  const viewport = book.querySelector(".viewport");
  const stack = viewport.querySelector(".stack");
  const pages = [...stack.querySelectorAll(".leaf")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let current;
  let zoom = 1;

  function destination(hash) {
    return pages.find(page => page.id === hash.slice(1));
  }

  function clearTurn() {
    for (const page of stack.querySelectorAll(".leaving, .turning")) {
      page.classList.remove("leaving", "turning");
    }
  }
  stack.addEventListener("animationend", event => {
    if (event.animationName === "turn-sheet") clearTurn();
  });

  function show(page, animate = false) {
    clearTurn();
    const index = pages.indexOf(page);
    if (current && current !== page) {
      current.classList.remove("open");
      current.inert = true;
      if (animate && !reducedMotion.matches) {
        current.classList.add("leaving");
        const sheet = index > pages.indexOf(current) ? current : page;
        sheet.classList.add("turning");
      }
    }
    current = page;
    page.classList.add("open");
    page.inert = false;
    viewport.scrollTo(0, 0);
    jump.selectedIndex = index;
    previous.disabled = index === 0;
    next.disabled = index === pages.length - 1;
    const count = `Page ${index + 1} of ${pages.length}`;
    controls.querySelector(".page-number").textContent = count;
    controls.querySelector("[role=status]").textContent = `${count}: ${page.dataset.title}`;
    controls.style.setProperty("--progress", `${100 * (index + 1) / pages.length}%`);
  }

  function turn(page, record = true) {
    if (!page) return;
    const focusPage = !controls.contains(document.activeElement);
    show(page, true);
    if (record && location.hash !== `#${page.id}`) {
      history.pushState(null, "", `#${page.id}`);
    }
    if (focusPage || document.activeElement.matches("body, :disabled")) {
      viewport.focus({ preventScroll: true });
    }
    book.scrollIntoView({ block: "start", behavior: "instant" });
  }
  function step(delta) {
    turn(pages[pages.indexOf(current) + delta]);
  }
  previous.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));
  jump.addEventListener("change", () => turn(pages[jump.selectedIndex]));
  book.addEventListener("click", event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    turn(destination(link.hash));
  });
  window.addEventListener("hashchange", () => {
    if (location.hash) turn(destination(location.hash), false);
    else show(pages[0]);
  });

  function scale(value, point) {
    const before = stack.getBoundingClientRect();
    const top = controls.offsetHeight;
    // Keep the current reading position when zooming, or center a tapped spot.
    const x = point ? point.clientX - before.left : viewport.scrollLeft;
    const y = point ? point.clientY - before.top : Math.max(0, top - before.top);
    zoom = value;
    stack.style.setProperty("--zoom", zoom);
    viewport.classList.toggle("zoomed", zoom > 1);
    const after = stack.getBoundingClientRect();
    const ratio = after.width / before.width;
    viewport.scrollLeft = x * ratio - (point ? viewport.clientWidth / 2 : 0);
    window.scrollBy({
      top: after.top + y * ratio - (point ? (innerHeight + top) / 2 : top + 12),
      behavior: "instant",
    });
    zoomOut.disabled = zoom === 1;
    zoomIn.disabled = zoom === 4;
    fit.textContent = `${zoom * 100}%`;
    controls.querySelector("[role=status]").textContent = `Zoom ${zoom * 100}%`;
    if (document.activeElement.matches(":disabled")) fit.focus({ preventScroll: true });
  }
  zoomIn.addEventListener("click", () => scale(zoom + .5));
  zoomOut.addEventListener("click", () => scale(zoom - .5));
  fit.addEventListener("click", () => scale(1));
  stack.addEventListener("click", event => {
    if (zoom !== 1 || !event.target.matches("img")) return;
    const width = stack.clientWidth;
    scale(Math.min(4, Math.max(1.5, Math.round(1700 / width) / 2)), event);
  });

  // Touchscreens use native panning at zoom; dragging does the same with a mouse.
  let drag;
  stack.addEventListener("pointerdown", event => {
    if (zoom === 1 || event.pointerType !== "mouse" || event.button !== 0) return;
    drag = { x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: window.scrollY };
  });
  stack.addEventListener("pointermove", event => {
    if (!drag || !event.buttons) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) < 4) return;
    stack.setPointerCapture(event.pointerId);
    viewport.scrollLeft = drag.left - dx;
    window.scrollTo({ top: drag.top - dy, behavior: "instant" });
  });
  stack.addEventListener("pointerup", () => { drag = null; });
  stack.addEventListener("pointercancel", () => { drag = null; });

  document.addEventListener("keydown", event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey ||
        event.target === jump || event.defaultPrevented) return;
    if (!book.contains(event.target) && event.target !== document.body) return;
    const rect = book.getBoundingClientRect();
    if (rect.top >= innerHeight || rect.bottom <= 0) return;
    switch (event.key) {
      case "ArrowLeft": step(-1); break;
      case "ArrowRight": step(1); break;
      case "Home": turn(pages[0]); break;
      case "End": turn(pages.at(-1)); break;
      case "=": case "+": zoomIn.click(); break;
      case "-": zoomOut.click(); break;
      case "0": fit.click(); break;
      default: return;
    }
    event.preventDefault();
  });

  let start;
  stack.addEventListener("touchstart", event => {
    start = zoom === 1 && event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  stack.addEventListener("touchcancel", () => { start = null; });
  stack.addEventListener("touchend", event => {
    if (!start || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(54, Math.abs(dy) * 2) && !window.getSelection().toString()) {
      step(dx < 0 ? 1 : -1);
    }
  });

  pages.forEach((page, index) => {
    page.inert = true;
    jump.add(new Option(`${index + 1}. ${page.dataset.title}`, page.id));
  });
  book.classList.add("bound");
  show(destination(location.hash) || pages[0]);
  zoomOut.disabled = true;
  controls.hidden = false;
  if (destination(location.hash)) book.scrollIntoView({ behavior: "instant" });
})();
