(function () {
  var input = document.getElementById("instagram-url");
  var open = document.getElementById("ig-open");
  var hint = document.getElementById("ig-hint");
  if (input && open && hint) {
    function profileUrl(value) {
      try {
        var url = new URL(String(value).trim());
        if (url.protocol !== "https:") return null;
        if (url.username || url.password) return null;
        var host = url.hostname.toLowerCase().replace(/^www\./, "");
        if (host !== "instagram.com") return null;
        var path = url.pathname.replace(/\/+$/, "");
        if (!path || path === "/") return null;
        return url.toString();
      } catch (err) {
        return null;
      }
    }

    function syncInstagram() {
      var next = profileUrl(input.value);
      if (!next) {
        open.removeAttribute("href");
        open.setAttribute("aria-disabled", "true");
        open.tabIndex = -1;
        hint.textContent = input.value.trim()
          ? "Use a full https://www.instagram.com/… address, including your handle. This page does not load Instagram."
          : "Placeholder. No profile is linked. Paste your own URL when you have one. Nothing is saved, and Instagram is not embedded.";
        return;
      }
      open.href = next;
      open.removeAttribute("aria-disabled");
      open.tabIndex = 0;
      hint.textContent = "This link stays in your browser. Nothing is saved on a server, and the page still does not load Instagram. Opens in a new tab.";
    }

    input.addEventListener("input", syncInstagram);
    open.addEventListener("click", function (event) {
      if (open.getAttribute("aria-disabled") === "true" || !open.getAttribute("href")) {
        event.preventDefault();
      }
    });
    syncInstagram();
  }

  var dialog = document.getElementById("viewer");
  if (!dialog || !dialog.showModal) return;
  var stage = document.getElementById("viewer-stage");
  var title = document.getElementById("viewer-title");
  var caption = document.getElementById("viewer-cap");
  document.querySelectorAll("[data-enlarge]").forEach(function (button) {
    button.addEventListener("click", function () {
      var figure = button.closest("figure");
      var svg = figure && figure.querySelector("svg");
      var strong = figure && figure.querySelector("figcaption strong");
      if (!svg || !strong) return;
      stage.replaceChildren(svg.cloneNode(true));
      title.textContent = strong.textContent;
      caption.textContent = "Placeholder frame. Original drawing, not a photograph.";
      if (!dialog.open) dialog.showModal();
    });
  });
  dialog.addEventListener("click", function (event) {
    if (event.target === dialog) dialog.close();
  });
})();
