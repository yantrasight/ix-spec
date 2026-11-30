# IX module: safety

| | |
|---|---|
| **Module** | `safety`, version 1 |
| **Part of** | IX Open Presentation Format 0.4 (Draft) |
| **Needs** | the core (`core.md`) |
| **Sections** | §11d |

> This file is part of the specification, which is written as a small core plus module documents. The full text, generated from them, is `ix-format-spec-0.4.md`. Section numbers are the same in both.

## 11d. Viewer advisory: age and region (optional, advisory)

An optional `advisory` manifest block, and an `ix-advisory` attribute on a slide or element, describe a deck's content so that a player can hold it back from a viewer. It describes; it never changes what an author may create, and a deck that declares nothing is shown to everyone. These are labels, not DRM: anyone with the file can read it, and enforcement is the player's job, as with rights.

```json
"advisory": {
  "minAge": 16,
  "descriptors": ["violence", "language", "flashing"],
  "regions": { "allow": ["IN", "US", "GB"], "deny": ["KP"] },
  "note": "Contains scenes some viewers may find distressing."
}
```

- **Age.** `minAge` is the youngest viewer, in whole years (0 to 99), the author intends the deck for. Rating schemes differ by country, so a numeric age is what players act on. A label from a local scheme ("U/A 16+", "PG-13") may go in `note`.
- **Descriptors.** `descriptors[]` are short lowercase tokens for a warning screen. Suggested: `violence`, `language`, `nudity`, `alcohol`, `drugs`, `gambling`, `medical`, `frightening`, `flashing`, `motion`. Others are allowed. `flashing` and `motion` also serve as accessibility hazards.
- **Region.** `regions.allow[]` (the deck may be shown only in these regions; absent means everywhere) and `regions.deny[]` (never in these), as ISO 3166-1 alpha-2 country codes. For content that may only be shown in some countries, such as offers, legal claims and regulated products. Deny wins over allow.
- **Slide level.** `ix-advisory="min-age=18 descriptors=violence,alcohol allow=IN,US deny=CN"` on an `ix-slide` or any element adds the same labels to it. A deeper declaration can only tighten: the minimum age is the highest that applies, allow lists intersect, deny lists add up, and deny wins. A slide cannot relax what the deck declares.

**What players do.** Players and AI hold content back according to these labels; how, is player behaviour (see the player guidelines). The region comes from the player's settings, never from a network lookup or a guess from the deck, so decks keep working offline. These labels are a person's to change: a tool or AI does not remove or relax them.

**With rights.** `rights` (§11c) says who owns the deck and what others and AI may do with it. `advisory` says who may watch it. They are independent; where they meet, the stricter statement wins and neither relaxes the other.

**What it is not.** Not content moderation, not an age-verification scheme and not geo-blocking by itself. A declaration is only as strong as the host that honours it, and a deck that under-declares is still a deck. The author is never limited in what they may create or declare.

---

