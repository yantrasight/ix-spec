#!/usr/bin/env node
/*
 * ix-sign: optional signing of an IX deck, spec 0.4 section 12d.
 *
 * A signature lists the SHA-256 of every file and is signed with an Ed25519 key. Any change to a listed file
 * (or an added or removed file) shows up as "modified". Signing is optional and never blocking: unsigned decks
 * open as they always did. The signature proves the same key holder signed exactly these bytes. It does not
 * prove who that person is, and it does not make the content safe.
 *
 * Works on a single file (.ix.html), a folder or a .ixd package.
 *
 *   ix-sign keygen <keyfile> [--name "Your name"]        make a key (the file is private; keep it safe)
 *   ix-sign sign   <deck> --key <keyfile> [--name N] [--out PATH]
 *   ix-sign verify <deck> [--json]                        exit 0 for signed, 1 for modified or invalid, 3 for unsigned
 *   ix-sign unsign <deck> [--out PATH]
 */
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');

const SIG_PATH = 'META-INF/ix-signature.json';
const SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex'); // Ed25519 SubjectPublicKeyInfo header
const STAMP = new Date(Date.UTC(1980, 0, 1, 0, 0, 0));
const STORED_EXT = new Set(['.mp4', '.webm', '.mov', '.mp3', '.m4a', '.ogg', '.aac', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.woff2', '.zip', '.gz']);
const MIME = 'application/vnd.impressionx+zip';
const BLOCK_RE = /\n?<script[^>]*type=["']application\/ix-signature\+json["'][^>]*>([\s\S]*?)<\/script>/i;

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const sha = (buf) => 'sha256:' + crypto.createHash('sha256').update(buf).digest('hex');

// JSON with keys sorted at every level, no spaces. What the signature covers.
function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  return JSON.stringify(v);
}

function keygen() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const raw = publicKey.export({ type: 'spki', format: 'der' }).subarray(-32);
  return { pem, publicKey: b64u(raw) };
}
const publicKeyOf = (pem) => b64u(crypto.createPublicKey(crypto.createPrivateKey(pem)).export({ type: 'spki', format: 'der' }).subarray(-32));
// Display fingerprint, the same as the app (src/shared/trust.js): SHA-256 over the SPKI DER, first 8 bytes, upper-case hex in four groups,
// "XXXX XXXX XXXX XXXX". Display only; signature verification never uses it.
const fingerprint = (keyStr) => crypto.createHash('sha256').update(Buffer.concat([SPKI_PREFIX, Buffer.from(String(keyStr).replace(/^ed25519:/, ''), 'base64url')])).digest('hex').slice(0, 16).toUpperCase().match(/.{4}/g).join(' ');

function signDoc(doc, pem) {
  const sig = crypto.sign(null, Buffer.from(canonical(doc), 'utf8'), crypto.createPrivateKey(pem));
  return { ...doc, signature: b64u(sig) };
}
function verifyDoc(doc) {
  const { signature, ...rest } = doc;
  if (typeof doc.signer !== 'object' || !doc.signer || typeof doc.signer.key !== 'string' || !doc.signer.key.startsWith('ed25519:')) return false;
  const pub = Buffer.from(doc.signer.key.slice(8), 'base64url');
  if (pub.length !== 32 || typeof signature !== 'string') return false;
  const key = crypto.createPublicKey({ key: Buffer.concat([SPKI_PREFIX, pub]), format: 'der', type: 'spki' });
  return crypto.verify(null, Buffer.from(canonical(rest), 'utf8'), key, Buffer.from(signature, 'base64url'));
}

// ---------- reading a deck ----------
function walkFolder(dir) {
  const files = new Map();
  (function walk(d, rel) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name.startsWith('.') || e.name === 'node_modules' || (!rel && e.name === 'exports')) continue;
      const p = path.join(d, e.name), rp = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(p, rp); else if (e.isFile()) files.set(rp, fs.readFileSync(p));
    }
  })(dir, '');
  return files;
}
async function load(target) {
  const st = fs.statSync(target);
  if (st.isDirectory()) return { kind: 'folder', files: walkFolder(target) };
  const buf = fs.readFileSync(target);
  if (buf.length > 1 && buf[0] === 0x50 && buf[1] === 0x4b) {
    const zip = await JSZip.loadAsync(buf);
    const files = new Map();
    for (const [name, ent] of Object.entries(zip.files)) if (!ent.dir) files.set(name, await ent.async('nodebuffer'));
    return { kind: 'package', files };
  }
  return { kind: 'single', text: buf.toString('latin1') }; // latin1 keeps every byte intact
}
function manifestOf(t) {
  try {
    if (t.kind === 'single') {
      const m = /<script[^>]*type=["']application\/ix\+json["'][^>]*>([\s\S]*?)<\/script>/i.exec(t.text);
      return m ? JSON.parse(Buffer.from(m[1], 'latin1').toString('utf8')) : {};
    }
    const b = t.files.get('deck.json');
    if (b) return JSON.parse(b.toString('utf8').replace(/^﻿/, ''));
    const html = t.files.get('index.html');
    const m = html && /<script[^>]*type=["']application\/ix\+json["'][^>]*>([\s\S]*?)<\/script>/i.exec(html.toString('latin1'));
    return m ? JSON.parse(Buffer.from(m[1], 'latin1').toString('utf8')) : {};
  } catch { return {}; }
}
const unsigned = (text) => text.replace(BLOCK_RE, '');
function hashesOf(t) {
  if (t.kind === 'single') return { '@file': sha(Buffer.from(unsigned(t.text), 'latin1')) };
  const out = {};
  for (const [p, b] of [...t.files].sort((a, b2) => (a[0] < b2[0] ? -1 : 1))) if (p !== SIG_PATH) out[p] = sha(b);
  return out;
}

async function writePackage(files, out) {
  const zip = new JSZip();
  const opts = (name, store) => ({ date: STAMP, unixPermissions: 0o644, createFolders: false, compression: store ? 'STORE' : 'DEFLATE' });
  zip.file('mimetype', MIME, opts('mimetype', true));
  for (const [name, buf] of [...files].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (name === 'mimetype') continue;
    zip.file(name, buf, opts(name, STORED_EXT.has(path.extname(name).toLowerCase())));
  }
  const data = await zip.generateAsync({ type: 'nodebuffer', platform: 'UNIX', compression: 'DEFLATE' });
  fs.writeFileSync(out + '.tmp', data);
  fs.renameSync(out + '.tmp', out);
}

// ---------- verify ----------
async function verify(target) {
  const t = await load(target);
  let text;
  if (t.kind === 'single') { const m = BLOCK_RE.exec(t.text); text = m ? Buffer.from(m[1], 'latin1').toString('utf8') : null; }
  else { const b = t.files.get(SIG_PATH); text = b ? b.toString('utf8') : null; }
  if (text === null) return { status: 'unsigned' };
  let doc;
  try { doc = JSON.parse(text); } catch { return { status: 'invalid', reason: 'the signature is not valid JSON' }; }
  if (!doc || doc.ixSignature !== '1' || typeof doc.files !== 'object' || !doc.files || typeof doc.signature !== 'string') return { status: 'invalid', reason: 'the signature is malformed' };
  let ok = false;
  try { ok = verifyDoc(doc); } catch { ok = false; }
  const base = { signer: doc.signer && doc.signer.name, key: doc.signer && doc.signer.key, fingerprint: doc.signer && doc.signer.key ? fingerprint(doc.signer.key) : null, signed: doc.signed, deck: doc.deck || null };
  if (!ok) return { status: 'invalid', reason: 'the signature does not verify', ...base };
  const now = hashesOf(t);
  const changed = [], missing = [], added = [];
  for (const [p, h] of Object.entries(doc.files)) { if (!(p in now)) missing.push(p); else if (now[p] !== h) changed.push(p); }
  for (const p of Object.keys(now)) if (!(p in doc.files)) added.push(p);
  const man = manifestOf(t);
  if (doc.deck && doc.deck.id && man.id && doc.deck.id !== man.id) changed.push('(deck id)');
  return { status: changed.length || missing.length || added.length ? 'modified' : 'signed', changed, missing, added, ...base };
}

// ---------- sign ----------
async function sign(target, { pem, name, out } = {}) {
  if (!pem) throw new Error('a key is required (ix-sign keygen)');
  const t = await load(target);
  const man = manifestOf(t);
  const doc = {
    ixSignature: '1',
    deck: { id: man.id || null, revision: man.revision || null },
    signer: { name: name || 'Unnamed signer', key: 'ed25519:' + publicKeyOf(pem) },
    signed: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
    files: hashesOf(t),
  };
  const signed = signDoc(doc, pem);
  const body = JSON.stringify(signed, null, 2) + '\n';
  const dest = out || target;
  if (t.kind === 'single') {
    const block = '\n<script type="application/ix-signature+json">\n' + body + '</script>';
    let text = unsigned(t.text);
    const i = text.search(/<\/head>/i);
    text = i >= 0 ? text.slice(0, i) + block + text.slice(i) : text + block;
    fs.writeFileSync(dest, Buffer.from(text, 'latin1'));
  } else if (t.kind === 'folder') {
    if (out && out !== target) throw new Error('--out is for single files and packages; a folder is signed in place');
    fs.mkdirSync(path.join(target, 'META-INF'), { recursive: true });
    fs.writeFileSync(path.join(target, SIG_PATH), body);
  } else {
    const files = new Map(t.files);
    files.set(SIG_PATH, Buffer.from(body, 'utf8'));
    await writePackage(files, dest);
  }
  return signed;
}

async function unsign(target, { out } = {}) {
  const t = await load(target);
  const dest = out || target;
  if (t.kind === 'single') fs.writeFileSync(dest, Buffer.from(unsigned(t.text), 'latin1'));
  else if (t.kind === 'folder') { try { fs.unlinkSync(path.join(target, SIG_PATH)); } catch {} }
  else { const files = new Map(t.files); files.delete(SIG_PATH); await writePackage(files, dest); }
}

const describe = (v) => v.status === 'signed' ? `signed by "${v.signer}" (key ${v.fingerprint}), unchanged since ${v.signed}`
  : v.status === 'modified' ? `signed by "${v.signer}" (key ${v.fingerprint}) but modified since: ${[...v.changed.map((x) => 'changed ' + x), ...v.missing.map((x) => 'missing ' + x), ...v.added.map((x) => 'added ' + x)].slice(0, 6).join(', ')}`
  : v.status === 'invalid' ? `signature is not valid: ${v.reason}` : 'unsigned';

async function main() {
  const a = process.argv.slice(2);
  const opt = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined; };
  const cmd = a[0], target = a[1];
  if (cmd === 'keygen' && target) {
    const k = keygen();
    fs.writeFileSync(target, k.pem, { mode: 0o600 });
    console.log(`Key written to ${target}. Keep this file private and backed up; anyone who has it can sign as you.`);
    console.log(`Public key: ed25519:${k.publicKey}  (fingerprint ${fingerprint(k.publicKey)})`);
    return;
  }
  if (cmd === 'sign' && target) {
    const keyFile = opt('--key');
    if (!keyFile) { console.error('sign needs --key <keyfile> (make one with: ix-sign keygen <keyfile>)'); process.exit(2); }
    const s = await sign(target, { pem: fs.readFileSync(keyFile, 'utf8'), name: opt('--name'), out: opt('--out') });
    console.log(`signed ${opt('--out') || target} as "${s.signer.name}" (key ${fingerprint(s.signer.key)}), ${Object.keys(s.files).length} file hash(es)`);
    return;
  }
  if (cmd === 'verify' && target) {
    const v = await verify(target);
    if (a.includes('--json')) console.log(JSON.stringify(v, null, 2)); else console.log(describe(v));
    process.exit(v.status === 'signed' ? 0 : v.status === 'unsigned' ? 3 : 1);
  }
  if (cmd === 'unsign' && target) { await unsign(target, { out: opt('--out') }); console.log('signature removed'); return; }
  console.log('Usage: ix-sign keygen <keyfile> | sign <deck> --key <keyfile> [--name N] [--out PATH] | verify <deck> [--json] | unsign <deck>');
  process.exit(2);
}

if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(2); });
module.exports = { keygen, sign, verify, unsign, canonical, fingerprint, describe, SIG_PATH };
