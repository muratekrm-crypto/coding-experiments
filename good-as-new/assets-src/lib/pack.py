"""Pack: named things in a tree, finished, checked and written to one file."""
import fnmatch
import time
from pathlib import Path

import numpy as np

from . import checks, style
from .finish import Baked, bake_points, blockers, openness, shade, stained, wear
from .ops import resample, simplify, tree
from .packfile import VERSION, Writer
from .shape import Shape, aiming, direction, rotation, vec
from .skeleton import Skeleton

DRAWN = ('set', 'glass', 'liquid', 'decal')


class Node:
    def __init__(self, pack, name, parent, turn, at, shape=None):
        self.pack, self.name, self.parent = pack, name, parent
        self.turn, self.at, self.shape = turn, vec(at), shape
        self.props, self.draw, self.skin = {}, 'set', None
        self.shares, self.touch, self.allow, self.same_as = (), 1.0, (), None
        self.casts, self.over = True, None
        self.baked: Baked | None = None

    def add(self, name: str, shape: Shape | None = None, **options) -> 'Node':
        """Hangs something on this node. Places are measured from the node, not from the pack."""
        return self.pack._add(name, shape, self, (self.turn, self.at), **options)

    def place(self, points: np.ndarray) -> np.ndarray:
        """From the node's own coordinates to the pack's."""
        return points @ self.turn.T + self.at

    def local(self) -> tuple[np.ndarray, np.ndarray]:
        if self.parent is None:
            return self.turn, self.at
        back = self.parent.turn.T
        return back @ self.turn, back @ (self.at - self.parent.at)


class Pack:
    def __init__(self, name: str, limit: int | None = None):
        self.name, self.limit = name, limit
        self.nodes: list[Node] = []
        self.slot_colours: dict[str, str] = {}
        self.skeletons: dict[str, dict[str, Node]] = {}
        self.poses: dict[str, dict[Node, np.ndarray]] = {}
        self._finish = {}
        self.neighbours: list[Shape] = []

    # --- putting things in ------------------------------------------------------------------------

    def add(self, name: str, shape: Shape | None = None, **options) -> Node:
        """Adds a shape under a name. All places are in pack coordinates.

        at, turn, aim   where it stands: metres, degrees (x, y, z), or a direction for its +Y
        pivot           the shape is already in place; this point becomes the node's origin
        parent          a node or its name; the child then moves with it
        skin            a Skeleton that bends it
        draw            'set', or 'glass', 'liquid', 'decal'
        lods            shares of triangles for simplified copies, such as (0.4, 0.12), or the copies themselves
        touch           how much neighbours shade it, 0..1; less for parts that come off
        casts           whether it shades others: not if it is only there now and then
        over            a node whose skin this is once more, to be stained: it takes its shade and wear from there
        allow           checks this node may fail, such as ('floating',)
        anything else   goes along as a property the game can read
        """
        return self._add(name, shape, options.pop('parent', None), None, **options)

    def _add(self, name, shape, parent, frame, *, at=(0, 0, 0), turn=(0, 0, 0), aim=None, up=None, pivot=None,
             skin=None, draw='set', lods=(), touch=None, casts=True, over=None, allow=(), **props) -> Node:
        if isinstance(parent, str):
            parent = self.find(parent)
        m, at = rotation(*turn), vec(at)
        if aim is not None:
            m = aiming(aim, up) @ m
        if shape is not None:
            shape = shape.copy()
            if pivot is not None:
                shape.move(-vec(pivot))
        if pivot is not None:
            at = at + vec(pivot)
        if frame is not None:
            m, at = frame[0] @ m, frame[0] @ at + frame[1]
        if draw not in DRAWN:
            raise ValueError(f"draw is one of {', '.join(DRAWN)}, not '{draw}'")
        node = Node(self, name, parent, m, at, shape)
        node.props, node.draw, node.shares, node.allow = _plain(props), draw, tuple(lods), tuple(allow)
        # Bolts and slots are taken off in the game; the shade of a neighbour must not stay on them.
        node.touch = touch if touch is not None else 0.5 if name.startswith(('slot:', 'bolt:')) else 1.0
        node.casts, node.over = casts, over
        if skin is not None:
            if shape.weights is None:
                skin.bind(shape)
            node.skin = self._bones(skin)
        self.nodes.append(node)
        return node

    def again(self, name: str, like, *, parent=None, at=(0, 0, 0), turn=(0, 0, 0), aim=None, up=None, **props) -> Node:
        """The same mesh once more somewhere else, for free: wheels, bolts, tins. `like` is a node or a name."""
        source = like if isinstance(like, Node) else self.find(like)
        node = self._add(name, None, parent, None, at=at, turn=turn, aim=aim, up=up, **props)
        node.same_as, node.draw = source.same_as or source, source.draw
        return node

    def _bones(self, skeleton: Skeleton) -> dict[str, Node]:
        if skeleton.name not in self.skeletons:
            made: dict[str, Node] = {}
            for name, b in skeleton.bones.items():
                node = Node(self, f'bone:{name}', made.get(b['parent']), b['turn'], b['head'])
                node.props = {'length': round(float(np.linalg.norm(b['tail'] - b['head'])), 5)}
                made[name] = node
                self.nodes.append(node)
            self.skeletons[skeleton.name] = made
            for pose in skeleton.poses:
                self.poses.setdefault(pose, {}).update(
                    {made[b]: made[b].local()[0] @ t for b, t in skeleton.turns(pose).items()})
        return self.skeletons[skeleton.name]

    def find(self, name: str) -> Node:
        for node in self.nodes:
            if node.name == name:
                return node
        raise ValueError(f"no node '{name}' in this pack yet")

    # --- the named places of the contract (architecture, section 4) ----------------------------------

    def dock(self, id: str, eye, target, fov=50.0, parent=None, **props) -> Node:
        """A place to lean in: the node looks along its -Z, the target is `distance` away."""
        back = vec(eye) - vec(target)
        node = self._add(f'dock:{id}', None, parent, None, at=eye, distance=float(np.linalg.norm(back)), fov=fov, **props)
        z = direction(back)
        x = direction(np.cross([0, 1, 0], z)) if abs(z[1]) < 0.999 else vec(1, 0, 0)
        node.turn = np.stack([x, np.cross(z, x), z], 1)
        return node

    def door(self, id: str, at, axis, open: float, parent=None, **props) -> Node:
        """A hinge. Whatever is added to the returned node swings about `axis` by up to `open` degrees."""
        return self._add(f'door:{id}', None, parent, None, at=at, axis=direction(axis), open=open, **props)

    def sound(self, id: str, at, parent=None) -> Node:
        return self._add(f'node:{id}', None, parent, None, at=at)

    def grip(self, slot: str, at, aim='y', up=None, parent=None, **props) -> Node:
        """Where a hand holds a part: +Y points out of the palm, -Z to the knuckles."""
        return self._add(f'grip:{slot}', None, parent, None, at=at, aim=aim, up=up, **props)

    def patch(self, slot: str, kind: str, at, aim='y', parent=None, **props) -> Node:
        """Where a patch goes. kind 'tube': +Y along it, with `r` and `length`. 'hole': +Y out of it,
        with `r`. 'link': `to` is the second anchor point, measured from the node."""
        return self._add(f'patch:{slot}', None, parent, None, at=at, aim=aim, kind=kind, **props)

    def slots(self, **colours) -> 'Pack':
        """What the colours the game sets per object look like until it does: `paint_a='mustard'`."""
        for slot, colour in colours.items():
            if slot not in style.SLOTS or colour not in style.PALETTE:
                raise ValueError(f"slots(…) takes {', '.join(style.SLOTS)} and a colour of the palette, "
                                 f"not {slot}='{colour}'")
        self.slot_colours.update(colours)
        return self

    def lods(self, names: str, *shares: float) -> 'Pack':
        """Simplified copies for every node whose name fits, `*` meaning anything."""
        for node in self.nodes:
            if fnmatch.fnmatch(node.name, names):
                node.shares = shares
        return self

    def finish(self, *, ground=0.0, reach=None, rays=24, edge=0.004, wear=1.0, dust=1.0, grime=1.0,
               neighbours=()) -> 'Pack':
        """How everything is worn by itself.

        ground      height of the floor it stands on, or None
        neighbours  shapes that shade it but belong to another pack
        reach       how far away a thing still darkens a corner; by itself from the size
        edge        edges rounded less than about this radius get rubbed bare
        wear, dust, grime   bare edges, dust on top, dirt in hollows: 0 none, 1 usual, 2 a lot
        """
        self._finish = dict(ground=ground, reach=reach, rays=rays, edge=edge, wear=wear, dust=dust, grime=grime)
        self.neighbours = list(neighbours)
        return self

    # --- finishing --------------------------------------------------------------------------------

    @property
    def meshes(self) -> list[Node]:
        return [n for n in self.nodes if n.shape is not None]

    def bake(self) -> None:
        if not self._finish:
            self.finish()
        f = dict(self._finish)
        drawn = self.meshes
        for node in drawn:
            node.baked = bake_points(node.shape)
        solid = [(n.place(n.baked.position), n.baked.index) for n in drawn if n.draw == 'set' and n.casts]
        for node in self.nodes:  # copies of a mesh cast shade too
            if node.same_as is not None and node.draw == 'set':
                solid.append((node.place(node.same_as.baked.position), node.same_as.baked.index))
        extra = [(s.v, bake_points(s).point[bake_points(s).index]) for s in self.neighbours]
        everything = np.concatenate([p for p, _ in solid] or [np.zeros((1, 3))])
        reach = f['reach'] or float(np.clip(np.linalg.norm(np.ptp(everything, 0)) * 0.12, 0.012, 0.35))
        world = blockers(solid + extra, f['ground'])
        for i, node in enumerate(drawn):
            b = node.baked
            p, n = node.place(b.position), b.normal @ node.turn.T
            if node.over is not None:
                b.mask = stained(node, p, n)
                continue
            seen = np.ones(len(p))
            if node.draw == 'set':
                own = blockers([(p, b.index)]) if node.touch < 1 else None

                def look(at, way, touch=node.touch, own=own):
                    here = openness(at, way, world, reach, f['rays'])
                    alone = here if own is None else openness(at, way, own, reach, f['rays'])
                    return alone + (here - alone) * touch, here

                seen = shade(b, p, n, look, reach * 0.45)
            b.mask = wear(node.shape, b, p, n, seen, edge=f['edge'], wear=f['wear'], dust=f['dust'],
                          grime=f['grime'], seed=11 + i)

    def _simplified(self, node: Node) -> list[tuple[Baked, float]]:
        """Copies with fewer triangles that keep names, masks and weights."""
        shape = node.shape.copy()
        rows = np.maximum(np.bincount(node.baked.point, minlength=len(shape.v)), 1)
        for i, key in enumerate(('open', 'bare', 'dirt', 'wet')):
            shape.point[key] = np.bincount(node.baked.point, node.baked.mask[:, i], len(shape.v)) / rows
        out = []
        for share in node.shares:
            small = resample(share.copy(), shape) if isinstance(share, Shape) else simplify(shape, share)
            if shape.weights is not None:
                small.weights /= np.maximum(small.weights.sum(1, keepdims=True), 1e-9)
            b = bake_points(small)
            b.mask = np.stack([np.clip(small.point[k][b.point], 0, 1) for k in ('open', 'bare', 'dirt', 'wet')], 1)
            find = tree(small).find_nearest
            step = max(1, len(shape.v) // 1500)
            error = max(find(p)[3] for p in shape.v[::step].tolist())
            out.append((b, float(error)))
        return out

    # --- writing ------------------------------------------------------------------------------------

    def write(self, path: Path) -> dict:
        """Finishes, checks and writes. Returns what `build.py` prints."""
        started = time.perf_counter()
        self.bake()
        writer, meshes, number = Writer(), [], {}
        for node in self.meshes:
            number[node] = len(meshes)
            meshes.append(writer.mesh(node.baked))
        for node in self.meshes:
            if node.shares:
                lods = []
                for baked, error in self._simplified(node):
                    lods.append({'mesh': len(meshes), 'error': round(error, 6)})
                    meshes.append(writer.mesh(baked))
                meshes[number[node]]['lods'] = lods
        problems = checks.check(self)
        order = {node: i for i, node in enumerate(self.nodes)}
        skins, nodes = [], []
        for node in self.nodes:
            m, at = node.local()
            entry = {'name': node.name, 'parent': order[node.parent] if node.parent else -1,
                     't': _numbers(at), 'r': _numbers(quaternion(m))}
            source = node.same_as or node
            if source.shape is not None:
                entry['mesh'] = number[source]
            if node.draw != 'set':
                entry['draw'] = node.draw
            if node.skin is not None:
                entry['skin'] = len(skins)
                skins.append(_skin(node, order))
            if node.props:
                entry['props'] = node.props
            nodes.append(entry)
        header = {
            'v': VERSION, 'name': self.name,
            'surfaces': [list(s) for s in style.surfaces], 'slots': self.slot_colours,
            'nodes': nodes, 'meshes': meshes, 'skins': skins,
            'poses': {name: {str(order[n]): _numbers(quaternion(m)) for n, m in turns.items()}
                      for name, turns in self.poses.items()},
        }
        data = writer.finish(header)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return {'bytes': len(data), 'seconds': time.perf_counter() - started, 'problems': problems,
                'points': sum(m['points'] for m in meshes)}


def _skin(node: Node, order: dict) -> dict:
    """Like glTF: each matrix takes a point of the mesh into the space of its bone, column by column."""
    inverse = []
    for name in node.shape.bones:
        bone = node.skin[name]
        m = np.eye(4)
        m[:3, :3] = bone.turn.T @ node.turn
        m[:3, 3] = bone.turn.T @ (node.at - bone.at)
        inverse.append(_numbers(m.T.reshape(-1)))
    return {'joints': [order[node.skin[b]] for b in node.shape.bones], 'inverse': inverse}


def quaternion(m: np.ndarray) -> np.ndarray:
    """x, y, z, w of a rotation matrix."""
    k = np.array([
        [m[0, 0] - m[1, 1] - m[2, 2], 0, 0, 0],
        [m[0, 1] + m[1, 0], m[1, 1] - m[0, 0] - m[2, 2], 0, 0],
        [m[0, 2] + m[2, 0], m[1, 2] + m[2, 1], m[2, 2] - m[0, 0] - m[1, 1], 0],
        [m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], m[0, 0] + m[1, 1] + m[2, 2]]]) / 3
    _, vectors = np.linalg.eigh(k)
    q = vectors[:, -1]
    return q if q[3] >= 0 else -q


def _numbers(a) -> list[float]:
    # Adding zero turns -0.0 into 0.0, so two equal builds can't differ in a sign nobody sees.
    return [float(x) for x in np.round(np.asarray(a, float), 7) + 0.0]


def _plain(value):
    """Properties as JSON can hold them."""
    if isinstance(value, dict):
        return {str(k): _plain(v) for k, v in value.items()}
    if isinstance(value, (list, tuple, np.ndarray)):
        return [_plain(v) for v in value]
    if isinstance(value, (np.floating, float)):
        return round(float(value), 6) + 0.0
    if isinstance(value, np.integer):
        return int(value)
    return value

