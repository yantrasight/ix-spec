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

### 4.6 Colour

Colours in slides and tokens are CSS colours, sRGB unless the CSS states another colour space (`color(display-p3 …)`, `oklch()`). CMYK conversion and print colour profiles are the exporter's job, never stored in the deck.

### 4.7 `kind`: a descriptive label (normative)

`"kind": "deck"` describes what the document is, for libraries, search and creation templates. It is an **open string**; absent means `deck`.

Recommended values: `deck`, `pitch`, `report`, `brochure`, `one-pager`, `resume`, `card`, `poster`, `invitation`, `certificate`, `story`, `lesson`. Other values are allowed as they are; `x-` is not required.

- `kind` **MUST NOT** change rendering, playback, timing, export or validation. Everything that matters is stated by its own field (`page`, `frame`, `fit`, `cuts`, …).
- Tools MAY use it to seed creation defaults (a `resume` template starts with `page: "A4"`), and libraries MAY filter by it.
- Tools MUST NOT guess `kind` for existing decks.

---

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
