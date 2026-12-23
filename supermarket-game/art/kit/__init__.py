"""The workshop: building blocks, shade, checks and pictures for every solid thing in the game. See art/README.md."""
import bpy  # noqa: F401  (mathutils only exists once bpy is loaded)

from .hardware import *          # noqa: F401,F403
from .labels import *            # noqa: F401,F403
from .letters import *           # noqa: F401,F403
from .mesh import CLOTH, GLASS, LABEL, LAMP, Part  # noqa: F401
from .piece import *             # noqa: F401,F403
from .shapes import *            # noqa: F401,F403
from .wear import *              # noqa: F401,F403
