"""One picture for all pieces of the slice: Dot's wall shelves, filled in blocks, seen by somebody standing in the shop.

    python art/build.py --shelf [packages]      their labels are the test prints of preview.py
"""
from __future__ import annotations

import math

from . import specs
from .preview import SAMPLES, Stage, sample_label

# what stands in a slot: package, print, inks of its colour slots
GOODS = [
    ("glass_bottle", "oil", {1: "moss", 2: "ink"}), ("glass_bottle", "vinegar", {1: "plum", 2: "brass"}),
    ("medium_box", "biscuits", {}), ("medium_box", "crackers", {}),
    ("small_jar", "jam", {1: "plum", 2: "mustard"}), ("small_jar", "marmalade", {1: "apricot", 2: "teal"}),
    ("tin", "peas", {}), ("tin", "tomatoes", {}),
    ("pillow_bag", "crisps", {}), ("pillow_bag", "pretzels", {}),
    ("tin", "corn", {}), ("small_jar", "jam", {1: "berry", 2: "milk"}),
]
GAP, AIR = 0.004, 0.01                    # as in src/shared/packing.ts, which decides in the game


def places(slot_w, board, e):
    """Columns, rows and layers of a package in a slot; the same rules as `pack` in src/shared/packing.ts."""
    lean = math.radians(e.get("lean", 0))
    thick, high = e["d"] * math.cos(lean), e["h"] * math.cos(lean) + e["d"] * math.sin(lean)
    step = (e["d"] + GAP + e.get("apart", 0)) / math.cos(lean)
    columns = 1 + math.floor((slot_w - e["w"]) / (e["w"] + GAP) + 1e-6)
    rows = 1 + math.floor((board["d"] - thick - e["h"] * math.sin(lean)) / step + 1e-6)
    layers = min(e["stack"], math.floor((board["h"] - AIR) / high + 1e-6))
    for row in range(rows):
        for c in range(columns):
            for layer in range(layers):
                yield row, c, layer, ((c + 0.5) / columns - 0.5) * slot_w, layer * e["h"] + e["d"] / 2 * math.sin(lean), thick / 2 + row * step


def fill(stage, shelf, built, at=(0, 0, 0), first=0, goods=GOODS):
    """Fills the levels of a shelf that faces the viewer, from the top, left to right."""
    k = first
    data = {}
    stage.neighbours = 0.30
    for level in sorted(shelf.d.spec["levels"], key=lambda l: -l["y"]):
        width = level["w"] / level["slots"]
        for s in range(level["slots"]):
            name, label, tints = goods[k % len(goods)]
            k += 1
            b, e = built[name], specs.entry(f"packages:{name}")
            x0 = -level["w"] / 2 + (s + 0.5) * width
            for row, c, layer, x, y, z in places(width, level, e):
                if row == 0 and (k * 7 + c * 5 + layer * 3) % 23 == 0:
                    continue                                    # somebody has just bought one
                lod = 0 if row < 2 else 1
                key = (name, label, k, lod)
                if key not in data:
                    data[key] = stage.data(b.lods[lod], sample_label(label, e), tints)
                o = stage.add(None, data=data[key])
                wobble = math.sin(k * 12.9 + c * 78.2 + row * 37.7 + layer * 11.3)
                o.location = (at[0] + x0 + x, at[1] - level["front"] + z + 0.002 * wobble, at[2] + level["y"] + y)
                o.rotation_euler = (-math.radians(e.get("lean", 0)), 0, math.radians(1.6 * wobble))
    stage.neighbours = 0.0
    return k


def shelf_picture(built, path, goods=None, size=(1280, 720), samples=48):
    """built: name -> finished piece. goods: rows like GOODS, or None for the slice."""
    goods = goods or GOODS
    wall = built["wall_shelf"]
    d = wall.d.size[2]
    st = Stage(wall=d / 2 + 0.002, samples=samples, sun=(-50, 21), power=5.2, ambient=0.66, soft=0.5)
    st.window((-4.75, -2.66), (0.9, 3.30), -3.0, 3, 3, 0.09)
    inks = [{1: "mint", 2: "pine"}, {1: "mint", 2: "pine"}, {1: "milk", 2: "oak"}]
    k = 0
    for x, tint in zip((-1.0, 0.0, 1.0), inks):
        st.add_built(wall, 0, (x, 0, 0), tints=tint)
        k = fill(st, wall, built, (x, 0, 0), k, goods)
    if "carton" in built:
        st.neighbours = 0.25
        open_ = dict(flap_front=222, flap_back=214, flap_left=206, flap_right=219)
        at = (-0.42, -0.72, 0)
        st.add_built(built["carton"], 0, at, 22, sample_label("print"), {1: "paper"}, open_)
        e = specs.entry("packages:tin")
        me = st.data(built["tin"].lods[0], sample_label("peas", e), {})
        a = math.radians(22)
        for c in range(4):
            for r in range(3):
                if (c, r) in ((3, 0), (2, 0)):
                    continue
                x, y = (c - 1.5) * (e["w"] + 0.006), (r - 1) * (e["d"] + 0.002)
                o = st.add(None, data=me)
                o.location = (at[0] + x * math.cos(a) - y * math.sin(a), at[1] + x * math.sin(a) + y * math.cos(a), 0.006 + e["h"])
                o.rotation_euler = (0, 0, a + 0.05 * math.sin(c * 5 + r * 3))
        st.neighbours = 0.0
    im = st.shot((0.45, -2.9, 1.62), (0.02, 0.1, 1.00), size, 46, samples)
    im.save(path)
    return path


def rows_for(names):
    """For `--shelf tin small_jar`: these packages with every test print, block beside block."""
    prints = [n for n in SAMPLES if n != "print"]
    inks = ["tomato", "mustard", "teal", "plum", "leaf", "sea", "apricot"]
    return [(names[k % len(names)], prints[k % len(prints)], {1: inks[k % 7], 2: inks[(k * 3 + 2) % 7]}) for k in range(max(len(names), 11))]
