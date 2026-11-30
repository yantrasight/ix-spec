# IX module: cuts

| | |
|---|---|
| **Module** | `cuts`, version 1 |
| **Part of** | IX Open Presentation Format 0.4 (Draft) |
| **Needs** | the core (`core.md`) |
| **Sections** | §11, §11a, §11b |

> This file is part of the specification, which is written as a small core plus module documents. The full text, generated from them, is `ix-format-spec-0.4.md`. Section numbers are the same in both.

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

