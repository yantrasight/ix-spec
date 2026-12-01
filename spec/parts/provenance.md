# IX module: provenance

| | |
|---|---|
| **Module** | `provenance`, version 1 |
| **Part of** | IX Open Presentation Format 0.4 (Draft) |
| **Needs** | the core (`core.md`) |
| **Sections** | §12b, §12d |

> This file is part of the specification, which is written as a small core plus module documents. The full text, generated from them, is `ix-format-spec-0.4.md`. Section numbers are the same in both.

## 12b. Descriptive metadata and provenance (optional, additive)

Like XMP on a photo: these fields describe the file and never change how it renders, plays or exports.

```json
"description": "A brochure that talks: smart homes in Hyderabad and the intelligence at the edge of home.",
"generator": { "name": "Claude", "via": "impressdeck-mcp", "sourceType": "compositeWithTrainedAlgorithmicMedia" },
"aiFields": ["description", "keywords", "kind"],
"sources": [ { "type": "deck", "ref": "example-company-overview", "title": "Example Co: Company Overview", "use": "facts and copy" } ],
"derivedFrom": { "id": "urn:uuid:…", "revision": 1, "label": "A4 talking brochure", "relation": "expression" }
```

| Field | Rule |
|---|---|
| `description` | MAY. One or two sentences for library cards, search and shared-link previews. |
| `generator.sourceType` | MAY. An IPTC Digital Source Type term (for example `trainedAlgorithmicMedia`, `compositeWithTrainedAlgorithmicMedia`). Written by the host that saved the file, not by the AI. |
| `aiFields` | MAY. Names of manifest fields whose values an AI wrote and no person has reviewed. A field leaves the list when a person edits or approves it. |
| `sources[]` | MAY. What the content was drawn from: `ref` (REQUIRED: path, deck id or URL), `type`, `title`, `use`. |
| `derivedFrom.relation` | MAY. `copy` (independent duplicate), `variation` (audience variant of the same deck) or `expression` (the same purpose in another shape, such as an A4 page or a 9:16 video). |

Writers SHOULD NOT store prompts, personal contact data or device data in these fields. Players MUST ignore them for rendering.

## 12d. Signing (optional, never blocking)

An author can sign a deck so that a player can tell, offline, who signed it and whether it has changed since. Signing is optional: a deck without a signature opens as it always did, and a signature never limits what a deck may contain. It proves that the same key holder signed exactly these bytes. It does not prove who that person is, and it does not make the content safe.

**What is signed.** A hash of every file. For a folder or `.ixd`, every file except `META-INF/ix-signature.json` itself, `exports/` and dot-files. For a single `.ix.html`, the whole file with the signature block removed (together with the one newline written before it). The AI layer (`ai/`) is among the signed files.

**Where it lives.** `META-INF/ix-signature.json` (folder and `.ixd`), or one `<script type="application/ix-signature+json">` block in the `<head>` (single file). A C2PA manifest MAY sit beside it in the other reserved places (§2.4); the two do not depend on each other.

**Format.**

```json
{
  "ixSignature": "1",
  "deck": { "id": "urn:uuid:5a1c0f1e-4b0a-4d8e-9a55-0c2f7d2a9b44", "revision": 3 },
  "signer": { "name": "Yantrasight Technologies", "key": "ed25519:<public key, 32 bytes, base64url>" },
  "signed": "2026-11-30T12:00:00Z",
  "files": { "deck.json": "sha256:…", "index.html": "sha256:…" },
  "signature": "<base64url>"
}
```

`files` maps each path to `sha256:` and the lowercase hex SHA-256 of the file's bytes; a single file uses the one path `@file`. `signature` is Ed25519 over the canonical form of the object without `signature`: JSON with keys sorted at every level, no spaces, UTF-8.

**Verifying.** A reader checks the signature with the public key in the object, then recomputes every hash. It reports one of:

| State | Meaning | A player might say |
|---|---|---|
| `signed` | The signature verifies and every file matches | "Signed by NAME, unchanged" |
| `modified` | The signature verifies, but a file differs, is missing or was added, or the deck id differs | "Modified since it was signed" |
| `invalid` | The signature does not verify, or the object is malformed | "The signature is not valid" |
| `unsigned` | There is no signature | Nothing, or "Not signed" |

No state blocks opening. A player decides what to show. Editing a signed deck makes it `modified`; sign it again after the edit.

**Names and keys.** `signer.name` is a label the key holder wrote. A player SHOULD show it with a short fingerprint of the key (the first 8 bytes of the SHA-256 of the key's SubjectPublicKeyInfo DER, as four groups of four uppercase hex digits, `XXXX XXXX XXXX XXXX`), and treat the name as checked only for a key the person has chosen to trust. A key is one small file that the signer keeps private and backed up. If it is lost, the signer makes a new key: old decks still verify and show the old fingerprint. If it leaks, the signer stops using it and says so wherever they publish. Distributing keys and revoking them are left to the host and the signer.

**Trust (§8).** Trust is remembered as the deck id plus the signer's key, as §8 describes.

The reference tools are `ix-sign` (keygen, sign, verify, unsign) and `ix-pack sign`, `verify` and `keygen`, which call it.

