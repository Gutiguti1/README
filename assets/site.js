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

  var grid = document.getElementById("photo-grid");
  var dialog = document.getElementById("photo-dialog");
  if (!grid || !dialog) return;
  var dialogImg = document.getElementById("photo-dialog-img");
  var dialogCaption = document.getElementById("photo-dialog-caption");
  var closeDialog = document.getElementById("photo-dialog-close");

  function clearPressed() {
    grid.querySelectorAll(".photo-card").forEach(function (item) {
      item.setAttribute("aria-pressed", "false");
    });
  }

  function openPhoto(card) {
    var img = card.querySelector("img");
    var caption = card.getAttribute("data-caption") || "";
    dialogImg.src = img.getAttribute("src");
    dialogImg.alt = caption || img.getAttribute("alt") || "";
    dialogCaption.textContent = caption;
    clearPressed();
    card.setAttribute("aria-pressed", "true");
    if (!dialog.open) dialog.showModal();
  }

  grid.querySelectorAll(".photo-card").forEach(function (card) {
    card.setAttribute("aria-pressed", "false");
    card.addEventListener("click", function () {
      openPhoto(card);
    });
  });

  closeDialog.addEventListener("click", function () {
    dialog.close();
  });

  dialog.addEventListener("click", function (event) {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener("close", clearPressed);

  var filterButtons = document.querySelectorAll(".photo-filters [data-filter]");

  function applyFilter(name) {
    if (!name) grid.removeAttribute("data-filter");
    grid.querySelectorAll(".photo-card").forEach(function (card) {
      card.hidden = !name || card.getAttribute("data-group") !== name;
    });
    if (name) grid.setAttribute("data-filter", name);
  }

  applyFilter("");

  filterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      var name = button.getAttribute("data-filter");
      var wasActive = button.getAttribute("aria-pressed") === "true";
      filterButtons.forEach(function (item) {
        item.setAttribute("aria-pressed", "false");
      });
      if (wasActive) {
        applyFilter("");
        return;
      }
      button.setAttribute("aria-pressed", "true");
      applyFilter(name);
    });
  });
})();

(function () {
  var buttons = document.querySelectorAll(".h-logo-btn");
  var box = document.getElementById("role-detail");
  if (!buttons.length || !box) return;
  var panels = {};
  box.querySelectorAll("[data-role]").forEach(function (panel) {
    panels[panel.getAttribute("data-role")] = panel;
  });

  function closeAll() {
    buttons.forEach(function (btn) {
      btn.setAttribute("aria-expanded", "false");
    });
    Object.keys(panels).forEach(function (key) {
      panels[key].hidden = true;
    });
    box.hidden = true;
  }

  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var id = btn.getAttribute("data-role");
      var wasOpen = btn.getAttribute("aria-expanded") === "true";
      closeAll();
      if (wasOpen || !panels[id]) return;
      btn.setAttribute("aria-expanded", "true");
      panels[id].hidden = false;
      box.hidden = false;
    });
  });
})();
