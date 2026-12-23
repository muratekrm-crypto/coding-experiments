"""The card imprinter: lay the card in, lay the slip on it, pull the lever across and back. Ka-chunk.

Built in its own coordinates, its front to -y. Moving part `lever` slides 0.2 m to the right. Sockets `imprinter` (middle of the bed), `card`, `slip`.
"""
from furniture.common import *
from kit import *

RUN = 0.200


def imprinter(s):
    w, d = 0.156, 0.088
    prof, ranks = nose(0.05, 0.006, 0.034, 0.010, 2)
    s.add(ring(rect((-w, w), (-d, d), 0.022, 3), prof, "enamel_bottle", ranks=ranks, name="imprinter_base"),
          block((-w + 0.045, w - 0.045), (-d + 0.045, d - 0.045), (0.030, 0.034), "enamel_bottle", hide="bottom left right front back", name="base_top"))
    top = 0.034
    # bed of steel, with rails for the carriage
    s.add(block((-0.128, 0.128), (-0.052, 0.052), (top - 0.002, top + 0.004), "steel", bevel=0.002, edges="top", hide="bottom", name="bed"))
    for y in (-0.071, 0.071):
        s.add(tube([(-0.147, y, top + 0.0085), (0.147, y, top + 0.0085)], 0.0050, 8, "chrome", name="rail"))
        for x in (-0.147, 0.147):
            s.add(block((x - 0.007, x + 0.007), (y - 0.008, y + 0.008), (top - 0.001, top + 0.016), "enamel_bottle", bevel=0.003, edges="top", hide="bottom", name="rail_end"))
    bed = top + 0.004
    if s.near:
        # card place: a shallow frame, and the raised plate with the name of the shop
        s.add(line_frame((-0.104, -0.012), (-0.046, 0.014), 0, 0.0020, "enamel_ink", 0.006).turn("x", -90).at(0, 0, bed))
        s.add(block((0.012, 0.116), (-0.040, 0.010), (bed - 0.001, bed + 0.0022), "tin", bevel=0.001, edges="top", hide="bottom", name="shop_plate"))
        for text, v, h in (("D. QUILL", -0.004, 0.0098), ("PROVISIONS", -0.0175, 0.0062), ("LANTERN ST  TERNSEA", -0.030, 0.0050)):
            s.add(letters(text, 0.064, 0, 0, h, "steel_dark", face="courier", fine=0.10).turn("x", -90).at(0, v, bed + 0.0022))
        s.add(letters("CARD", -0.058, 0, 0, 0.0075, "enamel_ink", face="grotesk", fine=0.06).turn("x", -90).at(0, 0.0300, bed))
    s.socket("imprinter", (0, 0, bed + 0.001))
    s.socket("card", (-0.058, -0.016, bed + 0.0005))
    s.socket("slip", (0.0, -0.002, bed + 0.003))

    m = s.moving("lever", (-0.118, 0, top + 0.012), (1, 0, 0), (0, RUN), kind="slide")
    x = -0.118
    r = 0.017                                  # the carriage: a housing over a rubber roller, and a grip across it
    arch = [(x - r, top + 0.006), (x + r, top + 0.006), (x + r, top + 0.030, 0.014, 3), (x - r, top + 0.030, 0.014, 3)]
    m.add(prism(arch, (-0.083, 0.083), "y", "chrome", bevel=0.003, grain="along", name="carriage"))
    z = top + 0.030
    m.add(prism(rect((x - 0.010, x + 0.010), (z - 0.002, z + 0.017), 0.0095, 3), (-0.050, 0.050), "y", "enamel_tomato", bevel=0.006, segs=2, grain="along", name="grip"))
    s.socket("lever", (x, 0, z + 0.016))
