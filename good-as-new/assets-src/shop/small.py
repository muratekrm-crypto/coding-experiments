"""What a hand can take in the shop, and what somebody can sit on. The places are where the things of the shop are."""
from lib import Pack

from shop.things import REGIONS
from shop.things_spare import coarser, spare

PACK = 'shop_small'
LIMIT = 58_000


def build(pack: Pack) -> None:
    aside = Pack('aside')
    for region in REGIONS:
        region.build(aside, pack)
    spare(pack, 0.0008)
    coarser(pack)
    pack.finish(ground=None, reach=0.2, grime=0.9, dust=0.7)
