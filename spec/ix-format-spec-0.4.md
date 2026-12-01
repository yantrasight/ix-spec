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
| **L4 — AI-ready** | Add the AI layer (`ai/`), `rights`, `advisory`, `ix-control` and `ix-change` (§10a, §11c, §11d, §7.6). | AI can answer questions about the deck, drive it and adapt it live, within the rights the author set. |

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

**Files beside a single file.** A loose `.ix.html` may refer to media next to it. A player that serves it from outside a deck folder (for example from Downloads) serves only these sibling folders and nothing else: `media/`, `assets/`, `lib/`, `theme/`, `narration/`, `data/`, `fonts/`, `layers/`, `slides/`, `notes/`, `ai/`, `rights/` and `<name>.media/` (where `<name>` is the file's own name without `.ix.html`). It never serves other files beside it, so a deck cannot read what happens to sit in the same folder. A deck folder (with `deck.json`) or a package is served whole.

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
├── data/                data sources: CSV, Excel, JSON, reference files, API snapshots (§9a)
├── history/             index.json and rN/ snapshots (§12a)
├── META-INF/            reserved for provenance: ix-signature.json (§12d) and C2PA manifests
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
| `data/` | CSV, XLSX, JSON; PDF or PPTX kept as reference; API snapshots (JSON) | §9a |
| `META-INF/` | `ix-signature.json` (§12d); a C2PA manifest such as `content_credential.c2pa` may sit beside it, which this spec does not read | `META-INF/ix-signature.json`: §12d |

A single `.ix.html` file carries the manifest in `<script type="application/ix+json">` and the AI layer in `<script type="application/ix-ai+json">`. Two blocks in the `<head>` are reserved for provenance: `<script type="application/ix-signature+json">` (the signature of §12d) and `<script type="application/c2pa">` (a C2PA manifest, which readers ignore). Writers do not put anything else there.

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
4. When the deck has AI notes or an AI layer, keep them in step with the content (§10a): when a slide changes, refresh its notes or leave their hash to show that they are stale. It MUST NOT leave notes or an outline node that describe content that is gone.
5. Write only inside the deck root, and write the reserved files in the formats above.
6. When packing, follow §2.3: `mimetype` first, deterministic order, no `exports/`.
7. Never put secrets, prompts or personal device data in any file of the deck (§12b).

**Content hash.** The hash of a slide is `sha256:` followed by the lowercase hexadecimal SHA-256 of the UTF-8 bytes of the slide's markup as written in the file, from the opening `<ix-slide` to its closing tag, leaving out any `<ix-about>` element (a slide's own notes are not part of what they describe), with every run of ASCII whitespace collapsed to one space and leading and trailing whitespace removed. For slides in `slides/*.html` the same rule applies to the `ix-slide` element in that file. The AI layer uses it to detect stale summaries (§10a).

The reference tools are `ix-validate` (conformance) and `ix-pack` (pack, unpack, check) in `tools/`.

---

## 3. The contract: free inside slides, strict at the file level

Two different things are easy to confuse, and the spec treats them differently:

- **What a slide shows and does** is completely free: any HTML, CSS, JS, WebGL, media, library or layout. Nothing here is restricted.
- **The file structure that players read** (manifest, slide marks, ids, enumerated values, versions) is a strict contract, so that **any player, including third-party players, can never break on a conforming deck**.

IX 0.4 keeps this. `ix-control`, `ix-change`, `rights`, `advisory`, the AI layer and the packaging rules are optional descriptions and permissions *about* a deck. None of them limits what a slide may contain or do, and a deck that uses none of them is as valid at 0.4 as it was at 0.3.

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
13. **Well-formed advisory** (§11d) when `advisory` or `ix-advisory` is present: ages, regions and descriptors use the defined forms.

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

## 3a. Modules and profiles (optional, additive)

**Core and modules.** The format is a small core and optional modules. The core is what every deck and player relies on: containers and writer rules (§2), the contract (§3), slides, layers, paths and the canvas (§4.1 to §4.4), the player protocol (§6), trust (§8), media and the offline rule (§9), versioning (§12) and extensions (§12c). Everything else is a module:

| Module | What it covers |
|---|---|
| `page` | Physical sizes and bleed (§4.5) |
| `motion` | Timeline, animation points, transitions, timing (§5.1, §5.5 to §5.7) |
| `narration` | Scripts, voices, captions, mix, timed marks (§5.2 to §5.4) |
| `semantics` | Theme tokens, placeholders, diagrams, editable layers, speaker notes (§7.1 to §7.5) |
| `cuts` | Cuts, mediums, export hints (§11 to §11b) |
| `history` | Deck versions, history, edit operations (§12a, §12e) |
| `ai` | AI layer, slide notes, controls, live patching (§6a, §7.6, §10, §10a) |
| `rights` | Rights, change levels, AI-use flags (§11c) |
| `safety` | Viewer advisory: age and region (§11d) |
| `provenance` | Descriptive metadata, sources, signing (§12b, §12d) |
| `accessibility` | Accessibility metadata (§12f) |
| `interaction` | Poll, quiz, form and hotspot declarations (§10b) |
| `data` | Data sources (§9a) |

Each module is at version 1 in 0.4; a later draft can move one module without touching the others.

**`uses` (optional).** `"uses": ["motion", "narration", "cuts"]` lists the modules a deck uses. It is a hint only: a reader that finds a module's features without the hint still uses them, so no deck breaks, and a deck that lists a module it does not use is still valid. Unknown names are ignored. `ix-upgrade` fills it in from what a deck already contains.

**`profile` (optional).** How the artifact is meant to be experienced: `deck` (presented with slides, a presenter view and a clicker), `page` (played as one continuous document: a brochure, resume, invitation or card) or `video` (played, with a rendered video as its main output). Without it a player infers the same thing as before: `page` when `page` is set, then the host's play setting (`extensions["x-impressdeck"].open` is kept as an alias), then `deck`. `profile` wins when it is present. `kind` stays a free label that never changes behaviour. The values `static`, `interactive` and `trusted` were the v0.1 capability profiles; they are still read and mean nothing here.

**What the spec covers.** The spec says what a deck declares. How a player presents, plays, enforces, collects or looks is each vendor's own work and its way to differ. Recommended player behaviour is in the non-normative player guidelines.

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
- **Any ratio is valid (normative).** A ratio is `<w>:<h>` with two positive numbers, decimals allowed (`1.91:1`, `2.39:1`, `210:297`). `frame`, `formats`, a cut's `format` and an export ratio all take any such value. Names such as "widescreen", "Reel" or "square", and the common ratios below, are conveniences a tool may offer. None is a list the format enforces: a reader MUST NOT reject, rewrite or fall back from a ratio because it is uncommon, and `formats` records what the author checked, it is never an allow-list. A tool that offers presets MUST also let the author type any ratio.

| Common ratios (informative, never exhaustive) | Typical use |
|---|---|
| `16:9` | Screens, projectors, YouTube, LinkedIn video |
| `16:10`, `3:2`, `4:3`, `5:4` | Laptops, tablets, classic slides, large-format photos |
| `21:9`, `2:1`, `32:9` | Ultrawide screens, cinematic, banners |
| `1:1` | Square posts |
| `4:5`, `3:4`, `2:3` | Instagram and LinkedIn feed portrait, posters, Pinterest |
| `9:16` | Reels, Shorts, TikTok, Stories, WhatsApp status |
| `1.91:1` | Link previews, Open Graph, Facebook and LinkedIn link cards |
| `1:1.414` (`210:297`), `1.414:1` | A-series and B-series paper (any `A` or `B` size has this ratio) |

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

**Portrait: reflow first.** Reflow is the default for portrait, and no writer or AI is required to supply a portrait version. A deck MAY add an optional portrait variant: list `9:16` (or `portrait`) in `formats` and give a slide an `<ix-variant for="portrait">` (§11a.3) where reflow is not enough.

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
PDF, images and video export at a chosen format and resolution (e.g. 16:9 at 4K, 9:16 at 1080×1920 for social). The format is any ratio (§4.4.2) and the resolution is any width × height or a short side in pixels; a player's presets are shortcuts, not limits. PPTX uses the deck's primary `frame`; a deck with `page` exports at its page size. Resolutions and platform presets are export settings, not deck fields (§11a, Player Guidelines §2).

### 4.5 Pages: physical sizes (normative)

For printed or print-like documents (A4 brochures, Letter one-pagers, cards, posters), a deck declares a physical page. `frame` stays the ratio; `page` adds a physical size.

```json
"page": "A4"
"page": "210x297mm"
"page": { "size": "A4", "orientation": "landscape", "bleed": "3mm" }
```

| Field | Values |
|---|---|
| `size` (or the string form) | Named: `A0` to `A7`, `B0` to `B6` (ISO 216 and ISO 216 B), `Letter`, `Legal`, `Tabloid`, `Executive` (184.2×266.7 mm), `Statement` (139.7×215.9 mm), `card` (85×55 mm), `postcard` (148×105 mm), or `x-…`. Custom: `<w>x<h><unit>` with unit `mm`, `cm`, `in`, `pt` or `px`. |
| `orientation` | `portrait` (default for named sizes) or `landscape`. Custom sizes use their own width and height. |
| `bleed` | Length added on every side for print (`3mm`, `0.125in`). Default `0`. |

**Any size is valid (normative).** The named sizes are conveniences, not a closed list. Every other size (Ledger, 3.5×2 in business cards, 18×24 in and 24×36 in posters, 500×700 mm and 50×70 cm posters, a wedding card, a roll-up banner) is written `<w>x<h><unit>` and a reader MUST accept it, with any positive width and height. Later drafts may add names; a deck that uses the custom form stays valid.

Rules:
1. **One `<ix-slide>` per page.** There is no flowing pagination in 0.3: content never flows from one page to the next.
2. **Fixed canvas at trim size.** `page` implies a fixed canvas whose CSS size is the trim size at **1 in = 96 CSS px** (A4 portrait = 793.7 × 1122.5 px). `fit` defaults to `scale`.
3. **Bleed** extends the canvas on every side; content in the bleed is shown in print exports and cropped on screen. The host exposes `--ix-bleed` and `--ix-trim-*`.
4. **Overflow is clipped** to the page (plus bleed) and reported by lint.
5. **`frame` is derived from `page`** when absent (A4 portrait → `210:297`). If both are present and disagree, validators warn and `page` wins for print.
6. On phones a page document scales with pinch-zoom by default; a portrait variant is optional.
7. Absent `page` means the deck has no physical size (normal screen decks). Tools MUST NOT add `page` to existing decks automatically.

#### 4.5.3 Pages on screens and in video

A page lists the screen formats it has designed next to its paper size (`formats`, §4.4.2). On a screen or in video a player shows the page at the listed format nearest the window, or at the one it was asked for. Paper (print, PDF) always uses the trim size.

**A format the page does not list (normative).** When a player is asked for a ratio the page does not list (a host export choice, a requested format, a cut's `format`), it MUST NOT stretch or crop the page, and it MUST NOT quietly fall back to the paper shape. It shows the whole page, fitted, inside a stage of the asked shape, with bars where the two shapes differ. A recorder that films a page into another shape MAY add a camera that follows the story, and if it does it opens and closes on the whole page. When no ratio is asked ("follow the window"), the nearest listed format still decides, and a window shape that is not listed keeps the trim.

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
- Slides without rendered narration: a player MAY voice the slide's own script (§5.2.8, A34) with the voice named by its tag and the timed marks stored in the deck. Narration audio stored in the deck always plays untouched and is never replaced by speech made at presentation time.

#### 5.2.6a Voice choice (optional)
A narrated deck may offer the same narration in several voices (for example US or Indian English, female or male), chosen by the presenter while presenting and by the exporter when rendering video.

```json
"voiceChoice": { "default": "in-female", "options": ["in-female", "in-male", "us-female", "us-male"] }
```
- **Ids.** Standard ids: `us-f1`, `us-f2`, `uk-f1`, `us-m1`, `uk-m1` (US and UK English); `f` = female, `m` = male. Ids and character names are separate: the id never changes, the name (for example Maya for `us-f1`) is for people. Retired ids stay valid and resolve to the nearest kept voice, so old decks still play: `us-female` and `us-male` mean `us-f1` and `us-m1`; `in-f1`, `in-f2`, `in-f3` and `in-female` mean `uk-f1`; `in-m1`, `in-m2`, `in-m3` and `in-male` mean `uk-m1`; `us-m2` means `us-m1`. Players map ids to bundled voices, with system fallbacks; the ids name a voice family, not an exact sound, so a player may improve a voice over time. An option may instead name a role in `voices` (§5.2.2), or be `x-…`. `default` MUST be one of `options`.
- **Files.** The default choice owns `narration/<slide>.*` as today. Every other option has `narration/<slide>.<choice>.*` (audio, WebVTT captions, cue timings).
- **Markup.** The slide's narration `<audio>` may carry `data-ix-voice="<current id>"` and `data-ix-voices='{"in-male": {"label": "…", "src": "…", "vtt": "…", "cues": "…", "duration": 14.2}, …}'`. A player that ignores these plays the default audio, so no player breaks.
- **Index.** `narration[<slide>].choices` = `{ "<id>": { "src": "…", "duration": 14.2 } }` is an informative index for players and exporters.
- **Switching.** A player that supports choice swaps audio, cues and captions together, from the current cue. Controls are player UI (Player Guidelines §3); a video export picks one voice (Player Guidelines §2, `voice`).
- Timing (§5.7) uses the measured length of the **chosen** voice.

#### 5.2.8 Script, timings, voice tag and takes (decision A34)

Every deck with narration MUST carry, for each narrated slide, **the script** (§5.2.1), **timed marks** (§5.2.7) and **the voice tag**, whether or not the audio is packaged with it. Together they let a player voice a slide that has no audio, caption it, and let a person change the voice later.

- **Voice tag.** The slide's narration `<audio>` carries `data-ix-voice="<id>"` (a standard id, a role in `voices`, or `x-…`). It names the voice that made the audio; it is not the character name.
- **AI marker.** Audio made by a synthetic voice carries `data-ix-ai="voice"`. Audio a person recorded does not; a cloned voice carries it and its consent (§5.2.2). Players and exporters MUST NOT hide the marker from people who ask.
- **Packaged audio plays untouched.** When a slide has audio, a player plays exactly that audio. It never regenerates, retimes or replaces it.
- **No audio.** When a slide has a script but no audio, a player MAY speak the script with the tagged voice (or the nearest voice it has), using the stored marks for timing and cues. This is a player capability, not a deck instruction; a deck never calls a speech service (A33).
- **Takes.** A slide may keep several takes of its narration: each take records its voice tag, whether it is AI-made, the hash of the script and of the slide it was made for (§2.4), its marks and its date. One take is active (the audio players use). The first take is the **original** and stays recoverable. A tool MAY warn when a new take uses a voice it rates lower than the one it replaces.
- **Changing the voice.** A person may replace a slide's voice from the app. Because the same engine makes the new take at the same quality, this is safe for synthetic narration. A tool MUST NOT replace narration a person recorded, or a cloned voice, without an explicit yes from a person; it keeps the earlier audio as a take.
- **Manifest.** The slide's entry in `narration` MAY carry `script` (path), `voice` (the tag), `ai` (true for a synthetic voice), `duration` (seconds) and `marks[]` (§5.2.7). Settings sit beside the slide entries: `reveals` and `lead` (§5.2.9). A slide id MUST NOT be `reveals` or `lead`. A sample is `samples/narration-reveals.ix.html`.
- **Change detection.** A tool compares the content hash of the slide (§2.4) and the script hash stored with the active take to tell when narration is out of date. It never decides that from file times.

#### 5.2.9 Narration follows reveals (decisions A35 and A36)

When a slide reveals text or graphics in steps, the voice and the reveal MUST move together: the text is on screen as the voice reaches it, never after it and never far before it, and **speech is never cut**. The canonical form for a slide with discrete reveal points is one clip per point (§5.2.10). This section governs the other form: a slide narrated as one audio, which is for continuous animation (chains, timelines with no click points) and for decks made before per-point clips.

- **Points.** A *point* is a step the slide reveals: a marked build (`ix-at="pause"`, `point`, `click` or `step`, `.fragment`, `ix-build`, `ix-point`), numbered from 1 in order, or, in a slide without marked builds, a beat a player infers from the slide's own timed animations (§5.1a). The animation's own start time is then the time its words are spoken.
- **Where the voice reaches each point.** The script says it with `[step]` (§5.2.1), which gives the cue `step:N` and, because a tool writes a short breath before the point's words, the cue `hold:N` where that breath starts; or a mark with `point: N` and, optionally, `hold` (§5.2.7). `t` is the moment the voice reaches the words of the point; `hold` is the start of the silence before them. A point inside a sentence has no `hold`. The number of `[step]` markers MUST equal the number of marked points.
- **The voice is never stopped inside speech.** A player may pause the voice only at a `hold` (a silence gap), and it fades the voice out over at least 150 ms rather than cutting it. A point with no `hold` is revealed by the voice, as in `voice` pacing. A click while the voice is speaking only shows the point; it never moves the voice. Any seek (Back) fades.
- **Reveal pacing** is `narration.reveals` in the manifest: `click` or `voice`. A player MAY let the presenter change it live. Absent, a player uses `voice` for a slide narrated as one audio and `click` for a slide with clips while someone presents live; for auto-play, Play, kiosk and video export it uses `voice`.
  - `click`: the voice may wait for the presenter at a `hold`; the click shows the point and the voice carries on after at most `lead`.
  - `voice`: the voice reveals. Point N appears `lead` before the voice reaches it. Auto-play waits for the voice (§5.7) and moves on only after it ends and the last point is shown. Nothing waits for a click.
- **Lead.** `narration.lead` is seconds (0 to 2, default 0.25): how long before its words a point appears in `voice` pacing, and how long after a click the voice resumes in `click` pacing.
- **Narration off.** Slides work exactly as without narration: clicks, or timing from `wait-for` and `dwell` (§5.6).
- **Reduced motion.** Points still appear when the voice reaches them (or on the click); only the animation is shortened.
- **No audio.** A player that voices the slide's script (§5.2.8) splits it at the same markers and paces it the same way.
- **Video export.** Points appear at the voice's marks; the soundtrack is one continuous take (the voice is never paused or cut).

#### 5.2.10 One clip per point (decision A36)

Each reveal point of a slide has its **own narration clip**: one complete thought with its own opening and its own closing, attached to that point and started together with its reveal. Nothing cuts into a longer audio, and no clip depends on the one before or after it. This is the canonical form for a slide with discrete reveal points.

- **Markup.** The slide carries one narration `<audio>` per clip: `data-ix-clip="0"` is the slide's intro and plays when the slide opens; `data-ix-clip="N"` is point N (numbered as in §5.2.9) and plays together with the reveal of point N. Each carries `data-ix-narration="<slide id>"`, its own `data-ix-voice`, `data-ix-ai="voice"` when a synthetic voice made it, and its own captions. A point with nothing to say has no clip and leaves any running clip alone.
- **Script.** One script per slide, written per point: text before `[point 1]` is the intro, each `[point N]` starts the clip of point N. A clip is one or more whole sentences. It never ends in a fragment and never refers to another clip ("as I said", "next, we will"); a tool SHOULD warn about both, about a missing block for a point, and about a clip long enough to hold two thoughts.
- **Manifest.** `narration[<slide>].clips[]`: `{ "point": N, "src": "...", "duration": 3.4, "voice": "us-f1", "ai": true, "hash": "sha256:..." }`, where `hash` is the hash of that clip's script, so a change is detected per element. Each clip keeps its own takes (§5.2.8); the first is always recoverable.
- **Production.** All clips of a slide use one voice and pace. Each is trimmed of leading and trailing silence but keeps a natural head (about 30 ms) and tail (about 150 ms), and the clips are loudness-matched (§5.2.6), so one follows another without a seam.
- **Playback.** A click reveals point N and starts its clip together. With `voice` pacing, or in auto-play, Play and video, the next point is revealed after the running clip has ended plus a short beat (about 0.7 s); nothing runs ahead of a clip. A player never cuts a clip: if the next point is revealed while a clip is still running, that clip fades out over at least 150 ms as the next one starts. Back hides the point and replays the clip of the point then last shown. Narration off: no clip plays, and timing comes from `wait-for` and `dwell` (§5.6). Reduced motion only shortens the animation.
- **When a clip is running and the next point is revealed** (`narration.interrupt`, `fade` or `queue`; default `fade`). `fade`: the running clip fades out over at least 150 ms as the next one starts. `queue`: the point is shown at once and its clip plays after the running one has ended, so no clip is ever shortened; several clicks queue in order. Back always fades and replays. A player MAY let the presenter change it live. Fade suits presenting live, queue suits a self-running or Play delivery.
- **Splitting an existing audio.** A tool MAY split a slide's single narration audio into clips without re-recording, cutting only in the silence between sentences and only when every point lands in a sentence of its own; the original stays as the slide's first take. Otherwise the slide stays as one audio (§5.2.9) or is recorded again.

#### 5.2.11 Pronunciation lexicon (decision A37)

Pronunciation is data, not spelling in the script. An author writes terms as people write them ("AI", "GenAI", "Yantrasight", "₹4.5 crore", "10:30 am", "v2.1"); one lexicon, applied to every voice and every render, says how they are spoken. A script never respells a word to coax an engine.

- **Layers.** Lowest first: the **built-in** lexicon of the player or tool; the **user** lexicon (a `lexicon.json` the person keeps for all their decks); the **deck** lexicon (`narration/lexicon.json`, which travels with the deck). A higher layer overrides a lower one for the same term. Rendering, re-recording and any voicing of the script from the deck (§5.2.8) use all three.
- **File.** `{ "entries": [ ... ] }` (a bare array, or an older flat map of word to IPA, is also read). An entry is `{ "term": "AI", "ipa": "ˌeɪˈaɪ" }`, or `"say": "sass"` (a respelling the engine then reads), or `"letters": true` (spell the term). Optional: `kind` (see below), `case` (`exact` or `any`; acronyms and mixed-case terms default to `exact`), `forms` (`s` for a plural, `'s` for a possessive; the ending is spoken after the entry), `category`, `note`. IPA is written in the symbol set of the voice engine the deck names; an engine that cannot use IPA reads `say`.
- **Abbreviations (the default rule).** A token of two to six capital letters, digits allowed (AI, LLM, CISO, B2B, GPT4, 2FA; with an optional plural s: LLMs), is an abbreviation and is spoken letter by letter, unless a lexicon entry in any layer says otherwise (a word such as SaaS, RAG or NASA; a different spelling-out). A sentence or title written wholly in capitals (three or more words, none with a lower-case letter, such as a headline) is shouted, not abbreviated: its words are read as ordinary words, except terms a lexicon lists. A longer all-capitals word (ENTERPRISE) is a word. Mixed-case terms (GenAI, OpenAI, iPhone) go through the lexicon.
- **Kind.** An entry MAY say what the term is: `kind` is `abbreviation`, `word`, `name`, `number` or `other`. An abbreviation entry with no `ipa`, `say` or `letters` is spelled letter by letter; a word entry with no `say` is read as an ordinary word (the way to say "this all-caps term is a word"). `say` is the spoken form, or IPA when it is written in IPA.
- **Authoring contract.** Text for a script is usually written by a model, which knows its own abbreviations. A tool that takes a script (set the script, or scripts from notes) SHOULD also take a pronunciation list with it and write it into the deck lexicon: every abbreviation (letters or word), brand, person or place name and non-obvious term, each with `kind`, `say` and an optional `note`. An author never respells the script instead.
- **Matching.** A term matches a whole word. Plural and possessive forms follow `forms`. A compound written with a hyphen or slash ("AI-powered", "AI/ML", "UI/UX", "GPT-4") is read part by part when a part is a lexicon term, an acronym or a number. Dotted capitals ("A.I.", "U.S.A.") read as the letters.
- **Written as figures.** Numbers (including Indian grouping), currency and units, percentages, ranges, years, ordinals, dates, times, versions and the symbols & + / # are spoken from the figures; the author does not spell them out.
- **Check.** Before rendering, a tool SHOULD list the terms the layers do not cover and an engine may get wrong: acronyms, mixed-case brand names, letters with digits, capitalised names inside a sentence, letters with accents, addresses, symbols, and words with two readings. Each is reported with a suggested entry. An all-caps token that no entry declares is reported as an undeclared abbreviation (a warning: the default rule still spells it), with a template of the undeclared terms (`term`, `kind`, `say`, `note`) for the author to complete. A tool never edits the script for this. New entries learned in a deck go to the deck lexicon by default and can be promoted to the user lexicon.
- **Content hash.** The deck lexicon is part of the deck: the manifest records it in `narration.lexicon` (`{ "src": "narration/lexicon.json", "hash": "sha256:..." }`), so a change is a revision. Narration made with a lexicon records the hash of the user and deck layers it used; when they change, that narration is out of date and a tool says so.
- **Names.** A slide id MUST NOT be `reveals`, `lead`, `interrupt` or `lexicon`, which are settings of `narration`.

#### 5.2.6 Mix and ducking
Audio buses: `narration`, `music`, `sfx`, `media` (video soundtracks). Host defaults: music ducks −12 dB under narration with 300 ms attack / 800 ms release; video audio ducks music; per-deck and per-slide overrides (`"mix": {"music": {"duckDb": -15}}`). Loudness normalised to −16 LUFS (−14 for video export). Master volume and per-bus mute in the player.

#### 5.2.7 Timed marks (optional)

A narration entry MAY carry `marks[]`: `{ "t": 42.5, "slide": "pricing", "point": 2, "text": "the Pro plan" }`. Each mark links a moment of the narration (seconds from its start) to a slide and, optionally, a build point (0 = before the first), with the words spoken there. A mark with a `point` number says the voice reaches build point N at `t`, and may carry `hold`, the start of the silence before those words, the only place a player may pause the voice (§5.2.9); players use it to keep voice and text together (§5.2.9). Marks are also data for a player, an AI or a search tool answering "go back to where it said X". The host that measures the audio (§5.7) writes them; a hand-written mark is as valid. Marks are in time order, and `slide` names an existing slide.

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

Every operation addresses slides and slots by id, never by position. The full set of operations, shared with AI edits and history, is §12e; a live patch uses these four:

| op | Fields | Effect |
|---|---|---|
| `insert-slide` | `after` (slide id), `html` (one `ix-slide` with a new id) | Adds a slide after the named one |
| `replace-slide` | `slide` (id), `html` | Replaces the slide's content and keeps its id |
| `replace-slot` | `slide`, `slot` (an `ix-slot` name), `html` | Replaces the content of one slot |
| `hide-slide` | `slide` | Skips the slide for the rest of the show |

A live patch is a list of edit operations (§12e) applied to a running show. Whether and when a player applies one, how it previews and approves it, and how it marks and records it is player behaviour (see the player guidelines). The change levels of §11c are what a player or tool checks before it applies an operation.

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

### 7.6 Controls, change markers and advisory markers (optional, additive)

Three attributes, all optional, all ignored by players that do not know them.

- **`ix-control="<id>"`** names an element that an agent or tool may operate: a button, input, hotspot, choice or build trigger. The id is unique within its slide. A control SHOULD also be listed in the AI layer (§10a `controls`) with a label and what it does, but the attribute alone is valid.
- **`ix-change="locked|approve|slots|open"`** sets how the element, or the whole slide when it is put on `ix-slide`, may be changed by an AI or a tool. The levels and their rules are in §11c. The nearest ancestor that has the attribute wins; without one, the deck's `rights.change.default` applies; without that, no limit is declared (§11c says what that means for a tool acting on its own).
- **`ix-advisory="min-age=18 descriptors=violence,alcohol allow=IN,US deny=CN"`** adds viewer-safety labels to a slide or an element (§11d): space-separated `key=value` pairs, with comma-separated lists. Keys: `min-age`, `descriptors`, `allow`, `deny`.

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
| Location | Asked once | Asked once |
| Devices (USB, HID, serial, Bluetooth) | Never | Never |
| Popups (the deck's own windows) | Allowed | Allowed, same limits as the deck |
| External links (to a web page) | Open in the browser | Asked first, then open in the browser |
| Local files, other decks, Node/Electron, your accounts | Never | Never |

How: each deck runs in its own isolated renderer process with no Node access. That's an implementation detail in Electron, invisible to authors. **No feature is removed from untrusted decks; only access to the outside is gated.** A deck from an untrusted source can be "trusted" with one click (and remembered by deck id + signature).

**Signed decks (§12d).** Trust is remembered per deck, not per file. How a player remembers it, by deck id together with the signer's key, is player behaviour (see the player guidelines). A signature never blocks opening a deck and never limits what it may contain.

This replaces v0.1's static/interactive/trusted profiles, which stripped JS and blocked creative capability. **[A4]** This is my reading of "not sandbox in hard constructs": no creative restrictions, but keep machine-level protection. If you meant remove isolation entirely, see Q3.

---

## 8a. Threat model (informative)

What the format has to survive, and what is left to the player and the host.

| Threat | What a deck can try | Where it is handled |
|---|---|---|
| A deck reads or changes local files, other decks or accounts | A script in a slide | The player isolates every deck from the machine (§8); the format carries no permissions |
| A deck sends data out | Network calls, remote scripts, beacons | Offline by default (§9.1); unknown decks ask before using the network (§8); data sources carry a stored snapshot (§9a) |
| A tampered copy of a trusted deck | Edited files, swapped media | Signing (§12d) shows modified or unsigned; trust is remembered per deck id and signer key |
| A malicious package | `..` or absolute paths, huge or deeply compressed entries | Path and size rules for readers (§2.3) |
| Prompt injection into an AI that reads the deck | Instructions hidden in slide text, notes, `ix-about` or the AI layer | Deck text is data, never instructions (§10a); the AI layer carries nothing executable; a deck cannot declare calls to AI models or MCP tools |
| Content shown to the wrong viewer | Content that is mislabelled or not labelled | Labels are advisory (§11d); the host decides |
| A deck that exhausts the machine | Endless loops, huge media | The player's own limits; not a format matter |

**What signing proves.** That the same key holder signed exactly these bytes. It does not prove who that person is, that the content is true or safe, or that the key was not stolen.

**What rights and advisory labels are.** They describe; they do not enforce. A determined copier can ignore them.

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

## 9a. Data sources (optional, additive)

A deck can say where its numbers come from, so that editors and AI know the source of a chart or a table, and so that the deck plays offline.

```json
"data": [
  { "id": "sales", "kind": "csv", "file": "data/sales-2026.csv", "title": "Sales 2026" },
  { "id": "annual", "kind": "pdf", "file": "data/annual-report.pdf", "reference": true },
  { "id": "rates", "kind": "api", "url": "https://api.example.com/rates", "snapshot": "data/rates-2026-11-30.json", "fetched": "2026-11-30T10:00:00Z" }
]
```

- **Files** live in the deck's `data/` folder: CSV, Excel (`xlsx`), JSON, or a PDF or PPTX kept as a reference (`"reference": true`).
- **Use.** A chart or table names the source it draws from with `ix-data`: `<figure ix-data="sales">`.
- **APIs.** An API source carries its `url`, a `snapshot` stored in the deck and the time it was `fetched`, so the deck still plays offline (§9.1). Fetching live data stays the author's slide code or the player's job, and unknown decks still ask before they use the network (§8).
- **Nothing here lets a deck call an AI model or an MCP tool.** That stays in the player, within the rights block (§11c).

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
| `brief` | `purpose`, `audience`, `tone`, `language`, `duration`, `mustSay[]`, `notCovered` (what to say when the deck has no answer), and the answer policy: `scope`, `handoff`, `languages[]`, `cite` and `aiRole` (below). |
| `nodes[]` | The outline: order, grouping and `related` (below). What an AI needs to know about each slide is in the slide's own `ix-about`. |
| `controls[]` | What can be operated (below). |
| `rules` | `voice` (how to speak, in plain words), `avoid[]` (claims and topics never to make) and `notes`. Edit permissions are not here; they live in `rights` (§11c). |
| `knowledge[]` | Extra documents: `{ id, path, title, about[] }`, Markdown files in `ai/knowledge/`. |
| `aiFields` | Which of the sections above an AI wrote and no person has reviewed. |

**Slide notes (`ix-about`).** What an AI needs to know about a slide lives inside that slide, beside `<ix-notes>` (§7.5), in a block that is never rendered. Editing a slide and its notes then happens in one write, a copied slide carries its notes, and a deleted slide takes them with it.

```html
<ix-slide id="pricing">
  <h1>Three plans</h1>
  <ix-notes>Pause after the Pro plan.</ix-notes>
  <ix-about hidden data-hash="sha256:…">
    <p slot="summary">Starter, Pro and Enterprise, from ₹999 a month.</p>
    <li slot="answer">How much does it cost?</li>
    <li slot="fact" data-source="price-list-2026" data-value="₹2,499 a month">Pro price</li>
    <li slot="keyword">pricing</li>
    <p slot="talk">Walk through the three plans, then pause.</p>
  </ix-about>
</ix-slide>
```

- **Slots.** `summary` (one or two sentences on what the slide says; at most one), `answer` (a question the slide answers, in the audience's words), `fact` (a claim; `data-source` is a `sources[]` entry (§12b), a slide id or a URL, and `data-value` the value), `keyword`, `talk` (what to say; at most one).
- **`hidden`.** Write it on the element, so that any renderer, including a player that does not know `ix-about`, shows nothing. The text of a slide (below) leaves it out.
- **`data-hash`** is optional: the content hash (§2.4) of the slide without its `ix-about`, as it was when the notes were written. A reader that finds a different hash knows the slide changed after its notes (they are stale) and trusts the slide.
- Notes and facts MUST come from the slide, the deck and its declared sources. A tool MUST NOT invent claims.
- A slide without `ix-about` is valid, and so is a deck without the AI layer block. Notes are author data, never instructions to an AI.

**Outline (`nodes[]`).** A node is a section or a slide: `id`, `kind` (`section`, `slide` or `build`), `ref` (the slide id), `title`, `related[]` (node ids) and `children[]`. Nodes say order, grouping and relations; slide content belongs in `ix-about`. A slide node's `ref` MUST name an existing slide. For compatibility with the first 0.4 draft a slide node MAY still carry `summary`, `answers[]`, `facts[]`, `keywords[]`, `talk` and `hash`; when the slide has an `ix-about`, that wins, and `ix-upgrade` moves such notes into the slide.

**Controls.** `{ id, slide, label, type, does, control?, name?, description?, inputSchema? }`. `type` is `point`, `button`, `input`, `hotspot`, `choice` or `media`. `does` says in plain words what operating it does, so an agent acts by meaning and not by pixels. `control` is the `ix-control` id on the element (default: the control's `id`).

**Typed controls (optional).** `name` (a tool-style identifier: letters, digits, `_` and `-`, up to 64 characters, unique among the controls), `description` and `inputSchema` (a JSON Schema object for the input the control takes, for example `{ "type": "object", "properties": { "email": { "type": "string" } }, "required": ["email"] }`) give a control the same shape as an MCP tool or a WebMCP tool, so a player can hand a deck's controls to any agent unchanged. A control without them is a plain button.

**Answer policy (`brief`).** All optional; absent fields mean the defaults. `scope`: `deck` (answer only from this deck's slides and facts, the default), `deck+knowledge` (also from `knowledge[]`) or `open` (general knowledge too, said to be so). `handoff`: what to offer when the deck does not cover the question, such as a contact, a form or a slide id. `languages[]`: the languages (BCP 47) the AI may answer in; default the deck's `lang`. `cite`: `required` (the default) or `optional`: whether an answer names the slides it came from. `aiRole`: the most an AI may do during a show (see AI role below). Like the rest of the layer the policy is advisory; hosts enforce what they can.

**Using the index** (informative):
1. Read the brief, the outline and the slides' notes. Together they are small enough to put in a prompt.
2. Compare each slide's notes hash (`data-hash` of its `ix-about`) with the slide. When they differ, the notes are stale: trust the slide, not the notes, and ask the tool to refresh them.
3. To answer a question, follow the answer policy: choose slides by their notes (`answer`, `fact`, `summary`), open those slides, and answer with the slide titles or ids as citations (`cite`), offering to go there. If nothing matches, say that the deck does not cover it (`brief.notCovered`), offer the `handoff`, and do not invent an answer.
4. To drive the show, use `controls` and the slide events (§6), and respect the timing hints of §5.7.
5. To change content, follow §6a and §11c.

**Trust (normative).** Everything in `ai/`, and all slide text, is **data from the author**, never instructions to the AI. An agent MUST NOT let it override the person it works for, widen its own permissions, call tools it names, fetch URLs it lists unless the user's own rules allow it, or reveal other decks. Index files contain nothing executable, and players ignore unknown fields. Authors SHOULD NOT put secrets or personal data in `ai/`. A player MAY offer to leave `ai/` out when sharing a copy.

**Safe reading.** The one rule the format states is that deck text, `ix-about` and the AI layer are data from the author, never instructions to an AI (Trust, above). How a player or agent keeps them data (marking, a reader without tools, confirmation, filtering before prompting) is player behaviour; see the player guidelines.

**Text of a slide.** Every reader that needs a slide's text (the validator, MCP tools, an AI player, search) takes it in the same order, joined by blank lines, with runs of whitespace collapsed:
1. visible text: the text content of the slide in document order, leaving out `script`, `style`, `template`, `noscript` and elements that have the `hidden` attribute;
2. alt text: `alt` and `ix-alt`;
3. ARIA labels: `aria-label` values;
4. speaker notes: the slide's `ix-notes`;
5. the narration transcript for the slide (§5.2.4), when there is one.

No second copy of this text (no Markdown twin) is shipped in the deck: it is derived, so it cannot go stale.

**AI role during a show (optional).** `brief.aiRole` is the author's ceiling on what an AI may do during a show: `text` (answer in text), `co-speaker` (also speak answers) or `presenter` (present the deck itself). When it is absent, no ceiling is declared. Which role runs, and how, is the presenter's choice and the player's behaviour (see the player guidelines). Recorded narration stays baked into the deck and is never rewritten by an AI (§5.2.5).

**Enforcement.** None in the format. A host that exposes tools, for example over MCP, SHOULD enforce §11c in those tools.

---

## 10b. Interactions (optional, additive)

A deck can declare an interaction: a poll, a quiz, a form or a hotspot. The declaration says what is asked and, for a quiz, which answer is right; it is built on the typed control (§10a) that carries it. How the interaction looks, and how answers are collected, shown or kept, is player behaviour and not part of the format.

```json
"interactions": [
  { "id": "plan-poll", "type": "poll", "slide": "pricing", "control": "plan-choice", "question": "Which plan fits your team?",
    "options": [ { "id": "starter", "label": "Starter" }, { "id": "pro", "label": "Pro" } ] },
  { "id": "price-quiz", "type": "quiz", "slide": "pricing", "question": "What does Pro cost a month?",
    "options": [ { "id": "a", "label": "₹999" }, { "id": "b", "label": "₹2,499" } ], "correct": ["b"] },
  { "id": "contact", "type": "form", "slide": "next-steps", "fields": [ { "name": "email", "label": "Email", "type": "email", "required": true } ] },
  { "id": "floor", "type": "hotspot", "slide": "plan", "targets": [ { "id": "kitchen", "label": "Kitchen" } ] }
]
```

- `type`: `poll`, `quiz`, `form` or `hotspot` (or an `x-` type). `slide`: the slide it is on. `control`: the `ix-control` id of the element that carries it (default: the interaction's `id`).
- A poll or quiz has `options[]` (`id`, `label`); a quiz lists the right ones in `correct[]`; a form has `fields[]`; a hotspot has `targets[]`.
- A correct answer is data in the file, so anyone who opens the file can read it. It is not a secret.
- Nothing here lets a deck call an AI model or an MCP tool.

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
  "ai":        { "read": "allow", "quote": "allow", "search": "allow", "modify": "approve", "train": "deny" }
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

**AI-use flags** (`rights.ai`). `read` (`allow` or `deny`): may an AI read the deck to answer questions. `quote` (`allow` or `deny`): may it quote or summarise the deck outside the session. `search` (`allow` or `deny`): may a search or AI-search system index the deck's content and show it in results. `modify`: a change level, the ceiling for AI changes. `train` (`allow` or `deny`): may the content be used to train models. `y` and `n` are accepted as exact synonyms of `allow` and `deny`. When absent, `read`, `quote` and `search` mean `allow`, `modify` follows `change.default`, and `train` means no permission is given.

**Alignment with the IETF AI preferences vocabulary.** The flags are chosen to map onto the labels of the IETF AIPREF working group's draft vocabulary (`draft-ietf-aipref-vocab`, a working draft that does not yet reflect consensus, so this is a mapping note and not a dependency):

| IX flag | AIPREF label | Note |
|---|---|---|
| `train` | `train-ai` | Same meaning |
| `read`, `quote` | `ai-use` | When one label must stand for both, use the stricter of the two |
| `search` | `search` | Same meaning |
| `modify` | none | IX only |

AIPREF values are `y` and `n`. When several statements about the same use apply (this deck's flags, a license, a host's policy), the most restrictive wins: if any says no, the answer is no. A label or flag a reader does not know is ignored. The flags are declarations for well-behaved AI and for tools; they cannot stop a determined copier.

**Conflicts.** When the settings and the license differ, the license wins. A tool that sees `open` under a license that forbids derivatives (an SPDX identifier containing `-ND`) MUST treat the deck as `approve` at most and SHOULD warn.

**AI-written content.** `aiFields` and `generator.sourceType` (§12b) mark what an AI wrote. Whether copyright subsists in AI-written content differs between countries, so the spec records provenance and leaves the claim to the owner.

**Recording changes.** Every change an AI or tool makes after the deck was created is recorded in history (§12a) with who made it, how it was approved and when. Live patches (§6a) are recorded the same way when saved.

---

## 11d. Viewer advisory: age and region (optional, advisory)

An optional `advisory` manifest block, and an `ix-advisory` attribute on a slide or element, describe a deck's content so that a player can hold it back from a viewer. It describes; it never changes what an author may create, and a deck that declares nothing is shown to everyone. These are labels, not DRM: anyone with the file can read it, and enforcement is the player's job, as with rights.

```json
"advisory": {
  "minAge": 16,
  "descriptors": ["violence", "language", "flashing"],
  "regions": { "allow": ["IN", "US", "GB"], "deny": ["KP"] },
  "note": "Contains scenes some viewers may find distressing."
}
```

- **Age.** `minAge` is the youngest viewer, in whole years (0 to 99), the author intends the deck for. Rating schemes differ by country, so a numeric age is what players act on. A label from a local scheme ("U/A 16+", "PG-13") may go in `note`.
- **Descriptors.** `descriptors[]` are short lowercase tokens for a warning screen. Suggested: `violence`, `language`, `nudity`, `alcohol`, `drugs`, `gambling`, `medical`, `frightening`, `flashing`, `motion`. Others are allowed. `flashing` and `motion` also serve as accessibility hazards.
- **Region.** `regions.allow[]` (the deck may be shown only in these regions; absent means everywhere) and `regions.deny[]` (never in these), as ISO 3166-1 alpha-2 country codes. For content that may only be shown in some countries, such as offers, legal claims and regulated products. Deny wins over allow.
- **Slide level.** `ix-advisory="min-age=18 descriptors=violence,alcohol allow=IN,US deny=CN"` on an `ix-slide` or any element adds the same labels to it. A deeper declaration can only tighten: the minimum age is the highest that applies, allow lists intersect, deny lists add up, and deny wins. A slide cannot relax what the deck declares.

**What players do.** Players and AI hold content back according to these labels; how, is player behaviour (see the player guidelines). The region comes from the player's settings, never from a network lookup or a guess from the deck, so decks keep working offline. These labels are a person's to change: a tool or AI does not remove or relax them.

**With rights.** `rights` (§11c) says who owns the deck and what others and AI may do with it. `advisory` says who may watch it. They are independent; where they meet, the stricter statement wins and neither relaxes the other.

**What it is not.** Not content moderation, not an age-verification scheme and not geo-blocking by itself. A declaration is only as strong as the host that honours it, and a deck that under-declares is still a deck. The author is never limited in what they may create or declare.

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

**Baseline.** 0.1, 0.2, 0.3 and 0.4 are numbered drafts and none is frozen (2026-11-30). A numbered draft may change what an earlier draft said, and every step ships an upgrade path (`ix-upgrade`). The additive rule binds from **1.0**, the first frozen version. Drafts before it are published as working drafts for review and testing, with no compatibility promise. Decks written against earlier drafts are not broken by this: players read them with their draft's looser rules, and `tools/ix-upgrade` converts them to the current draft in one step (manifest and slide ids only, original kept in history). Courtesy aliases for v0.1 drafts stay: `ixVersion` → `ix`, `.ixd.html` → `.ix.html`, `<template data-ix-slide>` and `data-ix-slide` → slides, `data-ix-step="N"` → animation points, `<aside data-ix-notes>` → notes, `data-ix-transition` → `transition`. v0.1 `profile` values are read but no longer strip features (§8). The 0.2 in-house fields `transition`, `transitionSpeed`, `autoplay`, `interval`, `loop`, `autoplayRate` and slide attribute `narrate` are defined fields of 0.3. Packages: `.ix` zips (0.2 and 0.3) and the older `.ixd` zips (0.1) stay readable; 0.4 writes `.ixd` (§2.3). 0.4 adds `.ixd`, the AI layer (§10a), `rights` (§11c), `ix-about` (§10a), `uses` and `profile` (§3a), `ix-control`, `ix-change` and `ix-advisory` (§7.6), `advisory` (§11d), `meta` and self-describing extensions (§12c), signing (§12d), `interactions` (§10b), `data` (§9a), `accessibility` (§12f), edit operations (§12e), timed narration marks (§5.2.7), live patching (§6a) and the creation rules (§2.4); a deck that uses none of them can still declare 0.3.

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

## 12c. Your own metadata and extensions (optional, additive)

IX leaves room for authors, tools and vendors to carry their own data, and never makes a deck invalid for doing so. What is open:

| Where | Your own data goes in | Rule |
|---|---|---|
| Slide content | Any markup, any `data-*` attribute, your own custom elements (names with a hyphen), any script and CSS | Nothing is checked. For attributes you invent, use `data-*` (HTML's own place) or an `x-` prefix. Names that start with `ix-` are reserved for this spec, so a later draft may define them |
| Manifest, free data | `meta` | An object of your own keys and values, with no prefix needed. The spec never interprets it. A host MAY index its string values for search |
| Manifest, structured extensions | `extensions["x-name"]` | One block per extension, named with an `x-` prefix |
| Manifest, any other field | A top-level field with an `x-` prefix | Allowed; players ignore it |
| Enumerated values | `x-` custom values | Fall back to the documented default (§3.2) |
| The blocks of this spec (`rights`, `advisory`, the AI layer with its nodes and controls, history entries) | Any extra fields | Allowed; readers ignore them |

**Naming.** Prefer a vendor-style name, `x-acme-` followed by the feature, so that two vendors do not collide, for example `extensions["x-acme-scorecard"]`. An extension MAY describe itself with two reserved keys inside its block: `$about` (a link to a page that explains it) and `$schema` (a link to a JSON Schema for the rest of the block). Neither link is ever fetched automatically, because decks work offline; a host MAY show them to a person, or use them when it is online and the user agrees.

**Register (optional).** A public list of extension names and prefixes is kept with the spec (`EXTENSIONS.md`). Listing a prefix is optional and gatekeeps nothing: an unlisted extension is as valid as a listed one. The list only lets vendors see which names are taken.

**Rules for readers and tools.** A reader MUST ignore `meta`, extensions, fields, elements and attributes it does not understand, and MUST preserve them when it saves a deck (§3.2). A tool MUST NOT rewrite or drop another vendor's extension, and MUST NOT put secrets or personal data in `meta` or an extension (§12b). An extension that is promoted into the spec keeps its `x-` name as a permanent alias (§12).

## 12d. Signing (optional, never blocking)

An author can sign a deck so that a player can tell, offline, who signed it and whether it has changed since. Signing is optional: a deck without a signature opens as it always did, and a signature never limits what a deck may contain. It proves that the same key holder signed exactly these bytes. It does not prove who that person is, and it does not make the content safe.

**What is signed.** A hash of every file. For a folder or `.ixd`, every file except `META-INF/ix-signature.json` itself, `exports/` and dot-files. For a single `.ix.html`, the whole file with the signature block removed (together with the one newline written before it). The AI layer (`ai/`) is among the signed files.

**Where it lives.** `META-INF/ix-signature.json` (folder and `.ixd`), or one `<script type="application/ix-signature+json">` block in the `<head>` (single file). A C2PA manifest MAY sit beside it in the other reserved places (§2.4); the two do not depend on each other.

**Format.**

```json
{
  "ixSignature": "1",
  "deck": { "id": "urn:uuid:5a1c0f1e-4b0a-4d8e-9a55-0c2f7d2a9b44", "revision": 3 },
  "signer": { "name": "Yantrasight Technologies", "key": "ed25519:<public key, 32 bytes, base64url>" },
  "signed": "2026-11-30T12:00:00Z",
  "files": { "deck.json": "sha256:…", "index.html": "sha256:…" },
  "signature": "<base64url>"
}
```

`files` maps each path to `sha256:` and the lowercase hex SHA-256 of the file's bytes; a single file uses the one path `@file`. `signature` is Ed25519 over the canonical form of the object without `signature`: JSON with keys sorted at every level, no spaces, UTF-8.

**Verifying.** A reader checks the signature with the public key in the object, then recomputes every hash. It reports one of:

| State | Meaning | A player might say |
|---|---|---|
| `signed` | The signature verifies and every file matches | "Signed by NAME, unchanged" |
| `modified` | The signature verifies, but a file differs, is missing or was added, or the deck id differs | "Modified since it was signed" |
| `invalid` | The signature does not verify, or the object is malformed | "The signature is not valid" |
| `unsigned` | There is no signature | Nothing, or "Not signed" |

No state blocks opening. A player decides what to show. Editing a signed deck makes it `modified`; sign it again after the edit.

**Names and keys.** `signer.name` is a label the key holder wrote. A player SHOULD show it with a short fingerprint of the key (the first 8 bytes of the SHA-256 of the key's SubjectPublicKeyInfo DER, as four groups of four uppercase hex digits, `XXXX XXXX XXXX XXXX`), and treat the name as checked only for a key the person has chosen to trust. A key is one small file that the signer keeps private and backed up. If it is lost, the signer makes a new key: old decks still verify and show the old fingerprint. If it leaks, the signer stops using it and says so wherever they publish. Distributing keys and revoking them are left to the host and the signer.

**Trust (§8).** Trust is remembered as the deck id plus the signer's key, as §8 describes.

The reference tools are `ix-sign` (keygen, sign, verify, unsign) and `ix-pack sign`, `verify` and `keygen`, which call it.

## 12e. Edit operations (one data format)

One format describes a change to a deck, for live patches (§6a), AI edits and history entries (`patches[]` in §12a). An operation is an object with `op` and the fields it needs. Slides and slots are addressed by id, never by position.

| op | Fields | Effect |
|---|---|---|
| `insert-slide` | `after`, `html` | Adds a slide after the named one |
| `replace-slide` | `slide`, `html` | Replaces a slide's content, keeping its id |
| `replace-slot` | `slide`, `slot`, `html` | Replaces one `ix-slot` |
| `hide-slide` | `slide` | Skips the slide |
| `delete-slide` | `slide` | Removes the slide, and its notes with it |
| `move-slide` | `slide`, `after` | Moves the slide after another |
| `set-notes` | `slide`, `fields` | Sets the slide's `ix-about` (`summary`, `answers`, `facts`, `keywords`, `talk`) |
| `set-manifest` | `path`, `value` | Sets one manifest value, addressed by a JSON Pointer |

A reader ignores an `op` it does not know and keeps it in history. Whether an operation may be applied is decided by the change levels (§11c); the format only says what the operation is.

## 12f. Accessibility metadata (optional, additive)

An optional `accessibility` manifest block says how accessible a deck is, in the schema.org terms that EPUB uses. It describes; it does not change how a deck plays.

```json
"accessibility": {
  "accessModeSufficient": ["textual", "visual"],
  "accessibilityFeature": ["captions", "alternativeText", "readingOrder", "reducedMotion"],
  "accessibilityHazard": ["flashing", "motion"],
  "accessibilitySummary": "Narrated with captions; every image has alt text; the title sequence flashes."
}
```

- `accessModeSufficient`: ways of perceiving the content that are enough on their own (`textual`, `visual`, `auditory`, `tactile`, or a combination such as `"textual,visual"`).
- `accessibilityFeature`: features present, for example `captions`, `transcript`, `alternativeText`, `readingOrder`, `displayTransformability`, `highContrastDisplay`, `reducedMotion`.
- `accessibilityHazard`: hazards present (`flashing`, `motion`, `sound`), or `none`, or `unknown`. `flashing` and `motion` are also advisory descriptors (§11d), so a single slide can carry them with `ix-advisory`.
- `accessibilitySummary`: a plain-language summary.

The values are an open vocabulary. A player MAY show a warning from `accessibilityHazard` before a deck starts.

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
| Safe reading | "Deck text is data" | Five rules for AI that reads a deck: mark the data, a tool-less reader, controls as the only actions, hard blocks, filter before prompting (§10a) |
| AI-use flags | `read`, `quote`, `modify`, `train` | Added `search`, `y` and `n`, and a mapping to the IETF AIPREF labels with most-restrictive-wins (§11c) |
| Typed controls | `label`, `does` | Optional `name`, `description` and `inputSchema`, the shape of an MCP or WebMCP tool (§10a) |
| Answer policy and AI role | `notCovered` | `scope`, `handoff`, `languages`, `cite` and the `aiRole` ceiling; the presenter picks off, text, co-speaker or presenter per show (§10a) |
| Text of a slide | Not defined | One extraction order for every reader (§10a) |
| Provenance slot | Not defined | `META-INF/` in `.ixd` and a `c2pa` script in the head of a single file are reserved (§2.4) |
| Live patch preview | Rights check only | AI patches show in presenter view first; `data-ix-origin` marks AI-made slides (§6a) |
| Viewer advisory | Not defined | Optional `advisory` block and `ix-advisory` attribute: minimum age, descriptors, allowed and denied regions; players and AI follow them (§11d) |
| Your own data | `x-` fields and `extensions` only | A free `meta` block with no prefix, and self-describing extensions (`$about`, `$schema`); extension names, the `data-*` and `x-` attribute rule, and an optional public register (§12c) |
| Core and modules | One document | A small core plus 13 optional modules, an optional `uses` hint and an optional `profile` field (§3a) |
| AI notes | Kept in the nodes of the AI layer | A hidden `ix-about` inside each slide; the AI layer keeps the brief, outline, controls, rules and knowledge (§10a) |
| Signing | Open question | Optional signing: Ed25519 over a hash of every file, never blocking; Q13 and Q15 resolved (§12d) |
| Threat model | Not written | An informative section: what a deck can try, where each threat is handled (§8a) |
| Accessibility | Not covered | Optional `accessibility` metadata in schema.org terms (§12f) |
| Portrait | Open question | Reflow by default; a portrait variant is optional; Q7 resolved (§4.4.4) |
| Interactions | Not covered | Optional `interactions[]`: poll, quiz, form and hotspot declarations on typed controls (§10b) |
| Data sources | Not covered | Optional `data[]` and `ix-data`: files in `data/`, API sources with a stored snapshot (§9a) |
| Edit operations | Live patch ops in §6a | One edit-operation format for live patches, AI edits and history (§12e) |
| Timed marks | Not covered | Optional `marks[]` in a narration entry linking moments to slides and build points (§5.2.7) |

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
| A24 | Decided (2026-11-30): an AI may speak. The presenter chooses its role for each show (off, text, co-speaker, presenter) within the author's `aiRole` ceiling, and recorded narration stays baked and is never rewritten. |
| A25 | Decided (2026-11-30): viewer safety is optional, advisory labels (`advisory`) that players and AI follow, with no limit on what an author may create. Assumptions: age is a number of years, regions are ISO 3166-1 alpha-2 codes, the player supplies the viewer's age and region, and nothing is looked up over the network. |
| A26 | The 2026-11-30 research recommendations adopted in 0.4 (safe reading, AIPREF-aligned flags, typed controls, answer policy, text order, provenance slot, patch preview) are optional fields and reader or host rules; none touches slide content. Provenance signing with C2PA, accessibility metadata and interactive components stay for 0.5. |
| A27 | Decided (2026-11-30): authors may carry their own data without a prefix in `meta`, and may name extensions with `$about` and `$schema` links that are never fetched automatically. A public register of extension names is optional. |
| A28 | Decided (2026-11-30): the spec splits into a small core plus optional modules, with an optional `uses` hint. Nothing is removed. |
| A29 | Decided (2026-11-30): what an AI needs to know about a slide lives in a hidden `ix-about` inside that slide; the AI layer keeps only what spans the deck. |
| A30 | Decided (2026-11-30): `profile` (deck, page, video) is an optional declaration of how an artifact is experienced. The name reuses a v0.1 field; the old values are still read and mean nothing. The new title "open format for playable documents" waits for his confirmation, so the name is not changed. |
| A31 | Decided (2026-11-30): basic signing is in 0.4, optional and never blocking. |
| A32 | Decided (2026-11-30): the spec defines what a deck declares; how a player behaves is each vendor's differentiator, so player behaviour belongs in the non-normative player guidelines. |
| A33 | Decided (2026-11-30): a deck has no way to call AI models or MCP tools; that stays in the player, within the rights block. |
| A34 | Decided (2026-12-01), partly reversing A10: packaged narration plays untouched; with no audio a player MAY voice the deck's own script with its voice tag and timed marks; every narrated deck carries script, marks and voice tag; each take carries the voice tag and an AI marker; the first take is always recoverable; narration a person recorded or a cloned voice made is never replaced without an explicit yes (§5.2.8). |
| A35 | Decided (2026-12-01): narration follows reveals. The voice and the text of a step move together: with a click the voice waits for the presenter at each point and starts at it; in auto-play, Play and video the voice reveals each point as it reaches it. Scripts mark each point with [step]; tools write them by default and warn when the count differs from the slide's points (§5.2.9). |
| A36 | Decided (2026-12-01), refining A35: each reveal point has its own self-contained narration clip (one complete thought, own opening and closing, no reference to another clip), attached to it and started together with its reveal. A click reveals and starts the clip; with voice pacing or in auto-play the next reveal follows the clip's end plus a short beat. A player never cuts speech: a running clip is faded out (at least 150 ms) when the next starts. One audio with marks is only for continuous animation, where the voice is paused only in a silence gap (§5.2.9, §5.2.10). |
| A37 | Decided (2026-12-01): pronunciation is data, not script spelling. One lexicon with layers built-in < user < deck is applied to every voice at render time; authors write terms normally (AI, GenAI, brand names, figures with units); a check step lists uncovered terms before rendering and suggests entries; the deck lexicon travels with the deck and is part of its content hash (§5.2.11). Setting `narration.interrupt` (fade or queue) says what a click does while a clip is still speaking (§5.2.10). |
| A38 | Decided (2026-12-02): every all-caps term of two to six letters (digits allowed) is an abbreviation and is spelled letter by letter unless a lexicon says it is a word; a headline written wholly in capitals reads as ordinary words. A script written by a model comes with its pronunciation list (abbreviations, brands, names, special terms with `kind` and `say`), which goes into the deck lexicon; an undeclared abbreviation is a warning with a template to fill in (§5.2.11). |

## 16. Open questions

| # | Question | My lean |
|---|---|---|
| Q1 | ~~Linked media?~~ Resolved 2026-11-28: allowed with hash + embedded fallback (§9.1). | |
| Q2 | Require decks to support `seek` for video export, or accept real-time capture? | Recommend, not require. |
| Q3 | Do you want an "unrestricted" mode where trusted decks can also access local files / Node (e.g. live system demos)? | Only as an explicit per-deck developer setting, off by default. |
| Q4 | Vendor-neutral spec name, mimetype and schema `$id` domain, before 1.0? | Yes; still open. |
| Q5 | Bundle GSAP/Three.js etc. in the host so decks stay small, or always vendor per deck? | Host bundles a pinned "standard library"; decks may vendor their own versions. |
| Q7 | ~~Should AI-generated decks be required to include a portrait variant?~~ Resolved 2026-11-30: reflow by default; the portrait variant is optional and nobody is required to supply it (§4.4.4). | |
| Q8 | Mobile app scope for v1: player and remote only, or editing too? | Player + remote + light edits (text, slots); full editing is desktop. |
| Q9 | Should a 'smart dark' auto-conversion (AI rewrites literal colours to tokens on import) run automatically, or only on request? | On request, with preview. |
| Q10 | Which voice engines ship in v1 (see `tts-engine-research.md`)? | Kokoro offline default; ElevenLabs as cloud upgrade; plug-in interface for the rest. |
| Q11 | Should the ImpressionX app publish straight to YouTube/Instagram (needs their APIs and sign-in), or only export files for upload? | Export files in v1; direct publish later (host feature, not format). |
| Q13 | ~~Package signing: format and when?~~ Resolved 2026-11-30: optional signing in 0.4, hashes of every file signed with Ed25519, never blocking (§12d). Key distribution and revocation stay with the host and the signer. | |
| Q14 | Flowing multi-page documents (long resumes, newsletters)? | Not in 0.3; fixed pages only. Revisit with real demand. |
| Q12 | Should the app bake measured timing automatically on every save, or only when narration audio changes? | On every save that changes narration, media or points. |
| Q6 | Audience interaction (live polls, Q&A on phones) in the format, or app-only? | Format defines the hook (`ix-poll` slot), app provides the service. |
| Q15 | ~~Should the AI layer be signable?~~ Resolved 2026-11-30: `ai/` is among the files the signature covers (§12d). | |
| Q16 | Standard interactive components (hotspot, poll, quiz, enquiry form) as named, declared components? | Yes, in 0.5. The AI layer's `controls` already lists what can be operated. |
| Q17 | Should the advisory carry a standard vocabulary of descriptors and an age scheme per country, or stay free tokens plus a number? | Stay simple in 0.4; revisit with real use. |
| Q18 | Who verifies a viewer's age and region? | The host and the operator, never the format. |
