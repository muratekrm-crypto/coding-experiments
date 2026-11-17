"""The validator must pass the Demo AVM and must catch each kind of defect.

Every test below breaks a copy of the dataset in one specific way and asserts
that the matching check reports a blocking error (or, for step-free coverage,
a warning). A validator that only ever sees clean data proves nothing.
"""

import json
import shutil
from pathlib import Path

import pytest

from avm_pipeline.imdf.validate import validate

DEMO = Path(__file__).resolve().parents[2] / "data" / "demo-avm"


@pytest.fixture()
def venue(tmp_path):
    target = tmp_path / "demo-avm"
    shutil.copytree(DEMO, target)
    return target


def load(venue, name):
    return json.loads((venue / "imdf" / f"{name}.geojson").read_text(encoding="utf-8"))


def save(venue, name, payload):
    (venue / "imdf" / f"{name}.geojson").write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")


def sidecar(venue, name):
    return json.loads((venue / name).read_text(encoding="utf-8"))


def save_sidecar(venue, name, payload):
    (venue / name).write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")


def key_to_id(venue):
    return {rec["key"]: fid for fid, rec in sidecar(venue, "provenance.json")["records"].items()}


def shift(geometry, dlon=0.0, dlat=0.0):
    def walk(obj):
        if isinstance(obj[0], (int, float)):
            return [obj[0] + dlon, obj[1] + dlat]
        return [walk(o) for o in obj]

    return {**geometry, "coordinates": walk(geometry["coordinates"])}


def errors(report, check):
    return [f for f in report.errors if f.check == check]


def test_demo_avm_is_publishable():
    report = validate(DEMO)
    assert report.ok, [f.message for f in report.errors]
    assert report.stats["public_places"] == report.stats["places_reachable_step_free"]
    assert report.stats["connectors_with_unknown_direction"] == 1
    assert any("direction unknown" in w.message for w in report.warnings)


def test_overlapping_units_are_blocked(venue):
    ids = key_to_id(venue)
    units = load(venue, "unit")
    by_id = {f["id"]: f for f in units["features"]}
    by_id[ids["unit/0/N1"]]["geometry"] = by_id[ids["unit/0/N2"]]["geometry"]
    save(venue, "unit", units)
    assert errors(validate(venue), "overlap")


def test_unit_outside_its_level_is_blocked(venue):
    ids = key_to_id(venue)
    units = load(venue, "unit")
    for f in units["features"]:
        if f["id"] == ids["unit/1/N1"]:
            f["geometry"] = shift(f["geometry"], dlon=-0.003)
    save(venue, "unit", units)
    assert errors(validate(venue), "containment")


def test_occupant_anchored_outside_its_unit_is_blocked(venue):
    ids = key_to_id(venue)
    anchors = load(venue, "anchor")
    for f in anchors["features"]:
        if f["id"] == ids["anchor/0/S4/occupant"]:
            f["geometry"] = shift(f["geometry"], dlat=0.001)
    save(venue, "anchor", anchors)
    assert errors(validate(venue), "anchors")


def test_lift_shaft_that_does_not_stack_is_blocked(venue):
    ids = key_to_id(venue)
    units = load(venue, "unit")
    for f in units["features"]:
        if f["id"] == ids["unit/1/lift-B1"]:
            f["geometry"] = shift(f["geometry"], dlon=0.00008)
    save(venue, "unit", units)
    found = errors(validate(venue), "connectors")
    assert found and any("do not stack" in f.message for f in found)


def test_connector_on_a_single_level_is_blocked(venue):
    rels = load(venue, "relationship")
    for f in rels["features"]:
        if f["properties"]["category"] == "stairs":
            f["properties"]["intermediary"] = f["properties"]["intermediary"][:1]
            break
    save(venue, "relationship", rels)
    assert any("at least 2" in f.message for f in errors(validate(venue), "connectors"))


def test_unknown_direction_escalator_must_not_carry_a_relationship(venue):
    ext = sidecar(venue, "extension.json")
    some_relationship = load(venue, "relationship")["features"][0]["id"]
    for con in ext["connectors"]:
        if con["direction"] == "unknown":
            con["relationship_id"] = some_relationship
    save_sidecar(venue, "extension.json", ext)
    assert any("assume a direction" in f.message for f in errors(validate(venue), "connectors"))


def test_entrance_away_from_the_building_edge_is_blocked(venue):
    ids = key_to_id(venue)
    openings = load(venue, "opening")
    for f in openings["features"]:
        if f["id"] == ids["opening/0/gate-2"]:
            f["geometry"] = shift(f["geometry"], dlat=-0.00012)
    save(venue, "opening", openings)
    assert errors(validate(venue), "entrances")


def test_unit_without_a_door_is_blocked(venue):
    ids = key_to_id(venue)
    openings = load(venue, "opening")
    openings["features"] = [f for f in openings["features"] if f["id"] != ids["opening/0/N4/door"]]
    save(venue, "opening", openings)
    prov = sidecar(venue, "provenance.json")
    prov["records"].pop(ids["opening/0/N4/door"])
    save_sidecar(venue, "provenance.json", prov)
    assert any("no opening" in f.message for f in errors(validate(venue), "orphans"))


def test_floor_cut_off_from_the_entrances_is_blocked(venue):
    rels = load(venue, "relationship")
    rels["features"] = [f for f in rels["features"] if f["properties"]["category"] == "traversal"]
    save(venue, "relationship", rels)
    found = errors(validate(venue), "network")
    assert any("cannot be reached" in f.message for f in found)


def test_missing_provenance_is_blocked(venue):
    prov = sidecar(venue, "provenance.json")
    prov["records"].pop(next(iter(prov["records"])))
    save_sidecar(venue, "provenance.json", prov)
    assert errors(validate(venue), "provenance")


def test_provenance_method_must_come_from_the_vocabulary(venue):
    # There is no way to say "drawn from memory": only sourced methods exist.
    prov = sidecar(venue, "provenance.json")
    first = next(iter(prov["records"]))
    prov["records"][first]["method"] = "approximated"
    save_sidecar(venue, "provenance.json", prov)
    found = errors(validate(venue), "provenance")
    assert any("unknown provenance method" in f.message and f.feature_id == first for f in found)


def test_synthetic_features_cannot_hide_in_a_real_venue(venue):
    # Dropping the sample flag must not turn fictional geometry into a real mall.
    ext = sidecar(venue, "extension.json")
    ext["venue"]["sample_data"] = False
    save_sidecar(venue, "extension.json", ext)
    found = errors(validate(venue), "provenance")
    assert any("synthetic feature in a venue that is not flagged as sample data" in f.message for f in found)


def test_sample_venue_cannot_claim_a_real_source(venue):
    prov = sidecar(venue, "provenance.json")
    first = next(iter(prov["records"]))
    prov["records"][first]["method"] = "official_cad"
    save_sidecar(venue, "provenance.json", prov)
    found = errors(validate(venue), "provenance")
    assert any("may only contain synthetic_sample" in f.message and f.feature_id == first for f in found)


def test_real_venue_needs_a_retrieval_date_and_a_verifier_for_each_verification(venue):
    ext = sidecar(venue, "extension.json")
    ext["venue"]["sample_data"] = False
    save_sidecar(venue, "extension.json", ext)
    prov = sidecar(venue, "provenance.json")
    for rec in prov["records"].values():
        rec.update(method="traced_from_official_plan", confidence="medium", retrieved=None)
    save_sidecar(venue, "provenance.json", prov)
    found = errors(validate(venue), "provenance")
    assert found and all("date the source was retrieved" in f.message for f in found)

    for rec in prov["records"].values():
        rec["retrieved"] = "2026-11-17"
    first = next(iter(prov["records"]))
    prov["records"][first]["last_verified"] = "2026-11-17"
    save_sidecar(venue, "provenance.json", prov)
    found = errors(validate(venue), "provenance")
    assert [f.feature_id for f in found] == [first]
    assert "needs a verifier" in found[0].message

    prov["records"][first]["verifier"] = "reviewer@example.org"
    save_sidecar(venue, "provenance.json", prov)
    report = validate(venue)
    assert not errors(report, "provenance")
    # Sourced but never checked by a person: allowed in a draft, and said out loud.
    assert any("never been verified" in w.message for w in report.warnings)


@pytest.mark.parametrize("mutation", ["bad_category", "missing_property", "wrong_geometry", "duplicate_id", "bad_reference"])
def test_schema_violations_are_blocked(venue, mutation):
    units = load(venue, "unit")
    first = units["features"][0]
    if mutation == "bad_category":
        first["properties"]["category"] = "shop"
    elif mutation == "missing_property":
        del first["properties"]["level_id"]
    elif mutation == "wrong_geometry":
        first["geometry"] = {"type": "Point", "coordinates": [28.9, 40.8]}
    elif mutation == "duplicate_id":
        first["id"] = units["features"][1]["id"]
    elif mutation == "bad_reference":
        first["properties"]["level_id"] = "00000000-0000-0000-0000-000000000000"
    save(venue, "unit", units)
    assert errors(validate(venue), "schema")


def test_emergency_exits_are_not_captured(venue):
    openings = load(venue, "opening")
    openings["features"][0]["properties"]["category"] = "emergencyexit"
    save(venue, "opening", openings)
    assert errors(validate(venue), "guidance")


def test_entrance_behind_steps_is_reported_when_the_ramp_is_gone(venue):
    rels = load(venue, "relationship")
    rels["features"] = [f for f in rels["features"] if f["properties"]["category"] != "ramp"]
    save(venue, "relationship", rels)
    ext = sidecar(venue, "extension.json")
    for con in ext["connectors"]:
        if con["kind"] == "ramp":
            con["relationship_id"] = None
    save_sidecar(venue, "extension.json", ext)
    report = validate(venue)
    gate4 = key_to_id(venue)["opening/-1/gate-4"]
    assert any(w.feature_id == gate4 and "step-free" in w.message for w in report.warnings)
