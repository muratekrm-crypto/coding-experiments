"""Layout of the fictional Demo AVM, in local metres.

Demo AVM is **not a real place**. It exists so that the validator, the routing
network, the search index and the app can be developed and demonstrated
without drawing a single line of a real mall (project rule #1). Its tenants
are invented names, chosen to exercise Turkish letters (İ/ı, ş, ğ, ü, ö, ç)
and the "&"/"ve" equivalence.

The building is deliberately not a box, because real malls are not:

* the south façade is a circular arc;
* the east wing is turned 30° against the main block;
* an elliptical atrium opens levels 1 and 2 to the floor below;
* the site slopes, so there are street entrances on two levels (Zemin Kat and
  Alt Zemin), and the lower one sits behind a few steps with a ramp beside
  them — which is what makes the step-free route different from the fastest.

One escalator (K2) has an unknown direction and one level (Teras) has no plan
yet: both are there on purpose, to show how unverified data is presented.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from shapely.geometry import LineString, Point, Polygon
from shapely.geometry.base import BaseGeometry

from .geometry import arc_y, clean, door_on, ellipse, largest, rect, shared_edges, south_arc, union, wing, wing_point, wrect

MALL_HOURS = "Mo-Su 10:00-22:00"

# The (fictional) mall posts its floor names in Turkish only, so no level has an
# English label: the app shows the mall's own floor name in every language, as
# it must for a real mall ("Take the escalator up to 2. Kat"). ``name_en`` is
# for a mall that posts a second-language name itself, never for a translation.
LEVELS = {
    -2: {"name": "-2 Otopark", "short": "-2", "category": "parking", "name_en": None},
    -1: {"name": "Alt Zemin", "short": "AZ", "category": "unspecified", "name_en": None},
    0: {"name": "Zemin Kat", "short": "Z", "category": "unspecified", "name_en": None},
    1: {"name": "1. Kat", "short": "1", "category": "unspecified", "name_en": None},
    2: {"name": "2. Kat", "short": "2", "category": "unspecified", "name_en": None},
}
# A level the (fictional) mall has but for which no plan has been digitised.
LEVELS_WITHOUT_PLAN = {
    3: {
        "name": "Teras",
        "short": "T",
        "name_en": None,
        "plan_status": "in_progress",
        "directory": [
            {"name": "Teras Kafe Demo", "category": "cafe", "unit_number": "T-01"},
            {"name": "Gün Batımı Restoran", "category": "restaurant", "unit_number": "T-02"},
            {"name": "Açık Hava Sineması", "category": "cinema", "unit_number": "T-03"},
        ],
    }
}

# --- outlines ----------------------------------------------------------
MAIN_BLOCK = Polygon(south_arc() + [(120, 70), (12, 70), (0, 58)])
WING_BLOCK = wing(Polygon([(-14, -18), (46, -18), (52, -12), (52, 14), (46, 20), (-14, 20)]))
RETAIL_OUTLINE = largest(union(MAIN_BLOCK, WING_BLOCK))
PARKING_OUTLINE = rect(0, 0, 120, 70)
FORECOURT = clean(rect(38, -26, 82, 0).difference(RETAIL_OUTLINE))

# --- circulation shared by the retail levels ----------------------------
SPINE = rect(0, 31, 122, 39)
PLAZA = Polygon([(42, 27), (50, 22), (70, 22), (78, 27), (78, 43), (70, 48), (50, 48), (42, 43)])
SOUTH_ARM = rect(56, -13, 64, 24)
NORTH_ARM = rect(56, 46, 64, 70)
WING_CORRIDOR = wrect(-12, -4, 34.5, 4)  # overlaps the hall so the two merge after rotation
WING_HALL = wrect(34, -9, 46, 9)
ATRIUM = ellipse(60, 35, 11, 5.5)

# Core A (north-west) and core B (south-east): lifts, stairs, toilets.
LOBBY_A = rect(16, 39, 41, 42)
EL_A1 = rect(17, 42, 20, 45.5)
EL_A2 = rect(20.5, 42, 23.5, 45.5)
ST_S1 = rect(24.5, 42, 30, 49)
WC_CORR_A = rect(30.5, 42, 33.5, 57)
WC_M_A = rect(22, 50, 30.5, 57)
WC_F_A = rect(33.5, 42, 41, 49.5)
WC_ACC_A = rect(33.5, 50, 37.5, 53.5)
BABY_A = rect(33.5, 54, 38.5, 57)
CORE_A_ZONE = rect(16, 39, 41, 70)

LOBBY_B = rect(92, 28, 114, 31)
EL_B1 = rect(93, 24.5, 96, 28)
ST_S2 = rect(97, 21, 103, 28)
WC_CORR_B = rect(104, 14, 107, 28)
WC_M_B = rect(107, 21.5, 114, 28)
WC_F_B = rect(107, 14, 114, 21.5)
WC_ACC_B = rect(100, 14, 104, 17.5)
ROOM_B = rect(100, 18, 104, 20.5)
CORE_B_ZONE = rect(92, 14, 114, 31)

EL_P = rect(58.4, 41.2, 61.6, 44.4)  # glass lift at the atrium

# Escalators: (rectangle, edge at the lower landing, edge at the upper landing)
ESC_W_UP = rect(43.6, 30.5, 45.2, 39.5)
ESC_W_DN = rect(45.2, 30.5, 46.8, 39.5)
ESC_E_UP = rect(72.8, 30.5, 74.4, 39.5)
ESC_E_DN = rect(74.4, 30.5, 76.0, 39.5)
ESC_S_UP = rect(56.4, 4, 58.0, 13)
ESC_S_DN = rect(58.0, 4, 59.6, 13)
ESC_K1 = wrect(35, 5.4, 44, 7.0)
ESC_K2 = wrect(35, 7.0, 44, 8.6)
ST_S3 = wrect(35, -8.6, 42, -6.2)
TRV_UP = rect(100, 39, 102, 57)
TRV_DN = rect(102, 39, 104, 57)


def _edge(a: tuple[float, float], b: tuple[float, float]) -> LineString:
    return LineString([a, b])


def _wedge(u0: float, v0: float, u1: float, v1: float) -> LineString:
    return LineString([wing_point(u0, v0), wing_point(u1, v1)])


@dataclass
class Unit:
    key: str
    level: int
    geom: Polygon
    category: str
    name: str | None = None
    name_en: str | None = None
    unit_number: str | None = None
    restriction: str | None = None
    accessibility: list[str] | None = None
    ext: dict[str, Any] = field(default_factory=dict)


@dataclass
class Opening:
    key: str
    level: int
    geom: LineString
    category: str
    a: str  # unit key on one side
    b: str | None  # unit key on the other side; None = outside the map
    name: str | None = None
    name_en: str | None = None
    door: dict[str, Any] | None = None
    accessibility: list[str] | None = None
    ext: dict[str, Any] = field(default_factory=dict)


@dataclass
class Occupant:
    key: str
    unit: str
    name: str
    category: str
    hours: str | None = MALL_HOURS
    ext: dict[str, Any] = field(default_factory=dict)


@dataclass
class Amenity:
    key: str
    level: int
    point: tuple[float, float]
    category: str
    name: str | None
    name_en: str | None
    units: list[str]
    accessibility: list[str] | None = None
    hours: str | None = None
    ext: dict[str, Any] = field(default_factory=dict)


@dataclass
class EmergencyExit:
    """An emergency exit the mall itself publishes.

    It is drawn and listed, and that is all: it is not an opening, has no door
    in the walking network, and no route can start at, end at or pass through
    it. ``published_in`` says where the mall publishes it — without that it
    may not be shown at all.
    """

    key: str
    level: int
    point: tuple[float, float]
    name: str
    name_en: str | None
    published_in: str


@dataclass
class Overlay:
    """Kiosk, fixture or section: a polygon lying on top of units."""

    key: str
    kind: str  # kiosk | fixture | section
    level: int
    geom: Polygon
    category: str | None
    name: str | None = None
    name_en: str | None = None
    occupant: tuple[str, str] | None = None  # (name, category) for kiosks


@dataclass
class Connector:
    key: str
    kind: str  # elevator | escalator | stairs | movingwalkway | ramp | steps
    name: str
    name_en: str
    units: dict[int, str]  # level -> unit key
    openings: dict[int, list[str]]  # level -> opening keys
    direction: str  # up | down | both | unknown
    ext: dict[str, Any] = field(default_factory=dict)


class Level:
    def __init__(self, ordinal: int, outline: Polygon):
        self.ordinal = ordinal
        self.outline = outline
        self._walk: list[BaseGeometry] = []
        self._fixed: list[Unit] = []
        self._slots: list[Unit] = []
        self.units: list[Unit] = []
        self.walkways: list[Unit] = []

    def walk(self, *geoms: BaseGeometry) -> None:
        self._walk.extend(geoms)

    def fixed(self, key: str, geom: Polygon, category: str, **kw: Any) -> Unit:
        """A unit whose exact shape is given (core rooms, lifts, escalators)."""
        unit = Unit(f"{self.ordinal}/{key}", self.ordinal, geom, category, **kw)
        self._fixed.append(unit)
        return unit

    def slot(self, key: str, geom: BaseGeometry, category: str, **kw: Any) -> Unit:
        """A unit that takes whatever is left of ``geom`` once circulation and fixed units are removed."""
        unit = Unit(f"{self.ordinal}/{key}", self.ordinal, geom, category, **kw)
        self._slots.append(unit)
        return unit

    def resolve(self) -> None:
        fixed_union = union(*[u.geom for u in self._fixed])
        walk = union(*self._walk).intersection(self.outline).difference(fixed_union)
        walk = clean(walk)
        taken = union(fixed_union, walk)
        for unit in self._fixed:
            unit.geom = clean(unit.geom.intersection(self.outline))
        resolved: list[Unit] = []
        for unit in self._slots:
            geom = clean(unit.geom.intersection(self.outline).difference(taken), min_area=4.0)
            if geom is None:
                raise ValueError(f"slot {unit.key} has no area left")
            unit.geom = largest(geom)
            taken = union(taken, unit.geom)
            resolved.append(unit)
        # Whatever remains is back-of-house: it must be mapped, not left as a gap.
        rest = clean(self.outline.difference(taken), min_area=1.0)
        if rest is not None:
            for n, part in enumerate(getattr(rest, "geoms", [rest]), 1):
                resolved.append(
                    Unit(f"{self.ordinal}/boh-{n}", self.ordinal, part, "nonpublic", name="Teknik / Servis Alanı",
                         name_en="Back of house")
                )
        for n, part in enumerate(sorted(getattr(walk, "geoms", [walk]), key=lambda g: -g.area), 1):
            self.walkways.append(
                Unit(f"{self.ordinal}/walk-{n}", self.ordinal, part, "walkway",
                     name="Ana Koridor" if n == 1 else None, name_en="Main concourse" if n == 1 else None)
            )
        self.units = self.walkways + self._fixed + resolved

    def unit(self, key: str) -> Unit:
        full = key if "/" in key else f"{self.ordinal}/{key}"
        for u in self.units:
            if u.key == full:
                return u
        raise KeyError(full)

    def walkway_at(self, geom: BaseGeometry) -> Unit:
        """The walkway piece that touches ``geom``."""
        best = min(self.walkways, key=lambda w: w.geom.distance(geom))
        if best.geom.distance(geom) > 0.05:
            raise ValueError(f"nothing walkable touches {geom.wkt[:60]} on level {self.ordinal}")
        return best


class Venue:
    def __init__(self) -> None:
        self.levels: dict[int, Level] = {}
        self.openings: list[Opening] = []
        self.occupants: list[Occupant] = []
        self.amenities: list[Amenity] = []
        self.overlays: list[Overlay] = []
        self.connectors: list[Connector] = []
        self.emergency_exits: list[EmergencyExit] = []

    def emergency_exit(self, level: Level, key: str, near: tuple[float, float], *, published_in: str,
                       name: str = "Acil Çıkış", name_en: str | None = "Emergency exit") -> None:
        """A published emergency exit on the outer wall, at the wall point nearest to ``near``."""
        wall = level.outline.exterior
        p = wall.interpolate(wall.project(Point(near)))
        self.emergency_exits.append(EmergencyExit(key=f"{level.ordinal}/{key}", level=level.ordinal, point=(p.x, p.y),
                                                  name=name, name_en=name_en, published_in=published_in))

    # -- doors ----------------------------------------------------------
    def door(self, level: Level, unit_key: str, *, width: float = 2.4, at: float = 0.5, pick: int = 0,
             name: str | None = None, door_type: str = "open", suffix: str = "") -> Opening:
        """A door between a unit and the walkway it fronts, placed on their shared edge."""
        unit = level.unit(unit_key)
        candidates: list[tuple[LineString, Unit]] = []
        for walkway in level.walkways:
            for line in shared_edges(unit.geom, walkway.geom):
                if line.length >= 1.2:
                    candidates.append((line, walkway))
        candidates.sort(key=lambda c: -c[0].length)
        if not candidates:
            raise ValueError(f"{unit.key} does not front a walkway")
        line, walkway = candidates[min(pick, len(candidates) - 1)]
        opening = Opening(
            key=f"{unit.key}/door{suffix}",
            level=level.ordinal,
            geom=door_on(line, width, at),
            category="pedestrian",
            a=walkway.key,
            b=unit.key,
            name=name,
            door={"type": door_type, "automatic": door_type == "sliding", "material": "glass" if door_type != "open" else None},
        )
        self.openings.append(opening)
        return opening

    def edge_door(self, level: Level, key: str, unit_key: str, edge: LineString, *, category: str = "pedestrian",
                  other: str | None = "walk", name: str | None = None, name_en: str | None = None,
                  door_type: str = "open", ext: dict[str, Any] | None = None,
                  accessibility: list[str] | None = None) -> Opening:
        """A door on an explicitly given edge (lift doors, escalator landings, street doors)."""
        # "walk" = whichever walkway piece this edge lies on (street doors).
        unit = level.walkway_at(edge) if unit_key == "walk" else level.unit(unit_key)
        if unit.geom.boundary.distance(edge) > 0.05:
            raise ValueError(f"door {key} is not on the boundary of {unit.key}")
        if other == "walk":
            other_key: str | None = level.walkway_at(edge).key
        elif other is None:
            other_key = None
        else:
            other_key = level.unit(other).key
        opening = Opening(
            key=f"{level.ordinal}/{key}",
            level=level.ordinal,
            geom=edge,
            category=category,
            a=unit.key,
            b=other_key,
            name=name,
            name_en=name_en,
            door={"type": door_type, "automatic": door_type in ("sliding", "revolving"),
                  "material": "glass" if door_type in ("sliding", "revolving", "swinging") else None},
            accessibility=accessibility,
            ext=ext or {},
        )
        self.openings.append(opening)
        return opening

    def tenant(self, level: Level, unit_key: str, name: str, category: str, **ext: Any) -> None:
        unit = level.unit(unit_key)
        self.occupants.append(Occupant(key=f"{unit.key}/occupant", unit=unit.key, name=name, category=category, ext=ext))

    def amenity(self, level: Level, key: str, point: tuple[float, float], category: str, name: str | None,
                name_en: str | None, **kw: Any) -> None:
        p = Point(point)
        containing = [u.key for u in level.units if u.geom.buffer(0.01).contains(p)]
        if not containing:
            raise ValueError(f"amenity {key} is outside every unit on level {level.ordinal}")
        self.amenities.append(
            Amenity(key=f"{level.ordinal}/{key}", level=level.ordinal, point=point, category=category, name=name,
                    name_en=name_en, units=containing[:1], **kw)
        )


def _core_a(level: Level, *, toilets: bool = True, baby: bool = True) -> None:
    level.walk(LOBBY_A)
    level.fixed("lift-A1", EL_A1, "elevator", name="Asansör A1", name_en="Lift A1", accessibility=["wheelchair"])
    level.fixed("lift-A2", EL_A2, "elevator", name="Asansör A2", name_en="Lift A2", accessibility=["wheelchair"])
    level.fixed("stairs-S1", ST_S1, "stairs", name="Merdiven S1", name_en="Stairs S1")
    if toilets:
        level.walk(WC_CORR_A)
        level.fixed("wc-A-male", WC_M_A, "restroom.male", name="WC (Erkek)", name_en="Toilets (men)")
        level.fixed("wc-A-female", WC_F_A, "restroom.female", name="WC (Kadın)", name_en="Toilets (women)")
        level.fixed("wc-A-accessible", WC_ACC_A, "restroom.unisex.wheelchair", name="Engelli WC",
                    name_en="Accessible toilet", accessibility=["wheelchair"])
        if baby:
            level.fixed("baby-A", BABY_A, "mothersroom", name="Bebek Bakım Odası", name_en="Baby care room")


def _core_b(level: Level, room: tuple[str, str, str, str] | None = None) -> None:
    level.walk(LOBBY_B, WC_CORR_B)
    level.fixed("lift-B1", EL_B1, "elevator", name="Asansör B1", name_en="Lift B1", accessibility=["wheelchair"])
    level.fixed("stairs-S2", ST_S2, "stairs", name="Merdiven S2", name_en="Stairs S2")
    level.fixed("wc-B-male", WC_M_B, "restroom.male", name="WC (Erkek)", name_en="Toilets (men)")
    level.fixed("wc-B-female", WC_F_B, "restroom.female", name="WC (Kadın)", name_en="Toilets (women)")
    level.fixed("wc-B-accessible", WC_ACC_B, "restroom.unisex.wheelchair", name="Engelli WC",
                name_en="Accessible toilet", accessibility=["wheelchair"])
    if room:
        key, category, name, name_en = room
        level.fixed(key, ROOM_B, category, name=name, name_en=name_en)


def _core_doors(venue: Venue, level: Level, *, toilets_a: bool = True, baby: bool = True, core_b: bool = True,
                room_b: str | None = None) -> None:
    o = level.ordinal
    venue.edge_door(level, "lift-A1/door", "lift-A1", _edge((17.6, 42), (19.4, 42)), door_type="sliding",
                    accessibility=["wheelchair"])
    venue.edge_door(level, "lift-A2/door", "lift-A2", _edge((21.1, 42), (22.9, 42)), door_type="sliding",
                    accessibility=["wheelchair"])
    venue.edge_door(level, "stairs-S1/door", "stairs-S1", _edge((26, 42), (28.5, 42)), door_type="swinging")
    if toilets_a:
        venue.edge_door(level, "wc-A-male/door", "wc-A-male", _edge((30.5, 52.5), (30.5, 54)), door_type="swinging")
        venue.edge_door(level, "wc-A-female/door", "wc-A-female", _edge((33.5, 45), (33.5, 46.5)), door_type="swinging")
        venue.edge_door(level, "wc-A-accessible/door", "wc-A-accessible", _edge((33.5, 51), (33.5, 52.4)),
                        door_type="sliding", accessibility=["wheelchair"])
        if baby:
            venue.edge_door(level, "baby-A/door", "baby-A", _edge((33.5, 54.8), (33.5, 56.2)), door_type="swinging")
    if core_b:
        venue.edge_door(level, "lift-B1/door", "lift-B1", _edge((93.6, 28), (95.4, 28)), door_type="sliding",
                        accessibility=["wheelchair"])
        venue.edge_door(level, "stairs-S2/door", "stairs-S2", _edge((98.5, 28), (101, 28)), door_type="swinging")
        venue.edge_door(level, "wc-B-male/door", "wc-B-male", _edge((107, 24), (107, 25.5)), door_type="swinging")
        venue.edge_door(level, "wc-B-female/door", "wc-B-female", _edge((107, 17), (107, 18.5)), door_type="swinging")
        venue.edge_door(level, "wc-B-accessible/door", "wc-B-accessible", _edge((104, 15), (104, 16.4)),
                        door_type="sliding", accessibility=["wheelchair"])
        if room_b:
            venue.edge_door(level, f"{room_b}/door", room_b, _edge((104, 18.6), (104, 20)), door_type="swinging")
    _ = o


def _retail_slots(level: Level, tenants: dict[str, tuple[str, str]]) -> None:
    """Shop slots common to the retail levels; ``tenants`` maps slot -> (unit number, category)."""
    x_cuts_n = {"N1": (0, 16), "N2": (41, 56), "N3": (64, 80), "N4": (80, 92), "N5": (92, 104), "N6": (104, 126)}
    x_cuts_s = {"S1": (0, 20), "S2": (20, 32), "S3": (32, 44), "S4": (44, 56), "S5": (64, 78), "S6": (78, 92)}
    main_only = MAIN_BLOCK
    for slot, (x0, x1) in x_cuts_n.items():
        if slot in tenants:
            number, category = tenants[slot]
            level.slot(slot, rect(x0, 39, x1, 70).intersection(main_only), category, unit_number=number)
    for slot, (x0, x1) in x_cuts_s.items():
        if slot in tenants:
            number, category = tenants[slot]
            level.slot(slot, rect(x0, -14, x1, 31).intersection(main_only), category, unit_number=number)
    if "S7" in tenants:
        number, category = tenants["S7"]
        level.slot("S7", union(rect(92, -14, 120, 14), rect(114, 14, 120, 31)).intersection(main_only), category,
                   unit_number=number)
    wing_only = WING_BLOCK.difference(MAIN_BLOCK)
    wing_slots = {
        "WN1": (4, 4, 14, 20), "WN2": (14, 4, 24, 20), "WN3": (24, 4, 34, 20),
        "WS1": (-14, -18, 14, -4), "WS2": (14, -18, 24, -4), "WS3": (24, -18, 34, -4),
        "WEND": None,
    }
    for slot, box_ in wing_slots.items():
        if slot not in tenants:
            continue
        number, category = tenants[slot]
        if box_ is None:
            geom = wing(Polygon([(34, -18), (46, -18), (52, -12), (52, 14), (46, 20), (34, 20)]))
        else:
            geom = wrect(*box_)
        level.slot(slot, geom.intersection(wing_only), category, unit_number=number)


def build() -> Venue:
    venue = Venue()

    # ================= -2 OTOPARK ==========================================
    p2 = Level(-2, PARKING_OUTLINE)
    venue.levels[-2] = p2
    p2.walk(rect(16, 36, 107, 39), LOBBY_A, rect(104, 39, 107, 61), rect(99, 57, 107, 61))
    p2.fixed("lift-A1", EL_A1, "elevator", name="Asansör A1", name_en="Lift A1", accessibility=["wheelchair"])
    p2.fixed("lift-A2", EL_A2, "elevator", name="Asansör A2", name_en="Lift A2", accessibility=["wheelchair"])
    p2.fixed("stairs-S1", ST_S1, "stairs", name="Merdiven S1", name_en="Stairs S1")
    p2.fixed("travelator-T1", TRV_UP, "movingwalkway", name="Yürüyen Bant T1", name_en="Travelator T1")
    p2.fixed("travelator-T2", TRV_DN, "movingwalkway", name="Yürüyen Bant T2", name_en="Travelator T2")
    p2.fixed("plant", rect(16, 42, 41, 70).difference(union(EL_A1, EL_A2, ST_S1)), "nonpublic",
             name="Teknik Hacim", name_en="Plant room")
    p2.slot("P2-A", union(rect(0, 0, 60, 36), rect(0, 36, 16, 70)), "parking", name="P2 – A", name_en="P2 – A", ext={"parking_zone": "P2 – A"})
    p2.slot("P2-B", union(rect(60, 0, 120, 36), rect(41, 36, 120, 70)), "parking", name="P2 – B", name_en="P2 – B", ext={"parking_zone": "P2 – B"})
    p2.resolve()
    venue.edge_door(p2, "lift-A1/door", "lift-A1", _edge((17.6, 42), (19.4, 42)), door_type="sliding", accessibility=["wheelchair"])
    venue.edge_door(p2, "lift-A2/door", "lift-A2", _edge((21.1, 42), (22.9, 42)), door_type="sliding", accessibility=["wheelchair"])
    venue.edge_door(p2, "stairs-S1/door", "stairs-S1", _edge((26, 42), (28.5, 42)), door_type="swinging")
    venue.edge_door(p2, "travelator-T1/low", "travelator-T1", _edge((100.2, 57), (101.8, 57)))
    venue.edge_door(p2, "travelator-T2/low", "travelator-T2", _edge((102.2, 57), (103.8, 57)))
    venue.edge_door(p2, "P2-A/access", "P2-A", _edge((40, 36), (48, 36)), name="P2 – A yaya geçişi",
                    name_en="P2 – A pedestrian access")
    venue.edge_door(p2, "P2-B/access", "P2-B", _edge((72, 36), (80, 36)), name="P2 – B yaya geçişi",
                    name_en="P2 – B pedestrian access")
    venue.edge_door(p2, "vehicle-entrance", "P2-A", _edge((0, 8), (0, 14)), category="automobile", other=None,
                    name="Otopark Girişi / Çıkışı",
                    ext={"gate_label": "Otopark Girişi", "opens_to": "Örnek Sokak (araç)",
                         "opens_to_en": "Örnek Sokak (vehicles)", "side": "west"})
    venue.amenity(p2, "pay-1", (18.5, 40.2), "cashier", "Otopark Ödeme Noktası", "Parking pay station",
                  ext={"facility": "parking_payment"})
    venue.amenity(p2, "pay-2", (105.5, 59.5), "cashier", "Otopark Ödeme Noktası", "Parking pay station",
                  ext={"facility": "parking_payment"})
    venue.amenity(p2, "ev-1", (112, 12), "parking.ev", "Elektrikli Araç Şarj", "EV charging",
                  ext={"facility": "ev_charging"})
    venue.amenity(p2, "parking-A", (30, 18), "parking", "P2 – A", "P2 – A", ext={"parking_zone": "P2 – A"})
    venue.amenity(p2, "parking-B", (90, 18), "parking", "P2 – B", "P2 – B", ext={"parking_zone": "P2 – B"})

    # ================= -1 ALT ZEMİN ========================================
    b1 = Level(-1, RETAIL_OUTLINE)
    venue.levels[-1] = b1
    hall_b1 = wrect(30, -9, 42, 9)
    vestibule = wrect(45, -5, 52, 11)
    b1.walk(SPINE, PLAZA, SOUTH_ARM, wrect(-12, -4, 30.5, 4), hall_b1, vestibule)
    _core_a(b1, baby=False)
    _core_b(b1)
    b1.fixed("escalator-S-up", ESC_S_UP, "escalator", name="Yürüyen Merdiven S (yukarı)", name_en="Escalator S (up)")
    b1.fixed("escalator-S-down", ESC_S_DN, "escalator", name="Yürüyen Merdiven S (aşağı)", name_en="Escalator S (down)")
    b1.fixed("travelator-T1", TRV_UP, "movingwalkway", name="Yürüyen Bant T1", name_en="Travelator T1")
    b1.fixed("travelator-T2", TRV_DN, "movingwalkway", name="Yürüyen Bant T2", name_en="Travelator T2")
    b1.fixed("steps-K4", wrect(42, -4, 45, -1), "steps", name="Basamaklar (Kapı 4)", name_en="Steps (Kapı 4)")
    b1.fixed("ramp-K4", wrect(36, 9, 45, 11), "ramp", name="Rampa (Kapı 4)", name_en="Ramp (Kapı 4)",
             accessibility=["wheelchair"])
    b1.fixed("planter-K4", wrect(42, -1, 45, 9), "vegetation", name="Çiçeklik", name_en="Planter")
    b1.fixed("mescit-f", rect(0, 39, 8, 52), "room", name="Mescit (Kadın)", name_en="Prayer room (women)")
    b1.fixed("mescit-m", rect(8, 39, 16, 52), "room", name="Mescit (Erkek)", name_en="Prayer room (men)")
    b1.slot("HYPER", union(rect(80, 39, 126, 70).intersection(MAIN_BLOCK),
                          wing(Polygon([(-14, 0), (52, 0), (52, 14), (46, 20), (-14, 20)])).difference(MAIN_BLOCK)),
            "room", unit_number="AZ-01")
    b1.slot("AZ-N2", rect(41, 39, 60, 70).intersection(MAIN_BLOCK), "room", unit_number="AZ-02")
    b1.slot("AZ-N3", rect(60, 39, 80, 70).intersection(MAIN_BLOCK), "room", unit_number="AZ-03")
    for slot, (x0, x1), number in (("AZ-S1", (0, 20), "AZ-04"), ("AZ-S2", (20, 32), "AZ-05"), ("AZ-S3", (32, 44), "AZ-06"),
                                   ("AZ-S4", (44, 56), "AZ-07"), ("AZ-S5", (64, 78), "AZ-08"), ("AZ-S6", (78, 92), "AZ-09")):
        b1.slot(slot, rect(x0, -14, x1, 31).intersection(MAIN_BLOCK), "room", unit_number=number)
    b1.slot("AZ-S7", union(rect(92, -14, 120, 14), rect(114, 14, 120, 31)).intersection(MAIN_BLOCK), "room",
            unit_number="AZ-10")
    wing_only = WING_BLOCK.difference(MAIN_BLOCK)
    b1.slot("AZ-W1", wrect(-14, -18, 17, -4).intersection(wing_only), "room", unit_number="AZ-11")
    b1.slot("AZ-W2", wrect(17, -18, 30, -4).intersection(wing_only), "room", unit_number="AZ-12")
    b1.slot("AZ-W3", wing(Polygon([(30, -18), (46, -18), (52, -12), (52, 0), (30, 0)])).intersection(wing_only),
            "nonpublic", name="Mal Kabul / Depo", name_en="Goods-in / storage")
    b1.resolve()
    _core_doors(venue, b1, baby=False)
    venue.edge_door(b1, "escalator-S-up/low", "escalator-S-up", _edge((56.6, 4), (57.8, 4)))
    venue.edge_door(b1, "escalator-S-down/low", "escalator-S-down", _edge((58.2, 4), (59.4, 4)))
    venue.edge_door(b1, "travelator-T1/high", "travelator-T1", _edge((100.2, 39), (101.8, 39)))
    venue.edge_door(b1, "travelator-T2/high", "travelator-T2", _edge((102.2, 39), (103.8, 39)))
    venue.edge_door(b1, "steps-K4/in", "steps-K4", _wedge(42, -3.6, 42, -1.4))
    venue.edge_door(b1, "steps-K4/out", "steps-K4", _wedge(45, -3.6, 45, -1.4))
    venue.edge_door(b1, "ramp-K4/in", "ramp-K4", _wedge(36.3, 9, 38.3, 9), accessibility=["wheelchair"])
    venue.edge_door(b1, "ramp-K4/out", "ramp-K4", _wedge(45, 9.2, 45, 10.8), accessibility=["wheelchair"])
    venue.edge_door(b1, "gate-4", "walk", _wedge(52, -2, 52, 2), category="pedestrian.principal",
                    other=None, name="Kapı 4", door_type="sliding", accessibility=["wheelchair"],
                    ext={"gate_label": "Kapı 4", "opens_to": "Vadi Caddesi (alt kot)", "opens_to_en": "Vadi Caddesi (lower street)",
                         "side": "east", "hours": MALL_HOURS})
    venue.edge_door(b1, "metro-link", "walk", LineString([(57, arc_y(57)), (63, arc_y(63))]),
                    category="pedestrian.transit", other=None, name="Metro Bağlantısı",
                    door_type="open", accessibility=["wheelchair"],
                    ext={"gate_label": "Metro Bağlantısı", "opens_to": "M0 Demo İstasyonu (kurgusal metro)",
                         "opens_to_en": "M0 Demo Station (fictional metro)", "side": "south", "hours": "Mo-Su 06:00-24:00",
                         "transit": "metro"})
    venue.edge_door(b1, "mescit-f/door", "mescit-f", _edge((3, 39), (4.6, 39)), door_type="swinging")
    venue.edge_door(b1, "mescit-m/door", "mescit-m", _edge((11, 39), (12.6, 39)), door_type="swinging")
    venue.door(b1, "HYPER", width=6, pick=0, door_type="sliding")
    venue.door(b1, "HYPER", width=4, pick=1, door_type="sliding", suffix="-2")
    for key in ("AZ-N2", "AZ-N3", "AZ-S1", "AZ-S2", "AZ-S3", "AZ-S4", "AZ-S5", "AZ-S6", "AZ-S7", "AZ-W1", "AZ-W2"):
        venue.door(b1, key, door_type="sliding")
    for key, name, cat in (
        ("HYPER", "Demo Hipermarket", "hypermarket"), ("AZ-N2", "Fotoğrafçı Işık", "photography"),
        ("AZ-N3", "Hızlı Kargo Noktası", "courier"), ("AZ-S1", "İğne İplik Terzi", "sewingalterations"),
        ("AZ-S2", "Lostra Usta", "shoerepair"), ("AZ-S3", "Köpük Kuru Temizleme", "drycleaning"),
        ("AZ-S4", "Anahtarcı Kemal", "locksmith"), ("AZ-S5", "Örnek Bank Şubesi", "bank"),
        ("AZ-S6", "Pati Dünyası", "petstore"), ("AZ-S7", "Usta Yapı Market", "hardware"),
        ("AZ-W1", "Papatya Çiçekçi", "florist"), ("AZ-W2", "Balıkçı Barınağı", "seafoodmarket"),
    ):
        venue.tenant(b1, key, name, cat)
    venue.amenity(b1, "prayer-f", (4, 46), "prayerroom.islam.female", "Mescit (Kadın)", "Prayer room (women)")
    venue.amenity(b1, "prayer-m", (12, 46), "prayerroom.islam.male", "Mescit (Erkek)", "Prayer room (men)")
    venue.amenity(b1, "atm-1", (66, 20), "atm", "ATM", "ATM")
    venue.amenity(b1, "metro", (60, -9.5), "rail.muni", "M0 Demo İstasyonu (kurgusal)", "M0 Demo Station (fictional)",
                  ext={"facility": "metro"})

    # ================= ZEMİN KAT ===========================================
    z = Level(0, largest(union(RETAIL_OUTLINE, FORECOURT)))
    venue.levels[0] = z
    z.walk(SPINE, PLAZA, SOUTH_ARM, NORTH_ARM, WING_CORRIDOR, WING_HALL)
    _core_a(z)
    # The brief lists family restrooms by name; the ground floor has one, so the type is exercised end to end.
    _core_b(z, room=("room-B", "restroom.family", "Aile WC", "Family toilet"))
    z.fixed("lift-P", EL_P, "elevator", name="Panoramik Asansör", name_en="Glass lift", accessibility=["wheelchair"])
    z.fixed("escalator-W-up", ESC_W_UP, "escalator", name="Yürüyen Merdiven W (yukarı)", name_en="Escalator W (up)")
    z.fixed("escalator-W-down", ESC_W_DN, "escalator", name="Yürüyen Merdiven W (aşağı)", name_en="Escalator W (down)")
    z.fixed("escalator-S-up", ESC_S_UP, "escalator", name="Yürüyen Merdiven S (yukarı)", name_en="Escalator S (up)")
    z.fixed("escalator-S-down", ESC_S_DN, "escalator", name="Yürüyen Merdiven S (aşağı)", name_en="Escalator S (down)")
    z.fixed("stairs-S3", ST_S3, "stairs", name="Merdiven S3", name_en="Stairs S3")
    z.fixed("forecourt", FORECOURT, "unenclosedarea", name="Ön Meydan", name_en="Forecourt")
    _retail_slots(z, {
        "N1": ("Z-01", "room"), "N2": ("Z-02", "room"), "N3": ("Z-03", "room"), "N4": ("Z-04", "room"),
        "N5": ("Z-05", "room"), "N6": ("Z-06", "foodservice"), "S1": ("Z-07", "room"), "S2": ("Z-08", "room"),
        "S3": ("Z-09", "room"), "S4": ("Z-10", "foodservice"), "S5": ("Z-11", "room"), "S6": ("Z-12", "room"),
        "S7": ("Z-13", "room"), "WN1": ("Z-14", "room"), "WN2": ("Z-15", "room"), "WN3": ("Z-16", "room"),
        "WS1": ("Z-17", "foodservice"), "WS2": ("Z-18", "room"), "WS3": ("Z-19", "room"), "WEND": ("Z-20", "room"),
    })
    z.resolve()
    _core_doors(venue, z, room_b="room-B")
    venue.edge_door(z, "lift-P/door", "lift-P", _edge((59.1, 44.4), (60.9, 44.4)), door_type="sliding", accessibility=["wheelchair"])
    venue.edge_door(z, "escalator-W-up/low", "escalator-W-up", _edge((43.8, 30.5), (45.0, 30.5)))
    venue.edge_door(z, "escalator-W-down/low", "escalator-W-down", _edge((45.4, 30.5), (46.6, 30.5)))
    venue.edge_door(z, "escalator-S-up/high", "escalator-S-up", _edge((56.6, 13), (57.8, 13)))
    venue.edge_door(z, "escalator-S-down/high", "escalator-S-down", _edge((58.2, 13), (59.4, 13)))
    venue.edge_door(z, "stairs-S3/low", "stairs-S3", _wedge(35, -8.4, 35, -6.4))
    venue.edge_door(z, "gate-1", "walk", LineString([(57, arc_y(57)), (63, arc_y(63))]), category="pedestrian.principal",
                    other="forecourt", name="Kapı 1", door_type="revolving", accessibility=["wheelchair"],
                    ext={"gate_label": "Kapı 1", "opens_to": "Deneme Caddesi – Ön Meydan", "opens_to_en": "Deneme Caddesi – forecourt",
                         "side": "south", "hours": MALL_HOURS, "main": True})
    venue.edge_door(z, "gate-2", "walk", _edge((57.5, 70), (62.5, 70)), category="pedestrian.principal", other=None,
                    name="Kapı 2", door_type="sliding", accessibility=["wheelchair"],
                    ext={"gate_label": "Kapı 2", "opens_to": "Kuzey Sokak", "opens_to_en": "Kuzey Sokak", "side": "north",
                         "hours": MALL_HOURS})
    venue.edge_door(z, "gate-3", "walk", _edge((0, 32.5), (0, 37.5)), category="pedestrian.principal", other=None,
                    name="Kapı 3", door_type="sliding", accessibility=["wheelchair"],
                    ext={"gate_label": "Kapı 3", "opens_to": "Batı Sokak – otobüs durağı yönü",
                         "opens_to_en": "Batı Sokak – towards the bus stop", "side": "west", "hours": "Mo-Su 08:00-22:00"})
    venue.door(z, "S7", width=6, door_type="sliding")
    venue.door(z, "WEND", width=5, door_type="sliding")
    for key in ("N1", "N2", "N3", "N4", "N5", "N6", "S1", "S2", "S3", "S4", "S5", "S6", "WN1", "WN2", "WN3", "WS1", "WS2", "WS3"):
        venue.door(z, key, door_type="sliding")
    for key, name, cat in (
        ("N1", "Çınaraltı Kitabevi", "books"), ("N2", "Gökkuşağı Oyuncak", "toystore"), ("N3", "Işıltı Kozmetik", "cosmetics"),
        ("N4", "Demo Eczanesi", "pharmacy"), ("N5", "Ada Optik", "opticians"), ("N6", "Tuz & Biber Lokantası", "restaurant"),
        ("S1", "Poyraz Spor", "sportswear"), ("S2", "Şeker Çocuk", "clothing.childrens"), ("S3", "Ünlü Ayakkabı", "shoes"),
        ("S4", "Kahve Limanı", "coffee"), ("S5", "İpek Ev Tekstili", "linens"), ("S6", "Yakamoz Kuyumculuk", "jewelry"),
        ("S7", "Büyük Mağaza Demo", "departmentstore"), ("WN1", "Fıstık Çikolata", "chocolate"),
        ("WN2", "Deniz Telefon", "mobilephones"), ("WN3", "Lale Saat", "watches"), ("WS1", "Nar Çay Evi", "tea"),
        ("WS2", "Bulut Bebe", "babyclothesandsupplies"), ("WS3", "Zeytin Dalı Şarküteri", "delicatessen"),
        ("WEND", "Teknoloji Evi Demo", "electronicappliances"),
    ):
        venue.tenant(z, key, name, cat)
    venue.overlays += [
        Overlay("0/info-desk", "fixture", 0, rect(58.5, 26.5, 61.5, 28), "desk", "Danışma", "Information desk"),
        Overlay("0/kiosk-1", "kiosk", 0, rect(52, 33.5, 55, 36.5), None, "K-01", None, ("Demo Dondurma", "icecream")),
        Overlay("0/kiosk-2", "kiosk", 0, rect(65, 33.5, 68, 36.5), None, "K-02", None, ("Kılıf Köşesi", "cellphoneaccessories")),
        Overlay("0/fountain", "fixture", 0, ellipse(60, 35, 2.2, 2.2, 24), "water", "Süs Havuzu", "Fountain"),
        Overlay("0/benches-w", "fixture", 0, rect(24, 34.4, 30, 35.6), "furniture", "Oturma Bankları", "Benches"),
        Overlay("0/benches-e", "fixture", 0, rect(86, 34.4, 92, 35.6), "furniture", "Oturma Bankları", "Benches"),
    ]
    venue.amenity(z, "info", (60, 26), "information", "Danışma", "Information desk")
    venue.amenity(z, "lost-found", (61.8, 26), "lostandfound", "Kayıp Eşya", "Lost and found")
    venue.amenity(z, "stroller", (58.2, 26), "strollerrental", "Bebek Arabası Kiralama", "Stroller rental")
    venue.amenity(z, "atm-1", (58, 62), "atm", "ATM", "ATM")
    venue.amenity(z, "atm-2", (62, 62), "atm", "ATM", "ATM")
    venue.amenity(z, "aed", (25, 40.5), "defibrillator", "Defibrilatör (AED)", "Defibrillator (AED)")
    venue.amenity(z, "taxi", (48, -18), "taxi", "Taksi Durağı", "Taxi stand", ext={"facility": "taxi"})
    venue.amenity(z, "bus", (74, -20), "bus.muni", "Otobüs Durağı (kurgusal)", "Bus stop (fictional)", ext={"facility": "bus"})

    # ================= 1. KAT ==============================================
    k1 = Level(1, RETAIL_OUTLINE)
    venue.levels[1] = k1
    k1.walk(SPINE, PLAZA, SOUTH_ARM.intersection(rect(56, 14, 64, 24)), NORTH_ARM.intersection(rect(56, 46, 64, 58)),
            WING_CORRIDOR, WING_HALL)
    _core_a(k1)
    _core_b(k1, room=("room-B", "mothersroom", "Bebek Bakım Odası", "Baby care room"))
    k1.fixed("atrium", ATRIUM, "opentobelow", name="Galeri Boşluğu", name_en="Atrium void")
    k1.fixed("entrance-void", rect(56, -14, 64, 14).intersection(MAIN_BLOCK), "opentobelow", name="Giriş Galerisi",
             name_en="Entrance hall void")
    k1.slot("N7", rect(56, 58, 64, 70), "room", unit_number="1-21")
    k1.fixed("lift-P", EL_P, "elevator", name="Panoramik Asansör", name_en="Glass lift", accessibility=["wheelchair"])
    k1.fixed("escalator-W-up", ESC_W_UP, "escalator", name="Yürüyen Merdiven W (yukarı)", name_en="Escalator W (up)")
    k1.fixed("escalator-W-down", ESC_W_DN, "escalator", name="Yürüyen Merdiven W (aşağı)", name_en="Escalator W (down)")
    k1.fixed("escalator-E-up", ESC_E_UP, "escalator", name="Yürüyen Merdiven E (yukarı)", name_en="Escalator E (up)")
    k1.fixed("escalator-E-down", ESC_E_DN, "escalator", name="Yürüyen Merdiven E (aşağı)", name_en="Escalator E (down)")
    k1.fixed("escalator-K1", ESC_K1, "escalator", name="Yürüyen Merdiven K1", name_en="Escalator K1")
    k1.fixed("escalator-K2", ESC_K2, "escalator", name="Yürüyen Merdiven K2", name_en="Escalator K2")
    k1.fixed("stairs-S3", ST_S3, "stairs", name="Merdiven S3", name_en="Stairs S3")
    _retail_slots(k1, {
        "N1": ("1-01", "room"), "N2": ("1-02", "room"), "N3": ("1-03", "room"), "N4": ("1-04", "room"),
        "N5": ("1-05", "room"), "N6": ("1-06", "room"), "S1": ("1-07", "room"), "S2": ("1-08", "room"),
        "S3": ("1-09", "room"), "S4": ("1-10", "room"), "S5": ("1-11", "room"), "S6": ("1-12", "foodservice"),
        "S7": ("1-13", "room"), "WN1": ("1-14", "room"), "WN2": ("1-15", "room"), "WN3": ("1-16", "room"),
        "WS1": ("1-17", "room"), "WS2": ("1-18", "room"), "WS3": ("1-19", "room"), "WEND": ("1-20", "recreation"),
    })
    k1.resolve()
    _core_doors(venue, k1, room_b="room-B")
    venue.edge_door(k1, "lift-P/door", "lift-P", _edge((59.1, 44.4), (60.9, 44.4)), door_type="sliding", accessibility=["wheelchair"])
    venue.edge_door(k1, "escalator-W-up/high", "escalator-W-up", _edge((43.8, 39.5), (45.0, 39.5)))
    venue.edge_door(k1, "escalator-W-down/high", "escalator-W-down", _edge((45.4, 39.5), (46.6, 39.5)))
    venue.edge_door(k1, "escalator-E-up/low", "escalator-E-up", _edge((73.0, 39.5), (74.2, 39.5)))
    venue.edge_door(k1, "escalator-E-down/low", "escalator-E-down", _edge((74.6, 39.5), (75.8, 39.5)))
    venue.edge_door(k1, "escalator-K1/low", "escalator-K1", _wedge(35, 5.6, 35, 6.8))
    venue.edge_door(k1, "escalator-K2/low", "escalator-K2", _wedge(35, 7.2, 35, 8.4))
    venue.edge_door(k1, "stairs-S3/high", "stairs-S3", _wedge(42, -8.4, 42, -6.4))
    venue.door(k1, "S7", width=6, door_type="sliding")
    venue.door(k1, "WEND", width=5, door_type="open")
    venue.door(k1, "N7", door_type="sliding")
    for key in ("N1", "N2", "N3", "N4", "N5", "N6", "S1", "S2", "S3", "S4", "S5", "S6", "WN1", "WN2", "WN3", "WS1", "WS2", "WS3"):
        venue.door(k1, key, door_type="sliding")
    for key, name, cat in (
        ("N1", "Gönül Kırtasiye", "stationery"), ("N2", "Yıldız Bavul", "luggage"), ("N3", "Çağla Kadın Giyim", "clothing.womens"),
        ("N4", "Öztürk Erkek Giyim", "clothing.mens"), ("N5", "Şık Aksesuar", "accessories"), ("N6", "Ilgaz Outdoor", "sportswear"),
        ("S1", "Mor Menekşe Parfümeri", "perfume"), ("S2", "Güneş Gözlük Evi", "eyewear.opticians"),
        ("S3", "Akıllı Telefon Tamir", "mobilephonerepair"), ("S4", "Düğme İç Giyim", "lingerie"),
        ("S5", "Hobi Atölyesi", "hobbyshop"), ("S6", "Mis Kokulu Fırın Kafe", "cafe"),
        ("S7", "Ev & Yaşam Demo", "homedecor"), ("WN1", "Çanta Durağı", "leathergoods"),
        ("WN2", "Oyun Kutusu", "videogamesandconsoles"), ("WN3", "Berber Şükrü", "barber"),
        ("WS1", "Güzellik Salonu İnci", "beautysalon"), ("WS2", "Döviz Demo", "currencyexchange"),
        ("WS3", "Gezgin Seyahat", "travelagent"), ("N7", "Kırmızı Balon Parti Evi", "giftshops"),
    ):
        venue.tenant(k1, key, name, cat)
    k1.unit("WEND").name, k1.unit("WEND").name_en = "Çocuk Oyun Alanı", "Kids' play area"
    venue.amenity(k1, "play", wing_point(49, 0), "childplayarea", "Çocuk Oyun Alanı", "Kids' play area")
    venue.amenity(k1, "baby-2", (102, 19.2), "babychanging", "Bebek Bakım Odası", "Baby care room")

    # ================= 2. KAT ==============================================
    k2 = Level(2, RETAIL_OUTLINE)
    venue.levels[2] = k2
    k2.walk(SPINE, PLAZA, SOUTH_ARM.intersection(rect(56, 14, 64, 24)), NORTH_ARM.intersection(rect(56, 46, 64, 52)),
            WING_CORRIDOR, WING_HALL)
    _core_a(k2)
    _core_b(k2, room=("room-B", "firstaid", "İlk Yardım Odası", "First aid room"))
    k2.fixed("atrium", ATRIUM, "opentobelow", name="Galeri Boşluğu", name_en="Atrium void")
    k2.fixed("lift-P", EL_P, "elevator", name="Panoramik Asansör", name_en="Glass lift", accessibility=["wheelchair"])
    k2.fixed("escalator-E-up", ESC_E_UP, "escalator", name="Yürüyen Merdiven E (yukarı)", name_en="Escalator E (up)")
    k2.fixed("escalator-E-down", ESC_E_DN, "escalator", name="Yürüyen Merdiven E (aşağı)", name_en="Escalator E (down)")
    k2.fixed("escalator-K1", ESC_K1, "escalator", name="Yürüyen Merdiven K1", name_en="Escalator K1")
    k2.fixed("escalator-K2", ESC_K2, "escalator", name="Yürüyen Merdiven K2", name_en="Escalator K2")
    k2.slot("CINEMA", rect(64, 39, 126, 70).intersection(MAIN_BLOCK), "movietheater", unit_number="2-01")
    k2.slot("S8", rect(56, -14, 64, 14).intersection(MAIN_BLOCK), "foodservice", unit_number="2-12")
    k2.slot("N7", rect(56, 52, 64, 70), "room", unit_number="2-13")
    _retail_slots(k2, {
        "N1": ("2-02", "foodservice"), "N2": ("2-03", "room"), "S1": ("2-04", "room"), "S2": ("2-05", "room"),
        "S3": ("2-06", "room"), "S4": ("2-07", "foodservice"), "S5": ("2-08", "foodservice"), "S6": ("2-09", "foodservice"),
        "S7": ("2-10", "recreation"), "WN1": ("FC-1", "foodservice"), "WN2": ("FC-2", "foodservice"),
        "WN3": ("FC-3", "foodservice"), "WS1": ("FC-4", "foodservice"), "WS2": ("FC-5", "foodservice"),
        "WS3": ("FC-6", "foodservice"), "WEND": ("2-11", "foodservice"),
    })
    k2.resolve()
    _core_doors(venue, k2, room_b="room-B")
    venue.edge_door(k2, "lift-P/door", "lift-P", _edge((59.1, 44.4), (60.9, 44.4)), door_type="sliding", accessibility=["wheelchair"])
    venue.edge_door(k2, "escalator-E-up/high", "escalator-E-up", _edge((73.0, 30.5), (74.2, 30.5)))
    venue.edge_door(k2, "escalator-E-down/high", "escalator-E-down", _edge((74.6, 30.5), (75.8, 30.5)))
    venue.edge_door(k2, "escalator-K1/high", "escalator-K1", _wedge(44, 5.6, 44, 6.8))
    venue.edge_door(k2, "escalator-K2/high", "escalator-K2", _wedge(44, 7.2, 44, 8.4))
    venue.door(k2, "CINEMA", width=6, pick=0, door_type="swinging")
    venue.door(k2, "S8", width=4, door_type="open")
    venue.door(k2, "N7", door_type="sliding")
    venue.door(k2, "S7", width=6, door_type="open")
    venue.door(k2, "WEND", width=5, door_type="open")
    for key in ("N1", "N2", "S1", "S2", "S3", "S4", "S5", "S6"):
        venue.door(k2, key, door_type="sliding")
    for key in ("WN1", "WN2", "WN3", "WS1", "WS2", "WS3"):
        venue.door(k2, key, width=4, door_type="open")
    for key, name, cat in (
        ("CINEMA", "Sinema Demo", "cinema"), ("N1", "Kule Kitap Kafe", "cafe"), ("N2", "Demo Spor Salonu", "gym"),
        ("S1", "Ahşap Oyuncak Atölyesi", "toystore"), ("S2", "Müzik Kutusu", "musicalinstruments"),
        ("S3", "Hediye Köşesi Demo", "giftshops"), ("S4", "Waffle Köşkü", "waffles"),
        ("S5", "Köz Ateşi Izgara", "turkish"), ("S6", "Ege Sofrası Balık", "seafood"),
        ("S7", "Eğlence Dünyası Demo", "arcade"), ("WN1", "Dönerci Hasan Usta", "kebab"),
        ("WN2", "Çıtır Tavuk", "chickenshop"), ("WN3", "Pizza Fırını Demo", "pizza"),
        ("WS1", "Gözleme & Ayran", "turkish.gozleme"), ("WS2", "Burger Durağı", "burgers"),
        ("WS3", "Tatlıcı Şeker Hanım", "desserts"), ("WEND", "Büyük Sofra Lokantası", "restaurant"),
        ("S8", "Seyir Terası Kafe", "cafe"), ("N7", "Usta Eller Masaj Koltuğu", "beautysalon"),
    ):
        venue.tenant(k2, key, name, cat)
    venue.overlays.append(
        Overlay("2/food-court", "section", 2, largest(union(WING_HALL, wrect(4, -4, 34, 4)).difference(union(ESC_K1, ESC_K2))),
                "eatingdrinking", "Yemek Katı", "Food court")
    )
    venue.amenity(k2, "first-aid", (102, 19.2), "firstaid", "İlk Yardım", "First aid")
    venue.amenity(k2, "food-court", wing_point(38, -3), "eatingdrinking", "Yemek Katı", "Food court")

    # ================= vertical connectors =================================
    def lift(key: str, name: str, name_en: str, unit: str, levels: list[int], carpark: bool) -> None:
        venue.connectors.append(Connector(
            key=key, kind="elevator", name=name, name_en=name_en,
            units={lv: f"{lv}/{unit}" for lv in levels},
            openings={lv: [f"{lv}/{unit}/door"] for lv in levels},
            direction="both",
            ext={"levels_served": levels, "wheelchair": True, "car_park_access": carpark, "public": True},
        ))

    lift("lift-A1", "Asansör A1", "Lift A1", "lift-A1", [-2, -1, 0, 1, 2], True)
    lift("lift-A2", "Asansör A2", "Lift A2", "lift-A2", [-2, -1, 0, 1, 2], True)
    lift("lift-B1", "Asansör B1", "Lift B1", "lift-B1", [-1, 0, 1, 2], False)
    lift("lift-P", "Panoramik Asansör", "Glass lift", "lift-P", [0, 1, 2], False)

    def stairs(key: str, name: str, name_en: str, unit: str, levels: list[int], door: dict[int, str]) -> None:
        venue.connectors.append(Connector(
            key=key, kind="stairs", name=name, name_en=name_en,
            units={lv: f"{lv}/{unit}" for lv in levels},
            openings={lv: [f"{lv}/{unit}/{door[lv]}"] for lv in levels},
            direction="both", ext={"levels_served": levels},
        ))

    stairs("stairs-S1", "Merdiven S1", "Stairs S1", "stairs-S1", [-2, -1, 0, 1, 2], {lv: "door" for lv in (-2, -1, 0, 1, 2)})
    stairs("stairs-S2", "Merdiven S2", "Stairs S2", "stairs-S2", [-1, 0, 1, 2], {lv: "door" for lv in (-1, 0, 1, 2)})
    stairs("stairs-S3", "Merdiven S3", "Stairs S3", "stairs-S3", [0, 1], {0: "low", 1: "high"})

    def escalator(key: str, name: str, name_en: str, unit: str, low: int, high: int, direction: str,
                  kind: str = "escalator", **ext: Any) -> None:
        venue.connectors.append(Connector(
            key=key, kind=kind, name=name, name_en=name_en,
            units={low: f"{low}/{unit}", high: f"{high}/{unit}"},
            openings={low: [f"{low}/{unit}/low"], high: [f"{high}/{unit}/high"]},
            direction=direction,
            ext={"from_level": low if direction != "down" else high, "to_level": high if direction != "down" else low,
                 "direction_status": "unknown" if direction == "unknown" else "verified", **ext},
        ))

    escalator("travelator-T1", "Yürüyen Bant T1", "Travelator T1", "travelator-T1", -2, -1, "up", kind="movingwalkway")
    escalator("travelator-T2", "Yürüyen Bant T2", "Travelator T2", "travelator-T2", -2, -1, "down", kind="movingwalkway")
    escalator("escalator-S-up", "Yürüyen Merdiven S (yukarı)", "Escalator S (up)", "escalator-S-up", -1, 0, "up")
    escalator("escalator-S-down", "Yürüyen Merdiven S (aşağı)", "Escalator S (down)", "escalator-S-down", -1, 0, "down")
    escalator("escalator-W-up", "Yürüyen Merdiven W (yukarı)", "Escalator W (up)", "escalator-W-up", 0, 1, "up")
    escalator("escalator-W-down", "Yürüyen Merdiven W (aşağı)", "Escalator W (down)", "escalator-W-down", 0, 1, "down")
    escalator("escalator-E-up", "Yürüyen Merdiven E (yukarı)", "Escalator E (up)", "escalator-E-up", 1, 2, "up")
    escalator("escalator-E-down", "Yürüyen Merdiven E (aşağı)", "Escalator E (down)", "escalator-E-down", 1, 2, "down")
    escalator("escalator-K1", "Yürüyen Merdiven K1", "Escalator K1", "escalator-K1", 1, 2, "up")
    escalator("escalator-K2", "Yürüyen Merdiven K2", "Escalator K2", "escalator-K2", 1, 2, "unknown",
              needs_field_check="Yön sahada doğrulanmalı / direction must be confirmed on site")

    # Same-level connectors: the steps and the ramp behind Kapı 4.
    venue.connectors.append(Connector("steps-K4", "steps", "Basamaklar (Kapı 4)", "Steps (Kapı 4)", {-1: "-1/steps-K4"},
                                      {-1: ["-1/steps-K4/in", "-1/steps-K4/out"]}, "both", {"step_count": 5}))
    venue.connectors.append(Connector("ramp-K4", "ramp", "Rampa (Kapı 4)", "Ramp (Kapı 4)", {-1: "-1/ramp-K4"},
                                      {-1: ["-1/ramp-K4/in", "-1/ramp-K4/out"]}, "both", {"wheelchair": True}))
    # Emergency exits the (fictional) mall publishes on its evacuation plan: the
    # west end of the main corridor on the two upper floors, where the ground
    # floor has Kapı 3. They exercise the rule "shown, never routed".
    for upper in (k1, k2):
        venue.emergency_exit(upper, "emergency-exit-west", (0, 35),
                             published_in="Demo AVM tahliye planı (kurgusal) / Demo AVM evacuation plan (fictional)")
    return venue
