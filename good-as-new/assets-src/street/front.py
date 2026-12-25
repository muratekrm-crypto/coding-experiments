"""What one sees through the open shutter of No. 14, and what the street sees when it looks back.

Our front, the ground, Doktor Cengiz straight across with the shut shop and the scrapyard beside him are
finished. Everybody else in the street stands here as a plain house with the right door in the right place
(`row-<plot>`), and so does the tree (`node:tree`), until somebody builds them for good. The plan is
docs/shop.md, "The street"; coordinates are those of the shop, so nothing has to be moved.

By day `lamp:neon` and `lamp:rival` burn. In the evening `lamp:front` comes on, and `glow:sign`, `glow:rival`,
`glow:rival_home`, `glow:tea`, `glow:tea_home`, `glow:cook`, `glow:seats_home` and `glow:town` are shown:
our own board, and windows behind which somebody is at home. The two that are large want a third of the strength.

    python assets-src/build.py street_front
    node tools/shot.mjs --page assets-src/street/bench/index.html --cam engine,out,back --light morning,evening
"""
from lib import Pack

from street import front_air as air, front_far as far, front_ghost as ghost, front_ground as ground, front_ours as ours, front_rival as rival, front_row as row, front_scrap as scrap, front_things as things, front_tree as tree

PACK = 'street_front'
LIMIT = 116_000                         # 6,000 of them for the leaves of the mulberry


def build(pack: Pack) -> None:
    for part in (ground, ours, things, rival, ghost, scrap, row, tree, air, far):
        part.build(pack)
    # Whoever stands under the arch needs neither the leaves of our mulberry nor every handle in Riza's rack.
    pack.lods('row-*', 0.5)
    pack.lods('scrap-doors', 0.5)
    pack.lods('front-geranium', 0.4)
    pack.finish(ground=None, reach=0.6, rays=16, grime=0.9, dust=0.7)
