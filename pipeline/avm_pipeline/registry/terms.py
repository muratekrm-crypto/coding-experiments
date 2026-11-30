"""Registry step 3d — find and read each site's terms of use.

The brief: "Before collecting from any website, check robots.txt and the terms
of use". robots.txt is checked by the client on every request; this module
does the other half for the sites whose floor plans or directories might be
used later.

For each site it

1. reads the home page (robots.txt respected, same polite client),
2. finds links that look like terms of use, legal notice, copyright or
   privacy pages,
3. reads at most ``MAX_PAGES`` of them, and
4. pulls out the sentences that speak about automated access, about copying
   or reuse, and about whom to ask for permission.

What it produces is a reading aid, **not a legal opinion**. The sentences are
quoted so that a person can check them; the summary flags are set by keyword
rules and say so. A site with no terms page is recorded as such — the absence
of a terms page is not permission: a floor plan is protected by copyright
(FSEK) whether or not the site says so.
"""

from __future__ import annotations

import json
import re
import sys
from typing import Any
from urllib.parse import urldefrag, urljoin, urlsplit

from bs4 import BeautifulSoup

from ..fetch import FetchError, PoliteClient, RobotsDisallowed
from ..textnorm import fold
from ..vault import REPO_ROOT, Vault, utc_now
from .records import site_key

WORK_DIR = REPO_ROOT / "data" / "registry" / "work"
OUT_PATH = WORK_DIR / "terms_review.json"
MAX_PAGES = 3
QUOTE_MAX = 320

READ_BY = "the AI agent that compiled this registry (keyword rules plus its own reading); not a legal review"

TERMS_WORDS = re.compile(
    r"kullanim\W*(kosul|sart)|site\W*kullanim|kullanici\W*sozlesme|yasal\W*(uyari|bilgi|not|sart)|"
    r"hukuki\W*(uyari|bilgi)|\bterms\b|conditions|disclaimer|sartlar\W*ve\W*kosullar|legal\W*notice"
)
COPYRIGHT_WORDS = re.compile(r"telif|copyright|fikri\W*mulkiyet")
PRIVACY_WORDS = re.compile(
    r"gizlilik|privacy|kvkk|kisisel\W*veri|personal\W*data|aydinlatma|cerez|cookie|data\W*subject|veri\W*sahibi|"
    r"acik\W*riza|explicit\W*consent|commercial\W*message|ticari\W*ileti"
)
PRIORITY = {"terms": 3, "copyright": 3, "privacy": 1}
LINK_SKIP = re.compile(r"\.(pdf|jpg|jpeg|png|gif|webp|zip|doc|docx)$")


def link_kind(text: str, path: str) -> str | None:
    """What a link leads to, judged by its text first and by its address second.

    A site that keeps its KVKK and cookie notices under ``/legal/`` has not
    published terms of use: "Privacy Notice" is a privacy page wherever it
    lives.
    """
    for haystack in (fold(text), fold(path.replace("/", " ").replace("-", " ").replace("_", " "))):
        if TERMS_WORDS.search(haystack):
            return "terms"
        if COPYRIGHT_WORDS.search(haystack):
            return "copyright"
        if PRIVACY_WORDS.search(haystack):
            return "privacy"
    if re.search(r"\blegal\b|\bhukuki\b|\byasal\b", fold(path.replace("/", " ").replace("-", " "))):
        return "terms"
    return None


# What the site says about software visiting it. Deliberately not the bare
# word "otomatik" / "automated": every KVKK notice has a sentence about
# personal data "analysed by automated systems", which is about something else.
AUTOMATED_ACCESS = re.compile(
    r"\brobot|\bbot\b|\bbotlar|spider|crawler|orumcek|scrap|kazima|veri madencilig|data mining|harvest|"
    r"otomatik (arac|yazilim|program|erisim|sorgu)|automated (access|tool|quer|script|means to access)"
)
# What it says about copying or reusing its content.
REUSE = re.compile(
    r"kopyalanamaz|cogaltilamaz|dagitilamaz|yayinlanamaz|yayimlanamaz|alintilanamaz|degistirilemez|kopyalanmasi|"
    r"cogaltilmasi|ticari olmayan amac|yeniden yayin|yeniden yayim|izinsiz (olarak )?(kopya|cogalt|yayin|yayim|dagit|alinti|kullanilamaz)|"
    r"izin alinmaksizin|izin alinmadan|izni? olmaksizin|izni? olmadan|yazili izi?n|yazili onay|telif hak|fikri (ve sinai )?mulkiyet|"
    r"fikri hak|(tum|her) hak(lari|ki) sakli|all rights reserved|reproduc|redistribut|(may|must|shall|can) ?not (be )?(copy|copied)|"
    r"without (the )?(prior |express )?(written )?(permission|consent)"
)
# In a privacy notice the same words usually concern personal data ("not
# shared without your consent"); they count there only next to a word for
# the site's content.
CONTENT_WORDS = re.compile(
    r"icerik|gorsel|metin|fotograf|logo|marka|tasarim|web sitesi|internet sitesi|site icerig|content|image|"
    r"\btext\b|material|trademark|kat plan|floor plan"
)

CLAUSES: dict[str, re.Pattern[str]] = {
    "automated_access": AUTOMATED_ACCESS,
    "reuse": REUSE,
    # where it says to ask
    "permission_contact": re.compile(r"yazili izi?n|yazili onay|izin (icin|almak)|written (permission|consent)"),
}

FORBIDS_AUTOMATION = re.compile(
    r"(yasak|izin verilme|kullanilamaz|edilemez|yapilamaz|prohibit|not permitted|may not|must not|shall not|forbidden)"
)
RESTRICTS_REUSE = re.compile(
    r"kopyalanamaz|cogaltilamaz|dagitilamaz|yayinlanamaz|yayimlanamaz|alintilanamaz|degistirilemez|kullanilamaz|izinsiz|"
    r"ticari olmayan amac|"
    r"izin alinmaksizin|izin alinmadan|izni? olmaksizin|izni? olmadan|yazili izi?n|yazili onay|yasak|prohibit|"
    r"(may|must|shall|can) ?not|without (the )?(prior |express )?(written )?(permission|consent)"
)
ALL_RIGHTS_RESERVED = re.compile(r"(tum|her) hak(lari|ki) sakli|all rights reserved")
MIN_PAGE_TEXT = 300  # shorter than this is an empty or "not found" page, not a notice


def find_terms_links(html: str, base_url: str) -> list[dict[str, Any]]:
    """Same-site links that look like terms, legal, copyright or privacy pages, best first."""
    soup = BeautifulSoup(html, "lxml")
    host = site_key(base_url)
    found: dict[str, dict[str, Any]] = {}
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        if href.startswith(("mailto:", "tel:", "javascript:", "#")):
            continue
        target = urldefrag(urljoin(base_url, href))[0]
        if not target.startswith(("http://", "https://")):
            continue
        target_host = site_key(target)
        if not target_host or not (target_host == host or target_host.endswith("." + host) or host.endswith("." + target_host)):
            continue
        path = urlsplit(target).path
        if LINK_SKIP.search(path.lower()):
            continue
        if target.rstrip("/") == urldefrag(base_url)[0].rstrip("/"):
            continue  # a cookie-banner link back to the page itself
        text = a.get_text(" ", strip=True)
        kind = link_kind(text, path)
        if kind is None:
            continue
        best = found.get(target)
        if best is None or best["priority"] < PRIORITY[kind]:
            found[target] = {"url": target, "kind": kind, "priority": PRIORITY[kind], "link_text": text[:80]}
    return sorted(found.values(), key=lambda link: (-link["priority"], len(link["url"])))


def page_text(html: str) -> str:
    soup = BeautifulSoup(html, "lxml")
    for tag in soup(["script", "style", "noscript", "template", "nav", "header"]):
        tag.extract()
    return re.sub(r"[ \t\r\f\v]+", " ", soup.get_text("\n", strip=True))


def sentences(text: str) -> list[str]:
    out = []
    for block in text.split("\n"):
        for part in re.split(r"(?<=[.!?;])\s+", block):
            part = part.strip()
            if 25 <= len(part):
                out.append(part)
    return out


def extract_clauses(text: str, limit: int = 4, kind: str = "terms") -> dict[str, list[str]]:
    """Sentences that speak about automated access, reuse and permission, quoted as written.

    ``kind`` is the kind of page the text comes from. On a privacy notice a
    sentence about reuse or permission is kept only if it also names the
    site's content — otherwise it is about personal data.
    """
    found: dict[str, list[str]] = {name: [] for name in CLAUSES}
    for sentence in sentences(text):
        folded = fold(sentence)
        for name, pattern in CLAUSES.items():
            if not pattern.search(folded) or len(found[name]) >= limit:
                continue
            about_content = bool(CONTENT_WORDS.search(folded)) or bool(ALL_RIGHTS_RESERVED.search(folded))
            if kind == "privacy" and name != "automated_access" and not about_content:
                continue
            quote = sentence if len(sentence) <= QUOTE_MAX else sentence[: QUOTE_MAX - 1].rstrip() + "…"
            if quote not in found[name]:
                found[name].append(quote)
    return found


def summarise(pages: list[dict[str, Any]]) -> dict[str, Any]:
    """Keyword-rule flags over the quoted sentences. ``None`` means the pages do not say."""
    if not pages:
        return {"terms_page_found": False, "mentions_automated_access": None, "forbids_automated_access": None,
                "restricts_copying_or_reuse": None, "all_rights_reserved_notice": None}
    automated = [fold(q) for p in pages for q in p["clauses"].get("automated_access", [])]
    reuse = [fold(q) for p in pages for q in p["clauses"].get("reuse", [])]
    return {
        "terms_page_found": any(p["kind"] in ("terms", "copyright") for p in pages),
        "mentions_automated_access": bool(automated),
        "forbids_automated_access": True if any(FORBIDS_AUTOMATION.search(q) for q in automated) else None,
        "restricts_copying_or_reuse": True if any(RESTRICTS_REUSE.search(q) for q in reuse) else None,
        "all_rights_reserved_notice": any(ALL_RIGHTS_RESERVED.search(q) for q in reuse),
    }


def _analyse(key: str, site: str, home_html: str, page_sources: list[tuple[dict[str, Any], str]]) -> dict[str, Any]:
    """Everything that is derived from the pages' text — shared by the live run and by re-analysis."""
    home_clauses = extract_clauses(page_text(home_html), limit=2, kind="home")
    pages = []
    unreadable = []
    for meta, html in page_sources:
        text = page_text(html)
        if len(text) < MIN_PAGE_TEXT or urlsplit(meta["url"]).path.rstrip("/").endswith("/404"):
            unreadable.append(f"{meta['requested_url']} (empty or not-found page)")
            continue
        pages.append({
            "url": meta["url"],
            "kind": meta["kind"],
            "link_text": meta["link_text"],
            "sha256": meta["sha256"],
            "text_chars": len(text),
            "clauses": extract_clauses(text, kind=meta["kind"]),
        })
    out: dict[str, Any] = {"pages": pages}
    if unreadable:
        out["unreadable"] = unreadable
    if any(home_clauses.values()):
        out["home_page_notice"] = {k: v for k, v in home_clauses.items() if v}
    out["summary"] = summarise(pages + ([{"kind": "home", "clauses": home_clauses}] if any(home_clauses.values()) else []))
    out["summary"]["terms_page_found"] = any(p["kind"] in ("terms", "copyright") for p in pages)
    return out


def review_site(client: PoliteClient, key: str, home_url: str) -> dict[str, Any]:
    out: dict[str, Any] = {"key": key, "site": home_url, "checked_at": utc_now(), "read_by": READ_BY, "pages": []}
    try:
        home = client.request(home_url, source_id=f"terms/{key}/home", kind="web",
                              terms_note="home page read to locate the terms of use")
    except RobotsDisallowed as exc:
        out["outcome"] = "robots_disallowed" if "(unreachable)" not in str(exc) else "unreachable"
        return out
    except FetchError as exc:
        out["outcome"] = "unreachable"
        out["detail"] = str(exc)[:160]
        return out
    if home.status != 200:
        out["outcome"] = f"http_{home.status}"
        return out
    out["site"] = home.final_url
    out["home_sha256"] = home.sha256
    links = find_terms_links(home.text, home.final_url)
    out["links_found"] = [{"url": link["url"], "kind": link["kind"], "link_text": link["link_text"]} for link in links[:8]]
    sources: list[tuple[dict[str, Any], str]] = []
    for link in links[:MAX_PAGES]:
        try:
            page = client.request(link["url"], source_id=f"terms/{key}/{link['kind']}", kind="web",
                                  terms_note="terms / legal page read; text kept in the private vault only")
        except RobotsDisallowed:
            out.setdefault("robots_blocked", []).append(link["url"])
            continue
        except FetchError:
            out.setdefault("fetch_errors", []).append(link["url"])
            continue
        if page.status != 200:
            out.setdefault("fetch_errors", []).append(f"{link['url']} (HTTP {page.status})")
            continue
        sources.append(({"url": page.final_url, "requested_url": link["url"], "kind": link["kind"],
                         "link_text": link["link_text"], "sha256": page.sha256}, page.text))
    out.update(_analyse(key, out["site"], home.text, sources))
    out["outcome"] = "read" if out["pages"] else ("no_terms_page_linked_from_home" if not links else "terms_pages_not_readable")
    return out


def _decode(content: bytes) -> str:
    for encoding in ("utf-8", "cp1254", "latin-1"):
        try:
            return content.decode(encoding)
        except UnicodeDecodeError:
            continue
    return content.decode("utf-8", errors="replace")


def reanalyse() -> dict[str, Any]:
    """Apply the current rules to the pages already in the vault. No network."""
    vault = Vault()
    payload = json.loads(OUT_PATH.read_text(encoding="utf-8"))
    redone = skipped = 0
    for site in payload["sites"]:
        home_sha = site.get("home_sha256") or (vault.latest(f"terms/{site['key']}/home") or {}).get("sha256")
        if site["outcome"] in ("unreachable", "robots_disallowed") or site["outcome"].startswith("http_") or not home_sha:
            continue
        if not vault.has(home_sha):
            skipped += 1
            continue
        home_html = _decode(vault.get(home_sha))
        links = find_terms_links(home_html, site["site"])
        site["home_sha256"] = home_sha
        site["links_found"] = [{"url": link["url"], "kind": link["kind"], "link_text": link["link_text"]} for link in links[:8]]
        kind_of = {link["url"]: link for link in links}
        sources = []
        for page in site.get("pages", []):
            if not vault.has(page["sha256"]):
                continue
            link = kind_of.get(page["url"]) or next(
                (l for l in links if l["link_text"] == page.get("link_text")), None)
            meta = {"url": page["url"], "requested_url": page["url"], "kind": link["kind"] if link else page["kind"],
                    "link_text": page.get("link_text", ""), "sha256": page["sha256"]}
            sources.append((meta, _decode(vault.get(page["sha256"]))))
        for stale in ("pages", "home_page_notice", "summary", "unreadable"):
            site.pop(stale, None)
        site.update(_analyse(site["key"], site["site"], home_html, sources))
        site["outcome"] = "read" if site["pages"] else ("no_terms_page_linked_from_home" if not links else "terms_pages_not_readable")
        redone += 1
    payload["updated_at"] = utc_now()
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return {"sites": len(payload["sites"]), "reanalysed": redone, "pages_missing_from_vault": skipped}


def default_targets() -> list[tuple[str, str]]:
    """Sites whose published plan or directory might be used: every mall graded B or C."""
    registry = json.loads((REPO_ROOT / "data" / "registry" / "istanbul_malls.json").read_text(encoding="utf-8"))
    return [(m["mall_id"], m["website"]) for m in registry["malls"] if m["data_grade"] in ("A", "B", "C") and m.get("website")]


def run(targets: list[tuple[str, str]] | None = None) -> dict[str, Any]:
    targets = targets if targets is not None else default_targets()
    existing: dict[str, Any] = {}
    if OUT_PATH.exists():
        existing = {r["key"]: r for r in json.loads(OUT_PATH.read_text(encoding="utf-8"))["sites"]}
    client = PoliteClient(vault=Vault(), max_bytes=3 * 1024 * 1024, timeout_s=25)
    for key, url in targets:
        existing[key] = review_site(client, key, url)
        print(f"{key}: {existing[key]['outcome']}", flush=True)
    payload = {
        "updated_at": utc_now(),
        "what_this_is": (
            "A reading aid, not a legal opinion. For each site: the terms/legal/privacy pages linked from its home "
            "page, and the sentences in them about automated access, copying or reuse, quoted as written. Flags are "
            "set by keyword rules. A missing terms page is not permission: floor plans are protected by copyright "
            "whether or not a site says so."
        ),
        "read_by": READ_BY,
        "sites": sorted(existing.values(), key=lambda r: r["key"]),
    }
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return {"sites": len(existing), "outcomes": {o: sum(1 for r in existing.values() if r["outcome"] == o)
                                                 for o in sorted({r["outcome"] for r in existing.values()})}}


if __name__ == "__main__":
    args = sys.argv[1:]
    if args == ["--reanalyse"]:
        print(json.dumps(reanalyse(), ensure_ascii=False, indent=1))
        sys.exit(0)
    chosen = None
    if args:
        chosen = [tuple(a.split("=", 1)) for a in args]  # key=https://site/
    print(json.dumps(run(chosen), ensure_ascii=False, indent=1))
