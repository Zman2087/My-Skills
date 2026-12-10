// Docs site: search (⌘K / Ctrl+K / "/"), mobile menu, tabs, code copy buttons, "Copy page" and the "On this page"
// scroll-spy. No dependencies and no inline scripts, so the site works under a CSP that allows scripts from its own origin only. Everything
// works without it: tabs show all panels, the menu links are in the page, and "View as Markdown" is a plain link.
(function () {
  "use strict";
  var body = document.body;
  var root = body.getAttribute("data-root") || "";

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.className = "sr";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy") ? resolve() : reject(new Error("copy failed")); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }
  function flash(btn, ok, idle) {
    btn.textContent = ok ? "Copied" : "Couldn't copy";
    btn.classList.toggle("done", ok);
    setTimeout(function () { btn.textContent = idle; btn.classList.remove("done"); }, 1600);
  }

  // ---- Code blocks: copy buttons ----
  document.querySelectorAll(".code").forEach(function (block) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "copy-code";
    btn.textContent = "Copy";
    btn.setAttribute("aria-label", "Copy code");
    btn.addEventListener("click", function () {
      var code = block.querySelector("code");
      copyText(code ? code.textContent : "").then(function () { flash(btn, true, "Copy"); }, function () { flash(btn, false, "Copy"); });
    });
    block.appendChild(btn);
  });

  // ---- Copy page (the page's Markdown) ----
  var copyPage = document.querySelector(".copy-page");
  if (copyPage) {
    copyPage.addEventListener("click", function () {
      fetch(body.getAttribute("data-md"), { credentials: "same-origin" })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then(copyText)
        .then(function () { flash(copyPage, true, "Copy page"); }, function () { flash(copyPage, false, "Copy page"); });
    });
  }

  // ---- Tabs: same-named tabs switch together, remembered for next time ----
  var TAB_KEY = "docs.tab";
  function selectTab(name, save) {
    document.querySelectorAll(".tabs").forEach(function (group) {
      var buttons = group.querySelectorAll('[role="tab"]');
      var has = Array.prototype.some.call(buttons, function (b) { return b.getAttribute("data-tab") === name; });
      if (!has) return;
      buttons.forEach(function (b) {
        var on = b.getAttribute("data-tab") === name;
        b.setAttribute("aria-selected", on ? "true" : "false");
        b.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(b.getAttribute("aria-controls"));
        if (panel) panel.hidden = !on;
      });
    });
    if (save) { try { localStorage.setItem(TAB_KEY, name); } catch (e) { /* storage blocked: fine */ } }
  }
  document.querySelectorAll(".tabs").forEach(function (group) {
    group.classList.add("ready");
    var buttons = Array.prototype.slice.call(group.querySelectorAll('[role="tab"]'));
    buttons.forEach(function (b, i) {
      var panel = document.getElementById(b.getAttribute("aria-controls"));
      if (panel && i > 0) panel.hidden = true;
      b.addEventListener("click", function () { selectTab(b.getAttribute("data-tab"), true); });
      b.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var next = buttons[(i + d + buttons.length) % buttons.length];
        selectTab(next.getAttribute("data-tab"), true);
        next.focus();
      });
    });
  });
  try { var saved = localStorage.getItem(TAB_KEY); if (saved) selectTab(saved, false); } catch (e) { /* ignore */ }

  // ---- Mobile menu ----
  var menuBtn = document.querySelector(".menu-btn");
  var sidebar = document.getElementById("sidebar");
  var scrim = document.querySelector(".scrim");
  function setMenu(open) {
    if (!menuBtn || !sidebar) return;
    sidebar.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (scrim) scrim.hidden = !open;
    if (open) { var cur = sidebar.querySelector('[aria-current="page"]') || sidebar.querySelector("a"); if (cur) cur.focus(); }
  }
  if (menuBtn) menuBtn.addEventListener("click", function () { setMenu(!sidebar.classList.contains("open")); });
  if (scrim) scrim.addEventListener("click", function () { setMenu(false); });
  var current = sidebar && sidebar.querySelector('[aria-current="page"]');
  if (current && current.scrollIntoView && window.innerWidth > 860) {
    var top = current.offsetTop - sidebar.clientHeight / 2;
    if (top > 0) sidebar.scrollTop = top;
  }

  // ---- On this page: scroll-spy ----
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll(".toc a"));
  if (tocLinks.length && "IntersectionObserver" in window) {
    var heads = tocLinks.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); }).filter(Boolean);
    var visible = new Set();
    var activate = function () {
      var first = null;
      for (var i = 0; i < heads.length; i += 1) if (visible.has(heads[i])) { first = heads[i]; break; }
      if (!first) {
        // Between headings: the last one above the viewport.
        for (var j = heads.length - 1; j >= 0; j -= 1) if (heads[j].getBoundingClientRect().top < 120) { first = heads[j]; break; }
      }
      tocLinks.forEach(function (a) { a.classList.toggle("active", !!first && a.getAttribute("href") === "#" + first.id); });
    };
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) visible.add(e.target); else visible.delete(e.target); });
      activate();
    }, { rootMargin: "-64px 0px -60% 0px" });
    heads.forEach(function (h) { io.observe(h); });
    activate();
  }

  // ---- Search ----
  var pages = window.DOCS_INDEX || [];
  var dialog = null, input = null, list = null, results = [], sel = 0, lastFocus = null;
  function href(slug) { return root + (slug === "index" ? "" : slug + "/"); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function mark(text, words) {
    var out = esc(text);
    words.forEach(function (w) { if (w.length > 1) out = out.replace(new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>"); });
    return out;
  }
  function snippet(p, words) {
    var x = p.x, lx = x.toLowerCase(), at = -1;
    for (var i = 0; i < words.length && at < 0; i += 1) at = lx.indexOf(words[i]);
    if (at < 0) return p.d;
    var start = Math.max(0, at - 40);
    return (start ? "…" : "") + x.slice(start, start + 140);
  }
  function search(q) {
    var words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return pages.slice(0, 8).map(function (p) { return { p: p, text: p.d }; });
    var scored = [];
    pages.forEach(function (p) {
      var t = p.t.toLowerCase(), d = p.d.toLowerCase(), h = p.h.join(" ").toLowerCase(), x = p.x.toLowerCase(), g = p.g.toLowerCase();
      var score = 0;
      for (var i = 0; i < words.length; i += 1) {
        var w = words[i], s = 0;
        if (t.indexOf(w) >= 0) s += t.indexOf(w) === 0 ? 12 : 8;
        if (h.indexOf(w) >= 0) s += 4;
        if (d.indexOf(w) >= 0) s += 3;
        if (g.indexOf(w) >= 0) s += 2;
        if (x.indexOf(w) >= 0) s += 1;
        if (!s) return;
        score += s;
      }
      scored.push({ p: p, score: score, text: snippet(p, words) });
    });
    return scored.sort(function (a, b) { return b.score - a.score; }).slice(0, 12);
  }
  function render() {
    var q = input.value.trim();
    results = search(q);
    sel = 0;
    var words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!results.length) { list.innerHTML = '<li class="search-empty">No pages match “' + esc(q) + '”.</li>'; return; }
    list.innerHTML = results.map(function (r, i) {
      return '<li role="option" id="sr-' + i + '" aria-selected="' + (i === 0) + '"><a href="' + href(r.p.s) + '"><span class="r-group">' + esc(r.p.g) + '</span><span class="r-title">' + mark(r.p.t, words) + '</span><span class="r-text">' + mark(r.text, words) + "</span></a></li>";
    }).join("");
    input.setAttribute("aria-activedescendant", "sr-0");
  }
  function move(d) {
    if (!results.length) return;
    sel = (sel + d + results.length) % results.length;
    list.querySelectorAll("li").forEach(function (li, i) { li.setAttribute("aria-selected", i === sel ? "true" : "false"); });
    var li = document.getElementById("sr-" + sel);
    if (li) { li.scrollIntoView({ block: "nearest" }); input.setAttribute("aria-activedescendant", li.id); }
  }
  function build() {
    dialog = document.createElement("div");
    dialog.className = "search";
    dialog.hidden = true;
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", "Search the docs");
    dialog.innerHTML = '<div class="search-box"><label class="search-field"><span class="search-icon" aria-hidden="true"></span><span class="sr">Search the docs</span><input type="search" placeholder="Search the docs…" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="search-results"></label><ul class="search-results" id="search-results" role="listbox"></ul><div class="search-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> to move</span><span><kbd>↵</kbd> to open</span><span><kbd>esc</kbd> to close</span></div></div>';
    document.body.appendChild(dialog);
    input = dialog.querySelector("input");
    list = dialog.querySelector(".search-results");
    input.addEventListener("input", render);
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter" && results[sel]) { e.preventDefault(); location.href = href(results[sel].p.s); }
    });
    dialog.addEventListener("click", function (e) { if (e.target === dialog) closeSearch(); });
    dialog.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); closeSearch(); }
      if (e.key === "Tab") { e.preventDefault(); input.focus(); }
    });
  }
  function openSearch() {
    if (!dialog) build();
    lastFocus = document.activeElement;
    dialog.hidden = false;
    document.documentElement.classList.add("searching");
    input.value = "";
    render();
    input.focus();
  }
  function closeSearch() {
    if (!dialog) return;
    dialog.hidden = true;
    document.documentElement.classList.remove("searching");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  var searchBtn = document.querySelector(".search-btn");
  if (searchBtn) {
    if (!/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) { var k = searchBtn.querySelector("kbd"); if (k) k.textContent = "Ctrl K"; }
    searchBtn.addEventListener("click", openSearch);
  }
  document.addEventListener("keydown", function (e) {
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); dialog && !dialog.hidden ? closeSearch() : openSearch(); }
    else if (e.key === "/" && !typing && (!dialog || dialog.hidden)) { e.preventDefault(); openSearch(); }
    else if (e.key === "Escape" && sidebar && sidebar.classList.contains("open")) setMenu(false);
  });
})();
