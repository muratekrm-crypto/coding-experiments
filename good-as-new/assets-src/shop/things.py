"""What stands, hangs, leans and lies in the shop and stays where it is, region by region.

Each region is a node of its own name with its things on it. The game draws a region as one, and
still knows where the vice is and what somebody would walk into (`solid`).
"""
from lib import Pack

from shop import things_bench as bench
from shop import things_dark as dark
from shop import things_left as left
from shop import things_loft as loft
from shop import things_middle as middle
from shop import things_office as office
from shop import things_right as right
from shop import things_sabri as sabri
from shop.things_spare import coarser, spare

PACK = 'shop_things'
LIMIT = 80_000
REGIONS = (bench, sabri, right, office, left, dark, loft, middle)


def build(pack: Pack) -> None:
    # A region puts its still things and its loose ones down together, because they lie on each other.
    aside = Pack('aside')
    for region in REGIONS:
        region.build(pack, aside)
    spare(pack, 0.0015)
    coarser(pack)
    pack.finish(ground=None, reach=0.3, grime=1.0, dust=0.9)
