"""Parser for the episode files (episodes/epNN.en.md, episodes/epNN.tr.md).

File shape (English keys; Turkish keys in brackets):

    # EPISODE 01 / 45 · <stretch> · <TITLE>            [# BÖLÜM 01 / 45 · … · …]
    - COVERS: 1939-09 → 1939-09   | background           [- KAPSAM: …  | arka plan]
    - LENGTH: 78 s                                       [- SÜRE: 78 sn]
    - FOCAL FIGURE: …                                    [- ODAK KİŞİ: …]
    - DRAMATIC QUESTION: …                               [- DRAMATİK SORU: …]
    - NARRATION: 142 words · 60.9 s at 140 wpm · 78%     [- ANLATIM: 118 kelime · … · %78]
    - LEDGER: 1.1 · 1.2

    ## SCENES                                            [## SAHNELER]
    SCENE 1 · 0:00–0:05 · ARCHIVE
    EXT. … — DATE
    VISUAL: …
    NARRATOR: … | NARRATOR: —                            [ANLATICI: …]
    ON-SCREEN TEXT: …                                    [EKRAN YAZISI: …]
    MUSIC/SFX: …
    TRANSITION: …
    LEDGER: 1.3 · 1.4

    ## VOICE-OVER ONLY                                   [## YALNIZCA SESLENDİRME]
    one line per narrated scene, in order; pauses as <break time="0.6s" />;
    a line made only of break tags is a pause between scenes.
    Words: 142 · Estimated reading time: 60.9 s          [Kelime: … · Tahmini okuma süresi: …]

    ## PUBLISHING                                        [## YAYIN SATIRLARI]
    - TITLE: … / - COVER TEXT: … / - CAPTION: … / - HASHTAGS: … / - AI LABEL: … / - LEDGER: …
"""
import re

SCENE_RE = re.compile(r"^SCENE\s+(\d+)\s*·\s*(\d+):(\d{2})\s*[–-]\s*(\d+):(\d{2})\s*·\s*(.+?)\s*$")
BREAK_RE = re.compile(r"<break\s+time=\"([0-9.]+)s\"\s*/>")
LEDGER_REF_RE = re.compile(r"\b(S|\d{1,2})\.(\d{1,3})\b")

KEYS = {
    "covers": ("COVERS", "KAPSAM"),
    "length": ("LENGTH", "SÜRE"),
    "focal": ("FOCAL FIGURE", "ODAK KİŞİ"),
    "question": ("DRAMATIC QUESTION", "DRAMATİK SORU"),
    "narration": ("NARRATION", "ANLATIM"),
}
SECTION = {
    "scenes": ("## SCENES", "## SAHNELER"),
    "vo": ("## VOICE-OVER ONLY", "## YALNIZCA SESLENDİRME"),
    "pub": ("## PUBLISHING", "## YAYIN SATIRLARI"),
}
NARR_KEYS = ("NARRATOR:", "ANLATICI:")
TEXT_KEYS = ("ON-SCREEN TEXT:", "EKRAN YAZISI:")


def words(text: str) -> list[str]:
    """Spoken words: break tags and bracketed production notes removed;
    hyphen-joined parts count separately (twenty-two = 2)."""
    t = BREAK_RE.sub(" ", text)
    t = re.sub(r"\[[^\]]*\]", " ", t)  # [direct quotation · …] notes are not read aloud
    t = t.replace("—", " ").replace("–", " ").replace("-", " ")
    toks = [w for w in t.split() if re.search(r"[0-9A-Za-zÀ-ɏ]", w)]
    return toks


def ledger_refs(text: str) -> list[str]:
    return [f"{a}.{b}" for a, b in LEDGER_REF_RE.findall(text)]


def parse(path: str) -> dict:
    lines = open(path, encoding="utf-8").read().split("\n")
    ep = {"path": path, "errors": [], "scenes": [], "header": {}, "vo_lines": [], "vo_breaks": 0.0,
          "pub": {}, "header_ledger": [], "pub_ledger": [], "title_line": ""}
    section = "head"
    cur = None
    for raw in lines:
        line = raw.rstrip()
        s = line.strip()
        if s.startswith("# ") and not ep["title_line"]:
            ep["title_line"] = s[2:].strip()
            continue
        hit = False
        for name, heads in SECTION.items():
            if s in heads:
                section = name
                cur = None
                hit = True
        if hit:
            continue
        if section == "head":
            m = re.match(r"^-\s*([^:]+):\s*(.*)$", s)
            if m:
                k, v = m.group(1).strip(), m.group(2).strip()
                for name, opts in KEYS.items():
                    if k in opts:
                        ep["header"][name] = v
                if k == "LEDGER":
                    ep["header_ledger"] = ledger_refs(v)
        elif section == "scenes":
            m = SCENE_RE.match(s)
            if m:
                n, m1, s1, m2, s2, label = m.groups()
                cur = {"n": int(n), "start": int(m1) * 60 + int(s1), "end": int(m2) * 60 + int(s2),
                       "label": label, "heading": "", "narr": "", "text": "", "ledger": [], "lines": [],
                       "has_ledger_line": False}
                ep["scenes"].append(cur)
                continue
            if s.startswith("SCENE "):
                ep["errors"].append(f"unparsable scene line: {s[:80]}")
            if cur is None or not s:
                continue
            cur["lines"].append(s)
            if not cur["heading"] and not re.match(r"^[A-ZİĞÜŞÖÇ/ -]+:", s):
                cur["heading"] = s
            for k in NARR_KEYS:
                if s.startswith(k):
                    cur["narr"] = s[len(k):].strip()
            for k in TEXT_KEYS:
                if s.startswith(k):
                    cur["text"] = s[len(k):].strip()
            if s.startswith("LEDGER:"):
                cur["has_ledger_line"] = True
                cur["ledger"] = ledger_refs(s)
        elif section == "vo":
            if not s or s.startswith(("Words:", "Kelime:")):
                if s:
                    ep["vo_footer"] = s
                continue
            only_breaks = BREAK_RE.sub("", s).strip() == ""
            pause = sum(float(x) for x in BREAK_RE.findall(s))
            if only_breaks:
                ep["vo_breaks"] += pause
            else:
                ep["vo_lines"].append({"text": s, "pause": pause, "words": len(words(s))})
        elif section == "pub":
            m = re.match(r"^-\s*([^:]+):\s*(.*)$", s)
            if m:
                k, v = m.group(1).strip(), m.group(2).strip()
                ep["pub"][k] = v
                if k == "LEDGER":
                    ep["pub_ledger"] = ledger_refs(v)
    return ep


def narrated(scene: dict) -> bool:
    n = scene["narr"].strip()
    return bool(n) and n not in ("—", "-", "–", "(none)", "(yok)")
