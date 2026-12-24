"""The floor plan as this building uses it. The numbers come from src/content/places/shop.ts, which is
the contract; building_check.py compares the finished pack with that file. What is only decided here
(beams, windows, rails) stands below.

Walls are drawn flat, as somebody inside the room sees them: `a` along the wall to the right, `b` up.
"""
import numpy as np

from lib import *
from lib.chance import noise
from lib.shape import aiming, direction

LEFT, RIGHT, BACK, FRONT = -2.6, 2.9, -7.4, 5.0
DARK_LEFT, DARK_BACK = -6.1, -2.2
TOP, TILED = 4.0, 1.5
THICK = 0.27                                    # of the outer walls
DOOR = (-1.9, 1.5, 3.0)                         # from x, to x, height
DARK_DOOR = (-5.7, -3.0, 2.8)
SKYLIGHT = (-2.1, 2.4, -3.0, -1.5)              # from x, to x, from z, to z
POST = (-2.6, 1.4, 0.34)                        # x, z, width
LOFT, LOFT_EDGE = 2.3, -5.0
STAIRS = (-2.55, -1.85, -3.3, -5.0)             # x to x, foot and top in z
PIT = (-0.42, 0.42, -1.5, 2.6, 1.45, 3.6)       # x to x, z to z, depth, where the steps come out

# --- decided here ----------------------------------------------------------------------------------------
BEAMS = (-3.36, -1.18, 1.4, 3.66)               # concrete, across the room; the third rests on the post
BEAM_LOW, BEAM_HIGH, BEAM_WIDE = 3.54, 3.9, 0.24
LONG_BEAM_LOW = 3.42                            # over the post, along the gap between the bays
PURLINS = (-2.1, -0.6, 0.9, 2.4)                # timber on the beams, along the room
DARK_PURLINS = (-5.45, -4.3, -3.2)
RAIL = (0.2, 3.36, -3.72, 0.35)                 # x, lower edge, from z, to z
BACK_DOOR = (0.15, 1.05, 2.0)
STOVE_HOLE = (-1.2, 1.93, 0.066)                # x, y, radius, in the back wall
DRAIN = (0.98, -3.3)
DRIP = (2.1, -3.12)
NICHE = (0.24, 0.56, -0.82, -0.5, 0.15)        # z to z, y to y, depth, in the wall on the left
SINK = -4.6
# Windows as (a from, a to, b from, b to) on their wall.
WINDOWS = {'loft_1': (-1.72, -0.7, 2.93, 3.52), 'loft_2': (1.02, 1.8, 2.98, 3.5), 'office': (1.78, 2.28, 1.6, 1.96),
           'dark_1': (0.62, 1.5, 2.62, 3.2), 'dark_2': (-2.55, -1.62, 2.55, 3.18)}


class Side:
    """A wall one can draw on and hang things on."""

    def __init__(self, way: str, at: float, ends: tuple[float, float], seed: int):
        self.way, self.at, self.ends, self.seed = way, at, ends, seed
        self.turn = aiming(way)

    def bump(self, a, b) -> np.ndarray:
        """No wall was ever flat. Whatever hangs on it asks how far it stands out there. At its ends
        it is where the plan says, so that the next wall meets it."""
        p = np.stack([np.atleast_1d(a), np.atleast_1d(b), np.zeros(np.size(a))], 1).astype(float)
        end = np.clip(np.minimum(p[:, 0] - self.ends[0], self.ends[1] - p[:, 0]) / 0.3, 0, 1)
        return (0.0075 * noise(p, 1.3, self.seed) + 0.002 * noise(p, 0.37, self.seed + 1)) * end

    def world(self, a: float, b: float, out=0.0) -> np.ndarray:
        """A place on the wall, `out` metres into the room, in the coordinates of the shop."""
        p = self.turn @ np.array([a, out + float(self.bump(a, b)[0]), -b])
        return p + abs(direction(self.way)) * self.at

    def lay(self, shape: Shape) -> Shape:
        """Puts a drawing onto the wall: x is `a`, -z is `b`, y stands out into the room."""
        shape.warp(lambda p: p + np.outer(self.bump(p[:, 0], -p[:, 2]), [0, 1, 0]))
        return shape.transform(self.turn, abs(direction(self.way)) * self.at)

    def hang(self, shape: Shape, a: float, b: float, out=0.0, turn=0.0) -> Shape:
        """Hangs a thing that was made lying on its back. It stays straight, whatever the wall does."""
        shape.turn(y=turn).move(a, out + float(self.bump(a, b)[0]), -b)
        return shape.transform(self.turn, abs(direction(self.way)) * self.at)


# How `a` runs along each: z on the right, -z on the left, x at the back, -x at the door.
RIGHT_WALL = Side('-x', RIGHT, (BACK, FRONT), 3)
LEFT_WALL = Side('x', LEFT, (-DARK_BACK, -BACK), 5)
BACK_WALL = Side('z', BACK, (LEFT, RIGHT), 7)
DOOR_WALL = Side('-z', FRONT, (-RIGHT, -DARK_LEFT), 9)
DARK_WALL = Side('x', DARK_LEFT, (-FRONT, -DARK_BACK), 11)
DARK_BACK_WALL = Side('z', DARK_BACK, (DARK_LEFT, LEFT), 13)


def ground(x, z) -> np.ndarray:
    """How high the floor is at a place: swept hollow in the lanes, falling a little towards the drain."""
    x, z = np.broadcast_arrays(np.atleast_1d(x).astype(float), np.atleast_1d(z).astype(float))
    p = np.stack([x, np.zeros(len(x)), z], 1)
    away = (x - DRAIN[0]) ** 2 + (z - DRAIN[1]) ** 2
    return 0.005 * noise(p, 1.7, 21) + 0.0012 * noise(p, 0.45, 22) - 0.013 * np.exp(-away / 0.4)


def on_ground(shape: Shape) -> Shape:
    """Lets a flat drawing follow the floor."""
    return shape.warp(lambda p: p + np.outer(ground(p[:, 0], p[:, 2]), [0, 1, 0]))
