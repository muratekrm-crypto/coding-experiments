"""Registry step 4b — look at the files the grader took for floor plans.

A file *named* like a floor plan may be something else: a store logo kept in a
folder called "katplanlari", a sketch of how to reach the mall. For every mall
whose grade rests on such files, this fetches up to two of them — robots.txt
first, the usual rate limit — and records what they are: type, size, pixel
dimensions, checksum.

The files are written to a working directory outside the repository so that
they can be looked at, and are not retained: floor plans are copyrighted, and
all the registry needs is the answer to "is this a floor plan?".

    python -m avm_pipeline.registry.plan_check --out /path/to/working/dir

What each picture shows is then written into the ``note`` field of
``data/registry/work/plan_file_check.json`` by whoever looked at it, with
``is_floor_plan`` set to true or false. ``grade.py`` reads those answers.
"""

from __future__ import annotations

import argparse
import io
import json
import re
from pathlib import Path
from typing import Any

from ..fetch import FetchError, PoliteClient, RobotsDisallowed
from ..vault import REPO_ROOT, Vault, utc_now

WORK_DIR = REPO_ROOT / "data" / "registry" / "work"
CHECK_PATH = WORK_DIR / "plan_file_check.json"
MAX_FILES_PER_MALL = 2


def _pixel_size(content: bytes) -> list[int] | None:
    try:
        from PIL import Image  # optional: only this tool needs it
    except ImportError:
        return None
    try:
        with Image.open(io.BytesIO(content)) as image:
            return [image.width, image.height]
    except Exception:
        return None


def candidates() -> dict[str, list[str]]:
    """Per mall, the files whose names say or suggest "floor plan".

    Only malls without an interactive map are listed: where the site embeds a
    map platform, the grade does not rest on files.
    """
    from .grade import assess, plan_file_kind

    probes = json.loads((WORK_DIR / "probe_results.json").read_text(encoding="utf-8"))["results"]
    out: dict[str, list[str]] = {}
    for probe in probes:
        if not probe.get("website"):
            continue
        # Judge on names alone, so that every candidate is listed again.
        if assess(probe, True, file_checks={})["grade"] == "B":
            continue
        named: list[str] = []
        ambiguous: list[str] = []
        for page in probe.get("pages", []):
            for url in page.get("raster_plans", []) + page.get("pdf_plans", []):
                kind = plan_file_kind(url)
                if kind == "plan" and url not in named:
                    named.append(url)
                elif kind == "ambiguous" and url not in ambiguous:
                    ambiguous.append(url)
        if named or ambiguous:
            out[probe["mall_id"]] = named + ambiguous
    return out


def run(out_dir: Path, only: str | None = None, max_files: int = MAX_FILES_PER_MALL) -> dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)
    payload: dict[str, Any] = {
        "what": "Files that the grader took for floor plans, fetched once and looked at. Files are not retained.",
        "files": [],
    }
    if CHECK_PATH.exists():
        payload = json.loads(CHECK_PATH.read_text(encoding="utf-8"))
    previous = {f["url"]: f for f in payload["files"]}
    client = PoliteClient(Vault())
    files: list[dict[str, Any]] = []
    for mall_id, urls in sorted(candidates().items()):
        if only and mall_id != only:
            # Not asked about: keep what is on record for this mall.
            files.extend(f for f in payload["files"] if f["mall_id"] == mall_id)
            continue
        for index, url in enumerate(urls[:max_files]):
            # An answer already given for this exact file is kept.
            if url in previous and previous[url].get("is_floor_plan") is not None:
                files.append(previous[url])
                continue
            entry: dict[str, Any] = {
                "mall_id": mall_id, "url": url, "candidates_on_site": len(urls), "fetched_at": utc_now(),
                "http_status": None, "content_type": None, "bytes": None, "sha256": None, "pixels": None,
                "error": None, "retained": False, "is_floor_plan": None, "orthographic": None,
                "note": None, "note_by": None,
            }
            try:
                got = client.request(
                    url, source_id=f"registry/plan-check/{mall_id}", store=False,
                    terms_note="Fetched once to see whether the file is a floor plan; not retained.",
                )
                entry.update(http_status=got.status, content_type=got.content_type, bytes=len(got.content),
                             sha256=got.sha256, pixels=_pixel_size(got.content))
                if got.status == 200:
                    suffix = re.sub(r"[^a-z0-9]", "", url.rsplit(".", 1)[-1].lower())[:5] or "bin"
                    (out_dir / f"{mall_id}--{index}.{suffix}").write_bytes(got.content)
            except RobotsDisallowed as exc:
                entry["error"] = f"robots.txt disallows: {exc}"
            except FetchError as exc:
                entry["error"] = str(exc)[:200]
            files.append(entry)
    payload["files"] = files
    payload["checked_on"] = utc_now()[:10]
    CHECK_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return payload


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True, help="working directory for the fetched files (outside the repository)")
    parser.add_argument("--mall", help="check only this mall_id")
    parser.add_argument("--max", type=int, default=MAX_FILES_PER_MALL, help="files to fetch per mall")
    args = parser.parse_args()
    result = run(args.out, only=args.mall, max_files=args.max)
    for f in result["files"]:
        print(f["mall_id"], f["http_status"], f["content_type"], f["bytes"], f["pixels"], f["is_floor_plan"], f["error"] or "", f["url"])
