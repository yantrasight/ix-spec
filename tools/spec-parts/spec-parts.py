#!/usr/bin/env python3
"""spec-parts: the IX specification is written as a small core plus module documents (spec/parts/).
The single full text, ix-format-spec-0.4.md, is generated from them.

  spec-parts.py assemble [--spec FILE] [--parts DIR]   rebuild the full text from the parts
  spec-parts.py split    [--spec FILE] [--parts DIR]   cut a full text into the parts (one-time, or to check a round trip)
  spec-parts.py check    [--spec FILE] [--parts DIR]   exit 1 if the full text is not what the parts assemble to

Section numbers are the same in the parts and in the full text. Edit the parts, then run assemble.
"""
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SPEC = os.path.join(HERE, '..', '..', 'spec', 'ix-format-spec-0.4.md')
PARTS = os.path.join(HERE, '..', '..', 'spec', 'parts')
SPLIT_CHAPTERS = {4, 5, 7}
HEAD = re.compile(r'^(#{2,3}) (\d+)([a-z]?)(?:\.(\d+)([a-z]?))?[ .]', re.M)

CHAPTER = {
    '0': 'core', '1': 'core', '2': 'core', '3': 'core', '3a': 'core', '4': 'core', '5': 'motion', '6': 'core', '6a': 'ai',
    '7': 'semantics', '8': 'core', '8a': 'core', '9': 'core', '9a': 'data', '10': 'ai', '10a': 'ai', '10b': 'interaction',
    '11': 'cuts', '11a': 'cuts', '11b': 'cuts', '11c': 'rights', '11d': 'safety', '12': 'core', '12a': 'history',
    '12b': 'provenance', '12c': 'core', '12d': 'provenance', '12e': 'history', '12f': 'accessibility',
    '13': 'core', '14': 'core', '15': 'core', '16': 'core',
}
SUB = {
    '4.5': 'page', '5.1': 'motion', '5.1a': 'motion', '5.2': 'narration', '5.3': 'narration', '5.4': 'narration',
    '5.5': 'motion', '5.6': 'motion', '5.7': 'motion', '7.1': 'semantics', '7.1a': 'semantics', '7.2': 'semantics',
    '7.3': 'semantics', '7.4': 'semantics', '7.5': 'semantics', '7.6': 'ai',
}
TITLES = {
    'core': 'Core', 'page': 'Page', 'motion': 'Motion', 'narration': 'Narration', 'semantics': 'Semantics', 'cuts': 'Cuts',
    'history': 'History', 'ai': 'AI', 'rights': 'Rights', 'safety': 'Safety', 'provenance': 'Provenance',
    'accessibility': 'Accessibility', 'interaction': 'Interaction', 'data': 'Data',
}
ORDER = ['core', 'page', 'motion', 'narration', 'semantics', 'cuts', 'history', 'ai', 'rights', 'safety', 'provenance', 'accessibility', 'interaction', 'data']


def boundaries(text):
    """(offset, sort key, label) for every numbered heading that starts a chunk."""
    out = []
    for m in HEAD.finditer(text):
        level, chap, csuf, sub, ssuf = m.group(1), int(m.group(2)), m.group(3), m.group(4), m.group(5) or ''
        if level == '###' and not (chap in SPLIT_CHAPTERS and sub is not None):
            continue
        label = f'{chap}{csuf}' + (f'.{sub}{ssuf}' if sub is not None else '')
        key = (chap, csuf, int(sub) if sub is not None else -1, ssuf)
        out.append((m.start(), key, label))
    return out


def chunks(text):
    """(preamble, [(key, label, text)]): the pieces concatenate back to the original exactly."""
    b = boundaries(text)
    if not b:
        return text, []
    pre = text[:b[0][0]]
    out = []
    for i, (off, key, label) in enumerate(b):
        end = b[i + 1][0] if i + 1 < len(b) else len(text)
        out.append((key, label, text[off:end]))
    return pre, out


def module_of(label):
    if label in SUB:
        return SUB[label]
    chap = label.split('.')[0]
    if '.' in label and chap in ('4', '5', '7'):
        return 'core' if chap == '4' else CHAPTER[chap]
    return CHAPTER[chap]


def header(mod, labels):
    secs = ', '.join('§' + l for l in labels)
    return (f"# IX module: {mod}\n\n| | |\n|---|---|\n| **Module** | `{mod}`, version 1 |\n| **Part of** | IX Open Presentation Format 0.4 (Draft) |\n"
            f"| **Needs** | the core (`core.md`) |\n| **Sections** | {secs} |\n\n"
            "> This file is part of the specification, which is written as a small core plus module documents. "
            "The full text, generated from them, is `ix-format-spec-0.4.md`. Section numbers are the same in both.\n\n")


def split(spec, parts):
    text = open(spec, encoding='utf-8', newline='').read()
    pre, ch = chunks(text)
    by = {m: [] for m in ORDER}
    for key, label, t in ch:
        by[module_of(label)].append((key, label, t))
    os.makedirs(parts, exist_ok=True)
    for m in ORDER:
        items = by[m]
        body = ''.join(t for _, _, t in items)
        head = pre if m == 'core' else header(m, [l for _, l, _ in items])
        open(os.path.join(parts, m + '.md'), 'w', encoding='utf-8', newline='').write(head + body)
    print('split into', ', '.join(f'{m} ({len(by[m])})' for m in ORDER))


def assemble_text(parts):
    pre = ''
    items = []
    for m in ORDER:
        p = os.path.join(parts, m + '.md')
        if not os.path.exists(p):
            continue
        t = open(p, encoding='utf-8', newline='').read()
        pr, ch = chunks(t)
        if m == 'core':
            pre = pr
        items.extend(ch)
    items.sort(key=lambda x: x[0])
    return pre + ''.join(t for _, _, t in items)


def main(a):
    if not a or a[0] not in ('assemble', 'split', 'check'):
        print(__doc__); return 2
    spec = a[a.index('--spec') + 1] if '--spec' in a else SPEC
    parts = a[a.index('--parts') + 1] if '--parts' in a else PARTS
    if a[0] == 'split':
        split(spec, parts); return 0
    text = assemble_text(parts)
    if a[0] == 'assemble':
        open(spec, 'w', encoding='utf-8', newline='').write(text)
        print('assembled', len(text), 'characters into', os.path.normpath(spec)); return 0
    cur = open(spec, encoding='utf-8', newline='').read()
    ok = cur == text
    print('the full text matches the parts' if ok else 'the full text differs from what the parts assemble to')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
