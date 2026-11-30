# IX module: interaction

| | |
|---|---|
| **Module** | `interaction`, version 1 |
| **Part of** | IX Open Presentation Format 0.4 (Draft) |
| **Needs** | the core (`core.md`) |
| **Sections** | §10b |

> This file is part of the specification, which is written as a small core plus module documents. The full text, generated from them, is `ix-format-spec-0.4.md`. Section numbers are the same in both.

## 10b. Interactions (optional, additive)

A deck can declare an interaction: a poll, a quiz, a form or a hotspot. The declaration says what is asked and, for a quiz, which answer is right; it is built on the typed control (§10a) that carries it. How the interaction looks, and how answers are collected, shown or kept, is player behaviour and not part of the format.

```json
"interactions": [
  { "id": "plan-poll", "type": "poll", "slide": "pricing", "control": "plan-choice", "question": "Which plan fits your team?",
    "options": [ { "id": "starter", "label": "Starter" }, { "id": "pro", "label": "Pro" } ] },
  { "id": "price-quiz", "type": "quiz", "slide": "pricing", "question": "What does Pro cost a month?",
    "options": [ { "id": "a", "label": "₹999" }, { "id": "b", "label": "₹2,499" } ], "correct": ["b"] },
  { "id": "contact", "type": "form", "slide": "next-steps", "fields": [ { "name": "email", "label": "Email", "type": "email", "required": true } ] },
  { "id": "floor", "type": "hotspot", "slide": "plan", "targets": [ { "id": "kitchen", "label": "Kitchen" } ] }
]
```

- `type`: `poll`, `quiz`, `form` or `hotspot` (or an `x-` type). `slide`: the slide it is on. `control`: the `ix-control` id of the element that carries it (default: the interaction's `id`).
- A poll or quiz has `options[]` (`id`, `label`); a quiz lists the right ones in `correct[]`; a form has `fields[]`; a hotspot has `targets[]`.
- A correct answer is data in the file, so anyone who opens the file can read it. It is not a secret.
- Nothing here lets a deck call an AI model or an MCP tool.

---

