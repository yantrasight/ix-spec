# IX module: accessibility

| | |
|---|---|
| **Module** | `accessibility`, version 1 |
| **Part of** | IX Open Presentation Format 0.4 (Draft) |
| **Needs** | the core (`core.md`) |
| **Sections** | §12f |

> This file is part of the specification, which is written as a small core plus module documents. The full text, generated from them, is `ix-format-spec-0.4.md`. Section numbers are the same in both.

## 12f. Accessibility metadata (optional, additive)

An optional `accessibility` manifest block says how accessible a deck is, in the schema.org terms that EPUB uses. It describes; it does not change how a deck plays.

```json
"accessibility": {
  "accessModeSufficient": ["textual", "visual"],
  "accessibilityFeature": ["captions", "alternativeText", "readingOrder", "reducedMotion"],
  "accessibilityHazard": ["flashing", "motion"],
  "accessibilitySummary": "Narrated with captions; every image has alt text; the title sequence flashes."
}
```

- `accessModeSufficient`: ways of perceiving the content that are enough on their own (`textual`, `visual`, `auditory`, `tactile`, or a combination such as `"textual,visual"`).
- `accessibilityFeature`: features present, for example `captions`, `transcript`, `alternativeText`, `readingOrder`, `displayTransformability`, `highContrastDisplay`, `reducedMotion`.
- `accessibilityHazard`: hazards present (`flashing`, `motion`, `sound`), or `none`, or `unknown`. `flashing` and `motion` are also advisory descriptors (§11d), so a single slide can carry them with `ix-advisory`.
- `accessibilitySummary`: a plain-language summary.

The values are an open vocabulary. A player MAY show a warning from `accessibilityHazard` before a deck starts.

