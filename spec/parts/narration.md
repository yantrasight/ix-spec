# IX module: narration

| | |
|---|---|
| **Module** | `narration`, version 1 |
| **Part of** | IX Open Presentation Format 0.4 (Draft) |
| **Needs** | the core (`core.md`) |
| **Sections** | §5.2, §5.3, §5.4 |

> This file is part of the specification, which is written as a small core plus module documents. The full text, generated from them, is `ix-format-spec-0.4.md`. Section numbers are the same in both.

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

