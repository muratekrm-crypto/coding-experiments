"""Registry step 5 — write the mall registry (JSON + CSV) and its review lists.

Outputs under ``data/registry/``:

* ``istanbul_malls.json`` — full records with per-field sources and evidence;
* ``istanbul_malls.csv``  — the same malls, one flat row each;
* ``edge_cases.csv``      — entries that need a decision before Phase 1
  (outlets, open-air, mixed-use, çarşı, single-trade centres …);
* ``coverage.json``       — counts by grade, district, evidence, status;
* ``review/``             — what was left out and why (OSM objects that are
  not credibly malls, historic arcades from Wikidata, undecided matches).

Nothing in these files has been verified by a person. ``last_verified`` is
empty on every row and stays empty until someone confirms the row against the
mall itself.
"""

from __future__ import annotations

import csv
import json
import re
from collections import Counter, defaultdict
from typing import Any

from ..textnorm import fold
from ..vault import REPO_ROOT, utc_now
from . import match
from .districts import districts
from .grade import assess

REGISTRY_DIR = REPO_ROOT / "data" / "registry"
WORK_DIR = REGISTRY_DIR / "work"
REVIEW_DIR = REGISTRY_DIR / "review"

EDGE_LABELS = {
    "outlet": "Outlet centre",
    "open_air_or_street": "Open-air / street retail (name hint)",
    "mixed_use": "Mixed-use: residence, tower, office or plaza complex (name or class hint)",
    "carsi_bazaar": "Çarşı / bazaar / market",
    "pasaj_arcade": "Pasaj / arcade",
    "han_or_business_centre": "Han / business centre",
    "specialty_centre": "Single-trade centre (furniture, home, jewellery, wedding, wholesale …)",
    "retailer_anchored": "Named after a retailer (hypermarket / DIY / electronics anchored)",
    "marina_port_or_transport": "Marina, port, terminal or airport retail",
    "entertainment_complex": "Entertainment complex / theme park with retail",
}


def _reason_group(basis: str | None) -> str:
    """The reason a mall is ungraded, without the date and confidence that vary from row to row."""
    basis = basis or "no reason recorded"
    if basis.startswith("No official website is listed in any source, and a web search"):
        return "No official website is listed in any source, and a web search found none."
    return re.sub(r" \(?(seen in a headless browser )?on \d{4}-\d{2}-\d{2}\)?", "", basis)


def _name_on_site(entity: dict[str, Any], probe: dict[str, Any] | None) -> bool | None:
    """Does the reached website mention the mall's name (in a page title or in its host name)?"""
    if not probe or not probe.get("website"):
        return None
    d = districts()
    match.register_place_names(d.names)
    tokens: set[str] = set()
    for name in [entity["name"]] + [a["name"] for a in entity["aliases"]]:
        tokens |= {t for t in match.identifying_tokens(name or "") if len(t) >= 4}
        compact = "".join(fold(name or "").split())
        if len(compact) >= 6:
            tokens.add(compact)
    haystack = fold(" ".join((p.get("title") or "") for p in probe.get("pages", [])))
    host = fold(probe["website"].split("/")[2]).replace(" ", "")
    # A short name can be the whole host: "İMÇ" at imc.org.tr. Three letters
    # are too few to look for inside other words, but enough as an exact label.
    labels = {part for part in probe["website"].split("/")[2].lower().split(".") if part != "www"}
    short = {t for name in [entity["name"]] + [a["name"] for a in entity["aliases"]] for t in fold(name or "").split() if len(t) == 3}
    if short & labels:
        return True
    return any(t in haystack.replace(" ", "") or t in host for t in tokens) if tokens else None


def _status(entity: dict[str, Any], a: dict[str, Any], name_on_site: bool | None) -> dict[str, Any]:
    hints = entity["status_hints"]
    leads = entity.get("status_leads", [])
    lead_kinds = {l["kind"] for l in leads}
    wp_closed = [h for h in hints if h["hint"] in ("closed", "demolished")]
    ayd = any(h["hint"] == "listed_as_operating" for h in hints)
    # "Answered" means that its content was read. A shell that is empty without
    # scripts proves only that the address serves something.
    site_ok = a["website_status"] == "reachable" and name_on_site is not False and a.get("content_read", True)
    evidence: list[str] = []
    notes: list[str] = []

    if "closed" in lead_kinds or wp_closed:
        status, confidence = "closed", "low"
        for l in leads:
            if l["kind"] == "closed":
                evidence.append(f"lead: {l['summary']} ({l['source_url']})")
        for h in wp_closed:
            evidence.append(f"lead: {h['source']}")
        if site_ok:
            notes.append("the official website still answers — closure not confirmed")
    elif "renamed" in lead_kinds:
        status, confidence = "renamed", "low"
        evidence += [f"lead: {l['summary']} ({l['source_url']})" for l in leads if l["kind"] == "renamed"]
    elif site_ok:
        status, confidence = "open", "medium"
        evidence.append(f"official website answered on {(a.get('probed_at') or '')[:10]}")
        if ayd:
            evidence.append("listed by AYD among malls in operation")
    elif ayd:
        status, confidence = "open", "low"
        evidence.append("listed by AYD among malls in operation (list date not stated); not confirmed")
    else:
        status, confidence = "unknown", "low"
        evidence.append("no source states whether it is operating")
    for l in leads:
        if l["kind"] in ("may_be_closed", "sold", "converted", "rebranded", "not_a_mall"):
            notes.append(f"lead ({l['kind']}): {l['summary']} ({l['source_url']})")
    return {"status": status, "status_confidence": confidence, "status_evidence": evidence, "status_notes": notes}


def export() -> dict[str, Any]:
    entities = json.loads((WORK_DIR / "entities.json").read_text(encoding="utf-8"))
    probes = {}
    probe_path = WORK_DIR / "probe_results.json"
    if probe_path.exists():
        probes = {r["mall_id"]: r for r in json.loads(probe_path.read_text(encoding="utf-8"))["results"]}
    excluded = json.loads((WORK_DIR / "excluded.json").read_text(encoding="utf-8"))
    review = json.loads((WORK_DIR / "match_review.json").read_text(encoding="utf-8"))
    meta = json.loads((REGISTRY_DIR / "sources" / "snapshot_meta.json").read_text(encoding="utf-8"))

    browser: dict[str, dict[str, Any]] = {}
    browser_path = WORK_DIR / "browser_check.json"
    if browser_path.exists():
        payload = json.loads(browser_path.read_text(encoding="utf-8"))
        browser = {r["mall_id"]: {"checked_on": payload.get("checked_on"), **r} for r in payload["results"]}

    terms: dict[str, dict[str, Any]] = {}
    terms_path = WORK_DIR / "terms_review.json"
    if terms_path.exists():
        terms = {r["key"]: r for r in json.loads(terms_path.read_text(encoding="utf-8"))["sites"]}

    malls: list[dict[str, Any]] = []
    for e in entities["entities"]:
        probe = probes.get(e["mall_id"])
        a = assess(probe, bool(e["website_candidates"]), rendered=browser.get(e["mall_id"]))
        on_site = _name_on_site(e, probe)
        flags = list(e["review_flags"])
        search = e.get("website_search")
        if not e["website_candidates"] and search and not search.get("url"):
            # No source lists a site and a search found none: say so, and say
            # what that would mean, instead of leaving a bare "not assessed".
            a["grade_basis"] = (
                f"No official website is listed in any source, and a web search on {search['searched_on']} found none "
                f"({search['confidence']} confidence). If the mall has no website, nothing is published and the grade is E."
            )
            a["needs"] = ["confirm that the mall has no website (then grade E), or supply its address"]
        rendered_pages = (browser.get(e["mall_id"]) or {}).get("pages") or []
        if a.get("doubtful_site"):
            flags.append("website_may_not_be_the_malls_own")
        if any(page.get("site_state") == "single_shop" for page in rendered_pages):
            flags.append("may_be_a_single_shop_not_a_mall")
        if a["website"] and on_site is False:
            flags.append("website_does_not_mention_mall_name")
            a["needs"].append("confirm this is the mall's own website")
            if a["grade"] in ("D", "E"):
                a["grade"], a["grade_confidence"] = "?", "low"
                a["grade_basis"] = "A website answered, but its pages do not mention this mall's name; nothing can be concluded."
        if not a["website"] and not a.get("parked") and search and search.get("url") and not search.get("new_domain"):
            a["website_status"] = "official site confirmed by web search; it did not answer from the survey environment"
            a["website"] = search["url"]
            a["website_reached"] = False
        else:
            a["website_reached"] = bool(a["website"])
        st = _status(e, a, on_site)
        recheck = (probe or {}).get("recheck")
        if recheck:
            st["status_notes"].append(
                f"the official website did not answer when it was visited again on {recheck['probed_at'][:10]}; "
                "the earlier observation is kept"
            )
        terms_row = terms.get(e["mall_id"])
        terms_of_use = None
        if terms_row:
            summary = terms_row.get("summary") or {}
            terms_of_use = {
                "checked_on": terms_row["checked_at"][:10],
                "outcome": terms_row["outcome"],
                "pages_read": [p["url"] for p in terms_row.get("pages", [])],
                "terms_page_found": summary.get("terms_page_found"),
                "restricts_copying_or_reuse": summary.get("restricts_copying_or_reuse"),
                "forbids_automated_access": summary.get("forbids_automated_access"),
                "read_by": terms_row["read_by"],
                "note": "A reading aid, not a legal opinion; the quoted sentences are in work/terms_review.json. "
                        "A missing terms page is not permission.",
            }
        # A working official website that names the mall is a source in its own
        # right: the operator's. It lifts a lead to a single source, and a
        # single source to a corroborated entry.
        evidence, evidence_sources = e["evidence"], list(e["evidence_sources"])
        if a["website_reached"] and on_site and a.get("content_read", True):
            evidence_sources.insert(0, "official website")
            evidence = {"lead_only": "single_source", "single_source": "corroborated"}.get(evidence, evidence)
        years = sorted({y["year"] for y in e["opening_years"]})
        osm_refs = [s["ref"] for s in e["sources"] if s["source"] == "osm"]
        record: dict[str, Any] = {
            "mall_id": e["mall_id"],
            "name": e["name"],
            "name_source": e["name_source"],
            "name_verified": False,
            "aliases": e["aliases"],
            "former_names": e["former_names"],
            "district": e["district"],
            "district_source": e["district_source"],
            "district_conflicts": e["district_conflicts"],
            "side": e["side"],
            "address": e["address"],
            "address_source": e["address_source"],
            "lat": e["lat"],
            "lon": e["lon"],
            "coordinates_source": e["coordinates_source"],
            "coordinates_note": e["coordinates_note"],
            "website": a["website"],
            "website_status": a["website_status"],
            "website_reached": a["website_reached"],
            "website_attempts": a.get("website_attempts", []),
            "website_search": search,
            **st,
            "status_leads": e.get("status_leads", []),
            "possibly_same_as": e.get("possibly_same_as", []),
            "opening_year": years[0] if len(years) == 1 else None,
            "opening_year_sources": e["opening_years"],
            "floors": e["floors"],
            "floor_labels_seen_on_site": a["floor_labels_seen"],
            "osm_building_levels": e["osm_building_levels"],
            "data_grade": a["grade"],
            "grade_basis": a["grade_basis"],
            "grade_confidence": a["grade_confidence"],
            "grade_method": "machine-assessed from the official website; not confirmed by a person",
            "grade_evidence": a["grade_evidence"],
            "grade_needs": a["needs"],
            "floor_plan_form": a["floor_plan_form"],
            "interactive_map_platform": a["interactive_map_platform"],
            "directory": a["directory"],
            "browser_check": browser.get(e["mall_id"]),
            "terms_of_use": terms_of_use,
            "probed_at": a.get("probed_at"),
            "evidence": evidence,
            "evidence_sources": evidence_sources,
            "edge_cases": e["edge_cases"],
            "osm_refs": osm_refs,
            "osm_footprint": e["osm_footprint"],
            "osm_footprint_area_m2_approx": e["osm_footprint_area_m2_approx"],
            "osm_indoor_signals": e["osm_indoor_signals"],
            "sources": e["sources"],
            "review_flags": sorted(set(flags)),
            "last_verified": None,
            "verified_by": None,
        }
        malls.append(record)

    malls.sort(key=lambda m: m["mall_id"])
    generated = utc_now()
    header = {
        "title": "İstanbul shopping-mall registry — Phase 0 draft",
        "generated": generated,
        "verification": "none — compiled by machine from the sources listed; no row has been checked by a person",
        "osm_data_date": entities.get("osm_data_date"),
        "sources": {
            "osm": f"OpenStreetMap via QLever, planet dump of {entities.get('osm_data_date')} — © OpenStreetMap contributors, ODbL 1.0",
            "wikidata": "Wikidata via QLever — CC0 1.0",
            "ayd": "AYD directory of malls in operation, https://ayd.org.tr/alisveris-merkezleri — © AYD, used as a cross-reference",
            "wikipedia": "tr.wikipedia.org 'İstanbul'daki alışveriş merkezleri listesi' — CC BY-SA 4.0, lead only",
            "websites": "each mall's official website, surveyed with robots.txt respected",
            "terms_of_use": "read for the sites graded B or C (work/terms_review.json); a reading aid, not a legal opinion",
            "osm_alternatives_tried": meta["sources"].get("osm_alternatives_tried"),
            "not_available": meta["sources"].get("ibb_acik_veri"),
        },
        "license_note": "Coordinates, districts and footprint references come from OpenStreetMap: the registry is a "
                        "derivative database under ODbL 1.0 and must carry '© OpenStreetMap contributors'.",
        "grades": {
            "A": "operator CAD / BIM / IMDF in hand (none yet)",
            "B": "official vector or interactive map",
            "C": "official raster plan (+ store directory)",
            "D": "store directory only",
            "E": "website read; no plan and no directory found",
            "?": "not assessed (no website known, site unreachable, closed to robots or with a certificate that does not "
                 "validate, or a script-drawn page nobody has looked at)",
        },
    }
    (REGISTRY_DIR / "istanbul_malls.json").write_text(
        json.dumps({**header, "count": len(malls), "malls": malls}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )

    def flat(m: dict[str, Any]) -> dict[str, Any]:
        directory = m["directory"] or {}
        wd = [s["ref"] for s in m["sources"] if s["source"] == "wikidata"]
        ayd_ids = [s["ref"].split(":")[1] for s in m["sources"] if s["source"] == "ayd"]
        return {
            "mall_id": m["mall_id"],
            "name": m["name"],
            "name_source": m["name_source"],
            "aliases": "; ".join(a["name"] for a in m["aliases"]),
            "district": m["district"] or "",
            "district_source": m["district_source"] or "",
            "side": m["side"] or "",
            "address": m["address"] or "",
            "address_source": m["address_source"] or "",
            "lat": "" if m["lat"] is None else m["lat"],
            "lon": "" if m["lon"] is None else m["lon"],
            "coordinates_source": m["coordinates_source"] or "",
            "website": m["website"] or "",
            "website_status": m["website_status"] or "",
            "status": m["status"],
            "status_confidence": m["status_confidence"],
            "status_evidence": " | ".join(m["status_evidence"]),
            "status_notes": " | ".join(m["status_notes"]),
            "opening_year": m["opening_year"] or "",
            "opening_year_sources": "; ".join(f"{y['year']} ({y['source']})" for y in m["opening_year_sources"]),
            "floors_above_ground": (m["floors"] or {}).get("above_ground") or "",
            "floors_below_ground": (m["floors"] or {}).get("below_ground") or "",
            "floors_source": (m["floors"] or {}).get("source") or "",
            "floor_labels_seen_on_site": "; ".join(m["floor_labels_seen_on_site"]),
            "data_grade": m["data_grade"],
            "grade_basis": m["grade_basis"] or "",
            "grade_confidence": m["grade_confidence"],
            "floor_plan_form": m["floor_plan_form"] or "",
            "interactive_map_platform": m["interactive_map_platform"] or "",
            "directory_store_links": directory.get("store_links_on_one_page", ""),
            "directory_lists_floors": directory.get("lists_floors", ""),
            "grade_evidence_urls": " | ".join(ev["url"] for ev in m["grade_evidence"][:4]),
            "grade_needs": "; ".join(m["grade_needs"]),
            "terms_checked_on": (m["terms_of_use"] or {}).get("checked_on", ""),
            "terms_page_found": (m["terms_of_use"] or {}).get("terms_page_found", ""),
            "terms_restrict_copying_or_reuse": (
                "" if (m["terms_of_use"] or {}).get("restricts_copying_or_reuse") is None
                else (m["terms_of_use"] or {}).get("restricts_copying_or_reuse")
            ),
            "evidence": m["evidence"],
            "evidence_sources": "; ".join(m["evidence_sources"]),
            "edge_case_types": "; ".join(c["type"] for c in m["edge_cases"]),
            "review_flags": "; ".join(m["review_flags"]),
            "osm_refs": "; ".join(m["osm_refs"]),
            "osm_footprint": m["osm_footprint"] or "",
            "osm_footprint_area_m2_approx": m["osm_footprint_area_m2_approx"] or "",
            "osm_indoor_objects": sum((m["osm_indoor_signals"] or {}).values()),
            "wikidata": "; ".join(wd),
            "ayd_id": "; ".join(ayd_ids),
            "probed_at": m["probed_at"] or "",
            "last_verified": "",
            "verified_by": "",
        }

    rows = [flat(m) for m in malls]
    with (REGISTRY_DIR / "istanbul_malls.csv").open("w", encoding="utf-8", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)

    # --- edge cases ---------------------------------------------------------
    with (REGISTRY_DIR / "edge_cases.csv").open("w", encoding="utf-8", newline="") as fh:
        writer = csv.writer(fh)
        writer.writerow(["edge_case_type", "what_it_means", "mall_id", "name", "district", "why_flagged", "evidence",
                         "data_grade", "status", "decision", "decided_by", "decided_on"])
        for kind in EDGE_LABELS:
            for m in malls:
                for c in m["edge_cases"]:
                    if c["type"] == kind:
                        writer.writerow([kind, EDGE_LABELS[kind], m["mall_id"], m["name"], m["district"] or "", c["why"],
                                         m["evidence"], m["data_grade"], m["status"], "pending", "", ""])

    # --- review lists ---------------------------------------------------------
    REVIEW_DIR.mkdir(parents=True, exist_ok=True)
    with (REVIEW_DIR / "osm_objects_not_included.csv").open("w", encoding="utf-8", newline="") as fh:
        writer = csv.writer(fh)
        writer.writerow(["name", "reason_not_included", "district", "lat", "lon", "osm_url"])
        for x in excluded["excluded"]:
            if x["reason"].startswith("Wikidata"):
                continue
            url = next((s["url"] for s in x["sources"] if s["source"] == "osm"), "")
            writer.writerow([x["name"] or "", x["reason"], x["district"] or "", x["lat"] or "", x["lon"] or "", url])
    with (REVIEW_DIR / "wikidata_arcades_and_hans.csv").open("w", encoding="utf-8", newline="") as fh:
        writer = csv.writer(fh)
        writer.writerow(["name", "wikidata_classes", "district", "lat", "lon", "wikidata_url"])
        for x in excluded["excluded"]:
            if not x["reason"].startswith("Wikidata"):
                continue
            src = next((s for s in x["sources"] if s["source"] == "wikidata"), {})
            writer.writerow([x["name"] or "", "; ".join(src.get("classes", [])), x["district"] or "", x["lat"] or "",
                             x["lon"] or "", src.get("url", "")])
    (REVIEW_DIR / "undecided_matches.json").write_text(json.dumps(review, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    # --- coverage -------------------------------------------------------------
    d = districts()
    by_district: dict[str, Counter[str]] = defaultdict(Counter)
    for m in malls:
        by_district[m["district"] or "(district unknown)"][m["data_grade"]] += 1
    coverage = {
        "generated": generated,
        "malls": len(malls),
        "by_grade": dict(Counter(m["data_grade"] for m in malls).most_common()),
        "by_evidence": dict(Counter(m["evidence"] for m in malls).most_common()),
        "by_status": dict(Counter(f"{m['status']} ({m['status_confidence']})" for m in malls).most_common()),
        "by_side": dict(Counter(m["side"] or "unknown" for m in malls).most_common()),
        "with_coordinates": sum(1 for m in malls if m["lat"] is not None),
        "with_osm_footprint": sum(1 for m in malls if m["osm_footprint"]),
        "with_website_reached": sum(1 for m in malls if m["website_reached"]),
        "website_known_but_not_reached": sum(1 for m in malls if m["website"] and not m["website_reached"]),
        "no_website_known": sum(1 for m in malls if not m["website"]),
        "interactive_map_platforms": dict(Counter(
            (m["interactive_map_platform"] or "").split(" (")[0] for m in malls if m["interactive_map_platform"]
        ).most_common()),
        "not_assessed_reasons": dict(Counter(_reason_group(m["grade_basis"]) for m in malls if m["data_grade"] == "?").most_common()),
        "terms_of_use_read": sum(1 for m in malls if m["terms_of_use"]),
        "browser_checked": sum(1 for m in malls if m["browser_check"]),
        "edge_case_types": dict(Counter(c["type"] for m in malls for c in m["edge_cases"]).most_common()),
        "malls_with_any_edge_case_hint": sum(1 for m in malls if m["edge_cases"]),
        "districts_with_no_mall": sorted(set(d.names) - {m["district"] for m in malls if m["district"]}),
        "by_district": {k: dict(v) for k, v in sorted(by_district.items())},
        "left_out": dict(Counter(x["reason"] for x in excluded["excluded"]).most_common()),
        "undecided_match_pairs": len(review["pairs"]),
        "verified_by_a_person": 0,
    }
    (REGISTRY_DIR / "coverage.json").write_text(json.dumps(coverage, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return coverage


if __name__ == "__main__":
    print(json.dumps(export(), ensure_ascii=False, indent=1))
