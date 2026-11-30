# Reference tools

| Tool | Language | What it does |
|---|---|---|
| `ix-validate/ix-validate.js` | Node.js 18+ | Conformance checker for `.ix.html`, `.ixd`, `.ix` and deck folders. `--json` for machine output, `--quiet` hides notes. Exit 1 when not conforming |
| `ix-validate/ix-hash.js` | Node.js 18+ | Computes the slide content hash (spec §2.4) used by the AI layer |
| `ix-pack/ix-pack.py` | Python 3 | `pack`, `unpack` and `check` `.ixd` packages, deterministically and with reader limits (spec §2.3) |
| `ix-upgrade/ix-upgrade.py` | Python 3 | Upgrades a deck from 0.1, 0.2 or 0.3 to 0.4; keeps the original as a history snapshot. `--dry-run` to preview |

Install the validator's dependencies once with `npm install` in `tools/ix-validate`. The validator reads the schemas from `../../schemas/`.
