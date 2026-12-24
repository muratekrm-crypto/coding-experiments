"""Paper and plastic that goes over the counter: the charge card, the slip for the imprinter with what the lever presses
on it, the card of a regular with five fields, and the mark our stamp leaves there."""
import math

from kit import *
from till.shapes import arc, box, lying, round_, shape

CARD = (0.086, 0.055, 0.0018)                 # as they lie in the frame of the imprinter
SLIP = (0.226, 0.098)
NUMBER = "0417 26 11"
FLAT = dict(stands="free", shaded=False, scale=0.1, loops=0)


def _layers(p, thick):
    """Returns a function that lays a print on top, each a hair above the last."""
    lift = [0.00012]

    def lay(part_or_points, mat="banknote", slot=0, at=(0, 0), size=0.001):
        lift[0] += 0.00005
        q = shape(part_or_points, slot, mat, at=(at[0] * size, at[1] * size), size=size) if isinstance(part_or_points, list) else part_or_points
        p.add(lying(q, thick + lift[0]))
    return lay


@piece("pay_card", group="till", size=(CARD[0], CARD[2] + 0.0009, CARD[1]), tris=(1300, 260), reach=1e-5, **FLAT)
def pay_card(p):
    """A charge card of the bank: the light on the mole, and the number one can feel."""
    w, d, t = CARD
    mat = "plastic_milk"
    p.add(prism(rect((-w / 2, w / 2), (-d / 2, d / 2), 0.004, 3), (0, t), "z", mat, 1, bevel=0.0003, name="card"))
    lay = _layers(p, t)
    lay([(18, 11.4), (-43, 13.0), (-43, -4.0)], mat, 2)                 # its beam
    lay([(14.6, -10), (25.4, -10), (22.6, 8), (17.4, 8)], mat, 3)
    lay([(15.0, -7), (25.0, -7), (24.2, -2), (15.8, -2)], mat, 1)
    lay([(16.4, 2), (23.6, 2), (23.0, 5.6), (17.0, 5.6)], mat, 1)
    lay(box((14.8, 25.2), (8, 9.4)), mat, 3)
    lay(box((17.6, 22.4), (9.4, 13.4)), mat, 2)
    lay([(16.4, 13.4), (23.6, 13.4), (20, 17)], mat, 3)
    lay(box((-43, 43), (-18.5, -10)), mat, 2)
    lay(letters("Bank of Ternsea", -0.0385, 0.0180, 0, 0.0050, mat, 3, fine=0.05, align="left"), mat)
    if p.near:
        lay(letters("charge card", -0.0385, 0.0028, 0, 0.0040, mat, 1, fine=0.07, align="left"), mat)
        lay(letters("valid as long as you are", -0.0385, -0.0232, 0, 0.0021, mat, 2, face="grotesk", fine=0.10, align="left"), mat)
    lay(letters(NUMBER, 0, -0.01425, 0, 0.0056, mat, 1, face="courier", fine=0.06, width=0.066), mat)
    p.colours({"card": "bottle", "bright": "lamp", "white": "milk"})
    p.closeup(at=(0, 0, 0.002), distance=0.22, yaw=0, pitch=65)


@piece("card_slip", group="till", size=(SLIP[0], 0.0012, SLIP[1]), tris=(1100, 260), reach=1e-5, **FLAT)
def card_slip(p):
    """Three sheets with carbon between them. Not yet pressed, not yet signed."""
    w, d = SLIP
    for k, slot in enumerate((2, 0)):
        p.add(lying(shape(box((-w / 2, w / 2), (-d / 2, d / 2)), slot, "banknote", name="sheet").at(0.0012 * (1 - k), 0, -0.0010 * (1 - k)), 0.0003 + 0.0004 * k))
    p.add(lying(shape(box((-w / 2, w / 2), (-d / 2, d / 2)), 0, "banknote", name="back"), 0).turn("y", 180))
    lay = _layers(p, 0.0007)
    x0, x1, y0, y1 = -w * 500, w * 500, -d * 500, d * 500
    lay(box((x0, x0 + 11), (y0, y1)), slot=3)                           # where it is torn off
    if p.near:
        for k in range(12):
            lay(round_(x0 + 13.6, y0 + 4.5 + 8.1 * k, 0.9, 6), slot=3)
    lay(box((x1 - 100, x1 - 5), (y0 + 5.5, y0 + 25)), slot=2)           # for the name
    lay(box((x1 - 96, x1 - 9), (y0 + 9.3, y0 + 10)), slot=3)
    lay(letters("sign here", (x1 - 95) / 1000, (y0 + 21.6) / 1000, 0, 0.0030, "banknote", 3, face="grotesk", fine=0.09, align="left"))
    lay(letters("Sales slip", (x0 + 19) / 1000, (y1 - 8.5) / 1000, 0, 0.0066, "banknote", 1, fine=0.05, align="left"))
    if p.near:
        lay(letters("customer's copy", (x0 + 19) / 1000, (y0 + 7) / 1000, 0, 0.0030, "banknote", 1, face="grotesk", fine=0.10, align="left"))
        for z in (y0 + 14, y0 + 20):
            lay(box((x0 + 19, x0 + 88), (z, z + 0.6)), slot=1)
    lay(letters("No 386", (x1 - 6) / 1000, (y1 - 8.5) / 1000, 0, 0.0056, "banknote", 3, face="courier", fine=0.06, align="right"))
    p.colours({"form": "sea", "copy": "butter", "stub": "tomato"})
    p.closeup(at=(0, 0, 0.002), distance=0.36, yaw=0, pitch=65)


@piece("slip_print", group="till", size=(0.206, 0.0009, 0.034), tris=(900, 900), reach=1e-5, **FLAT)
def slip_print(p):
    """What the lever presses through: the number of the card on the left, our plate on the right, both a little blurred."""
    ink = "banknote"
    p.add(lying(letters(NUMBER, -0.058, -0.0135, 0, 0.0060, ink, 1, face="courier", fine=0.06, width=0.066), 0.0002))
    p.add(lying(letters("CHARGE CARD", -0.058, 0.0035, 0, 0.0034, ink, 1, face="grotesk", fine=0.09, width=0.034), 0.0002))
    p.add(lying(shape([(-103, -17), (103, -17), (101, -15.5), (-101, -15.8)], 2, ink, size=0.001), 0.0001))       # the roller leaves a streak as well
    for text, z, high in (("D. QUILL", 0.0105, 0.0090), ("PROVISIONS", -0.0030, 0.0056), ("LANTERN ST  TERNSEA", -0.0140, 0.0040)):
        p.add(lying(letters(text, 0.058, z, 0, high, ink, 1, face="courier", fine=0.08), 0.0002))
    p.colours({"carbon": "navy", "shade": "sky"})
    p.closeup(at=(0, 0, 0.002), distance=0.34, yaw=0, pitch=65)


@piece("receipt_line", group="till", size=(0.058, 0.0062, 0.0004), tris=(12, 4), reach=1e-5, **FLAT)
def receipt_line(p):
    """One line of paper out of the till. It stands on the one before it, and leans back a little more."""
    edges = [-29, -26.5, 26.5, 29] if p.near else [-29, 29]             # the outermost bit is a shade darker, where it was cut from the roll
    for k, (a, b) in enumerate(zip(edges, edges[1:])):
        row = shape(box((a, b), (0, 6.2)), 1, "banknote", size=0.001, dim=1.0 if k == 1 or not p.near else 0.93, name="row")
        p.add(row.at(0, -0.0001, 0), shape(box((-b, -a), (0, 6.2)), 1, "banknote", size=0.001, name="row").turn("z", 180))
    p.colours({"paper": "milk"})
    p.closeup(at=(0, 0, 0.003), distance=0.12, yaw=0, pitch=5)


FIELDS = [(-0.030 + 0.015 * k, -0.0095) for k in range(5)]


@piece("friend_card", group="till", size=(0.088, 0.0016, 0.057), tris=(1100, 260), reach=1e-5, **FLAT)
def friend_card(p):
    """The card of somebody who comes again: five round fields for five good visits."""
    w, d, t = 0.088, 0.057, 0.0009
    p.add(prism(rect((-w / 2, w / 2), (-d / 2, d / 2), 0.0035, 2), (0, t), "z", "banknote", 1, name="card"))
    lay = _layers(p, t)
    lay(letters("Come again", 0, 0.0155, 0, 0.0092, "banknote", 2, fine=0.045))
    if p.near:
        lay(letters("D. Quill's, on the corner", 0, 0.0040, 0, 0.0030, "banknote", 3, face="grotesk", fine=0.09))
    for x, z in FIELDS:
        lay(round_(x * 1000, z * 1000, 6.4, 14 if p.near else 8), slot=2)
        lay(round_(x * 1000, z * 1000, 5.5, 14 if p.near else 8), slot=0)
    if p.near:
        lay(letters("five good visits and we call you a friend", 0, -0.0222, 0, 0.0022, "banknote", 3, face="grotesk", fine=0.12))
    p.colours({"card": "butter", "print": "bottle", "words": "ink"})
    p.socket("fields", (0, FIELDS[0][1], t + 0.0008))
    p.closeup(at=(0, 0, 0.002), distance=0.20, yaw=0, pitch=65)


@piece("stamp_mark", group="till", size=(0.0152, 0.0004, 0.0152), tris=(120, 90), reach=1e-5, **FLAT)
def stamp_mark(p):
    """Half a sun in a ring, a little crooked, pressed harder on one side."""
    r = 7.6
    ring_out, ring_in = round_(0, 0, r, 20), round_(0, 0, r - 1.1, 20)
    n = len(ring_out)
    for k in range(n):
        j = (k + 1) % n
        if k in (3, 4, 15):                                             # the rubber is worn here
            continue
        p.add(lying(shape([ring_out[k], ring_out[j], ring_in[j], ring_in[k]], 1, "banknote", size=0.001), 0.0001))
    p.add(lying(shape(arc(0, -2.0, 3.1, 0, 180, 8 if p.near else 5), 1, "banknote", size=0.001), 0.0001))
    for k in range(5):
        a = math.radians(18 + 36 * k)
        c, s = math.cos(a), math.sin(a)
        p.add(lying(shape([(3.8 * c + 0.35 * s, -2.0 + 3.8 * s - 0.35 * c), (5.6 * c + 0.6 * s, -2.0 + 5.6 * s - 0.6 * c), (5.6 * c - 0.6 * s, -2.0 + 5.6 * s + 0.6 * c), (3.8 * c - 0.35 * s, -2.0 + 3.8 * s + 0.35 * c)],
                          1, "banknote", size=0.001), 0.0001))
    p.add(lying(shape(box((-5.2, 5.2), (-3.6, -2.7)), 1, "banknote", size=0.001), 0.0001))
    p.colours({"ink": "berry"})
