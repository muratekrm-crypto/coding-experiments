"""Drawings instead of grains: four masks that the shader paints with inks."""
import sys
from pathlib import Path

from field import N
from layers import Layer, layer

sys.path.append(str(Path(__file__).parents[1] / "people"))

import mouth as mouths  # noqa: E402


@layer("mouth", 1)
def mouth():
    """The mouths of all people, four in a row: art/people/mouth.py."""
    return Layer(drawn=mouths.layer(N))
