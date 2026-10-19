#!/usr/bin/env python3
"""Builds the benchmark page, Markdown docs and CSV template from data/benchmark.json.

Usage:
    python3 build.py                     # writes benchmark.html, KRITERLER.md, TEST-PROMPTLARI.md, puanlama-sablonu.csv
    python3 build.py --artifact OUT.html # also writes the page as a fragment for publishing as a claude.ai Artifact
"""
import argparse
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent
GENERATED_NOTE = "> Bu dosya `data/benchmark.json` dosyasından `build.py` ile üretilir. Değişiklikleri JSON dosyasında yapıp `python3 build.py` çalıştırın."
TYPE_LABEL = {"t2v": "Metinden video", "i2v": "Görselden video", "multi": "Çok çekim"}
KIND_LABEL = {"output": "Klip başına 1–5", "calc": "Otomatik hesap", "features": "Kontrol listesi", "off": "Kapalı"}


def load():
    return json.loads((ROOT / "data" / "benchmark.json").read_text(encoding="utf-8"))


def tr_num(x, digits=1):
    return f"{x:.{digits}f}".replace(".", ",")


def pct(x):
    return "%" + tr_num(x * 100, 1)


def weights(data):
    active = [c for c in data["criteria"] if c["kind"] != "off" and c["importance"] > 0]
    return active, sum(c["importance"] for c in active)


def is_gate(c, data):
    return c["kind"] != "off" and c["importance"] > 0 and c["importance"] >= data["defaults"]["gateMinImportance"]


# ---------- page ----------

def build_fragment(data):
    template = (ROOT / "src" / "app.html").read_text(encoding="utf-8")
    blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    if template.count("__BENCH_DATA__") != 1:
        raise SystemExit("src/app.html must contain exactly one __BENCH_DATA__ placeholder")
    return template.replace("__BENCH_DATA__", blob)


def build_standalone(fragment):
    head, body = fragment.split("<!--HEAD-END-->", 1)
    return (
        "<!doctype html>\n<html lang=\"tr\">\n<head>\n<meta charset=\"utf-8\">\n"
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n"
        + head.strip()
        + "\n</head>\n<body>\n"
        + body.strip()
        + "\n</body>\n</html>\n"
    )


# ---------- KRITERLER.md ----------

def build_criteria_md(data):
    active, total = weights(data)
    d = data["defaults"]
    groups = {g["id"]: g["name"] for g in data["groups"]}
    tests_for = {c["id"]: [t["id"] for t in data["tests"] if c["id"] in t["criteria"]] for c in data["criteria"]}
    gates = [c for c in data["criteria"] if is_gate(c, data)]
    out = [
        "# Kriterler ve puanlama rehberi",
        "",
        GENERATED_NOTE,
        "",
        f"Toplam ağırlık **{total}** (önem puanlarınızın toplamı). Bir kriterin ağırlığı = önem ÷ {total}.",
        f"**{len(gates)} eleme kriteri** var: önem ≥ {d['gateMinImportance']} olan bir kriterde ortalaması "
        f"{tr_num(d['gateThreshold'])} puanın altında kalan model elenir.",
        "",
        "## Kategori ağırlıkları",
        "",
        "| Kategori | Kriter sayısı | Önem toplamı | Pay | Eleme kriteri |",
        "|---|---:|---:|---:|---:|",
    ]
    for g in data["groups"]:
        cs = [c for c in active if c["group"] == g["id"]]
        w = sum(c["importance"] for c in cs)
        out.append(f"| {g['id']} · {g['name']} | {len(cs)} | {w} | {pct(w / total)} | {sum(is_gate(c, data) for c in cs)} |")
    out += [
        "",
        "## Tüm kriterler",
        "",
        "| No | Kriter | Kategori | Önem | Ağırlık | Ölçüm | Eleme |",
        "|---:|---|---|---:|---:|---|:---:|",
    ]
    for c in data["criteria"]:
        w = pct(c["importance"] / total) if c["importance"] and c["kind"] != "off" else "—"
        out.append(
            f"| {c['id']} | {c['name']} | {c['group']} | {c['importance']} | {w} | {KIND_LABEL[c['kind']]} | "
            f"{'ELEME' if is_gate(c, data) else ''} |"
        )
    out += ["", "## Puan ölçeği (1–5)", ""]
    for s in data["scale"]:
        out.append(f"- **{s['score']} · {s['label']}:** {s['desc']}")
    out += [
        "",
        "Rehberde her kriter için 5, 3 ve 1 puanın tarifi var; 4 ve 2 ara değerlerdir.",
        "",
        "## Klip başına puanlanan kriterler",
    ]
    for g in data["groups"]:
        cs = [c for c in data["criteria"] if c["group"] == g["id"] and c["kind"] == "output"]
        if not cs:
            continue
        out += ["", f"### {g['id']} · {groups[g['id']]}"]
        for c in cs:
            gate = " · **ELEME**" if is_gate(c, data) else ""
            out += [
                "",
                f"**{c['id']}. {c['name']}** (önem {c['importance']}{gate})  ",
                f"{c['question']}",
                "",
                f"- **5:** {c['anchors']['5']}",
                f"- **3:** {c['anchors']['3']}",
                f"- **1:** {c['anchors']['1']}",
                f"- Testler: {', '.join(tests_for[c['id']])}",
            ]
    out += ["", "## Otomatik hesaplanan kriterler", ""]
    info = data["thresholdInfo"]
    for c in data["criteria"]:
        if c["kind"] != "calc":
            continue
        th = d["thresholds"][c["calc"]]
        i = info[c["calc"]]
        sym = "≤" if i["dir"] == "le" else "≥"
        if c["calc"] in ("hit", "refusal"):
            vals = [pct(v) for v in th]
        elif c["calc"] == "cost":
            vals = ["$" + tr_num(v, 2) for v in th]
        else:
            vals = [tr_num(v, 0) + " dk" for v in th]
        gate = " · **ELEME**" if is_gate(c, data) else ""
        out += [
            f"**{c['id']}. {c['name']}** (önem {c['importance']}{gate})  ",
            c["method"],
            "",
            "| Puan | 5 | 4 | 3 | 2 | 1 |",
            "|---|---|---|---|---|---|",
            f"| {i['label']} | {sym} {vals[0]} | {sym} {vals[1]} | {sym} {vals[2]} | {sym} {vals[3]} | diğer |",
            "",
        ]
    out += ["## Kontrol listesiyle hesaplanan kriterler", ""]
    for c in data["criteria"]:
        if c["kind"] != "features":
            continue
        gate = " · **ELEME**" if is_gate(c, data) else ""
        out += [f"**{c['id']}. {c['name']}** (önem {c['importance']}{gate})  ", c["method"], ""]
        out += [f"- [ ] {f}" for f in c["features"]]
        out.append("")
    off = [c for c in data["criteria"] if c["kind"] == "off"]
    if off:
        out += ["## Puana katılmayan kriterler", ""]
        for c in off:
            out.append(f"- **{c['id']}. {c['name']}:** {c['method']}")
        out.append("")
    return "\n".join(out)


# ---------- TEST-PROMPTLARI.md ----------

def build_tests_md(data):
    crit = {c["id"]: c for c in data["criteria"]}
    core = [t for t in data["tests"] if t["core"]]
    out = [
        "# Test prompt'ları",
        "",
        GENERATED_NOTE,
        "",
        f"{len(data['tests'])} test var: {len(core)} çekirdek, {len(data['tests']) - len(core)} ek. "
        "Önce çekirdek testlerle tüm adayları eleyin, sonra finalistleri tüm testlerle değerlendirin.",
        "",
        "## Test kuralları",
        "",
    ]
    out += [f"- {p}" for p in data["protocol"]]
    out += [
        "",
        "## Test listesi",
        "",
        "| ID | Test | Tarih | Tür | Dil | Set |",
        "|---|---|---|---|---|---|",
    ]
    for t in data["tests"]:
        out.append(f"| {t['id']} | {t['title']} | {t['date']} | {TYPE_LABEL[t['type']]} | {t['lang']} | {'Çekirdek' if t['core'] else 'Ek'} |")
    for t in data["tests"]:
        out += [
            "",
            f"## {t['id']} · {t['title']}",
            "",
            f"**{t['date']}** · {TYPE_LABEL[t['type']]} · {'Türkçe' if t['lang'] == 'TR' else 'İngilizce'} prompt · "
            f"{'Çekirdek' if t['core'] else 'Ek test'}",
            "",
            f"- **Ölçtüğü:** {t['purpose']}",
            f"- **Ayarlar:** {t['settings']}",
        ]
        if t.get("input"):
            out.append(f"- **Girdi:** {t['input']}")
        if t["type"] == "multi":
            out += ["", "Karakter tanımı (her çekimin başına eklenir):", "", "```text", t["character"], "```"]
            for s in t["shots"]:
                out += ["", f"{s['label']}:", "", "```text", t["character"] + " " + s["prompt"], "```"]
        else:
            out += ["", "```text", t["prompt"], "```"]
        if t.get("note"):
            out += ["", f"> {t['note']}"]
        names = ", ".join(f"{i} {crit[i]['name']}" for i in t["criteria"])
        out += ["", f"**Puanlanan kriterler:** {names}", "", "**Kontrol listesi:**", ""]
        out += [f"- [ ] {x}" for x in t["checklist"]]
    out.append("")
    return "\n".join(out)


# ---------- puanlama-sablonu.csv ----------

def build_csv(data):
    outs = [c for c in data["criteria"] if c["kind"] == "output" and c["importance"] > 0]
    head = ["model", "test", "test_adi", "uretim", "degerlendiren", "durum (Üretildi/Sulandırıldı/Reddedildi)", "yayina_uygun (evet/hayır)"]
    head += [f"k{c['id']} {c['name']}" for c in outs] + ["not"]
    rows = [head]
    for t in data["tests"]:
        for gen in range(1, data["defaults"]["gensPerTest"] + 1):
            row = ["", t["id"], t["title"], str(gen), "", "", ""]
            row += ["" if c["id"] in t["criteria"] else "-" for c in outs]
            row.append("")
            rows.append(row)

    def cell(v):
        return '"' + v.replace('"', '""') + '"' if any(ch in v for ch in ';"\n') else v

    return "﻿" + "\n".join(";".join(cell(v) for v in r) for r in rows) + "\n"


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--artifact", type=pathlib.Path, help="also write the page fragment used for claude.ai Artifact publishing")
    args = ap.parse_args()
    data = load()
    fragment = build_fragment(data)
    (ROOT / "benchmark.html").write_text(build_standalone(fragment), encoding="utf-8")
    (ROOT / "KRITERLER.md").write_text(build_criteria_md(data), encoding="utf-8")
    (ROOT / "TEST-PROMPTLARI.md").write_text(build_tests_md(data), encoding="utf-8")
    (ROOT / "puanlama-sablonu.csv").write_text(build_csv(data), encoding="utf-8")
    if args.artifact:
        args.artifact.write_text(fragment.replace("<!--HEAD-END-->\n", ""), encoding="utf-8")
    print("built: benchmark.html, KRITERLER.md, TEST-PROMPTLARI.md, puanlama-sablonu.csv" + (f", {args.artifact}" if args.artifact else ""))


if __name__ == "__main__":
    main()
