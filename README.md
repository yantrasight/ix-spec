# IX Open Presentation Format

> **Working draft for review and testing.** It may change before 1.0 and carries no compatibility promise. Licensed CC BY 4.0 (spec text) and MIT (code, schemas, samples, skill), so you are free to share it and build test implementations.

IX is an open file format for presentations and documents that play. Every slide is free HTML, CSS and JavaScript. A small, strict layer (a JSON manifest and `ix-slide` marks) tells any player where the slides are, how they are timed and which versions exist. IX works offline, and from 0.4 a deck can carry an optional AI layer and a rights block.

IX is meant for humans and AI together: an AI tool (Claude, ChatGPT, Gemini or your own) writes the slides, and any IX player presents, plays or exports them.

**Current draft: 0.4** (30 Nov 2026). Read [`spec/ix-format-spec-0.4.md`](spec/ix-format-spec-0.4.md).

## Repository layout

| Path | What it is |
|---|---|
| [`spec/`](spec/) | The specification. `ix-format-spec-0.4.md` is normative; `parts/` is the same text as a small core plus 13 optional modules (the full file is assembled from them with `tools/spec-parts`); `ix-player-guidelines.md` is recommended player behaviour (not part of the format); `history/` holds the earlier drafts 0.1 to 0.3 |
| [`schemas/`](schemas/) | JSON Schemas (2020-12): `ix-deck` (manifest), `ix-history` (history index), `ix-ai` (AI layer) |
| [`samples/`](samples/) | Conforming and deliberately broken sample decks from every draft |
| [`tools/`](tools/) | Reference tools: `ix-validate`, `ix-hash` and `ix-sign` (Node.js), `ix-pack`, `ix-upgrade` and `spec-parts` (Python 3) |
| [`conformance/`](conformance/) | What each sample must report (`expected.json`) and the runner that checks it |
| [`skill/`](skill/) | The IX authoring skill: instructions that teach an AI assistant to write valid IX files |
| [`players/`](players/) | Reserved for lightweight player libraries (coming later) |
| [`EXTENSIONS.md`](EXTENSIONS.md) | Optional register of extension names |
| [`CHANGELOG.md`](CHANGELOG.md) | What changed from 0.1 to 0.4, and the backward-compatibility rules |

## Quick start

You need Node.js 18 or later and Python 3.

```
cd tools/ix-validate && npm install && cd ../..
node tools/ix-validate/ix-validate.js samples/folder-deck-0.4.ixd
node tools/ix-validate/ix-validate.js samples/needs-attention-0.4.ix.html
node tools/ix-validate/ix-hash.js samples/folder-deck-0.4
python tools/ix-pack/ix-pack.py pack samples/folder-deck-0.4 -o my-deck.ixd
python tools/ix-upgrade/ix-upgrade.py my-old-deck.ix.html --dry-run
node conformance/run.js
```

`ix-validate` exits 1 when a deck is not conforming. `conformance/run.js` checks every sample against `conformance/expected.json`, upgrades the older drafts and round-trips a package.

## A deck in one file

```html
<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Hello</title>
<script type="application/ix+json">{ "ix": "0.4", "id": "urn:uuid:00000000-0000-4000-8000-000000000001", "title": "Hello", "revision": 1 }</script>
</head>
<body>
  <ix-slide id="hello"><h1>Anything the web can do, a slide can do.</h1></ix-slide>
</body></html>
```

Save it as `hello.ix.html`. It opens in any browser and in any IX player. A deck can also be a folder with `deck.json`, or a zipped `.ixd` package.

## Using the skill with an AI assistant

`skill/ix-author/` is an Agent Skill (`SKILL.md` plus reference files) that teaches an assistant to write valid IX files. Zip the `ix-author` folder and upload it as a skill in Claude, or give the files to another assistant as instructions.

## Status and versioning

0.1 to 0.4 are numbered drafts. A draft may change what an earlier draft said; every step ships an upgrade path in `tools/ix-upgrade`. From 1.0 the format only grows: new versions add optional features and never break a conforming deck (spec §12). Schema `$id` values use a draft path, `https://www.yantrasight.com/ix/draft/schemas/`; the final, vendor-neutral name and domain are an open question (Q4 in the spec).

## Contributing

Issues and pull requests are welcome. See [`CONTRIBUTING.md`](CONTRIBUTING.md).

## License

- Specification text (`spec/`, `CHANGELOG.md`): [CC BY 4.0](LICENSE-SPEC.md). Suggested credit: "IX Open Presentation Format, Yantrasight Technologies, CC BY 4.0".
- Code, schemas, samples, skill and player libraries: [MIT](LICENSE).
- Patents: Yantrasight promises not to assert its patents against anyone implementing IX ([PATENTS.md](PATENTS.md)).
- Names: forks are welcome under their own name; "IX compatible" means passing the conformance suite ([TRADEMARKS.md](TRADEMARKS.md)).

IX is developed by [Yantrasight Technologies](https://www.yantrasight.com). ImpressDeck is Yantrasight's reference app for IX.
