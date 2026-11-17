"""Decide which source records describe the same mall.

Matching is deliberately conservative: a wrong merge would attach one mall's
website, district or coordinates to another, which is exactly the kind of
invented fact this project forbids. Anything that is plausible but not clear
is left unmerged and written to the review list for a human decision
(``data/registry/overrides.json`` records those decisions with a reason).

Evidence used, strongest first:

1. an explicit link — the OSM object carries the Wikidata id, or the Wikidata
   item carries the OSM id;
2. the same official website host;
3. the same name after Turkish-aware normalisation, supported by distance or
   by district;
4. a similar name at (almost) the same position.

Names that many malls share ("Park", "City", "İstanbul", "Outlet" …) never
carry a match on their own.
"""

from __future__ import annotations

from dataclasses import dataclass
from itertools import combinations
from typing import Any

from rapidfuzz import fuzz

from ..textnorm import compact_key, core_key, fold, strong_tokens
from .districts import haversine_m
from .records import SourceRecord, site_key

# Place names (districts) identify where a mall is, not which mall it is:
# "Beylikdüzü Migros" and "Ekinoks Beylikdüzü" share nothing but the district.
_PLACE_TOKENS: set[str] = set()

MAX_CLUSTER_SPREAD_M = 2000.0

# Sources that may legitimately hold several records for one mall: OSM (a node
# and a way, or separate blocks) and Wikidata (duplicate items are common).
MULTI_RECORD_SOURCES = {"osm", "wikidata"}


def register_place_names(names: list[str]) -> None:
    for name in names:
        _PLACE_TOKENS.update(fold(name).split())


def identifying_tokens(name: str) -> set[str]:
    return {t for t in strong_tokens(name) - _PLACE_TOKENS if len(t) >= 3}


def _contained(ca: str, cb: str) -> bool:
    """One compact name starts the other: "asyapark" / "asyaparkoutlet"."""
    short, long_ = sorted((ca, cb), key=len)
    return len(short) >= 6 and long_.startswith(short)


@dataclass
class PairEvidence:
    a: str
    b: str
    decision: str  # merge | review | no
    rule: str
    similarity: float
    distance_m: float | None
    same_district: bool | None
    same_site: bool
    shared_strong: list[str]

    def as_dict(self) -> dict[str, Any]:
        return {
            "a": self.a,
            "b": self.b,
            "decision": self.decision,
            "rule": self.rule,
            "similarity": round(self.similarity, 3),
            "distance_m": None if self.distance_m is None else round(self.distance_m),
            "same_district": self.same_district,
            "same_site": self.same_site,
            "shared_strong": self.shared_strong,
        }


def _place_stripped(name: str) -> str:
    """Compact key without district names: "City Center Esenyurt" -> "city"."""
    return "".join(t for t in core_key(name).split() if t not in _PLACE_TOKENS)


def name_similarity(a: SourceRecord, b: SourceRecord) -> tuple[float, str, list[str]]:
    """(similarity 0..1, kind of exact match, shared identifying tokens).

    The kind is "strong" when the normalised names are equal and contain an
    identifying token, "weak" when they are equal but consist only of place or
    generic words ("Güngören Park", "Mall of İstanbul", "City Center"), and
    "" otherwise. A weak equality needs the district or the position to agree.
    """
    best = 0.0
    exact = ""
    shared: set[str] = set()
    for na in a.names:
        ca, ka, sa = compact_key(na), core_key(na), identifying_tokens(na)
        if not ca:
            continue
        for nb in b.names:
            cb, kb, sb = compact_key(nb), core_key(nb), identifying_tokens(nb)
            if not cb:
                continue
            common = sa & sb
            if ca == cb:
                if sa or sb:
                    exact = "strong"
                    best = 1.0
                    shared |= common or {ca}
                else:
                    # "İstanbul AVM" and "İstanbul" agree letter for letter, but
                    # a name made only of place or generic words identifies
                    # nothing by itself.
                    exact = exact or "weak"
                    best = max(best, 0.9)
                continue
            pa_, pb_ = _place_stripped(na), _place_stripped(nb)
            if pa_ and pa_ == pb_ and not (sa or sb):
                exact = exact or "weak"
                best = max(best, 0.9)
                continue
            score = fuzz.ratio(ca, cb) / 100
            if _contained(ca, cb):
                common = common | {min(ca, cb, key=len)}
            if common:
                # Token-set similarity rewards "Akasya" ⊂ "Akasya Acıbadem",
                # but only when an identifying token is actually shared.
                score = max(score, fuzz.token_set_ratio(ka, kb) / 100)
                shared |= common
            if score > best:
                best = score
    return best, exact, sorted(shared)


def _district_agreement(a: SourceRecord, b: SourceRecord) -> bool | None:
    da = a.district or a.data.get("district_claim_canonical")
    db = b.district or b.data.get("district_claim_canonical")
    if not da or not db:
        return None
    return da == db


def _linked(a: SourceRecord, b: SourceRecord) -> bool:
    for x, y in ((a, b), (b, a)):
        if x.source == "osm" and y.source == "wikidata":
            if x.data.get("wikidata") == y.ref:
                return True
            if x.ref in y.data.get("osm_links", []):
                return True
    return False


def compare(a: SourceRecord, b: SourceRecord, name_counts: dict[str, dict[str, int]]) -> PairEvidence:
    sim, exact, shared = name_similarity(a, b)
    pa, pb = a.any_point, b.any_point
    dist = haversine_m(pa, pb) if pa and pb else None
    same_district = _district_agreement(a, b)
    sites_a = {site_key(u) for u in a.websites} - {None}
    sites_b = {site_key(u) for u in b.websites} - {None}
    same_site = bool(sites_a & sites_b)

    def result(decision: str, rule: str) -> PairEvidence:
        return PairEvidence(a.ref, b.ref, decision, rule, sim, dist, same_district, same_site, shared)

    if _linked(a, b):
        return result("merge", "explicit OSM↔Wikidata link")

    # Records that are not shopping centres in the first place (historic
    # arcades and hans from Wikidata, shop names repeated across OSM) take part
    # only through explicit links; fuzzy name matching on "… Hanı" or "… Pasajı"
    # produces nothing but false candidates.
    if a.data.get("fuzzy_excluded") or b.data.get("fuzzy_excluded"):
        return result("no", "excluded from fuzzy matching")

    same_source = a.source == b.source
    if same_source:
        if a.source == "osm" and exact == "strong" and dist is not None and dist <= 200:
            return result("merge", "same OSM name within 200 m")
        if a.source == "osm" and exact == "strong" and dist is not None and dist <= 1000:
            return result("review", "same OSM name within 1 km")
        if a.source == "wikidata" and exact == "strong" and (dist is None or dist <= 300):
            return result("merge", "duplicate Wikidata items with the same name")
        return result("no", "same source")

    if a.data.get("second_pass") or b.data.get("second_pass"):
        # Second-pass objects were found by name search and are not tagged as
        # malls, so the bar is higher: the website, the exact name, or a
        # near-identical name at the same place.
        if same_site and (sim >= 0.6 or (dist is not None and dist <= 300)):
            return result("merge", "same official website host")
        if exact == "strong" and (dist is None or dist <= 1500) and same_district is not False:
            return result("merge", "same name (OSM object not tagged shop=mall)")
        if shared and sim >= 0.85 and (
            (dist is not None and dist <= 300) or (dist is None and same_district is True)
        ):
            return result("merge", "very similar name at the same place (OSM object not tagged shop=mall)")
        return result("no", "second-pass candidate without strong evidence")

    if not a.names or not b.names:
        # An unnamed OSM object can only be matched by position.
        if dist is not None and dist <= 60:
            return result("review", "unnamed object within 60 m")
        return result("no", "unnamed")

    if same_site and (sim >= 0.6 or (dist is not None and dist <= 300)):
        return result("merge", "same official website host")

    if exact == "weak":
        weak_tokens = max(len(core_key(n).split()) for n in a.names + b.names if n)
        if dist is not None and dist <= 300:
            return result("merge", "same generic name within 300 m")
        if dist is None and same_district is True and weak_tokens >= 1:
            return result("merge", "same generic name, same district")
        if dist is not None and dist <= 3000 and same_district is True:
            return result("review", "same generic name, same district, more than 300 m apart")
        return result("no", "generic name only")

    if exact:
        if dist is not None:
            if dist <= 1500:
                return result("merge", "same name within 1.5 km")
            return result("review", "same name but more than 1.5 km apart")
        if same_district is True:
            return result("merge", "same name, same district")
        if same_district is False:
            # Sources sometimes file a mall under a neighbouring district. Accept
            # only if the name is unique in both sources, and flag the conflict.
            unique = all(
                name_counts[r.source].get(compact_key(r.primary_name or ""), 0) <= 1 for r in (a, b)
            )
            if unique and shared and any(len(t) >= 5 for t in shared):
                return result("merge", "same unique name, districts differ")
            return result("review", "same name, districts differ")
        return result("merge", "same name (no position or district to compare)")

    if shared and sim >= 0.85:
        if dist is not None and dist <= 1000:
            return result("merge", "very similar name within 1 km")
        if dist is None and same_district is True:
            return result("merge", "very similar name, same district")
    if shared and sim >= 0.7 and dist is not None and dist <= 250:
        return result("merge", "similar name within 250 m")
    if dist is not None and dist <= 60 and ((shared and sim >= 0.5) or sim >= 0.85):
        return result("merge", "similar name at the same position (≤ 60 m)")
    if dist is not None and dist <= 60 and sim >= 0.5:
        return result("review", "loosely similar name at the same position (≤ 60 m)")

    if same_site:
        return result("review", "same website host, names differ")
    if shared and sim >= 0.75 and (dist is None or dist <= 3000) and same_district is not False:
        return result("review", "similar name")
    if shared and dist is not None and dist <= 150:
        return result("review", "shared name token within 150 m")
    return result("no", "no match")


class UnionFind:
    def __init__(self, items: list[str]):
        self.parent = {i: i for i in items}

    def find(self, x: str) -> str:
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]
            x = self.parent[x]
        return x

    def union(self, a: str, b: str) -> None:
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.parent[max(ra, rb)] = min(ra, rb)


def cluster(
    records: list[SourceRecord],
    overrides: dict[str, Any] | None = None,
) -> tuple[list[list[SourceRecord]], list[PairEvidence], list[PairEvidence]]:
    """Return (clusters, merges applied, pairs needing review)."""
    overrides = overrides or {}
    forced_merge = {frozenset(p["refs"]) for p in overrides.get("merge", [])}
    forced_split = {frozenset(p["refs"]) for p in overrides.get("keep_separate", [])}

    by_ref = {r.ref: r for r in records}
    name_counts: dict[str, dict[str, int]] = {}
    for r in records:
        if r.primary_name:
            key = compact_key(r.primary_name)
            name_counts.setdefault(r.source, {})[key] = name_counts.setdefault(r.source, {}).get(key, 0) + 1

    uf = UnionFind([r.ref for r in records])
    merges: list[PairEvidence] = []
    reviews: list[PairEvidence] = []
    candidates: list[PairEvidence] = []

    for a, b in combinations(records, 2):
        pair = frozenset((a.ref, b.ref))
        if pair in forced_split:
            continue
        ev = compare(a, b, name_counts)
        if pair in forced_merge:
            ev.decision, ev.rule = "merge", "reviewed override: " + ev.rule
        if ev.decision != "no":
            candidates.append(ev)

    # Apply the strongest evidence first so that a weak link cannot pull two
    # records of the same source into one cluster ahead of a better match.
    def strength(ev: PairEvidence) -> tuple:
        explicit = ev.rule.startswith("explicit") or ev.rule.startswith("reviewed override")
        return (
            0 if explicit else 1,
            0 if ev.same_site else 1,
            -ev.similarity,
            ev.distance_m if ev.distance_m is not None else 1e9,
        )

    def sources_in(root: str) -> dict[str, list[str]]:
        out: dict[str, list[str]] = {}
        for ref in by_ref:
            if uf.find(ref) == root:
                out.setdefault(by_ref[ref].source, []).append(ref)
        return out

    def spread_m(root_a: str, root_b: str) -> float:
        """Largest distance between a point in one cluster and a point in the other."""
        pts_a = [by_ref[r].any_point for r in by_ref if uf.find(r) == root_a and by_ref[r].any_point]
        pts_b = [by_ref[r].any_point for r in by_ref if uf.find(r) == root_b and by_ref[r].any_point]
        return max((haversine_m(p, q) for p in pts_a for q in pts_b), default=0.0)

    for ev in sorted((c for c in candidates if c.decision == "merge"), key=strength):
        ra, rb = uf.find(ev.a), uf.find(ev.b)
        if ra == rb:
            merges.append(ev)
            continue
        sa, sb = sources_in(ra), sources_in(rb)
        conflict = [s for s in sa if s in sb and s not in MULTI_RECORD_SOURCES]
        if conflict and not ev.rule.startswith("reviewed override"):
            ev.decision = "review"
            ev.rule += f" — not merged: would join two {conflict[0]} records"
            reviews.append(ev)
            continue
        # A mall is one place. A record without a position (a duplicate
        # Wikidata item, a Wikipedia entry) must not become a bridge that
        # joins two clusters lying kilometres apart.
        if spread_m(ra, rb) > MAX_CLUSTER_SPREAD_M and not ev.rule.startswith("reviewed override"):
            ev.decision = "review"
            ev.rule += f" — not merged: would join records more than {MAX_CLUSTER_SPREAD_M / 1000:.0f} km apart"
            reviews.append(ev)
            continue
        uf.union(ev.a, ev.b)
        merges.append(ev)

    for ev in candidates:
        if ev.decision == "review" and ev not in reviews:
            if uf.find(ev.a) != uf.find(ev.b):
                reviews.append(ev)

    # A review pair is moot when one record's cluster already holds a record of
    # the other one's source (the better match was found): "Vega AVM" in
    # Silivri already has its Silivri counterpart and need not be compared with
    # the Sultangazi one.
    def moot(ev: PairEvidence) -> bool:
        a, b = by_ref[ev.a], by_ref[ev.b]
        for x, y in ((a, b), (b, a)):
            if y.source in MULTI_RECORD_SOURCES:
                continue
            if y.source in sources_in(uf.find(x.ref)):
                return True
        return False

    reviews = [ev for ev in reviews if not moot(ev)]

    groups: dict[str, list[SourceRecord]] = {}
    for r in records:
        groups.setdefault(uf.find(r.ref), []).append(r)
    return list(groups.values()), merges, reviews
