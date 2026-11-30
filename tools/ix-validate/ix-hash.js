#!/usr/bin/env node
/*
 * ix-hash: the slide content hash of IX spec 0.4 section 2.4.
 *
 * hash = "sha256:" + hex SHA-256 of the UTF-8 bytes of the slide's markup as written in the file
 * (from the opening <ix-slide to its closing tag), leaving out any <ix-about> element, with every run of
 * ASCII whitespace collapsed to one space and leading and trailing whitespace removed. (The slide's own
 * AI notes are not part of what they describe.) The AI layer (section 10a) stores it in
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

// Hash of one parsed ix-slide node, leaving its <ix-about> elements out.
function hashSlideNode(html, n) {
  const loc = n.sourceCodeLocation;
  if (!loc || typeof loc.startOffset !== 'number' || typeof loc.endOffset !== 'number') return null;
  const cuts = [];
  (function walk(node) {
    for (const c of node.childNodes || []) {
      if (c.tagName === 'ix-slide') continue;
      if (c.tagName === 'ix-about' && c.sourceCodeLocation) { cuts.push([c.sourceCodeLocation.startOffset, c.sourceCodeLocation.endOffset]); continue; }
      walk(c);
    }
  })(n);
  cuts.sort((a, b) => a[0] - b[0]);
  let s = '', pos = loc.startOffset;
  for (const [a, b] of cuts) { s += html.slice(pos, a); pos = b; }
  return contentHash(s + html.slice(pos, loc.endOffset));
}

function slideHashes(html) {
  const doc = parse5.parse(html, { sourceCodeLocationInfo: true });
  const out = {};
  (function walk(n) {
    if (n.tagName === 'ix-slide') {
      const id = (n.attrs || []).find((a) => a.name === 'id');
      if (id && id.value) { const h = hashSlideNode(html, n); if (h) out[id.value] = h; }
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
module.exports = { contentHash, slideHashes, hashSlideNode };
