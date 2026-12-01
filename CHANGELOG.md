# Changelog

## Repository

- **2026-12-01**: spec sync for narration. §5.2.8 (script, timed marks, voice tag and AI marker travel with the deck; takes; packaged audio plays untouched; a player MAY speak a script when a slide has no audio) and §5.2.9 (narration follows reveals: `[step]` cues, reveal pacing `click` or `voice`, `narration.reveals`, `narration.lead`); standard voice ids reduced to `us-f1`, `us-f2`, `uk-f1`, `us-m1`, `uk-m1`; schema fields `narration.reveals`, `narration.lead`, entry `ai` and `duration`; `ix-validate` no longer counts a package's `history/` revisions as extra decks; sample `narration-reveals.ix.html`. IX authoring skill 0.4.0 adds narration authoring guidance.
- **2026-12-01**: IX authoring skill 0.3.0 adds a quiet version stamp line (`ix-author skill X · IX 0.4`).
- **2026-11-30**: first public working draft. IX 0.4 spec, schemas, samples, reference tools (`ix-validate`, `ix-hash`, `ix-pack`, `ix-upgrade`), conformance runner and the IX authoring skill 0.1.0. Schema `$id` values moved to `https://www.yantrasight.com/ix/draft/schemas/` to match this repository. Code, schemas, samples and skill are MIT; the spec text is CC BY 4.0. Patent promise in `PATENTS.md`, naming policy in `TRADEMARKS.md`.

# IX format changelog, 0.1 to 0.4

> **Working draft for review and testing.** It may change before 1.0 and carries no compatibility promise. Licensed CC BY 4.0, so you are free to share it and build test implementations.

Built from the specs' own change tables, the upgrade tool, the schema notes and the commit log, not from a line-by-line diff of the specs. Section numbers (§) refer to the 0.4 spec unless a version is named.

## At a glance

Four drafts, none frozen. 1.0 is the first release the additive-only rule binds (§12). Drafts are published here for review and testing.

| Version | Date | Name in the spec | What it is | Status |
|---|---|---|---|---|
| 0.4 | 30 Nov 2026 | IX Open Presentation Format | `.ixd` package, creation rules, AI layer, rights, advisory, modules, signing, interactions, data sources, live patching | Current draft |
| 0.3 | 28 Nov 2026, changed in place through 29 Nov | IX Open Presentation Format | Pages and print sizes, cuts and mediums, offline media rule, descriptive metadata, ratio-first pages | Superseded by 0.4, still read |
| 0.2 | 28 Nov 2026 | ImpressionX Open Presentation Format | Freedom-first rewrite: plain HTML with `ix-slide`, timeline, narration, responsive canvas, light and dark | Superseded, still read |
| 0.1 | 26 Nov 2026 (file date) | ImpressionX Deck Format (IXD) | Locked-down slide package with a manifest, capability profiles and click-step builds | Superseded, still read |

## 0.3 to 0.4

Schema means the JSON Schema files (`ix-deck`, `ix-history`, and the new `ix-ai`). Spec means the written text and the slide HTML markup.

| # | Change | Lands in | What changes |
|---|---|---|---|
| 1 | `.ixd` zip package (§2.3) | Spec | `.ixd` is the zipped package; `.ix.html` stays the single file. The `.ix` zip is no longer written but is read forever. A zip is told from HTML by content. Deterministic writing and reading limits are defined. The mimetype-first rule is unchanged from 0.3 |
| 2 | Version `0.4` | Schema | `ix` accepts `0.4`; 0.1 to 0.3 stay accepted. Writers record the lowest version whose features they use |
| 3 | AI layer (§10a) | Spec and schema | Optional `ai/ai.json` (or an `ix-ai+json` block in a single file): a tree index with a brief, per-slide summaries, questions answered, facts with sources and a content hash, plus controls, rules and knowledge. New `ix-ai.schema.json`. Deck text and the layer are data, never instructions to an AI |
| 4 | Controls and change markers (§7.6) | Spec | `ix-control` names what an agent may operate. `ix-change` sets how a slide or element may be changed by AI (`ix-edit` already means what a visual editor exposes, so it is untouched) |
| 5 | Rights (§11c) | Schema and spec | Manifest `rights`: license (SPDX), copyright, credits, change levels `locked`, `approve`, `slots`, `open`, and advisory AI-use flags (`read`, `quote`, `modify`, `train`). The old `license` string stays valid. The license wins in a conflict |
| 6 | Live patching (§6a, §12a) | Spec and history schema | A running player may add or rewrite a slide without losing its place, checked against the rights first. Patches are throwaway unless saved as a revision or a variation, and are logged in history |
| 7 | Creating IX files (§2.4) | Spec | Reserved folder layout, file formats, naming rules, writer rules and the slide content hash. Reference tools `ix-pack` and `ix-hash` |
| 8 | Safe reading, answer policy, typed controls, AI role (§10a) | Spec and schema | Five rules for AI that reads a deck (mark the data, a tool-less reader, controls as the only actions, hard blocks, filter before prompting). `brief` gains `scope`, `handoff`, `languages`, `cite` and the `aiRole` ceiling; the presenter picks off, text, co-speaker or presenter per show. Controls gain `name`, `description` and `inputSchema`, the shape of an MCP or WebMCP tool |
| 9 | AI-use flags aligned with IETF AIPREF (§11c) | Schema and spec | `search` added, `y` and `n` accepted, a mapping to `train-ai`, `ai-use` and `search`, most restrictive wins, unknown labels ignored (a mapping note, not a dependency: the draft has no consensus yet) |
| 10 | Text of a slide (§10a) | Spec | One extraction order for every reader: visible text, alt text, ARIA labels, speaker notes, narration transcript. No Markdown twin is shipped |
| 11 | Provenance slot (§2.4) | Spec | `META-INF/` in `.ixd` and a `c2pa` script in the head of a single file are reserved for a C2PA manifest; signing itself waits for 0.5 |
| 12 | Live patch preview and origin (§6a) | Spec | An AI patch shows in presenter view first and reaches the audience only when approved; `data-ix-origin` marks AI-made slides |
| 13 | Viewer advisory (§11d, §7.6) | Schema and spec | Optional `advisory` block and `ix-advisory` attribute: minimum age, descriptors, allowed and denied regions. Labels, not DRM; players and AI follow them; nothing limits what an author may create |
| 14 | Your own data and extensions (§12c) | Schema and spec | A free `meta` block, self-describing extensions (`$about`, `$schema`, never fetched automatically), the `data-*` and `x-` attribute rule, `x-vendor-` names and an optional public register (`EXTENSIONS.md`) |
| 15 | Core and 13 optional modules (§3a) | Spec | The spec is a small core plus modules (page, motion, narration, semantics, cuts, history, ai, rights, safety, provenance, accessibility, interaction, data). A deck may name the ones it uses in an optional `uses` list; the list is a hint, never a limit. Written as parts in `spec/parts/`; the full text is assembled from them |
| 16 | Optional `profile` (§3a) | Schema | `deck`, `page` or `video` tells a player how to open a file. Old v0.1 values (`static`, `interactive`, `trusted`) are still read and ignored |
| 17 | Per-slide notes (§10a) | Spec | A hidden `<ix-about>` inside a slide carries that slide's summary, answers, facts and keywords for AI. `ai/ai.json` keeps only the deck-wide brief, outline, controls, rules and knowledge. The slide hash leaves `ix-about` out, so editing a note never makes a slide look changed |
| 18 | Signing (§12d) | Spec and tool | Optional Ed25519 signature over the SHA-256 of every file: `META-INF/ix-signature.json` or an `ix-signature+json` block. States signed, modified, invalid, unsigned; never blocks opening. `ix-sign` reference tool |
| 19 | Accessibility metadata (§12f) | Schema and spec | Optional declarations: language, reading order, captions, alt-text coverage, reduced-motion version |
| 20 | Threat model (§8a) | Spec | One page on what a deck can and cannot do to a player, and which risks the format leaves to the player |
| 21 | Portrait (§4.4.4) | Spec | A 9:16 page reflows by default; a portrait variant is optional |
| 22 | Interactions (§10b) | Schema and spec | `interactions[]` (poll, quiz, form, hotspot) built on typed `ix-control`s. A deck cannot call an AI model or an MCP tool; that stays in the player, within the rights block |
| 23 | Data sources (§9a) | Schema and spec | `data[]`, the `ix-data` attribute and a `data/` folder keep a snapshot of an API response so a deck stays offline and honest about its source |
| 24 | One edit operation format (§12e) | Spec and history schema | Live patches, history and AI edits share one list of operations (eight kinds) with a base hash |
| 25 | Timed narration marks (§5.2.7) | Schema and spec | `marks[]` ties words in a narration to builds on the timeline |
| 26 | Behaviour moved out of the spec | Spec | What a player does (safe reading, AI roles, advisory handling, live patch approval, trust memory) is each vendor's own work. The spec only says what a deck declares; the non-normative `ix-player-guidelines.md` carries the rest |
| 27 | Script, timings, voice tag and takes (§5.2.8) | Spec | Every narrated deck carries each slide's script, timed marks and a voice tag (`data-ix-voice`); synthetic audio carries `data-ix-ai="voice"`; a slide may keep several takes and the first stays recoverable; packaged audio plays untouched and a player MAY voice the script when there is no audio; narration made by a person or a cloned voice is never replaced without an explicit yes. Standard voice ids are now `us-f1`, `us-f2`, `uk-f1`, `us-m1`, `uk-m1`; retired ids still resolve to the nearest kept voice |
| 28 | Narration follows reveals (§5.2.9) | Spec | The voice and the text of a step move together. `[step]` cues or marks with `point` say where the voice reaches each point; reveal pacing `click` (the voice waits for the presenter and starts at the point) or `voice` (the point appears just before its words); `narration.reveals` and `narration.lead` in the manifest |
| 29 | One clip per point (§5.2.10) | Schema and spec | Each reveal point has its own self-contained narration clip, started together with its reveal: `data-ix-clip` on the slide's narration audio (0 is the intro), `narration[slide].clips[]`, a script written per point with `[point N]` blocks, a hash per clip. A click reveals and starts the clip; auto-play and voice pacing reveal after the clip ends plus a beat; a running clip is faded out, never cut. One audio with marks stays for continuous animation, where a pause is allowed only at a `hold` (a silence gap before the point's words) |
| 30 | Pronunciation lexicon (§5.2.11) | Schema and spec | One lexicon applied to every voice: layers built-in < user < deck, entries with `ipa`, `say` or `letters`, plural and possessive forms, compounds (AI-powered, AI/ML), figures spoken from their written form, a check step that lists uncovered terms; `narration/lexicon.json` travels with the deck and is recorded in `narration.lexicon` with its hash. `narration.interrupt` (fade or queue) sets what a click does while a clip is speaking |
| 31 | Abbreviations and the pronunciation list (§5.2.11) | Spec | Default rule: two to six capital letters (digits allowed) are spelled letter by letter unless a lexicon entry says they are a word; a headline wholly in capitals reads as words. Lexicon entries gain `kind` (abbreviation, word, name, number, other) and `say` may be IPA. A script comes with its pronunciation list, written into the deck lexicon; the check reports undeclared abbreviations with a template |

Also in 0.4:
- Versioning text rewritten: numbered drafts may change; the additive rule binds from 1.0 (§12). Drafts are published as public working drafts.
- Schema ids moved from impressionx.ai to `www.yantrasight.com` (draft path; a vendor-neutral name stays open, Q4).
- The spec text is licensed CC BY 4.0.
- Decision A6 (28 Nov) is reversed on purpose: `.ixd` is the package extension again, as in 0.1, and `.ix` is read-only legacy.
- Validator: also checks `uses`, `profile`, `ix-about` notes (hidden, stale, duplicates), interactions, data sources, narration marks, and verifies signatures (warnings only).
- Validator: reads `.ixd`, checks `rights`, `advisory`, the AI layer (references, stale hashes, controls, typed control schemas), `ix-control`, `ix-change` and `ix-advisory`, and package naming (case collisions, `exports/`).
- ImpressDeck (tools, not format): `ix_update_ai` and `ai_node` on `ix_update_slide` and `ix_add_slides` keep the AI layer fresh on every edit; deleting a slide removes its node; `ix_validate` points at the fix for `ai-stale`; `ix_create_deck` takes `advisory`.

## 0.2 to 0.3

0.3 turned IX from a slide format into a page format: physical pages, versions of one deck, and a stricter offline rule.

| Area | 0.2 | 0.3 |
|---|---|---|
| Physical documents | Not covered | `page` with named and custom sizes, orientation and bleed; fixed canvas at 96 px per inch (§4.5) |
| Screens for pages | Not covered | Pages list screen formats and are laid out ratio-first; paper size is for print (§4.5.3, ADR-029, added 29 Nov) |
| Document type | Not covered | `kind`, an open descriptive label that never changes behaviour (§4.7) |
| Versions of one deck | `intent` and `outputs[]` with render settings | `cuts[]` (slide subsets plus a format) and the mediums `screen`, `print`, `video`; render settings moved to host extensions (§11a) |
| Narration | Cues bind to elements | Unchanged, plus `ix-emphasis` built-ins and optional voice choice (§5.2.1, §5.2.6a) |
| Offline media | Recommended | Required: linked media needs an embedded fallback and a hash (§9.1) |
| Descriptive metadata | Not covered | `description`, `generator.sourceType`, `aiFields`, `sources` and `derivedFrom.relation` (§12b) |
| Player behaviour | In the spec | Moved to a separate player guidelines document |
| Fixes | | `fit` defaults to `scale` with a pixel canvas; `canvas: "fluid"` defined; colours are CSS sRGB (§4.6) |
| Safety net | Not covered | Validator, deterministic recovery for non-conforming input, conformance samples |

Upgrade behaviour: `outputs[]` becomes `cuts[]` with the same ids and render settings move under `extensions["x-impressdeck"]`. Output ids that collide with reserved words (`screen`, `print`, `video`, `portrait` and the ratios) are not converted and need a new cut id by hand. Players no longer pick an output target on their own; choose a cut when presenting or exporting. Specified but not yet drawn by ImpressDeck: `ix-emphasis`, `ix-diagram`, `ix-chart`.

## 0.1 to 0.2

0.2 dropped the rule that creative features need permission, and made any HTML page with `ix-slide` marks a valid deck.

| Area | 0.1 | 0.2 |
|---|---|---|
| Mental model | Stack of fixed slides | Living composition with timeline, layers and paths |
| Required structure | Manifest, per-slide fragments and a profile | Just `ix-slide` marks; the manifest is optional help |
| Scripts in slides | Banned in the static profile, sandboxed otherwise | Always allowed |
| Security | Capability profiles that removed features | Process isolation and access prompts; no creative feature removed |
| Animation | Click steps only | Timeline, cues, pauses, bring-your-own animation engine |
| Narration and sound | Not covered | Scripts with cues, voice roles with fallbacks, audio stored in the deck, captions, ducking, consent for cloned voices |
| Motion graphics | Needed a script profile | Lottie, Rive and alpha video |
| Smart diagrams | Not covered | `ix-diagram`, data-driven and restylable |
| Placeholders | Not covered | `ix-slot` with hints for people and AI |
| Canvas | Fixed 1920 by 1080 | Responsive by default; fixed and infinite are opt-in |
| Video export | Not covered | Frame-accurate render mode |
| Light and dark | One colour scheme | Token sets for both, live switch, per-slide lock |
| Containers and names | `.ixd` package, `.ixd.html` flat file | `.ix` package, `.ix.html` single file, plus a working folder |
| Manifest | `ixVersion`, `profile`, `canvas` as an object | `ix`, plus `id`, `title` and `revision` required; `generator` as an object; `canvas` as a string such as `1920x1080` |

The in-house 0.2 fields `transition`, `transitionSpeed`, `autoplay`, `interval`, `loop`, `autoplayRate` and the slide attribute `narrate` became defined fields of 0.3.

## Backward compatibility

This is the proposed text for the versioning chapter (§12 of the 0.4 spec carries the normative version).

1. **Principle, unchanged.** From 1.0 every release is additive: nothing is removed or changes meaning, and old decks open forever. Before 1.0 each numbered draft may change things, and every step ships an upgrade path.
2. **Readers of 0.4 open 0.1, 0.2 and 0.3 decks** with those drafts' looser rules. A deck declaring an older version that uses a newer field gets a note, not an error.
3. **Writers record the lowest version whose features the deck uses.** A deck with no AI layer and no rights block can still say 0.3.
4. **Old readers meet new files gracefully.** They ignore and preserve `ai/`, `rights`, `ix-control` and `ix-change`. Rights and AI-use flags are advisory in every version.
5. **Conformance samples** from all earlier versions ship with 0.4 and must play identically.

Permanent aliases (read forever, never required for new decks):

| Alias | Means | From |
|---|---|---|
| `ixVersion` | `ix` | 0.1 |
| `template data-ix-slide`, `data-ix-slide` | `ix-slide` | 0.1 |
| `data-ix-step="N"` | Animation points | 0.1 |
| `aside data-ix-notes` | Speaker notes | 0.1 |
| `data-ix-transition` | `transition` | 0.1 |
| `profile` values | Read, but no longer remove features | 0.1 |
| `ix-at="pause"` | `ix-at="point"` | Earlier in-house drafts |
| `transition`, `transitionSpeed`, `autoplay`, `interval`, `loop`, `autoplayRate`, `narrate` | Defined fields | 0.2 |
| `.ix` and `.ix.html` | Still read; `.ixd` is written from 0.4 | 0.2 |

Package forms:

| Form | Written by | Read by 0.4 |
|---|---|---|
| `.ix.html` single file | 0.2 to 0.4 | Yes, unchanged |
| Folder with `deck.json` | 0.2 to 0.4 | Yes, unchanged |
| `.ix` zip | 0.2 and 0.3 | Yes, read forever; the upgrade tool writes it as `.ixd` and leaves the `.ix` alone |
| `.ixd` zip | 0.1 (older layout) and 0.4 | Yes; the manifest version says which rules apply |
| `.ixd.html` | 0.1 | Yes, as an alias of `.ix.html` |

Upgrade path (each step is idempotent, only the manifest and slide ids are touched, the original is kept in history and `revision` goes up by 1):

| From | Step | What a person must check |
|---|---|---|
| 0.1 | `ixVersion` to `ix`, `profile` removed, `canvas` object to a `WxH` string | v0.1 slide markup stays as it is |
| 0.2 | Adds `id`, `generator` object, theme locked to the deck's current mode, unique slide ids | Nothing; the look is unchanged |
| 0.3 draft | `intent` and `outputs[]` become `defaults` and `cuts[]` | Reserved cut ids; choose a cut when presenting |
| 0.3 to 0.4 | `ix` set to 0.4; `profile` and `uses` inferred; first-draft AI nodes move into per-slide `ix-about`; a `.ix` package is written as `.ixd`; the original is kept as the previous history revision | Slide markup is untouched (slide hashes match before and after); the authoring tool adds `rights` afterwards if wanted |

## Decisions applied while writing 0.4

| 0.3 spec said | 0.4 does |
|---|---|
| A6: extensions are `.ix` and `.ix.html`; `.ixd` is only a v0.1 alias | Reversed on purpose: `.ixd` is the package; `.ix` is legacy; `.ixd.html` stays an alias of `.ix.html` |
| `ix-edit` means what a visual editor may expose | Untouched. The change-level attribute is named `ix-change` |
| §2.2: any file layout is allowed | Still true. The canonical layout is recommended, and naming rules apply only to the reserved folders |
| §12 baseline: 0.3 is changed in place until 1.0 | Rewritten for numbered drafts; the additive rule binds from 1.0 |
| §2.3: `mimetype` is already the first stored zip entry | Kept as it was |
| §12a: writers keep history; Export clean copy drops it | `.ixd` follows it |
| Q4: a vendor-neutral name, mimetype and schema domain before 1.0 | Still open. Schema ids use www.yantrasight.com for drafts, and `.ixd` keeps the provisional mimetype `application/vnd.impressionx+zip` |
| Freedom audit (30 Nov): does 0.4 restrict what an author puts in a slide? | No. `rights`, `ai/`, `ix-control`, `ix-change` and the packaging rules are all optional and describe a deck; none touches slide content. A slide with any markup, scripts, CSS or unknown attributes validates with no new errors or warnings at 0.3 and at 0.4 (regression tests in `scripts/ix04-test.js`) |
| Audit fix: names differing only by letter case | A warning, never an error, and `ix-pack pack` warns and continues (unpacking refuses, to avoid overwriting files) |
| Audit fix: an author's own `ai/ai.json` | Treated as the AI layer only when it has an `ixAi` field or the manifest points to it; otherwise left alone |
| Audit fix: what `approve` binds | Only an AI or tool acting on its own initiative or for someone else (a live patch, an assistant on a deck it was handed). It never limits the author: editing by hand is never blocked or warned, and a person's own request to their AI is the approval. With no level declared, no limit is declared |
| `profile` already existed in v0.1 (static, interactive, trusted) | The name is reused for `deck`, `page`, `video`; the old values are read and ignored, and the upgrade removes only them |
| Where does player behaviour live? | Outside the spec. The spec states what a deck declares; `ix-player-guidelines.md` (non-normative) describes what players may do, so vendors stay free to differ |
