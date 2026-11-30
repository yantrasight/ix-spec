# IX module: history

| | |
|---|---|
| **Module** | `history`, version 1 |
| **Part of** | IX Open Presentation Format 0.4 (Draft) |
| **Needs** | the core (`core.md`) |
| **Sections** | §12a, §12e |

> This file is part of the specification, which is written as a small core plus module documents. The full text, generated from them, is `ix-format-spec-0.4.md`. Section numbers are the same in both.

## 12a. Deck versions and history (normative)

ImpressionX tracks every change to a deck automatically, so nobody manages versions by hand (no "final_v3_really.ix"). The version information lives **inside the deck**, so any player can show history, go back in time, compare and restore.

**Two different version numbers:**
- `ix` = which **spec** version the file follows (§12).
- `revision` = which **version of this deck's content** this is.

**Manifest fields**
```json
"id": "urn:uuid:7f6c1f0e-3b5e-4c1a-9a62-0d5e2b8f1c11",
"revision": 14,
"revisionId": "sha256:9c1e…",
"modified": "2026-11-28T06:40:00Z",
"derivedFrom": { "id": "urn:uuid:1b2c…", "revision": 9, "label": "Master deck" },
"slides": [
  { "id": "title",  "rev": 14 },
  { "id": "growth", "rev": 11 }
]
```

| Field | Rule |
|---|---|
| `id` | REQUIRED. Created once, never changes for the life of the deck. A copy that becomes a separate deck gets a new `id` and records `derivedFrom`. |
| `revision` | REQUIRED integer ≥ 1. Every save that changes content MUST increase it by exactly 1. Never reused, never decreased (restoring an old version creates a *new* revision with the old content). |
| `revisionId` | SHOULD. `sha256:` of the deck content excluding history, so players can detect edits made outside a versioning tool. |
| `slides[].rev` | SHOULD. The `revision` in which that slide last changed; lets players show "changed since you last saw it". |
| `derivedFrom` | MAY. Source deck and revision for variations and copies. |

**History** (package and folder forms)
```
history/
  index.json            # [{ "revision": 14, "date": "…", "author": "…", "via": "claude-mcp",
                        #    "summary": "Tightened growth slide", "changed": ["growth"], "label": null }, …]
  r13/…                 # full snapshot of the deck at revision 13 (same layout as the deck root)
  r12.patch.json        # OR a JSON patch from r12 to r13, to save space
```
- Writers SHOULD keep history in `history/`. Each entry has `revision`, `date`, optional `author`, `via` (app, AI tool, import…), `summary`, `changed` slide ids, and an optional `label` for named versions ("Sent to board").
- Snapshots MAY be full copies or patches; media files are shared, not duplicated.
- Single-file `.ix.html` carries only `revision`/`revisionId` (history would bloat it); history lives in the library or package.
- Sharing a deck without history: "Export clean copy" drops `history/` but keeps `id` and `revision`.
- Entries MAY also carry `kind` (`save`, `live-patch` or `upgrade`), `origin` (`{ type: "person" or "ai", name, via }`), `approval` (`{ by: "person", "auto" or "none", at }`), `patches[]` (the operations of §6a) and `baseHash` (the content hash, §2.4, of each changed slide before the change). AI and tool changes made under §11c are recorded this way.
- Players SHOULD offer: history list, preview any revision, compare two revisions slide by slide, restore (as a new revision).

---

## 12e. Edit operations (one data format)

One format describes a change to a deck, for live patches (§6a), AI edits and history entries (`patches[]` in §12a). An operation is an object with `op` and the fields it needs. Slides and slots are addressed by id, never by position.

| op | Fields | Effect |
|---|---|---|
| `insert-slide` | `after`, `html` | Adds a slide after the named one |
| `replace-slide` | `slide`, `html` | Replaces a slide's content, keeping its id |
| `replace-slot` | `slide`, `slot`, `html` | Replaces one `ix-slot` |
| `hide-slide` | `slide` | Skips the slide |
| `delete-slide` | `slide` | Removes the slide, and its notes with it |
| `move-slide` | `slide`, `after` | Moves the slide after another |
| `set-notes` | `slide`, `fields` | Sets the slide's `ix-about` (`summary`, `answers`, `facts`, `keywords`, `talk`) |
| `set-manifest` | `path`, `value` | Sets one manifest value, addressed by a JSON Pointer |

A reader ignores an `op` it does not know and keeps it in history. Whether an operation may be applied is decided by the change levels (§11c); the format only says what the operation is.

