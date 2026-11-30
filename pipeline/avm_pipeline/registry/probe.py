"""Registry step 3 — look at each mall's official website and record what it publishes.

This is a survey, not a harvest. For every mall it answers three questions:

1. Is there a working official website?
2. Does it publish a floor plan, and in what form (interactive/vector, raster
   image or PDF)?
3. Does it publish a store directory, with floors and unit numbers?

It records evidence (URLs, counts, checksums) and nothing else. Floor-plan
files are *not* retained: when an SVG is fetched to count its shapes, only its
checksum and the counts are kept (``store=False``). Collecting plans as tracing
references is a Phase 1 step that needs each site's terms of use reviewed
first.

Politeness: robots.txt is obeyed per URL, requests to one host are at least
2 s apart, at most ``MAX_PAGES`` pages are read per site, and the client
identifies itself honestly (see ``fetch.py``).

The output is machine-assessed. A grade from this module always needs a human
to confirm it before it is relied on.
"""

from __future__ import annotations

import json
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import unquote, urldefrag, urljoin, urlsplit

from bs4 import BeautifulSoup

from ..fetch import FetchError, PoliteClient, RobotsDisallowed
from ..textnorm import fold
from ..vault import REPO_ROOT, Vault, utc_now
from .records import site_key

WORK_DIR = REPO_ROOT / "data" / "registry" / "work"
MAX_PAGES = 9  # per site, excluding robots.txt and plan-file checks
MAX_PLAN_FILES = 3
HTML_MAX_BYTES = 3 * 1024 * 1024

LINK_RULES: list[tuple[str, int, re.Pattern[str]]] = [
    (
        "floorplan",
        100,
        re.compile(
            r"kat\W*plan|katplan|kat\W*yerlesim|floor\W*plan|floorplan|floor\W*map|avm\W*harita|magaza\W*harita|"
            r"interaktif\W*harita|interactive\W*map|yerlesim\W*plan|vaziyet\W*plan|kroki|kat\W*rehber|katlar\b"
        ),
    ),
    ("map", 55, re.compile(r"\bharita\w*\b|\bmap\b|\bmaps\b|\bplan\b|\bplani\b")),
    (
        "directory",
        80,
        re.compile(
            r"magazalar|magaza\W*rehber|magaza\W*list|magaza\W*bul|\bmarkalar\b|\bstores?\b|\bshops?\b|\bbrands?\b|"
            r"dukkanlar|store\W*directory|\bmagaza\b"
        ),
    ),
    ("food", 40, re.compile(r"yeme\W*icme|restoran|\bkafe|\bcafe|food|dining|lezzet|gurme")),
    ("services", 30, re.compile(r"hizmet|servis|services|olanak|imkan|facilit|misafir")),
    ("contact", 20, re.compile(r"iletisim|contact|ulasim|nasil\W*gel|hakkimizda|hakkinda|\babout\b|kunye")),
]
LINK_EXCLUDE = re.compile(r"site\W*harita|sitemap|google\W*map|\.(jpg|jpeg|png|gif|webp|pdf|zip|mp4|doc|docx|xls|xlsx)$")

PLAN_WORDS = re.compile(r"kat\W*plan|katplan|floor\W*plan|floorplan|\bharita|\bkroki|yerlesim|\bkat\W*-?\d|\bfloor\W*-?\d|\bplan\b|\bmap\b")

# Signatures of indoor-map / wayfinding products and of script libraries that
# are typically used to build an interactive floor plan.
VENDOR_SIGNATURES = {
    "mallframe": "Mallframe (interactive mall map platform)",
    "webnav.poilabs": "Poilabs web navigation",
    "mappedin": "Mappedin",
    "mapsindoors": "MapsIndoors (MapsPeople)",
    "mapspeople": "MapsIndoors (MapsPeople)",
    "pointr": "Pointr",
    "visioglobe": "Visioglobe",
    "jibestream": "Jibestream (Inpixon)",
    "mapwize": "Mapwize",
    "3dwayfinder": "3D Wayfinder",
    "wayfinder": "wayfinding product",
    "mapplic": "Mapplic (interactive SVG map plugin)",
    "image-map-pro": "Image Map Pro",
    "imagemappro": "Image Map Pro",
    "imagemapster": "ImageMapster",
    "poilabs": "Poilabs",
    "navigine": "Navigine",
    "indoora": "Indoora",
    "situm": "Situm",
    "mapxus": "Mapxus",
    "proximi": "Proximi.io",
    "smplrspace": "Smplrspace",
    "cartogram": "Cartogram",
}
MAP_LIBRARIES = {
    "leaflet": "Leaflet",
    "openlayers": "OpenLayers",
    "ol.js": "OpenLayers",
    "maplibre": "MapLibre",
    "mapbox-gl": "Mapbox GL",
    "svg-pan-zoom": "svg-pan-zoom",
    "panzoom": "pan/zoom script",
    "raphael": "Raphaël (SVG)",
    "snap.svg": "Snap.svg",
    "d3.": "D3",
    "three.js": "three.js",
    "three.min": "three.js",
}

PARKED_SIGNS = re.compile(
    r"domain (is )?for sale|buy this domain|this domain may be for sale|satilik (alan adi|domain)|alan adi satilik|"
    r"hugedomains|sedoparking|parkingcrew|bodis\.com|afternic|dan\.com|domain parking|is parked|"
    r"bu alan adi|hosting hesab|account (has been )?suspended|default web site page|welcome to nginx|apache2 (ubuntu|debian) default|"
    r"web sitesi yapim asamasinda|yapim asamasinda|under construction|coming soon|cok yakinda"
)

# A page that asks the visitor to prove it is a browser ("Just a moment…",
# "Bir dakika lütfen…"). The site is declining automated clients; the survey
# takes that as a no and never tries to get past it.
CHALLENGE_TEXT = re.compile(
    r"just a moment|bir dakika lutfen|checking your browser|attention required|verify(ing)? you are (a )?human|"
    r"insan oldugunuzu dogrulay|ddos protection by|enable javascript and cookies to continue"
)
CHALLENGE_MARKUP = ("cf-chl", "challenge-platform", "/cdn-cgi/challenge", "__cf_chl", "captcha-delivery", "px-captcha")


def is_challenge_page(html: str) -> bool:
    lower = html.lower()
    if not any(mark in lower for mark in CHALLENGE_MARKUP) and len(html) > 40_000:
        return False
    soup = BeautifulSoup(html, "lxml")
    title = fold(soup.title.get_text(" ", strip=True)) if soup.title else ""
    for tag in soup(["script", "style", "noscript", "template"]):
        tag.extract()
    text = fold(soup.get_text(" ", strip=True))
    if len(text) > 1200:
        return False  # a real page that merely mentions one of the phrases
    return bool(CHALLENGE_TEXT.search(title) or CHALLENGE_TEXT.search(text)) or (
        len(text) < 200 and any(mark in lower for mark in CHALLENGE_MARKUP)
    )


FLOOR_LABEL = re.compile(
    r"(?<![a-z0-9])("
    r"-?\d\s*\.?\s*kat|kat\s*:?\s*-?\d|zemin kat|zemin|alt zemin|ust zemin|bodrum kat|bodrum|giris kat|"
    r"asma kat|mezanin|teras kat|cati kat|otopark\s*-?\d|p\d|b\d|"
    r"ground floor|lower ground|upper ground|basement|floor\s*:?\s*-?\d|-?\d(st|nd|rd|th) floor|level\s*-?\d"
    r")(?![a-z0-9])"
)
UNIT_NUMBER = re.compile(r"(magaza|dukkan|unit|shop)\s*(no|numarasi|number)\b|\bno\s*:\s*[a-z]{0,2}-?\d{1,4}\b")
STORE_PATH = re.compile(
    r"/(magaza|magazalar|store|stores|marka|markalar|brand|brands|shop|shops|dukkan|dukkanlar|magaza-detay|"
    r"store-detail|magazadetay|brand-detail)(/|-detay/|\?)[^/?#]"
)


@dataclass
class PageEvidence:
    url: str
    kind: str
    status: int
    sha256: str
    bytes: int
    text_chars: int
    title: str | None = None
    inline_svg: list[dict[str, int]] = field(default_factory=list)
    svg_files: list[str] = field(default_factory=list)
    image_map_areas: int = 0
    raster_plans: list[str] = field(default_factory=list)
    pdf_plans: list[str] = field(default_factory=list)
    vendors: list[str] = field(default_factory=list)
    map_libraries: list[str] = field(default_factory=list)
    store_links: int = 0
    floor_labels: list[str] = field(default_factory=list)
    floor_label_mentions: int = 0
    unit_number_mentions: int = 0
    embedded_data: list[str] = field(default_factory=list)
    js_shell: bool = False
    canvas: int = 0
    iframes: list[str] = field(default_factory=list)


def _same_site(url: str, base_host: str) -> bool:
    host = site_key(url)
    if not host:
        return False
    return host == base_host or host.endswith("." + base_host) or base_host.endswith("." + host)


_TLD_PARTS = {"com", "net", "org", "tr", "info", "biz", "co", "gov", "edu", "av", "web", "gen", "istanbul"}


def _host_label(host: str) -> str:
    """The distinctive part of a host: 'ozdilekparkistanbul.com.tr' -> 'ozdilekparkistanbul'."""
    parts = [p for p in host.split(".") if p not in _TLD_PARTS and p != "www"]
    return max(parts, key=len) if parts else ""


def _related_host(a: str, b: str) -> bool:
    """A mall that moved from name.com.tr to name.com, or renamed its domain around the same word."""
    la, lb = _host_label(a), _host_label(b)
    if not la or not lb:
        return False
    short, long_ = sorted((la, lb), key=len)
    return len(short) >= 6 and short in long_


FAILURE_REASONS = {
    "ProxyError": "host did not accept a connection (no DNS record, refused, or it blocks this network)",
    "SSLError": "TLS certificate problem",
    "ConnectionError": "connection reset by the host",
    "ConnectTimeout": "connection timed out",
    "ReadTimeout": "response timed out",
    "Timeout": "timed out",
    "TooManyRedirects": "redirect loop",
    "ChunkedEncodingError": "connection dropped mid-response",
}


def _failure_reason(text: str) -> str:
    if "certificate does not validate" in text:
        # Keep the specific finding ("… not valid for this host name").
        start = text.index("certificate does not validate")
        return "TLS " + text[start:].split(")")[0].split(": http")[0]
    if "host name does not resolve" in text:
        return "the host name does not resolve"
    if "name lookup failed" in text:
        return "the name lookup failed (the domain's name servers did not answer)"
    if "connection refused" in text:
        return "connection refused by the host"
    for name, reason in FAILURE_REASONS.items():
        if name in text:
            return reason
    return "request failed"


def _toggle_www(url: str) -> str | None:
    """The same address with or without the leading "www."."""
    parts = urlsplit(url)
    host = parts.netloc
    if not host or ":" in host:
        return None
    other = host[4:] if host.startswith("www.") else "www." + host
    if other.count(".") < 1:
        return None
    return parts._replace(netloc=other).geturl()


def _with_scheme_variants(candidates: list[dict[str, str]]) -> list[dict[str, str]]:
    """Each candidate as listed, then with the other scheme, then with and without "www.".

    Many listed addresses are old http:// ones, and several sites hold a
    certificate that is valid for only one of the two host names; the variants
    are tried only after the address as listed has failed.
    """
    out: list[dict[str, str]] = []
    seen: set[str] = set()

    def other_scheme(url: str) -> str | None:
        if url.startswith("http://"):
            return "https://" + url[7:]
        if url.startswith("https://"):
            return "http://" + url[8:]
        return None

    for cand in candidates:
        url = cand["url"]
        toggled = _toggle_www(url)
        variants = [
            (url, ""),
            (other_scheme(url), " (other scheme)"),
            (toggled, " (with/without www)"),
            (other_scheme(toggled) if toggled else None, " (with/without www, other scheme)"),
        ]
        for u, note in variants:
            if u and u.rstrip("/") not in seen:
                seen.add(u.rstrip("/"))
                out.append({**cand, "url": u, "source": cand["source"] + note})
    return out


def classify_link(href: str, text: str) -> tuple[str, int] | None:
    path = urlsplit(href).path + ("?" + urlsplit(href).query if urlsplit(href).query else "")
    raw = unquote(path).lower()
    if LINK_EXCLUDE.search(raw):
        return None
    haystack = fold(unquote(path)) + " | " + fold(text)
    if LINK_EXCLUDE.search(haystack):
        return None
    if STORE_PATH.search(raw) and len([p for p in urlsplit(href).path.split("/") if p]) >= 2:
        # A single store's page ("/magazalar/adidas"): worth one look to see
        # whether unit numbers and floors are published, no more. The store
        # word has to be followed by something: "/kategori/magazalar" is the
        # list itself, not one store.
        return "store_detail", 25
    for kind, score, pattern in LINK_RULES:
        if pattern.search(haystack):
            # A shallow path ("/magazalar") is a section page; a deep one is a detail page.
            depth = len([p for p in urlsplit(href).path.split("/") if p])
            return kind, score - min(depth, 4) * 3
    return None


def analyze_page(html: str, url: str, kind: str, status: int, sha256: str) -> PageEvidence:
    soup = BeautifulSoup(html, "lxml")
    lower = html.lower()
    title = soup.title.get_text(" ", strip=True)[:200] if soup.title else None
    for tag in soup(["script", "style", "noscript", "template"]):
        tag.extract()
    text = soup.get_text(" ", strip=True)
    folded = fold(text)
    ev = PageEvidence(url=url, kind=kind, status=status, sha256=sha256, bytes=len(html), text_chars=len(text), title=title)

    for svg in soup.find_all("svg"):
        shapes = svg.find_all(["path", "polygon", "rect", "polyline"])
        if len(shapes) >= 30:
            labelled = sum(
                1
                for s in shapes
                if s.get("id") or s.get("data-id") or s.get("data-name") or s.get("data-store") or s.get("data-title")
            )
            ev.inline_svg.append({"shapes": len(shapes), "with_ids": labelled, "texts": len(svg.find_all("text"))})

    def plan_like(*parts: str | None) -> bool:
        return bool(PLAN_WORDS.search(fold(" ".join(unquote(p) for p in parts if p))))

    for tag, attr in (("img", "src"), ("img", "data-src"), ("object", "data"), ("embed", "src"), ("a", "href"), ("source", "srcset")):
        for el in soup.find_all(tag):
            value = el.get(attr)
            if not value:
                continue
            target = urljoin(url, value.split(" ")[0])
            base = urlsplit(target).path.lower()
            desc = (el.get("alt"), el.get("title"), el.get_text(" ", strip=True) if tag == "a" else None, value)
            if base.endswith(".svg") and (plan_like(*desc) or kind in ("floorplan", "map")):
                if target not in ev.svg_files:
                    ev.svg_files.append(target)
            elif base.endswith((".jpg", ".jpeg", ".png", ".webp", ".gif")) and plan_like(*desc):
                if target not in ev.raster_plans:
                    ev.raster_plans.append(target)
            elif base.endswith(".pdf") and plan_like(*desc):
                if target not in ev.pdf_plans:
                    ev.pdf_plans.append(target)

    ev.image_map_areas = len([a for a in soup.find_all("area") if (a.get("shape") or "").lower() in ("poly", "polygon", "rect")])
    ev.canvas = len(soup.find_all("canvas"))
    ev.iframes = sorted({urljoin(url, f.get("src")) for f in soup.find_all("iframe") if f.get("src")})[:8]
    ev.vendors = sorted({label for sig, label in VENDOR_SIGNATURES.items() if sig in lower})
    ev.map_libraries = sorted({label for sig, label in MAP_LIBRARIES.items() if sig in lower})

    store_links = set()
    for a in soup.find_all("a", href=True):
        target = urljoin(url, a["href"])
        if STORE_PATH.search(fold(unquote(urlsplit(target).path)).replace(" ", "-") + "/x") or STORE_PATH.search(
            unquote(urlsplit(target).path).lower() + ("?" + urlsplit(target).query if urlsplit(target).query else "")
        ):
            store_links.add(urldefrag(target)[0])
    ev.store_links = len(store_links)

    labels = [m.group(1) for m in FLOOR_LABEL.finditer(folded)]
    ev.floor_label_mentions = len(labels)
    ev.floor_labels = [label for label, _ in Counter(re.sub(r"\s+", " ", l).strip() for l in labels).most_common(14)]
    ev.unit_number_mentions = len(UNIT_NUMBER.findall(folded))

    if "__next_data__" in lower:
        ev.embedded_data.append("Next.js data")
    if "window.__nuxt__" in lower or "__nuxt" in lower:
        ev.embedded_data.append("Nuxt data")
    if "application/ld+json" in lower:
        ev.embedded_data.append("JSON-LD")
    if re.search(r"ng-app|ng-version|data-reactroot|id=\"root\"|id=\"app\"|id=\"__next\"", lower):
        ev.embedded_data.append("client-side app root")
    ev.js_shell = len(text) < 600 and ("<script" in lower)
    return ev


def _plan_file_check(client: PoliteClient, url: str, mall_id: str) -> dict[str, Any]:
    """Fetch one SVG to count its shapes; the file itself is not retained."""
    try:
        result = client.request(
            url,
            source_id=f"probe/{mall_id}/plan-file",
            kind="web",
            store=False,
            terms_note="floor-plan file inspected for shape counts only; not retained",
        )
    except (RobotsDisallowed, FetchError) as exc:
        return {"url": url, "error": type(exc).__name__}
    info: dict[str, Any] = {"url": url, "status": result.status, "bytes": len(result.content), "sha256": result.sha256}
    if result.status == 200 and b"<svg" in result.content.lower():
        soup = BeautifulSoup(result.content, "lxml-xml")
        shapes = soup.find_all(["path", "polygon", "rect", "polyline"])
        info["shapes"] = len(shapes)
        info["with_ids"] = sum(1 for s in shapes if s.get("id"))
        info["texts"] = len(soup.find_all("text"))
    return info


DNS_OVER_HTTPS = "https://cloudflare-dns.com/dns-query"
DNS_RCODE = {0: "NOERROR", 2: "SERVFAIL", 3: "NXDOMAIN"}


def dns_status(client: PoliteClient, host: str) -> str:
    """Ask a public resolver whether a host name exists at all.

    "NXDOMAIN" is an answer about the name itself: it is gone for everybody,
    not only from this network. Anything else ("SERVFAIL", a failed lookup)
    proves nothing and is treated as "did not answer".
    """
    try:
        result = client.request(
            f"{DNS_OVER_HTTPS}?name={host}&type=A",
            source_id=f"dns/{host}",
            kind="api",
            headers={"accept": "application/dns-json"},
            store=False,
            min_interval_s=0.3,
            terms_note="public DNS-over-HTTPS lookup: does this host name exist?",
        )
        answer = json.loads(result.content)
    except (FetchError, ValueError):
        return "lookup failed"
    code = DNS_RCODE.get(answer.get("Status"), f"RCODE {answer.get('Status')}")
    if code == "NOERROR" and not answer.get("Answer"):
        return "NOERROR, no address record"
    return code


def add_dns_status(client: PoliteClient, result: dict[str, Any]) -> None:
    """For a site that could not be reached, record whether its host names exist."""
    hosts = sorted({urlsplit(a["url"]).netloc for a in result.get("attempts", []) if a.get("outcome") == "unreachable"})
    if result.get("website") or not hosts:
        return
    result["dns"] = {host: dns_status(client, host) for host in hosts}
    for attempt in result["attempts"]:
        if attempt.get("outcome") == "unreachable" and result["dns"].get(urlsplit(attempt["url"]).netloc) == "NXDOMAIN":
            attempt["reason"] = "the host name has no DNS record (NXDOMAIN): the address no longer exists"


def probe_site(client: PoliteClient, mall_id: str, candidates: list[dict[str, str]]) -> dict[str, Any]:
    out: dict[str, Any] = {"mall_id": mall_id, "probed_at": utc_now(), "attempts": [], "pages": [], "plan_files": []}
    home = None
    for cand in _with_scheme_variants(candidates):
        attempt: dict[str, Any] = {"url": cand["url"], "source": cand["source"]}
        try:
            result = client.request(cand["url"], source_id=f"probe/{mall_id}/home", kind="web")
        except RobotsDisallowed as exc:
            # "unreachable" means robots.txt itself could not be fetched (the
            # host refused or reset the connection): the site is down or does
            # not answer from here, which is different from a site that asks
            # robots to stay out.
            attempt["outcome"] = "unreachable" if "(unreachable)" in str(exc) else "robots_disallowed"
            attempt["detail"] = str(exc)[:200]
            _, robots_info = client.robots(cand["url"])
            if robots_info.get("error"):
                attempt["reason"] = _failure_reason(f"{robots_info['error']} ({robots_info.get('error_detail', '')})")
            elif attempt["outcome"] == "unreachable":
                attempt["reason"] = f"robots.txt answered HTTP {robots_info.get('http_status')}"
            out["attempts"].append(attempt)
            continue
        except FetchError as exc:
            attempt["outcome"] = "unreachable"
            attempt["detail"] = str(exc)[:200]
            attempt["reason"] = _failure_reason(str(exc))
            out["attempts"].append(attempt)
            continue
        attempt["status"] = result.status
        attempt["final_url"] = result.final_url
        final_host = site_key(result.final_url)
        ctype = (result.content_type or "").lower()
        if result.status >= 400:
            attempt["outcome"] = f"http_{result.status}"
        elif "html" not in ctype and b"<html" not in result.content[:2000].lower():
            attempt["outcome"] = "not_html"
        else:
            text = result.text
            folded_head = fold(BeautifulSoup(text, "lxml").get_text(" ", strip=True)[:3000])
            if final_host and not _same_site(result.final_url, cand["host"]) and not _related_host(final_host, cand["host"]):
                attempt["outcome"] = "redirects_to_unrelated_host"
                attempt["other_host"] = final_host
            elif is_challenge_page(text):
                attempt["outcome"] = "bot_challenge"
                out["challenge"] = True
            elif PARKED_SIGNS.search(folded_head) and len(folded_head) < 1500:
                attempt["outcome"] = "parked_or_placeholder"
            else:
                attempt["outcome"] = "ok"
                home = (result, text, final_host or cand["host"])
        out["attempts"].append(attempt)
        if home:
            out["website"] = result.final_url
            out["website_source"] = cand["source"]
            break
    if not home:
        out["website"] = None
        add_dns_status(client, out)
        return out

    result, text, host = home
    home_ev = analyze_page(text, result.final_url, "home", result.status, result.sha256)
    out["pages"].append(home_ev.__dict__)

    # Rank internal links by how likely they lead to a plan or a directory.
    soup = BeautifulSoup(text, "lxml")
    ranked: dict[str, tuple[int, str]] = {}
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        if href.startswith(("mailto:", "tel:", "javascript:", "#")):
            continue
        target = urldefrag(urljoin(result.final_url, href))[0]
        if not target.startswith(("http://", "https://")) or not _same_site(target, host):
            continue
        if target.rstrip("/") == result.final_url.rstrip("/"):
            continue
        hit = classify_link(target, a.get_text(" ", strip=True) + " " + (a.get("title") or ""))
        if not hit:
            continue
        kind, score = hit
        if target not in ranked or ranked[target][0] < score:
            ranked[target] = (score, kind)
    ordered = sorted(ranked.items(), key=lambda kv: -kv[1][0])
    # Keep variety: floor plans first, a few pages per kind.
    per_kind: Counter[str] = Counter()
    limits = {"floorplan": 3, "map": 2, "directory": 2, "food": 1, "services": 1, "contact": 1, "store_detail": 1}
    queue: list[tuple[str, str]] = []
    for target, (_, kind) in ordered:
        if per_kind[kind] >= limits.get(kind, 1):
            continue
        per_kind[kind] += 1
        queue.append((target, kind))
    out["links_found"] = {kind: sum(1 for _, (_, k) in ranked.items() if k == kind) for kind in {k for _, (_, k) in ranked.items()}}

    fetched = 1
    second_level: list[tuple[str, str]] = []
    seen = {result.final_url}
    while queue and fetched < MAX_PAGES:
        target, kind = queue.pop(0)
        if target in seen:
            continue
        seen.add(target)
        try:
            page = client.request(target, source_id=f"probe/{mall_id}/{kind}", kind="web")
        except RobotsDisallowed:
            out.setdefault("robots_blocked", []).append(target)
            continue
        except FetchError:
            out.setdefault("fetch_errors", []).append(target)
            continue
        fetched += 1
        if page.status != 200:
            out.setdefault("fetch_errors", []).append(f"{target} (HTTP {page.status})")
            continue
        ev = analyze_page(page.text, page.final_url, kind, page.status, page.sha256)
        out["pages"].append(ev.__dict__)
        # From a directory or plan page, follow per-floor links one level down.
        if kind in ("floorplan", "map") and len(second_level) < 3:
            # Per-floor navigation on a plan page ("Zemin Kat", "1. Kat" …).
            sub = BeautifulSoup(page.text, "lxml")
            for a in sub.find_all("a", href=True):
                t = urldefrag(urljoin(page.final_url, a["href"]))[0]
                if t in seen or not _same_site(t, host):
                    continue
                label = fold(a.get_text(" ", strip=True))
                raw_path = unquote(urlsplit(t).path).lower()
                if 0 < len(label) <= 30 and FLOOR_LABEL.search(label) and not LINK_EXCLUDE.search(raw_path) \
                        and not STORE_PATH.search(raw_path + "/x"):
                    second_level.append((t, "floorplan"))
                    if len(second_level) >= 3:
                        break
        if not queue and second_level:
            queue, second_level = second_level[:2], []

    svg_urls: list[str] = []
    for page in out["pages"]:
        for u in page["svg_files"]:
            if u not in svg_urls and _same_site(u, host):
                svg_urls.append(u)
    for u in svg_urls[:MAX_PLAN_FILES]:
        out["plan_files"].append(_plan_file_check(client, u, mall_id))
    return out


def read_less_than_before(new: dict[str, Any], old: dict[str, Any] | None) -> str | None:
    """Why a revisit read less than the earlier visit did — or None if it did not.

    A site that answered before may, on another day, not answer, answer with
    an anti-bot challenge, or fail on one of its pages. None of that is news
    about what the site publishes, so the earlier observation is kept (with
    its own date) and the revisit is recorded beside it.
    """
    if not old or not old.get("website"):
        return None
    if not new.get("website"):
        return "answered with an anti-bot challenge page" if new.get("challenge") else "did not answer"
    read_before = {p["url"] for p in old.get("pages", [])}
    failed = [u for u in new.get("fetch_errors", []) if u.split(" (HTTP")[0] in read_before]
    if failed:
        return f"{len(failed)} page(s) that were read on the earlier visit failed to load"
    return None


def keep_earlier(new: dict[str, Any], old: dict[str, Any], why: str) -> dict[str, Any]:
    return {
        **{k: v for k, v in old.items() if k != "recheck"},
        "recheck": {
            "probed_at": new["probed_at"],
            "outcome": f"{why}; the earlier observation is kept",
            "attempts": new.get("attempts", []),
        },
    }


def run(
    limit: int | None = None,
    only: list[str] | None = None,
    workers: int = 6,
    retry_failed: bool = False,
) -> dict[str, Any]:
    entities = json.loads((WORK_DIR / "entities.json").read_text(encoding="utf-8"))["entities"]
    todo = [e for e in entities if e["website_candidates"]]
    out_path = WORK_DIR / "probe_results.json"
    existing: dict[str, Any] = {}
    if out_path.exists():
        existing = {r["mall_id"]: r for r in json.loads(out_path.read_text(encoding="utf-8"))["results"]}
    if only:
        todo = [e for e in todo if e["mall_id"] in only]
    if retry_failed:
        # Second, slower pass over sites that did not answer: a burst of
        # parallel connections can itself cause resets.
        todo = [e for e in todo if not existing.get(e["mall_id"], {}).get("website")]
    if limit:
        todo = todo[:limit]
    client = PoliteClient(vault=Vault(), max_bytes=HTML_MAX_BYTES, timeout_s=25)
    results: dict[str, Any] = dict(existing)

    def work(entity: dict[str, Any]) -> dict[str, Any]:
        try:
            return probe_site(client, entity["mall_id"], entity["website_candidates"])
        except Exception as exc:  # one broken site must not stop the survey
            return {"mall_id": entity["mall_id"], "probed_at": utc_now(), "error": f"{type(exc).__name__}: {exc}"[:300],
                    "attempts": [], "pages": [], "plan_files": [], "website": None}

    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = {pool.submit(work, e): e["mall_id"] for e in todo}
        for n, future in enumerate(as_completed(futures), 1):
            res = future.result()
            old = existing.get(res["mall_id"])
            why = read_less_than_before(res, old)
            if why and old:
                res = keep_earlier(res, old, why)
            results[res["mall_id"]] = res
            if n % 10 == 0 or n == len(futures):
                out_path.write_text(
                    json.dumps({"updated_at": utc_now(), "results": sorted(results.values(), key=lambda r: r["mall_id"])},
                               ensure_ascii=False, indent=1) + "\n",
                    encoding="utf-8",
                )
                print(f"probed {n}/{len(futures)}", flush=True)
    return {"probed": len(todo), "with_working_site": sum(1 for r in results.values() if r.get("website"))}


def refresh_dns() -> dict[str, Any]:
    """Add the DNS answer to every stored result that has none. Contacts no mall site."""
    out_path = WORK_DIR / "probe_results.json"
    payload = json.loads(out_path.read_text(encoding="utf-8"))
    client = PoliteClient(vault=Vault(), timeout_s=20)
    counts: Counter[str] = Counter()
    for result in payload["results"]:
        if not result.get("website") and "dns" not in result:
            add_dns_status(client, result)
        for status in (result.get("dns") or {}).values():
            counts[status] += 1
    payload["updated_at"] = utc_now()
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return dict(counts)


if __name__ == "__main__":
    import sys

    args = sys.argv[1:]
    if args == ["--dns"]:
        print(json.dumps(refresh_dns(), ensure_ascii=False, indent=1))
        sys.exit(0)
    only = [a for a in args if not a.startswith("--")] or None
    retry = "--retry-failed" in args
    print(json.dumps(run(only=only, retry_failed=retry, workers=3 if retry else 6), ensure_ascii=False, indent=1))
