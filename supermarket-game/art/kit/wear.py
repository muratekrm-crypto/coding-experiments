"""Wear by hand: one or two marks a piece, placed where hands, feet and cartons hit it. Never scattered by chance."""
from __future__ import annotations

import math

from .hardware import facing
from .mesh import unit
from .shapes import decal, near


def chip(part, corner, size, mat, tilt=(0, 0, 0), slot=0):
    """Knocks a corner off. corner: the point at the corner; size: how far the break runs in; mat: what shows underneath."""
    lo, hi = part.bounds()
    c = [(a + b) / 2 for a, b in zip(lo, hi)]
    n = unit(tuple((1 if q > m else -1) + t for q, m, t in zip(corner, c, tilt)))
    p = tuple(q - k * size / math.sqrt(3) for q, k in zip(corner, n))
    return part.slice(p, n, mat, slot)


def nick(part, point, normal, depth, mat, slot=0):
    """Shaves a flat off an edge: point on the edge, normal pointing out of it."""
    n = unit(normal)
    return part.slice(tuple(p - k * depth for p, k in zip(point, n)), n, mat, slot)


def dent(part, at, radius, depth, way):
    """Pushes the surface in round a point. The part needs points there: tins and sheets with loops."""
    w = unit(way)

    def f(x, y, z):
        d = math.dist((x, y, z), at)
        if d >= radius:
            return x, y, z
        k = depth * (0.5 + 0.5 * math.cos(math.pi * d / radius))
        return x + w[0] * k, y + w[1] * k, z + w[2] * k
    return part.warp(f)


def tilt(part, degrees, about, axis="y"):
    """A sign or tag that hangs a degree off."""
    return part.turn(axis, degrees, about)


def sag(part, depth, x):
    """A board that has carried tins for forty years. x: span between its supports. Needs a loop in the middle."""
    a, b = x

    def f(px, py, pz):
        t = max(0.0, min(1.0, (px - a) / (b - a)))
        return px, py, pz - depth * 4 * t * (1 - t)
    return part.warp(f)


def flake(at, size, way="front", mat="steel_dark", seed=0, name="flake"):
    """A place where enamel or paint has jumped off: a small dark island a hair above the surface. Near version only."""
    if not near():
        return None
    pts = []
    for k in range(7):
        a = 2 * math.pi * k / 7
        r = size * (0.80 + 0.20 * math.sin(k * 2.4 + seed * 1.7))
        pts.append((r * math.cos(a) * 1.3, r * math.sin(a), 0.0005))
    return facing(decal(pts, "top", mat, name=name), way).at(*at)


__all__ = ["flake", "chip", "nick", "dent", "tilt", "sag"]
