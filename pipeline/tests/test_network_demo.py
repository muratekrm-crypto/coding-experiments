"""Routing-network properties that the brief makes non-negotiable."""

from pathlib import Path

import pytest

from avm_pipeline.imdf.archive import load_archive
from avm_pipeline.network.build import build_network

DEMO = Path(__file__).resolve().parents[2] / "data" / "demo-avm"


@pytest.fixture(scope="module")
def built():
    archive = load_archive(DEMO)
    net, index = build_network(archive)
    keys = {rec["key"]: fid for fid, rec in archive.provenance["records"].items()}
    return archive, net, index, keys


def door(index, keys, key):
    return index["opening_node"][keys[key]]


def access(index, keys, key):
    return set(index["access"][keys[key]])


def test_step_free_route_takes_the_ramp_and_the_fastest_takes_the_steps(built):
    _, net, index, keys = built
    gate4 = door(index, keys, "opening/-1/gate-4")
    hyper = access(index, keys, "unit/-1/HYPER")
    fastest = net.shortest(gate4, hyper, "fastest")
    step_free = net.shortest(gate4, hyper, "step_free")
    assert fastest and step_free
    assert "steps" in fastest[1] and "ramp" not in fastest[1]
    assert "ramp" in step_free[1] and "steps" not in step_free[1]
    assert step_free[0] >= fastest[0]


def test_step_free_route_between_floors_uses_a_lift_only(built):
    _, net, index, keys = built
    gate1 = door(index, keys, "opening/0/gate-1")
    cinema = access(index, keys, "unit/2/CINEMA")
    cost, kinds = net.shortest(gate1, cinema, "step_free")
    assert "elevator" in kinds
    assert not {"escalator", "stairs", "steps", "movingwalkway"} & set(kinds)
    cost_fast, kinds_fast = net.shortest(gate1, cinema, "fastest")
    assert cost_fast <= cost


def test_stroller_route_rides_no_escalator_and_climbs_no_stairs(built):
    """The brief's "avoid escalators (for strollers)": a stroller cannot take stairs either."""
    _, net, index, keys = built
    gate1 = door(index, keys, "opening/0/gate-1")
    market = access(index, keys, "unit/-1/HYPER")
    cost_fast, kinds_fast = net.shortest(gate1, market, "fastest")
    cost, kinds = net.shortest(gate1, market, "no_escalator")
    assert "escalator" in kinds_fast
    assert not {"escalator", "stairs", "steps"} & set(kinds)
    assert {"elevator", "movingwalkway", "ramp"} & set(kinds)
    assert cost >= cost_fast


def test_stroller_profile_reaches_everything_the_step_free_profile_reaches(built):
    _, net, index, keys = built
    for key in ("opening/0/gate-1", "opening/0/gate-2", "opening/0/gate-3", "opening/-1/gate-4", "opening/-1/metro-link"):
        start = door(index, keys, key)
        assert net.reachable(start, "step_free") <= net.reachable(start, "no_escalator"), key


def test_an_emergency_exit_never_becomes_part_of_the_network():
    """Belt and braces: the validator refuses such an opening; the network builder ignores it as well."""
    archive = load_archive(DEMO)
    keys = {rec["key"]: fid for fid, rec in archive.provenance["records"].items()}
    gate2 = keys["opening/0/gate-2"]
    opening = next(f for f in archive.features("opening") if f["id"] == gate2)
    opening["properties"]["category"] = "emergencyexit"
    net, index = build_network(archive)
    assert gate2 not in index["opening_node"]
    assert not [n for n in net.nodes if n.get("ref") == gate2]
    assert any("emergencyexit" in w for w in net.warnings)
    # ... and the untouched archive still has the gate.
    _, plain = build_network(load_archive(DEMO))
    assert gate2 in plain["opening_node"]


def test_escalators_are_one_way(built):
    _, net, index, keys = built
    low = door(index, keys, "opening/0/escalator-W-up/low")
    high = door(index, keys, "opening/1/escalator-W-up/high")
    escalator_edges = [e for e in net.edges if e["kind"] == "escalator"]
    assert all(e["both"] is False for e in escalator_edges)
    assert any(e["a"] == low and e["b"] == high for e in escalator_edges)
    assert not any(e["a"] == high and e["b"] == low for e in escalator_edges)


def test_escalator_with_unknown_direction_is_never_routed(built):
    archive, net, index, keys = built
    k2_units = {keys["unit/1/escalator-K2"], keys["unit/2/escalator-K2"]}
    k2_doors = {index["opening_node"][keys["opening/1/escalator-K2/low"]],
                index["opening_node"][keys["opening/2/escalator-K2/high"]]}
    for e in net.edges:
        if e["kind"] in ("escalator", "movingwalkway"):
            assert e["a"] not in k2_doors and e["b"] not in k2_doors
    assert any(set(x.get("unit_ids", [])) == k2_units for x in net.excluded)


def test_every_public_place_is_reachable_from_every_entrance(built):
    archive, net, index, keys = built
    entrances = [door(index, keys, k) for k in ("opening/0/gate-1", "opening/0/gate-2", "opening/0/gate-3",
                                                "opening/-1/gate-4", "opening/-1/metro-link")]
    tenants = [f for f in archive.features("occupant")]
    anchors = {f["id"]: f for f in archive.features("anchor")}
    kiosk_anchor = {k["properties"]["anchor_id"]: k["id"] for k in archive.features("kiosk")}
    for entrance in entrances:
        reach = net.reachable(entrance, "fastest")
        reach_sf = net.reachable(entrance, "step_free")
        for occ in tenants:
            anchor = anchors[occ["properties"]["anchor_id"]]
            target = kiosk_anchor.get(anchor["id"], anchor["properties"]["unit_id"])
            nodes = index["access"][target]
            assert any(n in reach for n in nodes), occ["properties"]["name"]
            assert any(n in reach_sf for n in nodes), occ["properties"]["name"]


def test_walking_edges_cost_distance_over_speed(built):
    _, net, _, _ = built
    for e in net.edges[:500]:
        if e["kind"] == "walk":
            assert e["cost"] == pytest.approx(e["len"] / 1.25, abs=0.02)


def test_published_emergency_exits_have_no_door_in_the_network(built):
    """Shown on the map, never routed: nothing in the network stands at an emergency exit."""
    archive, net, index, _ = built
    exits = archive.extension["emergency_exits"]
    assert len(exits) == 2
    frame = archive.frame()
    from shapely.geometry import shape

    for ex in exits:
        assert ex["id"] not in index["opening_node"]
        assert ex["id"] not in index["access"]
        spot = frame.project(shape(ex["geometry"]))
        near = [n for n in net.nodes if n["level"] == ex["level_ordinal"] and n["kind"] == "door"
                and (n["x"] - spot.x) ** 2 + (n["y"] - spot.y) ** 2 < 1.0]
        assert not near, near
