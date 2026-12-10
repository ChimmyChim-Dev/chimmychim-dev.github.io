/* =========================================================================
   ChimmyChim Site Studio — browser UI
   ========================================================================= */

(function () {
  "use strict";

  var state = {
    data: null,
    page: "home",
    tab: "content",
    viewport: "desktop",
    editingPost: null,
    dirty: false,
    saving: false,
  };

  var els = {
    pageSwitch: document.getElementById("page-switch"),
    viewportSwitch: document.getElementById("viewport-switch"),
    tabs: document.getElementById("studio-tabs"),
    save: document.getElementById("save"),
    openLive: document.getElementById("open-live"),
    preview: document.getElementById("preview"),
    previewUrl: document.getElementById("preview-url"),
    previewCanvas: document.getElementById("preview-canvas"),
    panelScroll: document.querySelector(".studio-panel-scroll"),
    panels: {
      content: document.getElementById("panel-content"),
      theme: document.getElementById("panel-theme"),
      sections: document.getElementById("panel-sections"),
      news: document.getElementById("panel-news"),
      screenshots: document.getElementById("panel-screenshots"),
    },
    toast: document.getElementById("toast"),
  };

  var toastTimer = null;
  var saveResetTimer = null;

  /* ------------------------------------------------------------------ */
  /* Helpers                                                            */
  /* ------------------------------------------------------------------ */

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

  function escapeAttr(value) {
    return escapeHTML(value);
  }

  function pad(number) {
    return number < 10 ? "0" + number : String(number);
  }

  function assetUrl(value) {
    var url = String(value == null ? "" : value);
    if (!url) return "";
    if (/^(https?:|data:|blob:|\/)/i.test(url)) return url;
    return "/" + url.replace(/^\.?\//, "");
  }

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function slugify(value) {
    return String(value == null ? "" : value)
      .toLowerCase()
      .trim()
      .replace(/['"’]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64);
  }

  function uniquePostId(base, ignore) {
    var slug = base || "post";
    var used = (state.data ? state.data.posts : [])
      .filter(function (post) {
        return post !== ignore && post.id;
      })
      .map(function (post) {
        return post.id;
      });

    if (used.indexOf(slug) === -1) return slug;

    var suffix = 2;
    while (used.indexOf(slug + "-" + suffix) !== -1) suffix += 1;
    return slug + "-" + suffix;
  }

  function showToast(message, isError) {
    window.clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.classList.toggle("is-error", !!isError);
    els.toast.classList.add("is-visible");
    toastTimer = window.setTimeout(function () {
      els.toast.classList.remove("is-visible");
    }, 4200);
  }

  function markDirty() {
    state.dirty = true;
    window.clearTimeout(saveResetTimer);
    if (!state.saving) els.save.textContent = "Save changes *";
  }

  function markClean() {
    state.dirty = false;
    els.save.textContent = "Save changes";
  }

  function getPreviewDoc() {
    try {
      return els.preview.contentDocument || null;
    } catch (error) {
      return null;
    }
  }

  function previewMatchesPage() {
    try {
      var path = els.preview.contentWindow.location.pathname;
      if (state.page === "game") return /pixel-pc-builder\.html$/.test(path);
      return !/pixel-pc-builder\.html$/.test(path);
    } catch (error) {
      return false;
    }
  }

  function fieldByKey(key) {
    if (!state.data) return null;
    return (
      state.data.contentFields.find(function (field) {
        return field.key === key;
      }) || null
    );
  }

  function themeValue(page, key) {
    if (!state.data || !state.data.themes[page]) return "";
    return state.data.themes[page][key] || "";
  }

  function validHex(value) {
    return /^#[0-9a-f]{3,8}$/i.test(String(value || "").trim());
  }

  function colourValue(value) {
    return validHex(value) ? value : "#000000";
  }

  /* ------------------------------------------------------------------ */
  /* Preview state                                                      */
  /* ------------------------------------------------------------------ */

  function applyFieldToPreview(field, value) {
    var doc = getPreviewDoc();
    if (!doc || !field) return;

    if (field.type === "url") {
      doc.querySelectorAll('[data-edit-url="' + field.key + '"]').forEach(function (el) {
        el.setAttribute("href", value);
      });
      return;
    }

    doc.querySelectorAll('[data-edit="' + field.key + '"]').forEach(function (el) {
      el.textContent = value;
    });
  }

  function applyAllFields() {
    if (!state.data) return;
    state.data.contentFields
      .filter(function (field) {
        return field.page === state.page;
      })
      .forEach(function (field) {
        applyFieldToPreview(field, state.data.content[field.key] || "");
      });
  }

  function applyPlatforms() {
    if (!state.data || state.page !== "home") return;
    var doc = getPreviewDoc();
    if (!doc) return;

    state.data.platforms.forEach(function (platform) {
      var el = doc.querySelector('[data-platform="' + platform.id + '"]');
      if (!el) return;

      var name = el.querySelector(".platform-name");
      var handle = el.querySelector(".platform-handle");
      if (name) name.textContent = platform.name;
      if (handle) handle.textContent = platform.handle;
      el.setAttribute("href", platform.url);
      el.setAttribute("aria-label", platform.name + " — " + platform.handle);
    });
  }

  function applySections() {
    if (!state.data) return;
    var doc = getPreviewDoc();
    if (!doc) return;

    state.data.sectionDefs
      .filter(function (section) {
        return section.page === state.page;
      })
      .forEach(function (section) {
        var el = doc.querySelector(section.selector);
        if (!el) return;
        if (state.data.sections[section.key] === false) {
          el.setAttribute("data-editor-hidden", "true");
        } else {
          el.removeAttribute("data-editor-hidden");
        }
      });
  }

  function applyTheme() {
    if (!state.data) return;
    var doc = getPreviewDoc();
    if (!doc || !doc.head) return;

    var style = doc.getElementById("studio-preview-theme");
    if (!style) {
      style = doc.createElement("style");
      style.id = "studio-preview-theme";
      doc.head.appendChild(style);
    }

    var values = state.data.themes[state.page] || {};
    var declarations = Object.keys(values)
      .filter(function (key) {
        return validHex(values[key]);
      })
      .map(function (key) {
        return key + ": " + values[key] + ";";
      })
      .join(" ");

    style.textContent = ":root { " + declarations + " }";
  }

  function applyIcon() {
    if (!state.data) return;
    var doc = getPreviewDoc();
    if (!doc) return;

    var icon = state.data.gameIcon;
    if (!icon) return;

    if (state.page === "home") {
      var cardIcon = doc.querySelector(".game-teaser-icon img");
      if (cardIcon) cardIcon.setAttribute("src", icon);
      return;
    }

    doc.querySelectorAll(".game-brand-mark img, .game-footer-brand img").forEach(function (image) {
      image.setAttribute("src", icon);
    });
    var favicon = doc.querySelector('link[rel="icon"]');
    if (favicon) favicon.setAttribute("href", icon);
  }

  function applyPreviewState() {
    if (!state.data || !previewMatchesPage()) return;
    applyAllFields();
    applyPlatforms();
    applySections();
    applyTheme();
    applyIcon();
  }

  function loadPreview() {
    var stamp = Date.now();
    if (state.page === "game") {
      els.preview.src = "/pixel-pc-builder.html?editor=1&studio=" + stamp;
    } else {
      els.preview.src = "/?studio=" + stamp;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Content panel                                                      */
  /* ------------------------------------------------------------------ */

  function renderContentPanel() {
    if (!state.data) return;
    var panel = els.panels.content;
    var fields = state.data.contentFields.filter(function (field) {
      return field.page === state.page;
    });

    var groups = [];
    fields.forEach(function (field) {
      var group = groups.find(function (item) {
        return item.name === field.group;
      });
      if (!group) {
        group = { name: field.group, fields: [] };
        groups.push(group);
      }
      group.fields.push(field);
    });

    var html =
      '<p class="studio-intro">Changes preview live. Press <strong>Save changes</strong> when you are happy with them.</p>';

    groups.forEach(function (group) {
      html += '<section class="field-group"><h3>' + escapeHTML(group.name) + "</h3>";
      group.fields.forEach(function (field) {
        var id = "field-" + field.key.replace(/\./g, "-");
        var value = state.data.content[field.key] || "";

        html += '<div class="field"><label for="' + id + '">' + escapeHTML(field.label) + "</label>";

        if (field.type === "textarea") {
          html +=
            '<textarea id="' +
            id +
            '" data-field-key="' +
            escapeAttr(field.key) +
            '" rows="3">' +
            escapeHTML(value) +
            "</textarea>";
        } else {
          html +=
            '<input id="' +
            id +
            '" type="' +
            (field.type === "url" ? "url" : "text") +
            '" data-field-key="' +
            escapeAttr(field.key) +
            '" value="' +
            escapeAttr(value) +
            '">';
        }

        html += "</div>";
      });
      html += "</section>";
    });

    if (state.page === "home") {
      html += '<section class="field-group"><h3>Platforms</h3>';
      state.data.platforms.forEach(function (platform, index) {
        html +=
          '<div class="platform-editor"><strong>' +
          escapeHTML(platform.name || "Platform " + (index + 1)) +
          "</strong>" +
          '<div class="field"><label>Name</label><input type="text" data-platform-index="' +
          index +
          '" data-platform-prop="name" value="' +
          escapeAttr(platform.name) +
          '"></div>' +
          '<div class="field"><label>Handle</label><input type="text" data-platform-index="' +
          index +
          '" data-platform-prop="handle" value="' +
          escapeAttr(platform.handle) +
          '"></div>' +
          '<div class="field"><label>URL</label><input type="url" data-platform-index="' +
          index +
          '" data-platform-prop="url" value="' +
          escapeAttr(platform.url) +
          '"></div></div>';
      });
      html += "</section>";
      html +=
        '<p class="studio-note">The platform icons stay fixed. The game logo and screenshots are under the Screenshots tab.</p>';
    }

    panel.innerHTML = html;

    panel.querySelectorAll("[data-field-key]").forEach(function (input) {
      input.addEventListener("input", function () {
        var field = fieldByKey(input.getAttribute("data-field-key"));
        if (!field) return;
        state.data.content[field.key] = input.value;
        markDirty();
        applyFieldToPreview(field, input.value);
      });
    });

    panel.querySelectorAll("[data-platform-index]").forEach(function (input) {
      input.addEventListener("input", function () {
        var index = Number(input.getAttribute("data-platform-index"));
        var prop = input.getAttribute("data-platform-prop");
        if (!state.data.platforms[index]) return;
        state.data.platforms[index][prop] = input.value;
        markDirty();
        applyPlatforms();
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Theme panel                                                        */
  /* ------------------------------------------------------------------ */

  function renderThemePanel() {
    if (!state.data) return;
    var panel = els.panels.theme;

    var html =
      '<p class="studio-intro">Primary colours for each page. Some decorative artwork keeps its original colours.</p>';

    ["home", "game"].forEach(function (page) {
      html +=
        '<section class="field-group"><h3>' +
        (page === "home" ? "Main site" : "Game page") +
        '</h3><div class="color-grid">';

      state.data.themeDefs
        .filter(function (def) {
          return def.page === page;
        })
        .forEach(function (def) {
          var value = themeValue(page, def.key);
          html +=
            '<label class="color-row"><input type="color" data-theme-page="' +
            page +
            '" data-theme-key="' +
            escapeAttr(def.key) +
            '" value="' +
            escapeAttr(colourValue(value)) +
            '"><span>' +
            escapeHTML(def.label) +
            "</span><code>" +
            escapeHTML(value) +
            "</code></label>";
        });

      html += "</div></section>";
    });

    panel.innerHTML = html;

    panel.querySelectorAll("input[type=color]").forEach(function (input) {
      input.addEventListener("input", function () {
        var page = input.getAttribute("data-theme-page");
        var key = input.getAttribute("data-theme-key");
        state.data.themes[page][key] = input.value;
        var code = input.parentElement.querySelector("code");
        if (code) code.textContent = input.value;
        markDirty();
        if (page === state.page) applyTheme();
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Sections panel                                                     */
  /* ------------------------------------------------------------------ */

  function renderSectionsPanel() {
    if (!state.data) return;
    var panel = els.panels.sections;
    var html =
      '<p class="studio-intro">Hide sections you do not need. They stay in the files and can be switched back on.</p>';

    ["home", "game"].forEach(function (page) {
      var defs = state.data.sectionDefs.filter(function (section) {
        return section.page === page;
      });
      if (!defs.length) return;

      html +=
        '<section class="field-group"><h3>' +
        (page === "home" ? "Main site" : "Game page") +
        "</h3>";

      defs.forEach(function (section) {
        var checked = state.data.sections[section.key] !== false;
        html +=
          '<div class="toggle-row"><span>' +
          escapeHTML(section.label) +
          "<small>" +
          (page === "home" ? "Home page" : "Game page") +
          '</small></span><label class="toggle"><input type="checkbox" data-section-key="' +
          escapeAttr(section.key) +
          '"' +
          (checked ? " checked" : "") +
          '><span class="toggle-track"></span></label></div>';
      });

      html += "</section>";
    });

    panel.innerHTML = html;

    panel.querySelectorAll("[data-section-key]").forEach(function (input) {
      input.addEventListener("change", function () {
        state.data.sections[input.getAttribute("data-section-key")] = input.checked;
        markDirty();
        applySections();
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* News panel                                                         */
  /* ------------------------------------------------------------------ */

  function postFieldHTML(post, field) {
    var value = post[field.key] == null ? "" : post[field.key];
    var id = "post-" + field.key;

    var input;
    if (field.type === "textarea") {
      input =
        '<textarea id="' +
        id +
        '" data-post-field="' +
        field.key +
        '" rows="' +
        (field.key === "content" ? "9" : "3") +
        '">' +
        escapeHTML(value) +
        "</textarea>";
    } else if (field.type === "select") {
      input =
        '<select id="' +
        id +
        '" data-post-field="' +
        field.key +
        '">' +
        field.options
          .map(function (option) {
            return (
              '<option value="' +
              escapeAttr(option.value) +
              '"' +
              (value === option.value ? " selected" : "") +
              ">" +
              escapeHTML(option.label) +
              "</option>"
            );
          })
          .join("") +
        "</select>";
    } else {
      input =
        '<input id="' +
        id +
        '" type="' +
        (field.type || "text") +
        '" data-post-field="' +
        field.key +
        '" value="' +
        escapeAttr(value) +
        '">';
    }

    return (
      '<div class="field"><label for="' +
      id +
      '">' +
      escapeHTML(field.label) +
      "</label>" +
      input +
      (field.help ? '<p class="field-help">' + escapeHTML(field.help) + "</p>" : "") +
      "</div>"
    );
  }

  function focusPostForm() {
    var title = els.panels.news.querySelector("#post-title");
    if (!title) return;

    title.focus({ preventScroll: true });
    if (title.scrollIntoView) title.scrollIntoView({ block: "nearest" });
  }

  function renderNewsPanel() {
    if (!state.data) return;
    var panel = els.panels.news;
    var posts = state.data.posts;
    var editing = state.editingPost !== null && posts[state.editingPost];

    var html =
      '<p class="studio-intro">Write a post, upload an image if you have one, and press <strong>Save changes</strong>. Newest posts appear first automatically.</p>' +
      '<div class="studio-button-row"><button type="button" class="studio-button studio-button--primary" data-add-post>+ New post</button></div>';

    if (editing) {
      var post = posts[state.editingPost];
      var image = post.image || "assets/posts/placeholder.svg";
      var isNew = !!post._isNew;

      html +=
        '<div class="post-form"><h4>' +
        (isNew ? "New post" : "Edit post") +
        "</h4>" +
        postFieldHTML(post, { key: "title", label: "Title", type: "text" }) +
        postFieldHTML(post, {
          key: "type",
          label: "Post type",
          type: "select",
          options: [
            { value: "news", label: "News" },
            { value: "video", label: "Video" },
          ],
        }) +
        postFieldHTML(post, { key: "date", label: "Date", type: "date" }) +
        postFieldHTML(post, { key: "tag", label: "Feed tag", type: "text" }) +
        postFieldHTML(post, {
          key: "excerpt",
          label: "Short preview",
          type: "textarea",
          help: "Shown on the feed card.",
        }) +
        postFieldHTML(post, {
          key: "content",
          label: "Full post (optional)",
          type: "textarea",
          help: "Shown when someone opens the post. Leave blank to use the short preview. Supports ## headings, - lists, **bold**, and [links](https://...).",
        }) +
        '<div class="field"><label>Post image</label>' +
        '<img class="image-preview" data-post-image-preview src="' +
        escapeAttr(assetUrl(image)) +
        '" alt="">' +
        '<div class="file-row"><input type="file" data-post-image-upload accept="image/*"></div>' +
        '<p class="field-help">Upload a feed image. Suggested 16:9. The placeholder is used until you add one.</p></div>' +
        '<details class="post-advanced"><summary>URL, image alt, and optional link</summary>' +
        postFieldHTML(post, {
          key: "id",
          label: "URL slug",
          type: "text",
          help: "Generated from the title. Change it only if you need a different post address.",
        }) +
        postFieldHTML(post, { key: "image", label: "Image path", type: "text" }) +
        postFieldHTML(post, { key: "imageAlt", label: "Image alt text", type: "text" }) +
        postFieldHTML(post, { key: "link", label: "External link (optional)", type: "url" }) +
        postFieldHTML(post, { key: "linkLabel", label: "Link label", type: "text" }) +
        postFieldHTML(post, { key: "youtubeId", label: "YouTube ID (optional)", type: "text" }) +
        "</details>" +
        '<div class="studio-button-row">' +
        '<button type="button" class="studio-button studio-button--primary" data-post-save>Save changes</button>' +
        (!isNew && post.id
          ? '<a class="studio-button studio-button--link" href="/#post/' +
            encodeURIComponent(post.id) +
            '" target="_blank" rel="noopener">View post ↗</a>'
          : "") +
        '<button type="button" class="studio-button" data-post-done>Done</button>' +
        '<button type="button" class="studio-button studio-button--danger" data-post-delete-form>Delete post</button>' +
        "</div></div>";
    }

    if (!posts.length) {
      html += '<div class="studio-empty">No posts yet.</div>';
    } else {
      html += '<div class="post-list">';
      posts.forEach(function (post, index) {
        html +=
          '<div class="post-item' +
          (state.editingPost === index ? " is-editing" : "") +
          '"><div class="post-item-copy"><div class="post-item-title">' +
          escapeHTML(post.title || "Untitled") +
          '</div><div class="post-item-meta">' +
          escapeHTML(post.type || "news") +
          " · " +
          escapeHTML(post.date || "no date") +
          '</div></div><div class="post-item-actions">' +
          '<button type="button" class="icon-button" data-post-edit="' +
          index +
          '" title="Edit post">Edit</button>' +
          '<button type="button" class="icon-button icon-button--danger" data-post-delete="' +
          index +
          '" title="Delete post">×</button>' +
          "</div></div>";
      });
      html += "</div>";
    }

    html +=
      '<p class="studio-note">Saving writes the post to <code>data/posts.js</code>. Upload or commit the updated site files to make it live.</p>';

    panel.innerHTML = html;

    panel.querySelectorAll("[data-add-post]").forEach(function (button) {
      button.addEventListener("click", function () {
        var post = {
          id: "new-post-" + Date.now().toString(36),
          type: "news",
          title: "",
          date: today(),
          image: "assets/posts/placeholder.svg",
          imageAlt: "",
          tag: "News",
          excerpt: "",
          content: "",
          link: "",
          linkLabel: "",
          youtubeId: "",
          _isNew: true,
          _slugLocked: false,
        };
        state.data.posts.unshift(post);
        state.editingPost = 0;
        markDirty();
        renderNewsPanel();
        focusPostForm();
      });
    });

    panel.querySelectorAll("[data-post-edit]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.editingPost = Number(button.getAttribute("data-post-edit"));
        renderNewsPanel();
        focusPostForm();
      });
    });

    panel.querySelectorAll("[data-post-delete]").forEach(function (button) {
      button.addEventListener("click", function () {
        var index = Number(button.getAttribute("data-post-delete"));
        if (!window.confirm("Delete this post?")) return;
        state.data.posts.splice(index, 1);
        state.editingPost = null;
        markDirty();
        renderNewsPanel();
      });
    });

    if (editing) {
      var current = posts[state.editingPost];

      panel.querySelectorAll("[data-post-field]").forEach(function (input) {
        input.addEventListener("input", function () {
          var key = input.getAttribute("data-post-field");
          current[key] = input.value;
          markDirty();

          if (key === "title" && current._isNew && !current._slugLocked) {
            var generated = slugify(input.value);

            if (generated) {
              current.id = uniquePostId(generated, current);
              var idInput = panel.querySelector('[data-post-field="id"]');
              if (idInput) idInput.value = current.id;
            }
          }

          if (key === "id") {
            var cleaned = slugify(input.value);
            current.id = cleaned;
            current._slugLocked = true;
            if (input.value !== cleaned) input.value = cleaned;
          }

          if (key === "image") {
            var preview = panel.querySelector("[data-post-image-preview]");
            if (preview) preview.src = assetUrl(input.value || "assets/posts/placeholder.svg");
          }
        });
      });

      var uploadInput = panel.querySelector("[data-post-image-upload]");
      if (uploadInput) {
        uploadInput.addEventListener("change", async function () {
          var file = uploadInput.files && uploadInput.files[0];
          if (!file) return;
          var path = await uploadFile("post", file);
          if (!path) return;
          current.image = path;
          markDirty();
          renderNewsPanel();
          showToast("Image uploaded. Save changes to publish it.");
        });
      }

      var savePost = panel.querySelector("[data-post-save]");
      if (savePost) {
        savePost.addEventListener("click", function () {
          saveChanges();
        });
      }

      var done = panel.querySelector("[data-post-done]");
      if (done) {
        done.addEventListener("click", function () {
          state.editingPost = null;
          renderNewsPanel();
        });
      }

      var deleteForm = panel.querySelector("[data-post-delete-form]");
      if (deleteForm) {
        deleteForm.addEventListener("click", function () {
          if (!window.confirm("Delete this post?")) return;
          state.data.posts.splice(state.editingPost, 1);
          state.editingPost = null;
          markDirty();
          renderNewsPanel();
        });
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Screenshots panel                                                  */
  /* ------------------------------------------------------------------ */

  function renderScreenshotsPanel() {
    if (!state.data) return;
    var panel = els.panels.screenshots;
    var slides = state.data.slides;

    var html =
      '<p class="studio-intro">Game logo and carousel screenshots. Screenshot order is the carousel order; the first one is shown first.</p>';

    html +=
      '<div class="asset-card"><h3>Game logo</h3><img class="icon-preview" src="' +
      escapeAttr(assetUrl(state.data.gameIcon)) +
      '" alt=""><div class="file-row"><input type="file" data-icon-upload accept="image/*"></div><p class="field-help">Used on the homepage game card, the game page header/footer, and the game page favicon.</p></div>';

    html +=
      '<div class="asset-card"><h3>Screenshots</h3><div class="studio-button-row"><button type="button" class="studio-button studio-button--primary" data-add-shots>+ Add screenshots</button><input type="file" data-shots-upload accept="image/*" multiple hidden></div><div class="shot-list" style="margin-top:10px">';

    if (!slides.length) {
      html += '<div class="studio-empty">No screenshots yet.</div>';
    } else {
      slides.forEach(function (slide, index) {
        html +=
          '<div class="shot-row"><img class="shot-thumb" src="' +
          escapeAttr(assetUrl(slide.src)) +
          '" alt=""><div class="shot-fields"><input type="text" data-slide-alt="' +
          index +
          '" value="' +
          escapeAttr(slide.alt || "") +
          '" placeholder="Alt text"><small>' +
          escapeHTML(slide.src) +
          '</small></div><div class="shot-actions">' +
          '<button type="button" class="icon-button" data-slide-up="' +
          index +
          '" title="Move up">↑</button>' +
          '<button type="button" class="icon-button" data-slide-down="' +
          index +
          '" title="Move down">↓</button>' +
          '<button type="button" class="icon-button icon-button--danger" data-slide-delete="' +
          index +
          '" title="Remove screenshot"' +
          (slides.length === 1 ? " disabled" : "") +
          ">×</button></div></div>";
      });
    }

    html +=
      '</div><p class="studio-note">Screenshot changes appear in the carousel after you press <strong>Save changes</strong>.</p></div>';

    panel.innerHTML = html;

    var iconUpload = panel.querySelector("[data-icon-upload]");
    if (iconUpload) {
      iconUpload.addEventListener("change", async function () {
        var file = iconUpload.files && iconUpload.files[0];
        if (!file) return;
        var path = await uploadFile("icon", file);
        if (!path) return;
        state.data.gameIcon = path;
        markDirty();
        applyIcon();
        var preview = panel.querySelector(".icon-preview");
        if (preview) preview.src = assetUrl(path);
        showToast("Game logo uploaded. Save changes to update every reference.");
      });
    }

    var addShots = panel.querySelector("[data-add-shots]");
    var shotsUpload = panel.querySelector("[data-shots-upload]");
    if (addShots && shotsUpload) {
      addShots.addEventListener("click", function () {
        shotsUpload.click();
      });
      shotsUpload.addEventListener("change", async function () {
        var files = Array.prototype.slice.call(shotsUpload.files || []);
        if (!files.length) return;
        for (var file of files) {
          var path = await uploadFile("screenshot", file);
          if (path) {
            state.data.slides.push({ src: path, alt: "" });
          }
        }
        shotsUpload.value = "";
        markDirty();
        renderScreenshotsPanel();
        showToast("Screenshots added. Save changes to update the carousel.");
      });
    }

    panel.querySelectorAll("[data-slide-alt]").forEach(function (input) {
      input.addEventListener("input", function () {
        var index = Number(input.getAttribute("data-slide-alt"));
        if (!state.data.slides[index]) return;
        state.data.slides[index].alt = input.value;
        markDirty();
      });
    });

    panel.querySelectorAll("[data-slide-up]").forEach(function (button) {
      button.addEventListener("click", function () {
        var index = Number(button.getAttribute("data-slide-up"));
        if (index <= 0) return;
        var item = state.data.slides.splice(index, 1)[0];
        state.data.slides.splice(index - 1, 0, item);
        markDirty();
        renderScreenshotsPanel();
      });
    });

    panel.querySelectorAll("[data-slide-down]").forEach(function (button) {
      button.addEventListener("click", function () {
        var index = Number(button.getAttribute("data-slide-down"));
        if (index >= state.data.slides.length - 1) return;
        var item = state.data.slides.splice(index, 1)[0];
        state.data.slides.splice(index + 1, 0, item);
        markDirty();
        renderScreenshotsPanel();
      });
    });

    panel.querySelectorAll("[data-slide-delete]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (state.data.slides.length === 1) return;
        var index = Number(button.getAttribute("data-slide-delete"));
        state.data.slides.splice(index, 1);
        markDirty();
        renderScreenshotsPanel();
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Tabs and page                                                      */
  /* ------------------------------------------------------------------ */

  function setTab(tab) {
    state.tab = tab;

    els.tabs.querySelectorAll("[data-tab]").forEach(function (button) {
      button.classList.toggle("is-active", button.getAttribute("data-tab") === tab);
    });

    Object.keys(els.panels).forEach(function (key) {
      els.panels[key].hidden = key !== tab;
    });

    if (tab === "content") renderContentPanel();
    if (tab === "theme") renderThemePanel();
    if (tab === "sections") renderSectionsPanel();
    if (tab === "news") {
      setPage("home", { skipContent: true });
      renderNewsPanel();
    }
    if (tab === "screenshots") {
      setPage("game", { skipContent: true });
      renderScreenshotsPanel();
    }

    if (els.panelScroll) els.panelScroll.scrollTop = 0;
  }

  function setPage(page, options) {
    options = options || {};
    if (page !== "home" && page !== "game") return;

    state.page = page;

    els.pageSwitch.querySelectorAll("[data-page]").forEach(function (button) {
      button.classList.toggle("is-active", button.getAttribute("data-page") === page);
    });

    els.openLive.href = page === "game" ? "/pixel-pc-builder.html" : "/";
    els.previewUrl.textContent = page === "game" ? "/pixel-pc-builder.html" : "/";

    if (!options.skipContent && state.tab === "content") renderContentPanel();

    loadPreview();
  }

  function setViewport(viewport) {
    state.viewport = viewport;
    els.previewCanvas.setAttribute("data-viewport", viewport);
    els.viewportSwitch.querySelectorAll("[data-viewport]").forEach(function (button) {
      button.classList.toggle("is-active", button.getAttribute("data-viewport") === viewport);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Uploads and save                                                   */
  /* ------------------------------------------------------------------ */

  async function uploadFile(kind, file) {
    var formData = new FormData();
    formData.append("kind", kind);
    formData.append("file", file);

    try {
      var response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      var result = await response.json();
      if (!response.ok) throw new Error(result.error || "Upload failed.");
      return result.path;
    } catch (error) {
      showToast(error.message || "Upload failed.", true);
      return null;
    }
  }

  async function saveChanges() {
    if (!state.data || state.saving) return;

    if (!state.data.slides.length) {
      showToast("Add at least one screenshot before saving.", true);
      return;
    }

    var incompletePost = state.data.posts.some(function (post) {
      return !String(post.title || "").trim() || !String(post.id || "").trim();
    });

    if (incompletePost) {
      showToast(
        "Every post in data/posts.js needs a title and URL slug.",
        true
      );
      return;
    }

    state.saving = true;
    els.save.disabled = true;
    els.save.textContent = "Saving…";

    try {
      var response = await fetch("/api/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: state.data.content,
          themes: state.data.themes,
          sections: state.data.sections,
          platforms: state.data.platforms,
          posts: state.data.posts,
          slides: state.data.slides,
          gameIcon: state.data.gameIcon,
        }),
      });

      var result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save changes.");

      state.data.posts.forEach(function (post) {
        delete post._isNew;
        delete post._slugLocked;
      });

      state.saving = false;
      els.save.disabled = false;
      markClean();
      els.save.textContent = "Saved";
      window.clearTimeout(saveResetTimer);
      saveResetTimer = window.setTimeout(function () {
        if (!state.dirty) els.save.textContent = "Save changes";
      }, 1400);

      showToast("Saved. Backup: " + result.backup);

      if (state.tab === "news") renderNewsPanel();
      if (state.tab === "screenshots") renderScreenshotsPanel();

      loadPreview();
    } catch (error) {
      state.saving = false;
      els.save.disabled = false;
      els.save.textContent = "Save changes *";
      showToast(error.message || "Could not save changes.", true);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Events and boot                                                    */
  /* ------------------------------------------------------------------ */

  function bindEvents() {
    els.pageSwitch.querySelectorAll("[data-page]").forEach(function (button) {
      button.addEventListener("click", function () {
        setPage(button.getAttribute("data-page"));
      });
    });

    els.viewportSwitch.querySelectorAll("[data-viewport]").forEach(function (button) {
      button.addEventListener("click", function () {
        setViewport(button.getAttribute("data-viewport"));
      });
    });

    els.tabs.querySelectorAll("[data-tab]").forEach(function (button) {
      button.addEventListener("click", function () {
        setTab(button.getAttribute("data-tab"));
      });
    });

    els.save.addEventListener("click", saveChanges);

    els.preview.addEventListener("load", function () {
      applyPreviewState();
    });

    window.addEventListener("beforeunload", function (event) {
      if (!state.dirty) return;
      event.preventDefault();
      event.returnValue = "";
    });
  }

  async function boot() {
    bindEvents();

    try {
      var response = await fetch("/api/state", { cache: "no-store" });
      if (!response.ok) throw new Error("The Site Studio server is not available.");
      var data = await response.json();
      if (!data || !data.contentFields) throw new Error("Unexpected editor data.");
      state.data = data;
      state.page = "home";
      state.tab = "content";

      renderContentPanel();
      renderThemePanel();
      renderSectionsPanel();
      renderNewsPanel();
      renderScreenshotsPanel();
      setTab("content");
      setPage("home", { skipContent: true });
    } catch (error) {
      var message =
        '<div class="studio-loading"><strong>Site Studio is not connected.</strong><br><br>' +
        escapeHTML(error.message || "Unknown error") +
        '<br><br>Start it from the project folder with:<br><br><code>npm run editor</code><br><br>Then open <code>http://127.0.0.1:4310/editor</code>.</div>';
      Object.keys(els.panels).forEach(function (key) {
        els.panels[key].hidden = key !== "content";
        if (key === "content") els.panels[key].innerHTML = message;
      });
      els.save.disabled = true;
      els.tabs.querySelectorAll("[data-tab]").forEach(function (button) {
        button.disabled = true;
      });
    }
  }

  boot();
})();
