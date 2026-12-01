# IX module: page

| | |
|---|---|
| **Module** | `page`, version 1 |
| **Part of** | IX Open Presentation Format 0.4 (Draft) |
| **Needs** | the core (`core.md`) |
| **Sections** | §4.5 |

> This file is part of the specification, which is written as a small core plus module documents. The full text, generated from them, is `ix-format-spec-0.4.md`. Section numbers are the same in both.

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

