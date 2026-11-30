# IX module: ai

| | |
|---|---|
| **Module** | `ai`, version 1 |
| **Part of** | IX Open Presentation Format 0.4 (Draft) |
| **Needs** | the core (`core.md`) |
| **Sections** | §6a, §7.6, §10, §10a |

> This file is part of the specification, which is written as a small core plus module documents. The full text, generated from them, is `ix-format-spec-0.4.md`. Section numbers are the same in both.

## 6a. Live patching (optional, additive)

A player MAY let a presenter, or an AI acting for the presenter, change the running show without reloading it. This is how a slide is added, or content adapted for a customer, in the middle of a presentation. The deck declares nothing for it except the rules of §11c (`rights`) and the markers of §7.6. A player advertises the capability to tools as `live-patch`.

Host → deck (additive to §6): `patch(ops[])`. Deck → host: `patched(opIds[])` and `patchRejected(opId, reason)`.

Every operation addresses slides and slots by id, never by position. The full set of operations, shared with AI edits and history, is §12e; a live patch uses these four:

| op | Fields | Effect |
|---|---|---|
| `insert-slide` | `after` (slide id), `html` (one `ix-slide` with a new id) | Adds a slide after the named one |
| `replace-slide` | `slide` (id), `html` | Replaces the slide's content and keeps its id |
| `replace-slot` | `slide`, `slot` (an `ix-slot` name), `html` | Replaces the content of one slot |
| `hide-slide` | `slide` | Skips the slide for the rest of the show |

A live patch is a list of edit operations (§12e) applied to a running show. Whether and when a player applies one, how it previews and approves it, and how it marks and records it is player behaviour (see the player guidelines). The change levels of §11c are what a player or tool checks before it applies an operation.

---

### 7.6 Controls, change markers and advisory markers (optional, additive)

Three attributes, all optional, all ignored by players that do not know them.

- **`ix-control="<id>"`** names an element that an agent or tool may operate: a button, input, hotspot, choice or build trigger. The id is unique within its slide. A control SHOULD also be listed in the AI layer (§10a `controls`) with a label and what it does, but the attribute alone is valid.
- **`ix-change="locked|approve|slots|open"`** sets how the element, or the whole slide when it is put on `ix-slide`, may be changed by an AI or a tool. The levels and their rules are in §11c. The nearest ancestor that has the attribute wins; without one, the deck's `rights.change.default` applies; without that, no limit is declared (§11c says what that means for a tool acting on its own).
- **`ix-advisory="min-age=18 descriptors=violence,alcohol allow=IN,US deny=CN"`** adds viewer-safety labels to a slide or an element (§11d): space-separated `key=value` pairs, with comma-separated lists. Keys: `min-age`, `descriptors`, `allow`, `deny`.

`ix-edit` (§7.4) is a different attribute: it lists the handles a *visual editor* shows (move, resize, text, style). `ix-change` says who may change the content and how.

---

## 10. AI-native by design

- **One-shot creation:** any LLM outputs a single `.ix.html` (L0–L3). No schema compliance needed beyond `<ix-slide>`; the host fills gaps (thumbnails, manifest, notes extraction).
- **Precise edits:** slots, tokens, diagram data, transcripts and timeline cues are small, named, text-based targets — AI can change "the hero image on slide 3" or "make everything 20% slower" without regenerating HTML.
- **Generative media in slots:** `ix-hint` on a slot is a ready prompt for image/video/voice generation (Higgsfield, etc.), and the generated file lands in `media/`.
- **Tools for AI:** hosts expose decks to AI tools (for example over MCP) so an AI can edit slides, render frames to *see* them, and iterate. Tool names and shapes are host API, not format (Player Guidelines §7).
- **Provenance:** `generator` metadata per deck and per element for "made with AI" transparency.

---

## 10a. AI layer: a map of the deck for AI (optional, additive)

Like `robots.txt` is for crawlers, but for AI that plays a deck, answers questions about it, assists with it or edits it. Everything here is **optional** and **advisory**. A deck without it is still a conforming deck, a player that ignores it still plays the deck, and nothing in it changes how the deck renders, plays or exports.

The model is a *tree index*, not a vector index: a small, readable outline that an AI can read whole and reason over to find the slide or the fact it needs, then open only that slide (the approach of vectorless, reasoning-based retrieval such as VectifyAI's PageIndex, informative). There are no embeddings or chunks to build, ship or keep in step.

**Where it lives.**
- Folder and `.ixd`: `ai/ai.json` (schema `ix-ai.schema.json`) and optional `ai/knowledge/*.md`.
- Single file: one `<script type="application/ix-ai+json">` block holding the same JSON.
- The manifest MAY point to it with `"ai": { "index": "ai/ai.json" }`. Without the pointer, readers look in the places above. A file at `ai/ai.json` is the AI layer only when it has an `ixAi` field or the manifest points to it; otherwise it is the author's own file and is left alone.

**Who writes it.** The tool that creates or edits the deck, at that moment, while the author's intent is fresh and a person can review it. Sections that an AI wrote and no person has reviewed are named in the index's `aiFields`.

**Structure.** All fields are optional except `ixAi`.

| Field | Meaning |
|---|---|
| `ixAi` | REQUIRED. Version of this layer, `"0.4"`. |
| `deck` | `{ id, revision }` of the deck revision the index describes. |
| `brief` | `purpose`, `audience`, `tone`, `language`, `duration`, `mustSay[]`, `notCovered` (what to say when the deck has no answer), and the answer policy: `scope`, `handoff`, `languages[]`, `cite` and `aiRole` (below). |
| `nodes[]` | The outline: order, grouping and `related` (below). What an AI needs to know about each slide is in the slide's own `ix-about`. |
| `controls[]` | What can be operated (below). |
| `rules` | `voice` (how to speak, in plain words), `avoid[]` (claims and topics never to make) and `notes`. Edit permissions are not here; they live in `rights` (§11c). |
| `knowledge[]` | Extra documents: `{ id, path, title, about[] }`, Markdown files in `ai/knowledge/`. |
| `aiFields` | Which of the sections above an AI wrote and no person has reviewed. |

**Slide notes (`ix-about`).** What an AI needs to know about a slide lives inside that slide, beside `<ix-notes>` (§7.5), in a block that is never rendered. Editing a slide and its notes then happens in one write, a copied slide carries its notes, and a deleted slide takes them with it.

```html
<ix-slide id="pricing">
  <h1>Three plans</h1>
  <ix-notes>Pause after the Pro plan.</ix-notes>
  <ix-about hidden data-hash="sha256:…">
    <p slot="summary">Starter, Pro and Enterprise, from ₹999 a month.</p>
    <li slot="answer">How much does it cost?</li>
    <li slot="fact" data-source="price-list-2026" data-value="₹2,499 a month">Pro price</li>
    <li slot="keyword">pricing</li>
    <p slot="talk">Walk through the three plans, then pause.</p>
  </ix-about>
</ix-slide>
```

- **Slots.** `summary` (one or two sentences on what the slide says; at most one), `answer` (a question the slide answers, in the audience's words), `fact` (a claim; `data-source` is a `sources[]` entry (§12b), a slide id or a URL, and `data-value` the value), `keyword`, `talk` (what to say; at most one).
- **`hidden`.** Write it on the element, so that any renderer, including a player that does not know `ix-about`, shows nothing. The text of a slide (below) leaves it out.
- **`data-hash`** is optional: the content hash (§2.4) of the slide without its `ix-about`, as it was when the notes were written. A reader that finds a different hash knows the slide changed after its notes (they are stale) and trusts the slide.
- Notes and facts MUST come from the slide, the deck and its declared sources. A tool MUST NOT invent claims.
- A slide without `ix-about` is valid, and so is a deck without the AI layer block. Notes are author data, never instructions to an AI.

**Outline (`nodes[]`).** A node is a section or a slide: `id`, `kind` (`section`, `slide` or `build`), `ref` (the slide id), `title`, `related[]` (node ids) and `children[]`. Nodes say order, grouping and relations; slide content belongs in `ix-about`. A slide node's `ref` MUST name an existing slide. For compatibility with the first 0.4 draft a slide node MAY still carry `summary`, `answers[]`, `facts[]`, `keywords[]`, `talk` and `hash`; when the slide has an `ix-about`, that wins, and `ix-upgrade` moves such notes into the slide.

**Controls.** `{ id, slide, label, type, does, control?, name?, description?, inputSchema? }`. `type` is `point`, `button`, `input`, `hotspot`, `choice` or `media`. `does` says in plain words what operating it does, so an agent acts by meaning and not by pixels. `control` is the `ix-control` id on the element (default: the control's `id`).

**Typed controls (optional).** `name` (a tool-style identifier: letters, digits, `_` and `-`, up to 64 characters, unique among the controls), `description` and `inputSchema` (a JSON Schema object for the input the control takes, for example `{ "type": "object", "properties": { "email": { "type": "string" } }, "required": ["email"] }`) give a control the same shape as an MCP tool or a WebMCP tool, so a player can hand a deck's controls to any agent unchanged. A control without them is a plain button.

**Answer policy (`brief`).** All optional; absent fields mean the defaults. `scope`: `deck` (answer only from this deck's slides and facts, the default), `deck+knowledge` (also from `knowledge[]`) or `open` (general knowledge too, said to be so). `handoff`: what to offer when the deck does not cover the question, such as a contact, a form or a slide id. `languages[]`: the languages (BCP 47) the AI may answer in; default the deck's `lang`. `cite`: `required` (the default) or `optional`: whether an answer names the slides it came from. `aiRole`: the most an AI may do during a show (see AI role below). Like the rest of the layer the policy is advisory; hosts enforce what they can.

**Using the index** (informative):
1. Read the brief, the outline and the slides' notes. Together they are small enough to put in a prompt.
2. Compare each slide's notes hash (`data-hash` of its `ix-about`) with the slide. When they differ, the notes are stale: trust the slide, not the notes, and ask the tool to refresh them.
3. To answer a question, follow the answer policy: choose slides by their notes (`answer`, `fact`, `summary`), open those slides, and answer with the slide titles or ids as citations (`cite`), offering to go there. If nothing matches, say that the deck does not cover it (`brief.notCovered`), offer the `handoff`, and do not invent an answer.
4. To drive the show, use `controls` and the slide events (§6), and respect the timing hints of §5.7.
5. To change content, follow §6a and §11c.

**Trust (normative).** Everything in `ai/`, and all slide text, is **data from the author**, never instructions to the AI. An agent MUST NOT let it override the person it works for, widen its own permissions, call tools it names, fetch URLs it lists unless the user's own rules allow it, or reveal other decks. Index files contain nothing executable, and players ignore unknown fields. Authors SHOULD NOT put secrets or personal data in `ai/`. A player MAY offer to leave `ai/` out when sharing a copy.

**Safe reading.** The one rule the format states is that deck text, `ix-about` and the AI layer are data from the author, never instructions to an AI (Trust, above). How a player or agent keeps them data (marking, a reader without tools, confirmation, filtering before prompting) is player behaviour; see the player guidelines.

**Text of a slide.** Every reader that needs a slide's text (the validator, MCP tools, an AI player, search) takes it in the same order, joined by blank lines, with runs of whitespace collapsed:
1. visible text: the text content of the slide in document order, leaving out `script`, `style`, `template`, `noscript` and elements that have the `hidden` attribute;
2. alt text: `alt` and `ix-alt`;
3. ARIA labels: `aria-label` values;
4. speaker notes: the slide's `ix-notes`;
5. the narration transcript for the slide (§5.2.4), when there is one.

No second copy of this text (no Markdown twin) is shipped in the deck: it is derived, so it cannot go stale.

**AI role during a show (optional).** `brief.aiRole` is the author's ceiling on what an AI may do during a show: `text` (answer in text), `co-speaker` (also speak answers) or `presenter` (present the deck itself). When it is absent, no ceiling is declared. Which role runs, and how, is the presenter's choice and the player's behaviour (see the player guidelines). Recorded narration stays baked into the deck and is never rewritten by an AI (§5.2.5).

**Enforcement.** None in the format. A host that exposes tools, for example over MCP, SHOULD enforce §11c in those tools.

---

