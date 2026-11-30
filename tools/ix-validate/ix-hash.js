#!/usr/bin/env node
/*
 * ix-hash: the slide content hash of IX spec 0.4 section 2.4.
 *
 * hash = "sha256:" + hex SHA-256 of the UTF-8 bytes of the slide's markup as written in the file
 * (from the opening <ix-slide to its closing tag), with every run of ASCII whitespace collapsed to
 * one space and leading and trailing whitespace removed. The AI layer (section 10a) stores it in
 * each slide node, so a player can tell when a summary is stale.
 *
 * Usage:  ix-hash <deck.ix.html | deck-folder>      prints { "<slide id>": "sha256:…" } as JSON
 * API:    contentHash(markup), slideHashes(html)
 */
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const parse5 = require('parse5');

function contentHash(markup) {
  const canon = markup.replace(/[ \t\n\f\r]+/g, ' ').trim();
  return 'sha256:' + crypto.createHash('sha256').update(canon, 'utf8').digest('hex');
}

function slideHashes(html) {
  const doc = parse5.parse(html, { sourceCodeLocationInfo: true });
  const out = {};
  (function walk(n) {
    if (n.tagName === 'ix-slide') {
      const id = (n.attrs || []).find((a) => a.name === 'id');
      const loc = n.sourceCodeLocation;
      if (id && id.value && loc) out[id.value] = contentHash(html.slice(loc.startOffset, loc.endOffset));
      return;
    }
    for (const c of n.childNodes || []) walk(c);
    if (n.content && n.content.childNodes) for (const c of n.content.childNodes) walk(c);
  })(doc);
  return out;
}

function main() {
  const target = process.argv[2];
  if (!target) { console.log('Usage: ix-hash <deck.ix.html | deck-folder>'); process.exit(2); }
  const files = [];
  if (fs.statSync(target).isDirectory()) {
    const idx = path.join(target, 'index.html');
    if (fs.existsSync(idx)) files.push(idx);
    const sd = path.join(target, 'slides');
    if (fs.existsSync(sd)) for (const f of fs.readdirSync(sd).sort()) if (/\.html?$/i.test(f)) files.push(path.join(sd, f));
  } else files.push(target);
  const all = {};
  for (const f of files) Object.assign(all, slideHashes(fs.readFileSync(f, 'utf8')));
  console.log(JSON.stringify(all, null, 2));
}

if (require.main === module) main();
module.exports = { contentHash, slideHashes };
