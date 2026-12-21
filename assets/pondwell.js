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

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var whale = document.querySelector("#particle-whale video");
  if (whale && !reducedMotion.matches && "IntersectionObserver" in window) {
    // Start once, in view. Native controls take over after that, including pause.
    var observer = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();
      if (whale.paused && whale.currentTime === 0 && !reducedMotion.matches) {
        whale.play().catch(function () { /* Use the native play button. */ });
      }
    });
    observer.observe(whale);
    reducedMotion.addEventListener("change", function () {
      if (reducedMotion.matches) whale.pause();
    });
  }

  var grid = document.getElementById("pondwell-grid");
  var dialog = document.getElementById("pondwell-dialog");
  if (!grid || !dialog) return;

  var dialogBody = dialog.querySelector(".pondwell-dialog-body");
  var cards = Array.prototype.slice.call(grid.querySelectorAll(".pondwell-card"));
  var views = {
    "ocean-carbon": document.getElementById("pondwell-dialog-ocean-carbon"),
    "algae-farm": document.getElementById("pondwell-dialog-algae-farm"),
    diatom: document.getElementById("pondwell-dialog-diatom"),
    poster: document.getElementById("pondwell-dialog-poster"),
    pond: document.getElementById("pondwell-dialog-pond"),
    reforestation: document.getElementById("pondwell-dialog-reforestation"),
    agriculture: document.getElementById("pondwell-dialog-agriculture"),
    "algae-capture": document.getElementById("pondwell-dialog-algae-capture"),
    "algae-billboard": document.getElementById("pondwell-dialog-algae-billboard"),
    "liquid-mark": document.getElementById("pondwell-dialog-liquid-mark"),
    "carbon-credit-webinar": document.getElementById("pondwell-dialog-carbon-credit-webinar")
  };
  var activeIndex = -1;

  var playButtons = Array.prototype.slice.call(dialog.querySelectorAll(".pondwell-playback"));
  var gridVideos = Array.prototype.slice.call(grid.querySelectorAll(".pondwell-card video"));

  function syncPlayButton(button) {
    var video = button.querySelector("video");
    if (!video) return;
    button.classList.toggle("is-playing", !video.paused);
    button.setAttribute("aria-label", video.paused ? "Play animation" : "Pause animation");
  }

  playButtons.forEach(function (button) {
    var video = button.querySelector("video");
    if (!video) return;
    video.addEventListener("playing", function () { syncPlayButton(button); });
    video.addEventListener("pause", function () { syncPlayButton(button); });
    button.addEventListener("click", function () {
      if (video.paused) video.play().catch(function () { syncPlayButton(button); });
      else video.pause();
    });
  });

  function setVideo(video, shouldPlay, onBlocked) {
    if (!video) return;
    if (!shouldPlay || reducedMotion.matches) {
      video.pause();
      if (video.currentTime) video.currentTime = 0;
    } else {
      // Keep the poster and play button available when autoplay is blocked.
      video.play().catch(onBlocked || function () {});
    }
  }

  function updatePlayback() {
    gridVideos.forEach(function (video) {
      setVideo(video, !dialog.open);
    });
    playButtons.forEach(function (button) {
      var video = button.querySelector("video");
      setVideo(video, dialog.open && !button.hidden, function () { syncPlayButton(button); });
      syncPlayButton(button);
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

  document.addEventListener("keydown", function (event) {
    if (!dialog.open || cards.length < 2) return;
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
