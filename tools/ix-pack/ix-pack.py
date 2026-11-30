#!/usr/bin/env python3
"""ix-pack: pack, unpack and check IX deck packages (.ixd), spec 0.4 section 2.3.

  ix-pack.py pack   DECK_FOLDER [-o OUT.ixd] [--clean] [--no-ai]
  ix-pack.py unpack PACKAGE     [-o FOLDER]
  ix-pack.py check  PACKAGE
  ix-pack.py keygen KEYFILE [--name NAME]          make a signing key (needs Node.js and ix-sign.js)
  ix-pack.py sign   DECK --key KEYFILE [--name N]  sign a deck, folder or package (optional, never blocking)
  ix-pack.py verify DECK                           signed, modified, invalid or unsigned
  ix-pack.py pack ... --sign KEYFILE [--name N]    pack and sign in one step

pack     Zips a deck folder deterministically: `mimetype` first and stored, then every file sorted by
         path, forward slashes, UTF-8 names, a fixed 1980-01-01 timestamp, already-compressed media
         stored. The same folder always gives the same bytes. `exports/` and dot-files are never
         packaged. `--clean` also leaves out `history/` (Export clean copy, spec 12a); `--no-ai`
         leaves out `ai/` (spec 10a).
unpack   Extracts read-only content into a new folder, refusing absolute paths, `..`, drive letters,
         backslashes, and anything over the reader limits (100,000 entries, 4 GiB, 200:1 per entry).
check    Structural check of a package (mimetype, order, paths, case collisions, limits). Run
         ix-validate for full conformance.

Reads both .ixd and the older .ix packages. Exit 1 when check finds a problem.
"""
import sys, os, zipfile, argparse

MIME = "application/vnd.impressionx+zip"
STAMP = (1980, 1, 1, 0, 0, 0)
MAX_ENTRIES = 100000
MAX_BYTES = 4 * 1024 ** 3
MAX_RATIO = 200
STORED_EXT = {".mp4", ".webm", ".mov", ".mp3", ".m4a", ".ogg", ".aac", ".jpg", ".jpeg", ".png", ".webp", ".avif", ".woff2", ".zip", ".gz"}


def unsafe(name):
    return (name.startswith("/") or "\\" in name or ".." in name.split("/") or
            (len(name) > 1 and name[1] == ":" and name[0].isalpha()))


def pack(folder, out, clean, no_ai):
    folder = os.path.abspath(folder)
    if not os.path.isdir(folder):
        sys.exit("not a folder: " + folder)
    files = []
    for root, dirs, names in os.walk(folder):
        rel_root = os.path.relpath(root, folder).replace(os.sep, "/")
        top = "" if rel_root == "." else rel_root.split("/")[0]
        dirs[:] = sorted(d for d in dirs if not d.startswith(".") and d not in ("node_modules", "exports")
                         and not (clean and d == "history" and rel_root == ".")
                         and not (no_ai and d == "ai" and rel_root == "."))
        for n in sorted(names):
            if n.startswith(".") or (rel_root == "." and n == "mimetype"):
                continue
            rel = n if rel_root == "." else rel_root + "/" + n
            files.append(rel)
    files.sort()
    lower = {}
    for f in files:
        k = f.lower()
        if k in lower:
            print('warning: names differ only by letter case: "%s" and "%s" (spec 2.4); they collide on Windows and macOS' % (f, lower[k]), file=sys.stderr)
        lower[k] = f
    if out is None:
        out = os.path.join(os.path.dirname(folder), os.path.basename(folder) + ".ixd")
    tmp = out + ".tmp"
    with zipfile.ZipFile(tmp, "w") as z:
        zi = zipfile.ZipInfo("mimetype", STAMP)
        zi.compress_type = zipfile.ZIP_STORED
        zi.external_attr = 0o644 << 16
        z.writestr(zi, MIME)
        for f in files:
            zi = zipfile.ZipInfo(f, STAMP)
            zi.external_attr = 0o644 << 16
            zi.compress_type = zipfile.ZIP_STORED if os.path.splitext(f)[1].lower() in STORED_EXT else zipfile.ZIP_DEFLATED
            with open(os.path.join(folder, *f.split("/")), "rb") as fh:
                z.writestr(zi, fh.read())
    os.replace(tmp, out)
    print("packed %d file(s) -> %s" % (len(files) + 1, out))
    return out


def check(pkg, quiet=False):
    problems = []
    warnings = []
    z = zipfile.ZipFile(pkg)
    infos = z.infolist()
    if len(infos) > MAX_ENTRIES:
        problems.append("more than %d entries" % MAX_ENTRIES)
    if not infos or infos[0].filename != "mimetype":
        problems.append("mimetype is not the first entry")
    else:
        if infos[0].compress_type != zipfile.ZIP_STORED:
            problems.append("mimetype is not stored uncompressed")
        if z.read("mimetype").decode("utf-8", "replace").strip() != MIME:
            problems.append("mimetype is not " + MIME)
    total = 0
    lower = {}
    for i in infos:
        n = i.filename
        if n.endswith("/"):
            continue
        if unsafe(n):
            problems.append("unsafe path: " + n)
        total += i.file_size
        if i.compress_size and i.file_size / max(i.compress_size, 1) > MAX_RATIO:
            problems.append("compression ratio over %d:1: %s" % (MAX_RATIO, n))
        k = n.lower()
        if k in lower and lower[k] != n:
            warnings.append('names differ only by case: "%s" and "%s"' % (n, lower[k]))
        lower[k] = n
        if n.split("/")[0] == "exports":
            warnings.append("exports/ is not normally packaged: " + n)
    if total > MAX_BYTES:
        problems.append("more than 4 GiB unpacked")
    if not quiet:
        print(("OK " if not problems else "PROBLEMS ") + pkg)
        for p in problems:
            print("  - " + p)
        for w in warnings:
            print("  ~ warning: " + w)
    check.warnings = warnings
    return problems


def unpack(pkg, out):
    problems = [p for p in check(pkg, quiet=True) if not p.startswith("mimetype")]
    names = {}
    for i in zipfile.ZipFile(pkg).infolist():
        k = i.filename.lower()
        if k in names and names[k] != i.filename:
            problems.append('names differ only by case, so one would overwrite the other here: "%s" and "%s"' % (i.filename, names[k]))
        names[k] = i.filename
        # A colon inside a name is legal in a zip but, on Windows, a name like "a.txt:stream" writes an NTFS
        # alternate data stream. Refused at unpack time only; the spec does not restrict authors' file names.
        if any(":" in seg for seg in i.filename.split("/")):
            problems.append('name contains ":" and cannot be unpacked safely on Windows: ' + i.filename)
        if any(seg in ("", ".") for seg in i.filename.rstrip("/").split("/")):
            problems.append("name has an empty or . segment: " + i.filename)
    if problems:
        sys.exit("refusing to unpack:\n  - " + "\n  - ".join(problems))
    if out is None:
        base = os.path.splitext(os.path.basename(pkg))[0]
        out = os.path.join(os.path.dirname(os.path.abspath(pkg)), base)
    if os.path.exists(out) and os.listdir(out):
        sys.exit("target folder is not empty: " + out)
    os.makedirs(out, exist_ok=True)
    root = os.path.realpath(out)
    z = zipfile.ZipFile(pkg)
    n = 0
    for i in z.infolist():
        if i.filename.endswith("/") or i.filename == "mimetype":
            continue
        dest = os.path.realpath(os.path.join(root, *i.filename.split("/")))
        if os.path.commonpath([root, dest]) != root:  # belt and braces on top of unsafe(): never write outside the target
            sys.exit("refusing to unpack: entry escapes the target folder: " + i.filename)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, "wb") as fh:
            fh.write(z.read(i))
        n += 1
    print("unpacked %d file(s) -> %s" % (n, out))


def find_ix_sign(explicit=None):
    here = os.path.dirname(os.path.abspath(__file__))
    cands = [explicit, os.environ.get("IX_SIGN"),
             os.path.join(here, "..", "ix-validate", "ix-sign.js"),                       # ix-spec repository layout
             os.path.join(here, "ix-validate", "ix-sign.js"),                              # specification bundle layout
             os.path.join(here, "..", "..", "src", "shared", "ixValidate", "ix-sign.js")]  # ImpressDeck checkout
    for c in cands:
        if c and os.path.exists(c):
            return os.path.abspath(c)
    sys.exit("ix-sign.js not found. Pass --ix-sign PATH or set IX_SIGN. Signing needs Node.js and tools/ix-validate/ix-sign.js.")


def run_sign(args, explicit=None):
    import subprocess
    node = shutil_which("node")
    if not node:
        sys.exit("Node.js is needed for signing (ix-sign.js). Install Node.js 18 or later.")
    r = subprocess.run([node, find_ix_sign(explicit)] + args)
    return r.returncode


def shutil_which(name):
    import shutil
    return shutil.which(name)


def main():
    ap = argparse.ArgumentParser(prog="ix-pack", description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("pack"); p.add_argument("folder"); p.add_argument("-o", "--out"); p.add_argument("--clean", action="store_true"); p.add_argument("--no-ai", action="store_true"); p.add_argument("--sign"); p.add_argument("--name"); p.add_argument("--ix-sign")
    kg = sub.add_parser("keygen"); kg.add_argument("keyfile"); kg.add_argument("--name"); kg.add_argument("--ix-sign")
    sg = sub.add_parser("sign"); sg.add_argument("deck"); sg.add_argument("--key", required=True); sg.add_argument("--name"); sg.add_argument("--out"); sg.add_argument("--ix-sign")
    vf = sub.add_parser("verify"); vf.add_argument("deck"); vf.add_argument("--json", action="store_true"); vf.add_argument("--ix-sign")
    u = sub.add_parser("unpack"); u.add_argument("package"); u.add_argument("-o", "--out")
    c = sub.add_parser("check"); c.add_argument("package")
    a = ap.parse_args()
    if a.cmd == "keygen":
        sys.exit(run_sign(["keygen", a.keyfile] + (["--name", a.name] if a.name else []), a.ix_sign))
    elif a.cmd == "sign":
        sys.exit(run_sign(["sign", a.deck, "--key", a.key] + (["--name", a.name] if a.name else []) + (["--out", a.out] if a.out else []), a.ix_sign))
    elif a.cmd == "verify":
        sys.exit(run_sign(["verify", a.deck] + (["--json"] if a.json else []), a.ix_sign))
    elif a.cmd == "pack":
        out = pack(a.folder, a.out, a.clean, a.no_ai)
        if a.sign:
            sys.exit(run_sign(["sign", out, "--key", a.sign] + (["--name", a.name] if a.name else []), a.ix_sign))
    elif a.cmd == "unpack":
        unpack(a.package, a.out)
    else:
        sys.exit(1 if check(a.package) else 0)


if __name__ == "__main__":
    main()
