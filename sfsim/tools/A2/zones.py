"""Coarse neighbourhood zones (lon/lat polygons) used for facade-style / colour / roof heuristics.
These are deliberately rough: they only steer procedural facade choices in D, never geometry."""
import numpy as np
import shapely
from common import lonlat_to_local

Z = {
    # Financial District, Union Square, Transbay, Rincon Hill, SoMa north of Folsom (east of 6th)
    'downtown': [(-122.4105, 37.7985), (-122.3990, 37.7990), (-122.3935, 37.7962), (-122.3872, 37.7905), (-122.3880, 37.7850),
                 (-122.3935, 37.7810), (-122.4030, 37.7745), (-122.4120, 37.7800), (-122.4140, 37.7850), (-122.4105, 37.7985)],
    # Oakland downtown / Lake Merritt towers
    'oakland_dt': [(-122.2800, 37.8130), (-122.2580, 37.8130), (-122.2580, 37.7960), (-122.2800, 37.7960)],
    # Victorian / Edwardian row-house belt
    'victorian': [(-122.4510, 37.7890), (-122.4420, 37.7935), (-122.4050, 37.8040), (-122.4020, 37.7990), (-122.4085, 37.7935),
                  (-122.4110, 37.7865), (-122.4160, 37.7800), (-122.4110, 37.7710), (-122.4040, 37.7660), (-122.3950, 37.7620),
                  (-122.3900, 37.7560), (-122.4000, 37.7520), (-122.4040, 37.7420), (-122.4200, 37.7340), (-122.4400, 37.7370),
                  (-122.4480, 37.7470), (-122.4540, 37.7640), (-122.4600, 37.7680), (-122.4580, 37.7760), (-122.4510, 37.7890)],
    # Chinatown / North Beach / Telegraph Hill: masonry mixed-use
    'chinatown': [(-122.4120, 37.8010), (-122.4020, 37.8030), (-122.4010, 37.7975), (-122.4060, 37.7905), (-122.4100, 37.7910)],
    # SoMa south, Mission Bay, Dogpatch, Potrero flats, Bayview/Hunters Point industrial
    'industrial': [(-122.4120, 37.7760), (-122.4000, 37.7700), (-122.3870, 37.7780), (-122.3830, 37.7650), (-122.3780, 37.7500),
                   (-122.3700, 37.7350), (-122.3560, 37.7270), (-122.3700, 37.7180), (-122.3920, 37.7250), (-122.3990, 37.7400),
                   (-122.4040, 37.7550), (-122.4100, 37.7640), (-122.4120, 37.7760)],
    # Mission Bay new development (modern mid-rise)
    'missionbay': [(-122.3990, 37.7745), (-122.3880, 37.7800), (-122.3860, 37.7700), (-122.3870, 37.7640), (-122.3980, 37.7650)],
    # Marina / Cow Hollow (Marina-style stucco + Edwardians)
    'marina': [(-122.4480, 37.8070), (-122.4260, 37.8080), (-122.4250, 37.7960), (-122.4470, 37.7930)],
    # Presidio (historic military: white/cream walls, red tile roofs)
    'presidio': [(-122.4850, 37.8100), (-122.4470, 37.8060), (-122.4470, 37.7880), (-122.4850, 37.7860)],
    # Treasure Island / Yerba Buena
    'treasure': [(-122.3800, 37.8350), (-122.3570, 37.8350), (-122.3570, 37.8030), (-122.3800, 37.8030)],
    # SFO airport
    'sfo': [(-122.4050, 37.6420), (-122.3600, 37.6420), (-122.3530, 37.6000), (-122.3900, 37.5980), (-122.4050, 37.6100)],
    # San Francisco city limits (rough, incl. Treasure Island)
    'sf': [(-122.5150, 37.7080), (-122.3930, 37.7080), (-122.3560, 37.7080), (-122.3560, 37.7400), (-122.3700, 37.7900),
           (-122.3500, 37.8000), (-122.3500, 37.8350), (-122.3850, 37.8350), (-122.4000, 37.8120), (-122.4700, 37.8120),
           (-122.4830, 37.8110), (-122.5150, 37.7900), (-122.5150, 37.7080)],
}
_ZG = {k: shapely.Polygon(np.column_stack(lonlat_to_local(np.array(v)[:, 0], np.array(v)[:, 1]))) for k, v in Z.items()}
for _g in _ZG.values(): shapely.prepare(_g)

def in_zone(name, x, z):
    return shapely.contains_xy(_ZG[name], np.asarray(x, dtype=np.float64), np.asarray(z, dtype=np.float64))
