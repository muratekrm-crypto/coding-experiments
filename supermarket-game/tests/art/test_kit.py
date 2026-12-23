"""Tests of the art kit, run by kit.test.mjs (or alone: python tests/art/test_kit.py)."""
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
ART = HERE.parents[1] / "art"
sys.path[:0] = [str(ART), str(HERE)]

import numpy as np  # noqa: E402

import gallery  # noqa: E402,F401
from kit import *  # noqa: E402,F403
from kit import export, specs  # noqa: E402
from kit.check import check  # noqa: E402
from kit.mesh import face_normals  # noqa: E402
from kit.piece import REGISTRY, build  # noqa: E402

SIZE = (0.4, 0.4, 0.4)
GALLERY = build(REGISTRY["gallery"])


def crate():
    """A sound piece: every planted mistake starts from it."""
    return block(0.4, 0.4, 0.4, "wood_oak", bevel=0.01, touch=True)


def finds(fn, **options):
    """Builds a piece that is not in the game and returns the messages of the checker."""
    options = {"size": SIZE, "tris": (400, 100), **options}
    piece("planted", group="test", **options)(fn)
    return check(build(REGISTRY.pop("planted")))


class PlantedMistakes(unittest.TestCase):
    def assertFinds(self, text, fn, **options):
        found = finds(fn, **options)
        self.assertTrue(any(text in m for m in found), f"expected '{text}', got {found or 'nothing'}")

    def test_a_sound_piece_passes(self):
        self.assertEqual(finds(lambda p: p.add(crate())), [])

    def test_too_many_triangles_names_the_worst_part(self):
        self.assertFinds("400 allowed; the largest parts:", lambda p: p.add(crate(), tube(helix(0.1, 0.3, 4, 12, (0, 0, 0.05)), 0.01, 8, name="coil")))

    def test_wrong_size(self):
        self.assertFinds("width is 400 mm, the spec says 420 mm", lambda p: p.add(crate()), size=(0.42, 0.4, 0.4))

    def test_wrong_origin(self):
        self.assertFinds("origin: the middle is 50 mm off in x", lambda p: p.add(crate().at(0.05, 0, 0)))
        self.assertFinds("above the floor", lambda p: p.add(crate().at(0, 0, 0.02)))

    def test_part_under_the_floor(self):
        self.assertFinds("under the floor: peg by 30.0 mm", lambda p: p.add(crate(), block(0.02, 0.02, (-0.03, 0.02), "steel", name="peg")))

    def test_unknown_material(self):
        with self.assertRaisesRegex(KeyError, "unknown material 'wood_oka'; did you mean wood_oak"):
            finds(lambda p: p.add(block(0.4, 0.4, 0.4, "wood_oka")))

    def test_inside_out(self):
        self.assertFinds("inside out", lambda p: p.add(crate().flip()))

    def test_one_face_turned_round(self):
        def fn(p):
            q = crate()
            q.f[0].i.reverse()
            q.f[0].uv.reverse()
            p.add(q)
        self.assertFinds("look to opposite sides", fn)

    def test_missing_normals(self):
        def fn(p):
            q = crate()
            q.f[0].n = [(0.0, 0.0, 0.0)] * len(q.f[0].i)
            p.add(q)
        self.assertFinds("missing normals", fn)

    def test_normals_against_their_face(self):
        def fn(p):
            q = crate()
            n = face_normals(q)[0][0]
            q.f[0].n = [tuple(-c for c in n)] * len(q.f[0].i)
            p.add(q)
        self.assertFinds("normals point the wrong way", fn)

    def test_open_edge(self):
        def fn(p):
            q = crate()
            q.f = [f for f in q.f if f.tag != "top"]
            p.add(q)
        self.assertFinds("12 open edges, the first near", fn)

    def test_a_face_left_out_must_be_covered(self):
        self.assertFinds("can be seen near (0, -200, 200) mm", lambda p: p.add(block(0.4, 0.4, 0.4, "wood_oak", hide="front")))
        self.assertEqual(finds(lambda p: p.add(block(0.4, 0.4, 0.4, "wood_oak", hide="bottom"))), [])

    def test_triangle_without_area(self):
        def fn(p):
            q = crate()
            q.sheet = True
            q.face([(0.1, 0.1, 0.4), (0.15, 0.1, 0.4), (0.2, 0.1, 0.4)], [(0, 0)] * 3, "wood_oak")
            q.f[-1].n = [(0.0, 0.0, 1.0)] * 3
            p.add(q)
        self.assertFinds("without area", fn)

    def test_label_missing_mirrored_headlong_or_behind(self):
        def box(turn=0, **uv):
            return lambda p: p.add(label_flat(crate(), "front", (-0.2, 0.2), (0, 0.4), tag="front", **uv).turn("z", turn))
        self.assertEqual(finds(box(), label=True), [])
        self.assertFinds("no label area", lambda p: p.add(crate()), label=True)
        self.assertFinds("mirrored", box(u=(1, 0)), label=True)
        self.assertFinds("stands on its head", box(u=(1, 0), v=(1, 0)), label=True)
        self.assertFinds("does not look to the front", box(turn=90), label=True)
        self.assertFinds("belong between 0 and 1", box(u=(0, 2)), label=True)

    def test_far_version_with_another_outline(self):
        self.assertFinds("its outline from", lambda p: p.add(block(0.4, 0.4, 0.4 if p.near else (0, 0.3), "wood_oak", bevel=0.01)))

    def test_colour_slots_of_the_table(self):
        table = {"w": 0.4, "h": 0.4, "d": 0.4, "colours": [{"part": "body"}, {"part": "lid"}]}
        piece("planted", group="test", size=SIZE, tris=(400, 100))(lambda p: p.add(crate(), slot=1))
        d = REGISTRY.pop("planted")
        d.spec = table
        messages = check(build(d))
        self.assertIn("planted: colour slot 2 (lid) is named but on no part", messages)
        self.assertIn("planted: the colour slots are called nothing, the table says body, lid", messages)
        self.assertFinds("colour slot 1 is used but has no name", lambda p: p.add(crate(), slot=1))

    def test_something_in_the_space_for_goods(self):
        table = {"w": 0.4, "h": 0.4, "d": 0.4, "levels": [{"side": 0, "y": 0.1, "h": 0.2, "w": 0.3, "d": 0.3, "front": 0.2}]}

        def messages(extra):
            def fn(p):
                p.add(block(0.4, 0.4, 0.1, "wood_oak", bevel=0.01), block(0.4, 0.4, (0.3, 0.4), "wood_oak", bevel=0.01), extra)
            piece("planted", group="test", size=SIZE, tris=(400, 100))(fn)
            d = REGISTRY.pop("planted")
            d.spec = table
            return check(build(d))
        back = block(0.4, (0.1, 0.2), (0.1, 0.3), "wood_oak", hide="top bottom")
        self.assertEqual(messages(back), [])
        self.assertIn("something stands in the space for goods", messages(back.at(0, -0.1, 0))[0])

    def test_moving_part_with_a_wrong_pivot(self):
        def fn(p):
            p.add(crate())
            p.moving("lid", (3, 0, 0)).add(block(0.1, 0.1, (0.1, 0.2), "steel"))
        self.assertFinds("turns about a point outside the piece", fn)


class Labels(unittest.TestCase):
    """How the picture lies on a package: LabelArea in src/data/types.ts."""

    def lay(self, name, part):
        """u at a point of the surface, from the printed part."""
        q = label_area(part, specs.entry(f"packages:{name}"))

        def u(x, y):
            got = [f.uv[k][0] for f in q.f for k, i in enumerate(f.i) if math.dist(q.v[i][:2], (x, y)) < 1e-6]
            return sorted({round(c, 3) for c in got})
        return u

    def test_panels_show_front_and_right_side_and_repeat_them(self):
        e = specs.entry("packages:medium_box")
        x, y, edge = e["w"] / 2, e["d"] / 2, round(e["w"] / (e["w"] + e["d"]), 3)
        u = self.lay("medium_box", block(e["w"], e["d"], e["h"], "label_paper").only("front", "right", "back", "left"))
        self.assertEqual(u(-x, -y), [0, 1])                        # front begins, left side ends
        self.assertEqual(u(x, -y), [edge])                         # the front runs into the right side
        self.assertEqual(u(x, y), [0, 1])
        self.assertEqual(u(-x, y), [edge])

    def test_wrap_has_its_middle_in_front(self):
        e = specs.entry("packages:tin")
        r = e["w"] / 2
        u = self.lay("tin", lathe([(r, 0.02), (r, 0.1)], 16, "label_paper"))
        self.assertEqual(u(0, -r), [0.5])
        self.assertEqual(u(r, 0), [round(0.5 + math.pi * r / 2 / e["label"]["around"], 3)])

    def test_face_is_repeated_behind(self):
        e = specs.entry("packages:pillow_bag")
        x = e["label"]["around"] / 2
        u = self.lay("pillow_bag", block(2 * x, 0.02, 0.3, "label_paper").only("front", "back"))
        self.assertEqual((u(-x, -0.01), u(x, -0.01), u(-x, 0.01), u(x, 0.01)), ([0], [1], [1], [0]))

    def test_a_label_in_the_wrong_size_or_place(self):
        e = specs.entry("packages:medium_box")
        s = {"size": (e["w"], e["h"], e["d"]), "label": True}

        def messages(**uv):
            def fn(p):
                b = block(e["w"], e["d"], e["h"], "label_paper", bevel=0.002)
                p.add(label_flat(b, "front", (-e["w"] / 2, e["w"] / 2), (0, e["h"]), tag="front", **uv))
            piece("planted", group="test", tris=(400, 100), **s)(fn)
            d = REGISTRY.pop("planted")
            d.spec = e
            return " ".join(check(build(d)))
        self.assertEqual(messages(u=(0, 0.682)), "")
        self.assertIn("the picture lies over 150 x 210 mm, packages.json says 220 x 210 mm", messages())
        self.assertIn("mm off the middle of the package", messages(u=(0.2, 0.882)))


class Blocks(unittest.TestCase):
    """The gallery holds every building block, near and far."""

    def test_lettering_after_a_preview_has_emptied_blender(self):
        import bpy
        self.assertTrue(letters("ONE", 0, 0, 0, 0.1, "enamel_ink").f)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.assertTrue(letters("TWO", 0, 0, 0, 0.1, "enamel_ink").f)

    def test_every_block_is_sound(self):
        self.assertEqual(check(GALLERY), [])

    def test_shade_lies_where_things_touch(self):
        piece("planted", group="test", size=(1, 0.5, 1), tris=(2000, 200))(lambda p: p.add(
            block(1, 1, 0.04, "wood_oak", bevel=0.005), block(0.3, 0.3, (0.04, 0.5), "wood_oak", bevel=0.005)))
        m = build(REGISTRY.pop("planted")).lods[0]
        up = (m.n[:, 2] > 0.9) & (np.abs(m.p[:, 2] - 0.04) < 1e-4)
        near_ = np.maximum(np.abs(m.p[:, 0]), np.abs(m.p[:, 1])) < 0.2
        self.assertLess(m.o[up & near_].min(), 0.75)
        self.assertGreater(m.o[up & ~near_].max(), 0.95)

    def test_a_dent_turns_the_normals(self):
        t = lathe([(0.05, 0), (0.05, 0.05), (0.05, 0.1)], 16, "tin")
        q = dent(t, (0, -0.05, 0.05), 0.04, 0.01, (0, 1, 0))
        self.assertNotEqual([f.n for f in t.f], [f.n for f in q.f])

    def test_wood_grain_runs_along_a_board(self):
        for q, axis in ((board(2.0, 0.3, 0.03, "wood_oak"), 0), (board(2.0, 0.3, 0.03, "wood_oak", axis="y"), 1)):
            top = max((f for f in q.f if f.tag == "top"), key=lambda f: len(f.i))
            along = [abs(b[0] - a[0]) for a, b in zip(top.uv, top.uv[1:])]
            place = [abs(q.v[b][axis] - q.v[a][axis]) for a, b in zip(top.i, top.i[1:])]
            np.testing.assert_allclose(along, place, atol=1e-6)


class Export(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.blocks, cls.meta = export.finish(GALLERY)

    def test_layout(self):
        b, m = self.blocks, self.meta
        self.assertEqual({k: v.dtype.name for k, v in b.items()}, {"position": "float32", "normal": "int16", "uv": "float32", "mat": "uint8", "index": "uint16"})
        n = len(b["position"]) // 3
        self.assertEqual([len(b[k]) for k in ("normal", "uv", "mat")], [4 * n, 2 * n, 4 * n])
        lods = m["lods"] + m["moving"]["drawer"]["lods"]
        self.assertEqual(sum(q["v"][1] for q in lods), n)
        self.assertEqual(sum(q["i"][1] for q in lods), len(b["index"]))
        for q in lods:
            i = b["index"][q["i"][0]:sum(q["i"])]
            self.assertEqual((i.min(), i.max()), (0, q["v"][1] - 1))

    def test_front_is_plus_z_and_up_is_y(self):
        lo, hi = self.meta["bounds"]
        np.testing.assert_allclose((lo[1], hi[1]), (0, 1.5), atol=0.002)
        self.assertGreater(hi[2], 0.34)                              # the counter reaches to the front
        d = self.meta["moving"]["drawer"]
        self.assertEqual((d["kind"], d["axis"]), ("slide", [0.0, 0.0, 1.0]))
        self.assertEqual(self.meta["sockets"]["lamp"], {"at": [0.0, 1.45, -0.32], "heading": 0.0, "pitch": 0.0})

    def test_triangles_and_normals_look_the_same_way(self):
        q = self.meta["lods"][0]
        p = self.blocks["position"].reshape(-1, 3)[q["v"][0]:sum(q["v"])]
        n = self.blocks["normal"].reshape(-1, 4)[q["v"][0]:sum(q["v"])]
        t = self.blocks["index"][q["i"][0]:sum(q["i"])].reshape(-1, 3)
        g = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        self.assertGreater((np.einsum("ij,ij->i", g, n[t].sum(1)[:, :3].astype(float)) > 0).mean(), 0.999)
        self.assertGreaterEqual(n[:, 3].min(), 0)

    def test_gather_moves_the_ranges(self):
        b, m = export.gather({"b": (self.blocks, self.meta), "a": (self.blocks, self.meta)})
        n = len(self.blocks["position"]) // 3
        self.assertEqual(m["meshes"]["b"]["lods"][0]["v"][0], n)
        self.assertEqual(m["meshes"]["b"]["moving"]["drawer"]["lods"][0]["i"][0], len(self.blocks["index"]) + self.meta["moving"]["drawer"]["lods"][0]["i"][0])
        np.testing.assert_array_equal(b["position"][3 * n:], self.blocks["position"])


class Build(unittest.TestCase):
    """art/build.py on a copy of the packages, with packs and cache of its own."""

    def test_builds_only_what_changed(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get("SC_TMP")) as folder:
            art = Path(folder) / "art"
            shutil.copytree(ART / "kit", art / "kit", ignore=shutil.ignore_patterns("__pycache__"))
            shutil.copytree(ART / "goods", art / "goods", ignore=shutil.ignore_patterns("__pycache__"))
            shutil.copy(ART / "build.py", art)
            env = dict(os.environ, SC_SPECS=str(specs.SPECS), SC_PACKS=str(Path(folder) / "packs"), SC_ART_CACHE=str(Path(folder) / "cache"))

            def run(*args):
                r = subprocess.run([sys.executable, str(art / "build.py"), *args], env=env, capture_output=True, text=True)
                return r.returncode, r.stdout + r.stderr
            pack = Path(folder) / "packs" / "goods.wasm"
            code, text = run()
            self.assertEqual(code, 0, text)
            self.assertIn("goods.wasm: ", text)
            first = pack.read_bytes()
            code, text = run()
            self.assertIn("goods.wasm: nothing changed", text)
            self.assertIn("\n0 of ", text)

            tin = art / "goods" / "tin.py"
            source = tin.read_text()
            tin.write_text(source + "\n# a remark\n")
            code, text = run()
            self.assertIn("built  tin", text)
            self.assertIn("\n1 of ", text)
            self.assertIn("goods.wasm: nothing changed", text)      # built again, but the same: the file is left alone

            tin.write_text(source.replace("p.h, p.spec", "p.h - 0.02, p.spec", 1))
            code, text = run("tin")
            self.assertEqual(code, 1, text)
            self.assertIn("tin: size: height is", text)
            self.assertIn("goods.wasm stays as it was: tin failed", text)
            self.assertEqual(pack.read_bytes(), first)

            tin.write_text(source)
            code, text = run("--force")
            self.assertEqual(code, 0, text)
            self.assertEqual(pack.read_bytes(), first)


if __name__ == "__main__":
    unittest.main(verbosity=1)
