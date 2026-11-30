# ImpressionX Deck Format (IXD) — Specification v0.1 (Draft)

> **Working draft for review and testing.** It may change before 1.0 and carries no compatibility promise. Licensed CC BY 4.0, so you are free to share it and build test implementations. This is a superseded draft kept for reference; the current draft is `spec/ix-format-spec-0.4.md`.

| | |
|---|---|
| **Status** | Working draft, not frozen. Breaking changes expected before 1.0. |
| **Date** | 2026-11-26 |
| **Scope** | File format for HTML-based slide decks: manifest, slide authoring rules, sandboxing, packaging, notes, transitions, sizing, versioning. |
| **Out of scope** | ImpressionX app UI, editor UX, the MCP server API (separate spec, see §13), collaboration/sync. |

Keywords **MUST**, **SHOULD**, **MAY** follow RFC 2119. Assumptions are tagged **[A#]**, open questions **[Q#]**; both are collected in §15–§16.

---

## 1. Goals and non-goals

### Goals
1. **Every slide is real HTML/CSS (optionally JS).** Anything a modern browser can render can be a slide: SVG, Canvas, WebGL, video, live charts, CSS animation.
2. **AI-native authoring.** An LLM (Claude, ChatGPT, Gemini) must be able to emit a valid deck as plain text in one response, without tooling. Hence a single-file "flat" form (§3.2) alongside the zip package.
3. **Offline by default.** A packaged deck renders with zero network access, forever.
4. **Safe to open.** A deck from an untrusted source (email, AI output, web download) cannot read files, phone home, or escape its slide.
5. **Presentable like PowerPoint.** Fixed canvas, predictable scaling, speaker notes, step-by-step builds, transitions, presenter view, PDF export.
6. **Open and boring.** Zip + JSON + HTML + CSS. No proprietary binary. Readable in a text editor; renderable (degraded) in any browser.

### Non-goals (v0.1)
- Round-trip fidelity with PPTX (export is lossy; import is best-effort, see §14).
- Real-time multi-user editing model.
- A WYSIWYG object model (shapes, text boxes as first-class objects). Slides are documents, not scene graphs. **[A1]**

---

## 2. Terminology

| Term | Meaning |
|---|---|
| **Deck** | A presentation: manifest + ordered slides + theme + assets. |
| **Package** | The zipped deck, extension `.ixd`. |
| **Flat deck** | Single HTML file containing the whole deck, extension `.ixd.html`. |
| **Slide** | One HTML document fragment rendered on a fixed logical canvas. |
| **Step** | A build state within a slide (PowerPoint "animation click", Reveal "fragment"). |
| **Canvas** | The slide's logical coordinate space in CSS px, e.g. 1920×1080. |
| **Host** | The app rendering the deck (ImpressionX, or a conforming viewer). |
| **Profile** | Declared capability level of the deck: `static`, `interactive`, `trusted` (§7). |

---

## 3. Container formats

A conforming host **MUST** read both forms and **SHOULD** convert losslessly between them (except binary assets, which the flat form embeds as `data:` URIs).

### 3.1 Package (`.ixd`) — the canonical form

A ZIP archive (deflate or store), modelled on EPUB/OOXML conventions:

```
my-talk.ixd
├── mimetype                     # first entry, STORED (uncompressed), no extra field
├── deck.json                    # manifest (§4) — REQUIRED
├── theme/
│   ├── theme.css                # deck-wide tokens and base styles
│   └── fonts/Inter-Var.woff2
├── slides/
│   ├── 01-title/
│   │   ├── slide.html           # REQUIRED per slide
│   │   ├── slide.css            # OPTIONAL, scoped to this slide
│   │   ├── slide.js             # OPTIONAL, profile ≥ interactive
│   │   └── notes.md             # OPTIONAL speaker notes
│   └── 02-problem/
│       └── slide.html
├── assets/                      # shared images, video, data, 3D models
│   ├── logo.svg
│   └── revenue.json
├── thumbnails/                  # OPTIONAL, host-generated, PNG/WebP, may be regenerated
│   └── 01-title.webp
└── META-INF/
    └── integrity.json           # OPTIONAL hashes/signature (§8.4)
```

Rules:
- `mimetype` content is exactly `application/vnd.impressionx.deck+zip` (no newline). Lets OS/file tools sniff the type like EPUB. **[A2]** MIME type is unregistered for now.
- All paths are relative, UTF-8, forward slashes, case-sensitive, no `..`, no absolute paths, no symlinks. Host **MUST** reject entries that resolve outside the package root (zip-slip).
- Slide folder names are free-form; order comes **only** from `deck.json`.
- Max sizes are host policy, not spec. Recommended defaults: 2 GB package, 50k entries, 100:1 compression-ratio cap (zip-bomb guard).

### 3.2 Flat deck (`.ixd.html`) — the AI/interchange form

One self-contained HTML file. This is what an LLM produces when asked "make me a deck". It also opens in a plain browser with a tiny inline fallback player.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="generator" content="Claude">
  <script type="application/ixd+json" id="ix-manifest">
  {
    "ixVersion": "0.1",
    "title": "Q3 Board Update",
    "canvas": { "width": 1920, "height": 1080 },
    "profile": "static"
  }
  </script>
  <style id="ix-theme">
    :root { --ix-color-bg: #0b0f17; --ix-color-fg: #f4f6fb; --ix-color-accent: #5b8cff;
            --ix-font-body: "Inter", system-ui, sans-serif; }
  </style>
</head>
<body>
  <template data-ix-slide id="title">
    <section class="title">
      <h1>Q3 Board Update</h1>
      <p data-ix-step="1">Revenue up 42%</p>
    </section>
    <aside data-ix-notes>Open with the headline number. Pause.</aside>
  </template>

  <template data-ix-slide id="chart" data-ix-transition="fade">
    <section>…</section>
  </template>

  <!-- OPTIONAL: fallback player so the file is viewable in any browser -->
  <script data-ix-fallback-player>/* ≤ 10 KB reference player */</script>
</body>
</html>
```

Rules:
- Each slide is a `<template data-ix-slide>` (inert until rendered, so scripts and media don't run at load).
- Slide order = document order, unless the manifest has a `slides` array.
- Per-slide CSS: `<style>` inside the template. Per-slide JS: `<script>` inside the template (profile ≥ `interactive`).
- Assets: `data:` URIs, or inline SVG. Hosts **MUST** ignore remote URLs under `static`/`interactive` profiles (§7).
- On import, the host explodes the flat deck into a package; on export, the reverse.

Why both: the package is right for large decks with video and fonts and for diffing in git; the flat file is right for "paste this from ChatGPT", email attachments, and LLM context windows.

---

## 4. Manifest (`deck.json`)

JSON, UTF-8, validated against a published JSON Schema (`https://impressionx.ai/schema/ixd/0.1/deck.schema.json`). **[A3]** domain.

```json
{
  "ixVersion": "0.1",
  "id": "urn:uuid:7f6c1f0e-3b5e-4c1a-9a62-0d5e2b8f1c11",
  "title": "Q3 Board Update",
  "subtitle": "FY26",
  "lang": "en",
  "dir": "ltr",
  "authors": [{ "name": "Example Author", "role": "author" }],
  "generator": { "name": "Claude", "version": "opus-5.5", "via": "mcp" },
  "created": "2026-11-26T06:00:00Z",
  "modified": "2026-11-26T07:10:00Z",
  "license": "CC-BY-4.0",
  "keywords": ["board", "finance"],

  "canvas": { "width": 1920, "height": 1080, "background": "var(--ix-color-bg)" },
  "profile": "static",
  "permissions": [],

  "theme": {
    "stylesheet": "theme/theme.css",
    "tokens": { "color.accent": "#5b8cff", "font.body": "Inter" },
    "colorScheme": "dark"
  },

  "defaults": {
    "transition": { "type": "fade", "duration": 300, "easing": "ease-out" },
    "layout": "content"
  },

  "slides": [
    { "id": "title",   "src": "slides/01-title/slide.html", "title": "Q3 Board Update" },
    { "id": "problem", "src": "slides/02-problem/slide.html",
      "notes": "slides/02-problem/notes.md",
      "transition": { "type": "morph" },
      "duration": 90, "hidden": false, "section": "Context" }
  ],

  "sections": [{ "id": "Context", "title": "Context" }],

  "fonts": [
    { "family": "Inter", "src": "theme/fonts/Inter-Var.woff2", "weight": "100 900", "license": "OFL-1.1" }
  ],

  "extensions": { "x-acme": { "brandKitId": "123" } }
}
```

### 4.1 Field reference

| Field | Req | Type | Notes |
|---|---|---|---|
| `ixVersion` | **MUST** | string `"MAJOR.MINOR"` | Spec version the deck targets (§12). |
| `id` | SHOULD | URN/UUID | Stable across edits; used for linking, sync, MCP. |
| `title` | **MUST** | string | |
| `lang`, `dir` | SHOULD | BCP 47 / `ltr\|rtl` | Default for all slides; slide may override. |
| `authors`, `created`, `modified`, `license`, `keywords` | MAY | | Dublin-Core-ish metadata. |
| `generator` | SHOULD | object | Which tool/AI produced it, and how (`mcp`, `export`, `manual`). Useful for provenance and debugging AI output. |
| `canvas` | **MUST** | object | §6. |
| `profile` | **MUST** | enum | `static` (default if absent in flat form) / `interactive` / `trusted`. §7. |
| `permissions` | MAY | string[] | Extra capabilities requested (§7.3). Ignored unless user grants. |
| `theme` | SHOULD | object | §5.3. |
| `defaults` | MAY | object | Default transition, layout, etc. |
| `slides` | **MUST** (package) | array | Ordered. Each: `id` (unique, `[a-z0-9-]+`), `src`, optional `title`, `notes`, `transition`, `duration` (s, rehearsal target), `hidden`, `section`, `lang`, `canvas` (override, discouraged). |
| `sections` | MAY | array | Grouping for navigator / agenda. |
| `fonts` | SHOULD if custom fonts | array | Bundled fonts the host registers before render. |
| `extensions` | MAY | object | Keys **MUST** start with `x-`. Hosts ignore unknown extensions. |

Unknown top-level fields **MUST** be ignored (forward compatibility), and **SHOULD** be preserved on save.

---

## 5. Slide authoring rules

### 5.1 Slide document

`slide.html` is an **HTML fragment** (no `<html>/<head>/<body>`), rooted in exactly one `<section>`:

```html
<section class="ix-layout-two-col" data-ix-lang="en">
  <h2>Where the revenue came from</h2>
  <div class="col">
    <ix-chart src="../../assets/revenue.json" type="bar"></ix-chart>
  </div>
  <ul class="col">
    <li data-ix-step="1">Enterprise +61%</li>
    <li data-ix-step="2">SMB +18%</li>
  </ul>
  <aside data-ix-notes>Enterprise is the story. SMB is fine.</aside>
</section>
```

The host wraps it into a full document at render time:

```
<!doctype html><html lang dir><head>
  <meta charset=utf-8>
  <meta http-equiv="Content-Security-Policy" content="…§8.2…">
  <link rel=stylesheet href="ix://deck/ix-base.css">      ← host reset + canvas rules
  <link rel=stylesheet href="ix://deck/theme/theme.css">
  <link rel=stylesheet href="ix://deck/slides/<id>/slide.css">
</head><body class="ix-slide"> {slide.html} <script src="ix://host/ix-runtime.js"> </body></html>
```

Rationale for fragment-not-document: AI output is shorter, theme injection is deterministic, and the host controls CSP and the runtime. **[Q1]** whether to also accept full documents.

### 5.2 Allowed content

- **HTML:** any standard element. Media (`<video>`, `<audio>`, `<img>`, `<picture>`, inline `<svg>`, `<canvas>`, `<math>`).
- **Forbidden in all profiles:** `<iframe>` / `<frame>` / `<object>` / `<embed>` pointing outside the package, `<base>`, `<meta http-equiv="refresh">`, `<form action>` to external URL, `<link rel=prefetch|preconnect|dns-prefetch>`. Host strips these on import and warns.
- **CSS:** full CSS (grid, container queries, `@keyframes`, filters, `@property`, View Transitions). `@import` only of package-relative URLs. `position: fixed` is relative to the slide canvas (the slide is its own document).
- **Units:** authors SHOULD use px relative to the canvas (1920×1080 px means 1 px = 1 canvas unit), or `cqw/cqh` (the canvas is a size container). `vw/vh` resolve to the canvas because each slide is its own viewport. **[A4]**
- **Custom elements:** the host MAY provide a standard library prefixed `ix-` (`<ix-chart>`, `<ix-code>`, `<ix-math>`, `<ix-qr>`, `<ix-embed-3d>`). These are available in **all** profiles because they are host code, not deck code. This is how `static` decks still get charts. **[Q2]** v0.1 component list.
- **Text:** real text, never text-as-image, so it is searchable, translatable, accessible, and editable by AI.

### 5.3 Theme

- `theme.css` defines **design tokens as CSS custom properties** with the reserved `--ix-` prefix:

| Token group | Examples |
|---|---|
| Color | `--ix-color-bg`, `--ix-color-fg`, `--ix-color-accent`, `--ix-color-muted`, `--ix-color-1…8` (data series) |
| Type | `--ix-font-heading`, `--ix-font-body`, `--ix-font-mono`, `--ix-size-h1…h4`, `--ix-size-body` |
| Space | `--ix-space-1…8`, `--ix-safe-area` (margin inside canvas) |
| Shape | `--ix-radius`, `--ix-shadow-1…3` |

- Slides **SHOULD** use tokens, not literal colors, so a theme swap restyles the whole deck (PowerPoint "Design" tab equivalent, and the main lever for AI "make it on-brand").
- `manifest.theme.tokens` mirrors key tokens in JSON so non-CSS tools (MCP, thumbnailers, PPTX exporter) can read them.
- **Layouts:** host ships standard layout classes `ix-layout-title`, `-section`, `-content`, `-two-col`, `-image-full`, `-quote`, `-blank`. Themes may restyle them. Equivalent to PPTX slide layouts, but only CSS.

### 5.4 Steps (builds)

- `data-ix-step="N"` (integer ≥ 1) marks an element hidden until step N. Multiple elements may share N. Step 0 = initial state.
- `data-ix-step-effect="fade|rise|scale|highlight|none"` (default `fade`). Effects are host CSS; authors may define their own via `[data-ix-step][data-ix-active]` selectors.
- `data-ix-step-out="M"`: element leaves at step M.
- Slide step count = max N. Navigation "next" advances steps before advancing slides.
- Script-driven steps: an interactive slide may declare `data-ix-steps="5"` on `<section>` and handle `ix:step` events itself (§9).

### 5.5 Speaker notes

Precedence (first found wins, others ignored with a warning):
1. `notes` path in manifest → Markdown (CommonMark + GFM tables), file `notes.md`.
2. `<aside data-ix-notes>` inside the slide (HTML or Markdown via `data-format="md"`). Never rendered on the canvas.

Notes MAY contain step markers `<!-- step:2 -->` so the presenter view highlights the current paragraph. Notes are never sent to the audience display or PDF unless "export with notes" is chosen.

### 5.6 Accessibility (SHOULD; host lints)

- Each slide has a title: first `h1/h2` or manifest `title`.
- `alt` on images, `aria-label` on canvases/charts, captions/`<track>` on video.
- Text contrast ≥ WCAG AA against computed background.
- Respect `prefers-reduced-motion`: host disables non-essential transitions and step effects when set.
- Reading order = DOM order.

---

## 6. Sizing and aspect ratios

- `canvas.width` / `canvas.height` in CSS px define the logical slide. Defaults: **1920×1080 (16:9)**.
- Presets the host offers: 16:9 (1920×1080), 16:10 (1920×1200), 4:3 (1440×1080), 1:1 (1080×1080), 9:16 (1080×1920, vertical/social), A4 landscape (1754×1240), custom.
- **Scaling:** the host renders each slide at canvas size and applies a uniform `transform: scale()` to fit the display, letterboxing with `canvas.letterbox` color (default black). Content never reflows between screens. This is the key guarantee PowerPoint users expect and responsive HTML lacks.
- High-DPI: host sets device pixel ratio so text stays crisp (render at native resolution, not bitmap scale).
- Per-slide `canvas` override is allowed but discouraged (breaks PDF/PPTX export uniformity). **[Q3]**
- **Safe area:** `--ix-safe-area` (default 64 px) marks margins that may be cropped by projectors; lint warns on text outside.

---

## 7. Profiles and permissions (capability model)

The single most important design decision: **decks declare what they need; users grant; host enforces.**

### 7.1 Profiles

| Profile | Deck JS | Network | Typical source | Default trust |
|---|---|---|---|---|
| `static` | None (all `<script>` stripped, `on*` attributes stripped). Host `ix-*` components work. | None | Most AI-generated decks, templates | Opens without prompt |
| `interactive` | Allowed, in sandbox. No network, no storage beyond session, no top navigation. | None | Live demos, simulations, quizzes, animated charts | Opens; JS runs; banner shows "interactive deck" |
| `trusted` | Allowed + whatever `permissions` the user grants | Only allowlisted origins | Live dashboards, API-driven slides, your own decks | Prompt on first open, remembered per deck `id` + signature |

If `profile` is missing: package → error (strict); flat form → `static`.

### 7.2 Downgrade rule

A user may always open a deck at a **lower** profile than declared (e.g. "open safely" renders an `interactive` deck as `static`). Authors SHOULD provide no-JS fallbacks (`<noscript>`, or `data-ix-fallback="assets/chart.png"` on the scripted element).

### 7.3 Permissions (trusted profile only)

```json
"permissions": [
  { "type": "network", "origins": ["https://api.example.com"] },
  { "type": "clipboard-write" },
  { "type": "camera" },
  { "type": "storage", "scope": "deck" },
  { "type": "mcp", "server": "salesforce", "tools": ["query"] }
]
```

Each is shown to the user in plain language and individually grantable. Never grantable from a deck: filesystem, Node/Electron APIs, `window.open` to arbitrary URLs, other decks' storage. **[Q4]** whether `mcp` permission (slides calling MCP tools live) belongs in v0.1.

---

## 8. Security and sandboxing (normative for ImpressionX; recommended for other hosts)

Threat model: a deck is **untrusted input**, like an email attachment. AI-generated content can contain injected payloads; templates downloaded from the web can be malicious.

### 8.1 Isolation

- Each slide renders in its own **sandboxed `<iframe>`** (or Electron `WebContentsView`) with `sandbox="allow-scripts"` (only for `interactive`/`trusted`) and **never** `allow-same-origin` together with `allow-scripts`. Deck JS therefore runs in an opaque origin: no access to host DOM, cookies, or other slides.
- Electron: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, no `preload` exposure to deck frames, `webSecurity: true`. Deny `will-navigate`, `new-window`, `permission-request` by default.
- Assets served via a **custom privileged-less protocol** `ix://<deck-id>/…` that resolves only inside that package. No `file://`.
- Presenter view, editor, and thumbnails use the same sandbox (thumbnails render with JS disabled unless profile allows).

### 8.2 Content Security Policy injected by host

`static`:
```
default-src 'none'; img-src ix: data: blob:; media-src ix: data: blob:;
style-src ix: 'unsafe-inline'; font-src ix: data:; script-src ix://host/;
connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'
```
`interactive`: adds `script-src ix: 'unsafe-inline' 'wasm-unsafe-eval'` for deck scripts; `connect-src 'none'` unchanged; `worker-src blob: ix:`.
`trusted`: `connect-src` = granted origins only.

`'unsafe-inline'` styles are allowed because inline styles are core to AI-authored HTML. **[Q5]** whether to permit `eval` in `interactive` (some chart libs need it).

### 8.3 Import sanitisation

On every open/import the host runs a sanitiser pass (DOMPurify-class) appropriate to profile, strips forbidden elements (§5.2), rewrites asset URLs to `ix://`, and logs what was removed in a "Deck health" panel. Remote URLs (`http(s)://`) in `static`/`interactive` are blocked and reported, with an offer to download them into `assets/` (only with user consent, since fetching is itself a tracking vector).

### 8.4 Integrity and signing (optional in v0.1)

`META-INF/integrity.json` lists SHA-256 of each entry, optionally signed (JWS / Sigstore). Hosts MAY use a valid signature from a trusted key to auto-grant previously approved `trusted` permissions. **[Q6]** signing scheme.

---

## 9. Runtime API (host ↔ slide)

Exposed in the slide frame by host-injected `ix-runtime.js` as `window.ix`, implemented over `postMessage`. Available to deck JS in `interactive`/`trusted`.

| Event (host → slide) | When |
|---|---|
| `ix:enter` `{ step, direction, mode }` | Slide becomes current. `mode` = `present` / `edit` / `thumbnail` / `print`. |
| `ix:leave` | Slide leaves. Slides MUST stop audio/video/timers. |
| `ix:step` `{ step, direction }` | Step changed. |
| `ix:pause` / `ix:resume` | Presenter paused, window hidden. |
| `ix:print` | Render final state for PDF; slide SHOULD jump to end state synchronously. |

| Call (slide → host) | Purpose |
|---|---|
| `ix.ready()` | Slide finished async setup (host waits up to 3 s before thumbnail/print). |
| `ix.next()` / `ix.prev()` | Request navigation (host may ignore). |
| `ix.setStepCount(n)` | Script-managed builds. |
| `ix.asset(path)` → URL | Resolve package asset. |
| `ix.state.get/set` | Per-deck, per-session key-value (quiz answers etc.). Persistent only with `storage` permission. |

Print/thumbnail determinism: in `print` and `thumbnail` modes, the host sets `prefers-reduced-motion: reduce` and freezes time after `ix.ready()`.

---

## 10. Transitions

Declared in manifest (`defaults.transition`, per-slide `transition`) or on the flat-form template (`data-ix-transition`).

```json
{ "type": "fade", "duration": 400, "easing": "cubic-bezier(.2,.8,.2,1)", "direction": "left" }
```

| Type | Behaviour |
|---|---|
| `none` | Cut. |
| `fade` | Cross-fade. |
| `slide` / `push` | Move in from `direction`. |
| `zoom` | Scale in/out. |
| `morph` | Elements with the same `view-transition-name` (or `data-ix-morph="key"`) on consecutive slides animate position/size/color between them. Implemented with the **View Transitions API**. PowerPoint Morph equivalent and a strong differentiator. **[A5]** host composites both slide frames to make this work across iframes. |
| `custom` | `{ "type": "custom", "css": "theme/transitions.css#swirl" }` named `@keyframes` pair (`ix-in-swirl`, `ix-out-swirl`). |

Transitions MUST be skippable and are disabled under `prefers-reduced-motion`. Transitions are presentation-only and never affect PDF output.

---

## 11. Assets and offline packaging

- All assets live inside the package. Relative URLs from a slide resolve against the slide's folder; `/assets/x.png` (leading slash) resolves to package root.
- Recommended formats: images WebP/AVIF/PNG/SVG/JPEG; video MP4 (H.264/AAC baseline for compatibility) or WebM; audio MP3/Opus; fonts WOFF2; data JSON/CSV; 3D glTF/GLB.
- Fonts: MUST be bundled for faithful offline render; manifest `fonts[].license` SHOULD be set. Host falls back to system fonts and warns.
- JS libraries (`interactive`): MUST be vendored into the package (`assets/lib/d3.min.js`). No CDN.
- Dedup: identical files SHOULD be stored once in `assets/` and referenced.
- Large media MAY be stored uncompressed (STORED) to allow streaming/seek from the zip.
- **[Q7]** linked (external, not embedded) large video for multi-GB decks.

---

## 12. Versioning and compatibility

- `ixVersion` = `MAJOR.MINOR`. 0.x = unstable.
- **MINOR**: additive only (new optional fields, elements, transition types). Older hosts ignore unknowns and still render.
- **MAJOR**: breaking. Hosts MUST refuse (or open read-only with warning) a deck with a higher MAJOR than supported.
- Hosts SHOULD write the lowest `ixVersion` whose features the deck actually uses (maximises compatibility).
- Unknown elements/attributes in slides are left for the browser to handle (HTML is itself forward-compatible).
- `x-` prefixed extension fields, `data-x-*` attributes, and `x-*` custom elements are reserved for vendors.
- The JSON Schema and a conformance test suite (sample decks + expected PNG renders) ship with each version. **[Q8]** governance (own repo + RFC process now; W3C Community Group later?).

---

## 13. AI and MCP integration (informative)

The format is designed so AI tools can work on it in three ways:

1. **Offline generation**: user asks any LLM for a deck; it outputs a flat `.ixd.html`. ImpressionX imports it, sanitises, and shows a health report. The spec SHOULD publish a compact **"LLM authoring guide"** (≤ 2k tokens) users can paste into any chat. **[Q9]**
2. **MCP**: ImpressionX runs an MCP server exposing deck operations: `deck.create`, `deck.get_manifest`, `slide.list`, `slide.get(id)`, `slide.upsert(id, html, css?, notes?)`, `slide.move`, `slide.delete`, `theme.set_tokens`, `asset.put`, `deck.render(id) → PNG` (so the model can see its output and iterate), `deck.validate`. Operations map 1:1 to package entries, which is why slides are separate files with stable `id`s. Full MCP API is a separate spec.
3. **Edit-in-place**: because slides are small HTML files with semantic tokens, an AI can restyle (change tokens), rewrite one slide, or translate (`lang`) without touching others.

Provenance: `generator` field plus optional per-slide `data-ix-generator` lets users see which slides were AI-written.

---

## 14. Export and interop (informative)

| Target | Approach | Fidelity |
|---|---|---|
| PDF | Chromium print of each slide at canvas size in `print` mode, one page per slide (option: one page per step). Optional notes pages. | High |
| Images (PNG/WebP) | Same render path as thumbnails. | High |
| Static HTML site | Flat deck + bundled player. | Full |
| PPTX | Each slide → full-bleed image + extracted text as hidden/alt text + notes. Optional "editable" mode maps simple layouts (title, bullets, image) to native shapes. | Lossy |
| PPTX / Google Slides import | Convert shapes to absolutely-positioned HTML, theme colors to tokens, notes to `notes.md`. | Best-effort |
| Markdown (Marp/Slidev) import | `---` separators → slides; frontmatter → manifest. | Good for text decks |
| Video (MP4) | Headless playback with per-slide `duration`. | High |

---

## 15. Comparison with existing formats (why these choices)

| | Reveal.js | Impress.js | Marp | Slidev | PPTX (OOXML) | **IXD** |
|---|---|---|---|---|---|---|
| Authoring unit | One HTML file, `<section>` per slide | One HTML file, `div.step` on 3D canvas | Markdown | Markdown + Vue | XML scene graph (shapes) | HTML fragment per slide |
| Fixed canvas + scaling | Yes (configurable size, scale-to-fit) | Infinite 3D canvas | Yes | Yes | Yes (EMU) | Yes, mandatory |
| Arbitrary HTML/CSS/JS | Yes, unsandboxed | Yes, unsandboxed | Limited HTML; no JS by default | Full Vue/JS, needs build | No | Yes, **sandboxed with profiles** |
| Offline single-file | Possible manually | Possible manually | Export HTML | Build output (folder) | Yes (zip) | Yes, both zip and flat by spec |
| Manifest/metadata | No (JS config) | No | Frontmatter | Frontmatter | Rich | JSON manifest + schema |
| Speaker notes | `<aside class=notes>` | Basic | Comments | Comments | Yes | `notes.md` or `<aside>` |
| Builds | Fragments | Steps = positions | Limited | `v-click` | Animation timeline | `data-ix-step` |
| Transitions | Built-in set | 3D camera moves | Limited (view transitions) | Built-in + custom | Rich, incl. Morph | Set + Morph via View Transitions |
| Security model | None | None | N/A | None (it's an app) | Macros are separate file type (.pptm) | First-class |
| Spec/standard | Library API | Library API | Tool | Tool | ISO/IEC 29500 | Open spec + schema |
| AI-friendliness | Good (HTML) | OK | Very good (MD) but limited | Medium (needs build) | Poor (verbose XML) | Designed for it |

**What we take from each:**
- **Reveal.js** — `<section>` per slide, fixed-size scale-to-fit, `<aside>` notes, fragment concept. We add packaging, a manifest and sandboxing, which Reveal lacks.
- **Impress.js** — proves the value of spatial/camera motion. We keep it out of v0.1 core; candidate extension `x-spatial` or a `zoom`/`morph` story. **[Q10]**
- **Marp** — Markdown is the fastest AI authoring path, and theme-as-CSS works. We accept Markdown as an *import* format and in notes, but keep HTML canonical because Markdown caps creativity, which is the whole point of ImpressionX.
- **Slidev** — component-driven slides are powerful. We get similar power with host-provided `ix-*` web components, without requiring a build step or a framework.
- **PPTX** — zip + manifest + parts, layouts/masters, themes, notes, Morph, macros quarantined into a separate trust tier. We copy the packaging pattern and the trust separation, not the XML object model.

---

## 16. Assumptions

| # | Assumption | Impact if wrong |
|---|---|---|
| A1 | Slides are documents, not a shape object model; the ImpressionX editor edits HTML (code + visual editing on top of DOM), not a separate scene graph. | If you want PowerPoint-style drag-everything editing for non-technical users, we may need a constrained "editable layout" subset with absolute positioning. |
| A2 | `.ixd` extension and `application/vnd.impressionx.deck+zip` MIME are free to use; IANA registration later. | Rename if conflict. |
| A3 | `impressionx.ai` domain hosts the schema. | Change URLs. |
| A4 | Each slide renders in its own frame, so `vw/vh` and `position: fixed` mean "the canvas". | If we switch to Shadow DOM for performance, these units break and need a rewrite rule. |
| A5 | Chromium (Electron) is the reference renderer; View Transitions, container queries, `@property` are available. Other viewers may degrade. | Fine for Electron; web viewer must target evergreen browsers. |
| A6 | Default canvas 1920×1080. | Easy to change. |
| A7 | One iframe per visible slide (current + next pre-rendered) is fast enough; thumbnails are cached images. | 200-slide decks with heavy JS may need a frame pool. |
| A8 | Target users are fine with JSON + HTML being the "source of truth" (git-friendly). | |

## 17. Open questions (need your call)

| # | Question | My lean |
|---|---|---|
| Q1 | Accept full HTML documents as slides, or only fragments? | Fragments only in package; importer converts full docs. |
| Q2 | Which `ix-*` components ship in v0.1? | `ix-chart` (Vega-Lite spec), `ix-code` (syntax highlight), `ix-math` (MathML/KaTeX), `ix-qr`, `ix-icon`. Defer 3D/maps. |
| Q3 | Allow per-slide canvas size? | No in v0.1. |
| Q4 | Allow slides to call MCP tools live (`mcp` permission)? | Yes, but v0.2, `trusted` only. Big differentiator (live data slides) but big attack surface. |
| Q5 | Permit `eval` in `interactive`? | Allow `wasm-unsafe-eval`, deny `unsafe-eval`. |
| Q6 | Signing: JWS with user keys, or Sigstore? | Defer to v0.3. |
| Q7 | External linked media for huge decks? | Defer. |
| Q8 | Governance: keep spec in an ImpressionX repo under an open license (CC-BY for spec, MIT for schema/reference player)? | Yes. Consider W3C CG once there's a second implementation. |
| Q9 | Publish an official "LLM authoring prompt" with the spec? | Yes, it drives adoption more than anything else. |
| Q10 | Spatial/Prezi-style canvas in core? | No; extension. |
| Q11 | Spec/format name: "IXD", "Open Slide Format", something vendor-neutral? A neutral name helps if you want Gemini/ChatGPT ecosystems to adopt it. | Vendor-neutral spec name, ImpressionX as reference implementation. |
| Q12 | Collaboration: will decks be stored as packages, or as a folder/DB with the package only as export? | Unpacked folder as working format (git-friendly), `.ixd` for distribution. |

---

## 18. Minimal valid examples

**Smallest valid flat deck:**
```html
<!doctype html><html lang="en"><head><meta charset="utf-8">
<script type="application/ixd+json" id="ix-manifest">{"ixVersion":"0.1","title":"Hello","canvas":{"width":1920,"height":1080},"profile":"static"}</script>
</head><body>
<template data-ix-slide id="hello"><section><h1>Hello, ImpressionX</h1></section></template>
</body></html>
```

**Smallest valid package:** `mimetype` + `deck.json` (with one slide entry) + that slide's `slide.html`.

---

## 19. Next steps (proposed)

1. Your decisions on Q1–Q12 (Q4, Q11, Q12 matter most).
2. Write `deck.schema.json` + 10 sample decks (incl. malicious ones) as the conformance suite.
3. Build the reference flat-deck player (≤ 10 KB) and the Electron sandbox spike to validate A4/A5/A7, especially cross-frame Morph.
4. Draft the LLM authoring guide and test it on Claude, ChatGPT and Gemini.
5. Draft the MCP server API spec (§13).
