# IX module: motion

| | |
|---|---|
| **Module** | `motion`, version 1 |
| **Part of** | IX Open Presentation Format 0.4 (Draft) |
| **Needs** | the core (`core.md`) |
| **Sections** | §5, §5.1, §5.1a, §5.5, §5.6, §5.7 |

> This file is part of the specification, which is written as a small core plus module documents. The full text, generated from them, is `ix-format-spec-0.4.md`. Section numbers are the same in both.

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

