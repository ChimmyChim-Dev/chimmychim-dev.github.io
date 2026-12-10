# ChimmyChim — personal site

A fast, no-build static site for ChimmyChim. A 3D game-art gallery, platform
links, and a dedicated game page for **Pixel PC Builder** — the main site uses
the dark neon-green brand style, while the game page has its own brighter
pixel-art theme.

## Preview locally

From this folder:

```bash
npm run preview
```

Then open <http://localhost:4173>. This small local server disables browser
caching for text assets, so CSS and JS edits always show up on refresh. Any
static server works for the public site — there is no build step. The optional
local Site Studio editor (below) also needs Node/npm.

## Local Site Studio

The Site Studio is a local visual control panel for both pages. It previews
the real site, writes changes directly to the project files, and keeps the
existing design intact.

```bash
./start-editor.sh
```

Or manually:

```bash
npm install
npm run editor
```

Open **<http://127.0.0.1:4310/editor>**.

What it controls:

- **Content** — headings, body copy, game card text, button labels, links,
  specs, plans, development note, and platform names/handles/URLs for both
  pages.
- **Theme** — primary colours for the main site and the game page.
- **Sections** — show/hide the home game card, game plans, and development
  note.
- **Screenshots** — upload, reorder, delete, and write alt text for the game
  carousel; upload the game logo used on the homepage, game header/footer, and
  favicon.
- **Live preview** — switch between Home/Game and desktop/tablet/mobile
  widths. The editor preview skips the intro and pauses carousel auto-advance
  so editing is stable.

Press **Save changes** to write the files. Every save creates a backup in
`.editor-backups/<timestamp>/`. If something goes wrong, copy the previous
files back from that folder.

The Studio is a control panel for the current design, not a freeform
drag-and-drop page builder. New sections, structural layout changes, or new
interactions still come through me. Some decorative artwork keeps its original
colours when the primary theme colours change.

The editor is local-only and is not meant to run on the public GitHub Pages
site. After saving, commit and push as usual to publish the changes.

## Home gallery

The home page shows six Pixel PC Builder screenshots in a rotating 3D ring.
The heading and intro are editable from the Site Studio's **Content** tab.

- Images live in `Pictures/pixelpcbuilder1.png` through
  `Pictures/pixelpcbuilder6.png`.
- Replace those files to change the art, keeping the same filenames and roughly
  the same 3:2 aspect ratio.
- Alt text lives in the `<figure class="art-panel">` entries in `index.html`.
- The gallery rotates on its own, pauses on hover/focus, supports drag and
  arrow keys, and falls back to a static grid when JavaScript is unavailable.

## Pixel PC Builder game page

The sidebar includes a **Pixel PC Builder** button that opens
`pixel-pc-builder.html`. It is a separate page with its own bright gray /
circuit-green pixel theme, so it can grow independently from the main site.

- On entry, the transparent 8-second intro animation fades in over the page's
  grid background. It begins fading out about three seconds before the clip
  ends (around the 5-second mark), then the page fades in. **Click anywhere**
  or press **Esc** to skip the intro while it is playing.
- After the intro, use the **Back to home** button in the top bar (or press
  **Esc**) to return to the homepage (`index.html#gallery`).
- Reduced-motion users go straight to the page without the intro. If the video
  cannot autoplay or fails to load, the page is revealed automatically.
- Game page copy and sections live in `pixel-pc-builder.html`.
- Game page styling lives in `css/game.css`; intro behavior, fade-in, carousel,
  and the close shortcut live in `js/game.js`.
- The game logo is `Pictures/icon.png`. It is used on the homepage game card,
  the game page header and footer, and the game page favicon.
- The screenshot carousel uses `Pictures/pixelpcbuilder1.png` through
  `pixelpcbuilder6.png`. It advances every 4.5 seconds when the mouse is not
  over it, pauses on hover and keyboard focus, and has previous/next arrows.
  To change the screenshots, replace those files or edit the slide markup in
  `pixel-pc-builder.html` and update the slide labels.
- Click the current screenshot to open the raw image in a full-screen viewer,
  without the carousel frame or scanline overlay. Use the mouse wheel or the
  **+ / -** buttons to zoom, drag to pan, and **Reset** to fit the image again.
  **Close** or **Esc** returns to the carousel.
- The intro video is
  `assets/pixel-pc-builder/PixelPCBuilderAnimation.webm`. It must remain a WebM
  with an alpha channel for the grid to show through. If you replace or rename
  it, update the video `src` in `pixel-pc-builder.html`.
- The sidebar teaser link on the homepage is marked `class="game-teaser"` in
  `index.html`. If you rename the game page file, update that link and the
  top-bar Back to home link inside the game page.

The page currently uses placeholder copy and the screenshots currently in
`Pictures/`. Replace that content as the game's real details are ready.

## Update platform links

Use the **Content → Platforms** section in the Site Studio, or edit the sidebar
markup in **`index.html`**. Search for `class="platform"`. The same URLs also
appear in the no-JavaScript fallback at the bottom of the file.

Platform URLs currently used:

- YouTube — <https://www.youtube.com/@ChimmyChimChannel>
- Patreon — <https://www.patreon.com/ChimmyChim>
- Bluesky — <https://bsky.app/profile/chimmychimchannel.bsky.social>
- TikTok — <https://www.tiktok.com/@chimmychimchannel>

## Put it on GitHub Pages

1. Create a new repository on GitHub (for example `chimmychim-website`).
2. In this folder, run:

   ```bash
   git init
   git add .
   git commit -m "Initial website"
   git branch -M main
   git remote add origin https://github.com/USERNAME/REPO.git
   git push -u origin main
   ```

3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select branch **`main`** and folder **`/ (root)`**, then save.
6. GitHub gives you a URL like `https://USERNAME.github.io/REPO/`. It can take a
   minute or two to go live. Future commits update the site automatically.

`.nojekyll` is included so GitHub serves all files as-is. No framework,
database, or build action is required.

### Custom domain (optional)

In **Settings → Pages → Custom domain**, add your domain. GitHub creates a
`CNAME` file in the repository; keep it. Then point your domain's DNS at GitHub
Pages.

### Social preview image

`assets/og-image.png` is the main site link-preview image, and
`assets/pixel-pc-builder/og-image.png` is the game page preview. After the site
has a final URL, update the `og:image` and `twitter:image` values in
`index.html` and `pixel-pc-builder.html` to absolute URLs (for example
`https://chimmychim.com/assets/og-image.png`). Most platforms require an
absolute URL.

## Project structure

```
index.html              Main site shell, sidebar, platforms, 3D game-art gallery
pixel-pc-builder.html   Pixel PC Builder game page
js/home.js              Home gallery, sidebar glitches, footer year
js/game.js              Game page intro, carousel, zoom viewer, and close shortcut
css/style.css           Main site styling and responsive layout
css/game.css            Game page pixel theme, intro, carousel, and viewer
css/theme-home.css      Editor-managed main-site theme overrides
css/theme-game.css      Editor-managed game-page theme overrides
editor/                 Local Site Studio server + browser UI
package.json            Local editor dependencies and scripts
start-editor.sh         One-command Site Studio launcher
Pictures/
  icon.png              Pixel PC Builder logo
  pixelpcbuilder1-6.png Game screenshots
assets/
  logo.png              Main logo
  favicon.svg           Main browser icon
  apple-touch-icon.png  iOS home-screen icon
  og.svg / og-image.png Social preview
  pixel-pc-builder/     Game intro video and social image
.nojekyll               Keeps GitHub Pages from running Jekyll
```

`node_modules/` and `.editor-backups/` are local-only and ignored by Git.
Uploaded editor images are saved into `Pictures/`.

## Built-in details

- Responsive layout: platforms sit left of the gallery on desktop and become a
  compact grid above it on smaller screens.
- 3D game-art gallery with auto-rotation, drag, arrow keys, dot navigation,
  and a static no-JavaScript fallback.
- Keyboard accessible controls, reduced-motion support, and descriptive labels
  for platform links and gallery panels.
- If JavaScript is unavailable, the screenshots remain visible as a static grid
  and platform links stay usable.
