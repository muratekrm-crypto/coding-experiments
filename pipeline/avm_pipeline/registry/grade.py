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

import json
import re
from functools import lru_cache
from typing import Any
from urllib.parse import unquote, urlsplit

from ..textnorm import fold
from ..vault import REPO_ROOT

FILE_CHECK_PATH = REPO_ROOT / "data" / "registry" / "work" / "plan_file_check.json"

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

# Plugins for drawing clickable maps on any website. Unlike a hosted indoor-map
# service, their script can sit on every page of a site that has no plan page
# at all (seen on one mall's site, which was graded B for it).
SITE_WIDE_PLUGINS = ("Mapplic", "Image Map Pro", "ImageMapster")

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
    "bot_challenge": "the site answered with an anti-bot challenge page, which the survey does not try to pass",
    "http_404": "the listed address returns HTTP 404",
    "parked_or_placeholder": "the listed domain shows a parking or placeholder page",
    "redirects_to_unrelated_host": "the listed domain redirects to an unrelated site",
    "not_html": "the listed address does not return a web page",
}


NOT_A_PLAN_FILE = re.compile(r"logo|icon|ikon|banner|sprite|thumb|slider|baslik|header|footer|\bbg\b|_bg|-bg|iletisim|contact|social|flag|avatar|placeholder")
PLAN_FILE = re.compile(
    r"kat\W*plan|katplan|floor\W*plan|floorplan|"
    r"(^|[^a-z])(zemin|bodrum|\d)\W{0,3}kat([^a-z]|$)|(^|[^a-z])kat\W{0,3}(-?\d|zemin|bodrum)|"
    r"(^|[^a-z])floor\W{0,2}-?\d|(^|[^a-z])-?\d\W{0,2}floor"
)
# Words that may mean a floor plan or something else: "kroki" is a sketch —
# often of how to reach the mall; "vaziyet planı" is a site plan; "yerleşim"
# is a layout. A file with only such a name counts once somebody has looked at it.
AMBIGUOUS_PLAN_FILE = re.compile(r"kroki|yerlesim|vaziyet")
# Resized copies: ".../w-165_h-71_zc-2/..." or "...-150x150.jpg" (compared after
# folding, which turns "_" and "." into "-"). A floor plan is not published
# 165 pixels wide; a store logo is.
RESIZED = re.compile(r"(?:^|/)w-(\d{2,4})-h-(\d{2,4})|-(\d{2,4})x(\d{2,4})-[a-z]{3,4}$")
SMALL_IMAGE_PX = 400
# Anywhere in the path, not just in the file name.
NOT_A_PLAN_FOLDER = re.compile(r"(^|/)logo")
PLAN_FOLDER = re.compile(r"(^|/)(kat-*plan|floor-*plan)[^/]*/")


def _is_small_copy(path: str) -> bool:
    for match in RESIZED.finditer(path):
        width, height = (int(g) for g in match.groups() if g)
        if width < SMALL_IMAGE_PX and height < SMALL_IMAGE_PX:
            return True
    return False


def plan_file_kind(url: str) -> str | None:
    """How a file is *named*: "plan", "ambiguous" or None. Its content is not read here.

    The name is judged on the last two path segments, so that
    "/uploads/kat_plan/-3.jpg" and "Zemin-Kat-Plan.jpg" count while a store logo
    that merely sits on a page mentioning "1. Kat" does not. A folder called
    "kat-planlari" or "floor-plans" counts wherever it is in the path. Two
    things rule a file out wherever they appear: a folder of logos, and a
    thumbnail size.
    """
    raw = unquote(urlsplit(url).path)
    whole = "/".join(fold(segment).replace(" ", "-") for segment in raw.split("/") if segment)
    tail = fold("/".join(raw.split("/")[-2:])).replace(" ", "-")
    if NOT_A_PLAN_FILE.search(tail) or NOT_A_PLAN_FOLDER.search(whole) or _is_small_copy(whole):
        return None
    if PLAN_FILE.search(tail) or PLAN_FOLDER.search(whole):
        return "plan"
    if AMBIGUOUS_PLAN_FILE.search(tail):
        return "ambiguous"
    return None


def looks_like_plan_file(url: str) -> bool:
    """Is this file named, unambiguously, like a floor plan?"""
    return plan_file_kind(url) == "plan"


@lru_cache(maxsize=1)
def load_file_checks() -> dict[str, dict[str, Any]]:
    """Answers recorded by ``plan_check.py``: url → what the file turned out to be."""
    if not FILE_CHECK_PATH.exists():
        return {}
    payload = json.loads(FILE_CHECK_PATH.read_text(encoding="utf-8"))
    return {f["url"]: f for f in payload["files"]}


def _iframe_host(url: str) -> str:
    try:
        return url.split("/")[2]
    except IndexError:
        return url


def assess(probe: dict[str, Any] | None, has_candidates: bool,
           file_checks: dict[str, dict[str, Any]] | None = None,
           rendered: dict[str, Any] | None = None) -> dict[str, Any]:
    """Grade one mall. ``file_checks`` are the answers of ``plan_check.py``
    (default: those on disk); pass ``{}`` to grade on file names alone.
    ``rendered`` is the mall's entry in ``browser_check.json``: what its pages
    showed in a headless browser, for sites that are drawn by script."""
    checks = load_file_checks() if file_checks is None else file_checks
    result = _assess_html(probe, has_candidates, checks)
    if rendered and result.get("website"):
        apply_rendered(result, rendered)
    return result


RENDERED_STORE_LINKS_MIN = 12


def apply_rendered(result: dict[str, Any], rendered: dict[str, Any]) -> None:
    """Let what a headless browser showed change a grade the HTML could not settle.

    Used only where the HTML left the question open: a site that is empty
    without scripts, or a floor-plan page whose content could not be read. A
    floor plan counts only if somebody looked at the screenshot and wrote down
    that it is one — a count of shapes has been wrong before. A store list
    counts when the rendered page links to at least twelve store pages.
    The result is always marked low confidence and names how it was seen.
    """
    pages = [p for p in rendered.get("pages", []) if not p.get("error")]
    day = rendered.get("checked_on")
    how = f"seen in a headless browser on {day}"
    if any(p.get("site_state") == "parked" for p in pages):
        # The address answers, but with a domain-parking or for-sale page that
        # only a browser shows. It is not the mall's site, whatever its name.
        parked = next(p for p in pages if p.get("site_state") == "parked")
        result.update(
            parked=True, content_read=True,
            grade="?", grade_confidence="low", website=None, website_status="no working official website reached",
            floor_plan_form=None, interactive_map_platform=None, directory=None,
            grade_basis="Every listed web address is dead, parked or points elsewhere; the mall may have a new "
                        "address or may have closed.",
            needs=["find the current official website, or confirm closure"],
            grade_evidence=[{"url": parked["url"], "what": f"domain-parking or for-sale page ({how}); "
                                                           f"{parked.get('screenshot_note') or ''}".strip()}],
            website_attempts=[f"{parked['url']}: the listed domain shows a parking or for-sale page ({how})"],
        )
        return
    if any(p.get("screenshot_note") for p in pages):
        result["content_read"] = True  # somebody saw what the site shows
    open_question = (
        result["grade"] == "?"
        or any("browser-based check" in need for need in result["needs"])
        or any(p.get("site_state") == "doubtful" for p in pages)
    )
    if not open_question or not pages:
        return
    plan = next((p for p in pages if p.get("is_floor_plan") is True), None)
    stores = max((p.get("store_links", 0) for p in pages), default=0)
    directory_page = next((p for p in pages if p.get("store_links", 0) == stores), None) if stores else None
    by_eye = next((p for p in pages if p.get("is_directory")), None)
    inconclusive = [p for p in pages if p.get("inconclusive")]
    looked_at_all = all(p.get("screenshot_note") for p in pages) and not inconclusive
    evidence = list(result["grade_evidence"])

    def describe(p: dict[str, Any]) -> str:
        drawn = f"{p.get('svg_shapes', 0)} SVG shapes, {p.get('svg_text_labels', 0)} text labels, {p.get('canvases', 0)} canvas(es)"
        note = f"; {p['screenshot_note']} — by {p.get('screenshot_note_by')}" if p.get("screenshot_note") else ""
        return f"rendered page ({how}): {drawn}{note}"

    had_directory = result["grade"] == "D"
    if stores >= RENDERED_STORE_LINKS_MIN and not result.get("directory"):
        result["directory"] = {
            "store_links_on_one_page": stores,
            "floor_mentions_on_one_page": 0,
            "lists_floors": False,
            "unit_number_mentions": 0,
            "pages": [directory_page["url"]],
            "seen": how,
        }
        evidence.append({"url": directory_page["url"], "what": f"store directory, {stores} store links on the rendered page ({how})"})
    elif by_eye is not None and not result.get("directory"):
        result["directory"] = {
            "store_links_on_one_page": by_eye.get("store_links", 0),
            "floor_mentions_on_one_page": 0,
            "lists_floors": False,
            "unit_number_mentions": 0,
            "pages": [by_eye["url"]],
            "seen": how + "; recognised as a store list by whoever looked at the screenshot",
        }
        evidence.append({"url": by_eye["url"], "what": "store directory — " + describe(by_eye)})
    has_directory = had_directory or stores >= RENDERED_STORE_LINKS_MIN or by_eye is not None

    if plan is not None:
        form = plan.get("plan_form") or "interactive"
        evidence.append({"url": plan["url"], "what": describe(plan)})
        if form == "raster":
            result["grade"] = "C"
            result["floor_plan_form"] = f"raster image shown by script ({how})"
            result["grade_basis"] = (
                "The official site shows floor-plan images through script" + (" and a store directory" if has_directory else "")
                + f" ({how}; the screenshot was looked at)."
            )
        else:
            result["grade"] = "B"
            result["interactive_map_platform"] = plan.get("indoor_map_host") or result.get("interactive_map_platform")
            platform = result["interactive_map_platform"]
            result["floor_plan_form"] = (f"interactive map ({platform})" if platform else f"{form} plan drawn by script") + f" ({how})"
            result["grade_basis"] = (
                f"The official site publishes an interactive or vector floor plan, drawn by script ({how}; "
                "the screenshot was looked at)."
            )
        result["grade_confidence"] = "low"
        result["needs"] = [n for n in result["needs"] if "browser-based check" not in n]
        result["needs"].append("have a person confirm what the rendered plan shows")
    elif has_directory and (result["grade"] != "D" or looked_at_all):
        if result["grade"] != "D":
            result["grade"] = "D"
            result["grade_basis"] = f"The official site publishes a store directory, rendered by script ({how}); no floor plan was found."
            result["grade_confidence"] = "low"
        if looked_at_all:
            # The floor-plan page was opened and looked at, and it shows no plan.
            for p in pages:
                if p.get("is_floor_plan") is False:
                    evidence.append({"url": p["url"], "what": "not a floor plan — " + describe(p)})
            result["floor_plan_form"] = None
            result["needs"] = [n for n in result["needs"] if "browser-based check" not in n]
    elif looked_at_all and result["grade"] == "?":
        result["grade"] = "E"
        result["grade_basis"] = (
            f"The site was opened in a headless browser ({len(pages)} page(s), {how}) and the screenshots were looked "
            "at; no floor plan and no store directory were found."
        )
        result["grade_confidence"] = "low"
        for p in pages[:2]:
            evidence.append({"url": p["url"], "what": describe(p)})
        result["needs"] = [n for n in result["needs"] if "browser-based check" not in n]
        result["needs"].append("confirm by eye that nothing is published")
    for p in inconclusive[:2]:
        evidence.append({"url": p["url"], "what": "inconclusive — " + describe(p)})
    if inconclusive and plan is None:
        # Somebody looked, and the look settled nothing: say that, not "nobody has looked".
        result["needs"] = [n for n in result["needs"] if "browser-based check" not in n]
        result["needs"].append("open the floor-plan page in a browser again (the first look settled nothing)")
        if result["grade"] == "?":
            result["grade_basis"] = (
                f"The site was opened in a headless browser on {day}, but its floor-plan page did not show a plan that "
                "could be assessed (it did not load, or sits behind a link that was not opened)."
            )
    if any(p.get("site_state") == "doubtful" for p in pages):
        # What the browser showed may not be this mall's own website at all.
        result.update(
            grade="?", grade_confidence="low", doubtful_site=True, directory=None, floor_plan_form=None,
            grade_basis=f"A website answered, but what it shows ({how}) may not be this mall's own site; nothing can be concluded.",
            needs=["confirm this is the mall's own website"],
        )
    result["grade_evidence"] = evidence[-8:] if len(evidence) > 8 else evidence


def _assess_html(probe: dict[str, Any] | None, has_candidates: bool,
                 checks: dict[str, dict[str, Any]]) -> dict[str, Any]:
    """The grade as far as the site's HTML and the files it links can tell."""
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
            if "no DNS record" in (attempt.get("reason") or ""):
                text = attempt["reason"]  # says it all: nothing "did not answer", the name is gone
            elif attempt.get("reason"):
                text += f" ({attempt['reason']})"
            if attempt.get("other_host"):
                text += f" → {attempt['other_host']}"
            entry = f"{attempt['url']}: {text}"
            if entry not in outcomes:
                outcomes.append(entry)
        result["website_status"] = "no working official website reached"
        result["website_attempts"] = outcomes
        kinds = {a.get("outcome") for a in probe.get("attempts", [])}
        dead_kinds = {"parked_or_placeholder", "redirects_to_unrelated_host", "http_404"}
        # A host name with no DNS record (NXDOMAIN, asked of a public resolver)
        # is gone for everybody, not only from here.
        dns = probe.get("dns") or {}

        def is_dead(attempt: dict[str, Any]) -> bool:
            return attempt.get("outcome") in dead_kinds or dns.get(attempt["url"].split("/")[2]) == "NXDOMAIN"

        if probe.get("attempts") and all(is_dead(a) for a in probe["attempts"]):
            result["grade_basis"] = (
                "Every listed web address is dead, parked or points elsewhere; the mall may have a new "
                "address or may have closed."
            )
            result["needs"].append("find the current official website, or confirm closure")
        elif "http_403" in kinds or "robots_disallowed" in kinds or "bot_challenge" in kinds:
            result["grade_basis"] = "The official site does not admit automated clients; it must be checked by a person."
            result["needs"].append("manual check in a browser")
        elif any("certificate does not validate" in (a.get("reason") or "") for a in probe.get("attempts", [])):
            result["grade_basis"] = (
                "The site's HTTPS certificate does not validate, so the survey did not read it "
                "(an automated client must not ignore that); it must be checked by a person."
            )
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
                # A general-purpose plugin is often loaded on every page of a
                # site; it says "interactive plan" only on a plan page.
                if any(v in vendor for v in SITE_WIDE_PLUGINS) and page["kind"] not in ("floorplan", "map"):
                    continue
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
    # A file counts when it is named like a floor plan, unless somebody looked
    # at it and found something else; a file with an ambiguous name counts
    # only once somebody looked at it and found a floor plan.
    def counts(url: str) -> bool:
        seen = checks.get(url, {}).get("is_floor_plan")
        if seen is not None:
            return bool(seen)
        return plan_file_kind(url) == "plan"

    raster: list[str] = []
    pdfs: list[str] = []
    unconfirmed: list[str] = []
    for page in pages:
        for url in page.get("raster_plans", []):
            if url not in raster and counts(url):
                raster.append(url)
            elif plan_file_kind(url) == "ambiguous" and url not in checks and url not in unconfirmed:
                unconfirmed.append(url)
        for url in page.get("pdf_plans", []):
            if url not in pdfs and counts(url):
                pdfs.append(url)
            elif plan_file_kind(url) == "ambiguous" and url not in checks and url not in unconfirmed:
                unconfirmed.append(url)
    looked_at = [u for u in raster + pdfs if checks.get(u, {}).get("is_floor_plan") is True]
    rejected = [f for f in checks.values() if f.get("is_floor_plan") is False
                and any(f["url"] in page.get("raster_plans", []) + page.get("pdf_plans", []) for page in pages)]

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
        if any(checks[u].get("orthographic") is False for u in looked_at):
            # A perspective drawing cannot be aligned to a footprint to within a metre.
            result["floor_plan_form"] += "; the sample looked at is an oblique 3-D view, not an orthographic plan"
            result["needs"].append("ask the operator for orthographic plans: the published views cannot be georeferenced")
        # Files that were looked at come first.
        for url in (looked_at + [u for u in raster + pdfs if u not in looked_at])[:3]:
            seen = checks.get(url)
            if seen and seen.get("is_floor_plan"):
                what = f"floor plan — file looked at by {seen.get('note_by')} on {seen.get('fetched_at', '')[:10]}: {seen.get('note')} (not retained)"
            else:
                what = "file named like a floor plan (not downloaded)"
            evidence.append({"url": url, "what": what})
        result["grade"] = "C"
        plans = (
            "floor-plan images (a sample was looked at)" if looked_at
            else "files named like floor plans (none was looked at)"
        )
        if has_directory:
            result["grade_basis"] = f"The official site publishes {plans} and a store directory."
        else:
            result["grade_basis"] = f"The official site publishes {plans}; no store directory was detected."
            result["needs"].append("look for a store directory")
        if looked_at:
            result["grade_confidence"] = "medium"
        else:
            result["needs"].append("look at the plan files")
    elif plan_pages and not has_directory:
        result["grade"] = "?"
        result["floor_plan_form"] = "a floor-plan page exists; its content could not be read as HTML"
        result["grade_basis"] = "A floor-plan page exists but no plan could be identified in its HTML (probably drawn by script)."
        for page in plan_pages[:2]:
            evidence.append({"url": page["url"], "what": "page titled or linked as floor plan / map"})
        result["needs"].append("browser-based check of the floor-plan page")
    elif has_directory or directory_pages:
        result["grade"] = "D"
        if has_directory:
            result["grade_basis"] = "The official site publishes a store directory; no floor plan was found."
        else:
            result["grade_basis"] = (
                "The official site has a store-list page whose entries could not be counted automatically; "
                "no floor plan was found."
            )
            result["needs"].append("look at the store list")
        if plan_pages:
            result["floor_plan_form"] = "a floor-plan page exists; its content could not be read as HTML"
            for page in plan_pages[:2]:
                evidence.append({"url": page["url"], "what": "page titled or linked as floor plan / map"})
            result["needs"].append("browser-based check of the floor-plan page")
    elif shells and len(shells) >= max(1, len(pages) // 2):
        result["grade"] = "?"
        result["grade_basis"] = "The site is rendered by script; its pages are empty without a browser."
        result["needs"].append("browser-based check")
        # Nothing of the site's content was read: an empty shell on a host
        # named after the mall may just as well be a parked domain.
        result["content_read"] = False
    else:
        result["grade"] = "E"
        result["grade_basis"] = f"The official site was read ({len(pages)} page(s)); no floor plan and no store directory were found."
        result["needs"].append("confirm by eye that nothing is published")

    # What was looked at and turned out not to be a floor plan is evidence too.
    for seen in rejected[:3]:
        evidence.append({"url": seen["url"], "what": f"not a floor plan — file looked at by {seen.get('note_by')} on "
                                                     f"{seen.get('fetched_at', '')[:10]}: {seen.get('note')}"})
    for url in unconfirmed[:2]:
        evidence.append({"url": url, "what": "file whose name may or may not mean a floor plan (not looked at)"})
        result["needs"].append("look at " + url)
    result["grade_evidence"] = evidence[:8]
    result["pages_read"] = len(pages)
    result["probed_at"] = probe.get("probed_at")
    return result
