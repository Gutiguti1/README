(function () {
  var wall = document.getElementById("posts-wall");
  if (!wall) return;

  var cards = Array.prototype.slice.call(wall.querySelectorAll(".post-card"));
  var feature = wall.querySelector(".post-feature");
  var regularCards = cards.filter(function (card) { return card !== feature; });
  var currentCols = 0;

  function columnCount() {
    var w = window.innerWidth;
    if (w <= 600) return 1;
    if (w <= 900) return 2;
    return 3;
  }

  // Distribute cards round-robin into independent vertical columns so newest
  // posts read left-to-right across the top row and expanding a card never
  // shifts other cards between columns.
  function layoutWall() {
    var count = columnCount();
    if (count === currentCols) return;
    currentCols = count;

    var cols = [];
    for (var i = 0; i < count; i++) {
      var col = document.createElement("div");
      col.className = "posts-col";
      cols.push(col);
    }

    regularCards.forEach(function (card, index) {
      cols[index % count].appendChild(card);
    });

    wall.querySelectorAll(".posts-col").forEach(function (col) { col.remove(); });
    cols.forEach(function (col) {
      wall.appendChild(col);
    });
  }

  layoutWall();

  var resizeTimer;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(layoutWall, 80);
  });

  // Without JS the original posts remain visible below their summaries.
  cards.forEach(function (card) {
    var more = card.querySelector(".post-more");
    var toggle = card.querySelector(".post-toggle");
    if (!more || !toggle) return;

    more.hidden = true;
    toggle.hidden = false;
    toggle.setAttribute("aria-expanded", "false");
    var title = card.querySelector("h2").textContent;
    toggle.setAttribute("aria-label", "Read more: " + title);

    toggle.addEventListener("click", function () {
      var expanded = toggle.getAttribute("aria-expanded") === "true";
      more.hidden = expanded;
      if (card !== feature) card.querySelector(".post-preview").hidden = !expanded;
      toggle.setAttribute("aria-expanded", expanded ? "false" : "true");
      toggle.textContent = expanded ? "Read more" : "Show less";
      toggle.setAttribute("aria-label", toggle.textContent + ": " + title);
      if (expanded && toggle.getBoundingClientRect().top < 0) {
        card.scrollIntoView({ block: "start", behavior: "instant" });
      }
    });
  });

  // Native lightbox for post images, matching the Photography and Design dialogs.
  var dialog = document.getElementById("post-dialog");
  var dialogImg = dialog && dialog.querySelector("img");
  if (!dialog || !dialogImg || !dialog.showModal) return;

  var activeTrigger = null;

  wall.addEventListener("click", function (event) {
    var btn = event.target.closest(".post-media");
    if (!btn) return;
    var img = btn.querySelector("img");
    if (!img) return;

    activeTrigger = btn;
    var w = Number(img.getAttribute("width")) || img.naturalWidth || 800;
    var h = Number(img.getAttribute("height")) || img.naturalHeight || 600;
    dialogImg.style.setProperty("--full-width", w + "px");
    dialogImg.style.setProperty("--full-ratio", w + " / " + h);
    dialogImg.src = img.currentSrc || img.src;
    dialogImg.alt = img.alt;
    dialog.showModal();
  });

  dialog.addEventListener("click", function () {
    dialog.close();
  });

  dialog.addEventListener("close", function () {
    dialogImg.removeAttribute("src");
    if (activeTrigger) {
      activeTrigger.focus();
      activeTrigger = null;
    }
  });
})();
