"""The shop itself: walls, floor, pit, loft, shutters, roof, wires. Everything else stands in it.

The plan is docs/shop.md; the places are in building_plan.py. Coordinates in this pack are those of the
shop, so nothing has to be moved when it is loaded.
"""
from lib import Pack

from shop import building_copies as copies
from shop import building_dark as dark
from shop import building_floor as floor
from shop import building_loft as loft
from shop import building_post as post
from shop import building_roof as roof
from shop import building_shutter as shutter
from shop import building_walls as walls
from shop import building_wires as wires

PACK = 'shop_building'
LIMIT = 100_000


def build(pack: Pack) -> None:
    walls.right_wall(pack)
    walls.left_wall(pack)
    walls.back_wall(pack)
    walls.door_wall(pack)
    dark.dark_bay(pack)
    floor.build(pack)
    roof.build(pack)
    loft.build(pack)
    post.post(pack)
    shutter.build(pack)
    wires.build(pack)
    copies.coarser(pack)
    pack.finish(ground=None, reach=0.4, grime=1.0, dust=0.9)
