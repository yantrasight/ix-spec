# IX module: rights

| | |
|---|---|
| **Module** | `rights`, version 1 |
| **Part of** | IX Open Presentation Format 0.4 (Draft) |
| **Needs** | the core (`core.md`) |
| **Sections** | §11c |

> This file is part of the specification, which is written as a small core plus module documents. The full text, generated from them, is `ix-format-spec-0.4.md`. Section numbers are the same in both.

## 11c. Rights: license, copyright and permission to change (optional, additive)

The `rights` manifest block says what others may do with the deck, who owns it, and how its content may be changed by people and by AI. It describes; it does not enforce, and it is not legal advice. Every field is optional. The older top-level `license` string stays valid; when both are present, use `rights.license`.

```json
"rights": {
  "license":   { "id": "CC-BY-4.0", "url": "https://creativecommons.org/licenses/by/4.0/", "text": "rights/license.txt" },
  "copyright": { "holder": "Yantrasight Technologies", "year": 2026, "notice": "© 2026 Yantrasight Technologies", "attribution": "Deck by Yantrasight" },
  "credits":   [ { "asset": "media/hero.webp", "title": "Harbour at dawn", "creator": "A. Rao", "license": "CC-BY-4.0", "source": "https://example.com/harbour" } ],
  "change":    { "default": "approve" },
  "ai":        { "read": "allow", "quote": "allow", "search": "allow", "modify": "approve", "train": "deny" }
}
```

**License.** `license.id` is an [SPDX identifier](https://spdx.org/licenses/), or `LicenseRef-…` for custom terms whose full text is at `license.text`. `license.url` points to the terms. An asset's own license in `credits[]` governs that asset.

**Copyright.** `holder`, `year`, `notice` (players show it in credits and exports carry it where there is room) and `attribution` (the text a reuser must show, when the license requires attribution).

**Credits.** One entry per third-party asset: `asset` (a path in the deck), `title`, `creator`, `license`, `source`, `note`. Writers SHOULD fill it for media they did not create.

**Change levels.** How content may be changed by an AI or a tool after it was written, strictest first:

| Level | Meaning |
|---|---|
| `locked` | No change through tools unless the person unlocks it first. For legal text, prices and disclaimers. A person editing by hand is never blocked. |
| `approve` | A tool or AI acting on its own initiative may propose a change, and a person MUST approve each one before it applies. |
| `slots` | An AI may change the slots (`ix-slot`) the author left editable without asking, and each change is recorded. Everything else stays at `approve`. |
| `open` | Any content may be changed. Changes are still recorded. |

`rights.change.default` sets the deck's level, and `ix-change` (§7.6) overrides it for a slide or element; the nearest wins. When no level is declared, no limit is declared.

**Who a level binds.** A level binds an AI or tool acting on its own initiative or on someone else's behalf: a live patch during a show, an assistant working on a deck it was handed, an agent answering from a deck. It never limits the author working on their own deck. A person editing by hand is never blocked or warned. When a person asks their own tool or AI to change the deck, that request is the approval for `approve` and `slots`; for `locked` the tool first asks whether to unlock it. When no level is declared, a tool acting on its own initiative SHOULD still ask the presenter first.

**AI-use flags** (`rights.ai`). `read` (`allow` or `deny`): may an AI read the deck to answer questions. `quote` (`allow` or `deny`): may it quote or summarise the deck outside the session. `search` (`allow` or `deny`): may a search or AI-search system index the deck's content and show it in results. `modify`: a change level, the ceiling for AI changes. `train` (`allow` or `deny`): may the content be used to train models. `y` and `n` are accepted as exact synonyms of `allow` and `deny`. When absent, `read`, `quote` and `search` mean `allow`, `modify` follows `change.default`, and `train` means no permission is given.

**Alignment with the IETF AI preferences vocabulary.** The flags are chosen to map onto the labels of the IETF AIPREF working group's draft vocabulary (`draft-ietf-aipref-vocab`, a working draft that does not yet reflect consensus, so this is a mapping note and not a dependency):

| IX flag | AIPREF label | Note |
|---|---|---|
| `train` | `train-ai` | Same meaning |
| `read`, `quote` | `ai-use` | When one label must stand for both, use the stricter of the two |
| `search` | `search` | Same meaning |
| `modify` | none | IX only |

AIPREF values are `y` and `n`. When several statements about the same use apply (this deck's flags, a license, a host's policy), the most restrictive wins: if any says no, the answer is no. A label or flag a reader does not know is ignored. The flags are declarations for well-behaved AI and for tools; they cannot stop a determined copier.

**Conflicts.** When the settings and the license differ, the license wins. A tool that sees `open` under a license that forbids derivatives (an SPDX identifier containing `-ND`) MUST treat the deck as `approve` at most and SHOULD warn.

**AI-written content.** `aiFields` and `generator.sourceType` (§12b) mark what an AI wrote. Whether copyright subsists in AI-written content differs between countries, so the spec records provenance and leaves the claim to the owner.

**Recording changes.** Every change an AI or tool makes after the deck was created is recorded in history (§12a) with who made it, how it was approved and when. Live patches (§6a) are recorded the same way when saved.

---

