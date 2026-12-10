/* =========================================================================
   CHIMMYCHIM — NEWS FEED DATA
   =========================================================================
   This is the only file you need to edit to publish a new post.

   To add a post, copy one of the objects below (including the { and },)
   and put it at the TOP of the list. Newest entries appear first
   automatically, so the order in this file does not actually matter.

   FIELDS
   -------------------------------------------------------------------------
   id          Unique, lowercase, no spaces. Becomes the post URL:
                 #post/my-new-post
   type        "news" or "video"
   title       Post headline
   date        "YYYY-MM-DD"
   image       Path to the preview image, e.g. "assets/posts/my-image.jpg"
               Recommended: 1600 x 900 (16:9), JPG/PNG/WebP/SVG.
   imageAlt    Optional description of the image for screen readers.
   tag         Small label above the title, e.g. "Devlog", "Announcement"
   excerpt     Short description shown in the feed preview.
   content     Full post description shown when the post is opened.
               Basic formatting is supported:
                 - Separate paragraphs with a blank line
                 - ## Creates a heading
                 - - Creates a bullet list
                 - **bold text**
                 - [link text](https://example.com)
   link        Optional external button (YouTube video, download, etc.)
   linkLabel   Optional label for that button. Defaults to "Open link"
               (or "Watch on YouTube" for video posts).
   youtubeId   Optional YouTube video ID, e.g. "dQw4w9WgXcQ". If set, the
               video is embedded on the post page.
   ========================================================================= */

window.POSTS = [
  {
    "id": "welcome-to-the-new-hub",
    "type": "news",
    "title": "Welcome to the new ChimmyChim hub",
    "date": "2026-12-09",
    "image": "assets/posts/hub.svg",
    "imageAlt": "Neon green geometric diamond artwork",
    "tag": "Site update",
    "excerpt": "A new home for devlogs, announcements, and every new video — all in one place, with no algorithm in the way.",
    "content": "\nWelcome to the new home base. This site is where I'll drop devlogs, project announcements, and every new video — no algorithm required.\n\n## What you'll find here\n\n- **News** — milestones, reveals, and project updates.\n- **Videos** — the latest uploads from the channel.\n- **Devlogs** — honest notes from the build process.\n\nEverything is sorted newest-first, and the platform links in the sidebar will take you wherever you'd rather follow along. The YouTube channel is still the main hub for video; this is the quieter corner of the workshop.\n\nThanks for stopping by. There's a lot more being built behind the scenes, and I'm glad you're here for it.\n",
    "link": "https://www.youtube.com/@ChimmyChimChannel",
    "linkLabel": "Visit the channel",
    "youtubeId": ""
  },
  {
    "id": "inside-the-workshop",
    "type": "video",
    "title": "Inside the workshop: what I'm building next",
    "date": "2026-12-02",
    "image": "assets/posts/video.svg",
    "imageAlt": "Neon green play button surrounded by a geometric grid",
    "tag": "New video",
    "excerpt": "A new video is live. I'm pulling back the curtain on the projects in the pipeline and what the road ahead looks like.",
    "content": "\nA new video is live on the channel. I'm pulling back the curtain on the projects in the pipeline — what they are, why I'm excited about them, and what the road ahead looks like.\n\nIf you want the full picture before the next devlog lands, start here.\n\n## In this video\n\n- A first look at what's currently in development\n- How the channel is evolving\n- What's coming next\n\nWatch it on YouTube, and drop a comment with what you'd like to see broken down in more detail.\n",
    "link": "https://www.youtube.com/@ChimmyChimChannel",
    "linkLabel": "",
    "youtubeId": ""
  },
  {
    "id": "devlog-first-prototype",
    "type": "news",
    "title": "Devlog 01 — The first prototype",
    "date": "2026-11-18",
    "image": "assets/posts/devlog.svg",
    "imageAlt": "Layered neon green diamonds on a dark background",
    "tag": "Devlog",
    "excerpt": "Every project starts with a scribble and a question: does this actually work? Getting the first playable version on screen.",
    "content": "\nEvery project starts with a scribble and a question: does this actually work? This devlog is about getting the first playable version on screen as quickly as possible — no polish, no final art, just the core loop.\n\n## What I'm testing\n\n- Whether the core mechanic feels good in the hands\n- How much scope the idea actually needs\n- Where the fun is — and where it isn't\n\nThe first prototype is intentionally ugly. That's the point. Once the loop feels right, everything else gets built around it.\n\nMore notes, screenshots, and the next milestone coming soon.\n",
    "link": "",
    "linkLabel": "",
    "youtubeId": ""
  }
];
