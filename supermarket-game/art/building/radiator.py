"""The radiator under the window: low cast iron columns, painted once a decade, so the paint has gone soft on all edges."""
from furniture.common import *
from kit import *

PAINT = 1                                      # colour slot


@piece("radiator", group="building", size=(1.02, 0.392, 0.124), tris=(2600, 620), stands="floor", loops=0.25)
def radiator(p):
    f = p.near
    n, wide = 15, 0.062
    first = -n * wide / 2 - 0.0385
    low, high, deep = 0.055, 0.392, 0.062
    for k in range(n):
        x = first + (k + 0.5) * wide
        foot = k in (1, n - 2)
        out = [(-deep, low, 0.026), (deep, low, 0.026), (deep, high, 0.034), (-deep, high, 0.034)]
        if foot:                                   # two of the sections have legs
            out = [(-deep, 0.0, 0.008), (-deep + 0.034, 0.0, 0.008), (-deep + 0.040, low + 0.010, 0.012), (deep - 0.040, low + 0.010, 0.012), (deep - 0.034, 0.0, 0.008), (deep, 0.0, 0.008), (deep, high, 0.034), (-deep, high, 0.034)]
        p.add(prism(out, (x - wide * 0.41, x + wide * 0.41), "x", "enamel_milk", PAINT, bevel=0.014 if f else 0.010, segs=1, round_segs=3 if f else 1, name="column"))
        if f:                                      # the slot between the two columns of a section
            p.add(decal([(x - 0.006, -deep - 0.0004, low + 0.060), (x + 0.006, -deep - 0.0004, low + 0.060), (x + 0.006, -deep - 0.0004, high - 0.060), (x - 0.006, -deep - 0.0004, high - 0.060)], "front", "enamel_milk", PAINT, dim=0.42, name="slot"))
    for z in (low + 0.030, high - 0.036):          # what joins them
        p.add(tube([(first + 0.010, 0, z), (first + n * wide - 0.010, 0, z)], 0.024, 8 if f else 4, "enamel_milk", PAINT, name="joint"))
    # the valve with its wheel: brass where hands go
    x = first + n * wide
    z = low + 0.030
    p.add(tube([(x - 0.012, 0, z), (x + 0.066, 0, z)], 0.0115, 8, "brass", name="nut"),
          tube([(x + 0.058, 0, 0.0), (x + 0.058, 0, z + 0.030)], 0.0105, 8, "enamel_milk", PAINT, name="pipe"),
          shell([(0.0, z + 0.074), (0.024, z + 0.072), (0.027, z + 0.064), (0.027, z + 0.050), (0.022, z + 0.044), (0.010, z + 0.042), (0.009, z + 0.022)], 12, "plastic_ink", at=(x + 0.058, 0, 0), far_segs=6, name="wheel"))
    if f:
        p.add(shell([(0.018, 0.0), (0.018, 0.003), (0.0108, 0.007)], 12, "brass", at=(x + 0.058, 0, 0), name="rosette"))
        # the key for letting the air out hangs on its own string, because it was lost twice
        a = first + 0.010
        p.add(ball(0.0065, (a - 0.008, 0, high - 0.036), 8, 5, "brass", name="bleed"), wire([(a - 0.008, -0.004, high - 0.040), (a - 0.010, -0.030, high - 0.085), (a - 0.009, -0.034, high - 0.150)], 0.0011, 4, "fabric_oat", name="string"),
              prism([(a - 0.016, high - 0.184), (a - 0.002, high - 0.184), (a - 0.004, high - 0.150), (a - 0.014, high - 0.150)], (-0.036, -0.032), "y", "brass", name="key"))
    p.colours({"paint": "milk"})
    p.closeup(at=(x, 0, 0.16), distance=0.62, yaw=34, pitch=20)
