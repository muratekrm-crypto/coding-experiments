"""Registry step 3c — look at script-drawn pages in a headless browser.

Some mall sites show nothing in their HTML: the floor plan, or the whole site,
is drawn by script. ``probe.py`` cannot read those, so they are opened in a
headless browser (``pipeline/tools/browser_check.mjs``), which records what is
on the page once scripts have run and saves a screenshot for someone to look
at.

The work is done in rounds, each one a list of targets written by this module
and opened by the tool:

``targets``   round 1 — for every mall that needs it, the page to open: the
              interactive map of a mall already graded B (to re-observe it),
              the floor-plan page whose content could not be read, or the home
              page of a site that is empty without scripts.
``follow``    round 2 — from the links found on the rendered home pages, the
              floor-plan page and the store-list page of each site.
``ingest``    merge the tool's output and the notes of whoever looked at the
              screenshots into ``data/registry/work/browser_check.json``.

Every address is checked against robots.txt first (same client, same rules as
the rest of the survey), the browser sends the pipeline's own User-Agent, and
screenshots are working files that are deleted after they were looked at.

A rendered page only changes a grade when someone has looked at the
screenshot and written down what it shows (``notes``): shape counts alone have
been wrong before (a logo with 249 shapes).
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urlsplit

from ..fetch import USER_AGENT, PoliteClient
from ..textnorm import fold
from ..vault import REPO_ROOT, Vault
from .grade import INDOOR_MAP_HOSTS, assess
from .probe import STORE_PATH, classify_link

WORK_DIR = REPO_ROOT / "data" / "registry" / "work"
OUT_PATH = WORK_DIR / "browser_check.json"

METHOD = (
    "Headless Chromium with the pipeline's own User-Agent, one page per target, robots.txt checked beforehand for "
    "each page and for the embedded map host. Screenshots were working files and were not kept. Where a screenshot "
    "was looked at, 'screenshot_note' says what it showed and 'screenshot_note_by' who looked."
)
NOTE_BY = "the AI agent that compiled this registry (not a human reviewer)"


def _load(name: str) -> Any:
    return json.loads((WORK_DIR / name).read_text(encoding="utf-8"))


def _allowed(client: PoliteClient, url: str) -> tuple[bool, str | None]:
    policy, info = client.robots(url)
    if info.get("state") == "unreachable":
        return False, "robots.txt could not be fetched"
    from ..fetch import UA_TOKEN

    return (True, None) if policy.can_fetch(UA_TOKEN, url) else (False, "robots.txt disallows this address")


def first_round() -> dict[str, Any]:
    """Targets for round 1, with the reason each mall is on the list."""
    entities = _load("entities.json")["entities"]
    probes = {r["mall_id"]: r for r in _load("probe_results.json")["results"]}
    client = PoliteClient(vault=Vault())
    targets: list[dict[str, str]] = []
    skipped: list[dict[str, str]] = []
    for entity in entities:
        probe = probes.get(entity["mall_id"])
        if not probe or not probe.get("website"):
            continue
        graded = assess(probe, True)
        url = kind = why = None
        if graded["grade"] == "B":
            kind, why = "map", "re-observe the published map"
            embedded = [e["what"][7:] for e in graded["grade_evidence"] if e["what"].startswith("embeds ")]
            plan_pages = [p["url"] for p in probe["pages"] if p["kind"] in ("floorplan", "map")]
            vector = [e["url"] for e in graded["grade_evidence"] if "SVG" in e["what"] or "image map" in e["what"]]
            url = (embedded or vector or plan_pages or [None])[0]
        elif "browser-based check of the floor-plan page" in graded["needs"]:
            kind, why = "floorplan", "floor-plan page whose content could not be read as HTML"
            url = next((p["url"] for p in probe["pages"] if p["kind"] in ("floorplan", "map")), None)
        elif "browser-based check" in graded["needs"]:
            kind, why = "home", "site is empty without scripts"
            url = probe["website"]
        if not url:
            continue
        ok, reason = _allowed(client, url)
        if ok:
            targets.append({"id": f"{entity['mall_id']}--{kind}", "mall_id": entity["mall_id"], "kind": kind, "url": url, "why": why})
        else:
            skipped.append({"mall_id": entity["mall_id"], "url": url, "reason": reason or ""})
    return {"userAgent": USER_AGENT, "targets": targets, "skipped": skipped}


def second_round(first_results: list[dict[str, Any]]) -> dict[str, Any]:
    """From each rendered home page, the best floor-plan link and the best store-list link."""
    client = PoliteClient(vault=Vault())
    targets: list[dict[str, str]] = []
    skipped: list[dict[str, str]] = []
    for record in first_results:
        if record.get("kind") != "home" or record.get("error"):
            continue
        mall_id = record["id"].split("--")[0]
        best: dict[str, tuple[int, str]] = {}
        for link in record.get("links", []):
            hit = classify_link(link["href"], link.get("text") or "")
            if not hit:
                continue
            kind, score = hit
            kind = {"map": "floorplan"}.get(kind, kind)
            if kind in ("floorplan", "directory") and (kind not in best or best[kind][0] < score):
                best[kind] = (score, link["href"])
        for kind, (_, url) in sorted(best.items()):
            if url.rstrip("/") == (record.get("final_url") or record["url"]).rstrip("/"):
                continue
            ok, reason = _allowed(client, url)
            if ok:
                targets.append({"id": f"{mall_id}--{kind}", "mall_id": mall_id, "kind": kind, "url": url,
                                "why": f"{kind} link found on the rendered home page"})
            else:
                skipped.append({"mall_id": mall_id, "url": url, "reason": reason or ""})
    return {"userAgent": USER_AGENT, "targets": targets, "skipped": skipped}


def count_store_links(links: list[dict[str, str]]) -> int:
    """Links that lead to one store's own page — the same rule the HTML survey uses."""
    found = set()
    for link in links:
        parts = urlsplit(link["href"])
        path = unquote(parts.path)
        if STORE_PATH.search(fold(path).replace(" ", "-") + "/x") or STORE_PATH.search(
            path.lower() + ("?" + parts.query if parts.query else "")
        ):
            found.add(link["href"])
    return len(found)


def summarise_page(record: dict[str, Any]) -> dict[str, Any]:
    """What one rendered page shows, reduced to the numbers the grade needs."""
    frames = [f for f in record.get("frames", []) if "error" not in f]
    host = None
    for frame in frames:
        frame_host = urlsplit(frame.get("url", "")).netloc.lower()
        label = next((label for key, label in INDOOR_MAP_HOSTS.items() if key in frame_host), None)
        if label:
            host = label
    return {
        "id": record["id"],
        "kind": record.get("kind"),
        "url": record["url"],
        "checked_at": record.get("checked_at"),
        "http_status": record.get("status"),
        "error": record.get("error"),
        "svg_shapes": max((f.get("shapes", 0) for f in frames), default=0),
        "svg_text_labels": max((f.get("svgTexts", 0) for f in frames), default=0),
        "canvases": sum(f.get("canvases", 0) for f in frames),
        "indoor_map_host": host,
        "store_links": count_store_links(record.get("links", [])),
        "rendered_links": len(record.get("links", [])),
        "text_chars": max((f.get("textChars", 0) for f in frames), default=0),
    }


def ingest(result_files: list[Path], notes_path: Path | None, checked_on: str) -> dict[str, Any]:
    """Merge tool output and screenshot notes into the committed file."""
    notes: dict[str, dict[str, Any]] = json.loads(notes_path.read_text(encoding="utf-8")) if notes_path else {}
    earlier: dict[str, list[dict[str, Any]]] = {}
    if OUT_PATH.exists():
        previous = json.loads(OUT_PATH.read_text(encoding="utf-8"))
        for old in previous["results"]:
            if "pages" in old:  # already in the current layout
                kept = [old] if old.get("checked_on") != checked_on else []
                earlier[old["mall_id"]] = kept + old.get("earlier", [])
            else:  # layout of the first check (2026-11-17): one page per mall
                earlier[old["mall_id"]] = [{**old, "checked_on": previous.get("checked_on")}]
    # A page opened again in a later round (to scroll to the plan, to close a
    # pop-up, or because the first attempt never reached the site) replaces
    # the earlier attempt at the same address.
    latest: dict[tuple[str, str], dict[str, Any]] = {}
    for path in result_files:
        for record in json.loads(path.read_text(encoding="utf-8")):
            latest[(record["id"].split("--")[0], record["url"])] = record
    by_mall: dict[str, list[dict[str, Any]]] = {}
    for (mall_id, _url), record in latest.items():
        page = summarise_page(record)
        note = notes.get(record["id"])
        if note:
            page["screenshot_note"] = f"Screenshot looked at on {checked_on}: {note['note']}"
            page["screenshot_note_by"] = NOTE_BY
        else:
            page["screenshot_note"] = page["screenshot_note_by"] = None
        note = note or {}
        page["is_floor_plan"] = note.get("is_floor_plan")
        page["plan_form"] = note.get("form")
        # A store list recognised by eye where counting links could not (a logo grid, a table).
        page["is_directory"] = note.get("is_directory")
        # The look settled nothing: the plan did not load, or sits behind a link that was not opened.
        page["inconclusive"] = bool(note.get("inconclusive"))
        # "parked": the address shows a domain-parking or for-sale page, not the mall's site.
        page["site_state"] = note.get("site_state")
        by_mall.setdefault(mall_id, []).append(page)
    results = []
    for mall_id in sorted(set(by_mall) | set(earlier)):
        if mall_id in by_mall:
            entry: dict[str, Any] = {"mall_id": mall_id, "checked_on": checked_on, "pages": by_mall[mall_id]}
            if earlier.get(mall_id):
                entry["earlier"] = [{k: v for k, v in old.items() if k != "earlier"} for old in earlier[mall_id]]
        else:
            # Not looked at in this round: keep the most recent earlier observation as it is.
            entry = earlier[mall_id][0]
            if len(earlier[mall_id]) > 1:
                entry = {**entry, "earlier": earlier[mall_id][1:]}
        results.append(entry)
    OUT_PATH.write_text(
        json.dumps({"method": METHOD, "results": results}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    return {
        "malls": len(results),
        "checked_this_round": len(by_mall),
        "pages_this_round": sum(len(p) for p in by_mall.values()),
        "pages_with_a_note": sum(1 for pages in by_mall.values() for p in pages if p["screenshot_note"]),
    }


def main(argv: list[str]) -> int:
    command = argv[0] if argv else ""
    if command == "targets":
        payload = first_round()
        Path(argv[1]).write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    elif command == "follow":
        payload = second_round(json.loads(Path(argv[1]).read_text(encoding="utf-8")))
        Path(argv[2]).write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    elif command == "ingest":
        # ingest <YYYY-MM-DD> <notes.json or -> <result.json> [<result.json> …]
        notes = None if argv[2] == "-" else Path(argv[2])
        print(json.dumps(ingest([Path(p) for p in argv[3:]], notes, argv[1]), indent=1))
        return 0
    else:
        print(__doc__)
        return 2
    print(json.dumps({"targets": len(payload["targets"]), "skipped": payload["skipped"]}, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
