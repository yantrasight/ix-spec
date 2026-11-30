#!/usr/bin/env node
/*
 * IX conformance run.
 *   1. Validates every sample listed in conformance/expected.json and checks the result
 *      (conforming or not, and the issue codes that must appear).
 *   2. Upgrades copies of the older drafts with tools/ix-upgrade and checks that the result
 *      conforms and that a second upgrade finds nothing to do.
 *   3. Packs the 0.4 folder sample with tools/ix-pack, checks the package and validates it.
 *
 * Usage: node conformance/run.js [extra decks to upgrade-test ...]
 * Needs: Node.js 18+ (run `npm install` in tools/ix-validate first) and Python 3.
 * Exit 1 on any failure.
 */
'use strict';
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const VALIDATE = path.join(ROOT, 'tools', 'ix-validate', 'ix-validate.js');
const UPGRADE = path.join(ROOT, 'tools', 'ix-upgrade', 'ix-upgrade.py');
const PACK = path.join(ROOT, 'tools', 'ix-pack', 'ix-pack.py');
const PY = ['python3', 'python', 'py'].find(c => spawnSync(c, ['--version']).status === 0);
let failed = 0;
const ok = (good, label, detail = '') => {
  console.log(`${good ? 'ok  ' : 'FAIL'} ${label}${!good && detail ? '  ' + detail : ''}`);
  if (!good) failed++;
};
const validate = target => {
  const p = spawnSync(process.execPath, [VALIDATE, target, '--json'], { encoding: 'utf8' });
  try { return JSON.parse(p.stdout); } catch { return { crash: (p.stderr || '').slice(0, 300) }; }
};

// 1. samples
const expected = JSON.parse(fs.readFileSync(path.join(__dirname, 'expected.json'), 'utf8'));
for (const [name, e] of Object.entries(expected)) {
  const r = validate(path.join(ROOT, 'samples', name));
  if (r.crash !== undefined) { ok(false, name, 'no JSON output ' + r.crash); continue; }
  const errors = r.issues.filter(i => i.level === 'error').map(i => i.code);
  const codes = new Set(r.issues.map(i => i.code));
  const missing = (e.codes || []).filter(c => !codes.has(c));
  const conforming = errors.length === 0;
  ok(conforming === e.conforming && !missing.length, name,
    `conforming=${conforming} missing=${JSON.stringify(missing)} errors=${JSON.stringify(errors)}`);
}

if (!PY) { ok(false, 'python', 'Python 3 not found; upgrade and pack checks skipped'); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ix-conf-'));
const py = (...args) => spawnSync(PY, args, { encoding: 'utf8' });

// 2. upgrades
const toUpgrade = [path.join(ROOT, 'samples', 'legacy-v0.1.ixd.html'),
                   path.join(ROOT, 'samples', 'upgrade', 'draft-0.3-outputs.ix.html'),
                   ...process.argv.slice(2)];
for (const src of toUpgrade) {
  const base = path.basename(src);
  const copy = path.join(tmp, base);
  fs.cpSync(src, copy, { recursive: true });
  const u = py(UPGRADE, copy);
  if (u.status !== 0) { ok(false, `upgrade ${base}`, (u.stderr || u.stdout).slice(0, 300)); continue; }
  const r = validate(copy);
  const errors = (r.issues || []).filter(i => i.level === 'error').map(i => i.code);
  ok(r.crash === undefined && !errors.length, `upgrade ${base}`, JSON.stringify(errors));
  ok(/nothing to do/.test(py(UPGRADE, copy).stdout), `idempotent ${base}`);
}

// 3. pack round trip
const pkg = path.join(tmp, 'folder-deck-0.4.ixd');
const p = py(PACK, 'pack', path.join(ROOT, 'samples', 'folder-deck-0.4'), '-o', pkg);
ok(p.status === 0, 'pack folder-deck-0.4', (p.stderr || p.stdout).slice(0, 300));
if (p.status === 0) {
  ok(py(PACK, 'check', pkg).status === 0, 'check packed folder-deck-0.4.ixd');
  const r = validate(pkg);
  ok(r.crash === undefined && r.conforming, 'validate packed folder-deck-0.4.ixd');
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
