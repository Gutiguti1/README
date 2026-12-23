(() => {
  const section = document.querySelector(".career");
  const timeline = section.querySelector(".career-timeline");
  const years = timeline.querySelector(".career-years");
  const pages = [...section.querySelectorAll(".career-page")];
  const pin = section.querySelector(".career-pin");

  // Compress the undergraduate years. From May 2018 onward, one unit is a month.
  const position = month => month < 20 ? month * 0.8 : 16 + (month - 20) * 84 / 96;
  const month = date => {
    const [year, number] = date.split("-").map(Number);
    return (year - 2019) * 12 + number - 1 + 20;
  };
  for (let year = 2019; year <= 2026; year++) {
    const tick = document.createElement("span");
    tick.style.left = `${position(month(`${year}-01`))}%`;
    tick.textContent = year;
    years.append(tick);
  }

  const entries = pages.map((page, index) => {
    const name = page.querySelector("h3").textContent;
    const [from, to] = page.querySelectorAll("time");
    const start = index === 0 ? 0 : position(month(from.dateTime));
    const end = position(month(to.dateTime) + 1);
    const center = (start + end) / 2;
    const kind = page.dataset.kind;
    const stop = document.createElement("button");
    const spine = document.createElement("button");
    const label = document.createElement("span");
    const logo = document.createElement("img");
    const title = document.createElement("span");
    const year = document.createElement("span");

    stop.className = "career-stop";
    stop.title = `${name} · ${page.querySelector(".career-role").textContent} · ${from.textContent} – ${to.textContent}`;
    stop.style.left = `${start}%`;
    stop.style.width = `${end - start}%`;
    logo.src = `assets/logos/${page.id}.png`;
    logo.alt = "";
    label.dataset.short = page.dataset.short;
    label.append(logo, page.querySelector(".career-city").textContent.split(",")[0]);
    stop.append(label);
    timeline.append(stop);

    spine.className = "career-spine";
    title.textContent = page.dataset.short;
    year.textContent = from.dateTime.slice(0, 4);
    spine.append(title, year);
    page.before(spine);
    spine.style.setProperty("--index", index);
    page.style.setProperty("--index", index);

    for (const button of [stop, spine]) {
      const other = button === stop ? spine : stop;
      button.type = "button";
      button.dataset.kind = kind;
      button.setAttribute("aria-controls", page.id);
      button.setAttribute("aria-label", `Show ${name}, ${from.textContent} – ${to.textContent}`);
      button.addEventListener("pointerenter", event => {
        if (event.pointerType !== "touch") other.classList.add("is-paired");
      });
      button.addEventListener("pointerleave", () => other.classList.remove("is-paired"));
      button.addEventListener("click", () => {
        other.classList.remove("is-paired");
        const keyboard = button === spine && button.matches(":focus-visible");
        select(index);
        if (keyboard) stop.focus({ preventScroll: true });
      });
    }
    return { page, stop, spine, kind, center };
  });

  function select(index) {
    const current = entries[index];
    if (current.page.classList.contains("is-active")) return;
    entries.forEach(({ stop, spine, page }, i) => {
      const active = index === i;
      page.classList.toggle("is-active", active);
      stop.setAttribute("aria-pressed", active);
      spine.hidden = active;
      spine.classList.toggle("is-after", i > index);
    });
    pin.dataset.kind = current.kind;
    pin.style.transform = `translateX(${current.center}%)`;
  }

  section.style.setProperty("--count", pages.length);
  select(0);
  section.classList.add("is-ready");
})();
