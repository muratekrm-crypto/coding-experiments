#!/usr/bin/env python3
"""The light of the style corner: python assets-src/light/corner.py [--draft | --check]

    door    the sky, through the door and dimly through the milky roof sheets
    bounce  the morning sun, off the yard and the floor, and through the milky sheets
    tubes   the tube over the engine
    fire    the bare bulb over the stool and the lamp on the bench
"""
import sys
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[1]
sys.path[0] = str(ASSETS)

from build import use_blender  # noqa: E402

use_blender()

from lib.light import LightScene, main  # noqa: E402

LEFT, RIGHT, BACK, FRONT, TOP = -2.6, 2.9, -5.2, 5.0, 4.0
LONG, WIDE = FRONT - BACK, RIGHT - LEFT
SUN = 152, 24              # as in the light state `morning`
MILKY = 0.3                # share of the light that comes through the roof sheets


def corner(s: LightScene) -> None:
    s.pack('corner_room')
    s.leave_out('floor-spills')      # the corner has decals instead

    s.still('still', fine=46, smallest=0.55)
    s.finer('bench-top', fine=130)
    s.finer('bench-frame', 'shelf-boards', 'basin', 'bench-lamp', fine=60)
    s.finer('pit', 'yard', 'shutter-drum', 'shutter-guides', 'shutter-rail', 'pit-plank-*', fine=40)
    s.finer('roof-beams', 'roof-timbers', 'stove-pipe', fine=20)
    # Thin, or a thousand little faces: the volume does as well there.
    s.finer('*chain*', '*slings', '*hooks', '*clips', '*irons', '*pegs', '*cord', '*lead', '*stay', '*brackets', 'cables', 'water-pipe', fine=0)

    wall = {'up': (0, 1, 0), 'high': TOP + 0.08}
    s.sheet('floor', 'floor-slab', 'floor-below', 'floor-patches', 'floor-chalk', 'threshold', 'drain', 'pit-frame',
            at=(LEFT, 0, FRONT + 0.28), right=(1, 0, 0), up=(0, 0, -1), wide=WIDE, high=LONG + 0.3, fine=66)
    s.sheet('right', 'wall-right-*', 'wall-grout', at=(RIGHT, 0, BACK), right=(0, 0, 1), wide=LONG, fine=58, **wall)
    s.sheet('left', 'wall-left-*', 'wall-grout', at=(LEFT, 0, FRONT), right=(0, 0, -1), wide=LONG, fine=52, **wall)
    s.sheet('front', 'wall-door-tiles', 'wall-door-plaster', 'wall-door-bricks', 'wall-grout',
            at=(RIGHT, 0, FRONT), right=(-1, 0, 0), wide=WIDE, fine=42, **wall)
    s.sheet('back', 'wall-back-*', 'wall-grout', at=(LEFT, 0, BACK), right=(1, 0, 0), wide=WIDE, fine=34, **wall)
    s.sheet('roof', 'roof-sheets', at=(LEFT - 0.1, TOP, BACK - 0.12), right=(1, 0, 0), up=(0, 0, 1), wide=WIDE + 0.2, high=LONG + 0.8, fine=22)
    s.sheet('shutter', 'shutter-curtain', 'shutter-sign', at=(1.56, 2.33, FRONT - 0.11), right=(-1, 0, 0), up=(0, 1, 0), wide=3.52, high=1.06, fine=48)
    s.sheet('board', 'tool-board', 'tool-shadows', at=(RIGHT - 0.04, 1.08, -2.85), right=(0, 0, 1), up=(0, 1, 0), wide=1.98, high=0.96, fine=64)

    # The street: its ground, the houses across, and our own row, with the shop closed all round.
    s.outside((-40, -0.06, 19.8), (40, -0.06, 19.8), (40, -0.06, 5.3), (-40, -0.06, 5.3), bright=0.2)
    s.outside((-40, -0.06, 19.8), (-40, 5.2, 19.8), (40, 5.2, 19.8), (40, -0.06, 19.8), bright=0.4)
    left, right, back, front, low, top = LEFT - 0.2, RIGHT + 0.2, BACK - 0.2, FRONT + 0.27, -1.6, TOP + 0.2
    door = -2.1, 1.7, 3.4
    for a, b, c, d in ((-40, door[0], -0.1, 5.5), (door[1], 40, -0.1, 5.5), (door[0], door[1], door[2], 5.5)):
        s.outside((a, c, front), (b, c, front), (b, d, front), (a, d, front), bright=0.4)
    s.outside((left, top, back), (right, top, back), (right, top, front), (left, top, front), bright=0.1)
    for x in (left, right):
        s.outside((x, low, back), (x, top, back), (x, top, front), (x, low, front), bright=0.1)
    s.outside((left, low, back), (right, low, back), (right, top, back), (left, top, back), bright=0.1)
    s.outside((left, low, back), (right, low, back), (right, low, front), (left, low, front), bright=0.1)

    s.opening(at=(-1.9, 0, FRONT + 0.27), across=(3.4, 0, 0), up=(0, 2.45, 0))
    s.sky('sky', {'door': 1})
    s.sun('sun', {'bounce': 1}, *SUN)
    # Under the same sky the sun gives a level sheet 0.41 of what it gives one that faces it.
    s.panel('roof', {'door': MILKY, 'bounce': MILKY * 0.41}, 'roof-milky')
    s.lamp('tube', {'tubes': 1}, {'tube-light-lit': 2.2})
    s.lamp('bulbs', {'fire': 1}, {'bare-bulb-glass': 1.0, 'bench-lamp-bulb': 0.5})

    s.volume((LEFT + 0.12, 0.08, BACK + 0.12), (RIGHT - 0.12, 3.7, FRONT + 0.1), step=0.26)


if __name__ == '__main__':
    main('corner', corner)
