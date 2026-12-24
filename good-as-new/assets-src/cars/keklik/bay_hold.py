"""Where hands and patches go in the Keklik's engine bay: `grip:` and `patch:` for every slot that has no place
of its own yet where the part is made.

A grip stands on the skin of its part, +Y out of the palm into the part and -Z towards the knuckles. A patch
says by `kind` what sort of place it is, as in `places` in the content: `tube` (+Y along it, `r`, `length`), `hole`
(+Y out of it, `r`), `joint` (+Y out of the face that seals, `r` as far as it goes), `contact` (+Y off the metal),
`gap` (+Y across it), `link` (`to` is the other end). A slot with more than one has the others as `patch:<slot>:<kind>`.
"""
import numpy as np

from cars.keklik import bay
from engines import e1
from lib import *
from lib.lean import fitted, laid
from lib.shape import unit, vec

AT = bay.ENGINE_AT
FRONT_, LEFT, RIGHT = (0, 0.15, 1), (1, 0.15, 0), (-1, 0.15, 0)     # where the fingers point: away from whoever stands there

# Slot: (from which side the palm comes, where the fingers point, how far off the middle of the part)
GRIPS = {
    'air_lid': ('y', LEFT, (-0.075, 0, 0)), 'air_filter': ('y', LEFT, (-0.092, 0, 0)), 'air_box': ('y', LEFT, (0.0, 0, -0.085)), 'carb': ((-1, 0.7, 0), LEFT, (0, 0.01, -0.02)),
    'earth_strap': ('y', FRONT_, None), 'choke_cable': ('y', LEFT, None), 'throttle_cable': ('y', LEFT, None), 'fuel_pump': ((-1, 0.3, 0), LEFT, (0, 0, 0)), 'fuel_filter': ('-x', LEFT, (0, -0.03, 0)),
    'fuel_hose': ('-x', LEFT, None), 'vac_pipe': ('-x', LEFT, None), 'dist_body': ((-1, 0.4, 0), LEFT, (0, -0.01, 0)), 'dist_cap': (e1.DIST_WAY, LEFT, (0, 0, 0)),
    'rotor': (e1.DIST_WAY, LEFT, (0, 0, 0)), 'points': (e1.DIST_WAY, LEFT, (0, 0, 0)), 'coil': ((1, 0.3, 0), FRONT_, (0, -0.01, 0)), 'coil_lead': ('y', FRONT_, None),
    'rocker_cover': ('y', FRONT_, (0, 0, -0.02)), 'rocker_gasket': ('y', FRONT_, (-0.057, 0, 0.02)), 'head': ('y', FRONT_, (0.05, 0, 0.17)), 'head_gasket': ('y', FRONT_, (-0.07, 0, 0.0)),
    'intake': ((-1, 0.6, 0), LEFT, (0, 0, 0.03)), 'manifold': ((0.6, 1, 0), RIGHT, (0, 0, 0.03)), 'manifold_gasket': ((0.3, 1, 0), RIGHT, (0, 0, 0)),
    'heat_shield': ((0.6, 1, 0), RIGHT, (0, 0, 0)), 'downpipe': ('x', RIGHT, (0, 0.05, -0.12)), 'radiator': ('y', FRONT_, (0.10, 0, 0)), 'hose_top': ('y', FRONT_, None),
    'hose_bottom': ('y', FRONT_, None), 'hose_heater': ('y', FRONT_, None), 'thermostat': ('y', FRONT_, (0, 0, 0)), 'thermostat_housing': ('y', FRONT_, (0, 0, 0)),
    'water_pump': ((0.5, 0.8, 0), FRONT_, (0, 0, 0.02)), 'fan': ((0, 0.3, -1), (0, 1, 0), (0, 0, 0)), 'starter': ((1, 0.4, 0), RIGHT, (0, 0, -0.03)), 'oil_cap': ('y', FRONT_, (0, 0, 0)),
    'dipstick': ('y', LEFT, (0, 0, 0)), 'oil_filter': (e1.OIL_FILTER[1], (0, 1, 0), (0, 0, 0)), 'sump': ('-y', FRONT_, (0, 0, 0.12)), 'drain_plug': ('z', (0, 1, 0), (0, 0, 0)),
    'mount_l': ('-x', LEFT, (0, 0, 0)), 'mount_r': ('x', RIGHT, (0, 0, 0)), 'block': ('-x', LEFT, (0, 0.05, -0.05)), 'fuse_box': ('-z', (0, 1, 0), (0, 0, 0)),
    'brake_master': ('-z', (0, 1, 0), (0, 0, 0)), 'washer_bottle': ('-x', RIGHT, (0, 0, 0)), 'horn': ((1, 0.2, 0.3), FRONT_, (0, 0, 0)),
    **{f'lead_{n}': ('-x', LEFT, None) for n in range(1, 5)}, **{f'plug_{n}': (e1.PLUG_WAY, (0, 1, 0), (0, 0, 0)) for n in range(1, 5)},
    **{f'tappet_{n}': ('y', FRONT_, (0, 0, 0)) for n in range(1, 9)}, **{f'valve_{n}': (e1.VALVE_WAY, FRONT_, (0, 0, 0)) for n in range(1, 9)},
}


def holds(pack: Pack) -> None:
    for slot, (side, fingers, off) in GRIPS.items():
        node, shape = pack.find(f'slot:{slot}'), fitted(pack, slot)
        way = unit(aim_of(side))
        if off is None:                                                     # a long soft thing is held where it is thickest in the way
            middle = shape.v[np.argmin(np.linalg.norm(shape.v - shape.v.mean(0), axis=1))]
        else:
            middle = (shape.low + shape.high) / 2 + off
        at, _ = laid(shape, middle[None], way, 0.0, float(np.linalg.norm(shape.size)))
        pack.grip(slot, at[0], aim=-way, up=fingers, parent=node)
    patches(pack)


def aim_of(side) -> np.ndarray:
    from lib.shape import direction
    return direction(side) if isinstance(side, str) else np.asarray(side, float)


def patches(pack: Pack) -> None:
    def patch(slot: str, kind: str, at, aim='y', extra=False, car=False, **props) -> None:
        pack.patch(f'{slot}:{kind}' if extra else slot, kind, vec(at) + (0 if car else AT), aim, parent=f'slot:{slot}', **props)
    stand, B, up = e1.standing_at, e1.BOWL, e1.DIST_WAY
    out = lambda deg: stand((np.cos(np.radians(deg)), 0, -np.sin(np.radians(deg)))) - stand((0, 0, 0))
    # Spark
    patch('dist_cap', 'hole', stand((np.cos(np.radians(196)) * 0.034, B + 0.011, -np.sin(np.radians(196)) * 0.034)), out(196), r=0.006)
    patch('dist_cap', 'contact', stand((0, B + e1.TOWER_TOP, 0)), up, True, r=0.027)
    across = stand((0, 0, 1)) - stand((0, 0, 0))
    patch('points', 'gap', stand(e1.SPARK), across, r=0.0035)
    patch('points', 'contact', stand(e1.SPARK - (0, 0, 0.0015)), across, True, r=0.0035)
    patch('starter', 'contact', e1.STARTER_POLE, 'z', r=0.006)
    patch('alternator', 'gap', (*e1.ALT_EAR, e1.ARM_Z), '-z', r=0.03)
    # Fuel
    patch('carb', 'hole', e1.CARB + (-0.029, 0.034, -0.040), '-x', r=0.006)
    patch('carb', 'joint', e1.CARB, '-y', True, r=0.030)
    patch('fuel_pump', 'joint', e1.FUEL_PUMP, 'x', r=0.030)
    patch('fuel_filter', 'tube', e1.FILTER + (0, 0.036, 0), 'y', r=0.0148, length=0.033)
    patch('intake', 'joint', (-0.0985, 0.2375, 0), 'x', r=0.16)
    # Oil
    patch('oil_cap', 'hole', e1.OIL_CAP, 'y', r=0.021)
    patch('rocker_gasket', 'joint', (0, e1.HEAD_TOP, 0), 'y', r=0.17)
    patch('head_gasket', 'joint', (0, e1.DECK, 0), 'y', r=0.22)
    at, way = e1.OIL_FILTER
    patch('oil_filter', 'joint', at, -way, r=0.033)
    patch('sump', 'hole', (0.045, -0.1965, 0.06), '-y', r=0.008)
    patch('sump', 'joint', (0, -0.0605, 0), 'y', True, r=0.21)
    patch('drain_plug', 'hole', (0, -0.165, 0.2145), 'z', r=0.0075)
    patch('drain_plug', 'joint', (0, -0.165, 0.2145), '-z', True, r=0.0115)
    tip = e1.VALVE_FOOT + e1.VALVE_WAY * e1.VALVE_LONG
    for n, z in enumerate(e1.VALVE_Z, 1):
        patch(f'tappet_{n}', 'gap', tip + (0, 0, z), e1.VALVE_WAY, r=0.0045)
    for s, side in ((-1, 'l'), (1, 'r')):
        way = unit(vec(s * 0.62, -0.78, 0))
        top = vec(s * 0.168, -0.046, -0.09)
        patch(f'mount_{side}', 'link', top + vec(s * 0.026, 0.0, 0), way, to=way * 0.027)
        patch(f'mount_{side}', 'gap', top + way * 0.0135, way, True, r=0.028)
    # Hot side
    patch('heat_shield', 'gap', e1.SHIELD_POSTS[0][0], e1.SHIELD_POSTS[0][1], r=0.011)
    patch('manifold', 'hole', (0.139, 0.226, -0.183), unit(vec(0.3, 0.1, -1)), r=0.014)
    patch('manifold_gasket', 'joint', (0.0985, 0.226, 0), 'x', r=0.17)
    line = unit(vec(0.004, -0.078, 0.076))
    patch('downpipe', 'tube', (0.2240, -0.089, 0.119), line, r=0.0235, length=0.09)
    patch('downpipe', 'hole', vec(0.2240, -0.089, 0.119) + (0.0235, 0, 0), 'x', True, r=0.010)
    patch('downpipe', 'joint', e1.EXIT, 'y', True, r=0.028)
    # Water and belt
    patch('thermostat_housing', 'joint', (0, e1.HEAD_TOP, e1.THERMO_Z), '-y', r=0.032)
    patch('water_pump', 'joint', (*e1.PUMP, -e1.HALF), 'z', r=0.055)
    patch('water_pump', 'gap', (*e1.PUMP, e1.BELT_Z), '-z', True, r=0.018)
    middle, along = e1.free_run()
    way = vec(*along, 0)
    patch('belt', 'link', (*middle, e1.BELT_Z), way, to=-way * 0.10)
    patch('belt', 'gap', (*middle, e1.BELT_Z), (way[1], -way[0], 0) if way[0] > 0 else (-way[1], way[0], 0), True, r=0.012)
    patch('radiator', 'hole', (-0.062, 0.548, bay.CORE_BACK), 'z', car=True, r=0.020)
    patch('rad_cap', 'joint', bay.FILLER + (0, 0.012, 0), 'y', car=True, r=0.022)
    # Current, and what hangs round the bay
    for id, at in bay.POSTS.items():
        patch(f'clamp_{id}', 'contact', at, 'y', car=True, r=0.011)
    patch('coil', 'tube', bay.COIL + bay.COIL_WAY * 0.055, bay.COIL_WAY, car=True, r=0.0246, length=0.07)
    patch('coil', 'contact', bay.coil_poles()[0], bay.COIL_WAY, True, True, r=0.005)
    patch('earth_strap', 'contact', bay.EARTHED + (0, 0, -0.002), '-z', True, True, r=0.011)
    patch('fuse_box', 'contact', bay.FUSES + (-0.0545 + 5 * 0.0156, 0, -0.020), '-z', car=True, r=0.009)
    patch('horn', 'contact', vec(-0.425, 0.60, -1.690) - unit(vec(0.15, -0.35, 1.0)) * 0.026, -unit(vec(0.15, -0.35, 1.0)), car=True, r=0.008)
    patch('brake_master', 'joint', bay.BRAKE, 'z', car=True, r=0.030)
    patch('washer_bottle', 'hole', vec(bay.WALL - 0.047, 0.585 + 0.03, -1.635 - 0.04), '-z', car=True, r=0.008)
