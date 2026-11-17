"""Registry step 4 — turn website evidence into a data-availability grade.

Grades (from the brief):

    A  operator CAD / BIM / IMDF in hand
    B  official vector or interactive map
    C  official raster plan (image or PDF) plus a store directory
    D  store directory only
    E  nothing public
    ?  not assessed — the grade could not be determined (site unreachable,
       blocks automated clients, forbids robots, or renders its plan by script)

A is never assigned here: it means we hold the operator's own files. Every
other grade is *machine-assessed* from the pages read by ``probe.py`` and needs
human confirmation; the evidence URLs are stored so that the confirmation is a
matter of opening them.
"""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import unquote, urlsplit

from ..textnorm import fold

# Hosts of indoor-map platforms, as seen in <iframe> addresses. An embedded
# frame from any other host (a styled street map, a video) proves nothing.
INDOOR_MAP_HOSTS = {
    "mallframe": "Mallframe (interactive mall map platform)",
    "poilabs": "Poilabs web navigation",
    "mappedin": "Mappedin",
    "inmapper": "inMapper",
    "mapsindoors": "MapsIndoors (MapsPeople)",
    "mapspeople": "MapsIndoors (MapsPeople)",
    "pointr": "Pointr",
    "visioglobe": "Visioglobe",
    "3dwayfinder": "3D Wayfinder",
    "mapwize": "Mapwize",
    "navigine": "Navigine",
}

INTERACTIVE_VENDORS = (
    "Mallframe",
    "Poilabs",
    "Mappedin",
    "MapsIndoors",
    "Pointr",
    "Visioglobe",
    "Jibestream",
    "Mapwize",
    "3D Wayfinder",
    "Mapplic",
    "Image Map Pro",
    "ImageMapster",
    "Navigine",
    "Indoora",
    "Situm",
    "Mapxus",
    "Proximi",
    "Smplrspace",
    "Cartogram",
)

NOT_A_MAP_HOST = (
    "google.",
    "youtube.",
    "youtu.be",
    "facebook.",
    "instagram.",
    "twitter.",
    "vimeo.",
    "doubleclick",
    "googletagmanager",
    "about:",
    "moovitapp",
    "openstreetmap.org",
    "yandex.",
    "recaptcha",
    "hotjar",
    "spotify",
    "tiktok",
)

OUTCOME_TEXT = {
    "unreachable": "the site did not answer from the survey environment",
    "robots_disallowed": "robots.txt forbids automated access",
    "http_403": "the site refuses automated clients (HTTP 403)",
    "http_404": "the listed address returns HTTP 404",
    "parked_or_placeholder": "the listed domain shows a parking or placeholder page",
    "redirects_to_unrelated_host": "the listed domain redirects to an unrelated site",
    "not_html": "the listed address does not return a web page",
}


NOT_A_PLAN_FILE = re.compile(r"logo|icon|ikon|banner|sprite|thumb|slider|baslik|header|footer|\bbg\b|_bg|-bg|iletisim|contact|social|flag|avatar|placeholder")
PLAN_FILE = re.compile(
    r"kat\W*plan|katplan|floor\W*plan|floorplan|kroki|yerlesim|vaziyet|"
    r"(^|[^a-z])(zemin|bodrum|\d)\W{0,3}kat([^a-z]|$)|(^|[^a-z])kat\W{0,3}(-?\d|zemin|bodrum)|"
    r"(^|[^a-z])floor\W{0,2}-?\d|(^|[^a-z])-?\d\W{0,2}floor"
)


def looks_like_plan_file(url: str) -> bool:
    """Is this file *named* like a floor plan? (Its content is never downloaded.)

    Judged on the last two path segments only, so that "/uploads/kat_plan/-3.jpg"
    and "Zemin-Kat-Plan.jpg" count, while a store logo that merely sits on a
    page mentioning "1. Kat" does not.
    """
    path = unquote(urlsplit(url).path)
    tail = fold("/".join(path.split("/")[-2:])).replace(" ", "-")
    if NOT_A_PLAN_FILE.search(tail):
        return False
    return bool(PLAN_FILE.search(tail))


def _iframe_host(url: str) -> str:
    try:
        return url.split("/")[2]
    except IndexError:
        return url


def assess(probe: dict[str, Any] | None, has_candidates: bool) -> dict[str, Any]:
    result: dict[str, Any] = {
        "grade": "?",
        "grade_basis": None,
        "grade_confidence": "low",
        "grade_evidence": [],
        "floor_plan_form": None,
        "interactive_map_platform": None,
        "directory": None,
        "floor_labels_seen": [],
        "website": None,
        "website_status": None,
        "needs": [],
    }
    if not has_candidates:
        result["website_status"] = "no official website known from OSM, AYD or Wikidata"
        result["grade_basis"] = "No official website is listed in any source, so nothing could be assessed."
        result["needs"].append("find the official website (manual search)")
        return result
    if probe is None:
        result["website_status"] = "not probed"
        result["grade_basis"] = "Website not probed yet."
        return result

    if not probe.get("website"):
        outcomes = []
        for attempt in probe.get("attempts", []):
            outcome = attempt.get("outcome", "unknown")
            text = OUTCOME_TEXT.get(outcome, outcome)
            if attempt.get("reason"):
                text += f" ({attempt['reason']})"
            if attempt.get("other_host"):
                text += f" → {attempt['other_host']}"
            entry = f"{attempt['url']}: {text}"
            if entry not in outcomes:
                outcomes.append(entry)
        result["website_status"] = "no working official website reached"
        result["website_attempts"] = outcomes
        kinds = {a.get("outcome") for a in probe.get("attempts", [])}
        if kinds <= {"parked_or_placeholder", "redirects_to_unrelated_host", "http_404"}:
            result["grade_basis"] = (
                "Every listed web address is dead, parked or points elsewhere; the mall may have a new "
                "address or may have closed."
            )
            result["needs"].append("find the current official website, or confirm closure")
        elif "http_403" in kinds or "robots_disallowed" in kinds:
            result["grade_basis"] = "The official site does not admit automated clients; it must be checked by a person."
            result["needs"].append("manual check in a browser")
        else:
            result["grade_basis"] = (
                "The listed site did not answer from the survey environment (it may be down, or may only "
                "answer from Türkiye)."
            )
            result["needs"].append("re-check from a network in Türkiye")
        return result

    result["website"] = probe["website"]
    result["website_status"] = "reachable"
    pages = probe.get("pages", [])
    evidence: list[dict[str, str]] = []

    # --- interactive / vector ------------------------------------------
    platform = None
    for page in pages:
        for vendor in page.get("vendors", []):
            if any(v in vendor for v in INTERACTIVE_VENDORS):
                platform = platform or vendor
                evidence.append({"url": page["url"], "what": f"signature of {vendor}"})
        for frame in page.get("iframes", []):
            host = _iframe_host(frame)
            if any(skip in host for skip in NOT_A_MAP_HOST):
                continue
            known = next((label for key, label in INDOOR_MAP_HOSTS.items() if key in host), None)
            if known:
                platform = platform or known
                evidence.append({"url": page["url"], "what": f"embeds {frame}"})
    vector = None
    for page in pages:
        for svg in page.get("inline_svg", []):
            if page["kind"] in ("floorplan", "map") or svg.get("with_ids", 0) >= 20:
                vector = vector or f"inline SVG with {svg['shapes']} shapes"
                evidence.append({"url": page["url"], "what": f"inline SVG, {svg['shapes']} shapes, {svg.get('with_ids', 0)} with ids"})
        if page.get("image_map_areas", 0) >= 15:
            vector = vector or f"HTML image map with {page['image_map_areas']} clickable areas"
            evidence.append({"url": page["url"], "what": f"image map, {page['image_map_areas']} areas"})
    for plan in probe.get("plan_files", []):
        if plan.get("shapes", 0) >= 30 and looks_like_plan_file(plan["url"]):
            vector = vector or f"SVG file with {plan['shapes']} shapes"
            evidence.append({"url": plan["url"], "what": f"SVG file, {plan['shapes']} shapes, {plan.get('with_ids', 0)} with ids (not retained)"})

    # --- raster --------------------------------------------------------
    raster: list[str] = []
    pdfs: list[str] = []
    for page in pages:
        for url in page.get("raster_plans", []):
            if url not in raster and looks_like_plan_file(url):
                raster.append(url)
        for url in page.get("pdf_plans", []):
            if url not in pdfs and looks_like_plan_file(url):
                pdfs.append(url)

    # --- directory -----------------------------------------------------
    store_links = max((p.get("store_links", 0) for p in pages), default=0)
    floor_mentions = max((p.get("floor_label_mentions", 0) for p in pages if p["kind"] in ("directory", "food", "home")), default=0)
    unit_mentions = max((p.get("unit_number_mentions", 0) for p in pages), default=0)
    directory_pages = [p for p in pages if p["kind"] == "directory"]
    has_directory = store_links >= 12 or floor_mentions >= 15
    labels: list[str] = []
    for page in pages:
        for label in page.get("floor_labels", []):
            if label not in labels:
                labels.append(label)
    result["floor_labels_seen"] = labels[:16]
    if has_directory or directory_pages:
        result["directory"] = {
            "store_links_on_one_page": store_links,
            "floor_mentions_on_one_page": floor_mentions,
            "lists_floors": floor_mentions >= 10,
            "unit_number_mentions": unit_mentions,
            "pages": [p["url"] for p in directory_pages][:3],
        }
    for page in directory_pages[:1]:
        if has_directory:
            evidence.append({"url": page["url"], "what": f"store directory ({store_links} store links, {floor_mentions} floor mentions)"})

    plan_pages = [p for p in pages if p["kind"] in ("floorplan", "map")]
    shells = [p for p in pages if p.get("js_shell")]

    if platform or vector:
        result["grade"] = "B"
        result["interactive_map_platform"] = platform
        result["floor_plan_form"] = (
            f"interactive map ({platform})" if platform else f"vector plan ({vector})"
        )
        result["grade_basis"] = "The official site publishes an interactive or vector floor plan."
        result["grade_confidence"] = "medium"
    elif raster or pdfs:
        form = "raster image" if raster else "PDF"
        result["floor_plan_form"] = f"{form} ({len(raster)} image(s), {len(pdfs)} PDF(s))"
        for url in (raster + pdfs)[:3]:
            evidence.append({"url": url, "what": "file named like a floor plan (not downloaded)"})
        if has_directory:
            result["grade"] = "C"
            result["grade_basis"] = "The official site publishes a raster floor plan and a store directory."
        else:
            result["grade"] = "C"
            result["grade_basis"] = (
                "The official site links files named like floor plans; no store directory was detected. "
                "Whether the files are real floor plans must be confirmed by eye."
            )
            result["needs"].append("confirm the plan files and look for a directory")
    elif plan_pages and not has_directory:
        result["grade"] = "?"
        result["floor_plan_form"] = "a floor-plan page exists; its content could not be read as HTML"
        result["grade_basis"] = "A floor-plan page exists but no plan could be identified in its HTML (probably drawn by script)."
        for page in plan_pages[:2]:
            evidence.append({"url": page["url"], "what": "page titled or linked as floor plan / map"})
        result["needs"].append("browser-based check of the floor-plan page")
    elif has_directory:
        result["grade"] = "D"
        result["grade_basis"] = "The official site publishes a store directory; no floor plan was found."
        if plan_pages:
            result["floor_plan_form"] = "a floor-plan page exists; its content could not be read as HTML"
            for page in plan_pages[:2]:
                evidence.append({"url": page["url"], "what": "page titled or linked as floor plan / map"})
            result["needs"].append("browser-based check of the floor-plan page")
    elif shells and len(shells) >= max(1, len(pages) // 2):
        result["grade"] = "?"
        result["grade_basis"] = "The site is rendered by script; its pages are empty without a browser."
        result["needs"].append("browser-based check")
    else:
        result["grade"] = "E"
        result["grade_basis"] = f"The official site was read ({len(pages)} page(s)); no floor plan and no store directory were found."
        result["needs"].append("confirm by eye that nothing is published")

    result["grade_evidence"] = evidence[:8]
    result["pages_read"] = len(pages)
    result["probed_at"] = probe.get("probed_at")
    return result
