"""The modelling library. `from lib import *` in a model script gives everything in docs/assets.md."""
import os

# Several builders share this machine. Has to happen before numpy is loaded.
for _name in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS'):
    os.environ.setdefault(_name, '2')

import bpy  # noqa: E402, F401  (bmesh and mathutils only exist once this is loaded)
import numpy as np  # noqa: E402

from .arrange import circle_of, grid_of, row, scatter  # noqa: E402
from .cast import Lump, Solid, blob, lump, rod, rope, slab, slice_of, turned  # noqa: E402
from .chance import chance, noise, noise3  # noqa: E402
from .cloth import Cloth, rag  # noqa: E402
from .curves import (Curve, belt_line, circle, disc, hang, helix, lug, path, rect, rounded, spline,  # noqa: E402
                     stadium, star)
from .hardware import (bolt, bolt_circle, hinge, hose_clip, nut, rivet, seam, split_pin, studs, thread,  # noqa: E402
                       washer_of, weld)
from .lettering import text, wrap  # noqa: E402
from .masks import Mask, along, between, facing, near, patchy  # noqa: E402
from .ops import convex_hull, trim  # noqa: E402
from .pack import Pack  # noqa: E402
from .shape import Shape, join  # noqa: E402
from .sheet import Surface, dish, folded  # noqa: E402
from .skeleton import Skeleton  # noqa: E402
from .soft import belt, belt_on, cable, chain, cushion, hose, loom, spring, tyre  # noqa: E402
from .solids import (ball, box, cone, cylinder, fins, flange, gear, lathe, pipe, plate, pulley, ring,  # noqa: E402
                     sweep, tube)
