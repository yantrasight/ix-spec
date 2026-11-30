# IX module: data

| | |
|---|---|
| **Module** | `data`, version 1 |
| **Part of** | IX Open Presentation Format 0.4 (Draft) |
| **Needs** | the core (`core.md`) |
| **Sections** | §9a |

> This file is part of the specification, which is written as a small core plus module documents. The full text, generated from them, is `ix-format-spec-0.4.md`. Section numbers are the same in both.

## 9a. Data sources (optional, additive)

A deck can say where its numbers come from, so that editors and AI know the source of a chart or a table, and so that the deck plays offline.

```json
"data": [
  { "id": "sales", "kind": "csv", "file": "data/sales-2026.csv", "title": "Sales 2026" },
  { "id": "annual", "kind": "pdf", "file": "data/annual-report.pdf", "reference": true },
  { "id": "rates", "kind": "api", "url": "https://api.example.com/rates", "snapshot": "data/rates-2026-11-30.json", "fetched": "2026-11-30T10:00:00Z" }
]
```

- **Files** live in the deck's `data/` folder: CSV, Excel (`xlsx`), JSON, or a PDF or PPTX kept as a reference (`"reference": true`).
- **Use.** A chart or table names the source it draws from with `ix-data`: `<figure ix-data="sales">`.
- **APIs.** An API source carries its `url`, a `snapshot` stored in the deck and the time it was `fetched`, so the deck still plays offline (§9.1). Fetching live data stays the author's slide code or the player's job, and unknown decks still ask before they use the network (§8).
- **Nothing here lets a deck call an AI model or an MCP tool.** That stays in the player, within the rights block (§11c).

---

