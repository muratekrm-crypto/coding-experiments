"""The inside of the Keklik."""
from cars.keklik import afar, board, dials, fikret, hayri, helm, lining, seats, trunk
from lib import *

PACK = 'keklik_cabin'
LIMIT = 60_000


def build(pack: Pack) -> None:
    pack.slots(paint_a='cream', paint_b='cream', trim='chrome', cloth_a='walnut', cloth_b='beige', extra='wool_cream')
    board.board(pack)
    dials.clocks(pack, 'dash')
    dials.lamps(pack, 'clocks')
    helm.helm(pack)
    seats.seats(pack)
    lining.lining(pack)
    trunk.trunk(pack)
    trunk.places(pack)
    hayri.hayri(pack)
    fikret.fikret(pack)
    pack.finish(ground=0, wear=0.35, dust=0.4, grime=0.8, reach=0.12, rays=12)
    each_alone(pack)
    afar.copies(pack, off=(0.003, 0.012))


def each_alone(pack: Pack) -> None:
    """A worn seat lies where the new one does, and a cover is all round the rim. What is never there
    together must not stand in each other's shade, so each gets its masks with only that around it that
    is there with it."""
    seen = [n for n in pack.nodes if n.draw == 'set' and n.shape is not None]
    bake = pack.bake

    def when(node) -> tuple:
        """Of which set it is, and which state of a seat it goes with; None where it is always there."""
        chain = [node]
        while chain[-1].parent is not None:
            chain.append(chain[-1].parent)
        names = [n.name for n in chain]
        whose = next((name.split(':')[1] for name in names if name.startswith('wear:')), None)
        state = next((name.split(':')[1] for name in names if name.startswith('is:')), None)
        return whose, state

    def in_place(node) -> Shape:
        shape = node.shape.copy()
        shape.v = node.place(shape.v)
        return shape

    def every() -> None:
        times = {n: when(n) for n in seen}
        done, others = {}, pack.neighbours
        for mine in dict.fromkeys(times.values()):
            around = [n for n, (whose, state) in times.items() if whose in (None, mine[0]) and (state is None or state == (mine[1] or 'worn'))]
            for n in seen:
                n.draw = 'set' if times[n] == mine else 'aside'
            # A set may be taken out, so the car keeps no shade of it.
            pack.neighbours = others + [in_place(n) for n in around if times[n] != mine and (mine != (None, None) or times[n][0] is None)]
            bake()
            done.update({n: n.baked for n in seen if times[n] == mine})
        for n in seen:
            n.draw, n.baked = 'set', done[n]
        pack.neighbours = others
    pack.bake = every
