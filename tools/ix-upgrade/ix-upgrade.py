#!/usr/bin/env python3
"""ix-upgrade: upgrade an IX deck to the current draft (IX 0.4).

Works on a single file (.ix.html / .html), a folder (deck.json) or a package (.ixd, or the .ix of 0.2 and 0.3).
A chain of idempotent steps, each applied only when it is needed:

  v0.1      ixVersion -> ix (v0.1 slide markup stays readable through aliases)
  v0.2      add id, generator object, theme lock to the deck's current mode,
            unique slide ids, ix -> 0.3
  0.3-draft intent -> defaults.points / narration.defaultMode;
            outputs[] -> cuts[] (same ids) + extensions["x-impressdeck"].exports
  0.4       ix -> 0.4; adds the optional `profile` (how the deck already opens: deck, page or video) and `uses`
            (the modules it already uses); a .ix package is written as .ixd (the .ix file is left untouched);
            first-draft AI-layer slide nodes move into <ix-about> blocks inside the slides.
            Nothing else changes: slide markup, scripts, CSS and media stay as they were. The optional rights
            block and AI layer are NOT generated: an authoring tool adds them.

Rules: slide HTML/CSS/JS is never edited except to add or de-duplicate slide ids.
`page` and `kind` are never added. The original is kept as a history snapshot,
`revision` goes up by exactly 1, a history entry is written, and a JSON report is
printed. Run ix-validate afterwards.

Usage: ix-upgrade.py DECK [--dry-run] [--out PATH]
"""
import sys, re, json, os, uuid, shutil, zipfile, tempfile, datetime, hashlib

TARGET = "0.4"
STAMP = (1980, 1, 1, 0, 0, 0)
STORED_EXT = {".mp4", ".webm", ".mov", ".mp3", ".m4a", ".ogg", ".aac", ".jpg", ".jpeg", ".png", ".webp", ".avif", ".woff2", ".zip", ".gz"}
MIME = "application/vnd.impressionx+zip"
MAN_RE = re.compile(r'(<script\s+type="application/ixd?\+json"[^>]*>)(.*?)(</script>)', re.S | re.I)
SLIDE_RE = re.compile(r'<ix-slide\b([^>]*)>', re.I)
RESERVED = {"screen", "print", "video", "landscape-wide", "landscape", "square-ish", "portrait", "compact", "regular", "large"}
RATIO_RE = re.compile(r'^[0-9]+(\.[0-9]+)?[:x][0-9]+(\.[0-9]+)?$')
BUILTIN_TR = {'none', 'cut', 'fade', 'dissolve', 'push', 'slide', 'cover', 'uncover', 'wipe', 'reveal', 'zoom', 'morph', 'cube', 'flip', 'continuous', 'custom'}


MODULES = ["page", "motion", "narration", "semantics", "cuts", "history", "ai", "rights", "safety", "provenance", "accessibility", "interaction", "data"]
ABOUT_ANY = re.compile(r'[ \t]*\n?[ \t]*<ix-about\b[^>]*>.*?</ix-about>', re.S | re.I)
SLIDE_BLOCK = re.compile(r'<ix-slide\b([^>]*)>(.*?)</ix-slide>', re.S | re.I)
AI_BLOCK = re.compile(r'(<script[^>]*type="application/ix-ai\+json"[^>]*>)(.*?)(</script>)', re.S | re.I)

def infer_profile(man):
    """How the deck already opens: page if `page` is set; video or page when the ImpressDeck play setting is on
    (the library's own rule); deck otherwise. An existing deck/page/video value is kept."""
    if man.get('profile') in ('deck', 'page', 'video'): return man['profile']
    xo = (man.get('extensions') or {}).get('x-impressdeck') or {}
    if man.get('page'): return 'page'
    if xo.get('open') == 'play':
        return 'video' if (man.get('derivedFrom') or re.match(r'^\d+x\d+$', str(man.get('canvas') or ''))) else 'page'
    return 'deck'

def infer_uses(man, text, ai_file=False):
    """The modules a deck already uses, in a fixed order. A hint only."""
    def has(rx): return re.search(rx, text, re.I) is not None
    u = set()
    if man.get('page'): u.add('page')
    if has(r'\bix-(at|enter|exit|point|points|hold)\b|\bwait-for=|\bdwell(-min|-max)?=|\bpoints=') or any(k in man for k in ('transition', 'transitions', 'defaults', 'interval', 'autoplayRate', 'transitionSpeed', 'motionSpeed')) or man.get('autoplay') is not None or man.get('loop') is not None: u.add('motion')
    if any(man.get(k) for k in ('narration', 'voices', 'mix', 'voiceChoice')) or has(r'\bnarrate=|data-ix-captions'): u.add('narration')
    toks = (man.get('theme') or {}).get('tokens') if isinstance(man.get('theme'), dict) else None
    if has(r'\bix-(slot|hint|accept|fit|role|text-fit|alt|edit|src-dark|src-light)\b|<ix-(diagram|chart)\b') or toks: u.add('semantics')
    if man.get('cuts') or has(r'\bix-(only|hide|export)\b|<ix-variant\b'): u.add('cuts')
    if man.get('revisionId') or (man.get('revision') and str(man.get('ix') or '') >= '0.3'): u.add('history')
    if has(r'ix-ai\+json|<ix-about\b|\bix-(control|change)=') or ai_file: u.add('ai')
    if man.get('rights') or man.get('license'): u.add('rights')
    if man.get('advisory') or has(r'\bix-advisory='): u.add('safety')
    if any(man.get(k) for k in ('description', 'sources', 'aiFields', 'derivedFrom')) or (isinstance(man.get('generator'), dict) and man['generator'].get('sourceType')): u.add('provenance')
    if man.get('accessibility'): u.add('accessibility')
    if man.get('interactions'): u.add('interaction')
    if man.get('data') or has(r'\bix-data='): u.add('data')
    return [m for m in MODULES if m in u]

def slide_hash(block):
    """Content hash of one slide, leaving out its <ix-about> (spec 2.4)."""
    canon = re.sub(r'[ \t\n\f\r]+', ' ', ABOUT_ANY.sub('', block)).strip()
    return 'sha256:' + hashlib.sha256(canon.encode('utf-8')).hexdigest()

def esc(x):
    return str(x).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')

def about_markup(a, h):
    lines = []
    if a.get('summary'): lines.append('    <p slot="summary">%s</p>' % esc(a['summary']))
    for q in a.get('answers') or []: lines.append('    <li slot="answer">%s</li>' % esc(q))
    for f in a.get('facts') or []:
        if f and f.get('claim'):
            lines.append('    <li slot="fact"%s%s>%s</li>' % (' data-source="%s"' % esc(f['source']) if f.get('source') else '', ' data-value="%s"' % esc(f['value']) if f.get('value') not in (None, '') else '', esc(f['claim'])))
    for k in a.get('keywords') or []: lines.append('    <li slot="keyword">%s</li>' % esc(k))
    if a.get('talk'): lines.append('    <p slot="talk">%s</p>' % esc(a['talk']))
    return '<ix-about hidden data-hash="%s">\n%s\n  </ix-about>' % (h, '\n'.join(lines))

NOTE_KEYS = ('summary', 'answers', 'facts', 'keywords', 'talk')
def split_nodes(nodes):
    """Outline (structure only) plus the per-slide notes that belong inside the slides."""
    abouts = {}
    def walk(lst):
        out = []
        for n in lst or []:
            c = dict(n)
            if c.get('kind') == 'slide' and c.get('ref'):
                if any(c.get(k) for k in NOTE_KEYS): abouts[c['ref']] = {k: c.get(k) for k in NOTE_KEYS}
                for k in NOTE_KEYS + ('hash',): c.pop(k, None)
            if isinstance(c.get('children'), list): c['children'] = walk(c['children'])
            out.append(c)
        return out
    return walk(nodes), abouts

def put_about(text, abouts):
    """Writes <ix-about> blocks into the slides of an html text; returns (text, count)."""
    count = [0]
    def fix(m):
        sid = re.search(r'\bid="([^"]*)"', m.group(1))
        if not sid or sid.group(1) not in abouts: return m.group(0)
        block = m.group(0)
        bare = ABOUT_ANY.sub('', block)
        close = bare.rfind('</ix-slide>')
        h = slide_hash(bare)
        count[0] += 1
        return bare[:close].rstrip() + '\n  ' + about_markup(abouts[sid.group(1)], h) + '\n' + bare[close:]
    return SLIDE_BLOCK.sub(fix, text), count[0]

def migrate_embedded_ai(text, rep):
    """First-draft AI notes kept in the nodes of the embedded AI layer move into the slides."""
    m = AI_BLOCK.search(text)
    if not m: return text
    try: ai = json.loads(m.group(2))
    except Exception: return text
    if not isinstance(ai.get('nodes'), list): return text
    outline, abouts = split_nodes(ai['nodes'])
    if not abouts: return text
    ai['nodes'] = outline
    body = json.dumps(ai, indent=1, ensure_ascii=False).replace('<', '\\u003c')
    text = text[:m.start()] + m.group(1) + '\n' + body + '\n' + m.group(3) + text[m.end():]
    text, n = put_about(text, abouts)
    rep['steps'].append('0.4-notes'); rep['changes'].append('moved the notes of %d slide node(s) from the AI layer into <ix-about> blocks inside the slides' % n)
    return text

def now(): return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
def slug(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:48] or 'deck'
def ver(v):
    m = re.match(r'^(\d+)\.(\d+)$', str(v or ''))
    return (int(m.group(1)), int(m.group(2))) if m else (0, 1)

def guess_mode(css):
    """Lock the theme to the mode the deck already looks like (dark unless the bg token is light)."""
    m = re.search(r'--ix-color-bg\s*:\s*#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b', css)
    if not m: return None
    h = m.group(1)
    if len(h) == 3: h = ''.join(c * 2 for c in h)
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    return 'light' if (0.2126 * r + 0.7152 * g + 0.0722 * b) > 140 else 'dark'

# ---------- steps (each returns list of change strings; must be idempotent) ----------

def step_v01(man, ctx):
    ch = []
    if 'ixVersion' in man:
        man.setdefault('ix', man['ixVersion']); man.pop('ixVersion'); ch.append('ixVersion -> ix')
    if man.get('profile') in ('static', 'interactive', 'trusted'):
        ch.append(f"removed v0.1 profile \"{man.pop('profile')}\" (no effect since v0.2, spec §8)")
    c = man.get('canvas')
    if isinstance(c, dict) and c.get('width') and c.get('height'):
        man['canvas'] = f"{int(c['width'])}x{int(c['height'])}"; ch.append('canvas object -> "WxH"')
    if re.search(r'data-ix-slide|data-ix-step|data-ix-notes', ctx['css']):
        ctx['warnings'].append('v0.1 slide markup (template data-ix-slide, data-ix-step, aside data-ix-notes) kept; players read it through permanent aliases')
    return ch

def step_v02(man, ctx):
    ch = []
    if ver(man.get('ix')) >= (0, 3): return ch   # only decks older than 0.3 get an id, a generator object and a locked theme
    ch.append(f"ix {man.get('ix', '0.1')} -> 0.3"); man['ix'] = '0.3'
    if 'id' not in man:
        man['id'] = f"urn:uuid:{uuid.uuid4()}"; ch.append('added id ' + man['id'])
    if isinstance(man.get('generator'), str):
        man['generator'] = {"name": man['generator']}; ch.append('generator string -> object')
    th = man.get('theme') if isinstance(man.get('theme'), dict) else None
    if th is None or ('modes' not in th and 'colorScheme' not in th):
        mode = guess_mode(ctx['css']) or 'dark'   # same default as the app
        if mode:
            th = th or {}; th.update({"modes": [mode], "defaultMode": mode}); man['theme'] = th
            ch.append(f'theme locked to {mode} (look unchanged)')
    return ch

def step_03draft(man, ctx):
    ch = []
    if 'intent' in man:
        intent = man.pop('intent')
        if intent == 'video':
            d = man.setdefault('defaults', {})
            if 'points' not in d: d['points'] = 'auto'; ch.append('intent video -> defaults.points auto')
            n = man.get('narration')
            if not isinstance(n, dict): n = {}; man['narration'] = n
            if 'defaultMode' not in n: n['defaultMode'] = 'recorded'; ch.append('intent video -> narration.defaultMode recorded')
        ch.append(f'removed intent ({intent})')
    if 'outputs' in man:
        outs = man.pop('outputs') or []
        cuts = man.get('cuts') if isinstance(man.get('cuts'), list) else []
        have = {c.get('id') for c in cuts}
        exp = man.setdefault('extensions', {}).setdefault('x-impressdeck', {}).setdefault('exports', {})
        for o in outs:
            oid = o.get('id')
            if not oid: continue
            if oid in RESERVED or RATIO_RE.match(oid):
                ctx['warnings'].append(f'output id "{oid}" is reserved in 0.3 (medium, ratio class or ratio); not converted, decide a new cut id and update ix-only/ix-hide by hand')
                exp[oid] = o; continue
            cut = {"id": oid}
            for k in ('title', 'slides', 'format'):
                if k in o: cut[k] = o[k]
            if oid not in have: cuts.append(cut); have.add(oid)
            rest = {k: v for k, v in o.items() if k not in ('id', 'title', 'slides', 'format')}
            if rest: exp[oid] = rest
        man['cuts'] = cuts
        if not exp: man['extensions']['x-impressdeck'].pop('exports')
        if not man['extensions']['x-impressdeck']: man['extensions'].pop('x-impressdeck')
        if not man['extensions']: man.pop('extensions')
        ch.append(f'outputs[] -> cuts[] ({len(outs)} entries, same ids); render settings -> extensions["x-impressdeck"].exports')
        ctx['warnings'].append('behaviour change: players no longer auto-select an output target; pick a cut when presenting or exporting')
    return ch

def step_04(man, ctx):
    ch = []
    if ver(man.get('ix')) < (0, 4):
        ch.append(f"ix {man.get('ix', '0.3')} -> 0.4"); man['ix'] = '0.4'
        ctx['notes'].append('0.4: the optional rights block and AI layer are not generated; add them with your authoring tool (spec 10a, 11c).')
    if man.get('profile') not in ('deck', 'page', 'video'):
        man['profile'] = infer_profile({**man, 'profile': None}); ch.append(f"profile \"{man['profile']}\" (how the deck already opens)")
    if not isinstance(man.get('uses'), list):
        man['uses'] = infer_uses(man, ctx['css'], ctx.get('ai_file', False)); ch.append('uses [%s] (modules the deck already uses)' % ', '.join(man['uses']))
    return ch

STEPS = [('v0.1', step_v01), ('v0.2', step_v02), ('0.3-draft', step_03draft), ('0.4', step_04)]

def fix_slide_ids(html, seen, ch):
    n = [len(seen)]
    def fix(sm):
        attrs = sm.group(1)
        im = re.search(r'\bid="([^"]*)"', attrs)
        if im and im.group(1) and im.group(1) not in seen and re.match(r'^[^\s>]{1,128}$', im.group(1)):
            seen.add(im.group(1)); return sm.group(0)
        n[0] += 1
        base = 'slide-%d' % n[0]
        while base in seen: n[0] += 1; base = 'slide-%d' % n[0]
        seen.add(base); ch.append(f'slide id added/de-duplicated: {base}' + (f' (was "{im.group(1)}")' if im else ''))
        return '<ix-slide id="%s"%s>' % (base, re.sub(r'\s*\bid="[^"]*"', '', attrs))
    return SLIDE_RE.sub(fix, html)

def custom_transitions(texts, man):
    found = set(re.findall(r'\btransition="([^"]*)"', '\n'.join(texts)))
    for k in ('transition',):
        if isinstance(man.get(k), str): found.add(man[k])
    return sorted(t for t in found - BUILTIN_TR if not t.startswith('x-'))

# ---------- containers ----------

def upgrade_manifest(man, ctx, rep):
    old = man.get('ix') or man.get('ixVersion') or '0.1'
    changes = []
    for name, fn in STEPS:
        c = fn(man, ctx)
        if c: rep['steps'].append(name); changes += c
    return old, changes

def bump(man, rep):
    prev = int(man.get('revision', 1) or 1)
    man['revision'] = prev + 1
    man['modified'] = now()
    rep['changes'].append(f'revision {prev} -> {prev + 1}')
    return prev

def history_entry(old, prev, new_rev, snap):
    t = now()
    return [{"revision": prev, "date": t, "via": "ix-upgrade", "summary": f"Before upgrade (IX {old})", "snapshot": snap},
            {"revision": new_rev, "date": t, "via": "ix-upgrade", "summary": f"Upgraded IX {old} to {TARGET} (manifest and slide ids only)"}]

def append_history(idx_path, entries):
    h = json.load(open(idx_path, encoding='utf-8')) if os.path.exists(idx_path) else []
    byrev = {e.get('revision'): e for e in h}
    for e in entries:
        if e['revision'] not in byrev: h.append(e)
        elif e.get('snapshot') and not byrev[e['revision']].get('snapshot'): byrev[e['revision']]['snapshot'] = e['snapshot']
    h.sort(key=lambda e: e['revision'])
    json.dump(h, open(idx_path, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)

def do_single(path, out, dry, rep):
    src = open(path, encoding='utf-8').read()
    m = MAN_RE.search(src)
    if not m:
        rep['warnings'].append('no manifest block: plain HTML; wrap slides in <ix-slide> and add a manifest first (see the impressdeck-upgrade skill)')
        return 1
    man = json.loads(m.group(2))
    ctx = {'css': src, 'warnings': rep['warnings'], 'notes': rep['notes']}
    old, changes = upgrade_manifest(man, ctx, rep)
    seen = set(); idch = []
    body = fix_slide_ids(src, seen, idch)
    rep['slides'] = len(seen)
    if not changes and not idch:
        rep['warnings'].append(f'already IX {old}; nothing to do'); return 0
    rep['changes'] += changes + idch
    prev = bump(man, rep)
    body = migrate_embedded_ai(body, rep)
    body = MAN_RE.sub(lambda mm: '<script type="application/ix+json">\n' + json.dumps(man, indent=2, ensure_ascii=False) + '\n' + mm.group(3), body, count=1)
    for t in custom_transitions([body], man):
        rep['warnings'].append(f'transition "{t}" is not built in; players fall back to fade. Keep, replace, or x- prefix')
    if dry: return 0
    hist = re.sub(r'(\.ix)?\.html?$', '', path, flags=re.I) + '.history'
    os.makedirs(hist, exist_ok=True)
    snap = f'r{prev}.ix.html'
    if not os.path.exists(os.path.join(hist, snap)): shutil.copyfile(path, os.path.join(hist, snap))
    append_history(os.path.join(hist, 'index.json'), history_entry(old, prev, man['revision'], snap))
    rep['changes'].append(f'original kept: {os.path.join(hist, snap)}')
    open(out, 'w', encoding='utf-8').write(body)
    return 0

def html_entries(root, man):
    ents = []
    for s in man.get('slides') or []:
        if isinstance(s, dict) and s.get('src'): ents.append(s['src'].lstrip('./'))
    if man.get('entry'): ents.append(man['entry'])
    if not ents and os.path.exists(os.path.join(root, 'index.html')): ents.append('index.html')
    out = []
    for e in ents:
        if e not in out and os.path.exists(os.path.join(root, e)): out.append(e)
    return out

def do_folder(root, dry, rep, package=False):
    mp = os.path.join(root, 'deck.json')
    if not os.path.exists(mp):
        rep['warnings'].append('folder has no deck.json'); return 1
    man = json.load(open(mp, encoding='utf-8'))
    ents = html_entries(root, man)
    texts = {e: open(os.path.join(root, e), encoding='utf-8').read() for e in ents}
    ctx = {'css': '\n'.join(texts.values()), 'warnings': rep['warnings'], 'notes': rep['notes'], 'ai_file': os.path.exists(os.path.join(root, 'ai', 'ai.json'))}
    old, changes = upgrade_manifest(man, ctx, rep)
    seen = {s['id'] for s in man.get('slides') or [] if isinstance(s, dict) and s.get('src') and s.get('id')}
    idch = []; new_texts = {}
    for e, t in texts.items():
        if SLIDE_RE.search(t): new_texts[e] = fix_slide_ids(t, seen, idch)
    rep['slides'] = len(seen)
    if not changes and not idch:
        rep['warnings'].append(f'already IX {old}; nothing to do'); return 0
    rep['changes'] += changes + idch
    prev = bump(man, rep)
    aip = os.path.join(root, 'ai', 'ai.json')
    if os.path.exists(aip):
        try:
            ai = json.load(open(aip, encoding='utf-8'))
            if isinstance(ai.get('nodes'), list):
                outline, abouts = split_nodes(ai['nodes'])
                if abouts:
                    total = 0
                    for e in list(new_texts.keys() or texts.keys()):
                        new_texts[e], n = put_about(new_texts.get(e, texts[e]), abouts); total += n
                    for e in texts:
                        if e not in new_texts:
                            new_texts[e], n = put_about(texts[e], abouts); total += n
                    ai['nodes'] = outline
                    json.dump(ai, open(aip, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
                    rep['steps'].append('0.4-notes'); rep['changes'].append('moved the notes of %d slide node(s) from ai/ai.json into <ix-about> blocks inside the slides' % total)
        except Exception as ex:
            rep['warnings'].append('ai/ai.json could not be read, so its notes were left in place: %s' % ex)
    for t in custom_transitions(list(texts.values()), man):
        rep['warnings'].append(f'transition "{t}" is not built in; players fall back to fade. Keep, replace, or x- prefix')
    if dry: return 0
    snapdir = os.path.join(root, 'history', f'r{prev}')
    if not os.path.exists(snapdir):
        os.makedirs(snapdir)
        for dp, dns, fns in os.walk(root):
            rel = os.path.relpath(dp, root)
            top = rel.split(os.sep)[0]
            if top in ('history', 'media'): dns[:] = []; continue  # media is shared, not duplicated (spec §12a)
            for f in fns:
                if rel == '.' and f == 'mimetype': continue
                d = os.path.join(snapdir, rel); os.makedirs(d, exist_ok=True)
                shutil.copyfile(os.path.join(dp, f), os.path.join(d, f))
    append_history(os.path.join(root, 'history', 'index.json'), history_entry(old, prev, man['revision'], f'history/r{prev}/'))
    json.dump(man, open(mp, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
    for e, t in new_texts.items(): open(os.path.join(root, e), 'w', encoding='utf-8').write(t)
    rep['changes'].append(f'original kept: history/r{prev}/' + (' (inside the package)' if package else ''))
    return 0

def safe_extract(z, dest):
    for i in z.infolist():
        p = os.path.realpath(os.path.join(dest, i.filename))
        if not p.startswith(os.path.realpath(dest) + os.sep): raise SystemExit(f'unsafe path in package: {i.filename}')
    z.extractall(dest)

def do_package(path, out, dry, rep):
    tmp = tempfile.mkdtemp(prefix='ixup-')
    with zipfile.ZipFile(path) as z: safe_extract(z, tmp)
    code = do_folder(tmp, dry, rep, package=True)
    if code == 0 and not dry and rep['changes']:
        o = out + '.tmp'
        with zipfile.ZipFile(o, 'w') as z:
            mi = zipfile.ZipInfo('mimetype', STAMP); mi.compress_type = zipfile.ZIP_STORED
            z.writestr(mi, MIME)
            rels = []
            for dp, _, fns in os.walk(tmp):
                for f in fns:
                    rel = os.path.relpath(os.path.join(dp, f), tmp).replace(os.sep, '/')
                    if rel != 'mimetype' and rel.split('/')[0] != 'exports': rels.append(rel)
            for rel in sorted(rels):  # deterministic order and timestamps (spec 2.3)
                zi = zipfile.ZipInfo(rel, STAMP)
                zi.external_attr = 0o644 << 16
                zi.compress_type = zipfile.ZIP_STORED if os.path.splitext(rel)[1].lower() in STORED_EXT else zipfile.ZIP_DEFLATED
                z.writestr(zi, open(os.path.join(tmp, *rel.split('/')), 'rb').read())
        if out == path and not os.path.exists(path + '.before-upgrade'): shutil.copyfile(path, path + '.before-upgrade')
        os.replace(o, out)
    shutil.rmtree(tmp, ignore_errors=True)
    return code

def main(a):
    if not a or a[0] in ('-h', '--help'): print(__doc__); return 2
    path = a[0]; dry = '--dry-run' in a
    out = a[a.index('--out') + 1] if '--out' in a else path
    if '--out' not in a and os.path.isfile(path) and path.lower().endswith('.ix') and zipfile.is_zipfile(path):
        out = path[:-3] + '.ixd'  # IX 0.4 writes .ixd; the .ix file is left as it was
    rep = {"file": path, "target": TARGET, "steps": [], "changes": [], "warnings": [], "notes": [], "dry_run": dry}
    if os.path.isdir(path): rep['container'] = 'folder'; code = do_folder(path, dry, rep)
    elif zipfile.is_zipfile(path): rep['container'] = 'package'; code = do_package(path, out, dry, rep)
    else: rep['container'] = 'single'; code = do_single(path, out, dry, rep)
    print(json.dumps(rep, indent=1, ensure_ascii=False))
    return code

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
