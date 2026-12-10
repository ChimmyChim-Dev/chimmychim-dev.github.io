/* =========================================================================
   ChimmyChim — feed, filtering, article routing
   Content lives in /data/posts.js — this file normally does not need edits.
   ========================================================================= */

(function () {
  "use strict";

  var POSTS = Array.isArray(window.POSTS) ? window.POSTS : [];
  var FALLBACK_IMAGE = "assets/posts/placeholder.svg";

  var feedView = document.getElementById("news");
  var postView = document.getElementById("post-view");
  var feed = document.getElementById("feed");
  var feedCount = document.getElementById("feed-count");
  var feedEmpty = document.getElementById("feed-empty");
  var filterButtons = Array.prototype.slice.call(document.querySelectorAll(".filter"));
  var yearEl = document.getElementById("year");

  var activeFilter = "all";
  var byId = {};
  var posts = [];
  var lastFeedScroll = 0;

  var dateFormatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });

  var icons = {
    video:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    news:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14"/></svg>',
    arrow:
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M5 4h7v7"/></svg>',
    back:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    external:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>',
    copy:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l2-2a5 5 0 0 0-7.07-7.07l-1 1"/><path d="M14 11a5 5 0 0 0-7.07 0l-2 2a5 5 0 0 0 7.07 7.07l1-1"/></svg>',
  };

  /* ---------- Helpers ---------- */

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[char];
    });
  }

  function safeImageUrl(value) {
    var url = String(value == null ? "" : value).trim();
    if (!url) return FALLBACK_IMAGE;
    if (/^[a-z][a-z0-9+.-]*:/i.test(url) && !/^https?:/i.test(url)) {
      return FALLBACK_IMAGE;
    }
    return url;
  }

  function safeLinkUrl(value) {
    var url = String(value == null ? "" : value).trim();
    if (/^(https?:|mailto:)/i.test(url)) return url;
    if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return "";
    if (/^(\/|\.{1,2}\/|#)/.test(url)) return url;
    return "";
  }

  function isExternal(url) {
    return /^https?:/i.test(url);
  }

  function parseDate(value) {
    if (!value) return null;
    var date = new Date(String(value) + "T12:00:00");
    return isNaN(date.getTime()) ? null : date;
  }

  function formatDate(value) {
    var date = parseDate(value);
    return date ? dateFormatter.format(date).toUpperCase() : "";
  }

  function readingTime(content) {
    var words = String(content || "")
      .replace(/[#>*[\]()`_-]/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    if (!words) return "";
    return Math.max(1, Math.round(words / 220)) + " min read";
  }

  function typeIcon(type) {
    return type === "video" ? icons.video : icons.news;
  }

  function typeLabel(type) {
    return type === "video" ? "Video" : "News";
  }

  function youtubeId(value) {
    var id = String(value == null ? "" : value).trim();
    return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : "";
  }

  /* ---------- Markdown-lite ---------- */

  function inlineMarkdown(text) {
    var source = String(text == null ? "" : text);
    var out = "";
    var last = 0;
    var linkPattern = /\[([^\]]+)\]\(([^)\s]+)\)/g;
    var match;

    while ((match = linkPattern.exec(source)) !== null) {
      out += escapeHTML(source.slice(last, match.index));
      var label = escapeHTML(match[1]);
      var href = safeLinkUrl(match[2]);
      out += href
        ? '<a href="' +
          escapeHTML(href) +
          '"' +
          (isExternal(href) ? ' target="_blank" rel="noopener"' : "") +
          ">" +
          label +
          "</a>"
        : label;
      last = linkPattern.lastIndex;
    }

    out += escapeHTML(source.slice(last));
    return out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }

  function renderContent(text) {
    var lines = String(text == null ? "" : text).replace(/\r\n?/g, "\n").split("\n");
    var blocks = [];
    var paragraph = [];
    var list = null;

    function flushParagraph() {
      if (!paragraph.length) return;
      blocks.push("<p>" + inlineMarkdown(paragraph.join(" ")) + "</p>");
      paragraph = [];
    }

    function flushList() {
      if (!list) return;
      blocks.push(
        "<" +
          list.type +
          ">" +
          list.items
            .map(function (item) {
              return "<li>" + inlineMarkdown(item) + "</li>";
            })
            .join("") +
          "</" +
          list.type +
          ">"
      );
      list = null;
    }

    function flushAll() {
      flushParagraph();
      flushList();
    }

    lines.forEach(function (rawLine) {
      var line = rawLine.trim();

      if (!line) {
        flushAll();
        return;
      }

      if (/^###\s+/.test(line)) {
        flushAll();
        blocks.push("<h3>" + inlineMarkdown(line.replace(/^###\s+/, "")) + "</h3>");
        return;
      }

      if (/^##?\s+/.test(line)) {
        flushAll();
        blocks.push("<h2>" + inlineMarkdown(line.replace(/^##?\s+/, "")) + "</h2>");
        return;
      }

      if (/^>\s?/.test(line)) {
        flushAll();
        blocks.push(
          "<blockquote>" + inlineMarkdown(line.replace(/^>\s?/, "")) + "</blockquote>"
        );
        return;
      }

      if (/^[-*]\s+/.test(line)) {
        flushParagraph();
        if (!list || list.type !== "ul") {
          flushList();
          list = { type: "ul", items: [] };
        }
        list.items.push(line.replace(/^[-*]\s+/, ""));
        return;
      }

      if (/^\d+\.\s+/.test(line)) {
        flushParagraph();
        if (!list || list.type !== "ol") {
          flushList();
          list = { type: "ol", items: [] };
        }
        list.items.push(line.replace(/^\d+\.\s+/, ""));
        return;
      }

      if (/^(-{3,}|\*{3,})$/.test(line)) {
        flushAll();
        blocks.push("<hr>");
        return;
      }

      flushList();
      paragraph.push(line);
    });

    flushAll();
    return blocks.join("\n");
  }

  /* ---------- Feed ---------- */

  function cardHTML(post, index, featured) {
    var date = formatDate(post.date);
    var tag = escapeHTML(post.tag || typeLabel(post.type));
    var image = escapeHTML(safeImageUrl(post.image));
    var href = "#post/" + encodeURIComponent(post.id);
    var alt = escapeHTML(post.imageAlt || "");

    return (
      '<a class="post-card' +
      (featured ? " post-card--featured" : "") +
      '" href="' +
      href +
      '" data-type="' +
      post.type +
      '" style="--i:' +
      index +
      '">' +
      '<div class="post-media">' +
      '<img src="' +
      image +
      '" alt="' +
      alt +
      '" loading="' +
      (index < 3 ? "eager" : "lazy") +
      '" decoding="async">' +
      '<span class="media-badge">' +
      typeIcon(post.type) +
      typeLabel(post.type) +
      "</span>" +
      (post.type === "video" ? '<span class="post-play" aria-hidden="true"></span>' : "") +
      "</div>" +
      '<div class="post-body">' +
      '<div class="post-meta">' +
      '<span class="post-tag">' +
      tag +
      "</span>" +
      (date
        ? '<span class="meta-dot" aria-hidden="true"></span><time datetime="' +
          escapeHTML(post.date) +
          '">' +
          date +
          "</time>"
        : "") +
      "</div>" +
      '<h2 class="post-title">' +
      escapeHTML(post.title) +
      "</h2>" +
      '<p class="post-excerpt">' +
      escapeHTML(post.excerpt || "") +
      "</p>" +
      '<span class="post-cta">' +
      (post.type === "video" ? "Open video" : "Read update") +
      icons.arrow +
      "</span>" +
      "</div>" +
      "</a>"
    );
  }

  function renderFeed() {
    var visible = posts.filter(function (post) {
      return activeFilter === "all" || post.type === activeFilter;
    });

    var showFeatured = activeFilter === "all" && posts.length > 1;

    feed.innerHTML = visible
      .map(function (post, index) {
        return cardHTML(post, index, showFeatured && index === 0);
      })
      .join("");

    feedEmpty.hidden = visible.length > 0;
    feedCount.textContent =
      visible.length + (visible.length === 1 ? " entry" : " entries");
  }

  /* ---------- Article ---------- */

  function navHTML(post) {
    var index = posts.indexOf(post);
    var newer = index > 0 ? posts[index - 1] : null;
    var older = index > -1 && index < posts.length - 1 ? posts[index + 1] : null;

    if (!newer && !older) return "";

    function link(item, direction, label) {
      return (
        '<a class="post-nav-link post-nav-link--' +
        direction +
        '" href="#post/' +
        encodeURIComponent(item.id) +
        '">' +
        '<span class="post-nav-label">' +
        label +
        "</span>" +
        '<span class="post-nav-title">' +
        escapeHTML(item.title) +
        "</span>" +
        "</a>"
      );
    }

    var items = [];
    if (newer) items.push(link(newer, "prev", "Newer update"));
    if (older) items.push(link(older, "next", "Older update"));

    return (
      '<nav class="post-nav' +
      (items.length === 1 ? " post-nav--single" : "") +
      '" aria-label="More posts">' +
      items.join("") +
      "</nav>"
    );
  }

  function articleHTML(post) {
    var date = formatDate(post.date);
    var read = readingTime(post.content);
    var image = escapeHTML(safeImageUrl(post.image));
    var alt = escapeHTML(post.imageAlt || "");
    var embedId = youtubeId(post.youtubeId);
    var link = safeLinkUrl(post.link);
    var linkLabel = escapeHTML(
      post.linkLabel || (post.type === "video" ? "Watch on YouTube" : "Open link")
    );
    var contentHTML = renderContent(post.content || "");

    var metaParts = ['<span class="type-badge">' + typeIcon(post.type) + typeLabel(post.type) + "</span>"];
    if (post.tag) {
      metaParts.push('<span class="article-tag">' + escapeHTML(post.tag) + "</span>");
    }
    if (date) {
      metaParts.push(
        '<span class="meta-sep" aria-hidden="true">/</span><time datetime="' +
          escapeHTML(post.date) +
          '">' +
          date +
          "</time>"
      );
    }
    if (read) {
      metaParts.push(
        '<span class="meta-sep" aria-hidden="true">/</span><span class="meta-read">' +
          read +
          "</span>"
      );
    }

    var actions = [];
    if (link) {
      actions.push(
        '<a class="btn btn-primary" href="' +
          escapeHTML(link) +
          '"' +
          (isExternal(link) ? ' target="_blank" rel="noopener"' : "") +
          ">" +
          (post.type === "video" ? icons.video : icons.external) +
          "<span>" +
          linkLabel +
          "</span></a>"
      );
    }
    actions.push(
      '<button type="button" class="btn btn-ghost" data-copy-link>' +
        icons.copy +
        "<span>Copy link</span></button>"
    );

    var embed = embedId
      ? '<div class="article-embed"><iframe src="https://www.youtube-nocookie.com/embed/' +
        encodeURIComponent(embedId) +
        '" title="' +
        escapeHTML(post.title) +
        '" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>'
      : "";

    return (
      '<div class="article">' +
      '<div class="article-top">' +
      '<a class="back-link" href="#news">' +
      icons.back +
      "Back to feed</a>" +
      '<div class="article-meta">' +
      metaParts.join("") +
      "</div>" +
      "</div>" +
      '<h1 class="article-title" tabindex="-1">' +
      escapeHTML(post.title) +
      "</h1>" +
      (post.excerpt
        ? '<p class="article-excerpt">' + escapeHTML(post.excerpt) + "</p>"
        : "") +
      '<div class="article-hero"><img src="' +
      image +
      '" alt="' +
      alt +
      '" fetchpriority="high" decoding="async"></div>' +
      embed +
      '<div class="article-content">' +
      (contentHTML || "<p>" + escapeHTML(post.excerpt || "") + "</p>") +
      "</div>" +
      '<div class="article-actions">' +
      actions.join("") +
      "</div>" +
      navHTML(post) +
      "</div>"
    );
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () {
          return true;
        },
        function () {
          return legacyCopy(text);
        }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    var field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.top = "-1000px";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (error) {
      ok = false;
    }
    document.body.removeChild(field);
    return ok;
  }

  function bindArticle(post) {
    var button = postView.querySelector("[data-copy-link]");
    if (!button) return;

    button.addEventListener("click", function () {
      var url =
        window.location.href.split("#")[0] +
        "#post/" +
        encodeURIComponent(post.id);

      copyText(url).then(function (ok) {
        var label = button.querySelector("span");
        button.classList.toggle("is-copied", ok);
        if (label) label.textContent = ok ? "Link copied" : "Copy failed";
        window.setTimeout(function () {
          button.classList.remove("is-copied");
          if (label) label.textContent = "Copy link";
        }, 2200);
      });
    });
  }

  /* ---------- Routing ---------- */

  function showFeed() {
    postView.hidden = true;
    postView.innerHTML = "";
    feedView.hidden = false;
    document.title = "ChimmyChim — Game Development";

    if (lastFeedScroll > 0) {
      var restoreTo = lastFeedScroll;
      lastFeedScroll = 0;
      window.requestAnimationFrame(function () {
        window.scrollTo(0, restoreTo);
      });
    }
  }

  function showPost(post) {
    if (!feedView.hidden) lastFeedScroll = window.scrollY;
    feedView.hidden = true;
    postView.hidden = false;
    postView.innerHTML = articleHTML(post);
    document.title = post.title + " — ChimmyChim";
    bindArticle(post);
    window.scrollTo({ top: 0, behavior: "auto" });

    var heading = postView.querySelector(".article-title");
    if (heading) heading.focus({ preventScroll: true });
  }

  function route() {
    var match = window.location.hash.match(/^#post\/([^/?#]+)\/?$/);

    if (match) {
      var id = match[1];
      try {
        id = decodeURIComponent(match[1]);
      } catch (error) {
        id = match[1];
      }

      if (Object.prototype.hasOwnProperty.call(byId, id)) {
        showPost(byId[id]);
        return;
      }

      window.history.replaceState(null, "", "#news");
    }

    showFeed();
  }

  /* ---------- Sidebar glitch ---------- */

  function initSidebarGlitches() {
    var targets = Array.prototype.slice.call(
      document.querySelectorAll(".platform, .game-teaser")
    );
    var motionQuery =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");

    if (!targets.length || (motionQuery && motionQuery.matches)) return;

    var queue = [];

    function shuffled() {
      var order = targets.slice();

      for (var i = order.length - 1; i > 0; i -= 1) {
        var j = Math.floor(Math.random() * (i + 1));
        var swap = order[i];
        order[i] = order[j];
        order[j] = swap;
      }

      return order;
    }

    function nextTarget() {
      if (!queue.length) queue = shuffled();
      return queue.pop();
    }

    function startBurst(target) {
      var duration = 340 + Math.random() * 220;
      var strength = 0.65 + Math.random() * 0.5;

      target.style.setProperty("--glitch-duration", Math.round(duration) + "ms");
      target.style.setProperty("--glitch-strength", strength.toFixed(2));
      target.classList.add("is-glitching");

      return duration;
    }

    function glitch(target) {
      var duration = startBurst(target);

      window.setTimeout(function () {
        target.classList.remove("is-glitching");

        /* Occasionally double up for a less predictable rhythm. */
        if (Math.random() < 0.12) {
          window.setTimeout(function () {
            var second = startBurst(target);

            window.setTimeout(function () {
              target.classList.remove("is-glitching");
            }, second + 60);
          }, 140 + Math.random() * 160);
        }
      }, duration + 60);
    }

    function tick() {
      if (!document.hidden && !(motionQuery && motionQuery.matches)) {
        glitch(nextTarget());
      }

      window.setTimeout(tick, 3500 + Math.random() * 3500);
    }

    window.setTimeout(tick, 2000 + Math.random() * 2000);
  }

  /* ---------- Boot ---------- */

  function boot() {
    posts = POSTS.filter(function (post) {
      return post && typeof post === "object" && post.id && post.title;
    })
      .map(function (post) {
        return Object.assign({}, post, {
          id: String(post.id),
          type: post.type === "video" ? "video" : "news",
          title: String(post.title),
          date: String(post.date || ""),
        });
      })
      .sort(function (a, b) {
        var aTime = parseDate(a.date) ? parseDate(a.date).getTime() : 0;
        var bTime = parseDate(b.date) ? parseDate(b.date).getTime() : 0;
        return bTime - aTime;
      });

    posts.forEach(function (post) {
      byId[post.id] = post;
    });

    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    filterButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        var filter = button.getAttribute("data-filter");
        if (filter !== "all" && filter !== "news" && filter !== "video") return;
        activeFilter = filter;

        filterButtons.forEach(function (other) {
          var active = other === button;
          other.classList.toggle("is-active", active);
          other.setAttribute("aria-pressed", active ? "true" : "false");
        });

        renderFeed();
      });
    });

    renderFeed();
    route();
    window.addEventListener("hashchange", route);
    initSidebarGlitches();
  }

  boot();
})();
