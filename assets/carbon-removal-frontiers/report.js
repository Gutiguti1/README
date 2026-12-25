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

  // Only the moving sheet is rasterized. The page underneath and the settled
  // page are always the original vector images with their PDF links.
  function paperCurl(image) {
    const canvas = document.createElement("canvas");
    canvas.className = "turning";
    canvas.ariaHidden = "true";
    const width = Math.min(1360, Math.round(stack.clientWidth * devicePixelRatio));
    const height = 22 / 17;
    canvas.width = Math.round(1.15 * width);
    canvas.height = Math.round(1.02 * width * height);
    const ctx = canvas.getContext("2d");
    const paper = document.createElement("canvas");
    paper.width = width;
    paper.height = Math.round(width * height);
    const ink = paper.getContext("2d");
    ink.fillStyle = "white";
    ink.fillRect(0, 0, width, paper.height);
    ink.drawImage(image, 0, 0, width, paper.height);

    // Use page widths for both axes, so the fold keeps its angle at any zoom.
    ctx.setTransform(width, 0, 0, width, canvas.width - width, canvas.height - paper.height);
    function draw(progress) {
      const travel = .26 * progress + .37 * (1 - Math.cos(Math.PI * progress));
      const lift = Math.sin(Math.PI * travel);
      const center = 1 - travel;
      const tilt = (.26 - .18 * travel) * lift;
      const top = center + tilt;
      const bottom = center - tilt;
      const angle = Math.atan(2 * tilt / height);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const light = (start, end) => ctx.createLinearGradient(
        top + start * cos, start * sin, top + end * cos, end * sin
      );

      ctx.clearRect(-.16, -.04, 1.17, height + .05);
      if (progress <= 0) return ctx.drawImage(paper, 0, 0, 1, height);
      if (progress >= 1) return;
      // The shadow widens as the corner lifts away from the next page.
      const shadow = light(0, .025 + .19 * lift);
      shadow.addColorStop(0, `rgba(8, 24, 31, ${.43 * lift})`);
      shadow.addColorStop(1, "transparent");
      ctx.fillStyle = shadow;
      ctx.fillRect(0, 0, 1, height);

      const fold = new Path2D();
      fold.moveTo(top, 0);
      fold.quadraticCurveTo(center + .135 * lift, height / 2, bottom, height);
      const front = new Path2D(fold);
      front.lineTo(0, height);
      front.lineTo(0, 0);
      ctx.save();
      ctx.clip(front);
      ctx.drawImage(paper, 0, 0, 1, height);
      ctx.restore();

      // The outer edge initially follows the fold, then rolls past the spine
      // and foreshortens. The bottom corner leads the top of the sheet.
      const edge = x => x - x * (1 - x) * (1 + 1.15 * (1 - x));
      const upper = edge(top);
      const lower = edge(bottom);
      const rise = (.04 + .15 * (1 - bottom)) * lift;
      const back = new Path2D(fold);
      back.quadraticCurveTo(bottom - .08 * lift, height - rise * .95, lower, height - rise);
      back.bezierCurveTo(lower + .1 * lift, height * .7,
        upper + .12 * lift, height * .23, upper, -.014 * lift);
      back.quadraticCurveTo(top - .06 * lift, -.015 * lift, top, 0);
      back.closePath();

      const sheen = light(-.38 * lift, .066 * lift);
      sheen.addColorStop(0, "#fbfaf4");
      sheen.addColorStop(.32, "#e1e2de");
      sheen.addColorStop(.68, "#ffffff");
      sheen.addColorStop(.8, "#fafaf7");
      sheen.addColorStop(.96, "#a6b2b5");
      sheen.addColorStop(1, "#7c8c90");
      ctx.save();
      ctx.fillStyle = sheen;
      ctx.shadowColor = `rgba(4, 19, 27, ${.42 * lift})`;
      ctx.shadowBlur = width * .025 * lift;
      ctx.shadowOffsetX = -width * .009 * lift;
      ctx.fill(back);
      ctx.shadowColor = "transparent";
      if (image.parentElement.id !== "cover") {
        ctx.clip(back);
        ctx.translate(top, 0);
        ctx.rotate(2 * angle);
        ctx.scale(-1, 1);
        ctx.globalAlpha = .05;
        ctx.drawImage(paper, -top, 0, 1, height);
      }
      ctx.restore();
    }
    return { canvas, draw };
  }

  let visible;
  let motion;
  function display(page) {
    visible?.classList.remove("open");
    if (visible) visible.inert = true;
    visible = page;
    page.classList.add("open");
    page.inert = false;
  }

  function settle() {
    if (motion) {
      cancelAnimationFrame(motion.frame);
      motion.canvas.remove();
      motion = null;
    }
    display(current);
  }
  reducedMotion.addEventListener("change", settle);

  function startTurn() {
    const from = visible;
    const to = current;
    const forward = pages.indexOf(to) > pages.indexOf(from);
    const sheet = forward ? from : to;
    const under = forward ? to : from;
    const image = sheet.querySelector("img");
    if (!image.naturalWidth || !under.querySelector("img").naturalWidth) return settle();
    const curl = paperCurl(image);
    motion = curl;
    display(under);
    under.inert = true;
    let progress = forward ? 0 : 1;
    let last;
    curl.draw(progress);
    stack.append(curl.canvas);

    function tick(now) {
      // Reverse in place on a quick change of direction. Additional turns
      // finish the current fold faster, then go straight to the requested page.
      const reversing = current === from;
      const duration = reversing || current === to ? 820 : 320;
      const delta = Math.min(now - (last ?? now), 60) / duration;
      last = now;
      progress += forward !== reversing ? delta : -delta;
      if (delta && (progress <= 0 || progress >= 1)) {
        display(reversing ? from : to);
        curl.canvas.remove();
        motion = null;
        if (current !== visible) startTurn();
        return;
      }
      curl.draw(progress);
      curl.frame = requestAnimationFrame(tick);
    }
    curl.frame = requestAnimationFrame(tick);
  }

  function show(page, animate = false) {
    const index = pages.indexOf(page);
    current = page;
    if (!animate || reducedMotion.matches) settle();
    else if (!motion && current !== visible) startTurn();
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
