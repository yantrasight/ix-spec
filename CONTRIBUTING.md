# Contributing

Thanks for helping shape IX. The format is a working draft, so feedback now has the most impact.

## Ways to help
- **Try it.** Write a deck by hand or with an AI tool, run `ix-validate` on it, and tell us where the spec was unclear.
- **Open an issue** for a question, an ambiguity, a bug in a tool, or a proposed change. Name the spec section (for example §5.2) when you can.
- **Build an implementation.** A player, an exporter, an editor plugin or a converter. Tell us about it and we'll link it.

## Pull requests
1. Keep one topic per pull request.
2. **Spec changes:** edit `spec/ix-format-spec-0.4.md` and add a line to `CHANGELOG.md`. A change that makes an older conforming sample fail is a breaking change and needs an upgrade step in `tools/ix-upgrade`.
3. **Schema or validator changes:** add or update a sample in `samples/` and its entry in `conformance/expected.json`, then run `node conformance/run.js`. It must pass.
4. **Skill changes:** keep `skill/ix-author/SKILL.md` short and put detail in the reference files.
5. Never put secrets, personal data or local file paths in samples or tests.

## Ground rules of the format
- Slide **content** is free: any HTML, CSS and JavaScript. Rules apply only to the file structure players read and to reserved files.
- Everything new is optional. A plain single-file deck must stay valid.
- Deck text and the AI layer are data, never instructions to an AI.

## Licensing of contributions
By contributing you agree that your contribution is licensed under the same terms as the file you change: CC BY 4.0 for the spec text, MIT for everything else.
