"""References to source records must stay attached to the same record.

Reviewed decisions (``data/registry/overrides.json``) and recorded web
searches name source records by reference. A reference that drifts onto a
different record turns a reviewed decision into a wrong merge without any
error, which is how this went wrong once: Wikipedia entries used to be
numbered by position, the list gained a line, and three decisions moved to
the neighbouring malls.
"""

from __future__ import annotations

import json
import re

from avm_pipeline.registry.build import stale_overrides
from avm_pipeline.registry.prepare import prepare_records
from avm_pipeline.registry.records import wikipedia_refs
from avm_pipeline.vault import REPO_ROOT

ENTRIES = [
    {"name": "İstinye Park", "district": "Sarıyer"},
    {"name": "Viaport Asya", "district": "Pendik"},
    {"name": "Silivri AVM", "district": "Silivri"},
]


def test_wikipedia_refs_do_not_depend_on_position():
    before = dict(zip((e["name"] for e in ENTRIES), wikipedia_refs(ENTRIES)))
    shifted = [{"name": "City Center Outlet", "district": "Esenyurt"}, *ENTRIES]
    after = dict(zip((e["name"] for e in shifted), wikipedia_refs(shifted)))
    for name, ref in before.items():
        assert after[name] == ref
    reordered = list(reversed(ENTRIES))
    assert dict(zip((e["name"] for e in reordered), wikipedia_refs(reordered))) == before


def test_wikipedia_refs_are_readable_and_turkish_aware():
    assert wikipedia_refs(ENTRIES) == [
        "wikipedia:sariyer/istinye-park",
        "wikipedia:pendik/viaport-asya",
        "wikipedia:silivri/silivri-avm",
    ]
    # Dotted and dotless i, and upper case, fold to the same key.
    assert wikipedia_refs([{"name": "ISTINYE PARK", "district": "SARIYER"}]) == ["wikipedia:sariyer/istinye-park"]


def test_two_entries_with_the_same_name_get_distinct_refs():
    twice = [{"name": "Park AVM", "district": "Pendik"}, {"name": "Park AVM", "district": "Pendik"}]
    assert wikipedia_refs(twice) == ["wikipedia:pendik/park-avm", "wikipedia:pendik/park-avm~2"]


def test_entry_without_a_district_still_gets_a_ref():
    assert wikipedia_refs([{"name": "Lens AVM", "district": None}]) == ["wikipedia:unknown/lens-avm"]


def test_no_reviewed_decision_points_at_a_missing_record():
    """Every ref in overrides.json exists in the committed source snapshots."""
    assert stale_overrides(prepare_records()) == []


def test_a_decision_about_a_vanished_record_is_reported():
    prepared = prepare_records()
    prepared.overrides = {
        "merge": [{"refs": ["wikipedia:nowhere/no-such-mall", "ayd:3489"], "reason": "test"}],
        "keep_separate": [],
    }
    stale = stale_overrides(prepared)
    assert len(stale) == 1
    assert stale[0]["missing"] == ["wikipedia:nowhere/no-such-mall"]
    assert stale[0]["kind"] == "merge"


def test_no_position_based_wikipedia_ref_is_left_anywhere():
    numbered = re.compile(r"^wikipedia:\d+$")
    overrides = json.loads((REPO_ROOT / "data" / "registry" / "overrides.json").read_text(encoding="utf-8"))
    for kind in ("merge", "keep_separate"):
        for entry in overrides[kind]:
            assert not any(numbered.match(ref) for ref in entry["refs"]), entry
    search = json.loads((REPO_ROOT / "data" / "registry" / "work" / "website_search.json").read_text(encoding="utf-8"))
    for row in search["results"]:
        assert not any(numbered.match(ref) for ref in row["source_refs"]), row["mall_id_at_search"]
    entities = json.loads((REPO_ROOT / "data" / "registry" / "work" / "entities.json").read_text(encoding="utf-8"))
    for entity in entities["entities"]:
        assert not any(numbered.match(ref) for ref in entity["_records"]), entity["mall_id"]
