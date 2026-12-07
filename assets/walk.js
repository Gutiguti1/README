(function () {
  var walker = document.querySelector(".walker");
  if (!walker) return;

  var scene = document.getElementById("scene");
  var light = document.getElementById("light");
  var lightName = document.getElementById("light-name");
  var prev = document.getElementById("prev-stop");
  var next = document.getElementById("next-stop");
  var skyTop = document.getElementById("sky-top");
  var skyBottom = document.getElementById("sky-bottom");
  var sun = document.getElementById("sun");
  var wash = document.getElementById("night-wash");
  var stars = document.getElementById("stars");
  var ids = ["stop-1", "stop-2", "stop-3", "stop-4", "stop-5"];
  var keys = [
    { h: 5, top: [232, 164, 122], bot: [96, 114, 148], sun: [242, 198, 142] },
    { h: 8, top: [246, 216, 178], bot: [166, 204, 216], sun: [240, 196, 110] },
    { h: 12, top: [138, 198, 228], bot: [230, 240, 214], sun: [244, 226, 168] },
    { h: 17, top: [228, 146, 98], bot: [168, 78, 58], sun: [236, 156, 92] },
    { h: 20, top: [26, 36, 58], bot: [72, 44, 52], sun: [210, 146, 108] }
  ];

  function mix(a, b, t) {
    return a.map(function (value, i) {
      return Math.round(value + (b[i] - value) * t);
    });
  }

  function rgb(channels) {
    return "rgb(" + channels[0] + ", " + channels[1] + ", " + channels[2] + ")";
  }

  function sky(hour) {
    var i = 0;
    while (i < keys.length - 2 && hour > keys[i + 1].h) i += 1;
    var a = keys[i];
    var b = keys[i + 1];
    var t = Math.min(1, Math.max(0, (hour - a.h) / (b.h - a.h)));
    return { top: mix(a.top, b.top, t), bot: mix(a.bot, b.bot, t), sun: mix(a.sun, b.sun, t) };
  }

  function lightLabel(hour) {
    if (hour < 7) return "Dawn";
    if (hour < 10) return "Morning";
    if (hour < 12) return "Late morning";
    if (hour < 15) return "Midday";
    if (hour < 17) return "Afternoon";
    if (hour < 19) return "Evening";
    return "Night";
  }

  function applyLight() {
    var hour = Number(light.value);
    var colors = sky(hour);
    skyTop.setAttribute("stop-color", rgb(colors.top));
    skyBottom.setAttribute("stop-color", rgb(colors.bot));
    sun.setAttribute("fill", rgb(colors.sun));
    var t = (hour - 5) / 15;
    sun.setAttribute("cx", (70 + t * 660).toFixed(1));
    sun.setAttribute("cy", (250 - Math.sin(t * Math.PI) * 150).toFixed(1));
    var washOpacity = 0;
    if (hour < 7) washOpacity = ((7 - hour) / 6) * 0.28;
    if (hour > 16) washOpacity = Math.min(0.62, ((hour - 16) / 4) * 0.62);
    wash.setAttribute("opacity", washOpacity.toFixed(3));
    var starOpacity = hour >= 18 ? Math.min(1, (hour - 17.5) / 2.5) : 0;
    stars.setAttribute("opacity", starOpacity.toFixed(3));
    sun.setAttribute("opacity", hour >= 19.5 ? "0.25" : "1");
    var name = lightLabel(hour);
    lightName.textContent = name;
    light.setAttribute("aria-valuetext", name);
  }

  function index() {
    return ids.findIndex(function (id) {
      return document.getElementById(id).checked;
    });
  }

  function sync() {
    var i = index();
    prev.disabled = i <= 0;
    next.disabled = i < 0 || i >= ids.length - 1;
    if (i >= 0) {
      var label = document.getElementById(ids[i]).closest("label");
      scene.setAttribute("aria-label", "Sample ridge, " + label.innerText.replace(/\s+/g, " ").trim());
    }
  }

  function go(nextIndex) {
    var n = Math.max(0, Math.min(ids.length - 1, nextIndex));
    document.getElementById(ids[n]).checked = true;
    sync();
  }

  prev.addEventListener("click", function () { go(index() - 1); });
  next.addEventListener("click", function () { go(index() + 1); });
  light.addEventListener("input", applyLight);
  ids.forEach(function (id) {
    document.getElementById(id).addEventListener("change", sync);
  });
  scene.addEventListener("keydown", function (event) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      go(index() + 1);
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(index() - 1);
    }
  });

  applyLight();
  sync();
})();
