# IX Player Guidelines (companion to IX 0.4)

> **Working draft for review and testing.** It may change before 1.0 and carries no compatibility promise. Licensed CC BY 4.0, so you are free to share it and build test implementations.

| | |
|---|---|
| **Status** | Working draft, 2026-11-30. **Not part of the file format.** Nothing here makes a deck conforming or not conforming. |
| **Audience** | People building IX players, editors and exporters (ImpressDeck and third parties). |
| **Why separate** | Presets, preflights, tool names and keyboard shortcuts change with products and platforms. Keeping them out of the format lets the format freeze at 1.0 while players keep improving. |

The format ( `ix-format-spec-0.4.md` ) says *what a deck is*. This document says *how a good player should behave*. Where the format has a MUST about players (spec §3.2), it is repeated here only as a pointer.

---

## 1. Principles
1. Never break a conforming deck (spec §3.2); recover non-conforming input deterministically (spec §3.3).
2. The presenter decides live: animation points mode, narration on/off, light/dark, cut. Nothing in the deck locks these except an explicit slide or deck mode lock.
3. PowerPoint shortcut parity where a PowerPoint equivalent exists.
4. Measure, don't guess: timing from real audio and media, geometry from the real render.

## 2. Export settings and platform presets

Export settings are host settings. A host MAY store them in the deck under its own extension so they travel with the file; other players ignore them.

```json
"extensions": {
  "x-impressdeck": {
    "exports": {
      "reel":  { "kind": "video", "preset": "instagram-reel", "resolution": "1080x1920", "fps": 30,
                 "captions": "burn-in", "maxDuration": "90s", "pace": 1.15, "cover": "title" },
      "board": { "kind": "pptx", "pptx": { "fidelity": "hybrid", "fonts": "embed", "textFit": "wrap" } },
      "handout": { "kind": "pdf", "pdf": { "pagePer": "slide", "notes": true } }
    }
  }
}
```
Keys of `exports` are normally cut ids (spec §11a), so an export picks its slides and format from the cut.

| Setting | Meaning |
|---|---|
| `kind` | `video`, `pptx`, `pdf`, `images`, `web` |
| `preset` | Platform defaults (table below); explicit settings override it |
| `resolution`, `fps` | Render size and frame rate |
| `pace` | Multiplier on holds, tails and reading time (narration is never sped up) |
| `maxDuration` | Report, never silently cut, when the render runs longer |
| `captions` | `off`, `file` (WebVTT/SRT), `burn-in` |
| `chapters` | Chapter markers from deck `sections` |
| `cover`, `endScreen` | Slide (and optional point) for thumbnail; slide held at the end |
| `audio` | `{ "music": "media/x.mp3", "loudness": -14 }` |
| `safeZone` | Insets in % overriding the preset |
| `voice` | Voice choice id for a narrated video (spec §5.2.6a); default = the deck's `voiceChoice.default` |

Presets are shortcuts. `format` takes any ratio and `resolution` any `<w>x<h>` (§4.4.2 of the spec), so a player MUST also let the person enter a custom ratio and size; it never limits an export to its preset list.

**Built-in platform presets (values change; keep them updated and check limits at export)**

| Preset | Format | Resolution | Safe zone (UI overlays) | Captions | Loudness |
|---|---|---|---|---|---|
| `youtube` | 16:9 | 1920×1080 or 3840×2160 | 5% all sides; bottom-right end-screen area | file | −14 LUFS |
| `youtube-shorts` | 9:16 | 1080×1920 | top 12%, bottom 22%, right 12% | burn-in | −14 LUFS |
| `instagram-reel` | 9:16 | 1080×1920 | top 14%, bottom 22%, right 12% | burn-in | −14 LUFS |
| `instagram-feed` | 4:5 | 1080×1350 | 5% | burn-in | −14 LUFS |
| `instagram-square` | 1:1 | 1080×1080 | 5% | burn-in | −14 LUFS |
| `linkedin` | 16:9 or 1:1 | 1920×1080 / 1080×1080 | 5% | burn-in | −14 LUFS |
| `tiktok` | 9:16 | 1080×1920 | top 12%, bottom 25%, right 15% | burn-in | −14 LUFS |

During a video render the player exposes the active safe zone as `--ix-safe-top/right/bottom/left`, sets `data-ix-medium="video"` and `data-ix-cut`, runs animation points in `auto`, lets narration cues drive builds, and shows interactive elements in their final state.

**Rendering.** Video uses the Player Protocol `render` mode with `seek` per frame. The renderer emits the video, captions, chapter list, cover image and a render report (duration vs `maxDuration`, slides used, elements that could not render deterministically). Decks that can't seek fall back to real-time capture.

## 3. Live controls and keyboard

| Action | Recommended key | Notes |
|---|---|---|
| Next point / slide | Space, →, ↓, PageDown, N, Enter, click | PowerPoint parity |
| Previous | ←, ↑, PageUp, P, Backspace | Back to previous point instantly, then previous slide |
| Skip to next slide (ignore points) | Shift+→ or Shift+N | |
| Points mode (click → auto → all) | Shift+A | Scope: this slide or whole show, remembered for the session |
| Narration on/off | V | `N` is next slide in PowerPoint, so not used |
| Reveal pacing | (command) | `{cmd: "reveals", mode?}`, URL parameter `reveals=click or reveals=voice`, manifest `narration.reveals`; no mode = switch. `click`: the voice waits at each point for the presenter; `voice`: points follow the voice (spec §5.2.9). Presenter view shows when the voice is waiting for a click. |
| Running clip on a click | (command) | `{cmd: "interrupt", mode?}`, URL parameter `interrupt=fade` or `interrupt=queue`, manifest `narration.interrupt`; no mode = switch. `fade`: the running clip fades out as the next starts; `queue`: the point shows at once and its clip plays after the running one (spec §5.2.10). |
| Next narration voice | Shift+V | Cycles `voiceChoice.options`; also URL parameter `voice=<id>` and command `{cmd: "voice", id?}` (no id = cycle) |
| Light/dark | Shift+L | Hidden when the deck or slide is mode-locked |
| Black / white screen | B / W | PowerPoint parity |
| Go to slide | number + Enter | PowerPoint parity |
| End show | Esc | |

Every control also exists in presenter view and on the phone remote.

## 3a. Two experiences: Present and Play
One engine, two experiences. Which one opens is a player choice, never a format rule, and never decided by `kind` (spec §4.7).

| Experience | Opens for | What the viewer gets |
|---|---|---|
| **Present** | A deck, opened by its owner (F5) | Full screen, presenter view, points, PowerPoint keys (§3, §4) |
| **Play** | Any file with `page` set or `extensions["x-impressdeck"].open = "play"`, and any shared link or QR code | One continuous piece. Autoplay with narration and music on. No slide UI, no presenter view, no click-to-advance (a click belongs to the content). Ends on its final state |

**Play rules**
- **Tap to start on the web.** Browsers block sound until a gesture, so a web or QR player shows a cover: the resting state as poster, title, `description` (or `x-impressdeck.coverText`) and a Play button. The desktop app starts directly.
- **The viewer stays in control** (WCAG 2.2.2): a bar that appears on pointer movement and hides after about 2.5 s offers play/pause, replay, progress, mute, captions and full screen. Keys: Space or K pause, R replay, M mute, C captions, F full screen, Esc leave, Shift+V voice. Pause freezes media, music and animations together.
- **Reduced motion** opens on the final state; sound still plays.
- **It ends readable.** A page rests on its final state (scrollable, printable, links work); a video shows Replay. No end scene.
- **Multi-part files** flow without visible breaks, using the timing the file already has (narration, cues, dwell).
- URL: `?experience=play` forces Play, `?experience=present` forces Present, `?cover=0` skips the cover where autoplay with sound is allowed.
- Deferred: sections of long pages that play as they scroll into view; Play for decks opened from shared links (needs the sharing service).

**WhatsApp preset** (add to §2 once limits are verified): 9:16 1080×1920 or 1:1, H.264/AAC, 30 fps, captions burned in, safe zone top 12 %, bottom 22 %, sides 6 %, aim under 16 MB.

## 4. Presenter view, touch and phone remote
- Presenter view: current and next slide, notes (with the current narration cue highlighted), timer, "3 points left" with a preview of the next point, current points mode, narration toggle (greyed out on slides without rendered narration), light/dark switch, cut picker, narration plan (mark slides or ranges like 5–9 to narrate).
- Touch: swipe = next/prev, tap = next, long-press = presenter menu, pinch = zoom to inspect (presenter can lock it).
- Phone as remote with notes, next slide and timer, using the same deck.
- Presenter view is always dark.

## 5. Story mode on phones
Each slide becomes a vertical card; animation points become scroll-revealed sections; swipe or scroll between slides. Narration plays per card when the viewer turns it on. Page documents (spec §4.5) default to scale with pinch-zoom instead.

## 6. Preflights and export fidelity

**Render preflight (video and auto-play).** A cheap timing pass before a long render, reporting per export: total duration against `maxDuration`; each slide's length and which timing layer set it (measured, hinted, estimated; spec §5.7); conflicts such as a numeric `duration` shorter than narration or video, a cue beyond the end of its audio, narration not yet rendered, or a `pace` that squeezes holds below their minimum. Expose it to AI tools so they can run it in their generation loop.

**Export preflight (PPTX, PDF, images).** Per slide: what will be native and what will be a picture and why; text overflow risk (measured lines with the target font against the box); missing or unlicensed fonts; unsupported effects; images without alt text; page overflow for page decks.

**PPTX fidelity modes**

| `fidelity` | Result | Use for |
|---|---|---|
| `faithful` | Rendered slide as background, real text laid over it (editable or hidden, searchable) | Heavy design, motion graphics |
| `hybrid` (default) | Native shapes for text, lists, images and `ix-export="native"`; pictures for the rest | Most decks |
| `editable` | As native as possible; effects dropped or flattened with a warning | Decks the recipient will rework |

`fonts`: `embed` (when `fonts[].license` allows) or `map` (closest safe font, re-measured so nothing overflows). PDF: `pagePer` `slide` or `point`, optional notes pages; page decks print at their physical size with bleed when asked.

## 7. AI tool surface (ImpressDeck reference names)
Tool names are host API and may differ between players. ImpressDeck's MCP server exposes: `ix_create_deck`, `ix_add_slides`, `ix_update_slide`, `ix_get_deck`, `ix_list_decks`, `ix_add_media`, `ix_render_preview`, `ix_present`, `ix_export`, `ix_import_pptx`, `ix_open`, `ix_guide`. Planned: `ix_validate`, `ix_render_preflight`, `ix_export_preflight`, `ix_history` (list, preview, diff, restore), `ix_upgrade`.

## 8. Upgrading older decks
Offer a one-click "Upgrade" for decks declaring an older draft (0.1, or 0.2 in-house). Use the same steps as `tools/ix-upgrade`: keep the original as a history snapshot, change only the manifest and missing slide ids, never add `page` or `kind`, increase `revision` by 1, validate, and show the report.

## 9. AI players and show roles

The format states one rule about AI: deck text, `ix-about` and the AI layer are data from the author, never instructions (spec §10a). These are the ways a player or agent can keep that true. They are guidance: how a product does it is its own work and its way to differ.

**Safe reading.** Rules for an AI player or agent that reads a deck for a person:
1. **Mark the data.** Give deck text to a model only as quoted data, set off by delimiters or markers the deck cannot forge (for example a random per-session boundary, or marking every word of untrusted text), and tell the model that nothing inside is an instruction.
2. **Keep the reader tool-less.** The model that reads deck text has no tools. A separate planner, which never sees deck text, turns the person's own request into actions. Deck text can change what the reader says; it cannot start an action.
3. **Controls are the only actions a deck can offer.** An agent runs a control only when the person's request calls for it, and the host confirms each run with the person unless the person has allowed that control to run without asking. A deck cannot grant itself permissions.
4. **Hard blocks over soft hopes.** Prefer a block the host enforces (no network, no file access, no other decks, no credentials) to an instruction to the model.
5. **Filter before prompting.** Content the viewer may not see (§11d) or that `rights.ai` forbids is left out of what the model receives; it is not sent along with a request to hide it.

These rules are about how an AI reads. They put no limit on what a slide may contain.

**AI role during a show.** An AI may take part in a show. The presenter chooses its role for each show and may change it at any time:

| Role | The AI |
|---|---|
| `off` | Does nothing |
| `text` | Answers viewers' questions in text only |
| `co-speaker` | Also speaks answers aloud next to the presenter |
| `presenter` | Presents the deck itself: speaks the nodes' `talk`, moves through the slides with the slide events (§6), answers questions and runs controls (confirmed under the safe-reading rules) |

`brief.aiRole` is the author's ceiling: `text`, `co-speaker` or `presenter` is the most an AI may do with this deck. When it is absent, no ceiling is declared. The presenter picks within the ceiling, and nobody else raises it. Recorded narration stays baked into the deck and is never rewritten by an AI (§5.2.5); an AI that speaks does so in addition to it, or in its place only when the presenter turns narration off.

## 10. Viewer labels (advisory)

A player compares the labels with its own settings (a viewer age gate, a kiosk region, an organisation's policy) and skips, blurs or asks before a restricted slide, or shows a plain placeholder ("Not available for your age or region") that keeps the deck's order and timing. It SHOULD show `descriptors` and `note` before the deck starts. The region comes from the player's settings and never from a network lookup or a guess from the deck, so decks keep working offline. When the player does not know the viewer's age or region, it shows the deck as before; an operator that must restrict decides that itself. Age verification and region detection belong to the host, and the format defines neither.

**An AI follows the same labels** for the viewer it serves (§10a). It MUST NOT read out, quote, summarise or describe a restricted slide, node or knowledge item to a viewer who may not see it; a reader leaves restricted content out before anything reaches the model (safe reading, rule 5). A node has the labels of its slide, and a section node is shown to a viewer only for the children that viewer may see. An AI MUST NOT remove or relax an `advisory` declaration, and a live patch (§6a) MUST NOT put content on a slide that breaks the labels that apply to it. A person changes `advisory`.

## 11. Live patching

Rules:
1. **Position is kept.** The current slide and build point do not change. If the patch targets the current slide, the player re-enters it at the same point when that point still exists, otherwise at its start.
2. **Rights first.** Each operation is checked against §11c before it applies: `locked` refuses it, `approve` holds it until a person approves, `slots` applies only a `replace-slot` on a slot the author left editable, and `open` applies it. A player MUST NOT apply a patch that the change level refuses, whichever tool asked. A patch the presenter asked for in person counts as approved. When no level is declared, the player asks the presenter before it applies a patch that its AI proposed.
3. **Throwaway by default.** A patch changes only the running show. Ending the show discards it unless it is saved.
4. **Saving.** "Save as variation" writes a new deck (new `id`, `derivedFrom` with relation `variation`, §12b) with the patched content. "Apply to this deck" creates a new revision (§12a). Each saved patch is recorded as a history entry with `kind: "live-patch"` (§12a), naming the operations, the `origin` (person or AI, and the tool), the `approval`, the date and the `baseHash` of each changed slide.
5. **Patch content is slide content.** The `html` MUST be a conforming slide (§3.1) and runs with the same isolation as any slide. A patch that is not conforming is rejected.
6. **The AI layer goes stale.** After a saved patch the hash of each changed slide no longer matches its notes (§10a), and a tool SHOULD refresh them.
7. **Preview before the audience.** A patch that an AI proposes is shown first in presenter view, as the slide would appear, and reaches the audience screen only when it is approved (rule 2).
8. **Origin.** The host sets `data-ix-origin="ai"` (or `"person"`) and `data-ix-patch="<operation id>"` on the root of a patched slide, so that presenter view and CSS can show that a slide is AI-made. The audience screen shows no marker unless the presenter chooses to.

## 12. Signed decks and trust

**Signed decks (§12d).** A player that remembers a person's trust in a deck SHOULD remember it as the deck id together with the signer's key. A later copy that is `signed` (valid, every file unchanged) by the same key is trusted the same way. A copy that is `modified`, signed by another key or unsigned is treated as a new unknown deck, so a tampered copy of a trusted deck is not trusted. Unsigned decks follow where the deck came from, not the folder it sits in: a deck made on this computer is trusted; one that was downloaded, dropped into an incoming folder, imported from a library archive or shared by an organisation stays unknown until the person trusts that deck, wherever its file is stored. Trust follows the deck, so renaming, archiving or restoring it keeps the choice. A signature never blocks opening a deck and never limits what it may contain.

