/* Pondwell Carbon lightbox (portfolio/pondwell.html). Matches the Photography tab dialog behavior. */
(function () {
  var flipCard = document.getElementById("pw-flip-card");
  if (flipCard) {
    function flip() {
      var flipped = flipCard.classList.toggle("is-flipped");
      flipCard.setAttribute("aria-pressed", flipped ? "true" : "false");
    }
    flipCard.addEventListener("click", flip);
    flipCard.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        flip();
      }
    });
  }

  var grid = document.getElementById("pondwell-grid");
  var dialog = document.getElementById("pondwell-dialog");
  if (!grid || !dialog) return;

  var dialogBody = dialog.querySelector(".pondwell-dialog-body");
  var cards = Array.prototype.slice.call(grid.querySelectorAll(".pondwell-card"));
  var preview = grid.querySelector("#ocean-carbon video");
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var views = {
    "ocean-carbon": document.getElementById("pondwell-dialog-ocean-carbon"),
    diatom: document.getElementById("pondwell-dialog-diatom"),
    poster: document.getElementById("pondwell-dialog-poster"),
    "fixed-carbon": document.getElementById("pondwell-dialog-fixed-carbon"),
    pond: document.getElementById("pondwell-dialog-pond"),
    reforestation: document.getElementById("pondwell-dialog-reforestation"),
    agriculture: document.getElementById("pondwell-dialog-agriculture")
  };
  var activeIndex = -1;

  var playback = views["ocean-carbon"];
  var player = playback.querySelector("video");

  function syncPlayButton() {
    playback.classList.toggle("is-playing", !player.paused);
    playback.setAttribute("aria-label", player.paused ? "Play animation" : "Pause animation");
  }
  player.addEventListener("playing", syncPlayButton);
  player.addEventListener("pause", syncPlayButton);
  playback.addEventListener("click", function () {
    if (player.paused) player.play().catch(syncPlayButton);
    else player.pause();
  });

  function updatePlayback() {
    var active = dialog.open ? (playback.hidden ? null : player) : preview;
    [preview, player].forEach(function (video) {
      if (video !== active || reducedMotion.matches) {
        video.pause();
        if (video.currentTime) video.currentTime = 0;
      } else {
        // Keep the poster and play button available when autoplay is blocked.
        video.play().catch(syncPlayButton);
      }
    });
  }
  reducedMotion.addEventListener("change", updatePlayback);
  updatePlayback();

  function clearPressed() {
    cards.forEach(function (card) {
      card.setAttribute("aria-pressed", "false");
    });
  }

  function showCard(index) {
    var card = cards[index];
    if (!card) return;
    var key = card.getAttribute("data-pondwell-view");
    var fullWidth = Number(card.getAttribute("data-pondwell-width")) || 806;
    var fullHeight = Number(card.getAttribute("data-pondwell-height")) || 1024;
    if (dialogBody) {
      dialogBody.style.setProperty("--dialog-width", fullWidth + "px");
      dialogBody.style.setProperty("--dialog-ratio", String(fullWidth / fullHeight));
    }
    Object.keys(views).forEach(function (name) {
      if (views[name]) views[name].hidden = name !== key;
    });
    dialog.setAttribute("aria-label", card.getAttribute("data-pondwell-label") || "Pondwell Carbon visual");
    clearPressed();
    card.setAttribute("aria-pressed", "true");
    activeIndex = index;
    if (!dialog.open) dialog.showModal();
    updatePlayback();
  }

  cards.forEach(function (card, index) {
    card.setAttribute("aria-pressed", "false");
    card.addEventListener("click", function () {
      showCard(index);
    });
  });

  dialog.addEventListener("click", function (event) {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener("keydown", function (event) {
    if (cards.length < 2) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      showCard((activeIndex + 1) % cards.length);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      showCard((activeIndex - 1 + cards.length) % cards.length);
    }
  });

  dialog.addEventListener("close", function () {
    if (dialog.open) return;
    activeIndex = -1;
    clearPressed();
    Object.keys(views).forEach(function (name) {
      if (views[name]) views[name].hidden = true;
    });
    updatePlayback();
  });
})();
