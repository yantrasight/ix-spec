# IX module: semantics

| | |
|---|---|
| **Module** | `semantics`, version 1 |
| **Part of** | IX Open Presentation Format 0.4 (Draft) |
| **Needs** | the core (`core.md`) |
| **Sections** | §7, §7.1, §7.1a, §7.2, §7.3, §7.4, §7.5 |

> This file is part of the specification, which is written as a small core plus module documents. The full text, generated from them, is `ix-format-spec-0.4.md`. Section numbers are the same in both.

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

