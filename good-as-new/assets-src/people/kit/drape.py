"""Cloth that goes its own way: a skirt to the floor, a veil. What is drawn is sewn from as many layers as one likes,
and hangs on a coarse `Net` of knots, a few columns wide and a few rows long, each of them a bone. The game lets the
knots fall (src/world/people/puppet-drape.ts). Centimetres of the body.

    net = Net('skirt', columns=14, rows=4, place=lambda a, t, out: …, by={'hips': 0.4, 'waist': 0.6})
    net.bones(skeleton)
    felt = net.layer(sides=64, rows=8, t=(0.0, 0.8), out=lambda a, s: 1.4)

`a` runs round the body in turns, 0 in front, going to the right hand; on something that isn't round it runs from 0 at
the right edge to 1 at the left one. `t` runs from the band, 0, to the longest edge, 1. `out` is how far above the net.
"""
from dataclasses import dataclass
from typing import Callable

import numpy as np

from hands.sculpt import CM
from lib import Shape, join
from lib.shape import unit
from people.kit.frame import hold


@dataclass
class Net:
    name: str
    columns: int
    rows: int
    place: Callable                        # (a, t, out) as arrays, to places in cm
    by: dict                               # who holds the band, and how much of it
    starch: tuple                          # how much each row stands as it was sewn, per small step of the game
    round: bool = True
    hinge: str | None = None               # a bone that the band turns with when it slides

    def _across(self) -> np.ndarray:
        return np.arange(self.columns) / (self.columns if self.round else self.columns - 1)

    def knots(self) -> np.ndarray:
        """Columns × rows + 1 × xyz; the first row is the band."""
        a, t = np.meshgrid(self._across(), np.arange(self.rows + 1) / self.rows, indexing='ij')
        return self.place(a, t, np.zeros_like(a))

    def bones(self, skeleton, parent='hips') -> None:
        for c, column in enumerate(self.knots()):
            for r in range(1, self.rows + 1):
                way = unit(column[r] - column[r - 1])
                skeleton.bone(f'{self.name}_{c}_{r}', column[r] * CM, (column[r] + way * 3) * CM, parent, (0, 0, -1) if abs(way[2]) < 0.9 else (0, 1, 0))

    @property
    def told(self) -> dict:
        """What the game has to know: goes on the node as `drape`."""
        band = (self.knots()[:, 0] * CM).reshape(-1)
        return dict(net=self.name, columns=self.columns, rows=self.rows, round=self.round, band=[round(float(x), 4) for x in band], by=self.by, starch=list(self.starch),
                    **({'hinge': self.hinge} if self.hinge else {}))

    def hung(self, shape: Shape, a, t) -> Shape:
        """Weights for points that lie at `a` and `t`: between the four knots round them."""
        a, t = np.asarray(a, float).reshape(-1), np.clip(np.asarray(t, float).reshape(-1), 0, 1) * self.rows
        u = (a % 1.0) * self.columns if self.round else np.clip(a, 0, 1) * (self.columns - 1)
        c = np.minimum(np.floor(u).astype(int), self.columns - (1 if self.round else 2))
        r = np.minimum(np.floor(t).astype(int), self.rows - 1)
        x, y = u - c, t - r
        out: dict = {}
        def put(name, where, much):
            out.setdefault(name, np.zeros(len(a)))[where] += much[where]
        for dc, wide in ((0, 1 - x), (1, x)):
            for dr, long in ((0, 1 - y), (1, y)):
                column, row = (c + dc) % self.columns, r + dr
                for key in np.unique(column * 100 + row):
                    where = column * 100 + row == key
                    if key % 100 == 0:
                        for name, share in self.by.items():
                            put(name, where, wide * long * share)
                    else:
                        put(f'{self.name}_{key // 100}_{key % 100}', where, wide * long)
        return hold(shape, **out)

    def layer(self, sides: int, rows: int, t, out, hem=(), edge=None, across=(0.0, 1.0)) -> Shape:
        """One layer of cloth. `t` is where it begins and ends, numbers or functions of `a`; `out(a, s)` how far it stands
        off, `s` from 0 at its upper edge to 1 at its lower one. `hem` goes on from there: (cm further down, cm further
        in) for each more row, so that cloth has a thickness and an inside. `edge` cm along the lower edge are bound."""
        a = np.arange(sides) / sides if self.round else np.linspace(*across, sides)
        begins, ends = (np.broadcast_to(one(a) if callable(one) else one, a.shape).astype(float) for one in t)
        s = np.linspace(0, 1, rows + 1)
        long = np.linalg.norm(np.diff(self.place(a[:1], np.array([0.0, 1.0]), np.zeros(2)), axis=0))
        if edge is not None:
            s = np.append(s[:-1], [1 - edge / long / (ends - begins).mean(), 1.0])
        ts = [begins + (ends - begins) * k for k in s] + [ends + down / long for down, _ in hem]
        outs = [np.broadcast_to(out(a, k), a.shape) for k in s] + [out(a, 1.0) - into for _, into in hem]
        ts, outs = np.array(ts), np.array(outs)
        p = self.place(np.broadcast_to(a, ts.shape), ts, outs)
        shape = Shape.grid(p * CM, False, self.round).smooth(80)
        if self._inside_out(p, shape):
            shape._turn_inside_out()
        if edge is not None:
            shape.point['bare'] = np.repeat(np.arange(len(ts)) >= len(ts) - 2, len(a)).astype(float)
        return self.hung(shape, np.broadcast_to(a, ts.shape), ts)

    def _inside_out(self, p, shape: Shape) -> bool:
        more = self.place(np.array([0.31]), np.array([0.5]), np.array([5.0])) - self.place(np.array([0.31]), np.array([0.5]), np.array([0.0]))
        near = np.argmin(np.linalg.norm(shape.face_centres() / CM - self.place(np.array([0.31]), np.array([0.5]), np.array([0.0])), axis=1))
        return float(shape.face_normals()[near] @ more[0]) < 0

    def on(self, shape: Shape, a: float, t: float) -> Shape:
        """Something small and stiff that is sewn to it at one place."""
        return self.hung(shape, np.full(len(shape.v), a), np.full(len(shape.v), t))

    def stitches(self, line, out, half=0.32, long=0.62, colour='wool_cream', craft='rope') -> Shape:
        """A running stitch that is meant to be seen: `line` are places (a, t), one for each stitch, `out(a, t)` the cloth.
        Each is a small ridge of four faces: there are a hundred of them on a hem."""
        line, parts = np.asarray(line, float), []
        for (a0, t0), (a1, t1) in zip(line, line[1:]):
            q = np.array([(a0 + (a1 - a0) * long * k, t0 + (t1 - t0) * long * k) for k in (0, 0.5, 1)])
            begin, top, end = self.place(q[:, 0], q[:, 1], np.array([out(a, t) for a, t in q]) + [-0.10, 0.42, -0.10])
            away = unit(top - self.place(q[1:2, 0], q[1:2, 1], np.array([out(*q[1]) - 3.0]))[0])
            aside = unit(np.cross(end - begin, away)) * half
            foot = top - away * 0.46
            one = Shape.from_faces(np.array([begin, end, foot + aside, foot - aside, top]) * CM, [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4]])
            if one.face_normals()[0] @ away < 0:
                one._turn_inside_out()
            parts.append(self.on(one.smooth(120), *q[1]))
        return join(parts).material(craft, colour).wear(0, 0.6)
