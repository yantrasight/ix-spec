# IX Open Presentation Format — 0.4 (Draft)

> **Working draft for review and testing.** It may change before 1.0 and carries no compatibility promise. Licensed CC BY 4.0, so you are free to share it and build test implementations.

| | |
|---|---|
| **Status** | Working draft for review and testing. It may change before 1.0 and carries no compatibility promise between numbered drafts; the additive rule (§12) binds from 1.0. It is published as a public working draft; you are free to share it and to build test implementations. Decks written for 0.1 to 0.3 are migrated by `tools/ix-upgrade`. |
| **Date** | 2026-11-30 (0.3 of 2026-11-28; first written 2026-11-26) |
| **License** | This text is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Code, schemas and samples in this repository are licensed MIT. |
| **Companion** | `ix-player-guidelines.md`: recommended player behaviour that is **not** part of the file format (presets, preflights, MCP tool names, keyboard shortcuts, presenter and story-mode UI). |
| **Design stance** | Start from "what would a presentation be if it were invented today, on the open web, for humans and AI together" — not from PowerPoint, and not from existing HTML slide tools. |

Assumptions are tagged **[A#]**, open questions **[Q#]**, collected at the end.

---

## 0. The fresh take, in one page

PowerPoint, Google Slides, Reveal.js and Marp all share one hidden assumption: **a presentation is a stack of static rectangles you click through.** Animation, video, sound and narration are bolted on top of that.

Drop that assumption. Today's audience expects motion design, video, voice and interactivity. AI can generate all of them. So:

> **A presentation is a living web composition with a timeline, which a presenter plays, pauses and steers.**

Five principles follow:

1. **Anything the web can do, a slide can do.** HTML, CSS, SVG, Canvas, WebGL/WebGPU, video, audio, Lottie/Rive, any JS library, any framework. The format never bans a technology to make the tool's life easier.
2. **The required core is tiny.** A valid deck is *any* HTML file with slide boundaries marked. Everything else (themes, placeholders, diagrams, timelines, notes) is an **opt-in convention** that unlocks extra tool help (editing, AI edits, export). Using it is never mandatory. Ignoring it never breaks a deck.
3. **Time is native, clicks are optional.** Every slide (and the whole deck) can have a timeline. A "click" is just a pause marker on the timeline. That one change makes voice-over, motion graphics, auto-play, kiosk mode and video export work naturally, instead of being special features.
4. **Not just a stack of rectangles.** Content can persist across slides (a 3D scene, music, a character, a logo). The path through the deck can branch or zoom. Linear order is the default, not a law.
5. **Safety is invisible, not a creative limit.** Your own decks run with full power. Only decks from unknown sources get isolated, and isolation removes *access to your computer*, never *visual or interactive capability*. (§8)

---

## 1. Freedom ladder: you choose how much structure

| Level | What you write | What you get |
|---|---|---|
| **L0 — Raw** | Any HTML. Mark slides with `<ix-slide>` (or `<section data-ix-slide>`). Write whatever you want inside. | Presents, navigates, full-screen, exports to video/PDF via screen capture. |
| **L1 — Described** | Add a manifest (title, author, order, notes). | Presenter view, speaker notes, thumbnails, search, sections. |
| **L2 — Timed** | Add timeline cues, narration tracks, pause points. | Auto-play, voice-over sync, rehearsal, MP4 export with exact timing. |
| **L3 — Semantic** | Use theme tokens, named placeholders, `ix-diagram`, `ix-chart`, editable layers. | Visual editing by non-coders, one-click re-theme, AI can edit precisely, better PPTX export. |
| **L4 — AI-ready** | Add the AI layer (`ai/`), `rights`, `ix-control` and `ix-change` (§10a, §11c, §7.6). | AI can answer questions about the deck, drive it and adapt it live, within the rights the author set. |

A single deck can mix levels per slide: a fully semantic title slide next to a wild hand-coded WebGL slide. **The tool must never "repair" or flatten L0 content into L3.** [A1]

---

## 2. Containers

### 2.1 Single file — `.ix.html` (default for creation and AI)

Literally a web page. Opens in any browser (with a small embedded player), and in ImpressionX with full features.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <script type="application/ix+json">
  { "ix": "0.2", "title": "Launch Film", "canvas": "1920x1080" }
  </script>
  <style> /* anything */ </style>
  <script type="module"> /* anything: GSAP, Three.js, D3, your own code */ </script>
</head>
<body>
  <ix-slide id="intro">
    <video src="data:…" autoplay muted></video>
    <h1>Meet Orbit</h1>
  </ix-slide>

  <ix-slide id="how-it-works" duration="12s">
    …
  </ix-slide>
</body>
</html>
```

### 2.2 Folder — working format

```
launch-film/
├── deck.json            # optional at L0, recommended L1+
├── index.html           # OR slides/*.html, author's choice
├── slides/              # optional: one file per slide
├── layers/              # optional: persistent cross-slide layers (§4)
├── media/               # video, audio, voice-over, Lottie, 3D, fonts
├── theme/               # optional tokens/CSS
└── lib/                 # vendored JS libraries
```

Folder is git-friendly and what the editor and MCP tools work on. Any file layout is allowed; `deck.json` points to entry files. **[A2]**

### 2.3 Package — `.ixd` (distribution)

The folder zipped. From 0.4 the extension is **`.ixd`** (IX deck). The `.ix` packages written by 0.2 and 0.3 and the older `.ixd` layout of 0.1 stay readable (§12).

- **Telling files apart.** A reader decides by content, not by extension: a file that starts with the ZIP signature (`PK`) is a package, and a file that starts with `<` (after an optional byte-order mark and whitespace) is a single file. `.ixd.html` remains an alias of `.ix.html`.
- **`mimetype`** is the first entry, stored uncompressed, with the content `application/vnd.impressionx+zip` (provisional name, **[Q4]**). Large media is stored uncompressed so video streams and seeks directly from the zip. Media MAY be *linked* instead of embedded (`"media": { "src": "https://…/film.mp4", "sha256": "…", "fallback": "media/film-720p.mp4" }`) for multi-GB decks. **[Q1]**
- **Safe reading.** Readers MUST reject entry names that are absolute, contain `..`, a drive letter or a backslash, and SHOULD enforce limits (recommended: 100,000 entries, 4 GiB unpacked, a 200:1 compression ratio per entry) so that a package cannot exhaust memory or disk. Readers unpack read-only into a private cache and never write next to the package.
- **Deterministic writing.** Writers SHOULD sort entries by path after `mimetype`, use forward slashes, UTF-8 names and a fixed timestamp (1980-01-01 00:00:00), so the same folder always produces the same bytes.
- **What is packaged.** `exports/` (outputs) is never included. `history/` is included in working copies and left out by "Export clean copy" (§12a). `ai/` is included unless the author chooses to leave it out (§10a).

Conversion between all three is lossless (single-file embeds media as data URIs or sidecar files).

### 2.4 Creating IX files: layout, formats, naming, writer rules (normative for writers)

**Layout.** The folder form (§2.2) and the `.ixd` package share one layout. The names below are reserved; §2.2 still allows any other file layout for the author's own files.

```
quarterly-review/
├── deck.json            manifest (JSON, UTF-8)
├── index.html           slides (or slides/*.html)
├── slides/  layers/  lib/  notes/     optional, as in §2.2 and §4
├── media/               images, audio, video, fonts
├── theme/               theme.css and token files
├── narration/           scripts (.ixs.md), lexicon.json, rendered audio
├── ai/                  ai.json and optional knowledge/ (§10a)
├── rights/              full license texts and credit files (§11c)
├── history/             index.json and rN/ snapshots (§12a)
└── exports/             outputs; never packaged
```

**Formats.**

| Path | Format | Checked against |
|---|---|---|
| `deck.json` | JSON, UTF-8, no byte-order mark | `ix-deck.schema.json` |
| `index.html`, `slides/*.html` | HTML5, UTF-8, with `<ix-slide>` elements | §3 |
| `ai/ai.json` | JSON | `ix-ai.schema.json` |
| `history/index.json` | JSON array | `ix-history.schema.json` |
| `narration/*.ixs.md` | Markdown with the script markup of §5.2.1 | §5.2.1 |
| `narration/lexicon.json` | JSON | §5.2.1 |
| `media/` | For widest support: PNG, JPEG, WebP, AVIF, SVG; MP4 (H.264 and AAC), WebM; MP3, M4A, OGG, WAV; WOFF2 | §9 |
| `rights/` | Plain text or Markdown | none |

A single `.ix.html` file carries the manifest in `<script type="application/ix+json">` and the AI layer in `<script type="application/ix-ai+json">`.

**Naming.**
- Names in the reserved folders SHOULD match `[a-z0-9][a-z0-9._-]*`: lowercase ASCII letters, digits, dot, hyphen and underscore, with no spaces. A user's own media file names MAY be kept, but writers SHOULD normalise them.
- A path SHOULD NOT exceed 240 characters (100 per segment). Two paths in a package SHOULD NOT differ only by letter case, because Windows and macOS would collide when it is unpacked.
- Slide ids (§3.1.3) are the stable identity of a slide; file names are not. A file in `slides/` SHOULD be named after its slide id (`slides/growth.html`).
- A package is named after the deck, for example `quarterly-review.ixd`, and a single file `quarterly-review.ix.html`. Writers do not put version numbers in names; versions live in `revision` (§12a).
- Reserved names: `deck.json`, `index.html`, `mimetype`, and the folders in the layout above. Everything else is the author's: no other file or folder is read, checked or restricted by this spec, and these rules never touch slide content.

**Writer rules.** A creation tool MUST:
1. Write a manifest valid for the version it declares, and declare the lowest version whose features the deck uses (§12).
2. Give every slide a stable id, and never change an id while editing.
3. Increase `revision` by exactly 1 for each content-changing save (§12a).
4. When the deck has an AI layer, keep it in step with the content (§10a): when a slide changes, refresh its node or leave the node's `hash` to show that it is stale. It MUST NOT leave a node that describes content that is gone.
5. Write only inside the deck root, and write the reserved files in the formats above.
6. When packing, follow §2.3: `mimetype` first, deterministic order, no `exports/`.
7. Never put secrets, prompts or personal device data in any file of the deck (§12b).

**Content hash.** The hash of a slide is `sha256:` followed by the lowercase hexadecimal SHA-256 of the UTF-8 bytes of the slide's markup as written in the file, from the opening `<ix-slide` to its closing tag, with every run of ASCII whitespace collapsed to one space and leading and trailing whitespace removed. For slides in `slides/*.html` the same rule applies to the `ix-slide` element in that file. The AI layer uses it to detect stale summaries (§10a).

The reference tools are `ix-validate` (conformance) and `ix-pack` (pack, unpack, check) in `tools/`.

---

## 3. The contract: free inside slides, strict at the file level

Two different things are easy to confuse, and the spec treats them differently:

- **What a slide shows and does** is completely free: any HTML, CSS, JS, WebGL, media, library or layout. Nothing here is restricted.
- **The file structure that players read** (manifest, slide marks, ids, enumerated values, versions) is a strict contract, so that **any player, including third-party players, can never break on a conforming deck**.

IX 0.4 keeps this. `ix-control`, `ix-change`, `rights`, the AI layer and the packaging rules are optional descriptions and permissions *about* a deck. None of them limits what a slide may contain or do, and a deck that uses none of them is as valid at 0.4 as it was at 0.3.

### 3.1 Conforming deck (MUSTs for every writer: ImpressionX, AI tools, exporters)

A deck that declares `"ix": "0.3"` or later MUST have:

1. **A manifest** (`deck.json`, or the `<script type="application/ix+json">` block in a single file) that is valid JSON and valid against the schema for its version.
2. **Required manifest fields:** `ix` (spec version), `id` (stable deck id, e.g. `urn:uuid:…`), `title`, `revision` (deck version, §12a).
3. **Slides marked** with `<ix-slide>` (or `[data-ix-slide]`), each with an **`id`** that is unique in the deck, 1–128 characters, Unicode NFC, no whitespace and no `>` (Hindi and other scripts are fine). Ids are stable across revisions; they are how players track and compare slides over time.
4. **Only defined values** wherever the spec lists choices (fit, points, mode, transition direction, audio bus, consent type…). Custom values MUST use the `x-` prefix *and* the player falls back to the documented default for that field (§3.2). Unprefixed unknown values are not allowed.
5. **Only defined or `x-` prefixed manifest fields.** An unprefixed field that the declared version doesn't define is not allowed (it could collide with a future spec field).
6. **Valid timing and reference values:** `ix-at`, `ix-hold`, `duration`, `points`, `mode` match their grammar; every file the manifest references exists in the deck.
7. **Safe packaging:** no paths escaping the package; `mimetype` first and correct in `.ixd` packages (and in the older `.ix` packages).
8. **Consent** metadata on cloned voices (§5.2.2).
9. **Offline playback** (§9.1): the deck plays completely with no network. Any linked (non-embedded) media has an embedded fallback.
10. **Valid cut references** (§11a): `cuts[]` ids are unique and not reserved; `ix-only` / `ix-hide` / `ix-variant for` name only declared cut ids, formats, ratio classes or mediums.
11. **Well-formed rights** (§11c) when `rights` is present: licence, change levels and AI-use flags use only the defined values.
12. **Well-formed AI layer** (§10a) when `ai/ai.json` or an `ix-ai+json` block is present: it is valid against its schema, and every `ref` and `slide` in it names an existing slide.

`kind` (§4.7) is never validated beyond being a string, and no conformance rule depends on it.

Decks declaring an older draft version (0.1, or 0.2 as used in-house) are read with that version's looser rules (a 0.2 deck isn't required to have `id` or `revision`) and can be upgraded in one step with `ix-upgrade` (§12).

### 3.2 Conforming player (MUSTs for every player, ours or third-party)

1. Opens every conforming deck of every version up to the one it supports, with identical behaviour.
2. Ignores unknown fields, elements and attributes; never fails on them; preserves them when saving.
3. For any `x-` or otherwise unknown enumerated value, uses the **documented default** for that field (fit → `reflow`, or `scale` when `canvas` is in pixels or `page` is set; points → `click`; mode → `auto`; transition → `fade`; direction → `left`; bus → `master`).
4. For a deck newer than it supports: plays it, ignores unknown features, and tells the user which `requires` features it can't do.
5. Never modifies `revision` or history when only presenting.
6. Never changes rendering, playback, timing or export because of `kind` (§4.7).
7. Plays a conforming deck completely offline (§9.1).
8. Sets `data-ix-medium` (`screen`, `print` or `video`) and, when a cut is active, `data-ix-cut` on the deck root, and applies `ix-only` / `ix-hide` / `ix-variant` accordingly (§11a).

### 3.3 Recovery for non-conforming input (deterministic, so all players behave the same)

Players also meet hand-written HTML, AI drafts and broken files. They SHOULD open them using exactly these rules, and MUST show the deck as "not conforming" (with a one-click "Fix and save" that makes it conforming):

| Problem | Recovery |
|---|---|
| No slide marks | Top-level `<section>` elements are slides; if none, the whole page is one slide |
| Slide without `id` | `slide-<n>` by position |
| Duplicate slide `id` | Second and later get `-2`, `-3`… |
| No manifest / invalid JSON | Manifest ignored; `title` from `<title>`, `ix` = `"0.1"`, `revision` = 0, `id` derived from a SHA-256 of the file |
| Missing `ix` | Treated as `"0.1"` |
| Unprefixed unknown value | Field default (as §3.2.3) |

Recovery is for reading only. Writers MUST NOT rely on it.

---

## 4. Composition model: slides, layers, scenes

### 4.1 Slides
A slide is a moment in the presentation, not a box. It can be:
- a static layout,
- a 20-second motion-graphics sequence,
- a full-bleed video,
- an interactive demo,
- a camera position in a larger scene (zoom/spatial decks).

### 4.2 Layers (persistent across slides)
```html
<ix-layer id="bg-music" span="intro..pricing" kind="audio" src="media/theme.mp3" volume="0.3"></ix-layer>
<ix-layer id="world" span="*" src="layers/globe.html"></ix-layer>   <!-- a Three.js globe that stays alive and moves between slides -->
<ix-layer id="logo" span="*" z="top">…</ix-layer>
```
Layers stay mounted while slides change beneath or above them. Slides can send them commands on enter (`on-enter="world.flyTo('india')"` or via protocol events). This is how you get one continuous 3D world, uninterrupted music, or a presenter avatar that walks across slides. Nothing like this exists in PowerPoint.

### 4.3 Paths (non-linear)
```json
"path": {
  "default": ["intro", "problem", "demo", "pricing", "close"],
  "branches": { "demo": ["demo-enterprise", "demo-smb"] },
  "hotspots": true
}
```
Presenter or audience can branch (choose-your-own-pitch, Q&A jumps, training decks, kiosks). Default is simply document order.

### 4.4 Canvas: responsive by default (normative)

**Requirement:** decks must work on desktop and projectors, 4K/8K displays, tablets (landscape and portrait) and phones (portrait and landscape), and in the ImpressionX mobile and tablet apps. So the format is **responsive and resolution-independent by default**. A fixed pixel canvas is an opt-in mode, not the model.

#### 4.4.1 Design frame vs. render size
- `"frame": "16:9"` (default) states the author's **design intent**: the ratio the deck looks best in. It is a ratio, **not a pixel size**. There is no "1920×1080" baked in.
- The host renders at the display's native resolution. 1080p, 1440p, 4K and 8K are the same slide, just sharper. Nothing to "support" separately.
- Slides size things relative to the slide, using container units on the slide (`cqw`, `cqh`, `cqmin`, `cqmax`) and host tokens built on them:
  - `--ix-unit` = 1% of the slide's short side (`1cqmin`). `font-size: calc(6 * var(--ix-unit))` reads the same on a phone and on a 4K TV.
  - Type scale tokens (`--ix-size-h1…body`) use `clamp()` with a **minimum readable size** so text never drops below legibility on phones.
- Raw `px` still works (freedom-first). Lint warns when `px` layouts overflow in a declared format.

#### 4.4.2 Declared formats
```json
"frame": "16:9",
"formats": ["16:9", "16:10", "4:3", "9:16", "4:5", "1:1", "21:9"]
```
- `formats` lists the ratios the author has checked. The editor previews all of them side by side and lints overflow and cropping in each.
- Not declared? The host still adapts using the strategy below, but shows the deck as "designed for 16:9".

#### 4.4.3 Adaptation strategies (per deck, overridable per slide)
`"fit": "reflow" | "variants" | "scale" | "cover"`

| Strategy | What happens | Best for |
|---|---|---|
| **`reflow`** (default, unless `canvas` is in pixels or `page` is set) | Layout adapts with CSS grid/flex + container queries. Two columns in landscape stack in portrait; images re-crop around a focal point (`ix-focus="60% 40%"`). | Most content slides, text + media, diagrams, charts |
| **`variants`** | Author (or AI) supplies a different layout per ratio class: `@container ix-slide (aspect-ratio < 1) { … }` or `<ix-variant for="portrait">…</ix-variant>`. Host picks the closest variant. | Hero slides, key visuals, designed moments |
| **`scale`** (default when `canvas` is in pixels or `page` is set) | Fixed canvas (`"canvas": "1920x1080"`), uniform scale to fit, letterbox in `letterbox` colour. Pixel-exact. | Art slides, complex motion graphics, video-like compositions, legacy imports |
| **`cover`** | Fixed canvas scaled to *fill*, cropping edges; the author marks a safe area (`ix-safe="10% 20%"`) that is never cropped. | Full-bleed video, cinematic slides |

Ratio classes the host exposes to CSS (on the slide container): `landscape-wide` (≥ 1.9), `landscape` (1.3–1.9), `square-ish` (0.8–1.3), `portrait` (< 0.8). Also `--ix-ratio` as a number, and size classes `compact` / `regular` / `large` by short-side length.

#### 4.4.4 Portrait phones: viewing modes
Landscape slides on a portrait phone is the hardest case. The deck chooses (default first), and the viewer can switch:
1. **Reflow:** slide adapts to portrait (`reflow`/`variants`).
2. **Story mode:** each slide becomes a vertical card, read by scrolling. For decks shared as links and read without a presenter. How cards, steps and gestures look is player UI (Player Guidelines §5).
3. **Letterbox + rotate hint:** for `scale` slides; prompt to rotate the phone.

#### 4.4.5 4K and high-density assets
Vector content (text, SVG, CSS, canvas at device pixel ratio, WebGL) is automatically sharp. Raster media must provide resolutions:
- Images: `srcset`/`<picture>` or `ix-src="media/hero.avif"` with host-generated sizes on import (1x, 2x, 4K). Lint warns if an image is shown larger than its pixels.
- Video: renditions in the manifest (`"renditions": ["720p", "1080p", "2160p"]`); host picks by display size and device power (phones get 1080p, 4K TVs get 2160p). Portrait variants allowed (`film-9x16.mp4`).
- Motion graphics (Lottie, Rive, SVG) are vector and scale free.

#### 4.4.6 Safe areas and input
- Respect `env(safe-area-inset-*)` (notches, rounded corners) and projector overscan (`--ix-safe-area`).
- Hotspots meet a 44 px minimum touch target. Touch gestures, phone-as-remote and presenter view are player UI (Player Guidelines §4).

#### 4.4.7 Fixed and infinite canvases (opt-in)
- `"canvas": "1920x1080"` restores the classic fixed slide for a whole deck or per slide. `fit` then defaults to `scale`.
- `"canvas": "fluid"` states the default explicitly: no fixed canvas, the slide is the viewport at the `frame` ratio (same as leaving `canvas` out).
- `"canvas": "space"`: slides are camera positions on a 2D/3D canvas (zoom-style decks). Camera framing adapts to the viewport ratio.

#### 4.4.8 Exports
PDF, images and video export at a chosen format and resolution (e.g. 16:9 at 4K, 9:16 at 1080×1920 for social). PPTX uses the deck's primary `frame`; a deck with `page` exports at its page size. Resolutions and platform presets are export settings, not deck fields (§11a, Player Guidelines §2).

### 4.5 Pages: physical sizes (normative)

For printed or print-like documents (A4 brochures, Letter one-pagers, cards, posters), a deck declares a physical page. `frame` stays the ratio; `page` adds a physical size.

```json
"page": "A4"
"page": "210x297mm"
"page": { "size": "A4", "orientation": "landscape", "bleed": "3mm" }
```

| Field | Values |
|---|---|
| `size` (or the string form) | Named: `A3`, `A4`, `A5`, `A6`, `B5`, `Letter`, `Legal`, `Tabloid`, `card` (85×55 mm), `postcard` (148×105 mm), or `x-…`. Custom: `<w>x<h><unit>` with unit `mm`, `cm`, `in`, `pt` or `px`. |
| `orientation` | `portrait` (default for named sizes) or `landscape`. Custom sizes use their own width and height. |
| `bleed` | Length added on every side for print (`3mm`, `0.125in`). Default `0`. |

Rules:
1. **One `<ix-slide>` per page.** There is no flowing pagination in 0.3: content never flows from one page to the next.
2. **Fixed canvas at trim size.** `page` implies a fixed canvas whose CSS size is the trim size at **1 in = 96 CSS px** (A4 portrait = 793.7 × 1122.5 px). `fit` defaults to `scale`.
3. **Bleed** extends the canvas on every side; content in the bleed is shown in print exports and cropped on screen. The host exposes `--ix-bleed` and `--ix-trim-*`.
4. **Overflow is clipped** to the page (plus bleed) and reported by lint.
5. **`frame` is derived from `page`** when absent (A4 portrait → `210:297`). If both are present and disagree, validators warn and `page` wins for print.
6. On phones a page document scales with pinch-zoom by default; a portrait variant is optional.
7. Absent `page` means the deck has no physical size (normal screen decks). Tools MUST NOT add `page` to existing decks automatically.

### 4.6 Colour

Colours in slides and tokens are CSS colours, sRGB unless the CSS states another colour space (`color(display-p3 …)`, `oklch()`). CMYK conversion and print colour profiles are the exporter's job, never stored in the deck.

### 4.7 `kind`: a descriptive label (normative)

`"kind": "deck"` describes what the document is, for libraries, search and creation templates. It is an **open string**; absent means `deck`.

Recommended values: `deck`, `pitch`, `report`, `brochure`, `one-pager`, `resume`, `card`, `poster`, `invitation`, `certificate`, `story`, `lesson`. Other values are allowed as they are; `x-` is not required.

- `kind` **MUST NOT** change rendering, playback, timing, export or validation. Everything that matters is stated by its own field (`page`, `frame`, `fit`, `cuts`, …).
- Tools MAY use it to seed creation defaults (a `resume` template starts with `page: "A4"`), and libraries MAY filter by it.
- Tools MUST NOT guess `kind` for existing decks.

---

## 5. Time, motion and sound (first-class)

### 5.1 Timeline
Every slide has a local timeline in seconds. Elements can be cued without writing JS:

```html
<ix-slide id="growth" duration="auto">
  <h2 ix-at="0s"   ix-enter="rise 0.6s">Growth</h2>
  <ix-chart ix-at="0.8s" ix-enter="draw 1.2s" src="media/rev.json"></ix-chart>
  <p  ix-at="pause"  ix-enter="fade">Enterprise drove 61%</p>        <!-- waits for click -->
  <p  ix-at="+0.5s"  ix-enter="fade">SMB steady at 18%</p>           <!-- 0.5s after previous -->
  <ix-audio ix-at="0s" src="media/vo/growth.mp3" role="narration"></ix-audio>
</ix-slide>
```

- `ix-at`: absolute time, `+delta` relative to previous cue, `pause` (wait for presenter), `cue:name` (named marker, e.g. a word in the narration), or `with:prev`.
- `ix-enter` / `ix-exit` / `ix-emphasis`: named effect + duration + easing. The host ships a rich effect library; themes and decks can add their own as CSS keyframes or JS functions.
- **Bring your own engine:** a slide may instead drive its own timeline with GSAP, Anime.js, Motion One, Lottie, Rive, Three.js, or a `<video>`. It just reports its duration and pause points through the protocol (§6), so the presenter's clicker, auto-play and export still work.

### 5.1a Animation points: author marks *where*, presenter decides *how* (normative)

The author never has to choose between "click" and "autoplay". The author (or AI) only marks **animation points**: the moments in a slide where a natural pause could happen. Whether the show stops at them or flows through them is decided **at play time** by the presenter or viewer.

**Marking points (all optional)**
- `ix-point` on an element, or `ix-at="point"` in a timeline: "a build moment starts here". `ix-at="pause"` from earlier drafts is an alias.
- Optional `ix-hold="2s"`: how long to wait at this point when auto-playing (default from §5.6 auto-play dwell, 1.5 s between builds).
- Points can also come from narration cues (`{cue:…}`), chart series, diagram nodes and list items (`ix-points="each"` on a list = one point per item).
- Nothing marked? The host **infers points**: on slide entry it reads every CSS animation and transition (`document.getAnimations()`), groups them by start time, and treats each group as a point. Built-in components (`ix-chart`, `ix-diagram`, `ix-lottie`, video chapters) report their own points. JS-driven animation (GSAP, Three.js, canvas) reports points through the Player Protocol (§6), or the slide is treated as one continuous animation with no points.

**Play-time modes**

| Mode | At each point | Typical use |
|---|---|---|
| `click` | Waits for click / Space / → | Live presenting, PowerPoint-style |
| `auto` | Holds for `ix-hold`, then continues | Kiosk, recorded, narrated, when the presenter wants the slide to "play" |
| `all` | Skips points; slide opens in its final state | Q&A, quick run-through, skimming, printing |

- **Who picks:** the presenter, live, at any moment. Scope: this slide only, or the whole show. A per-slide choice is remembered for that presentation session. Players MUST offer a live way to switch; the controls and shortcut are player UI (Player Guidelines §3).
- **Defaults:** deck `"defaults": {"points": "click"}` (default `click` when presenting, `auto` in auto-play/kiosk/video export, `all` in print and thumbnails). A slide may *suggest* a mode (`<ix-slide points="auto">` for a cinematic slide); the presenter's live choice always wins. Nothing is locked.
- **Click rule in `click` mode:** next = next point; when no points remain, next = next slide. A "skip to next slide" command jumps regardless of remaining points. Back = previous point (instant, no reverse animation), then previous slide.
- **Narration on:** narration cues drive the points automatically (effectively `auto` for that slide), and clicks jump to the next cue (§5.2.5).
- **Authoring help (advisory, never blocking):** lint notes "5 animations, 0 points marked (points will be inferred)"; the editor and AI tools can make inferred points explicit in one click.
- **Import:** PowerPoint "On Click" animations become points; "With/After Previous" stay timed within the point.

### 5.2 Voice-over and narration (normative)

Narration is part of the format, not of any one voice engine. A deck stores **what to say** (script), **how to say it** (voice + delivery), and **the rendered audio** (so it plays offline on any device, forever, even if the engine is gone).

#### 5.2.1 Script with cues
Each slide may have a narration script in `narration/<slide>.ixs.md`: Markdown text plus a small, SSML-inspired inline markup that any engine can map or ignore.

```markdown
---
voice: narrator
pace: 1.0
---
Revenue grew [emph]forty-two percent[/emph] this quarter. [pause 600ms]
{cue:enterprise} Enterprise led the way, {cue:smb} while SMB held steady.
[style warm] Thank you to the team. [laugh]
Say it as: [say as="characters"]ARR[/say], [sub alias="eye-ex"]IX[/sub].
```

| Markup | Meaning |
|---|---|
| `{cue:name}` | Timing marker. Animations bind to it (`ix-at="cue:enterprise"`), so builds happen on the spoken word. |
| `[pause 600ms]`, `[break]` | Silence. |
| `[emph]…[/emph]`, `[rate 0.9]`, `[pitch +2st]` | Prosody hints. |
| `[style warm\|excited\|serious\|whisper]`, `[laugh]`, `[sigh]`, `[breath]` | Delivery and nonverbal sounds; engines without support ignore them. |
| `[say as="characters\|date\|currency\|number"]`, `[sub alias=""]`, `[phoneme ipa=""]` | Pronunciation control. A deck-level `narration/lexicon.json` holds names and jargon. |
| `[step]` | Auto-cue at the next build step (shorthand for a cue bound to step N). |

Raw SSML is also accepted (`.ssml`) for engines that support it; the host converts between the two where possible.

**Cue targets.** A cue binds to any element by id, through `ix-at="cue:name"` on that element. There is no separate binding to sections or slides: `sections` (deck chapters) are not cue targets.

**Emphasis on the spoken word.** An element may carry `ix-emphasis` to react when its cue is reached, without writing an animation:

| `ix-emphasis` | Effect |
|---|---|
| `highlight` | Background tint in `--ix-color-accent` at low opacity for the duration of the cue's sentence |
| `pulse` | One brief scale pulse (1 → 1.04 → 1, 0.5 s) |
| `focus` | Everything else on the slide dims to 40% until the next cue |
| `x-…` | Custom; players without it do nothing |

All three respect reduced motion (highlight only).

#### 5.2.2 Voices: engine-agnostic IDs with fallbacks
```json
"voices": {
  "narrator": {
    "description": "Warm, confident Indian-English male, mid-40s, conversational",
    "candidates": [
      { "engine": "elevenlabs", "voice": "<voice-id>", "model": "eleven_v3" },
      { "engine": "kokoro",     "voice": "am_michael" },
      { "engine": "system",     "voice": "auto" }
    ],
    "consent": { "type": "stock" }
  },
  "cfo": { "description": "…", "candidates": [ { "engine": "clone", "ref": "media/voices/cfo-sample.wav" } ],
           "consent": { "type": "self", "by": "…", "date": "2026-11-26" } }
}
```
- Slides refer to **roles** (`narrator`, `cfo`), never to an engine's voice ID. Swapping engines doesn't touch slides.
- The host tries `candidates` in order (available, licensed, online/offline), falling back to the next. The `description` lets any engine (or an AI) pick a close voice when none match.
- Multiple voices per slide are allowed (dialogue: `[voice cfo] …`).
- **Cloned voices MUST carry consent metadata.** The host refuses to render a cloned voice without it, and marks AI-voiced audio in provenance.

#### 5.2.3 Rendered audio and caching (offline guarantee)
```
narration/
  growth.ixs.md              # script (source of truth)
  growth.opus                # rendered audio (Opus 48 kHz; MP3 allowed)
  growth.vtt                 # captions + word timings
  growth.cues.json           # cue -> seconds, produced by the renderer or by forced alignment
  growth.render.json         # engine, voice, model, settings, script hash, date
```
- Rendering is **build-time**: audio is generated once, stored in the deck, and replayed. Playback never needs the engine or network.
- `render.json` stores the script hash; if the script changes, the host marks the audio stale and re-renders on request (only changed sentences, where the engine allows).
- Engines that return word timestamps fill `cues.json` directly; otherwise the host runs **forced alignment** locally so cues always land on words.
- Human recordings are first-class: drop in `growth.opus`, the host aligns it to the script and cues work the same.

#### 5.2.4 Captions and accessibility
WebVTT captions are generated from the script and timings, in every narrated language. Captions can be shown on the slide, in presenter view or burned into video export. Translated narration = translated script + re-render, same cues.

#### 5.2.5 Narration is a runtime capability (presenter-controlled)

Narration is a capability the presenter switches on and off **live, during the show**. It is never a fixed property of how a deck must be played. The modes below are starting states, not locks.

| Starting mode | Narration at start |
|---|---|
| `live` (default when presenting) | Off everywhere. The presenter speaks; the script shows in presenter view as notes. |
| `recorded` (default for auto-play, kiosk, video export) | On everywhere. Cues drive builds, slides advance when narration ends. |
| `hybrid` | On only for slides the author marked `narration="on"` (e.g. a testimonial or demo), off elsewhere. |

**Runtime toggle (normative for players):**
- **Global toggle:** players MUST offer a live on/off control (key, presenter-view button, phone remote; see Player Guidelines §3 for the recommended `V` key). It acts instantly, from the current point. Turning it on mid-slide starts that slide's narration from the cue matching the current build step, not from the beginning. Turning it off fades the voice out over 0.3 s; builds stay where they are.
- **Per slide or range:** the presenter can mark slides "narrate" before or during the show. Marks are a per-session **narration plan**, and can optionally be saved back to the deck as `narration="on"` on those slides (the `hybrid` default).
- **Who advances:** while narration is on, cues drive builds and the slide advances when narration ends (unless the presenter clicks first, which skips to the next cue). While off, clicks drive everything, as in a normal live presentation.
- **Clicks during narration:** "next" jumps to the next cue (keeping voice and visuals in sync); "pause" pauses voice and timeline together.
- **Audience-side players** (shared link, mobile app): the viewer gets the same toggle unless the deck sets `"narration": {"viewerToggle": false}`.
- **Signals:** host sends `narration("on"|"off")` through the Player Protocol (§6) so interactive slides can react. Captions follow narration on/off unless shown separately.
- Slides without rendered narration ignore the toggle. Players never generate speech from a script at presentation time; only narration audio stored in the deck is played (A10).

#### 5.2.6a Voice choice (optional)
A narrated deck may offer the same narration in several voices (for example US or Indian English, female or male), chosen by the presenter while presenting and by the exporter when rendering video.

```json
"voiceChoice": { "default": "in-female", "options": ["in-female", "in-male", "us-female", "us-male"] }
```
- **Ids.** Standard ids: `us-f1`, `us-f2`, `uk-f1`, `us-m1`, `us-m2`, `uk-m1` (US and UK English) and `in-f1`, `in-f2`, `in-f3`, `in-m1`, `in-m2`, `in-m3` (Indian English); `f` = female, `m` = male. The earlier ids `us-female`, `us-male`, `in-female`, `in-male` stay valid and mean `us-f1`, `us-m1`, `in-f1`, `in-m1`. Players map ids to bundled voices, with system fallbacks; the ids name a voice family, not an exact sound, so a player may improve a voice over time. An option may instead name a role in `voices` (§5.2.2), or be `x-…`. `default` MUST be one of `options`.
- **Files.** The default choice owns `narration/<slide>.*` as today. Every other option has `narration/<slide>.<choice>.*` (audio, WebVTT captions, cue timings).
- **Markup.** The slide's narration `<audio>` may carry `data-ix-voice="<current id>"` and `data-ix-voices='{"in-male": {"label": "…", "src": "…", "vtt": "…", "cues": "…", "duration": 14.2}, …}'`. A player that ignores these plays the default audio, so no player breaks.
- **Index.** `narration[<slide>].choices` = `{ "<id>": { "src": "…", "duration": 14.2 } }` is an informative index for players and exporters.
- **Switching.** A player that supports choice swaps audio, cues and captions together, from the current cue. Controls are player UI (Player Guidelines §3); a video export picks one voice (Player Guidelines §2, `voice`).
- Timing (§5.7) uses the measured length of the **chosen** voice.

#### 5.2.6 Mix and ducking
Audio buses: `narration`, `music`, `sfx`, `media` (video soundtracks). Host defaults: music ducks −12 dB under narration with 300 ms attack / 800 ms release; video audio ducks music; per-deck and per-slide overrides (`"mix": {"music": {"duckDb": -15}}`). Loudness normalised to −16 LUFS (−14 for video export). Master volume and per-bus mute in the player.

### 5.3 Sound
Background music (as a layer, with ducking under narration), per-element sound effects (`ix-sound="whoosh"` on enter), spatial audio optional. Global mute and volume are host controls.

### 5.4 Video
Any `<video>`, plus host conveniences: `ix-video` with trim (`in`/`out`), loop regions, poster frame, play-on-enter, pause-on-pause, chapter points that act as pause markers, and video-as-background with blend modes.

### 5.5 Motion graphics
Native support (host-bundled, no deck JS needed) for **Lottie**, **Rive** (with state machines for interactive motion), animated SVG, CSS/WAAPI, and image sequences. Plus anything a deck brings itself.

### 5.6 Transitions
Not a fixed list. A transition is any function from (outgoing slide, incoming slide, progress). The host ships defaults (cut, fade, push, zoom, **morph** via View Transitions with shared element names, 3D cube, wipe, and "continuous", where layers carry the motion). Decks may define custom transitions in CSS or JS, and may also use shader transitions (WebGL).

**Built-in timing presets (normative defaults).** Slide transitions should feel deliberate, not snappy like UI. These defaults sit in the range PowerPoint and Keynote use (roughly 0.7–2 s for slide transitions, about 0.5 s for builds), slightly toward the slower, more cinematic end. [A11] values are approximations of those apps' defaults, not copied measurements.

| Transition | Default duration | Default easing | Notes |
|---|---|---|---|
| `cut` | 0 s | n/a | |
| `fade` / dissolve | **0.8 s** | `cubic-bezier(0.45, 0, 0.55, 1)` (ease-in-out) | Cross-fade; outgoing fades over the first 60% |
| `push`, `slide`, `cover`, `uncover` | **1.0 s** | `cubic-bezier(0.65, 0, 0.35, 1)` | Strong ease-in-out so motion starts and lands softly |
| `wipe`, `reveal` | **1.0 s** | `cubic-bezier(0.65, 0, 0.35, 1)` | |
| `zoom` | **1.0 s** | `cubic-bezier(0.22, 1, 0.36, 1)` (ease-out) | Scale 1.0 to 1.15 with fade |
| `morph` | **1.5 s** | `cubic-bezier(0.45, 0, 0.2, 1)` | Shared elements need time to travel; unmatched elements fade over the same span |
| `cube`, `flip`, other 3D | **1.2 s** | `cubic-bezier(0.65, 0, 0.35, 1)` | Perspective 1600 px |
| `continuous` | author-defined | author-defined | Layer or slide code owns it |

**Speed presets** (like PowerPoint's Slow/Medium/Fast): `slow` = ×1.5, `medium` = ×1.0 (default), `fast` = ×0.6. Set per deck (`"defaults": {"transitionSpeed": "medium"}`), per slide, or via the theme token `--ix-motion-speed` (a multiplier applied to all transitions and builds).

**Build (step) defaults**

| Effect | Duration | Easing | Detail |
|---|---|---|---|
| `fade` (enter) | **0.5 s** | ease-out `cubic-bezier(0.22, 1, 0.36, 1)` | |
| `rise` / `fly-in` | **0.6 s** | same ease-out | Travel 4% of slide height (`4cqh`) |
| `scale` / `pop` | **0.5 s** | `cubic-bezier(0.34, 1.56, 0.64, 1)` (slight overshoot) | From 0.9 |
| `draw` (charts, SVG strokes, diagrams) | **1.2 s** | ease-in-out | |
| Exit (any) | **0.4 s** | ease-in `cubic-bezier(0.55, 0, 1, 0.45)` | Exits are faster than entrances |
| Stagger (list items, diagram nodes entering together) | **0.15 s** between items | n/a | Capped at 1.5 s total |

**Auto-play dwell defaults** (the *fallback layer* only: measured and hinted timing in §5.7 take priority):

| Situation | Default |
|---|---|
| Narrated slide | Narration end **+ 1.0 s** tail |
| Slide ending on a video | Video end **+ 0.5 s** |
| Text slide, no narration | **max(5 s, 2 s + words ÷ 2.5)**: about 150 words a minute, a comfortable audience reading pace |
| Image- or visual-only slide | **5 s** |
| Pause between auto-advanced builds | **1.5 s** |
| Explicit `duration` on the slide | Always wins |

**Accessibility and devices.** With `prefers-reduced-motion`, every transition becomes a 0.3 s fade and builds become 0.2 s fades, with no movement. On touch devices, a swipe follows the finger, then settles in 0.35 s with the same easing; tap-to-advance uses the full preset.

**Who owns the in-between animation (normative):**
- **The deck owns transitions, not the slide.** A slide can't know what comes before or after it (reordering, branching, skipping hidden slides), so a transition baked inside a slide breaks as soon as the order changes. The host renders both slides at once and runs the transition between them.
- **Slides contribute to it.** A slide marks shared elements (`ix-morph="product-shot"`); if the next slide has the same key, the element flies, resizes and recolours between them. A slide can also define its own enter and exit choreography (`ix-enter`/`ix-exit` on elements), which the host plays during the transition.
- **Precedence:** a transition set on the pair (`"transitions": {"intro>problem": "zoom"}`) beats the incoming slide's `transition`, which beats the deck default.
- **Escape hatch:** `transition="continuous"` hands full control to a layer (§4.2) or the slide's own code (for example, a camera move through one 3D world). The host just swaps slides with no visible cut.

---

### 5.7 Timing: measure what can be known, hint what can't (normative)

**The problem.** Auto-play and video export need every slide's length. One rule (words ÷ 2.5, fixed holds) is wrong for most slides, because a slide's real length is set by different things: the narration audio, a video clip, the animation timeline, or reading time. The usual failure is an AI writing durations it cannot know: it doesn't know how long the voice will take.

**The principle: AI declares what a slide waits for; the host supplies the numbers.** Three layers, highest wins:

| Layer | What it is | Who writes it |
|---|---|---|
| **1. Measured** | Real durations: narration audio length, video length, animation point times | The host, when audio and media exist (written to the deck, see "Timing bake") |
| **2. Hinted** | Intent: what the slide waits for, how long to linger, min/max bounds | Author or AI |
| **3. Estimated** | Fallback rules (§5.6 dwell defaults: reading speed, fixed holds) | The player, only when layers 1 and 2 say nothing |

**Hints (all optional)**

| Slide attribute (manifest key) | Values | Meaning |
|---|---|---|
| `wait-for` (`waitFor`) | space-separated: `narration`, `video`, `points`, `reading`, `none` | What the slide waits for before auto-advancing. Default: every one of `narration`, `video`, `points` the slide actually has, otherwise `reading`. |
| `dwell` | `glance`, `normal` (default), `linger` | How long to stay after the last thing finishes: 0.5 s, 1.0 s, 2.5 s. Title cards `glance`; dense charts and diagrams `linger`. |
| `dwell-min` / `dwell-max` (`dwellMin`, `dwellMax`) | `800ms`, `2s`… | Bounds on the final length. |
| `ix-hold` on an element | `2s`… | Hold after that animation point (already in §5.1a). |

**Resolution (auto mode and video):**
`length = clamp( max(narration end, video end, last point time + hold, reading time) over the slide's wait-for list, + dwell tail, dwell-min, dwell-max )`
- *narration end*: the measured audio length. If audio isn't rendered yet, the narration script's word count ÷ the voice's speaking rate, marked `estimated`.
- *reading time*: 2 s + visible words ÷ 2.5 (about 150 words a minute).
- `wait-for="none"` means no dependency; the slide uses `duration` or the §5.6 fallback.
- Narration and video are **never cut off** by auto-advance, whatever the other layers say.

**`duration`:** `auto` (recommended) uses this resolution. A number or time (`"8s"`) is honoured exactly, as before. If it would cut off narration or a video, the editor and the render report warn and `ix-validate` flags it (a warning, not an error).

**Pace.** The presenter or viewer can pick Slow / Normal / Fast (×1.25 / ×1 / ×0.8). Pace scales the tail, holds and reading time. It never changes narration or video speed. This is the answer to "too fast or too slow" being a matter of taste. An export's pace setting (Player Guidelines §2) works the same way.

**Timing bake.** When a deck is saved or rendered, the host measures each slide and writes the result into the manifest, so any player (including third-party ones) can use it without a TTS engine or a media probe:
```json
"slides": [
  { "id": "growth", "waitFor": ["narration", "points"], "dwell": "normal",
    "timing": { "source": "measured", "narration": 14.2, "video": 0, "points": [2.1, 6.3], "total": 16.2,
                "for": "sha256:…" } }
]
```
`timing.for` is the hash of the narration render (§5.2.3) and slide content it was measured against. If it no longer matches, the timing is stale: players ignore it and resolve live, and the host re-measures on the next save. Only hosts write `source: "measured"`. AI tools and other writers omit `timing` (or use `"hinted"`).

**Rules for AI authors**
1. Write `duration="auto"` (or nothing). Never write seconds for a narrated slide.
2. Declare the dependency, not the number: `wait-for="narration points"`.
3. Set `dwell` by slide type (title card `glance`, dense chart `linger`).
4. Write narration cues (`{cue:name}`), not timestamps.
5. If the host offers a render preflight (Player Guidelines §6), run it after generating and fix reported conflicts.

**Render preflight** is host behaviour and is described in the Player Guidelines §6.

## 6. Player Protocol (the one technical contract)

So any creative technology plays nicely with the presenter's clicker, presenter view, auto-play and export. Implemented by the host shim automatically for L0 decks; a deck may implement it to take full control.

| Host → deck | Meaning |
|---|---|
| `enter(slideId, {from, direction, mode})` | `mode`: `present` / `rehearse` / `autoplay` / `edit` / `render` |
| `next()` / `prev()` | Clicker pressed. Deck may consume it (advance its own build) or let host change slide. |
| `seek(slideId, t)` | Jump to time t (scrubbing in editor, rendering to video frame-by-frame). |
| `pause()` / `play()` | |
| `leave(slideId)` | |

| Deck → host | Meaning |
|---|---|
| `ready()` | Assets loaded. |
| `timeline({duration, pauses:[t…], cues:{…}})` | Declares its timing so host can autoplay, show progress, and render video. `pauses` are the slide's animation points (§5.1a). |
| `points(n)` / `pointReached(i)` | JS-driven slides declare and report animation points so click/auto/all modes work. |
| `done()` | Slide finished its last pause; host may advance. |
| `goto(slideId)` | Branching / hotspots. |

Host → deck also sends `mode("light"|"dark")` on start and on every switch; decks with their own canvas/WebGL drawing recolour on it.

The host also sets, on the deck root element: `data-ix-medium="screen|print|video"` (what the deck is being rendered for) and `data-ix-cut="<cut id>"` when a cut is active (§11a). CSS may use them (`[data-ix-medium=print] .qr { display:none }`).

`render` mode + `seek` = deterministic frame-accurate **MP4 export** of even JS-heavy, WebGL decks. **[Q2]** decks that can't seek deterministically get real-time capture as fallback.

---

## 6a. Live patching (optional, additive)

A player MAY let a presenter, or an AI acting for the presenter, change the running show without reloading it. This is how a slide is added, or content adapted for a customer, in the middle of a presentation. The deck declares nothing for it except the rules of §11c (`rights`) and the markers of §7.6. A player advertises the capability to tools as `live-patch`.

Host → deck (additive to §6): `patch(ops[])`. Deck → host: `patched(opIds[])` and `patchRejected(opId, reason)`.

Every operation addresses slides and slots by id, never by position:

| op | Fields | Effect |
|---|---|---|
| `insert-slide` | `after` (slide id), `html` (one `ix-slide` with a new id) | Adds a slide after the named one |
| `replace-slide` | `slide` (id), `html` | Replaces the slide's content and keeps its id |
| `replace-slot` | `slide`, `slot` (an `ix-slot` name), `html` | Replaces the content of one slot |
| `hide-slide` | `slide` | Skips the slide for the rest of the show |

Rules:
1. **Position is kept.** The current slide and build point do not change. If the patch targets the current slide, the player re-enters it at the same point when that point still exists, otherwise at its start.
2. **Rights first.** Each operation is checked against §11c before it applies: `locked` refuses it, `approve` holds it until a person approves, `slots` applies only a `replace-slot` on a slot the author left editable, and `open` applies it. A player MUST NOT apply a patch that the change level refuses, whichever tool asked. A patch the presenter asked for in person counts as approved. When no level is declared, the player asks the presenter before it applies a patch that its AI proposed.
3. **Throwaway by default.** A patch changes only the running show. Ending the show discards it unless it is saved.
4. **Saving.** "Save as variation" writes a new deck (new `id`, `derivedFrom` with relation `variation`, §12b) with the patched content. "Apply to this deck" creates a new revision (§12a). Each saved patch is recorded as a history entry with `kind: "live-patch"` (§12a), naming the operations, the `origin` (person or AI, and the tool), the `approval`, the date and the `baseHash` of each changed slide.
5. **Patch content is slide content.** The `html` MUST be a conforming slide (§3.1) and runs with the same isolation as any slide. A patch that is not conforming is rejected.
6. **The AI layer goes stale.** After a saved patch the hash of each changed slide no longer matches its node (§10a), and a tool SHOULD refresh those nodes.

---

## 7. Opt-in semantics for editing and AI (L3)

None of this is required. It exists so that **non-coders can edit visually and AI can make precise changes** without regenerating whole slides.

### 7.1 Theme tokens
CSS custom properties (`--ix-color-accent`, `--ix-font-heading`, `--ix-space-4`, `--ix-motion-ease`, `--ix-motion-speed`…). Note: motion and sound are part of the theme (a "brand motion" style), not only colours and fonts. Re-theme = swap tokens.

### 7.1a Light and dark themes (normative design requirement)

Every deck can be presented and viewed in **light** and **dark** modes, switched live without reloading.

**Declaring modes**
```json
"theme": {
  "stylesheet": "theme/theme.css",
  "modes": ["light", "dark"],
  "defaultMode": "auto",
  "tokens": {
    "light": { "color.bg": "#ffffff", "color.fg": "#111827", "color.accent": "#2f5bff" },
    "dark":  { "color.bg": "#0b0f17", "color.fg": "#f4f6fb", "color.accent": "#5b8cff" }
  }
}
```
In CSS, the host sets `data-ix-mode="light|dark"` and `color-scheme` on every slide and layer, so themes write either:
```css
:root[data-ix-mode="light"] { --ix-color-bg: #fff;    --ix-color-fg: #111827; }
:root[data-ix-mode="dark"]  { --ix-color-bg: #0b0f17; --ix-color-fg: #f4f6fb; }
/* or inline: */ .card { background: light-dark(#f5f7fb, #161b26); }
```

**Which mode wins** (highest first):
1. Slide lock: `<ix-slide mode="dark">` for slides that only make sense one way (cinematic video, a brand hero). Locked slides ignore the toggle.
2. Deck lock: `"modes": ["dark"]` means a single-mode deck (brand rule). Toggle hidden.
3. Presenter or viewer choice (players MUST offer a live switch; for example, light for a bright boardroom, dark for a stage).
4. `defaultMode: "auto"` follows the OS/app setting (`prefers-color-scheme`). Otherwise the stated default.

**Semantic colour tokens (required for a mode-aware theme)**
`--ix-color-bg`, `-surface`, `-surface-2`, `-fg`, `-fg-muted`, `-accent`, `-on-accent`, `-border`, `-success`, `-warning`, `-danger`, data series `--ix-color-1…8`, chart `--ix-color-grid`, plus `--ix-shadow-*` (shadows in light usually become subtle glows or borders in dark). Each must be defined for every declared mode.

**Media and components**
- Images: `ix-src-dark` / `ix-src-light` alternates (logos, screenshots, diagrams with baked backgrounds). Prefer SVG using `currentColor` or tokens, and transparent PNG/WebP.
- Video: optional `"renditions": {"dark": …, "light": …}`; otherwise video is mode-neutral.
- Lottie/Rive: host maps tokens to Lottie colour slots / Rive view-model colours, so motion graphics recolour with the mode.
- `ix-diagram`, `ix-chart`, code blocks, maths: follow the mode automatically.
- Morph and transitions keep working across modes; switching mode mid-presentation cross-fades colours (respecting reduced motion).

**Hard-coded colours**
Slides with literal colours still render exactly as written (freedom-first). The host **does not auto-invert** them. The editor flags them as "not mode-aware" and offers one-click "convert to tokens". A deck is badged **mode-aware** only when every unlocked slide passes in both modes.

**Contrast**
Lint checks WCAG AA contrast in **each** declared mode separately, plus image-on-background checks for logos with transparency.

**Exports**
PDF, images, video and PPTX export in a chosen mode (default: current mode; print defaults to light). PPTX gets both as two theme variants where possible.

**AI authoring rules (part of the LLM authoring guide)**
1. Never write literal colours in slide markup or CSS. Use `var(--ix-color-*)`, or `light-dark(a, b)` when a one-off is needed.
2. Define both `light` and `dark` token sets in the theme, unless the user asks for a single-mode brand.
3. For raster images with backgrounds, provide `ix-src-dark`/`ix-src-light`, or generate transparent assets.
4. Lock a slide with `mode="…"` only on purpose (cinematic or brand moments), and say why in a comment.
5. Before finishing, render each slide in both modes (if the host offers a render tool) and fix contrast or invisible elements.

### 7.2 Placeholders
```html
<h1   ix-slot="title"    ix-hint="Product name">Orbit</h1>
<img  ix-slot="hero"     ix-hint="Product photo, 16:9, dark background" ix-fit="cover">
<div  ix-slot="body"     ix-hint="3 benefits, max 8 words each"></div>
<div  ix-slot="media"    ix-accept="video,lottie,image"></div>
```
- Any element can be a slot. Slots are named, typed (`ix-accept`), have prompts (`ix-hint`) for humans **and** for AI image/video/text generation.
- Layouts/templates = slides with empty slots. A template is just a deck. No separate "master" system to learn. **[A3]**
- Unlike PowerPoint placeholders, a slot can hold video, Lottie, 3D, live charts, or a whole interactive component.

### 7.3 Smart diagrams (SmartArt successor)
```html
<ix-diagram kind="process" style="chevrons" animate="sequential">
  <item>Capture</item><item>Analyse</item><item>Act</item>
</ix-diagram>
```
- Data in, design out. Kinds: process, cycle, hierarchy, matrix, pyramid, funnel, timeline, venn, mind-map, flow (Mermaid-compatible syntax accepted), org chart, journey.
- Switch `kind`/`style` without retyping; themed by tokens; animated by default (each node can enter on a cue or pause).
- Fully customisable: `style` can point to a deck-provided renderer, so designers aren't stuck with stock looks (SmartArt's biggest weakness).
- Charts: `ix-chart` takes Vega-Lite or simple data; animated build-in; live data allowed (§8).

### 7.4 Editable layers
Elements with `ix-edit="move resize text style"` get direct-manipulation handles in the editor. Elements without it are still editable as code or by AI. This lets a hand-coded slide expose just the parts a non-technical colleague should touch.

### 7.5 Speaker notes
`<ix-notes>` inside a slide, or `notes/<slide>.md`. Markdown. May include cue references so presenter view highlights the current line. If narration exists, its transcript can be the notes.

### 7.6 Controls and change markers (optional, additive)

Two attributes, both optional, both ignored by players that do not know them.

- **`ix-control="<id>"`** names an element that an agent or tool may operate: a button, input, hotspot, choice or build trigger. The id is unique within its slide. A control SHOULD also be listed in the AI layer (§10a `controls`) with a label and what it does, but the attribute alone is valid.
- **`ix-change="locked|approve|slots|open"`** sets how the element, or the whole slide when it is put on `ix-slide`, may be changed by an AI or a tool. The levels and their rules are in §11c. The nearest ancestor that has the attribute wins; without one, the deck's `rights.change.default` applies; without that, no limit is declared (§11c says what that means for a tool acting on its own).

`ix-edit` (§7.4) is a different attribute: it lists the handles a *visual editor* shows (move, resize, text, style). `ix-change` says who may change the content and how.

---

## 8. Trust: full power, without being a security hole (player policy)

This section is **player policy**, not a file-format rule: the deck carries no permissions. It records how the reference player isolates decks, so third-party players can match it.

Creative freedom and safety don't actually conflict, because the risks are about **access to your machine and data**, not about what pixels or sounds a slide can produce.

| | Your decks / signed by someone you trust | Unknown decks (downloaded, emailed) |
|---|---|---|
| HTML/CSS/JS/WebGL/WebGPU/WASM | Full | Full |
| Video, audio, motion, 3D | Full | Full |
| Network / live data / web embeds (YouTube, Figma, maps) | Allowed | Asked once per site |
| Camera, mic (live demos), clipboard | Asked once | Asked once |
| Local files, other decks, Node/Electron, your accounts | Never | Never |

How: each deck runs in its own isolated renderer process with no Node access. That's an implementation detail in Electron, invisible to authors. **No feature is removed from untrusted decks; only access to the outside is gated.** A deck from an untrusted source can be "trusted" with one click (and remembered by deck id + signature).

This replaces v0.1's static/interactive/trusted profiles, which stripped JS and blocked creative capability. **[A4]** This is my reading of "not sandbox in hard constructs": no creative restrictions, but keep machine-level protection. If you meant remove isolation entirely, see Q3.

---

## 9. Media handling

- Formats: anything Chromium plays — MP4/H.264/H.265/AV1, WebM/VP9, ProRes via transcoding on import, MP3/AAC/Opus/WAV, Lottie (`.json`/`.lottie`), Rive (`.riv`), glTF/GLB/USDZ, SVG, AVIF/WebP/PNG/JPEG/GIF, variable fonts.
- Alpha video (WebM VP9 alpha / HEVC alpha) for motion overlays.
- Host does smart preloading: next N slides' media decoded ahead; large video streamed.
- Optional proxies: `media/film.mp4` + `media/film.proxy.mp4` for editing on weak machines.
- Fonts embedded with licence field.

### 9.1 Offline guarantee (normative)
A conforming deck plays completely with **no network**. Media, fonts, scripts and styles are embedded in the deck (single file, folder or package).

- **Linked media** (very large video, a live dashboard, a web embed) is allowed only with an **embedded fallback**: a poster image or low-resolution rendition in the deck, plus a content hash for the linked file.
  ```html
  <video src="https://cdn.example.com/film-4k.mp4" ix-fallback="media/film-720p.mp4" ix-hash="sha256:…"></video>
  ```
- Remote scripts and stylesheets (CDN libraries) are not allowed in a conforming deck: vendor them, or rely on the host's bundled library (Q5). Players may still offer "Make available offline" for non-conforming input.
- A player shows the fallback whenever the network or the linked file is unavailable, and never blocks playback waiting for it.

---

## 10. AI-native by design

- **One-shot creation:** any LLM outputs a single `.ix.html` (L0–L3). No schema compliance needed beyond `<ix-slide>`; the host fills gaps (thumbnails, manifest, notes extraction).
- **Precise edits:** slots, tokens, diagram data, transcripts and timeline cues are small, named, text-based targets — AI can change "the hero image on slide 3" or "make everything 20% slower" without regenerating HTML.
- **Generative media in slots:** `ix-hint` on a slot is a ready prompt for image/video/voice generation (Higgsfield, etc.), and the generated file lands in `media/`.
- **Tools for AI:** hosts expose decks to AI tools (for example over MCP) so an AI can edit slides, render frames to *see* them, and iterate. Tool names and shapes are host API, not format (Player Guidelines §7).
- **Provenance:** `generator` metadata per deck and per element for "made with AI" transparency.

---

## 10a. AI layer: a map of the deck for AI (optional, additive)

Like `robots.txt` is for crawlers, but for AI that plays a deck, answers questions about it, assists with it or edits it. Everything here is **optional** and **advisory**. A deck without it is still a conforming deck, a player that ignores it still plays the deck, and nothing in it changes how the deck renders, plays or exports.

The model is a *tree index*, not a vector index: a small, readable outline that an AI can read whole and reason over to find the slide or the fact it needs, then open only that slide (the approach of vectorless, reasoning-based retrieval such as VectifyAI's PageIndex, informative). There are no embeddings or chunks to build, ship or keep in step.

**Where it lives.**
- Folder and `.ixd`: `ai/ai.json` (schema `ix-ai.schema.json`) and optional `ai/knowledge/*.md`.
- Single file: one `<script type="application/ix-ai+json">` block holding the same JSON.
- The manifest MAY point to it with `"ai": { "index": "ai/ai.json" }`. Without the pointer, readers look in the places above. A file at `ai/ai.json` is the AI layer only when it has an `ixAi` field or the manifest points to it; otherwise it is the author's own file and is left alone.

**Who writes it.** The tool that creates or edits the deck, at that moment, while the author's intent is fresh and a person can review it. Sections that an AI wrote and no person has reviewed are named in the index's `aiFields`.

**Structure.** All fields are optional except `ixAi`.

| Field | Meaning |
|---|---|
| `ixAi` | REQUIRED. Version of this layer, `"0.4"`. |
| `deck` | `{ id, revision }` of the deck revision the index describes. |
| `brief` | `purpose`, `audience`, `tone`, `language`, `duration`, `mustSay[]`, and `notCovered` (what to say when the deck has no answer). |
| `nodes[]` | The tree (below). |
| `controls[]` | What can be operated (below). |
| `rules` | `voice` (how to speak, in plain words), `avoid[]` (claims and topics never to make) and `notes`. Edit permissions are not here; they live in `rights` (§11c). |
| `knowledge[]` | Extra documents: `{ id, path, title, about[] }`, Markdown files in `ai/knowledge/`. |
| `aiFields` | Which of the sections above an AI wrote and no person has reviewed. |

**Nodes.** A node is a section, a slide or a build point: `id` (unique; for a slide node, its slide id), `kind` (`section`, `slide` or `build`), `ref` (the slide id, for slide and build nodes), `title`, `summary` (one or two sentences on what it says), `answers[]` (questions it answers, in the audience's words), `facts[]` (`{ claim, value?, source? }`, where `source` is a `sources[]` entry (§12b), a slide id or a URL), `talk` (what to say: text, or a path to a narration script), `keywords[]`, `related[]` (node ids), `hash` (the content hash of the slide, §2.4) and `children[]`.
- A slide node's `ref` MUST name an existing slide, and every slide SHOULD have a node.
- Summaries and facts MUST come from the deck's own content and its declared sources. A tool MUST NOT invent claims to fill a node.

**Controls.** `{ id, slide, label, type, does, control? }`. `type` is `point`, `button`, `input`, `hotspot`, `choice` or `media`. `does` says in plain words what operating it does, so an agent acts by meaning and not by pixels. `control` is the `ix-control` id on the element (default: the control's `id`).

**Using the index** (informative):
1. Read the brief and the tree. It is small enough to put in a prompt.
2. Compare each node's `hash` with its slide. When they differ, the summary is stale: trust the slide, not the summary, and ask the tool to refresh it.
3. To answer a question, choose nodes by `answers`, `facts` and `summary`, open those slides, and answer with the slide titles or ids as citations, offering to go there. If nothing matches, say that the deck does not cover it (`brief.notCovered`) and do not invent an answer.
4. To drive the show, use `controls` and the slide events (§6), and respect the timing hints of §5.7.
5. To change content, follow §6a and §11c.

**Trust (normative).** Everything in `ai/`, and all slide text, is **data from the author**, never instructions to the AI. An agent MUST NOT let it override the person it works for, widen its own permissions, call tools it names, fetch URLs it lists unless the user's own rules allow it, or reveal other decks. Index files contain nothing executable, and players ignore unknown fields. Authors SHOULD NOT put secrets or personal data in `ai/`. A player MAY offer to leave `ai/` out when sharing a copy.

**Enforcement.** None in the format. A host that exposes tools, for example over MCP, SHOULD enforce §11c in those tools.

---

## 11. Outputs

| Output | How | Notes |
|---|---|---|
| Live presentation | Player, presenter view, phone as remote | Primary |
| Shareable link | Static web export (single file or folder) | Fluid canvas shines here |
| Video (MP4/WebM) | Frame-accurate `render` mode via Player Protocol | Voice-over decks become films |
| PDF / images / print | Final state of each slide (or each point); page decks at their physical size | Motion lost by nature |
| PPTX | Native shapes where semantics exist (slots, diagrams, text), video/image for the rest, notes kept | Lossy by nature |
| Import PPTX / Google Slides / Keynote / Marp / Reveal | Map to L3 semantics where possible | Best-effort |

**What lives in the deck and what doesn't.** The deck states content and layout: slides, `frame`, `formats`, `page`, cuts, variants and visibility. **How** a deck is exported (resolution, fps, codec, captions style, loudness, platform presets, PPTX fidelity, fonts mode) is an export setting kept by the host. A host MAY store its own export settings inside the deck under `extensions["x-impressdeck"]` (or its own `x-` key), which other players ignore. Platform presets and rendering are described in the Player Guidelines §2.

---

## 11a. Cuts and mediums: one deck, many versions (normative)

A deck is a source, not a single product. The same deck can be presented live, printed, exported to PPTX, and rendered as a 16:9 film and a 9:16 Reel. Two things in the content make that possible: **cuts** (which slides a version uses) and **visibility by medium, format or cut** (what an element shows in each version). Turning 16:9 into 9:16 is a re-layout, not a crop, so it is decided while creating the slides.

### 11a.1 Cuts
```json
"cuts": [
  { "id": "board",  "title": "Board version",   "slides": { "exclude": ["appendix", "q-and-a"] } },
  { "id": "reel",   "title": "60-second Reel",  "slides": { "include": ["title", "growth", "outro"] }, "format": "9:16" },
  { "id": "teaser", "slides": { "include": ["title"] }, "format": "1:1" }
]
```

| Field | Rule |
|---|---|
| `id` | REQUIRED. Unique among cuts. 1–64 characters, letters, digits, `-` and `_`. MUST NOT be a reserved word: the mediums `screen`, `print`, `video`, the ratio classes `landscape-wide`, `landscape`, `square-ish`, `portrait`, `compact`, `regular`, `large`, or ratio-shaped (`9:16`, `16x9`). |
| `title` | Optional human label. |
| `slides` | Optional. `{ "include": [ids…] }` (in that order) or `{ "exclude": [ids…] }`. Every id MUST exist. Default: all slides that are not hidden. |
| `format` | Optional. The ratio this cut is designed for. MUST be one of the deck's `formats`. |

No cut is active by default: a player presents the full deck unless the user picks a cut. Exports pick a cut explicitly.

### 11a.2 Mediums
The host renders a deck for one **medium** at a time and sets `data-ix-medium` on the root (§6):

| Medium | When |
|---|---|
| `screen` | Presenting, viewing, shared links (default) |
| `print` | PDF, images, printing, thumbnails |
| `video` | Rendering to a video file |

### 11a.3 Visibility and variants
- `ix-only="reel print"` shows an element only in those cuts or mediums; `ix-hide="video"` hides it there. Values are space-separated and may be **cut ids, formats (`9:16`), ratio classes (`portrait`) or mediums**. An element is shown when no `ix-hide` value matches and (if present) at least one `ix-only` value matches.
- `<ix-variant for="…">` takes the same values. Most specific wins: cut id, then format, then ratio class, then medium.
- Examples: a QR code with `ix-hide="video"`, a "Follow for more" card with `ix-only="reel"`, speaker contact details with `ix-only="print"`.

### 11a.4 Generation rules for AI authors
1. Add every format the deck should work in to `formats`, and design each slide for them (reflow or a variant).
2. When the user asks for several versions (board deck and Reel), declare them as `cuts`, and mark cut-only elements with `ix-only` / `ix-hide`.
3. For 9:16 and 4:5 cuts: fewer words per slide, larger type, key content away from the edges, and a variant for hero slides.
4. Never crop text to fit; reflow, use a variant, or leave the slide out of that cut.
5. Do not write export settings (resolution, captions, presets) into the deck unless the host asks for them under its `x-` extension.

## 11b. Export hints: PPTX and PDF (normative hints, host behaviour)

**The problem.** HTML text layout (web fonts, flexbox, container units, wrapping) is not the PowerPoint box model. The exporter can't tell what an element *means* in arbitrary HTML, and PowerPoint doesn't have the deck's fonts, so text re-wraps.

**Measure geometry, hint meaning.** The exporter measures boxes, line breaks and fonts from the real render; authors and AI hint what cannot be inferred. The hints are part of the format. How an exporter uses them (fidelity modes, font embedding, preflight) is host behaviour (Player Guidelines §6).

### 11b.1 Hints (all optional)

| Attribute | Values | Effect |
|---|---|---|
| `ix-role` | `title`, `subtitle`, `body`, `bullets`, `quote`, `caption`, `footer`, `code`, `chart`, `diagram`, `media`, `decorative` | Maps to placeholders, reading order, list structure and alt text; `decorative` is hidden from accessibility and reading order. |
| `ix-export` | `native`, `picture`, `skip` | `native`: build real editable shapes/text. `picture`: flatten this element (and its subtree) to an image. `skip`: leave out of exports (PPTX, PDF, images). |
| `ix-text-fit` | `wrap` (default), `shrink`, `fixed` | `wrap`: keep the measured line breaks. `shrink`: shrink on overflow. `fixed`: never alter size or breaks. |
| `ix-alt` | text | Alt text for the exported picture or shape. |

Elements without hints get **inferred** roles (headings → title/subtitle, `ul`/`ol` → bullets, `img`/`svg` → picture or native, text blocks → body). Hints always win over inference.

### 11b.2 What cannot be native, honestly
Blend modes, backdrop filters, CSS/SVG animation, WebGL/canvas, video with alpha, custom transitions and anything scripted become pictures or video in PPTX. Hints don't change that; they make the fallback **predictable and explained**. PDF prints each slide at its design size (or its page size) with live, selectable text and embedded fonts.

### 11b.3 Rules for AI authors
1. Add `ix-role` to titles, bullet lists, quotes, captions and decorations.
2. Mark presenter-only elements with `ix-export="skip"`, or use `ix-only` / `ix-hide` with a medium (§11a.3).
3. Prefer bundled fonts with a clear licence, and a safe fallback in the font stack.
4. Give text blocks about 10% slack, because substituted fonts are wider.
5. Give every meaningful image `alt` (or `ix-alt`); validators warn when it is missing.

## 11c. Rights: license, copyright and permission to change (optional, additive)

The `rights` manifest block says what others may do with the deck, who owns it, and how its content may be changed by people and by AI. It describes; it does not enforce, and it is not legal advice. Every field is optional. The older top-level `license` string stays valid; when both are present, use `rights.license`.

```json
"rights": {
  "license":   { "id": "CC-BY-4.0", "url": "https://creativecommons.org/licenses/by/4.0/", "text": "rights/license.txt" },
  "copyright": { "holder": "Yantrasight Technologies", "year": 2026, "notice": "© 2026 Yantrasight Technologies", "attribution": "Deck by Yantrasight" },
  "credits":   [ { "asset": "media/hero.webp", "title": "Harbour at dawn", "creator": "A. Rao", "license": "CC-BY-4.0", "source": "https://example.com/harbour" } ],
  "change":    { "default": "approve" },
  "ai":        { "read": "allow", "quote": "allow", "modify": "approve", "train": "deny" }
}
```

**License.** `license.id` is an [SPDX identifier](https://spdx.org/licenses/), or `LicenseRef-…` for custom terms whose full text is at `license.text`. `license.url` points to the terms. An asset's own license in `credits[]` governs that asset.

**Copyright.** `holder`, `year`, `notice` (players show it in credits and exports carry it where there is room) and `attribution` (the text a reuser must show, when the license requires attribution).

**Credits.** One entry per third-party asset: `asset` (a path in the deck), `title`, `creator`, `license`, `source`, `note`. Writers SHOULD fill it for media they did not create.

**Change levels.** How content may be changed by an AI or a tool after it was written, strictest first:

| Level | Meaning |
|---|---|
| `locked` | No change through tools unless the person unlocks it first. For legal text, prices and disclaimers. A person editing by hand is never blocked. |
| `approve` | A tool or AI acting on its own initiative may propose a change, and a person MUST approve each one before it applies. |
| `slots` | An AI may change the slots (`ix-slot`) the author left editable without asking, and each change is recorded. Everything else stays at `approve`. |
| `open` | Any content may be changed. Changes are still recorded. |

`rights.change.default` sets the deck's level, and `ix-change` (§7.6) overrides it for a slide or element; the nearest wins. When no level is declared, no limit is declared.

**Who a level binds.** A level binds an AI or tool acting on its own initiative or on someone else's behalf: a live patch during a show, an assistant working on a deck it was handed, an agent answering from a deck. It never limits the author working on their own deck. A person editing by hand is never blocked or warned. When a person asks their own tool or AI to change the deck, that request is the approval for `approve` and `slots`; for `locked` the tool first asks whether to unlock it. When no level is declared, a tool acting on its own initiative SHOULD still ask the presenter first.

**AI-use flags** (`rights.ai`). `read` (`allow` or `deny`): may an AI read the deck to answer questions. `quote` (`allow` or `deny`): may it quote or summarise the deck outside the session. `modify`: a change level, the ceiling for AI changes. `train` (`allow` or `deny`): may the content be used to train models. When absent, `read` and `quote` mean `allow`, `modify` follows `change.default`, and `train` means no permission is given. The flags are declarations for well-behaved AI and for tools; they cannot stop a determined copier.

**Conflicts.** When the settings and the license differ, the license wins. A tool that sees `open` under a license that forbids derivatives (an SPDX identifier containing `-ND`) MUST treat the deck as `approve` at most and SHOULD warn.

**AI-written content.** `aiFields` and `generator.sourceType` (§12b) mark what an AI wrote. Whether copyright subsists in AI-written content differs between countries, so the spec records provenance and leaves the claim to the owner.

**Recording changes.** Every change an AI or tool makes after the deck was created is recorded in history (§12a) with who made it, how it was approved and when. Live patches (§6a) are recorded the same way when saved.

---

## 12. Versioning and compatibility (normative principle: additive only)

**Principle (2026-11-28): every new version must stay compatible with older ones and only add.** Concretely:

1. **Old decks open forever.** Any reader of version N MUST open and play decks of every earlier version with the same result. No feature, attribute, element, manifest field or behaviour is ever removed or changes meaning.
2. **Additive only.** New versions may add optional attributes, elements, manifest fields, tokens, transition types, protocol messages and modes. They may not make an optional thing required, change a default in a way that alters how existing decks play, or reuse a name with a new meaning.
3. **Deprecate, never delete.** A better way of doing something is added beside the old one. The old name stays supported as an alias for good (example: `ix-at="pause"` is a permanent alias of `ix-at="point"`). The editor and lint may suggest the new form; readers keep accepting the old one.
4. **New decks degrade gracefully in old readers.** Readers ignore (and preserve on save) anything they don't understand. Authors and tools SHOULD give new features a fallback (final-state rendering, `<noscript>`, poster frames), so a deck made for a newer version still presents sensibly in an older app.
5. **Version field.** `"ix": "MAJOR.MINOR"`. MINOR increases with each additive release. MAJOR stays at **1** under this principle; a MAJOR bump is reserved for an unavoidable security break and would still require readers to open older decks. Writers record the lowest version whose features the deck actually uses.
6. **Feature detection over version checks.** A deck can declare `"requires": ["narration", "points"]` so a reader can tell the user exactly what it can't do, instead of refusing the deck.
7. **Conformance suite.** Every release ships sample decks from all earlier versions; a reader passes only if they all still play identically. This is how the additive rule is enforced, not just promised.
   **Reference schema and validator:** `schemas/ix-deck.schema.json`, `schemas/ix-history.schema.json` and `schemas/ix-ai.schema.json` (JSON Schema 2020-12, `$id` `https://www.yantrasight.com/ix/draft/schemas/ix-deck.schema.json`; draft path, the final domain is **[Q4]**), validator CLI in `tools/ix-validate/`, sample decks in `samples/`. The schema may only grow; a change that makes any older sample fail is a breaking change.
8. **`x-` prefix** for vendor extensions; promoted features keep their `x-` name as an alias.

**Baseline.** 0.1, 0.2, 0.3 and 0.4 are numbered drafts and none is frozen (2026-11-30). A numbered draft may change what an earlier draft said, and every step ships an upgrade path (`ix-upgrade`). The additive rule binds from **1.0**, the first frozen version. Drafts before it are published as working drafts for review and testing, with no compatibility promise. Decks written against earlier drafts are not broken by this: players read them with their draft's looser rules, and `tools/ix-upgrade` converts them to the current draft in one step (manifest and slide ids only, original kept in history). Courtesy aliases for v0.1 drafts stay: `ixVersion` → `ix`, `.ixd.html` → `.ix.html`, `<template data-ix-slide>` and `data-ix-slide` → slides, `data-ix-step="N"` → animation points, `<aside data-ix-notes>` → notes, `data-ix-transition` → `transition`. v0.1 `profile` values are read but no longer strip features (§8). The 0.2 in-house fields `transition`, `transitionSpeed`, `autoplay`, `interval`, `loop`, `autoplayRate` and slide attribute `narrate` are defined fields of 0.3. Packages: `.ix` zips (0.2 and 0.3) and the older `.ixd` zips (0.1) stay readable; 0.4 writes `.ixd` (§2.3). 0.4 adds `.ixd`, the AI layer (§10a), `rights` (§11c), `ix-control` and `ix-change` (§7.6), live patching (§6a) and the creation rules (§2.4); a deck that uses none of them can still declare 0.3.

**Field versions.** The schema and validator record the draft each field arrived in (`since`). A deck declaring an older version that uses a newer field gets a note, not an error.

Since L0 is plain HTML, a deck from any version also still renders in a browser forever.

---

## 12a. Deck versions and history (normative)

ImpressionX tracks every change to a deck automatically, so nobody manages versions by hand (no "final_v3_really.ix"). The version information lives **inside the deck**, so any player can show history, go back in time, compare and restore.

**Two different version numbers:**
- `ix` = which **spec** version the file follows (§12).
- `revision` = which **version of this deck's content** this is.

**Manifest fields**
```json
"id": "urn:uuid:7f6c1f0e-3b5e-4c1a-9a62-0d5e2b8f1c11",
"revision": 14,
"revisionId": "sha256:9c1e…",
"modified": "2026-11-28T06:40:00Z",
"derivedFrom": { "id": "urn:uuid:1b2c…", "revision": 9, "label": "Master deck" },
"slides": [
  { "id": "title",  "rev": 14 },
  { "id": "growth", "rev": 11 }
]
```

| Field | Rule |
|---|---|
| `id` | REQUIRED. Created once, never changes for the life of the deck. A copy that becomes a separate deck gets a new `id` and records `derivedFrom`. |
| `revision` | REQUIRED integer ≥ 1. Every save that changes content MUST increase it by exactly 1. Never reused, never decreased (restoring an old version creates a *new* revision with the old content). |
| `revisionId` | SHOULD. `sha256:` of the deck content excluding history, so players can detect edits made outside a versioning tool. |
| `slides[].rev` | SHOULD. The `revision` in which that slide last changed; lets players show "changed since you last saw it". |
| `derivedFrom` | MAY. Source deck and revision for variations and copies. |

**History** (package and folder forms)
```
history/
  index.json            # [{ "revision": 14, "date": "…", "author": "…", "via": "claude-mcp",
                        #    "summary": "Tightened growth slide", "changed": ["growth"], "label": null }, …]
  r13/…                 # full snapshot of the deck at revision 13 (same layout as the deck root)
  r12.patch.json        # OR a JSON patch from r12 to r13, to save space
```
- Writers SHOULD keep history in `history/`. Each entry has `revision`, `date`, optional `author`, `via` (app, AI tool, import…), `summary`, `changed` slide ids, and an optional `label` for named versions ("Sent to board").
- Snapshots MAY be full copies or patches; media files are shared, not duplicated.
- Single-file `.ix.html` carries only `revision`/`revisionId` (history would bloat it); history lives in the library or package.
- Sharing a deck without history: "Export clean copy" drops `history/` but keeps `id` and `revision`.
- Entries MAY also carry `kind` (`save`, `live-patch` or `upgrade`), `origin` (`{ type: "person" or "ai", name, via }`), `approval` (`{ by: "person", "auto" or "none", at }`), `patches[]` (the operations of §6a) and `baseHash` (the content hash, §2.4, of each changed slide before the change). AI and tool changes made under §11c are recorded this way.
- Players SHOULD offer: history list, preview any revision, compare two revisions slide by slide, restore (as a new revision).

---

## 12b. Descriptive metadata and provenance (optional, additive)

Like XMP on a photo: these fields describe the file and never change how it renders, plays or exports.

```json
"description": "A brochure that talks: smart homes in Hyderabad and the intelligence at the edge of home.",
"generator": { "name": "Claude", "via": "impressdeck-mcp", "sourceType": "compositeWithTrainedAlgorithmicMedia" },
"aiFields": ["description", "keywords", "kind"],
"sources": [ { "type": "deck", "ref": "example-company-overview", "title": "Example Co: Company Overview", "use": "facts and copy" } ],
"derivedFrom": { "id": "urn:uuid:…", "revision": 1, "label": "A4 talking brochure", "relation": "expression" }
```

| Field | Rule |
|---|---|
| `description` | MAY. One or two sentences for library cards, search and shared-link previews. |
| `generator.sourceType` | MAY. An IPTC Digital Source Type term (for example `trainedAlgorithmicMedia`, `compositeWithTrainedAlgorithmicMedia`). Written by the host that saved the file, not by the AI. |
| `aiFields` | MAY. Names of manifest fields whose values an AI wrote and no person has reviewed. A field leaves the list when a person edits or approves it. |
| `sources[]` | MAY. What the content was drawn from: `ref` (REQUIRED: path, deck id or URL), `type`, `title`, `use`. |
| `derivedFrom.relation` | MAY. `copy` (independent duplicate), `variation` (audience variant of the same deck) or `expression` (the same purpose in another shape, such as an A4 page or a 9:16 video). |

Writers SHOULD NOT store prompts, personal contact data or device data in these fields. Players MUST ignore them for rendering.

## 13. What changed from v0.1

| Area | v0.1 | v0.2 |
|---|---|---|
| Mental model | Stack of fixed slides | Living composition with timeline, layers, paths |
| Required structure | Manifest + per-slide fragments + profile | Just `<ix-slide>` marks |
| JS | Banned in `static`, sandboxed otherwise | Always allowed |
| Security | Capability profiles that removed features | Process isolation + access prompts; no creative features removed |
| Animation | Click steps only | Timeline, cues, pauses, bring-your-own engine |
| Voice-over / sound | Not covered | Engine-agnostic narration: scripts with cues, voice roles with fallbacks, rendered audio cached in the deck, captions, ducking, consent for cloned voices |
| Motion graphics | Needed JS profile | Native Lottie/Rive/alpha video |
| SmartArt | Not covered | `ix-diagram`, data-driven, restyleable, animated |
| Placeholders | Not covered | `ix-slot` with hints usable by humans and AI |
| Canvas | Fixed 1920×1080 only | Responsive and resolution-independent by default (16:9 design frame, declared formats, reflow/variants/scale/cover, story mode for phones); fixed and infinite are opt-in |
| Video export | Not covered | Frame-accurate render mode |
| Light/dark | Single colour scheme | Light and dark token sets, live switch, per-slide lock, mode-aware lint, AI rules |


### Changes in 0.3 (2026-11-28, changed in place)

| Area | Before | 0.3 |
|---|---|---|
| Physical documents | Not covered | `page` with named and custom sizes, orientation and bleed; fixed canvas at 96 px/in (§4.5) |
| Document type | Not covered | `kind`, an open descriptive label that never changes behaviour (§4.7) |
| Versions of one deck | `intent` + `outputs[]` with render settings | `cuts[]` (slide subsets + format) and mediums `screen`/`print`/`video`; render settings moved to host `x-` extensions and the Player Guidelines (§11a) |
| Narration | Cues bind to elements | Unchanged; added `ix-emphasis` built-ins (§5.2.1) and optional voice choice (§5.2.6a) |
| Offline | Recommended | Required: linked media needs an embedded fallback (§9.1) |
| Player UI | In the spec | Presets, preflights, tool names, keys and presenter UI moved to `ix-player-guidelines.md` |
| Fixes | | `fit` defaults to `scale` with a pixel canvas; `canvas: "fluid"` defined; colours are CSS sRGB (§4.6) |

### Changes in 0.4 (2026-11-30)

| Area | Before | 0.4 |
|---|---|---|
| Package | `.ix` zip | `.ixd` zip; `.ix` still read; zip told from HTML by content; deterministic writing and reading limits (§2.3) |
| Creating files | Informal folder layout; any layout allowed | Reserved layout, file formats, naming rules, writer rules and the slide content hash (§2.4) |
| AI layer | AI-native ideas in §10 | Optional `ai/` tree index: brief, nodes, controls, rules, knowledge; an embedded form for single files; the trust rule (§10a) |
| Controls and markers | Not covered | `ix-control` and `ix-change` (§7.6) |
| Rights | A `license` string | `rights`: license (SPDX), copyright, credits, change levels, AI-use flags; the license wins in a conflict (§11c) |
| Live patching | Any file change reloads the show | Patch operations, throwaway by default, saved as a revision or a variation, logged (§6a, §12a) |
| Versioning text | 0.3 changed in place | Numbered drafts; additive from 1.0 (§12) |
| Schema ids | impressionx.ai | www.yantrasight.com, draft path (§12) |
| License of this text | Not stated | CC BY 4.0 |

---

## 14. Honest trade-offs of the freedom-first approach

1. **Editing raw creative HTML visually is hard.** L0 slides are code-edited or AI-edited; only L3 parts get handles. The product must make L3 so pleasant that people choose it, not force it.
2. **Consistency across a deck isn't enforced.** Tokens and templates encourage it; nothing guarantees it. A lint/"design health" panel can help.
3. **Performance is the author's responsibility** for heavy slides. Host helps with preloading and a performance meter.
4. **PPTX export will be lossy** for anything beyond L3. Accepted, because matching PowerPoint's ceiling defeats the purpose.
5. **Determinism for video export** depends on decks honouring `seek`. Fallback is real-time capture.

---

## 15. Assumptions

| # | Assumption |
|---|---|
| A1 | Freedom means *no creative restrictions*, and structure is optional help, not a requirement. |
| A2 | The editable working format is a folder; the `.ixd` zip is for sharing; `.ix.html` is for AI and quick sharing. |
| A3 | Templates are just decks with empty slots; no separate master-slide system. |
| A4 | "Not sandboxed" means no creative limits, while still keeping decks away from the user's files and system. |
| A5 | Chromium (Electron) is the reference renderer. |
| A7 | iOS/iPadOS apps must use WebKit (WKWebView), not Chromium. Features like View Transitions, container queries and some codecs (VP9 alpha, AV1) must be checked against Safari; the host polyfills or falls back. |
| A8 | 16:9 stays the default design frame because most presenting happens on landscape screens; phones and tablets are adapted targets, not the primary design target. |
| A9 | The host never auto-inverts hard-coded colours, because automatic inversion wrecks photos, brand colours and charts. Authors opt in by using tokens. |
| A10 | Decided (2026-11-28): narration is slide content. Audio is rendered when the deck is authored and stored in the deck; players only play it and never synthesise speech live. Voice engines are authoring tools. |
| A11 | Default transition and build timings approximate PowerPoint and Keynote conventions (0.7–2 s transitions, about 0.5 s builds); tune after user testing. |
| A12 | Inferring animation points from CSS animations is reliable enough as a fallback; JS-driven animation needs the slide to report points, or plays as one continuous piece. |
| A13 | Nothing has shipped (2026-11-28). The in-house decks that declare 0.2 are read as-is and upgraded with `ix-upgrade`; 0.3 changes in place until 1.0. |
| A14 | History snapshots live in the package/folder (`history/`); the ImpressionX library may store them in its database instead and write them out on export. |
| A15 | Platform presets (resolution, safe zones, duration limits) are host-maintained defaults that change over time, so they live in the Player Guidelines and host settings, not in the deck. |
| A16 | Reading speed of 150 words a minute and tails of 0.5 / 1.0 / 2.5 s are starting values; tune with real decks (§5.7). |
| A17 | PPTX can never represent arbitrary HTML; host fidelity modes choose between looking identical and being editable (§11b.2, Player Guidelines §6). |
| A18 | 1 in = 96 CSS px is the page unit, matching CSS and browsers' print engine. |
| A19 | Named page sizes and the recommended `kind` values are a starting registry and may grow. |
| A6 | Decided (2026-11-28; revised 2026-11-30): the extensions are `.ix.html` (single file) and, from 0.4, `.ixd` (package). `.ix` (the 0.2 and 0.3 package) stays readable and is no longer written. `.ixd` was also the v0.1 package and `.ixd.html` the v0.1 single file; `.ixd.html` stays an alias of `.ix.html`, and a reader tells zip from HTML by content. |
| A20 | Decided (2026-11-30): drafts carry a Draft stamp and are published as public working drafts for review and testing; 1.0 is the first frozen version. This text is CC BY 4.0. |
| A21 | Decided (2026-11-30): schema `$id` values use www.yantrasight.com for drafts. A vendor-neutral name stays open (Q4). |
| A22 | Decided (2026-11-30): the AI layer is a tree index written by the creating tool and stored in the file; players may rebuild it when it is missing. |
| A23 | Decided (2026-11-30): live changes default to person approval (`approve`), and a live patch is throwaway unless saved as a revision or a variation. |

## 16. Open questions

| # | Question | My lean |
|---|---|---|
| Q1 | ~~Linked media?~~ Resolved 2026-11-28: allowed with hash + embedded fallback (§9.1). | |
| Q2 | Require decks to support `seek` for video export, or accept real-time capture? | Recommend, not require. |
| Q3 | Do you want an "unrestricted" mode where trusted decks can also access local files / Node (e.g. live system demos)? | Only as an explicit per-deck developer setting, off by default. |
| Q4 | Vendor-neutral spec name, mimetype and schema `$id` domain, before 1.0? | Yes; still open. |
| Q5 | Bundle GSAP/Three.js etc. in the host so decks stay small, or always vendor per deck? | Host bundles a pinned "standard library"; decks may vendor their own versions. |
| Q7 | Should AI-generated decks be required to include a portrait variant (or pass portrait lint), or is reflow enough? | Reflow by default; the LLM authoring guide asks for portrait variants on hero slides. |
| Q8 | Mobile app scope for v1: player and remote only, or editing too? | Player + remote + light edits (text, slots); full editing is desktop. |
| Q9 | Should a 'smart dark' auto-conversion (AI rewrites literal colours to tokens on import) run automatically, or only on request? | On request, with preview. |
| Q10 | Which voice engines ship in v1 (see `tts-engine-research.md`)? | Kokoro offline default; ElevenLabs as cloud upgrade; plug-in interface for the rest. |
| Q11 | Should the ImpressionX app publish straight to YouTube/Instagram (needs their APIs and sign-in), or only export files for upload? | Export files in v1; direct publish later (host feature, not format). |
| Q13 | Package signing: format and when? | Before 1.0, together with Q4. |
| Q14 | Flowing multi-page documents (long resumes, newsletters)? | Not in 0.3; fixed pages only. Revisit with real demand. |
| Q12 | Should the app bake measured timing automatically on every save, or only when narration audio changes? | On every save that changes narration, media or points. |
| Q6 | Audience interaction (live polls, Q&A on phones) in the format, or app-only? | Format defines the hook (`ix-poll` slot), app provides the service. |
| Q15 | Should the AI layer be signable, so a player can tell the index came from the deck's author? | Yes, together with package signing (Q13). |
| Q16 | Standard interactive components (hotspot, poll, quiz, enquiry form) as named, declared components? | Yes, in 0.5. The AI layer's `controls` already lists what can be operated. |
