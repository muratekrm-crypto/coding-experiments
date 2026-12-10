#!/usr/bin/env python3
"""Make the skeleton of the Turkish script from the English one, or print the narration counts.

    python3 -I tools/tr_skeleton.py epNN [--force]
        Writes episodes/epNN.tr.md from episodes/epNN.en.md: the same scenes, timings and labels, every
        production direction (scene line, heading, VISUAL, MUSIC/SFX, TRANSITION, LEDGER) word for word,
        the Turkish keys, and «TR: …» around every text that must be written in Turkish (title line,
        dramatic question, ANLATICI, EKRAN YAZISI, voice-over block, publishing lines). Translate by
        replacing each «TR: …» whole; the length check fails while one is left. Refuses to overwrite an
        existing Turkish file unless --force is given.

    python3 -I tools/tr_skeleton.py --counts episodes/epNN.en.md | episodes/epNN.tr.md
        Prints the NARRATION / ANLATIM header line and the voice-over footer computed from the file's
        voice-over block, to paste in place of the old ones.

    python3 -I tools/tr_skeleton.py --sync-directions epNN
        Copies every production direction (scene line, heading, VISUAL, MUSIC/SFX, TRANSITION, LEDGER) of the
        English file into the Turkish file, scene by scene, keeping its ANLATICI and EKRAN YAZISI lines. Edit the
        directions in the English file only, then run this.

    python3 -I tools/tr_skeleton.py --fix-counts epNN
        Writes those two lines into both files (English and Turkish) in place. Run it after every change
        to the narration; the length check fails while either line is out of date.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import epparse  # noqa: E402

ROOT = os.path.dirname(HERE)
CFG = json.load(open(os.path.join(HERE, "config.json")))

HEAD = {"COVERS": "KAPSAM", "LENGTH": "SÜRE", "FOCAL FIGURE": "ODAK KİŞİ",
        "DRAMATIC QUESTION": "DRAMATİK SORU", "NARRATION": "ANLATIM", "LEDGER": "LEDGER"}
PUB = {"TITLE": "BAŞLIK", "COVER TEXT": "KAPAK YAZISI", "CAPTION": "AÇIKLAMA", "HASHTAGS": "HASHTAG",
       "AI LABEL": "YAPAY ZEKÂ ETİKETİ", "LEDGER": "LEDGER"}
SECT = {"## SCENES": "## SAHNELER", "## VOICE-OVER ONLY": "## YALNIZCA SESLENDİRME",
        "## PUBLISHING": "## YAYIN SATIRLARI"}
EMPTY = ("—", "-", "–", "")


def tr(text: str) -> str:
    return text if text.strip() in EMPTY else f"«TR: {text.strip()}»"


def tr_num(x: float) -> str:
    return f"{x:.1f}".replace(".", ",")


def tr_poss(n: int) -> str:
    """Third-person possessive suffix after a number, as it is read aloud (%69'u, %77'si, %80'i)."""
    units = {1: "i", 2: "si", 3: "ü", 4: "ü", 5: "i", 6: "sı", 7: "si", 8: "i", 9: "u"}
    tens = {1: "u", 2: "si", 3: "u", 4: "ı", 5: "si", 6: "ı", 7: "i", 8: "i", 9: "ı"}
    if n % 100 == 0:
        return "ü"
    if n % 10:
        return units[n % 10]
    return tens[(n // 10) % 10]


def count_lines(path: str) -> tuple:
    """The header narration line and the voice-over footer line the file should carry."""
    ep = epparse.parse(path)
    lang = "tr" if path.endswith(".tr.md") else "en"
    words = sum(v["words"] for v in ep["vo_lines"])
    secs = words / CFG["wpm"][lang] * 60
    length = ep["scenes"][-1]["end"] if ep["scenes"] else 0
    share = secs / length if length else 0
    if lang == "en":
        return (f"- NARRATION: {words} words · {secs:.1f} s at {CFG['wpm']['en']} wpm · {share:.0%} of the episode",
                f"Words: {words} · Estimated reading time: {secs:.1f} s")
    pct = round(share * 100)
    return (f"- ANLATIM: {words} kelime · {tr_num(secs)} sn (dakikada {CFG['wpm']['tr']} kelime) · "
            f"bölümün %{pct}’{tr_poss(pct)}",
            f"Kelime: {words} · Tahmini okuma süresi: {tr_num(secs)} sn")


def counts(path: str) -> int:
    for line in count_lines(path):
        print(line)
    return 0


def fix_counts(nn: str) -> int:
    """Rewrite the header narration line and the voice-over footer of both files in place."""
    for lang in ("en", "tr"):
        path = os.path.join(ROOT, "episodes", f"ep{nn}.{lang}.md")
        if not os.path.exists(path):
            print(f"{path}: not found"); continue
        head, foot = count_lines(path)
        text = open(path, encoding="utf-8").read()
        new = re.sub(r"(?m)^- (?:NARRATION|ANLATIM): .*$", lambda m: head, text, count=1)
        new = re.sub(r"(?m)^(?:Words|Kelime): .*$", lambda m: foot, new, count=1)
        if new != text:
            open(path, "w", encoding="utf-8").write(new)
        print(f"{path}: {head[2:]} | {foot}" + ("" if new != text else " (unchanged)"))
    return 0


def skeleton(nn: str, force: bool) -> int:
    en = os.path.join(ROOT, "episodes", f"ep{nn}.en.md")
    out = os.path.join(ROOT, "episodes", f"ep{nn}.tr.md")
    if os.path.exists(out) and not force:
        print(f"{out} exists; use --force to overwrite", file=sys.stderr)
        return 1
    res, section = [], "head"
    for raw in open(en, encoding="utf-8").read().split("\n"):
        line = raw.rstrip()
        s = line.strip()
        if s in SECT:
            section = s
            res.append(SECT[s])
            continue
        if s.startswith("# EPISODE "):
            parts = [p.strip() for p in s[2:].split("·")]
            num = parts[0].replace("EPISODE", "BÖLÜM")
            rest = " · ".join(tr(p) for p in parts[1:])
            res.append(f"# {num} · {rest}")
            continue
        m = re.match(r"^-\s*([^:]+):\s*(.*)$", s)
        if section == "head" and m:
            k, v = m.group(1).strip(), m.group(2).strip()
            if k == "COVERS":
                v = "arka plan" if v.lower().startswith("background") else v
            elif k == "LENGTH":
                v = v.replace(" s", " sn")
            elif k == "DRAMATIC QUESTION":
                v = tr(v)
            elif k == "NARRATION":
                v = "«TR: run tr_skeleton.py --counts on this file when the voice-over block is written»"
            res.append(f"- {HEAD.get(k, k)}: {v}")
            continue
        if section == "## PUBLISHING" and m:
            k, v = m.group(1).strip(), m.group(2).strip()
            res.append(f"- {PUB.get(k, k)}: {v if k == 'LEDGER' else tr(v)}")
            continue
        if section == "## SCENES":
            if s.startswith("NARRATOR:"):
                res.append("ANLATICI: " + tr(s[len("NARRATOR:"):]))
                continue
            if s.startswith("ON-SCREEN TEXT:"):
                res.append("EKRAN YAZISI: " + tr(s[len("ON-SCREEN TEXT:"):]))
                continue
        if section == "## VOICE-OVER ONLY" and s:
            if s.startswith("Words:"):
                res.append("Kelime: «TR: --counts» · Tahmini okuma süresi: «TR: --counts»")
            elif epparse.BREAK_RE.sub("", s).strip() == "":
                res.append(s)
            else:
                res.append(tr(s))
            continue
        res.append(line)
    open(out, "w", encoding="utf-8").write("\n".join(res).rstrip() + "\n")
    print(f"wrote {out}: translate every «TR: …»; then run --counts on it")
    return 0


def _scene_blocks(lines: list, start_head: str, end_heads: tuple) -> tuple:
    """(index of the first scene line, index after the last scene line, list of scene blocks) of a file."""
    i0 = lines.index(start_head) + 1
    i1 = next((k for k in range(i0, len(lines)) if lines[k].strip() in end_heads), len(lines))
    blocks, cur = [], None
    for k in range(i0, i1):
        if re.match(r"^SCENE \d+ · ", lines[k]):
            cur = [k]
            blocks.append(cur)
        elif cur is not None:
            cur.append(k)
    return i0, i1, blocks


def sync_directions(nn: str) -> int:
    """Copy every production direction of the English file into the Turkish one, scene by scene, keeping the
    Turkish ANLATICI and EKRAN YAZISI lines where they are."""
    en_p = os.path.join(ROOT, "episodes", f"ep{nn}.en.md")
    tr_p = os.path.join(ROOT, "episodes", f"ep{nn}.tr.md")
    en = open(en_p, encoding="utf-8").read().split("\n")
    tr_ = open(tr_p, encoding="utf-8").read().split("\n")
    _, _, eb = _scene_blocks(en, "## SCENES", ("## VOICE-OVER ONLY", "## PUBLISHING"))
    t0, t1, tb = _scene_blocks(tr_, "## SAHNELER", ("## YALNIZCA SESLENDİRME", "## YAYIN SATIRLARI"))
    if len(eb) != len(tb):
        print(f"scene count differs: EN {len(eb)}, TR {len(tb)}; nothing changed")
        return 1
    out, changed = [], 0
    for e, t in zip(eb, tb):
        tl = [tr_[k] for k in t]
        anl = [x for x in tl if x.startswith("ANLATICI:")]
        eky = [x for x in tl if x.startswith("EKRAN YAZISI:")]
        if len(anl) != 1 or len(eky) != 1:
            print(f"{tl[0][:40]}: the Turkish scene needs exactly one ANLATICI and one EKRAN YAZISI line; nothing changed")
            return 1
        block = []
        for k in e:
            x = en[k]
            if x.startswith("NARRATOR:"):
                block.append(anl[0])
            elif x.startswith("ON-SCREEN TEXT:"):
                block.append(eky[0])
            else:
                block.append(x)
        changed += sum(1 for a, b in zip(block, tl) if a != b) + abs(len(block) - len(tl))
        out.extend(block)
    new = tr_[:tb[0][0]] + out + tr_[t1:]
    open(tr_p, "w", encoding="utf-8").write("\n".join(new))
    print(f"{tr_p}: directions copied from the English file ({changed} line(s) changed)")
    return 0


def main() -> int:
    args = sys.argv[1:]
    if args and args[0] == "--counts" and len(args) == 2:
        return counts(args[1])
    if args and args[0] == "--sync-directions" and len(args) == 2:
        m = re.search(r"(?:^|ep)(\d{2})(?:\D|$)", os.path.basename(args[1]))
        if not m:
            print("give the episode as epNN, NN or a path such as episodes/epNN.en.md")
            return 2
        return sync_directions(m.group(1))
    if args and args[0] == "--fix-counts" and len(args) == 2:
        m = re.search(r"(?:^|ep)(\d{2})(?:\D|$)", os.path.basename(args[1]))
        if not m:
            print("give the episode as epNN, NN or a path such as episodes/epNN.en.md")
            return 2
        return fix_counts(m.group(1))
    nn = next((a for a in args if not a.startswith("--")), "")
    nn = re.sub(r"^ep", "", nn)
    if not re.fullmatch(r"\d{2}", nn):
        print(__doc__)
        return 2
    return skeleton(nn, "--force" in args)


if __name__ == "__main__":
    sys.exit(main())
