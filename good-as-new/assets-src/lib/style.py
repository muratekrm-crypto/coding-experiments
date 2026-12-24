"""Names of craft materials and colours, read straight from docs/style.md.

Models only ever speak in names. A pack stores the names too, so moving a row of the palette never
breaks a pack that is already built.
"""
import re
from pathlib import Path

import numpy as np

STYLE_MD = Path(__file__).resolve().parents[2] / 'docs' / 'style.md'

GLOW, CLEAN, STROKES = 1, 2, 4
FIRST_SLOT = 240


def _section(text: str, number: int) -> str:
    found = re.search(rf'^## {number}\..*?(?=^## |\Z)', text, re.M | re.S)
    if not found:
        raise RuntimeError(f'{STYLE_MD} has no section {number}')
    return found[0]


def _read():
    text = STYLE_MD.read_text(encoding='utf-8')
    rows = re.findall(r'^\| (\d+) \| `(\w+)` \|', _section(text, 2), re.M)
    materials = {name: int(index) for index, name in rows}
    if sorted(materials.values()) != list(range(len(rows))) or len(rows) > 32:
        raise RuntimeError('style.md: the material table has to count from 0 to 31 at most')

    colours = _section(text, 3)
    palette: dict[str, str] = {}
    # Either `name` 2E6A8E, or, for a car's own colour, `6E2230` (`sour_cherry`).
    for match in re.finditer(r'`(\w+)` ([0-9A-F]{6})\b|`([0-9A-F]{6})` \(`(\w+)`\)', colours):
        name, value = (match[1], match[2]) if match[1] else (match[4], match[3])
        palette.setdefault(name, value)
    slots = re.search(r'Slots 240 to 247[^`]*`([^`]+)`', colours)
    if not slots or not palette:
        raise RuntimeError('style.md: palette or slots not found in section 3')
    return materials, palette, [s.strip() for s in slots[1].split(',')]


MATERIALS, PALETTE, SLOTS = _read()

# What an empty slot shows in previews. A pack can say better with `pack.slots(...)`.
SLOT_DEFAULTS = {'paint_a': 'cream', 'paint_b': 'turquoise', 'trim': 'chrome', 'cloth_a': 'overall_blue',
                 'cloth_b': 'wool_grey', 'skin': 'skin_2', 'hair': 'hair_grey', 'extra': 'mustard'}

# A surface is (material, colour, shine -1..1, flags). Faces hold an index into this list.
surfaces: list[tuple[str, str, float, int]] = []
_index: dict[tuple, int] = {}


def _suggest(name: str, known) -> str:
    import difflib
    close = difflib.get_close_matches(name, known, 3)
    return f", did you mean {' or '.join(close)}?" if close else f'. Known: {", ".join(known)}'


def surface(material: str, colour: str, shine: float = 0.0, flags: int = 0) -> int:
    if material not in MATERIALS:
        raise ValueError(f"no material '{material}'{_suggest(material, MATERIALS)}")
    if colour not in PALETTE and colour not in SLOTS:
        raise ValueError(f"no colour '{colour}'{_suggest(colour, [*PALETTE, *SLOTS])}")
    if not -1 <= shine <= 1:
        raise ValueError(f'shine goes from -1 (duller) to 1 (shinier), not {shine}')
    key = (material, colour, round(shine, 2), flags)
    if key not in _index:
        _index[key] = len(surfaces)
        surfaces.append(key)
    return _index[key]


# Surfaces that go over into others from point to point, by the point mask `hue`: 0 the first, 1 the last.
soaked: dict[int, tuple[int, ...]] = {}
_soaked: dict[tuple[int, ...], int] = {}


def soaking(*steps: int) -> int:
    """A number for faces that go over from one surface into another. The card draws the way from one
    corner's colour to the next one's, but it knows only one craft for a triangle."""
    if len({(surfaces[one][0], surfaces[one][3]) for one in steps}) > 1:
        raise ValueError(f'only colour and shine can change from point to point, not {[surfaces[one] for one in steps]}')
    if steps not in _soaked:
        _soaked[steps] = len(surfaces)
        soaked[len(surfaces)] = steps
        surfaces.append(surfaces[steps[0]])
    return _soaked[steps]


def halfway(one: str, other: str) -> str:
    """The colour of the palette that lies nearest to the middle between two."""
    def look(name: str) -> np.ndarray:                                     # a tint that belongs to neither is worse than a wrong lightness
        r, g, b = np.sqrt(linear(name))
        return np.array([(r + g + b) / 3, (r - b) * 1.5, (g - (r + b) / 2) * 3])
    a, b = look(one), look(other)
    middle, far = (a + b) / 2, np.linalg.norm(a - b)
    near = min(PALETTE, key=lambda name: np.linalg.norm(look(name) - middle))
    return near if np.linalg.norm(look(near) - middle) < far * 0.3 else other


def linear(colour: str, slots: dict[str, str] | None = None) -> tuple[float, float, float]:
    """The colour in linear light, for previews."""
    if colour in SLOTS:
        colour = (slots or {}).get(colour, SLOT_DEFAULTS[colour])
    value = PALETTE[colour]
    srgb = [int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)
