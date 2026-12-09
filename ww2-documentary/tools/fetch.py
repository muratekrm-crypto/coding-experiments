#!/usr/bin/env python3
"""Download a page or document and keep its own text, so that claims are
checked against the source itself and not against a summary of it.

Usage (run from anywhere; always with -I):
    python3 -I ww2-documentary/tools/fetch.py URL [--id SLUG] [--browser] [--force]

Each source gets its own directory under ww2-documentary/_sources/<slug>/ :
    raw.<ext>    the bytes as served
    text.txt     the page's own text (HTML stripped of markup, or pdftotext)
    meta.json    url, final url, status, content type, fetch time (UTC), title
A line is appended to _sources/manifest.tsv.  _sources/ is never committed.
"""
import argparse
import datetime
import hashlib
import json
import os
import re
import subprocess
import sys
from urllib.parse import urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "_sources")
UA = "Mozilla/5.0 (compatible; research-reader/1.0)"

CHALLENGE_MARKS = (
    "Just a moment...",
    "Enable JavaScript and cookies to continue",
    "Vercel Security Checkpoint",
    "Access Denied",
    "Attention Required! | Cloudflare",
    "Making sure you're not a bot",
    "Verifying you are human",
    "Verification required",
    "Human Verification",
)


def slugify(url: str) -> str:
    p = urlparse(url)
    base = (p.netloc + p.path).lower()
    base = re.sub(r"^www\.", "", base)
    base = re.sub(r"[^a-z0-9]+", "-", base).strip("-")[:70]
    h = hashlib.sha1(url.encode()).hexdigest()[:6]
    return f"{base}-{h}"


def html_to_text(raw: bytes) -> tuple[str, str]:
    from bs4 import BeautifulSoup

    soup = BeautifulSoup(raw, "lxml")
    title = (soup.title.string or "").strip() if soup.title and soup.title.string else ""
    for tag in soup(["script", "style", "noscript", "template", "svg", "iframe"]):
        tag.decompose()
    for br in soup.find_all("br"):
        br.replace_with("\n")
    text = soup.get_text("\n")
    return title, tidy(text)


def tidy(text: str) -> str:
    text = text.replace("\r", "")
    text = text.replace(" ", " ").replace("­", "")
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in text.split("\n")]
    out, blank = [], False
    for ln in lines:
        if ln:
            out.append(ln)
            blank = False
        elif not blank:
            out.append("")
            blank = True
    return "\n".join(out).strip() + "\n"


LAYOUT_MARK = "\n\n===== SAME DOCUMENT, LAYOUT TEXT (pdftotext -layout) =====\n\n"


def pdf_text(pdf: str, d: str) -> str:
    """Text of a PDF, in two forms, plus one file per page.

    text.txt holds first the reading-order text (pdftotext without -layout: the columns of a
    two-column page come out one after the other, not interleaved), then the layout text after
    LAYOUT_MARK, so a passage copied from either form is found in text.txt.
    pages/p0001.txt … hold the reading-order text of each page (PDF page index, not the printed
    page number): use them to find the page a passage is on.
    """
    reading = os.path.join(d, "reading.txt")
    layout = os.path.join(d, "layout.txt")
    subprocess.run(["pdftotext", "-enc", "UTF-8", pdf, reading], capture_output=True)
    subprocess.run(["pdftotext", "-layout", "-enc", "UTF-8", pdf, layout], capture_output=True)
    rd = open(reading, encoding="utf-8", errors="replace").read() if os.path.exists(reading) else ""
    ly = open(layout, encoding="utf-8", errors="replace").read() if os.path.exists(layout) else ""
    pages = rd.split("\f")
    if pages and not pages[-1].strip():
        pages = pages[:-1]
    pdir = os.path.join(d, "pages")
    os.makedirs(pdir, exist_ok=True)
    for i, pg in enumerate(pages, 1):
        with open(os.path.join(pdir, f"p{i:04d}.txt"), "w", encoding="utf-8") as f:
            f.write(tidy(pg) if pg.strip() else "")
    if not rd.strip() and not ly.strip():
        return ""
    return tidy(rd) + LAYOUT_MARK + tidy(ly)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("url")
    ap.add_argument("--id", dest="slug")
    ap.add_argument("--browser", action="store_true", help="render with headless Chromium (JS pages)")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--timeout", type=int, default=90)
    a = ap.parse_args()

    slug = a.slug or slugify(a.url)
    slug = re.sub(r"[^A-Za-z0-9._-]+", "-", slug)
    d = os.path.join(SRC, slug)
    meta_path = os.path.join(d, "meta.json")
    if os.path.exists(meta_path) and not a.force:
        m = json.load(open(meta_path))
        print(f"EXISTS {slug} status={m.get('status')} chars={m.get('text_chars')} title={m.get('title','')[:80]!r}")
        print(os.path.join(d, "text.txt"))
        return 0
    os.makedirs(d, exist_ok=True)

    status, ctype, final = "000", "", a.url
    title, text = "", ""
    raw_path = os.path.join(d, "raw.bin")
    if a.browser:
        r = subprocess.run(
            ["node", os.path.join(HERE, "render.js"), a.url, d],
            capture_output=True, text=True, timeout=a.timeout + 60,
        )
        info = {}
        try:
            info = json.loads(r.stdout.strip().splitlines()[-1])
        except Exception:
            print("RENDER-ERROR", r.stderr[-400:], file=sys.stderr)
        status = str(info.get("status", "000"))
        final = info.get("final", a.url)
        title = info.get("title", "")
        ctype = "text/html (rendered)"
        p = os.path.join(d, "innertext.txt")
        text = tidy(open(p, encoding="utf-8", errors="replace").read()) if os.path.exists(p) else ""
        raw_path = os.path.join(d, "rendered.html")
    else:
        r = subprocess.run(
            ["curl", "-sS", "-L", "--max-time", str(a.timeout), "--retry", "2", "--retry-delay", "3",
             "-A", UA, "-o", raw_path, "-w", "%{http_code}|%{content_type}|%{url_effective}", a.url],
            capture_output=True, text=True,
        )
        parts = (r.stdout.strip().split("|") + ["", "", ""])[:3]
        status, ctype, final = parts[0] or "000", parts[1], parts[2] or a.url
        if r.returncode != 0:
            print("CURL-ERROR", r.stderr.strip()[-300:], file=sys.stderr)
        raw = open(raw_path, "rb").read() if os.path.exists(raw_path) else b""
        ext = "bin"
        if raw[:5] == b"%PDF-" or "pdf" in ctype:
            ext = "pdf"
            new = os.path.join(d, "raw.pdf")
            os.replace(raw_path, new)
            raw_path = new
            text = pdf_text(new, d)
        elif raw[:3] == b"\xff\xd8\xff" or raw[:8] == b"\x89PNG\r\n\x1a\n" or ctype.startswith("image/"):
            ext = "jpg" if raw[:3] == b"\xff\xd8\xff" else ("png" if raw[:4] == b"\x89PNG" else "img")
            new = os.path.join(d, f"raw.{ext}")
            os.replace(raw_path, new)
            raw_path = new
            text = ""
        elif "json" in ctype or raw.lstrip()[:1] in (b"{", b"["):
            ext = "json"
            new = os.path.join(d, "raw.json")
            os.replace(raw_path, new)
            raw_path = new
            text = raw.decode("utf-8", errors="replace")
        elif ctype.startswith("text/plain"):
            ext = "txt"
            new = os.path.join(d, "raw.txt")
            os.replace(raw_path, new)
            raw_path = new
            text = tidy(raw.decode("utf-8", errors="replace"))
        else:
            ext = "html"
            new = os.path.join(d, "raw.html")
            if os.path.exists(raw_path):
                os.replace(raw_path, new)
            raw_path = new
            title, text = html_to_text(raw) if raw else ("", "")

    with open(os.path.join(d, "text.txt"), "w", encoding="utf-8") as f:
        f.write(text)

    closed = status.startswith(("4", "5")) or status == "000" or (
        len(text) < 1500 and any(mk in text or mk in title for mk in CHALLENGE_MARKS)
    )
    meta = {
        "slug": slug, "url": a.url, "final_url": final, "status": status, "content_type": ctype,
        "fetched_utc": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "title": title, "text_chars": len(text), "raw": os.path.basename(raw_path),
        "closed": bool(closed), "via": "browser" if a.browser else "curl",
    }
    json.dump(meta, open(meta_path, "w"), ensure_ascii=False, indent=1)
    os.makedirs(SRC, exist_ok=True)
    with open(os.path.join(SRC, "manifest.tsv"), "a", encoding="utf-8") as f:
        f.write("\t".join([slug, a.url, final, status, ctype, str(len(text)), meta["fetched_utc"], title.replace("\t", " ")]) + "\n")
    tag = "CLOSED" if closed else "OK"
    print(f"{tag} {slug} status={status} type={ctype[:40]} chars={len(text)} title={title[:80]!r}")
    print(os.path.join(d, "text.txt") if text else raw_path)
    return 0 if not closed else 2


if __name__ == "__main__":
    sys.exit(main())
