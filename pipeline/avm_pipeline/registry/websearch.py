"""Registry step 3b — official websites and status leads found by web search.

For malls whose listed web addresses were missing or did not answer, the
current official website was looked up with a web search engine
(2026-11-17, search-engine results only; the sites themselves were not
fetched during the search). This module turns the raw search notes into a
reviewed, committed file that the registry build reads.

Rules applied here:

* a URL is only a *candidate*: the prober still has to reach it and the
  matcher still sees the mall's name on it before it counts;
* a status note taken from news results is a **lead**, never a fact. Each lead
  keeps the URL it came from and is shown as unverified;
* notes that rest on a proprietary map listing or on anonymous forum posts are
  discarded, not stored;
* nothing a search agent said "from memory" is kept.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

from ..vault import REPO_ROOT

WORK_DIR = REPO_ROOT / "data" / "registry" / "work"
OUT_PATH = WORK_DIR / "website_search.json"

# Leads reviewed at the desk on 2026-11-17: (kind, one-line summary). The URL
# stays the one recorded with the search note. Kinds: closed, may_be_closed,
# renamed (this entry carries the old name), rebranded (this entry carries the
# current name), sold, converted, not_a_mall, location, specialty.
REVIEWED_LEADS: dict[str, tuple[str, str]] = {
    "prestige-mall-basaksehir": ("closed", "News reports (28 Aug 2025) say the mall closed in August 2025."),
    "profilo-sisli": ("closed", "News reports say the property passed to İş GYO and is being redeveloped."),
    "colony-outlet": ("closed", "A trade-press article (c. 2008-09) reports that Colony Outlet closed."),
    "sapphire-kagithane": ("converted", "News reports say the shopping section closed and was converted to offices."),
    "novada-atasehir": ("sold", "A newspaper column reports the mall was bought by a university; current use unconfirmed."),
    "demiroren-istiklal-beyoglu": ("renamed", "News reports say the mall changed hands and was renamed 'İstiklal AVM'."),
    "kozyatagi-carrefour-atasehir": ("renamed", "News reports say the hypermarket closed and the mall was taken over and rebranded as City's İstanbul."),
    "citys-istanbul-atasehir": ("rebranded", "News reports describe it as the rebranded Kozyatağı / İçerenköy CarrefourSA mall."),
    "carrefour-haramidere-esenyurt": ("may_be_closed", "An undated property-news item says demolition for a residential project was planned."),
    "town-center-bakirkoy": ("may_be_closed", "An undated news article says tenants left and the building was offered to a single tenant."),
    "oasis-cadde-bagcilar": ("rebranded", "Search results say it was formerly Oasis Designer Outlet."),
    "terminal-kadikoy-kadikoy": ("rebranded", "The official site brands it 'QNB Terminal Kadıköy' and says it opened on 1 May 2025."),
    "m1-meydan-merter": ("sold", "A newspaper reports Metro Group sold the mall; its current name is not confirmed."),
    "merter-platform-residance-gungoren": ("converted", "Trade press reports the owner is preparing to convert it into an outlet."),
    "akvaryum-bayrampasa": ("specialty", "Its own site says it has operated as a furniture market since 2017."),
    "bauhaus": ("not_a_mall", "Search shows only the Bauhaus DIY retail chain's national site, not a mall."),
    "beyaz-city": ("location", "Property news places it in Beylikdüzü."),
    "selenium-twins": ("location", "A property listing places it in Beşiktaş (Fulya / Dikilitaş)."),
    "brand-istanbul-park-beylikduzu": ("not_a_mall", "Property news describes 'Brand İstanbul' as a housing project with commercial units."),
}
POSSIBLY_SAME = [
    ("citys-istanbul-atasehir", "kozyatagi-carrefour-atasehir",
     "News results describe City's İstanbul as the rebranded Kozyatağı Carrefour mall; not confirmed against either official site."),
]
DISCARD_NOTE_IF_URL_CONTAINS = ("yandex.", "eksisozluk.", "google.", "maps.")


def ingest(result_dir: Path) -> dict[str, Any]:
    entities = {e["mall_id"]: e for e in json.loads((WORK_DIR / "entities.json").read_text(encoding="utf-8"))["entities"]}
    results: list[dict[str, Any]] = []
    discarded = 0
    for path in sorted(result_dir.glob("result_*.json")):
        for row in json.loads(path.read_text(encoding="utf-8")):
            entity = entities.get(row["mall_id"])
            if entity is None:
                continue
            note, note_url = row.get("status_note"), row.get("status_note_url")
            if note_url and any(bad in note_url for bad in DISCARD_NOTE_IF_URL_CONTAINS):
                note, note_url = None, None
                discarded += 1
            evidence = row.get("evidence") or ""
            lead = REVIEWED_LEADS.get(row["mall_id"])
            results.append({
                "mall_id_at_search": row["mall_id"],
                "source_refs": entity["_records"],
                "url": row.get("url"),
                "kind": row.get("kind"),
                "evidence": evidence[:300],
                "query": (row.get("query") or "")[:300],
                "confidence": row.get("confidence"),
                "fully_searched": "NOT SEARCHED" not in evidence.upper(),
                "status_note": note,
                "status_note_url": note_url,
                "lead": {"kind": lead[0], "summary": lead[1]} if lead and note_url else None,
            })
    payload = {
        "searched_on": "2026-11-17",
        "method": "Web search engine results, read by search agents; mall websites were not fetched during the search.",
        "caveats": [
            "The search budget ran out before every mall had a second query; rows with fully_searched=false or "
            "confidence 'low' on a null URL should be searched again.",
            "Status notes are leads from news results and are unverified.",
            f"{discarded} note(s) resting on a proprietary map listing or an anonymous forum were discarded.",
        ],
        "possibly_same": [{"a": a, "b": b, "why": why} for a, b, why in POSSIBLY_SAME],
        "results": results,
    }
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return {
        "rows": len(results),
        "with_url": sum(1 for r in results if r["url"]),
        "with_lead": sum(1 for r in results if r["lead"]),
        "not_fully_searched": sum(1 for r in results if not r["fully_searched"]),
    }


if __name__ == "__main__":
    print(json.dumps(ingest(Path(sys.argv[1])), indent=1))
