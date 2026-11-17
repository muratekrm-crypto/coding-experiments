"""Immutable raw-source vault.

Pipeline step 2 ("Acquire"): every file fetched from an external source is
stored once, content-addressed by SHA-256, and described by one append-only
manifest line holding the URL, retrieval time and checksum.

* Objects live under ``data/vault/objects/`` and are never rewritten. The
  directory is git-ignored because third-party files (web pages, floor plans)
  must not be redistributed; in production it is an object-storage bucket with
  object lock.
* ``data/sources/manifest.jsonl`` is committed, so any registry value can be
  traced to the exact bytes it came from, and a later re-fetch can be diffed.
"""

from __future__ import annotations

import hashlib
import json
import os
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

REPO_ROOT = Path(__file__).resolve().parents[2]
VAULT_DIR = REPO_ROOT / "data" / "vault"
MANIFEST_PATH = REPO_ROOT / "data" / "sources" / "manifest.jsonl"


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


@dataclass
class Acquisition:
    """One fetch of one source. Append-only; never edited after the fact."""

    source_id: str
    url: str
    retrieved_at: str
    sha256: str
    bytes: int
    http_status: int | None = None
    content_type: str | None = None
    method: str = "GET"
    request_sha256: str | None = None  # checksum of a request body (e.g. a SPARQL query)
    source_kind: str = "web"  # web | api | file
    license: str | None = None
    terms_note: str | None = None
    robots: dict[str, Any] | None = None
    user_agent: str | None = None
    extra: dict[str, Any] = field(default_factory=dict)

    def to_json(self) -> str:
        return json.dumps(asdict(self), ensure_ascii=False, sort_keys=True)


class Vault:
    def __init__(self, vault_dir: Path = VAULT_DIR, manifest_path: Path = MANIFEST_PATH):
        self.vault_dir = Path(vault_dir)
        self.manifest_path = Path(manifest_path)
        (self.vault_dir / "objects").mkdir(parents=True, exist_ok=True)
        self.manifest_path.parent.mkdir(parents=True, exist_ok=True)

    def object_path(self, sha256: str) -> Path:
        return self.vault_dir / "objects" / sha256[:2] / sha256[2:]

    def put(self, data: bytes) -> str:
        """Store bytes; return their SHA-256. Existing objects are never overwritten."""
        digest = sha256_bytes(data)
        path = self.object_path(digest)
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            tmp = path.with_suffix(".tmp")
            tmp.write_bytes(data)
            os.replace(tmp, path)
            path.chmod(0o444)
        return digest

    def get(self, sha256: str) -> bytes:
        return self.object_path(sha256).read_bytes()

    def has(self, sha256: str) -> bool:
        return self.object_path(sha256).exists()

    def record(self, acq: Acquisition) -> Acquisition:
        with self.manifest_path.open("a", encoding="utf-8") as fh:
            fh.write(acq.to_json() + "\n")
        return acq

    def entries(self) -> Iterator[dict[str, Any]]:
        if not self.manifest_path.exists():
            return
        with self.manifest_path.open(encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if line:
                    yield json.loads(line)

    def latest(self, source_id: str) -> dict[str, Any] | None:
        """Most recent acquisition for a source id (manifest order is chronological)."""
        found = None
        for entry in self.entries():
            if entry["source_id"] == source_id:
                found = entry
        return found
