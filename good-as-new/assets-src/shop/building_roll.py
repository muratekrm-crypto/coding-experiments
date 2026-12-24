"""How the shutter runs: up its guides and round its drum. The game does the same with the numbers that
`door:shutter` carries.

The curtain is a line; `s` is how far a place on it is from its lower edge, `h` how far the edge has
been pulled up. Below the guides' upper end a slat stands straight, from there it leans over to the roll,
and what has gone past the roll's front lies wound up, each turn one slat's thickness further in.
"""
import numpy as np

SLAT, COUNT, FOOT = 0.12, 32, 0.045     # height of a slat, how many, and where the lowest begins when shut
PLANE, GUIDE = 4.92, 3.06               # z of the curtain, y where the guides end
DRUM = (3.52, 4.735, 0.115)             # y, z, radius of the empty drum
WOUND = 0.019                           # thickness of one turn
OPEN = 2.93


def place(s: float, h: float) -> np.ndarray:
    """(y, z) of the place `s` along the curtain."""
    y, z, r = DRUM
    end = FOOT + SLAT * COUNT + h - y                       # how much of it is on the roll
    outer = np.sqrt(r * r + max(end, 0) * WOUND / np.pi)
    at = FOOT + s + h
    if at <= GUIDE:
        return np.array([at, PLANE])
    if at <= y:
        k = (at - GUIDE) / (y - GUIDE)
        return np.array([at, PLANE + (z + outer - PLANE) * k * k * (3 - 2 * k)])
    here = np.sqrt(max(outer * outer - (at - y) * WOUND / np.pi, 1e-6))
    a = (outer - here) * 2 * np.pi / WOUND
    return np.array([y + np.sin(a) * here, z + np.cos(a) * here])


def slat(i: int, h: float) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Slat `i` with the shutter `h` metres open: its lower edge, the way up it and the way into the room,
    all as (y, z)."""
    low, high = place(i * SLAT, h), place((i + 1) * SLAT, h)
    up = (high - low) / np.linalg.norm(high - low)
    return low, up, np.array([up[1], -up[0]])


def roll(pack, share: float) -> None:
    """Rolls up the curtain of a loaded pack (lib/studio.py), for pictures."""
    if 'bone:slat_00' not in {n['name'] for n in pack.nodes}:
        return
    before = pack.places

    def places(pose=None):
        out = before(pose)
        for i, node in enumerate(pack.nodes):
            if node['name'].startswith('bone:slat_'):
                low, up, into = slat(int(node['name'][-2:]), share * OPEN)
                x = out[i][1][0]
                # A bone's +Y runs up the slat and its -Z looks into the room.
                y_, z_ = np.array([0, *up]), -np.array([0, *into])
                out[i] = (np.stack([np.cross(y_, z_), y_, z_], 1), np.array([x, *low]))
        return out
    pack.places = places


def main() -> None:
    """Pictures of the shutter at a quarter, half and fully open: python assets-src/shop/building_roll.py [folder]"""
    import sys
    from pathlib import Path
    here = Path(__file__).resolve().parents[1]
    sys.path.insert(0, str(here))
    from build import OUT, use_blender
    use_blender()
    from preview import sheet, take_turn
    take_turn()
    from lib import studio
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else here.parent / 'shots' / 'preview' / 'shop_building'
    folder.mkdir(parents=True, exist_ok=True)
    stage, size, made, names = studio.Studio(6, 3), (560, 360), [], []
    only = 'door:shutter,shutter*,door_wall*,ceiling-beams,floor*'
    for name, share, eye, to in [(f'{s:.0%} open', s, (-0.7, 1.7, 1.6), (0.0, 2.0, 5.0)) for s in (0, 0.25, 0.5, 1)] + [
            (f'the roll, {s:.0%}', s, (0.9, 3.25, 3.75), (-0.3, 3.5, 4.75)) for s in (0, 0.25, 0.5, 1)]:
        pack = studio.Loaded(OUT / 'shop_building.wasm')
        roll(pack, share)
        stage.show(pack, 'look', None, only)
        stage.scene.render.resolution_x, stage.scene.render.resolution_y = size
        stage.look(eye, to, 58)
        made.append(stage.picture(folder / f'.roll-{len(made)}.png', size, 6))
        names.append(name)
    print(sheet(made, 4, folder / 'shutter.png', names))


if __name__ == '__main__':
    main()
