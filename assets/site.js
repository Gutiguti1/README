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
  var closeDialog = document.getElementById("photo-dialog-close");

  function clearPressed() {
    grid.querySelectorAll(".photo-card").forEach(function (item) {
      item.setAttribute("aria-pressed", "false");
    });
  }

  function openPhoto(card) {
    var img = card.querySelector("img");
    dialogImg.src = img.getAttribute("src");
    dialogImg.alt = img.getAttribute("alt") || "";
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
  var deck = document.getElementById("role-deck");
  if (!deck) return;
  var pages = Array.prototype.slice.call(deck.querySelectorAll(".role-page"));
  var prev = document.getElementById("role-prev");
  var next = document.getElementById("role-next");
  var count = document.getElementById("role-count");
  var entries = Array.prototype.slice.call(document.querySelectorAll(".h-entry"));
  var index = 0;

  function show(nextIndex) {
    index = nextIndex;
    pages.forEach(function (page, i) {
      page.hidden = i !== index;
    });
    var role = pages[index].getAttribute("data-role");
    entries.forEach(function (entry) {
      var on = entry.getAttribute("data-role") === role;
      entry.classList.toggle("is-current", on);
      entry.classList.toggle("is-dim", !on);
    });
    count.textContent = (index + 1) + " of " + pages.length;
    prev.disabled = index === 0;
    next.disabled = index === pages.length - 1;
  }

  prev.addEventListener("click", function () {
    if (index > 0) show(index - 1);
  });
  next.addEventListener("click", function () {
    if (index < pages.length - 1) show(index + 1);
  });
  show(0);
})();
