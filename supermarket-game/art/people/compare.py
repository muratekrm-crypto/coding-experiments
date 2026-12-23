"""Our clips beside those of the free libraries, as drawn puppets, to judge pace and weight:

    node tools/fetch-sources.mjs ual1 ual2
    python art/people/compare.py /tmp/walk.png walk_easy ual1:Walk_Loop     one row for each
    python art/people/compare.py ual1                                       what is in a library

Needs no render slot. The libraries are a measure only, nothing of them goes into the game."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, 'clips')]

import numpy as np  # noqa: E402

import acts  # noqa: E402
import puppet  # noqa: E402
from act import RIG  # noqa: E402
from retarget import Library  # noqa: E402
from rig import Build  # noqa: E402

CELLS = 12


def moves(name, made={}):
    """World turns and places of the pelvis, of `clip` or `library:clip`."""
    source, _, clip = name.rpartition(':')
    if not source:
        c = acts.make(clip)
        return c.world, c.pelvis
    if source not in made:
        made[source] = Library(RIG, source)
    return made[source].clip(clip)


def main():
    out, *names = sys.argv[1:]
    if not names:
        print('\n'.join(Library(RIG, out).glb.clips()))
        return
    rows = []
    for name in names:
        world, pelvis = moves(name)
        frames = np.linspace(0, len(world) - 1, CELLS).round().astype(int)
        rows.append(puppet.strip(RIG, Build(RIG), world, pelvis, list(frames), title=name))
    puppet.stack(rows, out)


if __name__ == '__main__':
    main()
