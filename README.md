# MT HUB

A LENLU GROUPS digital product developed by Arunesh. The hub includes 17 browser utilities for developer workflows, media conversion, document processing and productivity.

## Run locally

Use Node.js 22 or newer and npm. The optional browser checks also use Python 3.

~~~sh
npm ci
npm run build
npm start
~~~

Open http://localhost:3000. The committed dist directory can also be served directly. The build generates individual /tools/ routes for static hosts.

The [feature guide](https://mt-hub.lenlu.me/guide/) covers all 17 tools. Open **Guide** in Photo Studio, press **?** outside a text field, or tap the help icon near zoom on a phone. Search by task and use the topic's button to open the corresponding panel. The [in-editor guide](https://mt-hub.lenlu.me/tools/photo-studio/?guide=1) and printable reference share the instructions in `studios/guide-content.mjs`.

## What’s new in 2.0

Press **Ctrl + K** or **⌘ + K** to search all 17 tools. Use the arrow keys and Enter to open a result. The switcher keeps recent tool names in this browser. Use **Clear** in the switcher to remove them. The home page includes a captioned 40-second demo that loads on demand. Choose **Open Photo Studio** to start with the Ascent cover.

## Processing

Media, vaults, spreadsheets and contracts are processed in the browser. Model comparison sends prompts to the endpoints entered by the user. Webhook replay sends an explicit POST to a local destination. Those services must permit the browser origin through CORS. Bookmarks, lecture notes and applications use browser local storage. Clearing site data removes those records.

Test OCR and spreadsheet exports against the original records before using them in a filing. The contract scanner highlights matching text for review. The silence trimmer exports an audio editing timeline for recordings the browser can decode.

## Browser checks

The original Chromium checks exercise the first 15 consoles, including a vault round trip, OCR export, transparent image creation, a GLB mesh and an audio timeline. The HTTP tests use fixture responses. The layout checks cover widths from 320 to 1200 pixels.

~~~sh
python3 -m pip install playwright Pillow
python3 -m playwright install chromium
python3 tests/browser.py
python3 tests/studios.py
python3 tests/photo_cleanup.py
python3 tests/photo_sharing.py
python3 tests/photo_pages.py
node tests/reconcile.mjs
~~~

To use a system Chromium installation, set CHROMIUM_BIN to its executable path. The receipt image fixture uses the DejaVu Sans font. The publishing test uses ffprobe when available to check video dimensions and duration.

## Receipt and design workspaces

The Receipt & Bill Generator saves its draft locally and supports receipt, invoice and estimate layouts. It exports PDF, PNG, JPEG, CSV, XLSX, printable HTML and editable JSON.

Photo & Design Studio supports photo layers, crop and tone adjustments, shapes, freehand strokes, type, templates and undo/redo. Export PNG, JPEG, WebP, SVG, PDF, TIFF, BMP, layered PSD or an editable JSON project. PSD writes editable Photoshop type layers, nested folders, layer masks and supported layer styles. Reopen JSON to continue editing text and adjustments in MT HUB.

## Full-page tools and photo editing

Each directory entry opens a standalone /tools/ page. The photo editor has a desktop canvas between its tools and layer inspector, plus a stacked mobile workspace. It includes alignment, skew, transform locks, 16 blending modes, ellipse and rounded masks, outlines, shadows, gradients, letter spacing, grid snapping, zoom, color grading, pixelation and sharpening.

Open **Color grading & retouching** on a photo layer to erase or restore pixels, clone a sampled area, paint, lighten, darken, remove a sampled color or trace a lasso cutout. Apply the result to the layer or cancel the edit. The history controls can undo an applied edit.

Open PSD imports individual layers from standard PSD files up to 4096 pixels per side. Nested folders become paths in the layer list. Simple text imports as editable type. Pixel layers and available rendered previews import as separate images. Photoshop-specific adjustment settings and group compositing can differ. A flattened file opens as one background layer. Use **Save for Photoshop** for a PSD with native text, folders, masks, supported effects, visibility, opacity and blend modes. Shapes, brushwork and browser photo filters export as raster layer content. Use **Find layer** to filter the inspector and **Layer folder** to organize layers into nested paths. JSON is the editable native project format.

## Multi-page projects

Use the strip below the canvas to add, duplicate, reorder and delete pages. Click a thumbnail to switch pages. Each page has its own dimensions and layers. Undo and redo include page changes. Projects support up to 50 pages, subject to browser memory.

**Projects** lists drafts and saved copies in this browser. Autosave starts when you edit a design and keeps the full editable contents, including original images and hidden layers, in IndexedDB. On a shared device, turn off **Autosave drafts** in Projects and delete any existing local copies you want to remove. Press **Ctrl + S** or **⌘ + S** to save a separate copy. Browser storage can fill up or be cleared. Back up your project using **Download → Editable JSON** and reopen it via **Canvas → Open project**. Single-page exports keep the original JSON format. Multi-page JSON uses version 2.

- Choose **Present** to view pages with arrow keys or timed playback.
- Under **Download**, choose **Multi-page PDF** or **PNG bundle (ZIP)** for a complete set in page order. PSD and ordinary image exports use only the current page.
- For a silent slideshow, choose a frame shape, seconds per page and a fade, slide, wipe or cut. **Export video** uses WebCodecs over HTTPS or localhost to write H.264 MP4 or VP9 WebM at 24 fps. Pages fit inside the frame without cropping. The encoder loads on demand. Video encoding requires a supported browser and enough free memory for the completed file.
- Under **Elements → QR code**, enter a URL or text to insert a movable image layer. Check the code with a phone before printing.

The video module uses [Mediabunny](https://github.com/Vanilagy/mediabunny) under the [Mozilla Public License 2.0](https://mozilla.org/MPL/2.0/). Its exact source package is pinned in package-lock.json.

## Photo Studio layers and links

Use **Canvas → Selection & guides** to set the selection color, enlarge the handles, enable smart guides, or snap rotation to 15° increments. Preferences stay in the current browser. Drag a corner to scale, a side to adjust one axis, or the circular arrow to rotate. Zoom in for small layers. Smart guides align edges and centers while dragging. Snap to grid takes priority. Hold Alt or Option to suspend snapping during a move.

Under **Edit → Resize layer**, enter exact dimensions, keep or release proportions, fit a layer to its page, or rotate by a quarter turn. Measurements are in design pixels before rotation. The overlay and guides are excluded from exports and shared previews. Run `python3 tests/selection.py` against the local server or pass a deployment origin to test the same workflow there.

On screens at least 1100 px wide, **Layers** stays beside the canvas. On smaller screens, open **Layers** from the tool rail. Use the magnifier to inspect the selected layer, drag a row or use the arrows to change its position, and use the eye and padlock to change visibility or lock canvas transforms. A transform lock still allows edits in the inspector.

**Templates** includes 36 editable designs. Select **New** to browse the 16 latest designs, including invitations, event posters and social posts. Choose **Current page** to replace the artwork with an undoable change, **New page** to keep your design, or **Add as layers** to stack a template over the existing page. The **Ascent cover** template uses an AI-generated alpine portrait and seven editable layers.

**Text** previews 25 font choices. Type a name to filter the list, then choose a face to style the selected text or add a heading. The 18 bundled Latin fonts are served locally. See `dist/fonts/LICENSES.txt` for the licenses. **Stickers** offers 36 searchable designs in four categories. Each sticker becomes an image layer you can move, resize and apply effects to.

**Elements** offers 68 searchable graphics in six categories, a color picker and photo imports. Select a photo and open **Effects** for 23 previews including Original. Adjust intensity for color grades and duotones. Layer styles also work on text and shapes. **Edit layer** includes one-pixel movement controls, **Fill canvas** and **Reset crop**.

Use the selected layer's preview to inspect it alone or in its page position. Switch between a checkerboard, dark and white backgrounds. The arrows browse layers without changing the artwork. On a phone, tap **More** for all tools, swipe the handle to resize the panel or close the panel to focus on the canvas. Tap a tool to reopen it.

To run the editor regression checks, install Playwright for Node and its Chromium browser, start the built site locally on port 3000, then run `node tests/editor.mjs` in a second terminal.

### Live editing and autosave

Choose **Collaborate** or **Share → Collaborate live**, then **Start live session**. This shares all pages. Anyone with a link can use it and forward it.

- **Copy editor link** gives access to editable layers, hidden content and original photos. Editors can invite others. Smart objects are shared as images. Export editable JSON first to preserve the originals.
- **Copy viewer link** shows live page previews and lets people download rendered pages up to 1920 px on the longest side. The service sends viewers the design name and flat images only.
- Edits save automatically. A badge shows the participant count. Editors can see each other’s pointers. Changes to separate layers and properties merge automatically. When two edits overlap, choose **Keep mine** or **Use shared edit**. Receiving a remote edit resets local undo history.
- If disconnected, keep the tab open while it reconnects. Wait for **Live · Saved** before closing it. **Projects → Save now** saves a draft in this browser. The local draft setting is independent of live saving. Reopen the editor link to rejoin a live session.
- **Leave** keeps a local copy open. **End session**, available in the creating browser, invalidates both links. Links expire seven days after creation. Saved local drafts and previously downloaded copies remain.
- Cloudflare stores the compressed editable design and viewer previews in separate records that the service can read. The combined upload limit is 8 MiB, with a 24 MiB uncompressed limit per version. A room supports 32 simultaneous WebSocket connections. The service uses anonymous link access, so only share editor links with trusted people.

### Snapshot links

Open **Share** and optionally select **Include all pages**. Otherwise only the current page is shared. Choose the recipient's access, then select **Create link** and **Copy link**. Each link is a snapshot. Anyone with the link can forward it.

- **Viewer** includes only rendered images and the design name. The recipient can navigate between pages and download individual images. Large images may be compressed or scaled to fit.
- **Editor** creates an independent copy, including original photos, crops and hidden layers. Do not share private source material this way. Smart objects become image layers. For the full project, use **Export → Editable JSON**. Changes to either copy do not sync.

On a static host, links encode the compressed snapshot in the URL fragment. These links have no built-in expiry and can be too long for some apps. The limit is 1.5 million characters. For short links, the browser encrypts the snapshot with a new AES-GCM key and sends the encrypted bytes to the same site's `/api/photo` endpoint. The key stays in the link fragment. Short links require HTTPS or localhost, and allow up to 8 MiB of encrypted data. Both modes limit snapshots to 24 MiB of uncompressed JSON. Editor links allow up to 250 layers per page.

`npm start` serves the built site with a temporary in-memory version of that endpoint. Local short links expire on restart or after seven days, whichever comes first. Localhost links are only useful on the same computer. Set `PORT` to change the port or `PUBLIC_ORIGIN` to specify the HTTPS origin behind a reverse proxy. The development server is for testing.

## Cloudflare Pages

Connect this repository to a Pages project with production branch `main`, root directory at the repository root, build command `npm run build`, and output directory `dist`. Use Node.js 22. The checked-in Wrangler configuration declares the static Pages output directory. Direct tool URLs resolve to generated HTML pages.

For live collaboration, deploy the private Worker first with `npx wrangler deploy --config collaboration/wrangler.toml`. The Pages configuration binds `STUDIO_ROOMS` to the Worker’s `StudioRoom` class. Deploy the Pages app and `functions/api/rooms.js` on the same Cloudflare account. Use a separate Worker and binding for isolated staging. Apply appropriate traffic limits to room creation on public deployments. The local static server supports snapshots. Live rooms require the Worker and Pages Function.

Run `python3 tests/creative.py` with the local server running. To check live editing, run `python3 tests/collaboration.py https://your-deployed-host` with your deployment origin. This creates a temporary sample room and ends it after the test.

For optional seven-day short links, deploy the repository including `functions/api/photo.js` and bind a dedicated Workers KV namespace as `PHOTO_SHARES` in the Pages project. Add the binding to the existing Wrangler configuration with your namespace ID and redeploy. Use a separate namespace for preview deployments. Without this binding the editor offers self-contained links. KV may take a minute or more to propagate a new link. No account is required to create or read links, so set appropriate rate limits for `POST /api/photo` before enabling public uploads.

~~~toml
[[kv_namespaces]]
binding = "PHOTO_SHARES"
id = "<your namespace ID>"
~~~

---

<p>
  <a href="https://lenlu-groups-digital-products.lenlu-arun-9783.chatgpt.site/projects/mt-hub/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="dist/brand/lenlu-groups-lockup-mono.svg">
      <img src="dist/brand/lenlu-groups-lockup.svg" width="160" height="56" alt="">
    </picture><br>
    A digital product by Lenlu Groups
  </a>
</p>
