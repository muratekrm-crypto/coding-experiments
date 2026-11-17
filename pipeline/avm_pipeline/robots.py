"""robots.txt evaluation following RFC 9309.

Python's ``urllib.robotparser`` does plain prefix matching and ignores the
``*`` and ``$`` wildcards that many sites rely on (for example
``Disallow: /*.pbf$``), so it would wrongly report some disallowed URLs as
allowed. This module implements the RFC's rules:

* the group whose ``User-agent`` product token matches ours is used, falling
  back to ``*``;
* among matching ``Allow``/``Disallow`` rules the longest pattern wins, and
  ``Allow`` wins a tie;
* a missing robots.txt (4xx) means no restrictions; an unreachable one (5xx or
  network error) means everything is disallowed.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from urllib.parse import quote, unquote, urlsplit


@dataclass
class Rule:
    allow: bool
    pattern: str
    regex: re.Pattern[str]

    @property
    def specificity(self) -> int:
        return len(self.pattern)


@dataclass
class Group:
    agents: list[str] = field(default_factory=list)
    rules: list[Rule] = field(default_factory=list)
    crawl_delay: float | None = None


def _normalise_path(path: str) -> str:
    """Percent-encode consistently so that rule and URL compare equal."""
    return quote(unquote(path), safe="/*$?=&%:@!+,;~-._")


def _compile(pattern: str) -> re.Pattern[str]:
    anchored = pattern.endswith("$")
    body = pattern[:-1] if anchored else pattern
    parts = [re.escape(p) for p in body.split("*")]
    return re.compile("^" + ".*".join(parts) + ("$" if anchored else ""))


@dataclass
class RobotsPolicy:
    """Parsed robots.txt plus how it was obtained."""

    groups: list[Group]
    state: str  # "parsed" | "unavailable" (4xx: allow all) | "unreachable" (5xx: disallow all)
    sitemaps: list[str] = field(default_factory=list)

    @classmethod
    def allow_all(cls) -> "RobotsPolicy":
        return cls(groups=[], state="unavailable")

    @classmethod
    def disallow_all(cls) -> "RobotsPolicy":
        return cls(groups=[], state="unreachable")

    @classmethod
    def parse(cls, text: str) -> "RobotsPolicy":
        groups: list[Group] = []
        sitemaps: list[str] = []
        current: Group | None = None
        last_was_agent = False
        for raw in text.splitlines():
            line = raw.split("#", 1)[0].strip()
            if not line or ":" not in line:
                continue
            key, value = line.split(":", 1)
            key, value = key.strip().lower(), value.strip()
            if key == "user-agent":
                if current is None or not last_was_agent:
                    current = Group()
                    groups.append(current)
                current.agents.append(value.lower())
                last_was_agent = True
                continue
            last_was_agent = False
            if key == "sitemap":
                sitemaps.append(value)
                continue
            if current is None:
                continue
            if key in ("allow", "disallow"):
                if value == "":
                    # "Disallow:" with no path restricts nothing.
                    continue
                pattern = _normalise_path(value)
                current.rules.append(Rule(key == "allow", pattern, _compile(pattern)))
            elif key == "crawl-delay":
                try:
                    current.crawl_delay = float(value)
                except ValueError:
                    pass
        return cls(groups=groups, state="parsed", sitemaps=sitemaps)

    def _groups_for(self, ua_token: str) -> list[Group]:
        token = ua_token.lower()
        specific = [g for g in self.groups if any(a != "*" and a in token for a in g.agents)]
        if specific:
            return specific
        return [g for g in self.groups if "*" in g.agents]

    def can_fetch(self, ua_token: str, url: str) -> bool:
        if self.state == "unreachable":
            return False
        if self.state == "unavailable":
            return True
        parts = urlsplit(url)
        path = parts.path or "/"
        if parts.query:
            path += "?" + parts.query
        path = _normalise_path(path)
        if path == "/robots.txt":
            return True
        best: Rule | None = None
        for group in self._groups_for(ua_token):
            for rule in group.rules:
                if rule.regex.match(path):
                    if (
                        best is None
                        or rule.specificity > best.specificity
                        or (rule.specificity == best.specificity and rule.allow and not best.allow)
                    ):
                        best = rule
        return True if best is None else best.allow

    def crawl_delay(self, ua_token: str) -> float | None:
        delays = [g.crawl_delay for g in self._groups_for(ua_token) if g.crawl_delay is not None]
        return max(delays) if delays else None
