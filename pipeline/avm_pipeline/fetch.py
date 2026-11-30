"""Polite HTTP client used for every outbound request in the pipeline.

What it guarantees (brief: "check robots.txt and the terms of use, rate-limit,
and identify the crawler honestly"):

* an honest User-Agent that says what the client is and never impersonates a
  browser;
* ``kind="web"`` requests are checked against the host's robots.txt (RFC 9309)
  before they are sent, and are refused if disallowed;
* ``kind="api"`` requests go to documented data APIs (SPARQL endpoints) that
  are governed by their own usage policy rather than by robots.txt, which on
  those hosts addresses search-engine crawlers. See DECISIONS.md D-004;
* a minimum interval between requests to the same host, raised to the site's
  ``Crawl-delay`` when it asks for more;
* every response body is stored in the vault and described in the manifest.
"""

from __future__ import annotations

import threading
import time
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlsplit

import requests

from .robots import RobotsPolicy
from .vault import Acquisition, Vault, sha256_bytes, utc_now

UA_TOKEN = "IstanbulAVMRegistryBot"
USER_AGENT = (
    f"{UA_TOKEN}/0.1 (automated survey of public mall information for an indoor-map "
    "project; obeys robots.txt; low rate; operator contact pending)"
)

DEFAULT_MIN_INTERVAL_S = 2.0
MAX_CRAWL_DELAY_S = 20.0
DEFAULT_TIMEOUT_S = 30
DEFAULT_MAX_BYTES = 8 * 1024 * 1024


class RobotsDisallowed(Exception):
    """Raised instead of sending a request that robots.txt forbids."""


class FetchError(Exception):
    pass


_CERT_REASONS = (
    ("hostname mismatch", "the certificate is not valid for this host name"),
    ("self-signed certificate in certificate chain", "the certificate chain ends in a self-signed certificate"),
    ("self-signed certificate", "the certificate is self-signed"),
    ("self signed certificate", "the certificate is self-signed"),
    ("certificate has expired", "the certificate has expired"),
    ("unable to get local issuer certificate", "the certificate chain is incomplete or its issuer is not trusted"),
)


def describe_failure(exc: BaseException) -> str:
    """A short, specific reason for a failed request, for the survey notes.

    A certificate that does not validate is a fact about the site, and a
    different one from "the site did not answer": a person can still open
    such a site in a browser, while this client must not ignore the failure.
    """
    text = str(exc).lower()
    if "certificate_verify_failed" in text or "certificate verify failed" in text:
        for needle, reason in _CERT_REASONS:
            if needle in text:
                return "certificate does not validate: " + reason
        return "certificate does not validate"
    # A host name with no DNS record is gone for everybody; a reset or a
    # refusal may be this network only. The survey words them differently.
    if "temporary failure in name resolution" in text:
        return "name lookup failed"  # the domain's name servers did not answer: not proof that it is gone
    if any(sign in text for sign in ("name or service not known", "no address associated")):
        return "host name does not resolve"
    if "connection refused" in text:
        return "connection refused"
    return type(exc).__name__


@dataclass
class FetchResult:
    url: str
    final_url: str
    status: int
    content: bytes
    content_type: str | None
    sha256: str
    acquisition: Acquisition | None
    truncated: bool = False

    @property
    def text(self) -> str:
        for enc in ("utf-8", "cp1254", "latin-1"):
            try:
                return self.content.decode(enc)
            except UnicodeDecodeError:
                continue
        return self.content.decode("utf-8", errors="replace")


class PoliteClient:
    def __init__(
        self,
        vault: Vault | None = None,
        min_interval_s: float = DEFAULT_MIN_INTERVAL_S,
        timeout_s: float = DEFAULT_TIMEOUT_S,
        max_bytes: int = DEFAULT_MAX_BYTES,
    ):
        self.vault = vault
        self.min_interval_s = min_interval_s
        self.timeout_s = timeout_s
        self.max_bytes = max_bytes
        self._session = requests.Session()
        self._session.headers.update(
            {"User-Agent": USER_AGENT, "Accept-Language": "tr,en;q=0.8"}
        )
        self._robots: dict[str, tuple[RobotsPolicy, dict[str, Any]]] = {}
        self._host_locks: dict[str, threading.Lock] = {}
        self._last_request: dict[str, float] = {}
        self._guard = threading.Lock()

    # -- rate limiting -------------------------------------------------
    def _host_lock(self, host: str) -> threading.Lock:
        with self._guard:
            return self._host_locks.setdefault(host, threading.Lock())

    def _wait_turn(self, host: str, interval: float) -> None:
        last = self._last_request.get(host)
        if last is not None:
            remaining = interval - (time.monotonic() - last)
            if remaining > 0:
                time.sleep(remaining)
        self._last_request[host] = time.monotonic()

    # -- robots --------------------------------------------------------
    def robots(self, url: str) -> tuple[RobotsPolicy, dict[str, Any]]:
        parts = urlsplit(url)
        origin = f"{parts.scheme}://{parts.netloc}"
        if origin in self._robots:
            return self._robots[origin]
        robots_url = origin + "/robots.txt"
        info: dict[str, Any] = {"robots_url": robots_url, "checked_at": utc_now()}
        with self._host_lock(parts.netloc):
            if origin in self._robots:
                return self._robots[origin]
            self._wait_turn(parts.netloc, self.min_interval_s)
            try:
                resp = self._session.get(robots_url, timeout=self.timeout_s, allow_redirects=True)
                info["http_status"] = resp.status_code
                body = resp.content[: 512 * 1024]
                ctype = (resp.headers.get("Content-Type") or "").lower()
                looks_like_html = b"<html" in body[:2000].lower() or "text/html" in ctype
                if 200 <= resp.status_code < 300 and not looks_like_html:
                    policy = RobotsPolicy.parse(body.decode("utf-8", errors="replace"))
                    info["sha256"] = sha256_bytes(body)
                    if self.vault:
                        self.vault.put(body)
                elif 200 <= resp.status_code < 300 or 400 <= resp.status_code < 500:
                    # No robots.txt (a 4xx, or an HTML "not found" page served
                    # with 200): the RFC treats this as "no restrictions".
                    policy = RobotsPolicy.allow_all()
                else:
                    policy = RobotsPolicy.disallow_all()
            except requests.RequestException as exc:
                info["error"] = type(exc).__name__
                info["error_detail"] = describe_failure(exc)
                policy = RobotsPolicy.disallow_all()
            info["state"] = policy.state
            self._robots[origin] = (policy, info)
        return self._robots[origin]

    def allowed(self, url: str) -> bool:
        policy, _ = self.robots(url)
        return policy.can_fetch(UA_TOKEN, url)

    # -- requests ------------------------------------------------------
    def request(
        self,
        url: str,
        *,
        source_id: str,
        kind: str = "web",
        method: str = "GET",
        data: dict[str, str] | None = None,
        headers: dict[str, str] | None = None,
        license: str | None = None,
        terms_note: str | None = None,
        record: bool = True,
        store: bool = True,
        min_interval_s: float | None = None,
        extra: dict[str, Any] | None = None,
    ) -> FetchResult:
        """Send one request.

        ``record=False`` leaves no trace (development probes only).
        ``store=False`` writes the manifest line with the checksum but does not
        keep the bytes — used for third-party files that are only inspected.
        """
        parts = urlsplit(url)
        if parts.scheme not in ("http", "https"):
            raise FetchError(f"unsupported scheme: {url}")
        host = parts.netloc
        robots_info: dict[str, Any] | None = None
        interval = self.min_interval_s if min_interval_s is None else min_interval_s
        if kind == "web":
            policy, info = self.robots(url)
            robots_info = dict(info)
            robots_info["allowed"] = policy.can_fetch(UA_TOKEN, url)
            if not robots_info["allowed"]:
                raise RobotsDisallowed(f"robots.txt ({policy.state}) disallows {url}")
            delay = policy.crawl_delay(UA_TOKEN)
            if delay:
                robots_info["crawl_delay"] = delay
                interval = max(interval, min(delay, MAX_CRAWL_DELAY_S))
        else:
            robots_info = {
                "checked": False,
                "reason": "documented data API; governed by its usage policy (DECISIONS.md D-004)",
            }

        # Redirects are followed by hand for web pages so that robots.txt is
        # checked for every hop, not only for the URL we started from.
        hops: list[str] = []
        current = url
        for _ in range(6):
            current_host = urlsplit(current).netloc
            if kind == "web" and current != url:
                hop_policy, _hop_info = self.robots(current)
                if not hop_policy.can_fetch(UA_TOKEN, current):
                    raise RobotsDisallowed(f"robots.txt ({hop_policy.state}) disallows redirect target {current}")
            with self._host_lock(current_host):
                self._wait_turn(current_host, interval)
                try:
                    resp = self._session.request(
                        method,
                        current,
                        data=data,
                        headers=headers,
                        timeout=self.timeout_s,
                        allow_redirects=(kind != "web"),
                        stream=True,
                    )
                except requests.RequestException as exc:
                    detail = describe_failure(exc)
                    label = type(exc).__name__ if detail == type(exc).__name__ else f"{type(exc).__name__} ({detail})"
                    raise FetchError(f"{label}: {current}") from exc
                finally:
                    self._last_request[current_host] = time.monotonic()
            location = resp.headers.get("Location")
            if kind == "web" and resp.is_redirect and location:
                resp.close()
                hops.append(current)
                current = requests.compat.urljoin(current, location)
                if urlsplit(current).scheme not in ("http", "https"):
                    raise FetchError(f"redirect to unsupported scheme: {current}")
                continue
            break
        else:
            raise FetchError(f"too many redirects: {url}")
        host = urlsplit(current).netloc

        with self._host_lock(host):
            try:
                chunks: list[bytes] = []
                size = 0
                truncated = False
                for chunk in resp.iter_content(64 * 1024):
                    chunks.append(chunk)
                    size += len(chunk)
                    if size > self.max_bytes:
                        truncated = True
                        break
                resp.close()
            except requests.RequestException as exc:
                raise FetchError(f"{type(exc).__name__}: {url}") from exc
            finally:
                self._last_request[host] = time.monotonic()

        content = b"".join(chunks)
        digest = sha256_bytes(content)
        acquisition = None
        if self.vault and record:
            if store:
                self.vault.put(content)
            request_sha = None
            if data:
                request_sha = sha256_bytes(
                    "&".join(f"{k}={v}" for k, v in sorted(data.items())).encode("utf-8")
                )
            acquisition = self.vault.record(
                Acquisition(
                    source_id=source_id,
                    url=url,
                    retrieved_at=utc_now(),
                    sha256=digest,
                    bytes=len(content),
                    http_status=resp.status_code,
                    content_type=resp.headers.get("Content-Type"),
                    method=method,
                    request_sha256=request_sha,
                    source_kind=kind,
                    license=license,
                    terms_note=terms_note,
                    robots=robots_info,
                    user_agent=USER_AGENT,
                    extra={
                        **(extra or {}),
                        **({} if store else {"retained": False}),
                        **({"final_url": resp.url} if resp.url != url else {}),
                        **({"truncated": True} if truncated else {}),
                    },
                )
            )
        return FetchResult(
            url=url,
            final_url=resp.url,
            status=resp.status_code,
            content=content,
            content_type=resp.headers.get("Content-Type"),
            sha256=digest,
            acquisition=acquisition,
            truncated=truncated,
        )
