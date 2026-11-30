# IX extension register (optional)

IX lets anyone carry their own data in a deck (spec §12c): free `meta`, `extensions["x-name"]` blocks, `x-` fields, `x-` custom values, and `data-*` or `x-` attributes in slides. **Listing here is optional.** An unlisted extension is as valid as a listed one; this page only lets vendors see which names are taken, so that two do not collide.

Name an extension `x-yourname-feature` (for example `x-acme-scorecard`). Describe it with `$about` (a page that explains it) and, if you have one, `$schema` (a JSON Schema for its block). Readers never fetch those links automatically.

To list a name, open a pull request that adds a row.

| Name | Owner | What it carries | About |
|---|---|---|---|
| `x-impressdeck` | Yantrasight Technologies (ImpressDeck) | Export settings (`exports`), how an artifact opens (`open`), the family it belongs to (`family`) | none yet |
