"""What the app pack says about the sample venue's emergency exits."""

import json
from pathlib import Path

from avm_pipeline.pack.build import build_pack

DEMO = Path(__file__).resolve().parents[2] / "data" / "demo-avm"


def test_emergency_exits_are_in_the_pack_as_places_that_cannot_be_routed(tmp_path):
    build_pack(DEMO, tmp_path)
    pack = json.loads((tmp_path / "demo-avm.json").read_text(encoding="utf-8"))
    exits = [p for p in pack["places"] if p.get("facility") == "emergency_exit"]
    assert len(exits) == 2
    for place in exits:
        assert place["nodes"] == []
        assert place["routable"] is False
        assert place["published_in"]
        assert place["kind"] == "facility" and place["level"] in (1, 2)
    # No walking node of the pack refers to an exit, and no other place shares its id.
    ids = {p["id"] for p in exits}
    assert not [n for n in pack["network"]["nodes"] if n.get("ref") in ids]
    assert len({p["id"] for p in pack["places"]}) == len(pack["places"])


def test_every_entrance_that_says_where_it_opens_says_it_in_english_too(tmp_path):
    """Gate names stay as posted; the description of what lies outside is the app's
    own wording, and the English screen must not fall back to the Turkish one."""
    build_pack(DEMO, tmp_path)
    pack = json.loads((tmp_path / "demo-avm.json").read_text(encoding="utf-8"))
    described = [p for p in pack["places"] if p.get("opens_to")]
    assert len(described) >= 5
    missing = [p["id"] for p in described if not p.get("opens_to_en")]
    assert not missing, missing
    # Turkish words of the app's own description are not left in the English one.
    for place in described:
        for word in ("araç", "kurgusal", "yönü", "alt kot", "durağı"):
            assert word not in place["opens_to_en"], (place["id"], place["opens_to_en"])
