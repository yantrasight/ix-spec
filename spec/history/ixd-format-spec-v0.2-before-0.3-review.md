- **Presenter view** shows "3 points left", the next point's preview, and the current mode.

> **Working draft for review and testing.** It may change before 1.0 and carries no compatibility promise. Licensed CC BY 4.0, so you are free to share it and build test implementations. This is a superseded draft kept for reference; the current draft is `spec/ix-format-spec-0.4.md`.
# ImpressionX Open Presentation Format — v0.2 (Draft, freedom-first rewrite)

| | |
|---|---|
| **Status** | Working draft. Replaces the *philosophy* of v0.1 (`ixd-format-spec-v0.1.md`); v0.1 stays for reference. |
| **Date** | 2026-11-26 |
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

### 2.3 Package — `.ix` (distribution)

The folder zipped, with `mimetype` first (`application/vnd.impressionx+zip`). Large media is stored uncompressed so video streams and seeks directly from the zip. Media MAY be *linked* instead of embedded (`"media": { "src": "https://…/film.mp4", "sha256": "…", "fallback": "media/film-720p.mp4" }`) for multi-GB decks. **[Q1]**

Conversion between all three is lossless (single-file embeds media as data URIs or sidecar files).

---

## 3. The contract: free inside slides, strict at the file level

Two different things are easy to confuse, and the spec treats them differently:

- **What a slide shows and does** is completely free: any HTML, CSS, JS, WebGL, media, library or layout. Nothing here is restricted.
- **The file structure that players read** (manifest, slide marks, ids, enumerated values, versions) is a strict contract, so that **any player, including third-party players, can never break on a conforming deck**.

### 3.1 Conforming deck (MUSTs for every writer: ImpressionX, AI tools, exporters)

A deck that declares `"ix": "0.2"` or later MUST have:

1. **A manifest** (`deck.json`, or the `<script type="application/ix+json">` block in a single file) that is valid JSON and valid against the schema for its version.
2. **Required manifest fields:** `ix` (spec version), `id` (stable deck id, e.g. `urn:uuid:…`), `title`, `revision` (deck version, §12a).
3. **Slides marked** with `<ix-slide>` (or `[data-ix-slide]`), each with an **`id`** that is unique in the deck, 1–128 characters, Unicode NFC, no whitespace and no `>` (Hindi and other scripts are fine). Ids are stable across revisions; they are how players track and compare slides over time.
4. **Only defined values** wherever the spec lists choices (fit, points, mode, transition direction, audio bus, consent type…). Custom values MUST use the `x-` prefix *and* the player falls back to the documented default for that field (§3.2). Unprefixed unknown values are not allowed.
5. **Only defined or `x-` prefixed manifest fields.** An unprefixed field that the declared version doesn't define is not allowed (it could collide with a future spec field).
6. **Valid timing and reference values:** `ix-at`, `ix-hold`, `duration`, `points`, `mode` match their grammar; every file the manifest references exists in the deck.
7. **Safe packaging:** no paths escaping the package; `mimetype` first and correct in `.ix` packages.
8. **Consent** metadata on cloned voices (§5.2.2).

Decks declaring an older version are checked against that version's rules (a v0.1 deck isn't required to have `revision`). This is how the additive principle (§12) and the strict contract coexist.

### 3.2 Conforming player (MUSTs for every player, ours or third-party)

1. Opens every conforming deck of every version up to the one it supports, with identical behaviour.
2. Ignores unknown fields, elements and attributes; never fails on them; preserves them when saving.
3. For any `x-` or otherwise unknown enumerated value, uses the **documented default** for that field (fit → `reflow`, points → `click`, mode → `auto`, transition → `fade`, direction → `left`, bus → `master`).
4. For a deck newer than it supports: plays it, ignores unknown features, and tells the user which `requires` features it can't do.
5. Never modifies `revision` or history when only presenting.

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
| **`reflow`** (default) | Layout adapts with CSS grid/flex + container queries. Two columns in landscape stack in portrait; images re-crop around a focal point (`ix-focus="60% 40%"`). | Most content slides, text + media, diagrams, charts |
| **`variants`** | Author (or AI) supplies a different layout per ratio class: `@container ix-slide (aspect-ratio < 1) { … }` or `<ix-variant for="portrait">…</ix-variant>`. Host picks the closest variant. | Hero slides, key visuals, designed moments |
| **`scale`** | Fixed canvas (`"canvas": "1920x1080"`), uniform scale to fit, letterbox in `letterbox` colour. Pixel-exact. | Art slides, complex motion graphics, video-like compositions, legacy imports |
| **`cover`** | Fixed canvas scaled to *fill*, cropping edges; the author marks a safe area (`ix-safe="10% 20%"`) that is never cropped. | Full-bleed video, cinematic slides |

Ratio classes the host exposes to CSS (on the slide container): `landscape-wide` (≥ 1.9), `landscape` (1.3–1.9), `square-ish` (0.8–1.3), `portrait` (< 0.8). Also `--ix-ratio` as a number, and size classes `compact` / `regular` / `large` by short-side length.

#### 4.4.4 Portrait phones: viewing modes
Landscape slides on a portrait phone is the hardest case. The deck chooses (default first), and the viewer can switch:
1. **Reflow:** slide adapts to portrait (`reflow`/`variants`).
2. **Story mode:** each slide becomes a vertical card; steps become scroll-revealed sections; swipe between slides. For decks shared as links and read without a presenter.
3. **Letterbox + rotate hint:** for `scale` slides; prompt to rotate the phone.

#### 4.4.5 4K and high-density assets
Vector content (text, SVG, CSS, canvas at device pixel ratio, WebGL) is automatically sharp. Raster media must provide resolutions:
- Images: `srcset`/`<picture>` or `ix-src="media/hero.avif"` with host-generated sizes on import (1x, 2x, 4K). Lint warns if an image is shown larger than its pixels.
- Video: renditions in the manifest (`"renditions": ["720p", "1080p", "2160p"]`); host picks by display size and device power (phones get 1080p, 4K TVs get 2160p). Portrait variants allowed (`film-9x16.mp4`).
- Motion graphics (Lottie, Rive, SVG) are vector and scale free.

#### 4.4.6 Safe areas and input
- Respect `env(safe-area-inset-*)` (notches, rounded corners) and projector overscan (`--ix-safe-area`).
- Touch: swipe = next/prev, tap = next, long-press = presenter menu, pinch = zoom to inspect (presenter can lock it). Hotspots meet a 44 px minimum touch target.
- Phone as remote with presenter view (notes, next slide, timer) is a host feature using the same deck.

#### 4.4.7 Fixed and infinite canvases (opt-in)
- `"canvas": "1920x1080"` + `fit: "scale"` restores the classic fixed slide for a whole deck or per slide.
- `"canvas": "space"`: slides are camera positions on a 2D/3D canvas (zoom-style decks). Camera framing adapts to the viewport ratio.

#### 4.4.8 Exports
PDF, images and video export at a chosen format and resolution (e.g. 16:9 at 4K, 9:16 at 1080×1920 for social). PPTX uses the deck's primary `frame`.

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

- **Who picks:** the presenter, live, at any moment (presenter-view switch and phone remote; keyboard shortcut chosen so it doesn't collide with PowerPoint keys, for example `Shift+A`). Scope: this slide only, or the whole show. A per-slide choice is remembered for that presentation session.
- **Defaults:** deck `"defaults": {"points": "click"}` (default `click` when presenting, `auto` in auto-play/kiosk/video export, `all` in print and thumbnails). A slide may *suggest* a mode (`<ix-slide points="auto">` for a cinematic slide); the presenter's live choice always wins. Nothing is locked.
- **Click rule in `click` mode:** next = next point; when no points remain, next = next slide. A dedicated "skip to next slide" shortcut jumps regardless of remaining points. Back = previous point (instant, no reverse animation), then previous slide.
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
- **Global toggle:** one key (default `V`, for "voice"; `N` is reserved because it means next slide in PowerPoint, and PowerPoint shortcut parity is a requirement), a presenter-view button and a phone-remote button turn narration on or off instantly, from the current point. Turning it on mid-slide starts that slide's narration from the cue matching the current build step, not from the beginning. Turning it off fades the voice out over 0.3 s; builds stay where they are.
- **Per slide or range:** in presenter view the presenter can mark slides "narrate" before or during the show (select a range like 5–9). Marks are saved per presentation session as a **narration plan**, and can optionally be saved back to the deck as the `hybrid` default.
- **Who advances:** while narration is on, cues drive builds and the slide advances when narration ends (unless the presenter clicks first, which skips to the next cue). While off, clicks drive everything, as in a normal live presentation.
- **Clicks during narration:** "next" jumps to the next cue (keeping voice and visuals in sync); "pause" pauses voice and timeline together.
- **Audience-side players** (shared link, mobile app): the viewer gets the same toggle unless the deck sets `"narration": {"viewerToggle": false}`.
- **Signals:** host sends `narration("on"|"off")` through the Player Protocol (§6) so interactive slides can react. Captions follow narration on/off unless shown separately.
- Slides without rendered narration ignore the toggle; presenter view greys out the button on those slides.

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

**Pace.** The presenter or viewer can pick Slow / Normal / Fast (×1.25 / ×1 / ×0.8). Pace scales the tail, holds and reading time. It never changes narration or video speed. This is the answer to "too fast or too slow" being a matter of taste. The deck's `pace` for a video output (§11a) works the same way.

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
5. Run the render preflight (§5.7 below / MCP `render.preflight`) after generating, and fix reported conflicts.

**Render preflight (video and auto-play).** Before the long render, the host runs a timing pass and reports, per output: total duration against `maxDuration`, each slide's length and which layer set it, and conflicts: numeric duration shorter than narration or video, a cue beyond the end of its audio, narration not yet rendered (estimate in use), `pace` that would squeeze holds below their minimum. Preflight is cheap, so an AI can run it in its generation loop.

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

`render` mode + `seek` = deterministic frame-accurate **MP4 export** of even JS-heavy, WebGL decks. **[Q2]** decks that can't seek deterministically get real-time capture as fallback.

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
3. Presenter or viewer choice (quick toggle in player, presenter view and mobile app; for example, light for a bright boardroom, dark for a stage).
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
5. Before finishing, render each slide in both modes (MCP `render.frame(slide, t, {mode})`) and fix contrast or invisible elements.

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

---

## 8. Trust: full power, without being a security hole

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

---

## 10. AI-native by design

- **One-shot creation:** any LLM outputs a single `.ix.html` (L0–L3). No schema compliance needed beyond `<ix-slide>`; the host fills gaps (thumbnails, manifest, notes extraction).
- **Precise edits:** slots, tokens, diagram data, transcripts and timeline cues are small, named, text-based targets — AI can change "the hero image on slide 3" or "make everything 20% slower" without regenerating HTML.
- **Generative media in slots:** `ix-hint` on a slot is a ready prompt for image/video/voice generation (Higgsfield, etc.), and the generated file lands in `media/`.
- **MCP:** ImpressionX exposes the folder as tools (`slide.upsert`, `slot.fill`, `theme.set`, `narration.generate`, `timeline.set`, `render.frame(slide, t)` so the AI can *see* frames and iterate, `render.video`). Separate spec.
- **Provenance:** `generator` metadata per deck and per element for "made with AI" transparency.

---

## 11. Output targets

| Target | How | Notes |
|---|---|---|
| Live presentation | ImpressionX player, presenter view, phone as remote | Primary |
| Shareable link | Static web export (single file or folder) | Fluid canvas shines here |
| Video (MP4/WebM) | Frame-accurate `render` mode via Player Protocol | Voice-over decks become films |
| PDF / images | Final state of each slide (or each pause) | Motion lost by nature |
| PPTX | Native shapes where semantics exist (slots, diagrams, text), video/image for the rest, notes kept | Lossy by nature; that's PowerPoint's ceiling, not ours |
| Import PPTX / Google Slides / Keynote / Marp / Reveal | Map to L3 semantics where possible | Best-effort |

---

## 11a. Output targets: one deck, many outputs (normative)

A deck is a source, not a single product. The same deck can be **presented live**, exported to **PPTX/PDF**, and rendered as **video** for YouTube, YouTube Shorts, Instagram Reels and feed, LinkedIn and so on. Video needs different aspect ratios, pacing, captions and safe zones, so the targets are **declared in the deck at generation time**, not bolted on at export.

**Why at generation time:** turning a 16:9 slide into a 9:16 Reel is a re-layout (text size, order, what fits), not a crop. An AI or author can only do that well while creating the slides. Encoding details (bitrate, codec) stay at export time.

### 11a.1 Deck intent
`"intent": "present" | "video" | "both"` (default `present`). It only changes defaults, never restricts:
- `present`: points default to `click`, narration off, live presenter features.
- `video`: points default to `auto`, narration on, captions on, deck is paced as a film.
- `both`: present defaults when presenting, video defaults when rendering.

### 11a.2 Declaring targets
```json
"outputs": [
  { "id": "live",    "kind": "present" },
  { "id": "yt",      "kind": "video", "preset": "youtube",         "format": "16:9", "resolution": "3840x2160", "fps": 30,
    "captions": "file", "chapters": true, "endScreen": "outro" },
  { "id": "reel",    "kind": "video", "preset": "instagram-reel",  "format": "9:16", "resolution": "1080x1920", "fps": 30,
    "captions": "burn-in", "maxDuration": "90s", "pace": 1.15,
    "slides": { "exclude": ["appendix", "q-and-a"] }, "cover": "title" },
  { "id": "feed",    "kind": "video", "preset": "instagram-feed",  "format": "4:5" },
  { "id": "board",   "kind": "pptx" },
  { "id": "handout", "kind": "pdf", "notes": true }
]
```

| Field | Meaning |
|---|---|
| `id` | Unique target id (referenced by variants and slide filters). |
| `kind` | `present`, `video`, `pptx`, `pdf`, `images`, `web`, or `x-…`. |
| `preset` | Platform defaults the host fills in (§11a.3). Explicit fields override the preset. |
| `format` | Aspect ratio. MUST be one of the deck's `formats` (the author has designed and checked it). |
| `resolution`, `fps` | Render size and frame rate (video/images). |
| `slides` | `{ "include": [...] }` or `{ "exclude": [...] }`: a target can be a cut-down version (a 60-second Reel from a 20-minute deck). Default: all non-hidden slides. |
| `pace` | Multiplier on auto-play holds and transition speed (1.15 = 15% faster). Narration audio is never sped up; holds between items shrink instead. |
| `maxDuration` | Upper limit; the renderer reports, never silently cuts, if the deck runs longer. |
| `captions` | `off`, `file` (separate WebVTT/SRT for upload), or `burn-in` (drawn on video, for sound-off social viewing). |
| `chapters` | Generate chapter markers from `sections` (YouTube chapter list, MP4 chapter track). |
| `cover` | Slide (and optional point) used as thumbnail/cover frame. |
| `endScreen` | Slide id kept on screen at the end (YouTube end screen area). |
| `audio` | Overrides: `{ "music": "media/upbeat.mp3", "loudness": -14 }`. |
| `safeZone` | Override the preset safe zone, as insets in % (`"top 14% bottom 22% left 6% right 12%"`). |

### 11a.3 Built-in presets (host-maintained; values are defaults, not rules)

| Preset | Format | Resolution | Safe zone (UI overlays) | Captions | Loudness |
|---|---|---|---|---|---|
| `youtube` | 16:9 | 1920×1080 or 3840×2160 | 5% all sides; bottom-right end-screen area | file | −14 LUFS |
| `youtube-shorts` | 9:16 | 1080×1920 | top 12%, bottom 22%, right 12% | burn-in | −14 LUFS |
| `instagram-reel` | 9:16 | 1080×1920 | top 14%, bottom 22%, right 12% | burn-in | −14 LUFS |
| `instagram-feed` | 4:5 | 1080×1350 | 5% | burn-in | −14 LUFS |
| `instagram-square` | 1:1 | 1080×1080 | 5% | burn-in | −14 LUFS |
| `linkedin` | 16:9 or 1:1 | 1920×1080 / 1080×1080 | 5% | burn-in | −14 LUFS |
| `tiktok` | 9:16 | 1080×1920 | top 12%, bottom 25%, right 15% | burn-in | −14 LUFS |

Platform limits (maximum duration, file size, codecs) change often, so hosts keep presets updated and check them at export. **[A15]** The safe-zone numbers are approximate; tune per platform.

### 11a.4 How slides adapt per target
- **Responsive slides** (`fit: reflow`) adapt automatically to the target format (§4.4).
- **Variants per target:** `<ix-variant for="reel">…</ix-variant>` or `@container ix-slide (aspect-ratio < 1)`; `for` accepts a ratio class (`portrait`), a format (`9:16`) or an output `id` (`reel`). Most specific wins: output id, then format, then ratio class.
- **Per-target visibility:** any element can carry `ix-only="reel feed"` or `ix-hide="live"` (e.g. a "Follow for more" end card only in social cuts, presenter-only QR codes hidden from video).
- **Safe zones:** the host exposes the active target's safe zone as CSS `--ix-safe-top/right/bottom/left`, and burns captions inside it. The editor overlays the platform UI (like/comment buttons, caption area) when previewing a target.
- **Timing:** in video targets, animation points run in `auto` mode, narration cues drive builds, and `pace` scales holds (§5.1a, §5.6).
- **Interactivity:** clickable or live elements show their final state (or a declared `ix-video-fallback`) in video and PDF targets.

### 11a.5 Rendering
Video is produced with the frame-accurate `render` mode of the Player Protocol (§6: `seek` to each frame). The renderer emits: the video file, captions file(s), chapter list, cover image, and a short render report (duration vs `maxDuration`, slides used, any element that couldn't render deterministically).

### 11a.6 Generation rules for AI authors
1. Ask (or infer from the request) which targets the deck is for, and write them in `outputs` with `intent`.
2. Add every target's format to `formats`, and check each slide renders in it (MCP `render.frame(slide, t, {output})`).
3. For 9:16 and 4:5 targets: fewer words per slide, larger type, key content inside the safe zone, and a variant for hero slides.
4. For video targets: write narration scripts, set `pace`, pick a `cover`, and use `ix-only` for social-only end cards.
5. Never crop text to fit a target; reflow it, use a variant, or exclude the slide from that target.

## 11b. Export fidelity: PPTX and PDF (normative)

**The problem.** HTML text layout (web fonts, flexbox, container units, wrapping) is not the PowerPoint box model. Two things go wrong: the exporter can't tell what an element *means* in arbitrary HTML (a title? decoration?), and PowerPoint doesn't have the deck's fonts, so text re-wraps and overflows.

**The same split as timing: measure geometry, hint meaning.**
- **The exporter measures** from the real render: every text block's box, its line breaks (from the browser's own layout), font family, size, weight, line height and colour; every image's rectangle and crop. It never guesses wrapping.
- **Authors and AI hint** what the exporter cannot infer: roles, what to keep editable, what to flatten, what to skip.

### 11b.1 Hints (all optional)

| Attribute | Values | Effect |
|---|---|---|
| `ix-role` | `title`, `subtitle`, `body`, `bullets`, `quote`, `caption`, `footer`, `code`, `chart`, `diagram`, `media`, `decorative` | Maps to PowerPoint placeholders, reading order, list structure and alt text; `decorative` is hidden from accessibility and reading order. |
| `ix-export` | `native`, `picture`, `skip` | `native`: build real editable shapes/text. `picture`: flatten this element (and its subtree) to an image. `skip`: leave out of this export (presenter-only elements, video-only end cards). Applies to PPTX, PDF and images. |
| `ix-text-fit` | `wrap` (default), `shrink`, `fixed` | `wrap`: keep the measured line breaks. `shrink`: PowerPoint shrink-on-overflow. `fixed`: never alter size or breaks. |
| `ix-alt` | text | Alt text for the exported picture or shape. |

Elements without hints get **inferred** roles (headings → title/subtitle, `ul`/`ol` → bullets, `img`/`svg` → picture or native, text blocks → body). Hints always win over inference.

### 11b.2 Fidelity per output
```json
{ "id": "board", "kind": "pptx",
  "pptx": { "fidelity": "hybrid", "fonts": "embed", "textFit": "wrap" } }
```

| `fidelity` | What you get | Use for |
|---|---|---|
| `faithful` | Each slide looks identical: the rendered slide is the background picture, with the real text laid over it as editable or hidden text (searchable, screen-reader friendly) | Decks with heavy design, motion graphics or effects |
| `hybrid` (default) | Native shapes for text, lists, images and elements hinted `native`; pictures for what PowerPoint can't express | Most decks |
| `editable` | As native as possible; effects that can't be native are dropped or flattened with a warning | Decks the recipient will rework |

`fonts`: `embed` (when the font licence allows, per `fonts[].license`) or `map` (closest safe font; the exporter re-measures with the substitute and shrinks or re-wraps so nothing overflows). `pdf`: `{ "pagePer": "slide" | "point", "notes": true }`.

### 11b.3 What cannot be native, honestly
Blend modes, backdrop filters, CSS/SVG animation, WebGL/canvas, video with alpha, custom transitions and anything scripted become pictures or video in PPTX (video stays video). Hints don't change that; they make the fallback **predictable and explained** instead of surprising. PDF is easy: the browser prints each slide at its design size with live, selectable text and embedded fonts, so only `skip` and `pagePer` matter.

### 11b.4 Export preflight (runs at generation time)
Before exporting, the host reports per slide: what will be native, what will be a picture and why, **text overflow risk** (measured lines with the target font against the box), missing or unlicensed fonts, and unsupported effects. It is exposed to AI tools (MCP `export.preflight`) and to the editor, so problems are fixed while generating, not after sending the file.

### 11b.5 Rules for AI authors
1. Add `ix-role` to titles, bullet lists, quotes, captions and decorations; it costs nothing and fixes most export problems.
2. Mark presenter-only and video-only elements with `ix-export="skip"` (or `ix-only` / `ix-hide`, §11a.4).
3. Prefer bundled fonts with a clear licence, and a safe fallback in the font stack (`font-family: "Inter", Calibri, Arial, sans-serif`).
4. Give text blocks room: leave about 10% slack in boxes, because substituted fonts are wider.
5. Run the export preflight and fix every overflow warning before delivering.

## 12. Versioning and compatibility (normative principle: additive only)

**Principle (2026-11-28): every new version must stay compatible with older ones and only add.** Concretely:

1. **Old decks open forever.** Any reader of version N MUST open and play decks of every earlier version with the same result. No feature, attribute, element, manifest field or behaviour is ever removed or changes meaning.
2. **Additive only.** New versions may add optional attributes, elements, manifest fields, tokens, transition types, protocol messages and modes. They may not make an optional thing required, change a default in a way that alters how existing decks play, or reuse a name with a new meaning.
3. **Deprecate, never delete.** A better way of doing something is added beside the old one. The old name stays supported as an alias for good (example: `ix-at="pause"` is a permanent alias of `ix-at="point"`). The editor and lint may suggest the new form; readers keep accepting the old one.
4. **New decks degrade gracefully in old readers.** Readers ignore (and preserve on save) anything they don't understand. Authors and tools SHOULD give new features a fallback (final-state rendering, `<noscript>`, poster frames), so a deck made for a newer version still presents sensibly in an older app.
5. **Version field.** `"ix": "MAJOR.MINOR"`. MINOR increases with each additive release. MAJOR stays at **1** under this principle; a MAJOR bump is reserved for an unavoidable security break and would still require readers to open older decks. Writers record the lowest version whose features the deck actually uses.
6. **Feature detection over version checks.** A deck can declare `"requires": ["narration", "points"]` so a reader can tell the user exactly what it can't do, instead of refusing the deck.
7. **Conformance suite.** Every release ships sample decks from all earlier versions; a reader passes only if they all still play identically. This is how the additive rule is enforced, not just promised.
   **Reference schema and validator:** `schema/ix-deck.schema.json` and `schema/ix-history.schema.json` (JSON Schema 2020-12, `$id` `https://impressionx.ai/schema/ix/1/deck.schema.json`), validator CLI in `tools/ix-validate/`, sample decks in `samples/`. The schema may only grow; a change that makes any older sample fail is a breaking change.
8. **`x-` prefix** for vendor extensions; promoted features keep their `x-` name as an alias.

**Baseline.** v0.1 and v0.2 are drafts and nothing has shipped, so v0.2 legitimately changed v0.1 (see §13). **From v0.2 onward the additive rule applies**, and the first frozen release should be called **1.0**, equal to v0.2 plus anything added before freezing. As a courtesy, readers also accept v0.1 drafts through permanent aliases: `ixVersion` → `ix`, `.ixd` / `.ixd.html` → `.ix` / `.ix.html`, `<template data-ix-slide>` and `data-ix-slide` → slides, `data-ix-step="N"` → animation points, `<aside data-ix-notes>` → notes, `data-ix-transition` → `transition`. v0.1 `profile` values are read but no longer strip features (§8).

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
- Players SHOULD offer: history list, preview any revision, compare two revisions slide by slide, restore (as a new revision).

---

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
| A2 | The editable working format is a folder; `.ix` zip is for sharing; `.ix.html` is for AI and quick sharing. |
| A3 | Templates are just decks with empty slots; no separate master-slide system. |
| A4 | "Not sandboxed" means no creative limits, while still keeping decks away from the user's files and system. |
| A5 | Chromium (Electron) is the reference renderer. |
| A7 | iOS/iPadOS apps must use WebKit (WKWebView), not Chromium. Features like View Transitions, container queries and some codecs (VP9 alpha, AV1) must be checked against Safari; the host polyfills or falls back. |
| A8 | 16:9 stays the default design frame because most presenting happens on landscape screens; phones and tablets are adapted targets, not the primary design target. |
| A9 | The host never auto-inverts hard-coded colours, because automatic inversion wrecks photos, brand colours and charts. Authors opt in by using tokens. |
| A10 | Narration audio is rendered at build time and stored in the deck; real-time TTS during a presentation is optional, never required. |
| A11 | Default transition and build timings approximate PowerPoint and Keynote conventions (0.7–2 s transitions, about 0.5 s builds); tune after user testing. |
| A12 | Inferring animation points from CSS animations is reliable enough as a fallback; JS-driven animation needs the slide to report points, or plays as one continuous piece. |
| A13 | IX 0.2 as shipped in the first ImpressDeck build is a loose dialect (fields `transition`, `transitionSpeed`, `autoplay`, `interval`, `loop`, `autoplayRate`, string `generator`, slide attribute `narrate`). Decks declaring 0.2 stay valid forever and are read as-is. The strict contract (§3.1) and the full additive rule apply to decks declaring 0.3 or later; v0.1 is honoured through aliases. |
| A14 | History snapshots live in the package/folder (`history/`); the ImpressionX library may store them in its database instead and write them out on export. |
| A15 | Platform presets (resolution, safe zones, duration limits) are host-maintained defaults that change over time; the deck stores only the preset name plus explicit overrides. |
| A16 | Reading speed of 150 words a minute and tails of 0.5 / 1.0 / 2.5 s are starting values; tune with real decks (§5.7). |
| A17 | PPTX can never represent arbitrary HTML; fidelity modes choose between looking identical and being editable (§11b.3). |
| A6 | Extension names changed to `.ix` / `.ix.html` (from `.ixd`) to match the broader "open presentation" positioning. Easy to revert. |

## 16. Open questions

| # | Question | My lean |
|---|---|---|
| Q1 | Linked (not embedded) media for huge decks in v0.2? | Yes, with hash + embedded low-res fallback. |
| Q2 | Require decks to support `seek` for video export, or accept real-time capture? | Recommend, not require. |
| Q3 | Do you want an "unrestricted" mode where trusted decks can also access local files / Node (e.g. live system demos)? | Only as an explicit per-deck developer setting, off by default. |
| Q4 | Vendor-neutral spec name (e.g. "Open Presentation Format") with ImpressionX as reference app? | Yes. |
| Q5 | Bundle GSAP/Three.js etc. in the host so decks stay small, or always vendor per deck? | Host bundles a pinned "standard library"; decks may vendor their own versions. |
| Q7 | Should AI-generated decks be required to include a portrait variant (or pass portrait lint), or is reflow enough? | Reflow by default; the LLM authoring guide asks for portrait variants on hero slides. |
| Q8 | Mobile app scope for v1: player and remote only, or editing too? | Player + remote + light edits (text, slots); full editing is desktop. |
| Q9 | Should a 'smart dark' auto-conversion (AI rewrites literal colours to tokens on import) run automatically, or only on request? | On request, with preview. |
| Q10 | Which voice engines ship in v1 (see `tts-engine-research.md`)? | Kokoro offline default; ElevenLabs as cloud upgrade; plug-in interface for the rest. |
| Q11 | Should the ImpressionX app publish straight to YouTube/Instagram (needs their APIs and sign-in), or only export files for upload? | Export files in v1; direct publish later. |
| Q12 | Should the app bake measured timing automatically on every save, or only when narration audio changes? | On every save that changes narration, media or points. |
| Q6 | Audience interaction (live polls, Q&A on phones) in the format, or app-only? | Format defines the hook (`ix-poll` slot), app provides the service. |
