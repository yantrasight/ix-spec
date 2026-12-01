#!/usr/bin/env node
/*
 * ix-validate — reference conformance checker for IX decks, spec 0.4 (draft) / schema line 1.
 *
 * Contract (spec §3): slide CONTENT is free; the FILE STRUCTURE players read is strict.
 *   error    the deck is not conforming: some player may misread it (spec §3.1). Players can still open it
 *            using the deterministic recovery rules (§3.3), but writers must fix it.
 *   warning  conforming, but something will degrade (e.g. needs network, unknown custom transition)
 *   note     advisory lint (colours, alt text, inferred points, legacy aliases)
 * Requirements are version-aware: a deck is checked against the rules of the version it declares.
 *
 * Inputs: .ix.html, .ixd package (and the .ix package of 0.2 and 0.3), deck folder; v0.1 drafts (.ixd.html).
 * Usage:  ix-validate <deck> [...] [--json] [--quiet]
 * Exit:   1 if any deck is not conforming, else 0.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Ajv2020 = require('ajv/dist/2020');
const addFormats = require('ajv-formats');
const parse5 = require('parse5');
const JSZip = require('jszip');

const SCHEMA = require(path.join(__dirname, '..', '..', 'schemas', 'ix-deck.schema.json'));
const HISTORY_SCHEMA = require(path.join(__dirname, '..', '..', 'schemas', 'ix-history.schema.json'));
const AI_SCHEMA = require(path.join(__dirname, '..', '..', 'schemas', 'ix-ai.schema.json'));
const { hashSlideNode } = require('./ix-hash');
const MODULES = ['page', 'motion', 'narration', 'semantics', 'cuts', 'history', 'ai', 'rights', 'safety', 'provenance', 'accessibility', 'interaction', 'data'];
const ABOUT_SLOTS = ['summary', 'answer', 'fact', 'keyword', 'talk'];
const KNOWN_VERSION = [0, 4];
const MIME = 'application/vnd.impressionx+zip';
const MIME_V01 = 'application/vnd.impressionx.deck+zip';
const BUILTIN_TRANSITIONS = new Set(['none', 'cut', 'fade', 'dissolve', 'push', 'slide', 'cover', 'uncover', 'wipe', 'reveal', 'zoom', 'morph', 'cube', 'flip', 'continuous', 'custom']);
const TIME_RE = /^(auto|[0-9]+(\.[0-9]+)?(ms|s))$/;
const AT_RE = /^(point|pause|with:prev|after:prev|cue:[^\s]+|\+?[0-9]+(\.[0-9]+)?(ms|s))$/;
const ID_RE = /^[^\s>]{1,128}$/;
const ENUMS = { points: ['click', 'auto', 'all'], mode: ['light', 'dark'], dwell: ['glance', 'normal', 'linger'] };
const ELEMENT_ENUMS = {
  'ix-export': ['native', 'picture', 'skip'],
  'ix-text-fit': ['wrap', 'shrink', 'fixed'],
  'ix-role': ['title', 'subtitle', 'body', 'bullets', 'quote', 'caption', 'footer', 'code', 'chart', 'diagram', 'media', 'decorative'],
  'ix-emphasis': ['highlight', 'pulse', 'focus'],
  'ix-change': ['locked', 'approve', 'slots', 'open']
};
// Draft version each manifest field arrived in (spec §12 "Field versions"). Fields not listed are 0.1/0.2.
const SINCE = { page: [0, 3], kind: [0, 3], cuts: [0, 3], voiceChoice: [0, 3], revisionId: [0, 3], derivedFrom: [0, 3], rights: [0, 4], ai: [0, 4], advisory: [0, 4], meta: [0, 4], uses: [0, 4], profile: [0, 4], accessibility: [0, 4], interactions: [0, 4], data: [0, 4] };
const STD_VOICES = ['us-f1', 'us-f2', 'uk-f1', 'us-m1', 'us-m2', 'uk-m1', 'in-f1', 'in-f2', 'in-f3', 'in-m1', 'in-m2', 'in-m3', 'us-female', 'us-male', 'in-female', 'in-male'];
// Fields removed while 0.3 was drafted in place (nothing shipped). ix-upgrade converts them.
const REMOVED = { intent: 'use defaults.points / narration.defaultMode; run ix-upgrade', outputs: 'replaced by cuts[] (spec §11a); export settings go to extensions["x-impressdeck"]; run ix-upgrade' };
const MEDIUMS = ['screen', 'print', 'video'];
const RATIO_CLASSES = ['landscape-wide', 'landscape', 'square-ish', 'portrait', 'compact', 'regular', 'large'];
const RATIO_RE = /^[0-9]+(\.[0-9]+)?[:x][0-9]+(\.[0-9]+)?$/;
const PAGE_MM = { A0: [841, 1189], A1: [594, 841], A2: [420, 594], A3: [297, 420], A4: [210, 297], A5: [148, 210], A6: [105, 148], A7: [74, 105], B0: [1000, 1414], B1: [707, 1000], B2: [500, 707], B3: [353, 500], B4: [250, 353], B5: [176, 250], B6: [125, 176], Letter: [215.9, 279.4], Legal: [215.9, 355.6], Tabloid: [279.4, 431.8], Executive: [184.2, 266.7], Statement: [139.7, 215.9], card: [85, 55], postcard: [148, 105] };
const UNIT_MM = { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, px: 25.4 / 96 };
const WAIT_FOR = ['narration', 'video', 'points', 'reading', 'none'];
const toSeconds = v => {
  if (typeof v === 'number') return v;
  const m = typeof v === 'string' && v.match(/^([0-9]+(?:\.[0-9]+)?)(ms|s)$/);
  return m ? (m[2] === 'ms' ? parseFloat(m[1]) / 1000 : parseFloat(m[1])) : null;
};

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validateManifestSchema = ajv.compile(SCHEMA);
const validateHistorySchema = ajv.compile(HISTORY_SCHEMA);
const validateAiSchema = ajv.compile(AI_SCHEMA);

class Report {
  constructor() { this.items = []; this.facts = {}; }
  add(level, code, message, where) { this.items.push({ level, code, message, where: where || null }); }
  error(c, m, w) { this.add('error', c, m, w); }
  warn(c, m, w) { this.add('warning', c, m, w); }
  info(c, m, w) { this.add('info', c, m, w); }
  count(level) { return this.items.filter(i => i.level === level).length; }
}

const parseVer = v => (typeof v === 'string' && /^\d+\.\d+$/.test(v)) ? v.split('.').map(Number) : null;
const cmpVer = (a, b) => a[0] - b[0] || a[1] - b[1];

// ---------- loading ----------

async function load(target, r) {
  const st = fs.statSync(target);
  if (st.isDirectory()) return loadFolder(target);
  const lower = target.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    if (lower.endsWith('.ixd.html')) r.info('legacy-v01', 'v0.1 draft extension .ixd.html; read through aliases. New decks use .ix.html.');
    const raw = fs.readFileSync(target);
    return { kind: 'single', html: raw.toString('utf8'), raw, htmlName: path.basename(target), files: null };
  }
  if (lower.endsWith('.ix') || lower.endsWith('.ixd') || lower.endsWith('.zip')) return loadZip(target, r);
  r.error('unknown-input', 'Unrecognised input. Expected .ix.html, .ixd, .ix, a deck folder, or a v0.1 .ixd.html.');
  return null;
}

function loadFolder(dir) {
  const files = new Map();
  (function walk(d, rel) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === '.git') continue;
      const p = path.join(d, e.name), rp = rel ? rel + '/' + e.name : e.name;
      // Sidecar trees (same rule as src/shared/sync.js walk, plus <name>.history) are not part of the deck.
      if (e.isDirectory()) { if (!(!rel && /^(history|exports)$/i.test(e.name)) && !/\.history$/i.test(e.name)) walk(p, rp); }
      else if (e.isFile()) files.set(rp, () => fs.readFileSync(p));
    }
  })(dir, '');
  return { kind: 'folder', files };
}

async function loadZip(file, r) {
  let zip;
  try { zip = await JSZip.loadAsync(fs.readFileSync(file)); }
  catch (e) { r.error('zip-unreadable', 'Package is not a readable ZIP: ' + e.message); return null; }
  const names = Object.keys(zip.files);
  const files = new Map();
  for (const n of names) {
    const ent = zip.files[n];
    if (ent.dir) continue;
    const raw = ent.unsafeOriginalName || n;
    if (raw !== n || raw.startsWith('/') || raw.split('/').includes('..') || /^[A-Za-z]:/.test(raw) || raw.includes('\\')) {
      r.error('unsafe-path', 'Package entry escapes the package root (zip-slip): ' + raw); continue;
    }
    files.set(n, () => ent.async('nodebuffer'));
  }
  const deck = { kind: 'package', files, mimetype: null, mimetypeFirst: names[0] === 'mimetype', ext: path.extname(file).toLowerCase() };
  if (files.has('mimetype')) deck.mimetype = (await files.get('mimetype')()).toString('utf8');
  return deck;
}

async function readText(deck, name) {
  const f = deck.files && deck.files.get(name);
  return f ? (await f()).toString('utf8') : null;
}

// ---------- HTML helpers ----------

function walkNodes(node, fn, ancestors = []) {
  fn(node, ancestors);
  const next = ancestors.concat([node]);
  for (const k of node.childNodes || []) walkNodes(k, fn, next);
  if (node.content && node.content.childNodes) for (const k of node.content.childNodes) walkNodes(k, fn, next);
}
const attr = (n, name) => { const a = (n.attrs || []).find(a => a.name === name); return a ? a.value : null; };
const hasAttr = (n, name) => (n.attrs || []).some(a => a.name === name);
const textOf = n => (n.childNodes || []).map(c => c.nodeName === '#text' ? c.value : textOf(c)).join('');
const loc = n => n.sourceCodeLocation ? `line ${n.sourceCodeLocation.startLine}` : null;
const isSlide = n => n.tagName === 'ix-slide' || hasAttr(n, 'data-ix-slide');
const COLOUR_RE = /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/g;
const stripTokens = css => css.replace(/--[A-Za-z0-9-]+\s*:[^;}]*/g, '').replace(/light-dark\([^)]*\)/g, '');
const ANIM_RE = /animation\s*:|animation-name\s*:|@keyframes/;

function scanHtml(doc, r, srcName) {
  const out = { slides: [], manifestText: null, manifestType: null, manifestLoc: null, aiText: null, aiLoc: null, globalCss: '', sections: 0, title: null, remoteHead: [] };
  walkNodes(doc, (n, anc) => {
    if (n.tagName === 'title' && !out.title) out.title = textOf(n).trim();
    if (n.tagName === 'script') {
      const t = (attr(n, 'type') || '').toLowerCase();
      if (t === 'application/ix-ai+json') {
        if (out.aiText !== null) r.error('ai-duplicate', 'More than one ix-ai+json block; players may disagree on which to use.', `${srcName} ${loc(n) || ''}`);
        else { out.aiText = textOf(n); out.aiLoc = `${srcName} ${loc(n) || ''}`; }
      }
      if (t === 'application/ix+json' || t === 'application/ixd+json') {
        if (out.manifestText !== null) r.error('manifest-duplicate', 'More than one manifest block; players may disagree on which to use.', `${srcName} ${loc(n) || ''}`);
        else { out.manifestText = textOf(n); out.manifestType = t; out.manifestLoc = `${srcName} ${loc(n) || ''}`; }
      }
    }
    if (n.tagName === 'style' && !anc.some(isSlide)) out.globalCss += '\n' + textOf(n);
    if (!anc.some(isSlide) && !(n.tagName && isSlide(n))) {
      if (n.tagName === 'script' && /^https?:\/\//i.test(attr(n, 'src') || '')) out.remoteHead.push('script ' + attr(n, 'src'));
      if (n.tagName === 'link' && /stylesheet|preload|modulepreload/i.test(attr(n, 'rel') || '') && /^https?:\/\//i.test(attr(n, 'href') || '')) out.remoteHead.push('link ' + attr(n, 'href'));
    }
    if (n.tagName === 'section' && anc.length && anc[anc.length - 1].tagName === 'body') out.sections++;
    if (n.tagName && isSlide(n)) {
      if (anc.some(isSlide)) { r.error('slide-nested', 'Slide nested inside another slide.', `${srcName} ${loc(n) || ''}`); return; }
      out.slides.push(n);
    }
  });
  return out;
}

// ---------- manifest ----------

function checkManifest(m, r, where, modern, declared) {
  if (m.ixVersion && !m.ix) r.info('legacy-v01', '"ixVersion" is the v0.1 draft name; use "ix".', where);
  if (typeof m.profile === 'string' && ['static', 'interactive', 'trusted'].includes(m.profile)) r.info('legacy-v01', `"profile": "${m.profile}" is the v0.1 draft capability profile; it is read but has no effect. IX 0.4 uses profile for deck, page or video (spec §3a).`, where);
  if (!validateManifestSchema(m)) {
    let sizeSaid = false;
    for (const e of validateManifestSchema.errors) {
      if (e.keyword === 'if' || e.keyword === 'anyOf') continue;
      if (e.keyword === 'not' && /^\/cuts\/\d+\/id$/.test(e.instancePath)) continue; // reported as cut-id-reserved
      if (e.keyword === 'pattern' && e.params && e.params.pattern === '^x-') continue;
      if (e.keyword === 'enum' && e.params && e.params.allowedValues) e.params.allowedValues = e.params.allowedValues.concat(['or a custom x- value']);
      const p = e.instancePath || '(root)';
      if (p === '/page' || p === '/page/size') {
        if (!sizeSaid) { sizeSaid = true; const v = typeof m.page === 'string' ? m.page : m.page && m.page.size; r.error('schema', `${p} "${v}" is not a page size. Use a name (A0 to A7, B0 to B6, Letter, Legal, Tabloid, Executive, Statement, card, postcard) or write the size as <width>x<height><unit>, for example "420x594mm" or "5x7in" (spec §4.5).`, where); }
        continue;
      }
      if (e.keyword === 'pattern' && (p === '/frame' || /^\/formats\/\d+$/.test(p))) {
        r.error('schema', `${p} "${p === '/frame' ? m.frame : m.formats[+p.split('/')[2]]}" is not a ratio. Write it as <width>:<height> with any positive numbers, for example 16:9, 4:5 or 1.91:1 (spec §4.4.2).`, where);
        continue;
      }
      if (p.startsWith('/voices/') && /consent/.test(JSON.stringify(e))) {
        r.error('voice-consent', `Voice "${p.split('/')[2]}" uses a cloned voice without consent metadata (spec §5.2.2).`, where); continue;
      }
      const msg = e.keyword === 'required' ? `missing required field "${e.params.missingProperty}"` : e.message;
      r.error('schema', `${p} ${msg}${e.params && e.params.allowedValues ? ' (' + e.params.allowedValues.join(', ') + ')' : ''}`, where);
    }
  }
  if (!m.ix && !m.ixVersion) r.error('no-version', 'Manifest has no "ix" version field. Players will treat it as 0.1 (spec §3.3).', where);
  const newer = declared && cmpVer(declared, KNOWN_VERSION) > 0;
  if (newer) r.warn('version-newer', `Deck targets IX ${declared.join('.')}; this validator knows up to ${KNOWN_VERSION.join('.')}. Newer fields are reported as notes, not errors.`, where);
  for (const k of Object.keys(m)) {
    if (REMOVED[k]) {
      if (modern) r.error('removed-field', `Field "${k}" was removed from IX 0.3 while drafting (${REMOVED[k]}).`, where);
      else r.info('removed-field', `Field "${k}" is not part of IX 0.3 (${REMOVED[k]}).`, where);
      continue;
    }
    if (SINCE[k] && declared && cmpVer(declared, SINCE[k]) < 0) r.info('field-since', `Field "${k}" arrived in IX ${SINCE[k].join('.')}; players for IX ${declared.join('.')} ignore it. Declare "ix": "${SINCE[k].join('.')}" or run ix-upgrade.`, where);
    if (k in SCHEMA.properties || k.startsWith('x-')) continue;
    if (modern && !newer) r.error('unknown-field', `Field "${k}" is not defined in IX ${declared.join('.')}. Use an "x-" prefix for custom fields (spec §3.1.5).`, where);
    else r.info('unknown-field', `Unknown field "${k}" (ignored and preserved).`, where);
  }
  if (m.theme && m.theme.tokens && Array.isArray(m.theme.modes)) {
    for (const mode of m.theme.modes) if (!m.theme.tokens[mode] || typeof m.theme.tokens[mode] !== 'object')
      r.warn('mode-tokens', `theme.modes lists "${mode}" but theme.tokens has no "${mode}" set (spec §7.1a).`, where);
  }
  if (m.voiceChoice && Array.isArray(m.voiceChoice.options)) {
    const vc = m.voiceChoice, roles = Object.keys(m.voices || {});
    if (vc.default && !vc.options.includes(vc.default)) r.error('voice-choice', `voiceChoice.default "${vc.default}" is not one of voiceChoice.options (spec §5.2.6a).`, where);
    for (const o of vc.options) if (!STD_VOICES.includes(o) && !roles.includes(o) && !o.startsWith('x-')) r.error('voice-choice', `voiceChoice option "${o}" is not a standard id (${STD_VOICES.join(', ')}), a role in voices, or x- (spec §5.2.6a).`, where);
  }
  if (Array.isArray(m.uses)) for (const u of m.uses) if (typeof u === 'string' && !MODULES.includes(u) && !u.startsWith('x-')) r.info('uses-unknown', `uses lists "${u}", which is not a module of IX 0.4 (${MODULES.join(', ')}); it is ignored (spec §3a).`, where);
  if (m.transitions) for (const [k, t] of Object.entries(m.transitions)) checkTransition(t, r, `transitions["${k}"]`);
  if (m.defaults && m.defaults.transition) checkTransition(m.defaults.transition, r, 'defaults.transition');
}

const EXTENSION_TRANSITIONS = new Set(['blur', 'push-up', 'slide-up']); // common extensions some players add beyond the core set
function checkTransition(t, r, where) {
  const type = typeof t === 'string' ? t : t && t.type;
  if (type && EXTENSION_TRANSITIONS.has(type)) r.info('transition-extension', `Transition "${type}" is an extension beyond the core set; players without it fall back to "fade".`, where);
  else if (type && !BUILTIN_TRANSITIONS.has(type)) r.warn('transition-custom', `Transition "${type}" is not built in; players without it fall back to "fade".`, where);
}

// ---------- slides ----------

function lintSlide(n, idx, r, srcName, ctx) {
  const id = attr(n, 'id');
  const where = `${srcName} slide ${idx + 1}${id ? ' #' + id : ''}${loc(n) ? ' (' + loc(n) + ')' : ''}`;
  if (n.tagName === 'template') r.info('legacy-v01', '<template data-ix-slide> is the v0.1 flat form. New decks use <ix-slide>.', where);
  if (!id) r.error('slide-no-id', `Slide has no id. Players will call it "slide-${idx + 1}", which changes if slides are reordered, so history and links break.`, where);
  else {
    if (!ID_RE.test(id)) r.error('slide-id-format', `Slide id "${id}" must be 1-128 characters with no whitespace and no ">".`, where);
    if (id.normalize('NFC') !== id) r.error('slide-id-format', `Slide id "${id}" is not Unicode NFC normalised.`, where);
    if (ctx.ids.has(id)) r.error('slide-id-duplicate', `Duplicate slide id "${id}". Players will rename it "${id}-2", so links, transitions and history may point at the wrong slide.`, where);
    ctx.ids.add(id); ctx.idList.push(id);
    const loc2 = n.sourceCodeLocation;
    if (n.tagName === 'ix-slide' && ctx.curSrc && loc2 && typeof loc2.startOffset === 'number' && typeof loc2.endOffset === 'number') {
      ctx.slideInfo[id] = { hash: hashSlideNode(ctx.curSrc, n), controls: new Set() };
    } else ctx.slideInfo[id] = { hash: null, controls: new Set() };
  }
  for (const [a, allowed] of Object.entries(ENUMS)) {
    const v = attr(n, a);
    if (v && !allowed.includes(v) && !v.startsWith('x-')) r.error('attr-value', `${a}="${v}" is not defined (${allowed.join(', ')}, or a custom x- value).`, where);
  }
  const dur = attr(n, 'duration'); if (dur && !TIME_RE.test(dur)) r.error('attr-value', `duration="${dur}" (expected auto, 800ms, 1.2s...).`, where);
  const wf = attr(n, 'wait-for');
  if (wf !== null) {
    const toks = wf.trim().split(/\s+/).filter(Boolean);
    if (!toks.length) r.error('attr-value', 'wait-for is empty (use narration, video, points, reading or none).', where);
    for (const t of toks) if (!WAIT_FOR.includes(t) && !t.startsWith('x-')) r.error('attr-value', `wait-for="${t}" is not defined (${WAIT_FOR.join(', ')}, or a custom x- value).`, where);
    if (toks.includes('none') && toks.length > 1) r.error('attr-value', 'wait-for="none" cannot be combined with other values.', where);
  }
  const dmin = attr(n, 'dwell-min'), dmax = attr(n, 'dwell-max');
  for (const [a2, v] of [['dwell-min', dmin], ['dwell-max', dmax]]) if (v !== null && toSeconds(v) === null) r.error('attr-value', `${a2}="${v}" (expected 800ms, 2s...).`, where);
  if (dmin !== null && dmax !== null && toSeconds(dmin) !== null && toSeconds(dmax) !== null && toSeconds(dmin) > toSeconds(dmax)) r.error('attr-value', 'dwell-min is larger than dwell-max.', where);
  if (id) { const secs = toSeconds(dur); if (secs !== null) ctx.dur[id] = secs; }
  const tr = attr(n, 'transition') || attr(n, 'data-ix-transition'); if (tr) checkTransition(tr, r, where);
  if (hasAttr(n, 'data-ix-transition')) r.info('legacy-v01', 'data-ix-transition is the v0.1 name; use transition.', where);

  let animated = false, points = 0, hard = 0, noAlt = 0, remote = 0, aboutCount = 0;
  walkNodes(n, c => {
    if (!c.tagName || (c !== n && isSlide(c))) return;
    const at = attr(c, 'ix-at');
    if (at !== null) {
      if (!AT_RE.test(at)) r.error('attr-value', `ix-at="${at}" (expected point, pause, with:prev, after:prev, cue:name, 1.2s or +0.5s).`, where);
      if (at === 'point' || at === 'pause') points++;
      if (at === 'pause') ctx.pauseAlias = true;
    }
    for (const a of ['ix-only', 'ix-hide']) { const v = attr(c, a); if (v !== null) { if (!v.trim()) r.error('attr-value', a + ' is empty (list cut ids, formats, ratio classes or mediums).', where); else ctx.targetRefs.push([a, v.trim().split(/\s+/), where]); } }
    if (c.tagName === 'ix-variant') { const v = attr(c, 'for'); if (!v || !v.trim()) r.error('attr-value', '<ix-variant> needs for="…" (cut id, format, ratio class or medium).', where); else ctx.targetRefs.push(['ix-variant for', v.trim().split(/\s+/), where]); }
    for (const [ea, allowed] of Object.entries(ELEMENT_ENUMS)) { const ev = attr(c, ea); if (ev !== null && !allowed.includes(ev) && !ev.startsWith('x-')) r.error('attr-value', `${ea}="${ev}" is not defined (${allowed.join(', ')}, or a custom x- value).`, where); }
    if (c.tagName === 'ix-about' && c !== n) {
      aboutCount++;
      if (!hasAttr(c, 'hidden')) r.warn('about-not-hidden', 'ix-about should carry the hidden attribute, so a renderer that does not know it shows nothing (spec §10a).', where);
      const slots = {};
      for (const k of c.childNodes || []) {
        if (!k.tagName) continue;
        const sv = attr(k, 'slot');
        if (!sv || !ABOUT_SLOTS.includes(sv)) { r.info('about-unknown-slot', `An element in ix-about has ${sv ? 'slot="' + sv + '"' : 'no slot'}, which is not one of ${ABOUT_SLOTS.join(', ')}; it is ignored.`, where); continue; }
        slots[sv] = (slots[sv] || 0) + 1;
      }
      for (const one of ['summary', 'talk']) if (slots[one] > 1) r.warn('about-duplicate-slot', `ix-about has ${slots[one]} elements with slot="${one}"; only one is used.`, where);
      const dh = attr(c, 'data-hash'), info = id && ctx.slideInfo[id];
      if (info) { info.about = true; if (dh && info.hash && dh !== info.hash) r.warn('ix-about-stale', `The AI notes (ix-about) of slide "${id}" are stale: the slide changed after they were written (spec §10a).`, where); }
    }
    const adv = attr(c, 'ix-advisory');
    if (adv !== null) checkAdvisoryAttr(adv, r, where, ctx);
    const dsrc = attr(c, 'ix-data');
    if (dsrc !== null) ctx.dataRefs.push([dsrc.trim(), where]);
    const ctl = attr(c, 'ix-control');
    if (ctl !== null) {
      if (!ctl.trim() || /\s/.test(ctl.trim())) r.error('attr-value', `ix-control="${ctl}" must be one id with no whitespace (spec §7.6).`, where);
      else if (id && ctx.slideInfo[id]) {
        if (ctx.slideInfo[id].controls.has(ctl.trim())) r.error('attr-value', `ix-control="${ctl.trim()}" is used twice in this slide; ids must be unique within a slide (spec §7.6).`, where);
        ctx.slideInfo[id].controls.add(ctl.trim());
      }
    }
    if (hasAttr(c, 'ix-point')) points++;
    if (hasAttr(c, 'data-ix-step')) { points++; ctx.stepAlias = true; }
    if (attr(c, 'ix-points') === 'each') points += (c.childNodes || []).filter(k => k.tagName).length;
    const hold = attr(c, 'ix-hold'); if (hold && !TIME_RE.test(hold)) r.error('attr-value', `ix-hold="${hold}" (expected 800ms, 2s...).`, where);
    if (hasAttr(c, 'ix-enter') || hasAttr(c, 'ix-exit') || hasAttr(c, 'ix-emphasis')) animated = true;
    let css = attr(c, 'style') || '';
    if (c.tagName === 'style') css += '\n' + textOf(c);
    if (ANIM_RE.test(css) || /transition\s*:/.test(css)) animated = true;
    hard += (stripTokens(css).match(COLOUR_RE) || []).length;
    if (c.tagName === 'img' && !hasAttr(c, 'alt') && !hasAttr(c, 'ix-alt') && attr(c, 'ix-role') !== 'decorative' && attr(c, 'role') !== 'presentation' && attr(c, 'aria-hidden') !== 'true') noAlt++;
    const fb = attr(c, 'ix-fallback');
    for (const a of ['src', 'poster', 'data']) { const v = attr(c, a); if (v && /^https?:\/\//i.test(v)) { if (fb && !/^https?:/i.test(fb)) ctx.linkedWithFallback++; else remote++; } }
    if (c.tagName === 'script' && /^https?:\/\//i.test(attr(c, 'src') || '')) remote++;
    if (c.tagName === 'link' && /^https?:\/\//i.test(attr(c, 'href') || '')) remote++;
    if (c.tagName === 'iframe' && /^https?:\/\//i.test(attr(c, 'src') || '')) { /* counted above via src */ }
    if (c.tagName === 'base') r.warn('base-element', '<base> changes how every asset path resolves; players may load the wrong files.', where);
    if (c.tagName === 'meta' && (attr(c, 'http-equiv') || '').toLowerCase() === 'refresh') r.warn('meta-refresh', '<meta http-equiv="refresh"> navigates away from the deck.', where);
    if (c.tagName === 'aside' && hasAttr(c, 'data-ix-notes')) r.info('legacy-v01', '<aside data-ix-notes> is the v0.1 name; use <ix-notes>.', where);
  });
  ctx.stats.slides++;
  if (aboutCount > 1) r.warn('about-duplicate', `Slide has ${aboutCount} ix-about elements; use one (spec §10a).`, where);
  if ((animated || ctx.globalAnimated) && points === 0 && !attr(n, 'points')) { ctx.stats.inferred++; r.info('points-inferred', 'Animations but no animation points; points will be inferred at play time (spec §5.1a).', where); }
  if (hard) { ctx.stats.notModeAware++; r.info('not-mode-aware', `${hard} hard-coded colour value(s); won't follow light/dark themes (spec §7.1a).`, where); }
  if (noAlt) r.warn('img-alt', `${noAlt} image(s) without alt text (add alt, ix-alt, or ix-role="decorative").`, where);
  if (remote) {
    ctx.stats.remote += remote;
    if (ctx.modern) r.error('offline', `${remote} remote URL(s) without an embedded fallback. A conforming deck plays with no network: embed the file, or add ix-fallback="media/…" (spec §9.1).`, where);
    else r.warn('remote-url', `${remote} remote URL(s); the deck is not fully offline and may show blanks without network.`, where);
  }
}

// ---------- references, history ----------

// '*' matches any run of characters except '/'. Greedy left to right with indexOf, so the work is linear in the file name.
function globHit(pat, name) {
  const parts = pat.split('*');
  if (parts.length === 1) return pat === name;
  if (!name.startsWith(parts[0]) || !name.endsWith(parts[parts.length - 1])) return false;
  let pos = parts[0].length;
  const end = name.length - parts[parts.length - 1].length;
  if (pos > end) return false;
  for (let i = 1; i < parts.length - 1; i++) {
    const at = name.indexOf(parts[i], pos);
    if (at < 0 || at + parts[i].length > end) return false;
    pos = at + parts[i].length;
  }
  return !name.slice(parts[0].length, end).includes('/');
}
async function checkFiles(deck, m, r) {
  const exists = p => deck.files.has(p.replace(/^\.?\//, ''));
  const check = (p, what) => { if (p && !/^(https?:|data:)/.test(p) && !exists(p)) r.error('missing-file', `${what} points to "${p}", which is not in the deck.`); };
  if (m.entry) check(m.entry, 'entry');
  if (m.theme) check(m.theme.stylesheet, 'theme.stylesheet');
  for (const s of m.slides || []) { check(s.src, `slide ${s.id} src`); check(s.notes, `slide ${s.id} notes`); }
  for (const f of m.fonts || []) check(f.src, `font ${f.family}`);
  for (const [k, n] of Object.entries(m.narration || {})) if (n && typeof n === 'object') { check(n.src, `narration ${k}`); check(n.script, `narration ${k} script`); check(n.transcript, `narration ${k} transcript`); for (const c of Array.isArray(n.clips) ? n.clips : []) if (c && typeof c === 'object') check(c.src, `narration ${k} clip ${c.point}`); }
  { // the deck pronunciation lexicon (spec 5.2.11)
    const lt = await readText(deck, 'narration/lexicon.json');
    if (lt !== null) {
      let j = null;
      try { j = JSON.parse(lt); } catch (e) { r.error('lexicon-json', 'narration/lexicon.json is not valid JSON: ' + e.message, 'narration/lexicon.json'); }
      const list = Array.isArray(j) ? j : j && Array.isArray(j.entries) ? j.entries : null;
      if (list) {
        const seen = new Set();
        list.forEach((e, i) => {
          if (!e || typeof e.term !== 'string' || !e.term.trim()) r.error('lexicon-entry', `Lexicon entry ${i + 1} has no term.`, 'narration/lexicon.json');
          else if (e.kind !== undefined && !['abbreviation', 'word', 'name', 'number', 'other'].includes(e.kind)) r.error('lexicon-entry', `Lexicon entry "${e.term}" has kind "${e.kind}"; use abbreviation, word, name, number or other.`, 'narration/lexicon.json');
          else if (typeof e.ipa !== 'string' && typeof e.say !== 'string' && e.letters !== true && e.kind !== 'abbreviation' && e.kind !== 'word') r.error('lexicon-entry', `Lexicon entry "${e.term}" needs ipa, say or letters, or a kind of abbreviation or word.`, 'narration/lexicon.json');
          else if (seen.has(e.term)) r.warn('lexicon-duplicate', `Lexicon entry "${e.term}" appears twice; the last one wins.`, 'narration/lexicon.json');
          if (e && typeof e.term === 'string') seen.add(e.term);
        });
      }
    }
  }
  for (const [k, v] of Object.entries(m.voices || {})) for (const c of v.candidates || []) check(c.ref, `voice ${k} reference audio`);
  if (m.rights && typeof m.rights === 'object') {
    if (m.rights.license && typeof m.rights.license === 'object') check(m.rights.license.text, 'rights.license.text');
    for (const c of m.rights.credits || []) if (c && c.asset) {
      // One credit may cover a family of files ("media/n-*.mp3"): a wildcard is fine when at least one file matches it.
      if (typeof c.asset === 'string' && c.asset.includes('*')) {
        let hit = false;
        const pat = c.asset.replace(/^\.?\//, '').replace(/\*+/g, '*');
        if (pat.length <= 300 && pat.split('*').length <= 9) for (const f of deck.files.keys()) if (globHit(pat, f)) { hit = true; break; } // bounded, linear matcher: no regex built from deck text
        if (!hit) r.error('missing-file', `rights credit asset points to "${c.asset}", which matches no file in the deck.`);
      } else check(c.asset, 'rights credit asset');
    }
  }
  for (const d of Array.isArray(m.data) ? m.data : []) if (d && typeof d === 'object') { check(d.file, `data source ${d.id} file`); check(d.snapshot, `data source ${d.id} snapshot`); }
  for (const [k, e] of Object.entries(m.media || {})) { check(e.fallback, `media ${k} fallback`); if (e.src && !/^https?:/.test(e.src)) check(e.src, `media ${k}`); }

  const hist = await readText(deck, 'history/index.json');
  if (hist !== null) {
    let h; try { h = JSON.parse(hist); } catch (e) { r.error('history-json', 'history/index.json is not valid JSON: ' + e.message); return; }
    if (!validateHistorySchema(h)) { for (const e of validateHistorySchema.errors) r.error('history-schema', `history/index.json${e.instancePath} ${e.message}`); return; }
    const revs = h.map(x => x.revision);
    for (let i = 1; i < revs.length; i++) if (revs[i] <= revs[i - 1]) { r.error('history-order', `history/index.json revisions must strictly increase (found ${revs[i - 1]} then ${revs[i]}).`); break; }
    if (m.revision && revs.length && revs[revs.length - 1] !== m.revision) r.error('history-mismatch', `Latest history entry is revision ${revs[revs.length - 1]} but the manifest says revision ${m.revision}.`);
    for (const x of h) if (x.snapshot) { const sp = x.snapshot.replace(/\/$/, ''); if (![...deck.files.keys()].some(f => f === sp || f.startsWith(sp + '/'))) r.error('missing-file', `History revision ${x.revision} snapshot "${x.snapshot}" is not in the deck.`); }
  }
}

function checkTiming(m, r, ctx) {
  if (!Array.isArray(m.slides)) return;
  for (const s of m.slides) {
    if (!s.timing) continue;
    const t = s.timing;
    if (t.source === 'measured' && typeof t.total !== 'number') r.error('timing-incomplete', `Slide "${s.id}" timing is "measured" but has no total.`);
    const needs = Math.max(t.narration || 0, t.video || 0);
    const dur = s.duration !== undefined ? toSeconds(s.duration) : (ctx.dur[s.id] !== undefined ? ctx.dur[s.id] : null);
    if (dur !== null && needs > 0 && dur < needs) r.warn('duration-cuts-media', `Slide "${s.id}" has duration ${dur}s but its ${(t.narration || 0) >= (t.video || 0) ? 'narration' : 'video'} runs ${needs}s; it would be cut off. Use duration="auto" (spec §5.7).`);
    if (typeof t.total === 'number' && t.total < needs) r.error('timing-inconsistent', `Slide "${s.id}" timing.total (${t.total}s) is shorter than its narration/video (${needs}s).`);
  }
}

function checkCuts(m, r, ctx) {
  if (!Array.isArray(m.cuts)) return;
  const known = new Set([...(m.slides || []).map(s => s.id), ...ctx.ids]);
  const ids = new Set();
  const formats = Array.isArray(m.formats) ? m.formats : (m.frame ? [m.frame] : ['16:9']);
  for (const c of m.cuts) {
    if (!c || typeof c.id !== 'string') continue;
    if (ids.has(c.id)) r.error('cut-id-duplicate', `Duplicate cut id "${c.id}".`); ids.add(c.id);
    if (MEDIUMS.includes(c.id) || RATIO_CLASSES.includes(c.id) || RATIO_RE.test(c.id)) r.error('cut-id-reserved', `Cut id "${c.id}" is reserved (a medium, ratio class or ratio); ix-only/ix-hide could not tell them apart (spec §11a.1).`);
    if (c.format && !formats.includes(c.format)) r.error('cut-format', `Cut "${c.id}" uses format ${c.format}, which is not in the deck's formats (${formats.join(', ')}). Add it so the author has designed and checked it (spec §11a.1).`);
    if (c.slides && c.slides.include && c.slides.exclude) r.error('cut-slides', `Cut "${c.id}" has both slides.include and slides.exclude.`);
    for (const sid of [...((c.slides && c.slides.include) || []), ...((c.slides && c.slides.exclude) || [])]) if (known.size && !known.has(sid)) r.error('cut-unknown-slide', `Cut "${c.id}" refers to unknown slide "${sid}".`);
  }
}

function pageMM(page) {
  const size = typeof page === 'string' ? page : page && page.size;
  if (typeof size !== 'string') return null;
  let wh = PAGE_MM[size] ? PAGE_MM[size].slice() : null;
  const m = !wh && size.match(/^([0-9.]+)x([0-9.]+)(mm|cm|in|pt|px)$/);
  if (m) wh = [parseFloat(m[1]) * UNIT_MM[m[3]], parseFloat(m[2]) * UNIT_MM[m[3]]];
  if (!wh) return null;
  if (PAGE_MM[size] && typeof page === 'object' && page.orientation === 'landscape' && wh[0] < wh[1]) wh.reverse();
  return wh;
}

function checkPage(m, r, where, ctx) {
  if (m.page === undefined) return;
  const wh = pageMM(m.page);
  if (!wh) return; // x- or invalid: schema reports invalid
  const px = wh.map(v => Math.round(v / 25.4 * 96 * 10) / 10);
  ctx.page = { mm: wh, px };
  if (m.frame) {
    const [a, b] = String(m.frame).split(':').map(Number);
    if (a && b && Math.abs(a / b - wh[0] / wh[1]) > 0.01) r.warn('page-frame-mismatch', `frame ${m.frame} does not match page ${wh[0]}x${wh[1]}mm (${(wh[0] / wh[1]).toFixed(3)}); page wins for print (spec §4.5).`, where);
  }
  if (m.fit === 'reflow') r.warn('page-fit', 'page implies a fixed canvas; fit "reflow" will be ignored for print (spec §4.5).', where);
  // §4.5.3: paper size is for print; screens and video show the page in a screen format it lists.
  if (!Array.isArray(m.formats) || !m.formats.length) r.info('page-screen-formats', 'This page lists no screen formats, so phones and videos fit the paper page into their shape. Add "formats" (e.g. ["9:16","4:5"]) with a layout for each ([data-ix-format="9:16"] CSS or <ix-variant>) (spec §4.5.3).', where);
  if (typeof m.canvas === 'string' && /^[0-9]+x[0-9]+$/.test(m.canvas)) r.warn('page-canvas', `Both page and canvas are set; the page size (${px[0]}x${px[1]}px at 96px/in) wins.`, where);
}

function checkCrossRefs(m, r, ctx, singleEntry) {
  if (Array.isArray(m.slides)) {
    const seen = new Set();
    for (const s of m.slides) {
      if (seen.has(s.id)) r.error('slide-id-duplicate', `Duplicate slide id "${s.id}" in manifest.slides.`);
      seen.add(s.id);
      if (s.rev && m.revision && s.rev > m.revision) r.error('slide-rev', `Slide "${s.id}" rev ${s.rev} is newer than the deck revision ${m.revision}.`);
      if (singleEntry && !s.src && ctx.ids.size && !ctx.ids.has(s.id)) r.error('slide-missing', `manifest.slides lists "${s.id}" but no slide has that id.`);
    }
  }
  const known = new Set([...(m.slides || []).map(s => s.id), ...ctx.ids]);
  if (m.path) for (const sid of [...(m.path.default || []), ...Object.values(m.path.branches || {}).flat()]) if (!known.has(sid)) r.error('path-unknown-slide', `path refers to unknown slide "${sid}".`);
  if (m.transitions) for (const k of Object.keys(m.transitions)) for (const sid of k.split('>')) if (known.size && !known.has(sid)) r.error('transition-unknown-slide', `transitions["${k}"] refers to unknown slide "${sid}".`);
}


// ---------- IX 0.4: naming, rights, AI layer ----------

function checkNaming(deck, r) {
  if (!deck.files) return;
  const RESERVED = ['ai', 'rights', 'narration', 'theme', 'history'];
  const lower = new Map();
  const style = [];
  for (const p of deck.files.keys()) {
    const k = p.toLowerCase();
    if (lower.has(k) && lower.get(k) !== p) r.warn('name-case-collision', `"${p}" and "${lower.get(k)}" differ only by letter case; Windows and macOS would collide (spec §2.4).`, p);
    else lower.set(k, p);
    if (p.length > 240 || p.split('/').some(sg => sg.length > 100)) r.warn('name-length', `Path is longer than 240 characters (or a segment is longer than 100): ${p.slice(0, 80)}… (spec §2.4).`, p);
    const parts = p.split('/');
    if (parts.length > 1 && RESERVED.includes(parts[0]) && !/^[a-z0-9][a-z0-9._-]*$/.test(parts[parts.length - 1])) style.push(p);
    if (deck.kind === 'package' && parts[0] === 'exports') r.warn('package-exports', 'exports/ is output, not content, and is not packaged (spec §2.3).', p);
  }
  if (style.length) r.info('name-style', `${style.length} file name(s) in reserved folders are not lowercase ASCII kebab-case (e.g. ${style.slice(0, 3).join(', ')}) (spec §2.4).`);
}

const REGION_RE = /^[A-Z]{2}$/;
const DESCRIPTOR_RE = /^[a-z0-9][a-z0-9-]*$/;

// ix-advisory="min-age=18 descriptors=violence,alcohol allow=IN,US deny=CN" (spec 11d)
function checkAdvisoryAttr(v, r, where, ctx) {
  const toks = v.trim().split(/\s+/).filter(Boolean);
  if (!toks.length) { r.error('attr-value', 'ix-advisory is empty (use min-age=, descriptors=, allow= or deny=) (spec §11d).', where); return; }
  const seen = {};
  for (const t of toks) {
    const m = /^(min-age|descriptors|allow|deny)=(\S+)$/.exec(t);
    if (!m) { r.error('attr-value', `ix-advisory has "${t}"; expected min-age=, descriptors=, allow= or deny= (spec §11d).`, where); continue; }
    const k = m[1], val = m[2];
    seen[k] = val;
    if (k === 'min-age' && !/^[0-9]{1,2}$/.test(val)) r.error('attr-value', `ix-advisory min-age="${val}" must be a whole number of years, 0 to 99 (spec §11d).`, where);
    if ((k === 'allow' || k === 'deny') && !val.split(',').every(x => REGION_RE.test(x))) r.error('attr-value', `ix-advisory ${k}="${val}" must be comma-separated ISO 3166-1 alpha-2 codes such as IN,US (spec §11d).`, where);
    if (k === 'descriptors' && !val.split(',').every(x => DESCRIPTOR_RE.test(x))) r.error('attr-value', `ix-advisory descriptors="${val}" must be comma-separated lowercase tokens (spec §11d).`, where);
  }
  if (seen.allow && seen.deny) {
    const a = new Set(seen.allow.split(','));
    const both = seen.deny.split(',').filter(x => a.has(x));
    if (both.length) r.warn('advisory-region-conflict', `${both.join(', ')} is both allowed and denied here; deny wins (spec §11d).`, where);
  }
  const deckMin = ctx.advisory && Number.isInteger(ctx.advisory.minAge) ? ctx.advisory.minAge : null;
  if (deckMin !== null && /^[0-9]{1,2}$/.test(seen['min-age'] || '') && +seen['min-age'] < deckMin) r.info('advisory-relax', `min-age=${seen['min-age']} is lower than the deck's minAge ${deckMin}; a slide cannot relax the deck, so ${deckMin} applies (spec §11d).`, where);
}

function checkAdvisory(m, r, where) {
  const a = m.advisory;
  if (!a || typeof a !== 'object' || !a.regions || typeof a.regions !== 'object') return;
  const allow = new Set(Array.isArray(a.regions.allow) ? a.regions.allow : []);
  const both = (Array.isArray(a.regions.deny) ? a.regions.deny : []).filter(x => allow.has(x));
  if (both.length) r.warn('advisory-region-conflict', `${both.join(', ')} is both allowed and denied in advisory.regions; deny wins (spec §11d).`, where);
}

// IX 0.4 declarations: interactions (spec 10b), data sources (9a), timed narration marks (5.2.7)
function checkDeclarations(m, r, where, ctx) {
  const ids = new Set(ctx.idList);
  const seenI = new Set();
  for (const it of Array.isArray(m.interactions) ? m.interactions : []) {
    if (!it || typeof it !== 'object') continue;
    if (seenI.has(it.id)) r.error('interaction-duplicate', `Interaction id "${it.id}" is used twice (spec §10b).`, where); else seenI.add(it.id);
    if (it.slide && !ids.has(it.slide)) r.error('interaction-slide', `Interaction "${it.id}" is on slide "${it.slide}", which is not in the deck.`, where);
    const info = ctx.slideInfo[it.slide], el = it.control || it.id;
    if (info && !info.controls.has(el)) r.warn('interaction-control', `Interaction "${it.id}" expects an element with ix-control="${el}" on slide "${it.slide}", but none was found.`, where);
    const optIds = new Set((it.options || []).map(o => o && o.id));
    if ((it.type === 'poll' || it.type === 'quiz') && !optIds.size) r.error('interaction-shape', `A ${it.type} ("${it.id}") needs options (spec §10b).`, where);
    if (it.type === 'form' && !(it.fields && it.fields.length)) r.error('interaction-shape', `A form ("${it.id}") needs fields (spec §10b).`, where);
    if (it.type === 'hotspot' && !(it.targets && it.targets.length)) r.error('interaction-shape', `A hotspot ("${it.id}") needs targets (spec §10b).`, where);
    for (const c of it.correct || []) if (!optIds.has(c)) r.error('interaction-correct', `Interaction "${it.id}" lists correct answer "${c}", which is not one of its options.`, where);
    if (it.type === 'quiz' && it.correct && !it.correct.length) r.warn('interaction-correct', `Quiz "${it.id}" has an empty correct list.`, where);
  }
  const seenD = new Set(), dataIds = new Set();
  for (const d of Array.isArray(m.data) ? m.data : []) {
    if (!d || typeof d !== 'object') continue;
    if (seenD.has(d.id)) r.error('data-duplicate', `Data source id "${d.id}" is used twice (spec §9a).`, where); else seenD.add(d.id);
    dataIds.add(d.id);
    if (d.kind === 'api' || (d.url && !d.file)) {
      if (!d.url) r.warn('data-api', `Data source "${d.id}" is an api but has no url (spec §9a).`, where);
      if (!d.snapshot) r.warn('data-offline', `Data source "${d.id}" is an api with no snapshot stored in the deck, so it cannot play offline (spec §9a, §9.1).`, where);
      else if (!d.fetched) r.info('data-fetched', `Data source "${d.id}" has a snapshot but no fetched date.`, where);
    } else if (!d.file) r.warn('data-file', `Data source "${d.id}" names no file (spec §9a).`, where);
  }
  ctx.dataIds = dataIds;
  for (const [k, n] of Object.entries(m.narration || {})) {
    if (!n || typeof n !== 'object' || !Array.isArray(n.marks)) continue;
    let last = -1;
    for (const mk of n.marks) {
      if (mk.slide && !ids.has(mk.slide)) r.error('narration-mark-slide', `Narration "${k}" has a mark at ${mk.t}s on slide "${mk.slide}", which is not in the deck (spec §5.2.7).`, where);
      if (typeof mk.hold === 'number' && typeof mk.t === 'number' && mk.hold > mk.t) r.warn('narration-mark-hold', `Narration "${k}" has a mark at ${mk.t}s whose hold (${mk.hold}s) is after the mark; hold is the start of the silence before the point's words (spec §5.2.9).`, where);
      if (typeof mk.t === 'number') { if (mk.t < last) r.warn('narration-mark-order', `Narration "${k}" marks are not in time order (spec §5.2.7).`, where); last = mk.t; }
    }
  }
}

function checkRights(m, r, where) {
  const rt = m.rights;
  if (!rt || typeof rt !== 'object') return;
  const id = typeof rt.license === 'string' ? rt.license : rt.license && rt.license.id;
  const top = typeof m.license === 'string' ? m.license : null;
  if (id && top && id !== top) r.info('rights-license-differs', `rights.license ("${id}") and the top-level license ("${top}") differ; rights.license is the one to use (spec §11c).`, where);
  const def = rt.change && rt.change.default, mod = rt.ai && rt.ai.modify;
  if (id && /-ND(-|$)/i.test(id) && (def === 'open' || mod === 'open')) r.warn('rights-conflict', `License "${id}" forbids derivatives but the change level is "open"; tools treat the deck as "approve" at most (spec §11c).`, where);
}

async function checkAi(deck, m, ctx, scans, r, declared) {
  let text = null, where = null;
  const ptr = m && m.ai && typeof m.ai.index === 'string' ? m.ai.index.replace(/^\.?\//, '') : null;
  const idx = ptr || 'ai/ai.json';
  if (deck.files && deck.files.has(idx)) {
    const t = await readText(deck, idx);
    if (ptr) { text = t; where = idx; } // declared by the manifest: checked strictly
    else {
      // the default place counts only when the file says so; otherwise it is the author's own file (spec 10a)
      let probe = null; try { probe = JSON.parse(t); } catch (e) { probe = null; }
      if (probe && typeof probe === 'object' && !Array.isArray(probe) && 'ixAi' in probe) { text = t; where = idx; }
      else r.info('ai-not-ix', 'ai/ai.json has no "ixAi" field, so it is treated as your own file and not as the IX AI layer (spec §10a).', idx);
    }
  }
  for (const [, sc] of scans) if (sc.aiText !== null) {
    if (text !== null) r.error('ai-duplicate', 'The AI layer is both a file and an ix-ai+json block; players may disagree on which to use (spec §10a).', sc.aiLoc);
    else { text = sc.aiText; where = sc.aiLoc; }
  }
  if (text === null) return false;
  if (declared && cmpVer(declared, [0, 4]) < 0) r.info('field-since', `The AI layer arrived in IX 0.4; players for IX ${declared.join('.')} ignore it. Declare "ix": "0.4" or run ix-upgrade.`, where);
  let ai;
  try { ai = JSON.parse(text); } catch (e) { r.error('ai-json', 'The AI layer is not valid JSON: ' + e.message, where); return true; }
  if (!validateAiSchema(ai)) {
    for (const e of validateAiSchema.errors) {
      if (e.keyword === 'if' || e.keyword === 'anyOf') continue;
      if (e.keyword === 'pattern' && e.params && e.params.pattern === '^x-') continue;
      const msg = e.keyword === 'required' ? `missing required field "${e.params.missingProperty}"` : e.message;
      r.error('ai-schema', `${e.instancePath || '(root)'} ${msg}`, where);
    }
    return true;
  }
  const ids = new Set(ctx.idList);
  const seen = new Set(), covered = new Set();
  const walk = (list, trail) => {
    for (const n of list || []) {
      if (seen.has(n.id)) r.error('ai-node-duplicate', `Node id "${n.id}" is used twice in the AI index.`, where); else seen.add(n.id);
      if ((n.kind === 'slide' || n.kind === 'build') && n.ref) {
        if (!ids.has(n.ref)) r.error('ai-ref-missing', `Node "${n.id}" refers to slide "${n.ref}", which is not in the deck (spec §10a).`, where);
        else if (n.kind === 'slide') {
          covered.add(n.ref);
          const info = ctx.slideInfo[n.ref];
          if (n.hash && info && info.hash && n.hash !== info.hash) r.warn('ai-stale', `The summary of slide "${n.ref}" is stale: the slide changed after the AI index was written (spec §10a). Refresh the node.`, where);
        }
      }
      walk(n.children, trail.concat([n.id]));
    }
  };
  walk(ai.nodes, []);
  const missing = ctx.idList.filter(i => !covered.has(i) && !(ctx.slideInfo[i] && ctx.slideInfo[i].about));
  if (ai.nodes && ai.nodes.length && missing.length) r.warn('ai-slide-uncovered', `${missing.length} slide(s) have no node in the AI index (${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ', …' : ''}).`, where);
  if (!(ai.nodes && ai.nodes.length) && ctx.idList.length && !ctx.idList.some(i => ctx.slideInfo[i] && ctx.slideInfo[i].about)) r.info('ai-no-nodes', 'The AI index has no nodes yet; AI will have to read every slide (spec §10a).', where);
  const ctlNames = new Set();
  for (const c of ai.controls || []) {
    if (c.name) { if (ctlNames.has(c.name)) r.warn('ai-control-name-duplicate', `Control name "${c.name}" is used twice; names must be unique so an agent can tell controls apart (spec §10a).`, where); ctlNames.add(c.name); }
    if (c.inputSchema && !ajv.validateSchema(c.inputSchema)) r.error('ai-control-inputschema', `Control "${c.id}" has an inputSchema that is not a valid JSON Schema: ${ajv.errorsText(ajv.errors).slice(0, 160)}`, where);
  }
  for (const c of ai.controls || []) {
    if (!ids.has(c.slide)) { r.error('ai-control-slide', `Control "${c.id}" is on slide "${c.slide}", which is not in the deck.`, where); continue; }
    const info = ctx.slideInfo[c.slide];
    const el = c.control || c.id;
    if (info && !info.controls.has(el)) r.warn('ai-control-element', `Control "${c.id}" expects an element with ix-control="${el}" on slide "${c.slide}", but none was found.`, where);
  }
  if (deck.files) for (const k of ai.knowledge || []) {
    const p = (k.path || '').replace(/^\.?\//, '');
    if (p && !/^(https?:|data:)/.test(p) && !deck.files.has(p)) r.error('missing-file', `AI knowledge "${k.id}" points to "${k.path}", which is not in the deck.`, where);
  }
  if (ai.deck && m) {
    if (ai.deck.id && m.id && ai.deck.id !== m.id) r.warn('ai-deck-mismatch', `The AI index describes deck ${ai.deck.id}, but this deck is ${m.id}.`, where);
    else if (typeof ai.deck.revision === 'number' && typeof m.revision === 'number' && ai.deck.revision < m.revision) r.info('ai-revision-old', `The AI index was written for revision ${ai.deck.revision}; the deck is at ${m.revision}. Check the stale notes.`, where);
  }
  return true;
}

// ---------- main ----------

async function validate(target) {
  const r = new Report();
  const deck = await load(target, r);
  if (!deck) return r;
  let manifest = null, manifestWhere = null, manifestSeen = false;
  const htmlSources = [];

  if (deck.kind === 'package') {
    if (deck.mimetype === null) r.error('mimetype-missing', `Package has no 'mimetype' entry (must be "${MIME}").`);
    else if (deck.mimetype === MIME_V01) r.info('legacy-v01', 'v0.1 draft mimetype; read through aliases.');
    else if (deck.mimetype !== MIME) r.error('mimetype-value', `mimetype is "${deck.mimetype.trim()}", must be "${MIME}".`);
    if (deck.mimetype !== null && !deck.mimetypeFirst) r.error('mimetype-order', 'mimetype must be the first ZIP entry, stored uncompressed.');
  }

  if (deck.kind === 'single') htmlSources.push([deck.htmlName, deck.html]);
  else {
    const mtext = await readText(deck, 'deck.json');
    if (mtext !== null) {
      manifestSeen = true; manifestWhere = 'deck.json';
      try { manifest = JSON.parse(mtext); } catch (e) { r.error('manifest-json', 'deck.json is not valid JSON; players will ignore it (spec §3.3): ' + e.message, 'deck.json'); }
    }
    const entries = new Set();
    if (manifest && Array.isArray(manifest.slides)) for (const s of manifest.slides) if (s.src) entries.add(s.src.replace(/^\.?\//, ''));
    if (manifest && manifest.entry) entries.add(manifest.entry);
    if (!entries.size && deck.files.has('index.html')) entries.add('index.html');
    // history/ holds earlier revisions of the same deck, exports/ is output: neither is a deck of its own (same rule as a folder, spec 2.3)
    if (!entries.size) for (const f of deck.files.keys()) if (/\.ix\.html$/i.test(f) && !/^(history|exports)\//i.test(f) && !/(^|\/)[^/]*\.history\//i.test(f)) entries.add(f);
    for (const e of entries) { const t = await readText(deck, e); if (t !== null) htmlSources.push([e, t]); }
  }

  const ctx = { slideInfo: {}, dataRefs: [], dataIds: new Set(), curSrc: null, dur: {}, targetRefs: [], ids: new Set(), idList: [], linkedWithFallback: 0, modern: false, stats: { slides: 0, inferred: 0, notModeAware: 0, remote: 0 } };
  const scans = [];
  for (const [name, html] of htmlSources) {
    const doc = parse5.parse(html, { sourceCodeLocationInfo: true });
    const sc = scanHtml(doc, r, name);
    scans.push([name, sc]);
    if (sc.manifestText !== null && !manifestSeen) {
      manifestSeen = true; manifestWhere = sc.manifestLoc;
      if (sc.manifestType === 'application/ixd+json') r.info('legacy-v01', 'application/ixd+json is the v0.1 manifest type; use application/ix+json.', sc.manifestLoc);
      try { manifest = JSON.parse(sc.manifestText); } catch (e) { r.error('manifest-json', 'Manifest block is not valid JSON; players will ignore it (spec §3.3): ' + e.message, sc.manifestLoc); }
    }
  }

  const declared = manifest ? parseVer(manifest.ix || manifest.ixVersion) : null;
  const modern = !!declared && cmpVer(declared, [0, 3]) >= 0;
  ctx.modern = modern;
  ctx.advisory = manifest && manifest.advisory && typeof manifest.advisory === 'object' ? manifest.advisory : null;
  for (const [name, sc] of scans) if (sc.remoteHead.length) {
    ctx.stats.remote += sc.remoteHead.length;
    if (modern) r.error('offline', `${sc.remoteHead.length} remote script/stylesheet(s) outside slides (${sc.remoteHead.slice(0, 2).join(', ')}${sc.remoteHead.length > 2 ? ', …' : ''}). Vendor them into the deck (spec §9.1).`, name);
    else r.warn('remote-url', `${sc.remoteHead.length} remote script/stylesheet(s); the deck is not fully offline.`, name);
  }
  if (!manifestSeen) r.error('no-manifest', 'No manifest. A conforming deck needs deck.json or a <script type="application/ix+json"> block with ix, id, title and revision (spec §3.1). Players will recover with defaults.');

  let fragmentSlides = 0;
  for (const [name, sc] of scans) {
    ctx.globalAnimated = ANIM_RE.test(sc.globalCss);
    const gHard = (stripTokens(sc.globalCss).match(COLOUR_RE) || []).length;
    if (gHard) r.info('not-mode-aware', `${gHard} hard-coded colour value(s) in deck-wide styles; won't follow light/dark themes (spec §7.1a).`, name);
    if (!sc.slides.length) {
      const isV01Fragment = deck.kind !== 'single' && manifest && Array.isArray(manifest.slides) && manifest.slides.some(s => s.src && s.src.replace(/^\.?\//, '') === name);
      if (isV01Fragment && !modern) { fragmentSlides++; ctx.stats.slides++; continue; }
      r.error('no-slide-marks', `No <ix-slide> marks in ${name}. Players will use ${sc.sections ? sc.sections + ' top-level <section>(s)' : 'the whole page as one slide'} (spec §3.3); mark slides explicitly.`, name);
      continue;
    }
    ctx.curSrc = (htmlSources.find(h => h[0] === name) || [null, null])[1];
    sc.slides.forEach(s => lintSlide(s, ctx.stats.slides, r, name, ctx));
    ctx.curSrc = null;
  }

  if (deck.kind === 'package' && declared) {
    if (deck.ext === '.ix' && cmpVer(declared, [0, 4]) >= 0) r.info('package-extension', '.ix is the package extension of IX 0.2 and 0.3; IX 0.4 writes .ixd (spec §2.3).');
    if (deck.ext === '.ixd' && cmpVer(declared, [0, 4]) < 0) r.info('package-extension', `.ixd package declaring IX ${declared.join('.')}: written before 0.4 and read by its own rules (spec §12).`);
  }
  checkNaming(deck, r);
  let hasAi = false;
  if (manifest) {
    checkManifest(manifest, r, manifestWhere, modern, declared);
    checkRights(manifest, r, manifestWhere);
    checkAdvisory(manifest, r, manifestWhere);
    checkDeclarations(manifest, r, manifestWhere, ctx);
    if (deck.files) await checkFiles(deck, manifest, r);
    checkCrossRefs(manifest, r, ctx, htmlSources.length === 1);
    checkCuts(manifest, r, ctx);
    checkPage(manifest, r, manifestWhere, ctx);
    checkTiming(manifest, r, ctx);
    hasAi = await checkAi(deck, manifest, ctx, scans, r, declared);
  }
  {
    const cuts = manifest && Array.isArray(manifest.cuts) ? manifest.cuts.map(c => c && c.id).filter(Boolean) : [];
    const ok = new Set([...cuts, ...MEDIUMS, ...RATIO_CLASSES]);
    for (const [a, vals, w] of ctx.targetRefs) for (const v of vals) {
      if (ok.has(v) || RATIO_RE.test(v) || v.startsWith('x-')) continue;
      const msg = `${a}="${v}" is not a declared cut id, a format, a ratio class or a medium (screen, print, video) (spec §11a.3).`;
      if (modern) r.error('attr-value', msg, w); else r.info('attr-value', msg, w);
    }
  }
  for (const [id, w] of ctx.dataRefs) if (!ctx.dataIds.has(id)) r.warn('data-ref', `ix-data="${id}" does not name a data source declared in the manifest (spec §9a).`, w);
  if (ctx.linkedWithFallback) r.info('linked-media', `${ctx.linkedWithFallback} linked media file(s) with an embedded fallback (spec §9.1).`);
  if (ctx.pauseAlias) r.info('alias', 'ix-at="pause" is a permanent alias of ix-at="point".');
  if (ctx.stepAlias) r.info('legacy-v01', 'data-ix-step is the v0.1 name; read as animation points.');
  if (fragmentSlides) r.info('legacy-v01', `${fragmentSlides} slide(s) are v0.1 per-file fragments; read as one slide each.`);

  // IX 0.4 signing (spec 12d): optional and never blocking. A signed deck that changed is a warning, never an error.
  let sigStatus = 'unsigned';
  try {
    const sg = await require('./ix-sign').verify(target);
    sigStatus = sg.status;
    if (sg.status === 'signed') r.info('signature-ok', `Signed by "${sg.signer}" (key ${sg.fingerprint}), unchanged since ${sg.signed} (spec §12d).`);
    else if (sg.status === 'modified') r.warn('signature-modified', `Signed by "${sg.signer}" (key ${sg.fingerprint}) but modified since: ${[...sg.changed.map(x => 'changed ' + x), ...sg.missing.map(x => 'missing ' + x), ...sg.added.map(x => 'added ' + x)].slice(0, 6).join(', ')} (spec §12d).`);
    else if (sg.status === 'invalid') r.warn('signature-invalid', `The signature is not valid: ${sg.reason} (spec §12d).`);
  } catch (e) { /* signing is optional: a problem reading it never fails validation */ }

  r.facts = {
    ...ctx.stats,
    signature: sigStatus,
    container: deck.kind,
    version: declared ? declared.join('.') : null,
    title: manifest && manifest.title || null,
    deckId: manifest && manifest.id || null,
    kind: manifest && typeof manifest.kind === 'string' ? manifest.kind : null,
    ai: hasAi,
    rights: !!(manifest && manifest.rights),
    page: ctx.page || null,
    revision: manifest && manifest.revision || null,
    sha256: deck.raw ? 'sha256:' + crypto.createHash('sha256').update(deck.raw).digest('hex') : null
  };
  return r;
}

async function main() {
  const args = process.argv.slice(2);
  const flags = new Set(args.filter(a => a.startsWith('--')));
  const targets = args.filter(a => !a.startsWith('--'));
  if (!targets.length || flags.has('--help')) {
    console.log('Usage: ix-validate <deck.ix.html | deck.ixd | deck.ix | deck-folder> [...] [--json] [--quiet]');
    process.exit(targets.length ? 0 : 2);
  }
  let failed = false;
  const out = [];
  for (const t of targets) {
    let r;
    try { r = await validate(t); } catch (e) { r = new Report(); r.error('crash', e.message); }
    const conforming = r.count('error') === 0;
    failed = failed || !conforming;
    if (flags.has('--json')) { out.push({ deck: t, conforming, facts: r.facts, issues: r.items }); continue; }
    const f = r.facts || {};
    console.log(`\n${conforming ? '✓ conforming' : '✗ NOT conforming'}  ${t}  (${f.container || '?'}, IX ${f.version || 'n/a'}, revision ${f.revision || 'n/a'}, ${f.slides || 0} slides${f.title ? ', "' + f.title + '"' : ''})`);
    console.log(`  ${r.count('error')} error(s), ${r.count('warning')} warning(s), ${r.count('info')} note(s)`);
    for (const i of r.items) {
      if (flags.has('--quiet') && i.level === 'info') continue;
      const tag = { error: 'ERROR', warning: 'WARN ', info: 'note ' }[i.level];
      console.log(`  ${tag} [${i.code}] ${i.message}${i.where ? '  — ' + i.where : ''}`);
    }
  }
  if (flags.has('--json')) console.log(JSON.stringify(out.length === 1 ? out[0] : out, null, 2));
  process.exit(failed ? 1 : 0);
}

if (require.main === module) main();
module.exports = { validate };
