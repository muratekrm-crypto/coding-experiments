"""From the numbers to a pack. A person is a body, a face and what they wear:

    def build(pack):
        p = Person(pack, Body(tall=171, stoop=9), Face(nose=1.2, …), hands=OLD)
        shirt = p.wear('shirt', cloth.top(p.frame, …))
        p.wear('trousers', cloth.trousers(p.frame, …), under=[shirt])
        p.wear('shoes', p.shoes('oxford', 'oil_black'))
        p.on_head('hair', hair.hair(p.head, p.skin, 'wreath', p.rng))
        p.finish()

The manual is docs/people-kit.md.
"""
from copy import copy
from dataclasses import replace

import numpy as np
from mathutils.bvhtree import BVHTree

from hands.sculpt import CM, pick
from lib import Pack, Shape, join
from lib.checks import _islands
from lib.ops import simplify
from lib.finish import bake_points, blockers, openness, shade, wear
from lib.shape import unit
from people.kit import cloth, hair
from people.kit.frame import ATLAS, SIDES, Body, Frame, hold
from people.kit.head import MOUTHS, Face, Head
from people.kit.skin import evened, grain, knuckles, softened
from people.kit.limbs import AT_REST, Limb, shoe, sock

LODS = (0.35, 0.062)
THREADS_GONE = 0.02                                               # how far a copy without its threads is off, metres


class Person:
    """`name` is put before the names of the nodes when several people share a pack and its bones."""

    def __init__(self, pack: Pack, body: Body, face: Face, hands=None, skeleton=None, name='', seed=1, hand_tris=780, face_tris=2700, mouth_tris=340, angles=AT_REST, right=None, left=None, made=Head):
        """`made` is the class of the head: `Near` (near.py) for whom one talks to. `hands` is a `limbs.Build`; `right` and `left` are what `Limb.shape` is told about each: colours, or
        something in the hand that has to fit it."""
        self.pack, self.name = pack, name
        self.frame, self.rng = Frame(body), np.random.default_rng(seed)
        self.head = made(face, self.frame.head_from(self.frame.nape), face_tris, mouth_tris)
        self.limbs = {s: Limb(self.frame, s, hands, angles) for s in SIDES} if hands is not None else {}
        self.bones = skeleton or self.frame.skeleton(self.head.eyes, self.limbs)
        if skeleton is None and hasattr(self.head, 'bones'):
            self.head.bones(self.bones, self.frame)
        self.hand_tris, self.of_hand = hand_tris, {'r': right or {}, 'l': left or {}}
        self.nodes, self.mouths = [], []
        self.neck = self._grained(_into_the_collar(self.head.weigh(self.head.skin()), self.head))
        self.closed = self._grained(self.head.mouth('closed'))
        self.skin = hair.Skin(join(_bare(self.neck), _bare(self.closed)))

    def _grained(self, shape: Shape) -> Shape:
        shape.uv = grain(shape.v[shape.corners] / CM, self.head.face.age)
        return shape

    # --- putting on ------------------------------------------------------------------------------------------------

    def add(self, name: str, shape: Shape, lods=LODS, touch=1.0, sheets=False, least=42, threads=0.08, **props):
        """`sheets`: of cloth, petals, paper. What is open may bend inwards, and is no bubble in the clay for that.
        `least`: triangles that are left of it down the street. What has less than `threads` of its biggest piece is
        gone there."""
        node = self.pack.add(self.name + name, shape if sheets else _sound(shape), skin=self.bones, lods=lods, touch=touch, allow=('floating',), **props)
        node.least, node.threads = least, threads
        self.nodes.append(node)
        return node

    def wear(self, name: str, shape: Shape, *trims: Shape, **how) -> Shape:
        """A piece of clothing with everything that is sewn onto it. Gives the clothing back, for `Cloth` and `under`."""
        self.add(name, join([*cloth.lined(shape), *trims]), **how)
        return shape

    def sometimes(self, *names: str) -> None:
        """Things that come and go: a hat is held or worn, a jacket belongs to autumn. The rest is shaded as without them."""
        for node in self.nodes:
            node.sometimes = node.name.removeprefix(self.name) in names

    def on_head(self, name: str, shape: Shape, **how) -> None:
        """Anything made in the head's own centimetres."""
        self.add(name, self.frame.in_head(shape), **how)

    def shoes(self, kind='oxford', colour='oil_black', socks: str | None = 'grey_warm', **how) -> list[Shape]:
        return [join([shoe(self.frame, s, kind, colour, **how)] + ([sock(self.frame, s, socks)] if socks else [])) for s in SIDES]

    def put_shoes(self, *args, **how) -> None:
        for s, one in zip(SIDES, self.shoes(*args, **how)):
            self.add(f'shoe.{s}', one)

    def put_hands(self) -> None:
        for s, one in self.limbs.items():
            self.add(f'hand.{s}', knuckles(softened(one.shape(self.hand_tris, **self.of_hand[s]), self.head.face.age), one, self.head.face.flush))

    def put_face(self, brows=None, mouths=MOUTHS) -> None:
        """Skull, eyes, lids, brows and all the mouths. `brows` is what `hair.brow` is told, or a pair of that."""
        f = self.head.face
        # Several heads may hang on one skeleton, and no two people have their eyes in the same place.
        at = np.concatenate([self.frame.head_place(self.head.eyes[s]) for s in SIDES]) * CM
        # The more triangles somebody has whom one talks to, the smaller the share that is left across the room.
        fewer = lambda tris, usual, *shares: tuple(share * min(1, usual / tris) for share in shares)
        self.add('head', self.frame.in_head(self.neck), lods=fewer(self.head.tris, 2700, *LODS), eyes=[round(float(x), 5) for x in at],
                 ball=round(f.eye * self.frame.body.head * CM, 5), red=f.red, flush=f.flush, beard=f.shade is not None,
                 **({'stain': list(self.head.stain)} if getattr(self.head, 'stain', None) else {}))
        for i, s in enumerate(SIDES):
            self.add(f'eye.{s}', hold(self.frame.in_head(self.head.eyeball(s)), **{f'eye_{s}': 1.0}), touch=0.5)
            upper, lower = (softened(one, f.age) for one in self.head.lids(s))
            # The browser doesn't draw the inside of a lid, so nothing may darken it from there.
            self.add(f'lid.{s}', hold(self.frame.in_head(upper), **{f'lid_{s}': 1.0}), touch=0.0, open=f.open[i], below=f.below[i], slant=f.slant)
            self.add(f'under.{s}', hold(self.frame.in_head(lower), **{f'under_{s}': 1.0}), touch=0.0)
            how = brows[i] if isinstance(brows, (tuple, list)) else brows
            if how is not False:
                brow = self.frame.in_head(hair.brow(self.head, self.skin, s, self.rng, **(how or {})))
                self.add(f'brow.{s}', brow, edge=hair.lower_edge(brow, s))
        for kind in mouths:
            shape = self.closed if kind == 'closed' else self._grained(self.head.mouth(kind))
            node = self.add(f'mouth.{kind}', self.frame.in_head(self.head.weigh(shape)), lods=fewer(self.head.mouth_tris, 340, 0.12))
            self.mouths.append(node)

    # --- finishing ----------------------------------------------------------------------------------------------------

    def finish(self, **how) -> None:
        self.pack.finish(**({'ground': 0, 'grime': 0.6, 'dust': 0.5, 'wear': 0.8} | how))
        finish(self.pack, [self])


def _plain(node):
    """Somebody down the street has no single threads, buttons and nails: only what is big enough to be seen. Threads
    cannot be simplified away, each of them would stay a splinter."""
    shape = node.shape
    faces = np.repeat(np.arange(len(shape.counts)), shape.counts)
    _, same = np.unique(np.round(shape.v, 6), axis=0, return_inverse=True)
    at = same.reshape(-1)[shape.corners]
    piece = _islands(int(same.max()) + 1, at, at[shape._next_corner()])[at[shape.starts]]
    area = np.bincount(piece, np.linalg.norm(shape.face_vectors(), axis=1))
    keep = (area >= area.max() * getattr(node, 'threads', 0.08))[piece]
    if keep.all():
        return node
    small = copy(node)
    small.shape, points = pick(shape, keep), np.unique(shape.corners[keep[faces]])
    if shape.weights is not None:
        small.shape.bones, small.shape.weights = list(shape.bones), shape.weights[points]
    row = np.full(len(shape.v), -1)
    row[points] = np.arange(len(points))
    rows = np.flatnonzero(row[node.baked.point] >= 0)
    small.baked = replace(node.baked, point=row[node.baked.point[rows]], mask=node.baked.mask[rows])
    small.shares = tuple(min(1.0, share * shape.tris / small.shape.tris) for share in node.shares)
    return small


def _sound(shape: Shape) -> Shape:
    """Without the points and slivers that cutting and sewing have left behind."""
    good = _not_hollow(shape)
    used = np.unique(shape.corners[np.repeat(good, shape.counts)])
    if len(used) == len(shape.v):
        return shape
    bones, weights = shape.bones, shape.weights
    out = pick(shape, good)
    out.bones, out.weights = list(bones), None if weights is None else weights[used]
    return out


def _not_hollow(shape: Shape) -> np.ndarray:
    """All faces but those of the bubbles that stay inside a piece of clay: where two hollows met, or lips did."""
    a, b = shape.corners, shape.corners[shape._next_corner()]
    piece = _islands(len(shape.v), a, b)[a[shape.starts]]
    count = np.bincount(piece)
    middle = np.stack([np.bincount(piece, shape.face_centres()[:, i]) for i in range(3)], 1) / np.maximum(count, 1)[:, None]
    volume = np.bincount(piece, ((shape.face_centres() - middle[piece]) * shape.face_vectors()).sum(1))
    return ~((volume < 0) & (count < 0.25 * len(piece)))[piece]


def _bare(shape: Shape) -> Shape:
    shape = shape.copy()
    shape.bones, shape.weights = [], None
    return shape


def _into_the_collar(skin: Shape, head: Head) -> Shape:
    """Behind, a neck ends right below the edge of the collar, or it would lie on his back between the collar and
    the pullover; in front one looks further in. And it gets a little thinner, so that every collar closes round it."""
    up = unit(ATLAS - head.nape)
    def measured():
        p = skin.v / CM - head.nape
        high = p @ up
        out = p - high[:, None] * up
        return high, out, high - np.interp(out[:, 2], [-5.0, 1.0, 5.0], [-4.4, -4.0, -3.2])
    left = np.maximum.reduceat(measured()[2][skin.corners], skin.starts) > 0
    points = np.unique(skin.corners[np.repeat(left, skin.counts)])
    bones, weights = skin.bones, skin.weights[points]
    skin = pick(skin, left)
    skin.bones, skin.weights = bones, weights
    high, out, above = measured()
    wide = np.linalg.norm(out, axis=1, keepdims=True)
    less = 2.4 * np.clip((1.0 - high) / 4.4, 0, 1) ** 1.3
    skin.v += (np.maximum(-above, 0)[:, None] * up - np.where(wide > 2, out / np.maximum(wide, 1e-6), 0) * less[:, None]) * CM
    return skin


def finish(pack: Pack, people: list[Person], company=None) -> None:
    """Shades every part only by what is there at the same time: one of ten mouths, one of eight heads.
    `company(node)` names what stands beside a node that several people share."""
    mouths = {node: person for person in people for node in person.mouths}

    def beside(node):
        if company is not None:
            return company(node)
        person = next((p for p in people if node in p.nodes), None)
        if person is None:                                        # it hangs from a hand, and nobody is near it
            return []
        return [n for n in person.nodes if (n not in mouths or n is person.mouths[0]) and not getattr(n, 'sometimes', False)]

    def bake() -> None:
        f = pack._finish
        for node in pack.meshes:
            node.baked = bake_points(node.shape)
        for i, node in enumerate(pack.meshes):
            others = [n for n in beside(node) if n is not node and n.draw == 'set' and not (node in mouths and n in mouths)]
            _shade(node, others, f, i)
        for person in people:
            for node in person.mouths:
                _matched(node, person)
    pack.bake = bake
    simplified = pack._simplified

    def with_a_plain_one(node):
        near, far = copy(node), copy(node)
        near.shares, far.shares = node.shares[:-1], node.shares[-1:]
        plain = _plain(far) if len(node.shares) > 1 else far
        plain.shares = tuple(_enough(plain.shape, share, getattr(node, 'least', 42)) for share in plain.shares)
        out = [(b, _off(node.baked, b)) for b, _ in simplified(near) + simplified(plain)]
        return out if plain is far else [*out[:-1], (out[-1][0], max(out[-1][1], THREADS_GONE))]
    pack._simplified = with_a_plain_one


def _enough(shape: Shape, share: float, least: int) -> float:
    """A brow is so small that its share would be nothing at all."""
    share = max(share, min(1.0, least / shape.tris))
    while share < 1 and share * shape.tris < 200 and simplify(shape, share).tris < 12:
        share = min(1.0, share * 1.4)
    return share


def _off(fine, coarse) -> float:
    """How far a copy is off, metres, where anybody can see it. The one point that is lost at the bottom of a sleeve
    would otherwise keep the best copy of the whole person in the picture as far as the street."""
    find = BVHTree.FromPolygons(coarse.position.tolist(), coarse.index.reshape(-1, 3).tolist()).find_nearest
    points = fine.position[fine.mask[:, 0] > 0.25]
    if not len(points):
        points = fine.position
    return float(np.quantile([find(p)[3] for p in points[::max(1, len(points) // 1500)].tolist()], 0.97))


def _shade(node, others, f, i: int) -> None:
    b = node.baked
    p, n = node.place(b.position), b.normal @ node.turn.T
    seen = np.ones(len(p))
    if node.draw == 'set':
        world = blockers([(p, b.index)] + [(o.place(o.baked.position), o.baked.index) for o in others], f['ground'])
        own = blockers([(p, b.index)]) if node.touch < 1 else None
        reach = 0.17

        def look(at, way):
            here = openness(at, way, world, reach, f['rays'])
            alone = here if own is None else openness(at, way, own, reach, f['rays'])
            return alone + (here - alone) * node.touch, here
        seen = shade(b, p, n, look, reach * 0.45)
    b.mask = wear(node.shape, b, p, n, seen, edge=f['edge'], wear=f['wear'], dust=f['dust'], grime=f['grime'], seed=11 + i)
    if node.name.endswith('head'):
        # The bottom of an eye socket is shut in by the lids that belong into it, and would be a black hole.
        b.mask[:, 0], b.mask[:, 2] = np.maximum(b.mask[:, 0], 0.4), np.minimum(b.mask[:, 2], 0.5)
        for i in (0, 2):
            b.mask[:, i] = evened(b.mask[:, i], b.position, b.index, 4)
    elif '.mouth.' in f'.{node.name}':
        b.mask[:, 0] = evened(b.mask[:, 0], b.position, b.index, 1)


def _facing(count: int, *edges) -> np.ndarray:
    """Which way skin looks at each point of the ring; `edges` are normals and the points they belong to."""
    way = sum(np.stack([np.bincount(on, normal[:, c], count) for c in range(3)], 1) for normal, on in edges)
    return way / np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-9)


def _matched(node, person: Person) -> None:
    """Along the ring where a mouth meets the face, both have the same shade and look the same way: one sees no seam."""
    head = next(n for n in person.nodes if n.name.endswith('head') and n.name == person.name + 'head')
    k = person.frame.body.head
    ring = (person.head.ring / CM - ATLAS) * k * CM + person.frame.skull * CM
    def nearest(p):
        d = np.linalg.norm(p[:, None] - ring[None], axis=2)
        return d.argmin(1), d.min(1)
    which, far = nearest(head.baked.position)
    rows = far < 2e-4
    value = np.stack([head.baked.mask[rows & (which == i)].mean(0) if (rows & (which == i)).any() else np.full(4, np.nan) for i in range(len(ring))])
    good = ~np.isnan(value[:, 0])
    value = np.stack([np.interp(np.arange(len(ring)), np.flatnonzero(good), value[good, c], period=len(ring)) for c in range(4)], 1)
    b = node.baked
    which, far = nearest(b.position)
    edge, on, face = far < 2e-4, nearest(head.baked.position[rows])[0], head.baked.normal
    if node is person.mouths[0]:                                   # the closed one is there most of the time: the face goes along with it
        face[rows] = _facing(len(ring), (face[rows], on), (b.normal[edge], which[edge]))[on]
    # Where the face has no corner at a point of the ring, the mouth keeps its own.
    b.normal[edge] = _facing(len(ring), (face[rows], on), (b.normal[edge] * 1e-3, which[edge]))[which[edge]]
    own = np.stack([b.mask[(which == i) & (far < 2e-4)].mean(0) if ((which == i) & (far < 2e-4)).any() else value[i] for i in range(len(ring))])
    share = np.clip(1 - far / (0.016 * k), 0, 1)[:, None] ** 1.5
    b.mask = np.clip(b.mask + (value - own)[which] * share, 0, 1)
    b.mask[far < 2e-4] = value[which[far < 2e-4]]
    head.baked.mask[rows] = value[nearest(head.baked.position)[0][rows]]
