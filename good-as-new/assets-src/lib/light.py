"""Bakes the light of a still set. A scene script in `assets-src/light/` says what stands where, which
lamps there are and what gets how many pixels; it ends with `main(name, describe)`. The files that come
out are described in docs/rendering.md.

    light/unwrap.py    gives every still surface its place in the lightmap
    light/cycles.py    measures the light of one lamp (or the sky, or the sun) at a time
    this file          the scene, the order of the steps, and what is written in the end

Every step is a process of its own and takes one of the machine's two render slots, so others get
their turn in between. What a step found stays in a work folder: after an interruption, or after a
change that only concerns one lamp, the rest isn't done again.
"""
import argparse
import fnmatch
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass, field
from pathlib import Path

for _name in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS'):
    os.environ.setdefault(_name, '2')

import numpy as np  # noqa: E402

from . import style  # noqa: E402
from .shape import vec  # noqa: E402
from .studio import Loaded  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
PACKS = ROOT / 'public' / 'assets' / 'packs'
OUT = ROOT / 'public' / 'assets' / 'light'
COMPONENTS = ('door', 'bounce', 'tubes', 'fire')

# How much light things throw back, for the light of others: metal reflects into one direction and
# has less left for the room, and nothing in a workshop is as white as its paint was once.
METAL, PAINT = 0.6, 0.95
METALS = ('cast', 'steel', 'chrome', 'brass', 'sheet', 'foil')


@dataclass
class Quality:
    side: int         # of the lightmap, in pixels
    samples: int      # paths per pixel
    probes: int       # paths per side of a point in space
    fine: float       # share of the pixels per metre that the scene asks for


QUALITIES = {'draft': Quality(512, 16, 48, 0.5), 'final': Quality(1024, 48, 192, 1.0)}


@dataclass
class Sheet:
    """A wall, floor or roof: many flat pieces that share one drawing, as seen from the room."""
    name: str
    nodes: tuple[str, ...]
    at: np.ndarray
    right: np.ndarray
    up: np.ndarray
    wide: float
    high: float
    fine: float

    @property
    def out(self) -> np.ndarray:
        return np.cross(self.right, self.up)

    def has(self, node: str) -> bool:
        return any(fnmatch.fnmatchcase(node, name) for name in self.nodes)


@dataclass
class Lamp:
    """Light that is baked by itself. `gives` says how much of it goes into which component."""
    name: str
    gives: dict[str, float]
    kind: str
    glass: dict[str, float] = field(default_factory=dict)      # by name, and how bright
    towards: tuple[float, float] = (0, 0)


@dataclass
class Thing:
    """A mesh of a pack where it stands, in world coordinates."""
    pack: str
    node: str
    above: tuple[str, ...]
    draw: str
    at: np.ndarray
    span: np.ndarray        # of the mesh by itself, however it is turned
    p: np.ndarray
    n: np.ndarray
    faces: np.ndarray
    albedo: np.ndarray

    @property
    def size(self) -> float:
        return float(np.linalg.norm(np.ptp(self.p, 0)))

    def fits(self, patterns) -> bool:
        return any(fnmatch.fnmatchcase(name, wanted) for wanted in patterns for name in (self.node, *self.above))


class LightScene:
    """What a scene script fills in. All places are in metres in the world, Y up."""

    def __init__(self, name: str):
        self.name = name
        self.things: list[Thing] = []
        self.sheets: list[Sheet] = []
        self.lamps: list[Lamp] = []
        self.walls: list[tuple[np.ndarray, float]] = []
        self.portals: list[tuple[np.ndarray, np.ndarray, np.ndarray]] = []
        self.finer_: list[tuple[tuple[str, ...], float]] = []
        self.packs: dict[str, str] = {}
        self.lit: tuple[str, ...] = ()
        self.usual, self.smallest = 40.0, 0.5
        self.grid: tuple[np.ndarray, np.ndarray, np.ndarray] | None = None

    # ---- What stands where

    def pack(self, name: str, at=(0, 0, 0), turn=0.0, slots=None) -> None:
        """Everything in a pack keeps light away and throws some back. Glass does neither."""
        path = PACKS / f'{name}.wasm'
        loaded = Loaded(path)
        header = loaded.header
        if header['skins']:
            raise ValueError(f'{name} has bones. People and hands move: their light comes from the volume')
        a = np.radians(turn)
        turned = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
        bright = np.array([
            np.clip(np.dot(style.linear(colour, {**header['slots'], **(slots or {})}), [0.25, 0.6, 0.15])
                    * (METAL if material in METALS else PAINT), 0.012, 0.75)
            for material, colour, *_ in header['surfaces']])
        above: list[tuple[str, ...]] = []
        # Of a pack only shapes and colours count: new dirt on old walls needs no new light.
        look = hashlib.sha256()
        for node, (m, t) in zip(loaded.nodes, loaded.places()):
            parent = node['parent']
            above.append(() if parent < 0 else (loaded.nodes[parent]['name'], *above[parent]))
            if 'mesh' not in node:
                continue
            mesh, m, t = loaded.meshes[node['mesh']], turned @ m, turned @ t + vec(at)
            self.things.append(Thing(name, node['name'], above[-1], node.get('draw', 'set'), t, np.ptp(mesh['position'], 0),
                                     mesh['position'] @ m.T + t, mesh['normal'] @ m.T, mesh['index'], bright[mesh['surface']]))

    def leave_out(self, *names: str) -> None:
        """Things that move, or aren't shown: they neither get light nor keep it away."""
        self.things = [t for t in self.things if not t.fits(names)]

    def outside(self, a, b, c, d, bright=0.35) -> None:
        """A big flat thing that isn't in any pack, such as the houses across the street: four corners."""
        self.walls.append((np.array([a, b, c, d], float), bright))

    # ---- How fine

    def still(self, *names: str, fine=40.0, smallest=0.5) -> None:
        """These get pixels of their own, `fine` of them to a metre. What is smaller than `smallest`
        metres from corner to corner, and what isn't named here, takes its light from the volume."""
        self.lit, self.usual, self.smallest = names, fine, smallest

    def finer(self, *names: str, fine: float) -> None:
        """Another number of pixels per metre for some of them. 0 leaves them to the volume."""
        self.finer_.append((names, fine))

    def fine_of(self, thing: Thing) -> float:
        return next((fine for names, fine in reversed(self.finer_) if thing.fits(names)), self.usual)

    def sheet(self, name: str, *nodes: str, at, right, up, wide: float, high: float, fine: float) -> None:
        """A wall in one piece. `at` is its lower left corner as seen from the room."""
        self.sheets.append(Sheet(name, nodes, vec(at), vec(right), vec(up), wide, high, fine))

    def volume(self, low, high, step: float) -> None:
        low, high = vec(low), vec(high)
        self.grid = low, high - low, np.maximum(2, np.round((high - low) / step).astype(int) + 1)

    # ---- Light

    def sky(self, name: str, gives: dict[str, float]) -> None:
        self.lamps.append(Lamp(name, gives, 'sky'))

    def opening(self, at, across, up) -> None:
        """Where daylight comes in, as seen from outside: lower left corner and two sides. It changes
        nothing about the light, it only tells Cycles where to look for it."""
        self.portals.append((vec(at), vec(across), vec(up)))

    def sun(self, name: str, gives: dict[str, float], towards: float, height: float) -> None:
        """Only what it throws off the ground and the walls. The sun itself is drawn live."""
        self.lamps.append(Lamp(name, gives, 'sun', towards=(towards, height)))

    def panel(self, name: str, gives: dict[str, float], node: str) -> None:
        """A milky sheet overhead that glows downwards, as bright as white paper under the open sky."""
        self.lamps.append(Lamp(name, gives, 'panel', {node: 1.0}))

    def lamp(self, name: str, gives: dict[str, float], glass: dict[str, float]) -> None:
        """Glass that gives light, by its name in the pack, with how bright it makes white paper one
        metre away. Lamps that are always lit together are quicker to bake in one go."""
        self.lamps.append(Lamp(name, gives, 'lamp', glass))


# ---- Steps ----------------------------------------------------------------------------------------------

def _round(a, digits=4) -> list[float]:
    return [round(float(x), digits) + 0.0 for x in np.asarray(a, float).ravel()]


def reach_of(values: np.ndarray) -> float:
    """What nearly every value stays below. The few brighter ones, right beside a lamp, are cut: they are
    white anyway, and would leave too few of the 255 steps for the dark corners."""
    return float(max(1e-3, np.quantile(values, 0.985))) if len(values) else 1e-3


def _four(tiles: list[np.ndarray], path: Path, **how) -> int:
    """Four components side by side as one grey picture. Returns its size in bytes."""
    from PIL import Image
    joined = np.clip(np.round(np.block([[tiles[0], tiles[1]], [tiles[2], tiles[3]]])), 0, 255).astype(np.uint8)
    Image.fromarray(joined, 'L').save(path, 'WEBP', method=6, **how)
    return path.stat().st_size


class Bake:
    """The steps of one bake, each in its own process, with a folder between them."""

    def __init__(self, scene: LightScene, quality: str, work: Path):
        self.scene, self.name, self.quality = scene, quality, QUALITIES[quality]
        self.work = work / f'{scene.name}-{quality}'
        self.work.mkdir(parents=True, exist_ok=True)

    def say(self, text: str) -> None:
        print(f'{self.scene.name}, {self.name}: {text}', flush=True)

    def key(self, lamp: Lamp | None) -> str:
        """Changes with everything the step depends on."""
        s = self.scene
        parts = [s.packs, vars(self.quality), s.lit, s.usual, s.smallest, s.finer_, [(t.node, _round(t.at)) for t in s.things],
                 [(v.name, v.nodes, _round([*v.at, *v.right, *v.up, v.wide, v.high, v.fine])) for v in s.sheets],
                 [(_round(p), bright) for p, bright in s.walls], [_round(p) for p in s.portals], [_round(x) for x in s.grid],
                 sorted(node for m in s.lamps if m.kind == 'lamp' for node in m.glass)]
        if lamp is not None:
            parts.append((lamp.kind, lamp.glass, lamp.towards))
        return hashlib.sha256(json.dumps(parts, sort_keys=True).encode()).hexdigest()[:16]

    def file(self, name: str, lamp: Lamp | None) -> Path:
        return self.work / f'{name}-{self.key(lamp)}.npz'

    def missing(self) -> list[str]:
        return [name for name, lamp in [('backs', None), *((m.name, m) for m in self.scene.lamps)] if not self.file(name, lamp).exists()]

    def step(self, name: str) -> None:
        from light.cycles import Meter
        from light.unwrap import Layout
        started = time.time()
        meter = Meter(Layout(self.scene, self.quality), self.quality)
        ready = time.time()
        lamp = next((lamp for lamp in self.scene.lamps if lamp.name == name), None)
        found = meter.backs() if lamp is None else meter.shine(lamp)
        np.savez(self.file(name, lamp), **found)
        self.say(f'{name}: {ready - started:.0f} s to get ready, {time.time() - ready:.0f} s of light')

    def finish(self, out: Path) -> None:
        from light.cycles import clean, fill
        from light.unwrap import Layout
        s = self.scene
        layout = Layout(s, self.quality)
        found = {lamp.name: np.load(self.file(lamp.name, lamp)) for lamp in s.lamps}
        backs = np.load(self.file('backs', None))
        used, twice = layout.covered()
        self.say(f'{len(layout.parts)} lit parts on {used.mean():.0%} of {layout.side}² pixels, with {layout.scale:.2f} of the pixels '
                 f'asked for; {twice.sum()} pixels used twice')
        # Whoever sees the wrong side of things from a surface is inside of something that stands on it.
        good = used & (backs['map'] < 0.5)

        out.mkdir(parents=True, exist_ok=True)
        tiles, reach = [], []
        for component in COMPONENTS:
            total = np.zeros(good.shape)
            for lamp in s.lamps:
                if component in lamp.gives:
                    total += clean(fill(found[lamp.name]['map'], good), self.work) * lamp.gives[component]
            total = fill(total, good)
            reach.append(reach_of(total[good]))
            tiles.append(255 * np.sqrt(np.minimum(total / reach[-1], 1)))
        sizes = [_four(tiles, out / f'{s.name}.webp', quality=88)]

        low, size, cells = s.grid
        nx, ny, nz = (int(c) for c in cells)
        level, lean = self.cells(found, backs['cells'])
        deep = [reach_of(level[:, k]) for k in range(4)]
        channels = [np.concatenate([127.5 + 127.5 * lean[:, k, axis] for k in range(4)]) for axis in range(3)]
        channels.append(np.concatenate([255 * np.sqrt(np.minimum(level[:, k] / deep[k], 1)) for k in range(4)]))
        sizes.append(_four([c.reshape(ny * nz * 4, nx) for c in channels], out / f'{s.name}-volume.webp', lossless=True))

        sizes.append(layout.write(out / f'{s.name}-seams.wasm', f'{s.name}-seams'))
        index = {
            'volume': {'file': f'{s.name}-volume.webp', 'low': _round(low), 'size': _round(size), 'cells': [nx, ny, nz], 'reach': _round(deep)},
            'maps': {s.name: {'file': f'{s.name}.webp', 'reach': _round(reach)}},
            'from': {'packs': s.packs, 'quality': self.name},
        }
        (out / f'{s.name}.json').write_text(json.dumps(index, indent=1) + '\n')
        self.say('lightmap {} kB, volume {} kB, seams {} kB; brightest {}, in space {}'.format(*(n // 1024 for n in sizes), _round(reach, 2), _round(deep, 2)))

    def cells(self, found, backs: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """Level and lean of the light at every point, from what falls on its six sheets."""
        from light.cycles import grid_points, squeezed
        points = grid_points(self.scene.grid)
        six = lambda picture: picture.reshape(-1)[:len(points) * 6].reshape(-1, 6).astype(float)
        good = six(backs).mean(1) < 0.08
        good[good] = ~squeezed(self.scene, points[good])
        level, lean = np.zeros((len(points), 4)), np.zeros((len(points), 4, 3))
        for k, component in enumerate(COMPONENTS):
            for lamp in self.scene.lamps:
                if component in lamp.gives:
                    light = six(found[lamp.name]['cells']) * lamp.gives[component]
                    level[:, k] += light.mean(1)
                    lean[:, k] += (light[:, ::2] - light[:, 1::2]) / 4
        lean /= np.maximum(level, 1e-6)[..., None]
        where = np.flatnonzero(good)
        for i in np.flatnonzero(~good):
            j = where[np.argmin(((points[where] - points[i])**2).sum(1))]
            level[i], lean[i] = level[j], lean[j]
        self.say(f'{len(points)} points in space, {1 - good.mean():.0%} of them inside of something')
        return level, np.clip(lean, -1, 1)


def fresh(scene: LightScene, out: Path) -> bool:
    """Says whether the light still belongs to the packs that lie there now."""
    path = out / f'{scene.name}.json'
    was = json.loads(path.read_text())['from'] if path.exists() else None
    changed = [name for name, sha in scene.packs.items() if was and was['packs'].get(name) != sha]
    again = f'Run: python assets-src/light/{scene.name}.py'
    print(f'{scene.name}: ' + (
        f'there is no baked light yet. {again}' if was is None else
        f'the light is older than {" and ".join(changed)}. {again}' if changed else
        f'the light is a draft. {again}' if was['quality'] != 'final' else 'the light belongs to these packs'))
    return was is not None and not changed and was['quality'] == 'final'


def main(name: str, describe) -> None:
    """What a scene script ends with. `describe` fills in a LightScene."""
    p = argparse.ArgumentParser(description='Bakes the light of a set.', epilog='Without --draft: up to twenty minutes, in the background.')
    p.add_argument('--draft', action='store_true', help='coarse and grainy, in a few minutes')
    p.add_argument('--check', action='store_true', help='only say whether the light belongs to the packs as they are now')
    p.add_argument('--out', type=Path, default=OUT)
    p.add_argument('--work', type=Path, default=Path(tempfile.gettempdir()) / 'gan-light', help='keeps the steps that are done')
    p.add_argument('--step', help=argparse.SUPPRESS)
    options = p.parse_args()
    scene = LightScene(name)
    describe(scene)
    if options.check:
        sys.exit(0 if fresh(scene, options.out) else 1)
    bake = Bake(scene, 'draft' if options.draft else 'final', options.work)
    if options.step == 'finish':
        bake.finish(options.out)
    elif options.step:
        bake.step(options.step)
    else:
        for step in [*bake.missing(), 'finish']:
            subprocess.run(['node', str(ROOT / 'tools' / 'lib' / 'lock.mjs'), sys.executable, '-W', 'ignore', *sys.argv, '--step', step], check=True)
