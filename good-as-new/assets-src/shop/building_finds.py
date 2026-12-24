"""What fills the place of a lost tile. Nobody had the right one, everybody had something."""
import numpy as np

from lib import *
from lib.lean import face, ink

from shop.building_hand import drawn, write
from shop.building_parts import nail, screw, tile
from shop.building_skin import blot, box_


def pocket(size=0.194) -> np.ndarray:
    return box_(-size / 2, size / 2, -size / 2, size / 2)


def oil_tin_tile() -> Shape:
    """A tin cut open, hammered flat and nailed on. The stork was printed upside down on it, or is now."""
    plate_ = tile(pocket(0.206), (0.6, -0.9), 0.0085, 0.0035, 0.002).material('sheet', 'mustard', 0.2)
    band = face(box_(-0.1, 0.1, -0.072, -0.028), 0.0126).material('paint', 'tomato')
    word = ink('LEYLEK', 0.026, 'slab', fine=0.3, y=0.0131).move(0, 0, 0.05).material('paint', 'cream')
    bird = [face(blot((0.005, 0.03), 0.075, 0.034, 4, 0.05, 20, 11), 0.0127).material('paint', 'white')]
    bird += [face(np.array(q), y).material('paint', c) for q, y, c in (
        (((-0.03, 0.036), (-0.036, 0.03), (-0.05, 0.058), (-0.042, 0.066)), 0.0128, 'white'), (((-0.05, 0.062), (-0.046, 0.066), (-0.082, 0.05)), 0.0129, 'tomato'),
        (((0.012, 0.02), (0.045, 0.036), (0.052, 0.022)), 0.0131, 'oil_black'), (((0.002, 0.016), (0.005, 0.016), (0.008, -0.026), (0.005, -0.026)), 0.0128, 'tomato'))]
    pins = [nail(0.003, 0.004).move(x, 0.0115, z) for x in (-0.09, 0.088) for z in (-0.092, 0.09)]
    return join(join(plate_, band, word, *bird).turn(y=178), *pins)


def lid_tile() -> Shape:
    """A lid of a round tin, pressed into the wet mortar where a square was missing."""
    bed = face(pocket(), 0.002).material('concrete', 'grey_warm')
    lid = lathe([(0.088, 0), (0.09, 0.012), (0.083, 0.015), (0.076, 0.011), (0.05, 0.0115), (0.046, 0.0135), (0, 0.0135)], sides=22, wobble=0).smooth(30)
    word = ink('NANE', 0.024, 'brush', fine=0.3, y=0.0141).material('paint', 'cream')
    return join(bed, lid.material('paint', 'green_dark', 0.1).wear(bare=1.6).move(0.003, 0, -0.002), word).turn(y=-14)


def eye_tile() -> Shape:
    """The blue glass eye against evil looks, a shard of it missing."""
    bed = face(pocket(), 0.001).material('concrete', 'grey_warm')
    rings = [(0.062, 0.0, 'blue'), (0.039, 0.011, 'white'), (0.026, 0.0125, 'blue_pale'), (0.013, 0.0135, 'oil_black')]
    whole = lathe([(0.062, 0), (0.063, 0.007), (0.055, 0.011), (0, 0.0115)], sides=18, wobble=0).smooth(50).material('lens', 'blue', 0.4)
    eye = [face(disc(r, 14), y + 0.0008).material('lens', c, 0.4) for r, y, c in rings[1:]]
    gone = face([(0.032, 0.03), (0.062, 0.02), (0.07, 0.052), (0.04, 0.066)], 0.0128).material('concrete', 'grey_warm')
    return join(bed, join(whole, *eye, gone).move(0.004, 0, 0.003))


def number_plate() -> Shape:
    """Half an old number plate over two missing tiles. The other half is anybody's guess."""
    plate_ = tile(np.array([(-0.2, -0.058), (0.188, -0.061), (0.196, -0.02), (0.186, 0.02), (0.194, 0.059), (-0.2, 0.056)]), (0.4, 0.3), 0.008, 0.004, 0.003)
    plate_.material('sheet', 'cream', 0.1).wear(bare=1.4)
    word = ink('91 AY 5', 0.07, 'plate', fine=0.35, y=0.0126).move(0.015, 0, 0).material('paint', 'oil_black')
    return join(plate_, word, *[screw(0.008).move(x, 0.0118, z) for x in (-0.18, 0.165) for z in (0.036, -0.038)]).turn(y=1.6)


def slate_tile() -> Shape:
    """A piece of a child's slate; the sum on it was never finished."""
    piece = tile(pocket(0.19), (-0.7, 0.8), 0.0, 0.0085, 0.003).material('tile', 'charcoal', -0.5)
    return join(piece, write('7×8=5', 0.045, 0.004, 3).move(0.0, 0.0095, 0.02).material('plaster', 'chalk', -0.5))


def scrape(side_a: float, b: float, long: float, colour: str, seed: int, y=0.0112) -> Shape:
    """A car that came in too fast. Paint on the corner, a little of every colour that ever did."""
    rng = chance('scrape', seed)
    parts = []
    for k in range(3):
        l = long * rng.uniform(0.45, 1)
        q = [(side_a + rng.uniform(-0.02, 0.05), b + k * 0.011), (side_a + l * 0.5, b + k * 0.011 + rng.normal(0, 0.004)), (side_a + l, b + k * 0.011 + rng.normal(0, 0.007))]
        parts.append(drawn(np.array(q), rng.uniform(0.004, 0.011), seed * 7 + k))
    return join(parts).move(0, y, 0).material('paint', colour)
