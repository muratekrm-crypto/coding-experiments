"""Every tool of the shop, lying on a table as in a drawing of what one owns. The nodes stand where they rest."""
from lib import Pack
from tools import handles as h
from tools import lights, stuff, tea, vessels
from tools import roll
from tools.common import lay
from tools.scribbler import scribbler

PACK = 'tools'
LIMIT = 60_000


def build(pack: Pack) -> None:
    roll.canvas(pack, 0, 0)
    ratchet = lay(pack, 'ratchet', h.ratchet(), 0.0, 0.25, 4)
    places = {10: -0.062, 17: 0.002, 19: 0.037, 21: 0.074}
    lay(pack, 'socket_rail', h.rail([*places.values(), -0.029]), -0.22, 0.25, -6)
    for size, x in places.items():
        lay(pack, f'socket_{size}', h.socket(size), -0.22 + x, 0.25 + x * 0.105, 30 * size, y=0.0032)
    ring = ratchet.place(ratchet.props['ring'])
    lay(pack, 'socket_13', h.socket(13), ring[0], ring[2], 12, y=ring[1] - 0.0125)
    lay(pack, 'driver_flat', h.driver_flat(), 0.24, 0.24, 3)
    lay(pack, 'driver_cross', h.driver_cross(), 0.24, 0.30, -4)
    lay(pack, 'driver_stub', h.driver_stub(), 0.42, 0.25, 12)
    lay(pack, 'rod', h.rod(), -0.1, 0.32, 1)
    lay(pack, 'pliers', h.pliers(), -0.24, 0.4, 5)
    lay(pack, 'hammer', h.hammer(), 0.06, 0.41, -3)
    lay(pack, 'lever', h.lever(), -0.08, 0.5, 2)
    lay(pack, 'scraper', h.scraper(), 0.32, 0.38, -7)
    lay(pack, 'wire_brush', h.wire_brush(), 0.27, 0.51, 4)
    lay(pack, 'feeler', h.feeler(), 0.46, 0.36, 8)
    lay(pack, 'magnet', h.magnet(), -0.2, 0.57, 3)
    lay(pack, 'funnel', vessels.funnel(), 0.53, 0.485, 20)
    lay(pack, 'water_bottle', vessels.water_bottle(), -0.42, -0.1, 14)
    lay(pack, 'oil_can', vessels.oil_can(), -0.36, 0.06, -8)
    lay(pack, 'soapy_water', vessels.soapy_water(), -0.42, 0.18, 10)
    lay(pack, 'torch', lights.torch(), 0.05, 0.572, -3)
    lay(pack, 'hand_lamp', lights.hand_lamp(), -0.2, 0.7, 2)
    lay(pack, 'jump_lead', lights.jump_lead(), 0.39, 0.77, 0)
    lay(pack, 'scribbler', scribbler(), 0.75, 0.05, 0)
    lay(pack, 'tea_tray', tea.tray(), 0.72, 0.42, 0)
    lay(pack, 'saucer', tea.saucer(), 0.66, 0.68, 0)
    lay(pack, 'tea_glass', tea.glass(), 0.78, 0.68, 0)
    lay(pack, 'spoon', tea.spoon(), 0.68, 0.79, 20)
    for i in (1, 2):
        lay(pack, f'sugar_{i}', tea.sugar(i), 0.74 + i * 0.03, 0.77, 25 * i)
    lay(pack, 'jack', stuff.jack(), 0.95, 0.35, 90)
    lay(pack, 'stand', stuff.stand(), 0.95, 0.92, 15)
    lay(pack, 'bolt_tray', stuff.bolt_tray(), -0.62, 0.1, 5)
    lay(pack, 'cloth', stuff.cloth(), -0.62, 0.3, 12)
    lay(pack, 'chalk', stuff.chalk(), -0.5, 0.42, 80)
    lay(pack, 'matchbox', stuff.matchbox(), -0.62, 0.47, 6)
    lay(pack, 'gauge', stuff.gauge(), -0.5, 0.48, 14)
    pack.finish(ground=0, grime=1.0, dust=0.8, reach=0.035)
