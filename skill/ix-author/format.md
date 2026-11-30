# IX format essentials (0.4 draft)

The parts of the spec you need to write a good deck. Section numbers (§) point to `spec/ix-format-spec-0.4.md`.

## Containers (§2)
- **Single file** `.ix.html`: manifest in `<script type="application/ix+json">`, slides in the body.
- **Folder**: `deck.json` (manifest) + `index.html` (slides) + optional `media/`, `theme/`, `narration/`, `history/`, `ai/`, `rights/`.
- **Package** `.ixd`: the folder zipped, `mimetype` first and stored. Build it with `tools/ix-pack/ix-pack.py pack`.

## Slides
```html
<ix-slide id="intro" transition="fade">
  <p class="kicker">Customer Summit</p>
  <h1>Meet Orbit</h1>
  <ix-notes>Welcome everyone. Thirty seconds on why we're here.</ix-notes>
</ix-slide>
```
- `<ix-notes>` holds speaker notes (hidden from the audience).
- Inline `<script>` and `<style>` are allowed. Listen for `ix:enter` / `ix:leave` on the slide to start and stop work; handle `ix:next` and call `preventDefault()` to consume a click.

## Size and ratio (§4)
- `frame` in the manifest: `16:9` (default), `4:3`, `16:10`, `1:1`, `9:16`. `formats: ["16:9","9:16"]` lists every ratio the content must work in; reflow with CSS or `<ix-variant for="9:16">`.
- Size with `var(--ix-unit)` (1% of the slide's short side) or container units (`cqw`, `cqh`, `cqmin`). Avoid fixed px layouts and `vw`/`vh`.
- Printable pages: `"page": { "size": "A4" }`, one `<ix-slide>` per page, 96 px per inch. Never add `page` to an existing deck on your own.

## Builds and animation points (§5.1)
- `ix-point` (or `ix-at="point"`) marks a moment where the show may stop; the presenter chooses click, auto or all at play time. `ix-hold="2s"` sets the auto-mode pause.
- `ix-at="+0.4s"` follows the previous element; `ix-at="with:prev"` goes with it; `ix-at="cue:name"` waits for a narration cue.
- `ix-enter="EFFECT [duration] [easing]"`: `fade`, `rise`, `drop`, `left`, `right`, `zoom`, `pop`, `blur`, `wipe`, `wipe-up`, `flip`, `draw`, or your own `@keyframes` name.

## Transitions (§5.6)
`transition="fade|push|push-up|cover|zoom|wipe|blur|flip|morph|none"` on a slide, or a deck default. `morph` animates elements that share an `ix-morph="key"` across consecutive slides. Deck-wide speed: `"transitionSpeed": "slow|medium|fast"`.

## Timing (§5.7)
Declare what a slide waits for, not seconds: `wait-for="narration points"` (or `video`, `reading`, `none`) and `dwell="glance|normal|linger"`, with optional `dwell-min` / `dwell-max`. Never write a `timing` block; players measure and record it.

## Media (§9)
- `<video src="media/clip.mp4" autoplay muted playsinline>` starts when the slide appears. `<audio role="narration">` marks voice-over.
- Music across slides: `<ix-layer kind="audio" src="media/music.mp3" span="intro..close" volume="0.3">`.
- A remote URL is allowed only with a local `ix-fallback="media/..."`.

## Narration (§5.2)
Narration is recorded audio stored in the deck; players never speak a script live. Scripts live in `narration/<slide>.ixs.md` with `{cue:name}`, `[pause 600ms]` and `[voice role]` markup. Slides name voice roles, never engine voice ids. A cloned voice needs consent metadata.

## Theme and light/dark (§7)
Use tokens, not literal colours: `--ix-color-bg`, `--ix-color-fg`, `--ix-color-accent`, `--ix-color-muted`, `--ix-color-surface`, `--ix-color-line`, `--ix-font-heading`, `--ix-font-body`. Declare `theme.modes: ["light","dark"]` and a token set for each, or use CSS `light-dark(a, b)`.

## Versions of one deck (§11a)
`cuts[]` names subsets for other uses: `{ "id": "reel", "title": "60-second Reel", "slides": { "include": ["title","growth"] }, "format": "9:16" }`. Ids must not be `screen`, `print`, `video` or a ratio. `ix-only="print"` / `ix-hide="video"` show or hide an element per cut, format or medium.

## Descriptive metadata (§10)
You may write `kind` (a label only, it never changes playback), `lang`, `description`, `keywords` and `sources[]`, and list them in `aiFields`. Never write host facts such as `created`, `modified` or `generator.sourceType`.
