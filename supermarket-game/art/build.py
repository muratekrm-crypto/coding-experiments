"""Builds the solid models into public/packs.

    python art/build.py                      everything that changed
    python art/build.py goods                one group
    python art/build.py wall_shelf tin       single pieces, by name of the piece or of its file
    python art/build.py tin --previews       also a sheet of pictures per piece, into .shots/art
    python art/build.py letters              the alphabets the game writes with (art/letters.py)
    python art/build.py --shelf              Dot's shelves filled with the packages, as one picture
    python art/build.py tin small_jar --shelf    the same with these packages in every slot
    python art/build.py --list               what there is
    options: --force builds again even if nothing changed, --out FOLDER writes the sheets there,
             --tile 420 --samples 24 size and quality of the pictures

Python needs what art/requirements.txt names. A file is built again when it, a file it imports, the kit, or a table it
reads has changed. A pack is written only if its content changed, and only if every piece in it passes the checker.
"""
from __future__ import annotations

import argparse
import ast
import hashlib
import importlib.util
import json
import multiprocessing
import os
import re
import shutil
import subprocess
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

ART = Path(__file__).resolve().parent
ROOT = ART.parent
KIT = ART / "kit"
PACKS = Path(os.environ.get("SC_PACKS") or ROOT / "public" / "packs")
CACHE = Path(os.environ.get("SC_ART_CACHE") or ART / ".cache")
FOLDERS = ("furniture", "building", "goods", "produce", "bakery", "street", "props", "glasses", "post", "hands", "till")
NOT_BUILDING = {"preview.py", "scene.py", "pack.py"}          # parts of the kit that do not shape the result
SHELF = {"wall_shelf", "tin", "small_jar", "medium_box", "pillow_bag", "glass_bottle", "carton"}
WORKERS = 2


def _module(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


specs = _module(KIT / "specs.py", "kit_specs")     # without the kit around it: that would start Blender


class File:
    """One script with the pieces it registers."""

    def __init__(self, path):
        self.path = path
        self.id = path.relative_to(ART).with_suffix("").as_posix()
        self.text = path.read_text()
        self.pieces = []                           # (name, group)
        for node in ast.walk(ast.parse(self.text, str(path))):
            if isinstance(node, ast.Call) and getattr(node.func, "id", "") == "piece" and node.args:
                group = next((k.value for k in node.keywords if k.arg == "group"), None)
                if isinstance(node.args[0], ast.Constant) and isinstance(group, ast.Constant):
                    self.pieces.append((node.args[0].value, group.value))
                else:
                    raise SystemExit(f"{path}: write the name and the group of a piece as plain text, so that build.py can find it")

    @property
    def groups(self):
        return {g for _, g in self.pieces}

    def key(self, kit):
        h = hashlib.sha256(kit)
        helpers = _imports(self.path)
        text = self.text + "".join(p.read_text() for p in helpers)
        for p in [self.path, *helpers]:
            h.update(p.relative_to(ART).as_posix().encode() + b"\0" + p.read_bytes())
        for where in sorted(set(re.findall(r"""spec=["']([^"']+:[^"']+)["']""", text))):
            h.update(json.dumps([where, specs.entry(where)], sort_keys=True).encode())
        if re.search(r"\bspecs\.", text):          # reads tables by hand: any of them may matter
            for p in specs.files():
                h.update(p.read_bytes())
        return h.hexdigest()[:20]


def _imports(path, seen=None):
    """Files of ours that a script imports, directly or not. The kit is not among them."""
    seen = {} if seen is None else seen
    for node in ast.walk(ast.parse(path.read_text(), str(path))):
        names = []
        if isinstance(node, ast.Import):
            names = [a.name for a in node.names]
        elif isinstance(node, ast.ImportFrom) and node.module:
            names = [node.module] + [f"{node.module}.{a.name}" for a in node.names]
        for name in names:
            if name.split(".")[0] == "kit":
                continue
            for base in (path.parent, ART):
                p = base / (name.replace(".", "/") + ".py")
                if p.exists() and p != path and p not in seen:
                    seen[p] = True
                    _imports(p, seen)
    return sorted(seen)


def find():
    """Every script that registers a piece."""
    out = []
    for folder in FOLDERS:
        for path in sorted((ART / folder).rglob("*.py")):
            if "@piece(" in path.read_text():
                out.append(File(path))
    names = {}
    for f in out:
        for n, _ in f.pieces:
            if n in names:
                raise SystemExit(f"two pieces are called '{n}': {names[n]} and {f.id}")
            names[n] = f.id
    return out


def kit_key():
    h = hashlib.sha256()
    for p in sorted(KIT.rglob("*")):
        if p.is_file() and p.suffix in (".py", ".woff2") and p.name not in NOT_BUILDING:
            h.update(p.name.encode() + b"\0" + p.read_bytes())
    h.update(json.dumps({n: m["number"] for n, m in specs.materials().items()}, sort_keys=True).encode())
    return h.digest()


def load(path):
    """Runs a script; its pieces are then in the REGISTRY of the kit."""
    # The folder of the last script goes: furniture/counters/till.py would hide the folder `till`.
    sys.path[:] = [str(Path(path).parent), str(ART)] + [p for p in sys.path if not Path(p or ".").resolve().is_relative_to(ART)]
    from kit.piece import REGISTRY
    before = set(REGISTRY)
    _module(path, "art_" + Path(path).stem)
    return [REGISTRY[n] for n in REGISTRY if n not in before]


def make(job):
    """In a process of its own: builds the pieces of one script, checks them, and puts them into the cache."""
    path, target = job
    t = time.time()
    try:
        found = load(path)
        from kit.check import check
        from kit.export import finish
        from kit.piece import build
        blocks, about, errors = {}, {}, []
        for d in found:
            built = build(d)
            errors += check(built)
            b, meta = finish(built)
            blocks.update({f"{d.name}/{k}": v for k, v in b.items()})
            about[d.name] = {"group": d.group, "kind": d.kind, "meta": meta}
    except Exception as e:                         # a mistake in one script must not hide the results of the others
        import traceback
        line = next((f"{Path(f.filename).name}:{f.lineno}" for f in reversed(traceback.extract_tb(e.__traceback__)) if f.filename == str(path)), "")
        return path, [f"{Path(path).stem}: {line} {type(e).__name__}: {e}"], time.time() - t
    if not errors:
        target = Path(target)
        for old in target.parent.glob(target.name.rsplit("-", 1)[0] + "-*.npz"):
            old.unlink()
        part = target.with_suffix(f".{os.getpid()}.part")
        with open(part, "wb") as f:
            np.savez(f, about=np.frombuffer(json.dumps(about).encode(), np.uint8), **blocks)
        part.replace(target)
    return path, errors, time.time() - t


def cached(path):
    with np.load(path) as z:
        about = json.loads(z["about"].tobytes())
        return {n: (a, {k.split("/")[1]: z[k] for k in z.files if k.startswith(n + "/")}) for n, a in about.items()}


def write(group, pieces):
    """Writes a pack if its content differs from what lies there. Returns a line for the report."""
    pack = _module(KIT / "pack.py", "kit_pack")
    export = _module(KIT / "export.py", "kit_export")
    kinds = {a["kind"] for a, _ in pieces.values()}
    if len(kinds) > 1:
        raise SystemExit(f"group '{group}' mixes kinds: {', '.join(sorted(kinds))}")
    blocks, meta = export.gather({n: (b, a["meta"]) for n, (a, b) in pieces.items()})
    path = PACKS / f"{group}.wasm"
    if path.exists():
        try:
            old = pack.read_pack(path)
            same = old.meta == json.loads(json.dumps(meta)) and (old.kind, old.name) == (next(iter(kinds)), group) and set(old.blocks) == set(blocks) \
                and all(old.blocks[k].dtype == blocks[k].dtype and np.array_equal(old.blocks[k], blocks[k]) for k in blocks)
        except Exception:                          # damaged or of another version: write it anew
            same = False
        if same:
            return None
    PACKS.mkdir(parents=True, exist_ok=True)
    size = pack.write_pack(path, next(iter(kinds)), group, blocks, meta)
    return f"{path.name}: {len(pieces)} pieces, {len(blocks['index']) // 3} triangles, {size / 1024:.0f} KB"


def previews(files, names, o):
    """Pictures of pieces, or of a filled shelf. Cycles draws them, so this runs in one of the render slots of the machine."""
    folder, tile, samples = o.out, o.tile, o.samples
    slot = ROOT / "tools" / "slot.mjs"
    if not os.environ.get("SC_SLOT") and slot.exists() and shutil.which("node"):
        code = subprocess.run(["node", str(slot), "--", sys.executable, str(ART / "build.py"), *names, "--pictures-only", "--out", str(folder),
                               "--tile", str(tile), "--samples", str(samples), *(["--shelf"] if o.shelf else [])]).returncode
        if code:
            raise SystemExit(code)
        return
    from kit import preview
    from kit.piece import build
    folder.mkdir(parents=True, exist_ok=True)
    if o.shelf:
        from kit.scene import rows_for, shelf_picture
        built = {d.name: build(d) for f in find() if f.path.stem in SHELF or f in files for d in load(f.path)}
        chosen = [n for f in files for n, g in f.pieces if names and not n.startswith("carton")]
        print(f"picture {shelf_picture(built, folder / 'shelf.png', rows_for(chosen) if chosen else None, samples=samples)}")
        return
    for f in files:
        for d in load(f.path):
            if not names or d.name in names or f.path.stem in names or d.group in names:
                preview.sheet(build(d), folder / f"{d.name}.png", tile=tile, samples=samples)
                print(f"picture {folder / (d.name + '.png')}", flush=True)


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("names", nargs="*")
    a.add_argument("--force", action="store_true")
    a.add_argument("--list", action="store_true")
    a.add_argument("--previews", action="store_true")
    a.add_argument("--shelf", action="store_true")
    a.add_argument("--pictures-only", action="store_true", help=argparse.SUPPRESS)
    a.add_argument("--out", type=Path, default=ROOT / ".shots" / "art")
    a.add_argument("--tile", type=int, default=420)
    a.add_argument("--samples", type=int, default=24)
    o = a.parse_args()
    t = time.time()
    files = find()
    if o.list:
        for f in files:
            for n, g in f.pieces:
                print(f"{g:12} {n:24} art/{f.id}.py")
        return 0
    letters = ART / "letters.py"
    if letters.is_file() and not o.pictures_only and (not o.names or "letters" in o.names):
        CACHE.mkdir(parents=True, exist_ok=True)
        PACKS.mkdir(parents=True, exist_ok=True)
        before = list(sys.path)
        sys.path.insert(0, str(ART))
        print(_module(letters, "art_letters").build(PACKS, CACHE, o.force))
        # Blender puts the folder of its own scripts in front. The workers begin with our path, and would take it for Blender.
        sys.path[:] = before
        o.names = [n for n in o.names if n != "letters"] if o.names else o.names
        if not o.names and "letters" in sys.argv:
            return 0
    known = {x for f in files for x in ({f.path.stem} | f.groups | {n for n, _ in f.pieces})}
    for n in o.names:
        if n not in known:
            raise SystemExit(f"there is no piece or group '{n}'; see --list")

    def wanted(f):
        return not o.names or f.path.stem in o.names or any(n in o.names or g in o.names for n, g in f.pieces)
    if o.pictures_only:
        previews([f for f in files if wanted(f)], o.names, o)
        return 0

    groups = {g for f in files if wanted(f) for n, g in f.pieces if not o.names or f.path.stem in o.names or n in o.names or g in o.names}
    needed = [f for f in files if f.groups & groups]
    kit = kit_key()
    CACHE.mkdir(parents=True, exist_ok=True)
    place = {f.path: CACHE / f"{f.id.replace('/', '.')}-{f.key(kit)}.npz" for f in needed}
    stale = [f for f in needed if not place[f.path].exists() or (o.force and wanted(f))]
    failed = {}
    if stale:
        jobs = sorted(((f.path, place[f.path]) for f in stale), key=lambda j: -j[0].stat().st_size)
        with ProcessPoolExecutor(min(WORKERS, len(jobs)), mp_context=multiprocessing.get_context("spawn")) as pool:
            for path, errors, took in pool.map(make, jobs):
                print(f"{'FAILED' if errors else 'built '} {Path(path).stem:20} {took:5.1f} s")
                for e in errors:
                    print("   ", e)
                if errors:
                    failed[path] = errors
    for g in sorted(groups):
        bad = [f.path.stem for f in needed if g in f.groups and f.path in failed]
        if bad:
            print(f"{g}.wasm stays as it was: {', '.join(bad)} failed")
            continue
        pieces = {}
        for f in needed:
            if g in f.groups:
                pieces.update({n: x for n, x in cached(place[f.path]).items() if x[0]["group"] == g})
        line = write(g, pieces)
        print(line or f"{g}.wasm: nothing changed")
    print(f"{len(stale)} of {len(needed)} files built, {time.time() - t:.1f} s")
    if o.previews or o.shelf:
        previews([f for f in files if wanted(f)], o.names, o)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
