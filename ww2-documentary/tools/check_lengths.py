#!/usr/bin/env python3
"""Length check for the series (brief, Part 2) — by calculation, not by eye.

Reads episodes/epNN.en.md and episodes/epNN.tr.md and confirms, for both languages:
  1. scene timings are continuous (start at 0:00, no gap, no overlap) and add up to the stated length;
  2. every episode is within the planning limits (62–88 s; hard limits 60–90 s);
  3. the planned total is within its limit (58:00; hard limit 60:00);
  4. the narration of every scene fits its seconds at the planning pace (speech + marked pauses);
  5. the narration of every episode stays within its share (85% of the episode's seconds);
  6. the two languages have identical scene numbers, timings and picture labels, the same narrated
     scenes and LEDGER lines, and word-for-word the same production directions (heading, VISUAL,
     MUSIC/SFX, TRANSITION — written in English in both files);
  7. the episodes, in order, cover every month from September 1939 to September 1945;
  8. the voice-over block has one line per narrated scene, contains no digits
     (numbers are written as spoken) and the header's word count matches it;
  9. scene 1 lasts at most 4 s (analysis Decision 2);
 10. RECONSTRUCTION scenes fill at most a third of the episode (analysis Decision 10).

Usage: python3 -I tools/check_lengths.py [--episodes-dir DIR] [--quiet] [--only epNN[,epMM…]]
With --only, the named episodes are checked on their own (points 1, 2, 4, 5, 6, 8, 9, 10);
the series total and the month coverage are checked only in a full run.
Exit status 1 on any failure.
"""
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import epparse  # noqa: E402
from tr_skeleton import count_lines  # noqa: E402

CFG = json.load(open(os.path.join(HERE, "config.json")))
ROOT = os.path.dirname(HERE)


def mm(s: int) -> str:
    return f"{s // 60}:{s % 60:02d}"


def month_index(ym: str) -> int:
    y, m = ym.split("-")
    return int(y) * 12 + int(m) - 1


def parse_covers(v: str):
    v = v.strip()
    if re.match(r"^(background|arka plan)", v, re.I):
        return None
    m = re.match(r"^(\d{4}-\d{2})\s*(?:→|->|–|-|to)\s*(\d{4}-\d{2})", v)
    if m:
        return month_index(m.group(1)), month_index(m.group(2))
    m = re.match(r"^(\d{4}-\d{2})\s*$", v)
    if m:
        return month_index(m.group(1)), month_index(m.group(1))
    raise ValueError(f"cannot read COVERS value: {v!r}")


def directions(scene: dict) -> dict:
    """The production directions of a scene (heading, VISUAL, MUSIC/SFX, TRANSITION)."""
    d = {"heading": scene["heading"]}
    for line in scene["lines"]:
        for key in ("VISUAL:", "MUSIC/SFX:", "TRANSITION:"):
            if line.startswith(key):
                d[key[:-1]] = line[len(key):].strip()
    return d


def check_episode(ep: dict, lang: str, errs: list, rows: list):
    name = os.path.basename(ep["path"])
    wps = CFG["wpm"][lang] / 60.0
    for e in ep["errors"]:
        errs.append(f"{name}: {e}")
    left = open(ep["path"], encoding="utf-8").read().count("«TR:")
    if left:
        errs.append(f"{name}: {left} untranslated «TR: …» placeholder(s) left from tr_skeleton.py")
    sc = ep["scenes"]
    if not sc:
        errs.append(f"{name}: no scenes found")
        return None
    # 1 continuity
    if sc[0]["start"] != 0:
        errs.append(f"{name}: first scene starts at {mm(sc[0]['start'])}, not 0:00")
    for i, s in enumerate(sc):
        if s["n"] != i + 1:
            errs.append(f"{name}: scene numbering jumps at scene {s['n']} (expected {i + 1})")
        if s["end"] <= s["start"]:
            errs.append(f"{name}: scene {s['n']} has no positive duration")
        if i and s["start"] != sc[i - 1]["end"]:
            errs.append(f"{name}: scene {s['n']} starts at {mm(s['start'])} but scene {sc[i - 1]['n']} ends at {mm(sc[i - 1]['end'])}")
        parts = [p.strip() for p in s["label"].split("+")]
        for p in parts:
            if p not in CFG["labels"]:
                errs.append(f"{name}: scene {s['n']} has unknown picture label {p!r}")
        if not s["has_ledger_line"]:
            errs.append(f"{name}: scene {s['n']} has no LEDGER line")
    total = sc[-1]["end"]
    m = re.search(r"(\d+)", ep["header"].get("length", ""))
    stated = int(m.group(1)) if m else None
    if stated is None:
        errs.append(f"{name}: header has no LENGTH")
    elif stated != total:
        errs.append(f"{name}: header says {stated} s but scenes end at {total} s")
    # 2 limits
    if not (CFG["episode_min_s"] <= total <= CFG["episode_max_s"]):
        errs.append(f"{name}: length {total} s is outside the planning limits {CFG['episode_min_s']}–{CFG['episode_max_s']} s")
    # 9 opening (analysis Decision 2): scene 1 lasts at most scene1_max_s seconds
    d1 = sc[0]["end"] - sc[0]["start"]
    if d1 > CFG["scene1_max_s"]:
        errs.append(f"{name}: scene 1 lasts {d1} s (Decision 2: at most {CFG['scene1_max_s']} s)")
    # 10 reconstructions (analysis Decision 10): at most a third of the episode; a mixed scene counts whole
    rec = sum(s["end"] - s["start"] for s in sc
              if "RECONSTRUCTION" in [p.strip() for p in s["label"].split("+")])
    if total and rec > total * CFG["reconstruction_share_max"] + 1e-6:
        errs.append(f"{name}: RECONSTRUCTION scenes fill {rec} s of {total} s (Decision 10: at most one third)")
    # 4 per-scene narration, 8 voice-over block
    nsc = [s for s in sc if epparse.narrated(s)]
    vo = ep["vo_lines"]
    if len(nsc) != len(vo):
        errs.append(f"{name}: {len(nsc)} narrated scenes but {len(vo)} voice-over lines")
    speech_total = 0.0
    wtotal = 0
    for s, v in zip(nsc, vo):
        dur = s["end"] - s["start"]
        speech = v["words"] / wps
        speech_total += speech
        wtotal += v["words"]
        if speech + v["pause"] > dur + 1e-6:
            errs.append(f"{name}: scene {s['n']} narration needs {speech:.1f} s + pauses {v['pause']:.1f} s but the scene lasts {dur} s ({v['words']} words)")
        if re.search(r"\d", epparse.BREAK_RE.sub("", v["text"])):
            errs.append(f"{name}: voice-over line for scene {s['n']} contains digits (write numbers as spoken)")
    if len(nsc) != len(vo):
        wtotal = sum(v["words"] for v in vo)
        speech_total = wtotal / wps
    pauses = sum(v["pause"] for v in vo) + ep["vo_breaks"]
    if speech_total + pauses > total + 1e-6:
        errs.append(f"{name}: speech {speech_total:.1f} s + pauses {pauses:.1f} s exceed the episode's {total} s")
    # 5 share
    share = speech_total / total if total else 0
    if share > CFG["narration_share_max"] + 1e-9:
        errs.append(f"{name}: narration fills {share:.1%} of the episode (limit {CFG['narration_share_max']:.0%})")
    m = re.search(r"(\d+)\s*(?:words|kelime)", ep["header"].get("narration", ""))
    if not m:
        errs.append(f"{name}: header NARRATION line has no word count")
    elif int(m.group(1)) != wtotal:
        errs.append(f"{name}: header says {m.group(1)} words, voice-over block has {wtotal}")
    head, foot = count_lines(ep["path"])
    if ep["header"].get("narration", "") and ep["header"]["narration"] != head.split(": ", 1)[1]:
        errs.append(f"{name}: header narration line is out of date; it should read \"{head[2:]}\" "
                    f"(run tools/tr_skeleton.py --fix-counts)")
    if ep.get("vo_footer", "") != foot:
        errs.append(f"{name}: voice-over footer is out of date; it should read \"{foot}\" "
                    f"(run tools/tr_skeleton.py --fix-counts)")
    rows.append((name, total, len(sc), wtotal, speech_total, share))
    return total


def main() -> int:
    edir = os.path.join(ROOT, "episodes")
    quiet = "--quiet" in sys.argv
    if "--episodes-dir" in sys.argv:
        edir = sys.argv[sys.argv.index("--episodes-dir") + 1]
    only = None
    if "--only" in sys.argv:
        only = {int(x) for x in re.findall(r"(\d+)", sys.argv[sys.argv.index("--only") + 1])}
    errs: list[str] = []
    out: list[str] = []
    totals = {}
    eps = {}
    for lang in ("en", "tr"):
        files = sorted(glob.glob(os.path.join(edir, f"ep[0-9][0-9].{lang}.md")))
        if only is not None:
            files = [f for f in files if int(re.search(r"ep(\d\d)\.", os.path.basename(f)).group(1)) in only]
        rows = []
        tot = 0
        eps[lang] = {}
        for f in files:
            ep = epparse.parse(f)
            num = int(re.search(r"ep(\d\d)\.", os.path.basename(f)).group(1))
            eps[lang][num] = ep
            t = check_episode(ep, lang, errs, rows)
            tot += t or 0
        totals[lang] = tot
        out.append(f"\n[{lang.upper()}] {len(files)} episodes · pace {CFG['wpm'][lang]} wpm")
        out.append(f"{'file':<12}{'length':>7}{'scenes':>8}{'words':>7}{'speech':>8}{'share':>7}")
        for name, total, nsc, w, sp, sh in rows:
            out.append(f"{name:<12}{total:>6}s{nsc:>8}{w:>7}{sp:>7.1f}s{sh:>7.0%}")
        out.append(f"TOTAL [{lang.upper()}]: {tot} s = {mm(tot)}  (planning limit {mm(CFG['series_max_s'])}, hard limit {mm(CFG['hard_series_max_s'])})")
        if tot > CFG["series_max_s"]:
            errs.append(f"[{lang}] planned total {mm(tot)} exceeds {mm(CFG['series_max_s'])}")
    # 6 identical structure
    nums = sorted(set(eps["en"]) | set(eps["tr"]))
    for n in nums:
        a, b = eps["en"].get(n), eps["tr"].get(n)
        if a is None or b is None:
            errs.append(f"ep{n:02d}: missing {'English' if a is None else 'Turkish'} file")
            continue
        sa = [(s["n"], s["start"], s["end"], s["label"]) for s in a["scenes"]]
        sb = [(s["n"], s["start"], s["end"], s["label"]) for s in b["scenes"]]
        if sa != sb:
            errs.append(f"ep{n:02d}: English and Turkish scene numbers/timings/labels differ")
        na = [s["n"] for s in a["scenes"] if epparse.narrated(s)]
        nb = [s["n"] for s in b["scenes"] if epparse.narrated(s)]
        if na != nb:
            errs.append(f"ep{n:02d}: narrated scenes differ between languages (EN {na} / TR {nb})")
        la = [sorted(s["ledger"]) for s in a["scenes"]]
        lb = [sorted(s["ledger"]) for s in b["scenes"]]
        if la != lb:
            errs.append(f"ep{n:02d}: scene LEDGER lines differ between languages")
        # production directions are written in English in both files and must be the same words
        for sa_, sb_ in zip(a["scenes"], b["scenes"]):
            da, db = directions(sa_), directions(sb_)
            for key in da:
                if da[key] != db.get(key):
                    errs.append(f"ep{n:02d}: scene {sa_['n']} {key} differs between the English and Turkish files")
    if only is not None:
        if not quiet:
            print("\n".join(out))
        print()
        if errs:
            print(f"FAILURES ({len(errs)}):")
            for e in errs:
                print("  -", e)
            return 1
        print(f"PARTIAL LENGTH CHECK PASSED for episodes {sorted(only)} (series total and month coverage not checked in this mode).")
        return 0
    if nums and nums != list(range(nums[0], nums[0] + len(nums))):
        errs.append(f"episode numbers are not consecutive: {nums}")
    # 7 month coverage (from the English files; Turkish must state the same)
    first, last = month_index(CFG["first_month"]), month_index(CFG["last_month"])
    covered_until = None
    prev_start = None
    cov_ok = True
    for n in nums:
        a, b = eps["en"].get(n), eps["tr"].get(n)
        if a is None or b is None:
            continue
        try:
            ca = parse_covers(a["header"].get("covers", ""))
            cb = parse_covers(b["header"].get("covers", ""))
        except ValueError as e:
            errs.append(f"ep{n:02d}: {e}")
            cov_ok = False
            continue
        if ca != cb:
            errs.append(f"ep{n:02d}: COVERS / KAPSAM differ between languages")
        if ca is None:
            if covered_until is not None:
                errs.append(f"ep{n:02d}: a background episode follows a wartime episode")
            continue
        s, e = ca
        if e < s:
            errs.append(f"ep{n:02d}: COVERS ends before it starts")
        if covered_until is None:
            if s != first:
                errs.append(f"ep{n:02d}: first wartime episode starts at month index {s}, not {CFG['first_month']}")
        else:
            if s > covered_until + 1:
                errs.append(f"ep{n:02d}: month gap before this episode")
                cov_ok = False
            if s < prev_start:
                errs.append(f"ep{n:02d}: starts earlier than the previous episode (order of time broken)")
        prev_start = s
        covered_until = e if covered_until is None else max(covered_until, e)
    if covered_until is None:
        errs.append("no wartime episodes found")
    elif covered_until < last:
        y, m_ = divmod(covered_until, 12)
        out.append(f"\nMONTH COVERAGE: reaches {y}-{m_ + 1:02d}; the series must reach {CFG['last_month']} (incomplete)")
        errs.append(f"months are covered only up to {y}-{m_ + 1:02d}")
    elif cov_ok:
        out.append(f"\nMONTH COVERAGE: every month from {CFG['first_month']} to {CFG['last_month']} is covered, in order ({last - first + 1} months)")
    if not quiet:
        print("\n".join(out))
    print()
    if errs:
        print(f"FAILURES ({len(errs)}):")
        for e in errs:
            print("  -", e)
        return 1
    print("LENGTH CHECK PASSED: timings continuous; every episode 62–88 s; total within limit; "
          "narration fits every scene and stays within 85%; EN and TR identical in structure; all months covered.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
