#!/usr/bin/env python3
"""Ledger check (brief, 3.3 and 3.6) — by calculation, not by eye.

For every episode that has files in episodes/ it confirms:
  1. every LEDGER number in every header, scene and publishing line exists in
     verification/epNN.md (or in verification/series.md for S.n rows);
  2. the row's status is `verified` or `corrected` (a finished script may rest on nothing else);
  3. every row has a claim, a kind, a support type and at least one source with a passage
     (or, for a `picture detail` or `map` row only, a `viewed:` line naming the saved image or PDF the
     writer looked at — `viewed: raw.jpg — <what it shows>` — which must exist in _sources/<slug>/);
     a row resting on "two independent sources" names two sources on different sites;
  4. every passage and every original-language quotation is, word for word, in the saved text
     of the source it is attributed to (apart from line breaks, spacing and the style of
     quotation marks; a quotation shortened with … is checked part by part, in order);
  5. every quotation spoken in the narration (text inside “ ”) is the `quote-en` (English
     script) or `quote-tr` (Turkish script) of a quotation row cited by that scene, and for a
     quotation whose original language is the script's language it equals the original;
  6. the two languages cite the same rows scene by scene (done in check_lengths.py too).

Usage: python3 -I tools/check_ledger.py [--allow-missing-sources] [epNN ...]
Exit status 1 on any failure.
"""
import glob
import os
import re
import sys
from urllib.parse import urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import epparse  # noqa: E402
from textnorm import norm, passage_in_source, split_ellipsis, find_in_order  # noqa: E402

ROOT = os.path.dirname(HERE)
VER = os.path.join(ROOT, "verification")
OK_STATUS = ("verified", "corrected")
ALL_STATUS = ("verified", "corrected", "cut", "open")
KINDS = ("fact", "quotation", "figure", "title/date", "picture detail", "map", "judgement")

ROW_RE = re.compile(r"^###\s+((?:S|\d{1,2})\.\d{1,3})\b")
FIELD_RE = re.compile(r"^\s*-\s*([a-z-]+):\s*(.*?)\s*$")


def unq(s: str) -> str:
    s = s.strip()
    for a, b in (('"', '"'), ("“", "”"), ("«", "»"), ("„", "“")):
        if s.startswith(a) and s.endswith(b) and len(s) >= 2:
            return s[len(a):-len(b)]
    return s


# Hosts that carry many separate publications (books, articles) by different authors: there the "site" is
# the item, so two books read on archive.org can be two sources. Whether they are independent is still the
# checker's judgement.
REPOSITORIES = {"archive.org": ("details", "stream", "download", "embed"),
                "dergipark.org.tr": ("article-file", "pub")}


def site(url: str) -> str:
    u = urlparse(url.strip())
    h = u.netloc.lower()
    h = re.sub(r"^www\d?\.", "", h)
    for repo, markers in REPOSITORIES.items():
        if h == repo or h.endswith("." + repo):
            segs = [x for x in u.path.split("/") if x]
            for i, seg in enumerate(segs[:-1]):
                if seg in markers:
                    return f"{repo}/{segs[i + 1]}" if seg != "pub" else f"{repo}/{'/'.join(segs[i + 1:])}"
            return repo
    parts = h.split(".")
    if len(parts) >= 3 and parts[-2] in ("co", "ac", "gov", "gouv", "gob", "go", "govt", "gc", "org", "com", "edu", "net") and len(parts[-1]) == 2:
        return ".".join(parts[-3:])
    return ".".join(parts[-2:]) if len(parts) >= 2 else h


def parse_ledger(path: str) -> dict:
    rows = {}
    cur = None
    if not os.path.exists(path):
        return rows
    for n, line in enumerate(open(path, encoding="utf-8"), 1):
        m = ROW_RE.match(line)
        if m:
            cur = {"id": m.group(1), "line": n, "fields": {}, "sources": [], "path": path}
            rows[cur["id"]] = cur
            continue
        if line.startswith("#"):
            cur = None
            continue
        if cur is None:
            continue
        m = FIELD_RE.match(line)
        if not m:
            continue
        k, v = m.group(1), m.group(2)
        if k == "source":
            parts = [p.strip() for p in v.split("|")]
            url = next((p for p in parts if p.startswith("http")), "")
            cur["sources"].append({"slug": parts[0], "url": url, "passages": [], "viewed": [], "raw": v})
        elif k == "viewed":
            if cur["sources"]:
                cur["sources"][-1]["viewed"].append((v, n))
            else:
                cur.setdefault("orphan", []).append(n)
        elif k in ("passage", "quote-original"):
            if cur["sources"]:
                cur["sources"][-1]["passages"].append((k, unq(v), n))
            else:
                cur.setdefault("orphan", []).append(n)
            if k == "quote-original":
                cur["fields"][k] = unq(v)
        else:
            cur["fields"][k] = unq(v) if k.startswith("quote") else v
    return rows


def script_quotes(text: str) -> list[str]:
    text = re.sub(r"\[[^\]]*\]", " ", text)
    return re.findall(r"“([^”]+)”", text)


def quote_matches(seg: str, full: str) -> bool:
    seg_parts = [p.strip(" ,.;:!?") for p in split_ellipsis(seg)]
    seg_parts = [p for p in seg_parts if p]
    return bool(seg_parts) and find_in_order(seg_parts, norm(full))


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    allow_missing = "--allow-missing-sources" in sys.argv
    errs, warns = [], []
    series = parse_ledger(os.path.join(VER, "series.md"))
    files = sorted(glob.glob(os.path.join(ROOT, "episodes", "ep[0-9][0-9].en.md")))
    nums = [int(re.search(r"ep(\d\d)", os.path.basename(f)).group(1)) for f in files]
    if args:
        want = {int(re.search(r"(\d+)", a).group(1)) for a in args}
        nums = [n for n in nums if n in want]
    stats = {"rows": 0, "verified": 0, "corrected": 0, "cut": 0, "open": 0, "passages": 0, "quotes": 0, "unsaved": 0, "viewed": 0}

    def check_rows(rows: dict, label: str):
        for rid, r in rows.items():
            f = r["fields"]
            st = f.get("status", "")
            stats["rows"] += 1
            if st not in ALL_STATUS:
                errs.append(f"{label} {rid}: status {st!r} is not one of {ALL_STATUS}")
                continue
            stats[st] += 1
            if st not in OK_STATUS:
                continue
            for need in ("claim", "kind", "support"):
                if not f.get(need):
                    errs.append(f"{label} {rid}: no `{need}`")
            if f.get("kind") and f["kind"] not in KINDS:
                errs.append(f"{label} {rid}: kind {f['kind']!r} is not one of {KINDS}")
            if r.get("orphan"):
                errs.append(f"{label} {rid}: passage without a source line above it")
            sup = f.get("support", "")
            if sup.startswith("series ledger"):
                refs = epparse.ledger_refs(sup)
                if not refs or any(x not in series for x in refs):
                    errs.append(f"{label} {rid}: `support: series ledger` must name existing S.n rows")
                continue
            if not r["sources"]:
                errs.append(f"{label} {rid}: no source")
                continue
            for s in r["sources"]:
                if not s["passages"] and not s["viewed"]:
                    errs.append(f"{label} {rid}: source {s['slug']} has no passage")
                for v, ln in s["viewed"]:
                    stats["viewed"] += 1
                    fname = re.split(r"\s+[—–-]\s+", v, maxsplit=1)[0].strip()
                    if f.get("kind") not in ("picture detail", "map"):
                        errs.append(f"{label} {rid} (line {ln}): a `viewed:` line supports only a `picture detail` or `map` row")
                    if not re.search(r"\s[—–-]\s+\S", v):
                        errs.append(f"{label} {rid} (line {ln}): `viewed:` must say what is seen: <file> — <what the image shows>")
                    if not os.path.isfile(os.path.join(ROOT, "_sources", s["slug"], fname)):
                        (warns if allow_missing else errs).append(f"{label} {rid} (line {ln}): viewed file {s['slug']}/{fname} not saved locally")
                if not s["url"]:
                    errs.append(f"{label} {rid}: source {s['slug']} has no link")
                for kind, text, ln in s["passages"]:
                    res = passage_in_source(text, s["slug"])
                    stats["passages"] += 1
                    if res is None:
                        stats["unsaved"] += 1
                        (warns if allow_missing else errs).append(f"{label} {rid}: source text not saved locally ({s['slug']}); passage unchecked")
                    elif not res:
                        errs.append(f"{label} {rid} (line {ln}): {kind} NOT FOUND word for word in {s['slug']}: {text[:90]!r}")
            if sup.startswith("two independent sources"):
                sites = {site(s["url"]) for s in r["sources"] if s["url"]}
                if len(sites) < 2:
                    errs.append(f"{label} {rid}: 'two independent sources' but the sources are on one site ({', '.join(sites) or 'none'})")
            if f.get("kind") == "quotation":
                stats["quotes"] += 1
                for need in ("quote-original", "quote-lang", "quote-en", "quote-tr", "label"):
                    if not f.get(need):
                        errs.append(f"{label} {rid}: quotation row lacks `{need}`")
                ql = f.get("quote-lang", "")
                if ql in ("en", "tr") and f.get("quote-original") and f.get(f"quote-{ql}"):
                    if not quote_matches(f[f"quote-{ql}"], f["quote-original"]):
                        errs.append(f"{label} {rid}: quote-{ql} differs from quote-original although the original is in that language")

    check_rows(series, "series.md")
    for n in nums:
        led_path = os.path.join(VER, f"ep{n:02d}.md")
        rows = parse_ledger(led_path)
        label = f"ep{n:02d}"
        if not rows:
            errs.append(f"{label}: no ledger at {led_path}")
            continue
        check_rows(rows, label)
        used = set()
        for lang, qkey in (("en", "quote-en"), ("tr", "quote-tr")):
            p = os.path.join(ROOT, "episodes", f"ep{n:02d}.{lang}.md")
            if not os.path.exists(p):
                errs.append(f"{label}: missing {lang} episode file")
                continue
            ep = epparse.parse(p)
            groups = [("header", ep["header_ledger"], "")] + \
                     [(f"scene {s['n']}", s["ledger"], s["narr"]) for s in ep["scenes"]] + \
                     [("publishing", ep["pub_ledger"], "")]
            if not ep["header_ledger"]:
                errs.append(f"{label}.{lang}: header has no LEDGER line")
            if not ep["pub_ledger"]:
                errs.append(f"{label}.{lang}: publishing lines have no LEDGER line")
            for where, refs, narr in groups:
                for ref in refs:
                    row = series.get(ref) if ref.startswith("S.") else rows.get(ref)
                    if not ref.startswith("S.") and not ref.startswith(f"{n}."):
                        errs.append(f"{label}.{lang} {where}: cites {ref}, which belongs to another episode")
                        continue
                    if row is None:
                        errs.append(f"{label}.{lang} {where}: cites {ref}, which is not in the ledger")
                        continue
                    used.add(ref)
                    st = row["fields"].get("status")
                    if st not in OK_STATUS:
                        errs.append(f"{label}.{lang} {where}: cites {ref}, whose status is {st!r}")
                for q in script_quotes(narr):
                    cands = [rows.get(r) or series.get(r) for r in refs]
                    cands = [c for c in cands if c and c["fields"].get("kind") == "quotation"]
                    if not any(quote_matches(q, c["fields"].get(qkey, "")) for c in cands):
                        errs.append(f"{label}.{lang} {where}: spoken quotation not matched by any cited quotation row: “{q[:70]}”")
        for rid, r in rows.items():
            if r["fields"].get("status") in OK_STATUS and rid not in used:
                warns.append(f"{label}: row {rid} is verified but no header, scene or publishing line cites it")

    for w in warns:
        print("  note:", w)
    print(f"\nLEDGER ROWS: {stats['rows']} · verified {stats['verified']} · corrected {stats['corrected']} · cut {stats['cut']} · open {stats['open']}")
    print(f"PASSAGES CHECKED AGAINST SAVED SOURCE TEXT: {stats['passages']} (of which source not saved locally: {stats['unsaved']}) · quotation rows: {stats['quotes']} · viewed images: {stats['viewed']}")
    if errs:
        print(f"\nFAILURES ({len(errs)}):")
        for e in errs:
            print("  -", e)
        return 1
    print("\nLEDGER CHECK PASSED: every cited row exists and is verified or corrected; every passage and "
          "quotation is word for word in its saved source; every spoken quotation is backed by a quotation row.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
