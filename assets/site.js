(function () {
  var live = document.getElementById("ig-live");
  if (live) {
    var fallback = "Live follower and like counts appear once the Instagram token is connected.";

    function showFallback() {
      live.replaceChildren();
      var note = document.createElement("p");
      note.id = "ig-hint";
      note.textContent = fallback;
      live.appendChild(note);
    }

    function asCount(value) {
      return typeof value === "number" && isFinite(value) ? value : null;
    }

    function formatCount(value) {
      return value.toLocaleString("en-US");
    }

    function showCounts(data) {
      var followers = asCount(data && data.followers);
      var posts = Array.isArray(data && data.posts) ? data.posts.filter(function (post) {
        return post && asCount(post.like_count) !== null;
      }) : [];
      if (followers === null || posts.length === 0) {
        showFallback();
        return;
      }

      live.replaceChildren();
      var summary = document.createElement("p");
      summary.className = "ig-followers";
      var strong = document.createElement("strong");
      strong.textContent = formatCount(followers);
      summary.appendChild(strong);
      summary.appendChild(document.createTextNode(followers === 1 ? " follower" : " followers"));
      live.appendChild(summary);

      var list = document.createElement("ul");
      list.className = "ig-likes";
      posts.forEach(function (post) {
        var item = document.createElement("li");
        var likes = asCount(post.like_count);
        var label = formatCount(likes) + (likes === 1 ? " like" : " likes");
        var href = typeof post.permalink === "string" ? post.permalink : "";
        var allowed = false;
        try {
          var url = new URL(href);
          allowed = url.protocol === "https:" && url.hostname.replace(/^www\./, "") === "instagram.com";
        } catch (err) {
          allowed = false;
        }
        if (allowed) {
          var link = document.createElement("a");
          link.href = href;
          link.textContent = label;
          item.appendChild(link);
        } else {
          item.textContent = label;
        }
        list.appendChild(item);
      });
      live.appendChild(list);
    }

    fetch("/README/instagram.json", { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("missing");
        return response.json();
      })
      .then(showCounts)
      .catch(showFallback);
  }

  var strip = document.getElementById("filmstrip");
  var panel = document.getElementById("photo-panel");
  if (!strip || !panel) return;
  var panelTitle = document.getElementById("photo-panel-title");
  var panelCopy = document.getElementById("photo-panel-copy");
  var closePanel = document.getElementById("photo-panel-close");
  var dragging = false;
  var moved = false;
  var suppressClick = false;
  var origin = null;
  var startX = 0;
  var startScroll = 0;

  function openPanel(frame) {
    var caption = frame.getAttribute("data-caption") || "";
    panelTitle.textContent = caption;
    panelCopy.textContent = caption;
    panel.hidden = false;
    strip.querySelectorAll(".film-frame").forEach(function (item) {
      item.setAttribute("aria-pressed", item === frame ? "true" : "false");
    });
  }

  strip.querySelectorAll(".film-frame").forEach(function (frame) {
    frame.setAttribute("aria-pressed", "false");
    frame.addEventListener("click", function () {
      if (suppressClick) return;
      openPanel(frame);
    });
  });

  strip.addEventListener("pointerdown", function (event) {
    if (event.button !== undefined && event.button !== 0) return;
    suppressClick = false;
    var frame = event.target.closest(".film-frame");
    dragging = true;
    moved = false;
    origin = frame && strip.contains(frame) ? frame : null;
    startX = event.clientX;
    startScroll = strip.scrollLeft;
    strip.classList.add("is-dragging");
    strip.setPointerCapture(event.pointerId);
  });

  strip.addEventListener("pointermove", function (event) {
    if (!dragging) return;
    var dx = event.clientX - startX;
    if (Math.abs(dx) > 6) moved = true;
    strip.scrollLeft = startScroll - dx;
  });

  function endDrag() {
    if (!dragging) return;
    var frame = origin;
    var wasDrag = moved;
    dragging = false;
    origin = null;
    strip.classList.remove("is-dragging");
    if (wasDrag) suppressClick = true;
    else if (frame) openPanel(frame);
  }

  strip.addEventListener("pointerup", endDrag);
  strip.addEventListener("pointercancel", endDrag);

  strip.addEventListener("click", function (event) {
    if (!suppressClick) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  closePanel.addEventListener("click", function () {
    panel.hidden = true;
    strip.querySelectorAll(".film-frame").forEach(function (item) {
      item.setAttribute("aria-pressed", "false");
    });
  });
})();
