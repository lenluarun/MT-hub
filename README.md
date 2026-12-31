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
~~~

To use a system Chromium installation, set CHROMIUM_BIN to its executable path. The receipt image fixture uses the DejaVu Sans font.

## Receipt and design workspaces

The Receipt & Bill Generator saves its draft locally and supports receipt, invoice and estimate layouts. It exports PDF, PNG, JPEG, CSV, XLSX, printable HTML and editable JSON.

Photo & Design Studio supports photo layers, crop and tone adjustments, shapes, freehand strokes, type, templates and undo/redo. Export PNG, JPEG, WebP, SVG, PDF, TIFF, BMP, layered PSD or an editable JSON project. PSD writes editable Photoshop type layers, nested folders, layer masks and supported layer styles. Reopen JSON to continue editing text and adjustments in MT HUB.

## Full-page tools and photo editing

Each directory entry opens a standalone /tools/ page. The photo editor has a desktop canvas between its tools and layer inspector, plus a stacked mobile workspace. It includes alignment, skew, transform locks, 16 blending modes, ellipse and rounded masks, outlines, shadows, gradients, letter spacing, grid snapping, zoom, color grading, pixelation and sharpening.

Open **Color grading & retouching** on a photo layer to erase or restore pixels, clone a sampled area, paint, lighten, darken, remove a sampled color or trace a lasso cutout. Apply the result to the layer or cancel the edit. The history controls can undo an applied edit.

Open PSD imports individual layers from standard PSD files up to 4096 pixels per side. Nested folders become paths in the layer list. Simple text imports as editable type. Pixel layers and available rendered previews import as separate images. Photoshop-specific adjustment settings and group compositing can differ. A flattened file opens as one background layer. Use **Save for Photoshop** for a PSD with native text, folders, masks, supported effects, visibility, opacity and blend modes. Shapes, brushwork and browser photo filters export as raster layer content. Use **Find layer** to filter the inspector and **Layer folder** to organize layers into nested paths. JSON is the editable native project format.

## Photo Studio layers and links

On screens at least 1100 px wide, **Layers** stays beside the canvas. On smaller screens, open **Layers** from the tool rail. Use the magnifier to inspect the selected layer, drag a row or use the arrows to change its position, and use the eye and padlock to change visibility or lock canvas transforms. A transform lock still allows edits in the inspector.

Choose **Elements** for 24 searchable shapes and a color picker, or paste a photo from your clipboard. **Edit layer** includes **Fill canvas** and **Reset crop**. The **Ascent cover** template uses an AI-generated alpine portrait and seven editable layers. Templates add layers to the current canvas. Start a blank document first for a clean cover.

Open **Share**, choose the recipient's access, then select **Create link** and **Copy link**. Each link is a snapshot. Anyone with the link can forward it.

- **Viewer** includes only the rendered image and design name. The recipient can download the image. Large images may be compressed or scaled to fit.
- **Editor** creates an independent copy, including original photos, crops and hidden layers. Do not share private source material this way. Smart objects become image layers. For the full project, use **Export → Editable JSON**. Changes to either copy do not sync.

On a static host, links encode the compressed snapshot in the URL fragment. These links have no built-in expiry and can be too long for some apps. The limit is 1.5 million characters. For short links, the browser encrypts the snapshot with a new AES-GCM key and sends the encrypted bytes to the same site's `/api/photo` endpoint. The key stays in the link fragment. Short links require HTTPS or localhost, and allow up to 8 MiB of encrypted data. Both modes limit projects to 250 layers and 24 MiB of uncompressed JSON.

`npm start` serves the built site with a temporary in-memory version of that endpoint. Local short links expire on restart or after seven days, whichever comes first. Localhost links are only useful on the same computer. Set `PORT` to change the port or `PUBLIC_ORIGIN` to specify the HTTPS origin behind a reverse proxy. The development server is for testing.

## Cloudflare Pages

Connect this repository to a Pages project with production branch `main`, root directory at the repository root, build command `npm run build`, and output directory `dist`. Use Node.js 22. The checked-in Wrangler configuration declares the static Pages output directory. Direct tool URLs resolve to generated HTML pages.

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
