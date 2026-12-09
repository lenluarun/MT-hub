# MT HUB

A LENLU GROUPS digital product developed by Arunesh. The hub includes 17 browser utilities for developer workflows, media conversion, document processing and productivity.

## Run locally

Use Node.js 22 or newer, npm and Python 3.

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
~~~

To use a system Chromium installation, set CHROMIUM_BIN to its executable path. The receipt image fixture uses the DejaVu Sans font.

## Receipt and design workspaces

The Receipt & Bill Generator saves its draft locally and supports receipt, invoice and estimate layouts. It exports PDF, PNG, JPEG, CSV, XLSX, printable HTML and editable JSON.

Photo & Design Studio supports photo layers, crop and tone adjustments, shapes, freehand strokes, type, templates and undo/redo. Export PNG, JPEG, WebP, SVG, PDF, TIFF, BMP, layered PSD or an editable JSON project. PSD writes editable Photoshop type layers, nested folders, layer masks and supported layer styles. Reopen JSON to continue editing text and adjustments in MT HUB.

## Full-page tools and photo editing

Each directory entry opens a standalone /tools/ page. The photo editor has a desktop canvas between its tools and layer inspector, plus a stacked mobile workspace. It includes alignment, skew, transform locks, 16 blending modes, ellipse and rounded masks, outlines, shadows, gradients, letter spacing, grid snapping, zoom, color grading, pixelation and sharpening.

Open **Color grading & retouching** on a photo layer to erase or restore pixels, clone a sampled area, paint, lighten, darken, remove a sampled color or trace a lasso cutout. Apply the result to the layer or cancel the edit. The history controls can undo an applied edit.

Open PSD imports individual layers from standard PSD files up to 4096 pixels per side. Nested folders become paths in the layer list. Simple text imports as editable type. Pixel layers and available rendered previews import as separate images. Photoshop-specific adjustment settings and group compositing can differ. A flattened file opens as one background layer. Use **Save for Photoshop** for a PSD with native text, folders, masks, supported effects, visibility, opacity and blend modes. Shapes, brushwork and browser photo filters export as raster layer content. Use **Find layer** to filter the inspector and **Layer folder** to organize layers into nested paths. JSON is the editable native project format.

## Cloudflare Pages

Connect this repository to a Pages project with production branch `main`, root directory at the repository root, build command `npm run build`, and output directory `dist`. Use Node.js 22. The checked-in Wrangler configuration declares the static Pages output directory. Direct tool URLs resolve to generated HTML pages.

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
