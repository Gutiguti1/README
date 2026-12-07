(function () {
  var list = document.getElementById("moments");
  var world = document.getElementById("map-world");
  var pinsHost = document.getElementById("pins");
  var stage = document.getElementById("map-stage");
  if (!list || !world || !pinsHost || !stage) return;

  var SCALE = 1.9;
  var items = Array.prototype.slice.call(list.querySelectorAll("li"));
  var title = document.getElementById("detail-title");
  var meta = document.getElementById("detail-meta");
  var copy = document.getElementById("detail-copy");
  var kicker = document.getElementById("detail-kicker");
  var clearBtn = document.getElementById("clear-focus");
  var countEl = document.getElementById("moment-count");

  function project(lon, lat) {
    return {
      x: ((Number(lon) + 180) / 360) * 100,
      y: ((90 - Number(lat)) / 180) * 100
    };
  }

  items.forEach(function (li) {
    var kind = "";
    li.classList.forEach(function (name) {
      if (name.indexOf("kind-") === 0) kind = name;
    });
    var input = li.querySelector("input");
    var pin = document.createElement("button");
    pin.type = "button";
    pin.className = "pin " + kind;
    pin.tabIndex = -1;
    pin.setAttribute("aria-hidden", "true");
    var point = project(li.dataset.lon, li.dataset.lat);
    pin.style.left = point.x + "%";
    pin.style.top = point.y + "%";
    pin.innerHTML = '<span class="pin-dot"></span>';
    pin.addEventListener("click", function () {
      input.checked = true;
      input.focus({ preventScroll: true });
      show(li);
    });
    pinsHost.appendChild(pin);
    li._pin = pin;
  });

  function visibleItems() {
    return items.filter(function (li) {
      return getComputedStyle(li).display !== "none";
    });
  }

  function selected() {
    var input = list.querySelector('input[name="moment"]:checked');
    return input ? input.closest("li") : null;
  }

  function show(li) {
    var pins = pinsHost.querySelectorAll(".pin");
    if (!li) {
      world.style.transform = "none";
      world.classList.remove("is-focused");
      pins.forEach(function (pin) { pin.classList.remove("is-on"); });
      clearBtn.hidden = true;
      kicker.className = "kicker";
      kicker.textContent = "How to look";
      title.textContent = "The whole map";
      meta.textContent = "";
      copy.textContent = "Pick a sample moment from the map or the list. The map will move toward it. Nothing pinned here is a claim about Alexander's life.";
      return;
    }
    var point = project(li.dataset.lon, li.dataset.lat);
    var view = 100 / SCALE;
    var left = Math.max(0, Math.min(point.x - view / 2, 100 - view));
    var top = Math.max(0, Math.min(point.y - view / 2, 100 - view));
    world.style.transformOrigin = "0 0";
    world.style.transform = "translate(" + (-left * SCALE) + "%, " + (-top * SCALE) + "%) scale(" + SCALE + ")";
    world.classList.add("is-focused");
    pins.forEach(function (pin) { pin.classList.toggle("is-on", pin === li._pin); });
    clearBtn.hidden = false;
    kicker.className = "mark sample";
    kicker.textContent = "Sample";
    title.textContent = li.querySelector(".what").textContent;
    meta.textContent = li.querySelector(".where").textContent + " · " + li.querySelector(".kind-name").textContent;
    copy.textContent = "Sample moment. This place and this sentence are examples for the map. They are not a record of Alexander's life. Replace them with a moment of your own.";
  }

  function updateCount() {
    var n = visibleItems().length;
    var kindInput = document.querySelector('input[name="kind"]:checked');
    var label = kindInput ? kindInput.parentElement.textContent.trim() : "All";
    var noun = n === 1 ? "sample moment" : "sample moments";
    countEl.textContent = label === "All" ? "All " + n + " " + noun : label + ": " + n + " " + noun;
  }

  list.addEventListener("change", function (event) {
    if (event.target.name !== "moment") return;
    show(event.target.closest("li"));
  });

  clearBtn.addEventListener("click", function () {
    list.querySelectorAll('input[name="moment"]').forEach(function (radio) {
      radio.checked = false;
    });
    show(null);
  });

  document.querySelectorAll('input[name="kind"]').forEach(function (input) {
    input.addEventListener("change", function () {
      updateCount();
      var current = selected();
      if (current && getComputedStyle(current).display === "none") {
        current.querySelector("input").checked = false;
        show(null);
      }
    });
  });

  stage.addEventListener("keydown", function (event) {
    var key = event.key;
    if (key !== "ArrowRight" && key !== "ArrowLeft" && key !== "ArrowUp" && key !== "ArrowDown") return;
    var vis = visibleItems();
    if (!vis.length) return;
    event.preventDefault();
    var current = selected();
    var index = vis.indexOf(current);
    var dir = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
    if (index === -1) index = dir === 1 ? 0 : vis.length - 1;
    else index = (index + dir + vis.length) % vis.length;
    var input = vis[index].querySelector("input");
    input.checked = true;
    input.focus();
    show(vis[index]);
  });

  updateCount();
})();
