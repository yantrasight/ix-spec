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

#### 5.2.7 Timed marks (optional)

A narration entry MAY carry `marks[]`: `{ "t": 42.5, "slide": "pricing", "point": 2, "text": "the Pro plan" }`. Each mark links a moment of the narration (seconds from its start) to a slide and, optionally, a build point (0 = before the first), with the words spoken there. They are data only: a player, an AI or a search tool can use them to answer "go back to where it said X". The host that measures the audio (§5.7) writes them; a hand-written mark is as valid. Marks are in time order, and `slide` names an existing slide.

### 5.3 Sound
Background music (as a layer, with ducking under narration), per-element sound effects (`ix-sound="whoosh"` on enter), spatial audio optional. Global mute and volume are host controls.

### 5.4 Video
Any `<video>`, plus host conveniences: `ix-video` with trim (`in`/`out`), loop regions, poster frame, play-on-enter, pause-on-pause, chapter points that act as pause markers, and video-as-background with blend modes.

