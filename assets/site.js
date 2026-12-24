(function () {
  var live = document.getElementById("ig-live");
  if (live) {
    var fallback = "Live follower and like counts appear once the Instagram token is connected.";

    function showFallback() {
      live.replaceChildren();
      var note = document.createElement("p");
      note.id = "ig-hint";
      note.className = "is-regular";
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

    fetch(new URL("../instagram.json", document.currentScript.src).href, { cache: "no-store" })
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
  var dialogWebp = document.getElementById("photo-dialog-webp");

  function clearPressed() {
    grid.querySelectorAll(".photo-card").forEach(function (item) {
      item.setAttribute("aria-pressed", "false");
    });
  }

  function openPhoto(card) {
    var img = card.querySelector("img");
    var fullWidth = Number(card.getAttribute("data-full-width"));
    var fullHeight = Number(card.getAttribute("data-full-height"));
    dialogImg.style.setProperty("--full-width", fullWidth + "px");
    dialogImg.style.setProperty("--full-ratio", fullWidth / fullHeight);
    dialogImg.style.backgroundImage = 'url("' + (img.currentSrc || img.src) + '")';
    // data-full names the JPEG; the WebP of the same photo sits beside it.
    var full = card.getAttribute("data-full");
    dialogWebp.srcset = full.replace(/\.jpg$/, ".webp");
    dialogImg.src = full;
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

  dialog.addEventListener("click", function (event) {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener("close", function () {
    // The close event arrives late, so another photo may already be open.
    if (dialog.open) return;
    clearPressed();
    // Otherwise the next photo opens showing this one until its own file arrives.
    dialogWebp.removeAttribute("srcset");
    dialogImg.removeAttribute("src");
    dialogImg.style.backgroundImage = "";
  });
})();
