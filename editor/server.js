/* =========================================================================
   ChimmyChim Site Studio — local editor server
   Run with: npm run editor  (then open http://127.0.0.1:4310/editor)
   This is a local-only tool. It writes to the project files directly.
   ========================================================================= */

"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const express = require("express");
const multer = require("multer");
const cheerio = require("cheerio");

const ROOT = path.resolve(__dirname, "..");
const HOME_FILE = path.join(ROOT, "index.html");
const GAME_FILE = path.join(ROOT, "pixel-pc-builder.html");
const POSTS_FILE = path.join(ROOT, "data", "posts.js");
const HOME_CSS = path.join(ROOT, "css", "style.css");
const GAME_CSS = path.join(ROOT, "css", "game.css");
const HOME_THEME_FILE = path.join(ROOT, "css", "theme-home.css");
const GAME_THEME_FILE = path.join(ROOT, "css", "theme-game.css");
const BACKUP_DIR = path.join(ROOT, ".editor-backups");
const PORT = Number(process.env.PORT) || 4310;

/* ------------------------------------------------------------------ */
/* Editable field definitions                                          */
/* ------------------------------------------------------------------ */

const CONTENT_FIELDS = [
  { key: "home.brandName", page: "home", group: "Brand", label: "Site name", type: "text" },
  { key: "home.brandSub", page: "home", group: "Brand", label: "Site subtitle", type: "text" },

  { key: "home.heroPrefix", page: "home", group: "Hero", label: "Heading — white text", type: "text" },
  { key: "home.heroAccent", page: "home", group: "Hero", label: "Heading — green text", type: "text" },
  { key: "home.lede", page: "home", group: "Hero", label: "Intro paragraph", type: "textarea" },

  { key: "home.gameKicker", page: "home", group: "Game card", label: "Small label", type: "text" },
  { key: "home.gameTitle", page: "home", group: "Game card", label: "Game name", type: "text" },
  { key: "home.gameMeta", page: "home", group: "Game card", label: "Status line", type: "text" },
  { key: "home.gameFoot", page: "home", group: "Game card", label: "Card action text", type: "text" },
  { key: "home.gameUrl", page: "home", group: "Game card", label: "Game page URL", type: "url" },

  { key: "game.brandName", page: "game", group: "Header", label: "Game name", type: "text" },
  { key: "game.brandSub", page: "game", group: "Header", label: "Credit line", type: "text" },

  { key: "game.eyebrowChip", page: "game", group: "Hero", label: "Small chip", type: "text" },
  { key: "game.titleLine1", page: "game", group: "Hero", label: "Title — line 1", type: "text" },
  { key: "game.titleLine2", page: "game", group: "Hero", label: "Title — line 2", type: "text" },
  { key: "game.tagline", page: "game", group: "Hero", label: "Tagline", type: "text" },
  { key: "game.lede", page: "game", group: "Hero", label: "Intro paragraph", type: "textarea" },

  { key: "game.primaryLabel", page: "game", group: "Buttons & details", label: "Main button label", type: "text" },
  { key: "game.primaryUrl", page: "game", group: "Buttons & details", label: "Main button URL", type: "url" },
  { key: "game.patreonUrl", page: "game", group: "Buttons & details", label: "Patreon URL", type: "url" },
  { key: "game.statusValue", page: "game", group: "Buttons & details", label: "Spec — status", type: "text" },
  { key: "game.platformValue", page: "game", group: "Buttons & details", label: "Spec — platform", type: "text" },
  { key: "game.madeByValue", page: "game", group: "Buttons & details", label: "Spec — made by", type: "text" },

  { key: "game.plansHeading", page: "game", group: "Plans", label: "Section heading", type: "text" },
  { key: "game.plansLede", page: "game", group: "Plans", label: "Section description", type: "textarea" },
  { key: "game.plan1Title", page: "game", group: "Plans", label: "Card 1 — title", type: "text" },
  { key: "game.plan1Body", page: "game", group: "Plans", label: "Card 1 — body", type: "textarea" },
  { key: "game.plan2Title", page: "game", group: "Plans", label: "Card 2 — title", type: "text" },
  { key: "game.plan2Body", page: "game", group: "Plans", label: "Card 2 — body", type: "textarea" },
  { key: "game.plan3Title", page: "game", group: "Plans", label: "Card 3 — title", type: "text" },
  { key: "game.plan3Body", page: "game", group: "Plans", label: "Card 3 — body", type: "textarea" },

  { key: "game.devHeading", page: "game", group: "Development note", label: "Heading", type: "text" },
  { key: "game.devBody", page: "game", group: "Development note", label: "Body", type: "textarea" },
  { key: "game.devLabel", page: "game", group: "Development note", label: "Button label", type: "text" },
  { key: "game.devUrl", page: "game", group: "Development note", label: "Button URL", type: "url" },

  { key: "game.aiHeading", page: "game", group: "AI disclosure", label: "Section heading", type: "text" },
  { key: "game.aiBody", page: "game", group: "AI disclosure", label: "Disclosure text", type: "textarea" },
];

const THEME_DEFS = [
  { page: "home", key: "--green", label: "Accent" },
  { page: "home", key: "--green-bright", label: "Bright accent" },
  { page: "home", key: "--bg", label: "Background" },
  { page: "home", key: "--surface", label: "Surface" },
  { page: "home", key: "--text", label: "Text" },
  { page: "home", key: "--muted", label: "Muted text" },

  { page: "game", key: "--paper", label: "Background" },
  { page: "game", key: "--panel", label: "Panels" },
  { page: "game", key: "--ink", label: "Text" },
  { page: "game", key: "--pcb", label: "Accent green" },
  { page: "game", key: "--pcb-bright", label: "Bright accent" },
  { page: "game", key: "--mint", label: "Light accent" },
];

const SECTION_DEFS = [
  { key: "home.gameCard", page: "home", label: "Game card in sidebar", selector: ".game-teaser" },
  { key: "game.plans", page: "game", label: "Plans section", selector: ".game-plans" },
  { key: "game.devnote", page: "game", label: "Development note", selector: ".game-devnote" },
];

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function readFile(file) {
  return fs.readFileSync(file, "utf8");
}

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function pad(number) {
  return number < 10 ? "0" + number : String(number);
}

function parseRootVars(file) {
  if (!fs.existsSync(file)) return {};
  const css = readFile(file);
  const match = css.match(/:root\s*\{([\s\S]*?)\}/);
  if (!match) return {};
  const vars = {};
  match[1].replace(/--([\w-]+)\s*:\s*([^;]+);/g, function (_, key, value) {
    vars["--" + key] = value.trim();
  });
  return vars;
}

function themeValues(page) {
  const base = parseRootVars(page === "home" ? HOME_CSS : GAME_CSS);
  const override = parseRootVars(page === "home" ? HOME_THEME_FILE : GAME_THEME_FILE);
  const values = {};
  THEME_DEFS.filter(function (def) {
    return def.page === page;
  }).forEach(function (def) {
    values[def.key] = override[def.key] || base[def.key] || "";
  });
  return values;
}

function backupFiles() {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = path.join(BACKUP_DIR, stamp);
  fs.mkdirSync(dir, { recursive: true });

  [
    HOME_FILE,
    GAME_FILE,
    POSTS_FILE,
    HOME_THEME_FILE,
    GAME_THEME_FILE,
  ].forEach(function (file) {
    if (!fs.existsSync(file)) return;
    const relative = path.relative(ROOT, file);
    const target = path.join(dir, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(file, target);
  });

  return path.relative(ROOT, dir);
}

function readField($, field) {
  if (field.type === "url") {
    const el = $('[data-edit-url="' + field.key + '"]').first();
    return el.length ? el.attr("href") || "" : "";
  }

  const el = $('[data-edit="' + field.key + '"]').first();
  return el.length ? el.text().trim() : "";
}

function readPlatforms($) {
  const platforms = [];
  $(".platforms .platform").each(function (index, element) {
    const $el = $(element);
    platforms.push({
      id: $el.attr("data-platform") || "platform-" + index,
      name: $el.find(".platform-name").text().trim(),
      handle: $el.find(".platform-handle").text().trim(),
      url: $el.attr("href") || "",
    });
  });
  return platforms;
}

function readSections($) {
  const sections = {};
  SECTION_DEFS.forEach(function (def) {
    const el = $(def.selector).first();
    sections[def.key] = el.length > 0 && el.attr("data-editor-hidden") !== "true";
  });
  return sections;
}

function readSlides($) {
  const slides = [];
  $("#game-gallery-track .game-gallery-slide").each(function (_, element) {
    const img = $(element).find("img").first();
    if (!img.length) return;
    slides.push({
      src: img.attr("src") || "",
      alt: img.attr("alt") || "",
    });
  });
  return slides;
}

function readPosts() {
  try {
    const sandbox = { window: {} };
    vm.runInNewContext(readFile(POSTS_FILE), sandbox, { timeout: 1000 });
    if (!Array.isArray(sandbox.window.POSTS)) return [];
    return sandbox.window.POSTS.map(function (post) {
      return Object.assign({}, post);
    });
  } catch (error) {
    return [];
  }
}

function normalisePost(post) {
  return {
    id: String(post.id || "").trim(),
    type: post.type === "video" ? "video" : "news",
    title: String(post.title || "").trim(),
    date: String(post.date || "").trim(),
    image: String(post.image || "").trim(),
    imageAlt: String(post.imageAlt || "").trim(),
    tag: String(post.tag || "").trim(),
    excerpt: String(post.excerpt || "").trim(),
    content: String(post.content || ""),
    link: String(post.link || "").trim(),
    linkLabel: String(post.linkLabel || "").trim(),
    youtubeId: String(post.youtubeId || "").trim(),
  };
}

function writePosts(posts) {
  const headerMarker = "window.POSTS";
  const source = readFile(POSTS_FILE);
  const index = source.indexOf(headerMarker);
  const header = index >= 0 ? source.slice(0, index) : "";
  const body = "window.POSTS = " + JSON.stringify(posts, null, 2) + ";\n";
  writeFile(POSTS_FILE, header + body);
}

function writeTheme(page, values) {
  const file = page === "home" ? HOME_THEME_FILE : GAME_THEME_FILE;
  const defs = THEME_DEFS.filter(function (def) {
    return def.page === page;
  });
  const lines = [
    "/* ==========================================================================",
    "   Site Studio overrides — " + (page === "home" ? "main site" : "Pixel PC Builder"),
    "   Edited by the local Site Studio. The base design lives in " +
      (page === "home" ? "css/style.css" : "css/game.css") + ".",
    "   ========================================================================== */",
    "",
    ":root {",
  ];

  defs.forEach(function (def) {
    const value = String(values[def.key] || "").trim();
    if (/^#[0-9a-f]{3,8}$/i.test(value)) {
      lines.push("  " + def.key + ": " + value + ";");
    }
  });

  lines.push("}", "");
  lines.push('[data-editor-hidden="true"] {');
  lines.push("  display: none !important;");
  lines.push("}");
  lines.push("");

  writeFile(file, lines.join("\n"));
}

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: function (_request, file, callback) {
    if (!/^image\//.test(file.mimetype)) {
      callback(new Error("Only image files are allowed."));
      return;
    }
    callback(null, true);
  },
});

app.use(express.json({ limit: "4mb" }));
app.use(express.static(ROOT, { extensions: ["html"] }));

app.get("/editor", function (_request, response) {
  response.sendFile(path.join(__dirname, "index.html"));
});

app.get("/api/state", function (_request, response) {
  response.set("Cache-Control", "no-store");

  const home$ = cheerio.load(readFile(HOME_FILE));
  const game$ = cheerio.load(readFile(GAME_FILE));
  const pages = { home: home$, game: game$ };

  const content = {};
  CONTENT_FIELDS.forEach(function (field) {
    content[field.key] = readField(pages[field.page], field);
  });

  const sections = {};
  SECTION_DEFS.forEach(function (def) {
    const el = pages[def.page](def.selector).first();
    sections[def.key] = el.length > 0 && el.attr("data-editor-hidden") !== "true";
  });

  response.json({
    content,
    contentFields: CONTENT_FIELDS,
    platforms: readPlatforms(home$),
    themes: {
      home: themeValues("home"),
      game: themeValues("game"),
    },
    themeDefs: THEME_DEFS,
    sections,
    sectionDefs: SECTION_DEFS,
    posts: readPosts(),
    slides: readSlides(game$),
    gameIcon:
      game$(".game-brand-mark img").attr("src") ||
      home$(".game-teaser-icon img").attr("src") ||
      "Pictures/icon.png",
  });
});

app.post("/api/upload", upload.single("file"), function (request, response) {
  if (!request.file) {
    response.status(400).json({ error: "No file uploaded." });
    return;
  }

  const kind = String(request.body.kind || "");
  const extensionByMime = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/svg+xml": ".svg",
    "image/avif": ".avif",
  };
  const extension =
    extensionByMime[request.file.mimetype] ||
    path.extname(request.file.originalname).toLowerCase() ||
    ".png";

  let directory;
  let prefix;

  if (kind === "icon") {
    directory = "Pictures";
    prefix = "game-icon";
  } else if (kind === "screenshot") {
    directory = "Pictures";
    prefix = "screenshot";
  } else if (kind === "post") {
    directory = path.join("assets", "posts");
    prefix = "post";
  } else {
    response.status(400).json({ error: "Unknown upload kind." });
    return;
  }

  const fileName =
    prefix +
    "-" +
    Date.now() +
    "-" +
    crypto.randomBytes(3).toString("hex") +
    extension;
  const relativePath = path.join(directory, fileName).split(path.sep).join("/");
  const target = path.join(ROOT, relativePath);

  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, request.file.buffer);

  response.json({ path: relativePath });
});

app.post("/api/save", function (request, response) {
  try {
    const payload = request.body || {};
    const content = payload.content || {};
    const themes = payload.themes || {};
    const sections = payload.sections || {};
    const platforms = Array.isArray(payload.platforms) ? payload.platforms : [];
    const posts = Array.isArray(payload.posts) ? payload.posts : [];
    const slides = Array.isArray(payload.slides) ? payload.slides : [];
    const gameIcon = String(payload.gameIcon || "").trim();

    if (slides.length === 0) {
      response.status(400).json({ error: "Add at least one screenshot before saving." });
      return;
    }

    const normalisedPosts = posts.map(normalisePost);
    const seenIds = new Set();
    for (const post of normalisedPosts) {
      if (!post.id || !post.title) {
        response.status(400).json({ error: "Every post needs an id and a title." });
        return;
      }
      if (seenIds.has(post.id)) {
        response.status(400).json({ error: "Post ids must be unique: " + post.id });
        return;
      }
      seenIds.add(post.id);
    }

    const backup = backupFiles();

    const home$ = cheerio.load(readFile(HOME_FILE));
    const game$ = cheerio.load(readFile(GAME_FILE));
    const pages = { home: home$, game: game$ };

    CONTENT_FIELDS.forEach(function (field) {
      const value = String(content[field.key] == null ? "" : content[field.key]);
      const $ = pages[field.page];

      if (field.type === "url") {
        $('[data-edit-url="' + field.key + '"]').attr("href", value);
      } else {
        $('[data-edit="' + field.key + '"]').text(value);
      }
    });

    home$(".platform").each(function (index, element) {
      const $el = home$(element);
      const id = $el.attr("data-platform") || "platform-" + index;
      const platform = platforms.find(function (item) {
        return item.id === id;
      });
      if (!platform) return;

      $el.attr("href", String(platform.url || ""));
      $el.attr("aria-label", platform.name + " — " + platform.handle);
      $el.find(".platform-name").text(String(platform.name || ""));
      $el.find(".platform-handle").text(String(platform.handle || ""));
    });

    SECTION_DEFS.forEach(function (def) {
      const $ = pages[def.page];
      const el = $(def.selector).first();
      if (!el.length) return;
      if (sections[def.key] === false) {
        el.attr("data-editor-hidden", "true");
      } else {
        el.removeAttr("data-editor-hidden");
      }
    });

    if (gameIcon) {
      home$(".game-teaser-icon img").attr("src", gameIcon);
      game$(".game-brand-mark img").attr("src", gameIcon);
      game$(".game-footer-brand img").attr("src", gameIcon);
      game$('link[rel="icon"]').attr("href", gameIcon);
    }

    const track = game$("#game-gallery-track");
    track.empty();
    slides.forEach(function (slide, index) {
      const figure = game$("<figure></figure>")
        .addClass("game-gallery-slide")
        .attr("role", "group")
        .attr("aria-roledescription", "slide")
        .attr(
          "aria-label",
          "Screenshot " + (index + 1) + " of " + slides.length
        );

      const image = game$("<img>")
        .attr("src", String(slide.src || ""))
        .attr("alt", String(slide.alt || ""))
        .attr("loading", index === 0 ? "eager" : "lazy")
        .attr("decoding", "async")
        .attr("draggable", "false");

      figure.append(image);
      track.append(figure);
    });

    game$("#game-gallery-count").text("01 / " + pad(slides.length));
    game$("#game-gallery-expand").attr(
      "aria-label",
      "Open screenshot 1 of " + slides.length + " full size"
    );

    writeFile(HOME_FILE, home$.html());
    writeFile(GAME_FILE, game$.html());
    writeTheme("home", themes.home || {});
    writeTheme("game", themes.game || {});
    writePosts(normalisedPosts);

    response.json({ ok: true, backup: backup });
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: error.message || "Could not save changes." });
  }
});

app.use(function (error, _request, response, _next) {
  if (error instanceof multer.MulterError) {
    response.status(400).json({ error: error.message });
    return;
  }
  if (error) {
    response.status(400).json({ error: error.message });
    return;
  }
  response.status(404).send("Not found");
});

app.listen(PORT, "127.0.0.1", function () {
  console.log("");
  console.log("  ChimmyChim Site Studio");
  console.log("  Editor:  http://127.0.0.1:" + PORT + "/editor");
  console.log("  Site:    http://127.0.0.1:" + PORT + "/");
  console.log("");
});
