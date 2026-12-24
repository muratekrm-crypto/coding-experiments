"""The fourteen things one patches with, and the rag. Ids as in `src/content/materials.ts`, three nodes for each:
`take:<id>` on the shelf, `piece_<id>` torn off it, `on_<id>` when it has become a repair."""
from lib import Pack
from tools import patches_hard as hard
from tools import patches_soft as soft
from tools.common import lay

PACK = 'materials'
LIMIT = 25_000

SOFT = ('tape', 'tube', 'wire', 'tie', 'tights', 'rope', 'rag')
HARD = ('soap', 'gum', 'tin', 'card', 'foil', 'egg', 'putty', 'honey')


def build(pack: Pack) -> None:
    for i, name in enumerate((*SOFT, *HARD)):
        made = soft if name in SOFT else hard
        x, z = (i % 8 - 3.5) * 0.24, 0.0 if i < 8 else 0.42
        lay(pack, name, getattr(made, f'take_{name}')(), x, z)
        lay(pack, f'piece_{name}', getattr(made, f'piece_{name}')(), x, z + 0.14, prefix='')
        # As a repair it keeps its own origin: that is the place it is put on.
        done = getattr(made, f'on_{name}')()
        pack.add(f'on_{name}', done.body, at=(x, 0.0 if done.props['on'] in ('flat', 'gap') else 0.055, z + 0.25), kg=done.kg, lods=done.lods, touch=0.6, allow=('floating', 'open'), **done.props)
    pack.finish(grime=0.7, dust=0.4, reach=0.03)
