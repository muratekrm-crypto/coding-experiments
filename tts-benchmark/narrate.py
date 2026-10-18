#!/usr/bin/env python3
"""Turn website text into narration audio with the benchmark's winning setup.

    python -I narrate.py page.md -o page.mp3
    python -I narrate.py content/ -o audio/            # every .txt/.md file
    python -I narrate.py page.txt -o page.mp3 --voice kokoro-misaki:am_michael --speed 0.95

The text is cleaned of Markdown, normalised (dates, numbers, abbreviations; see
normalize.py), synthesised paragraph by paragraph, joined with short pauses and
written as a loudness-normalised MP3 (-16 LUFS, the usual target for web audio).
Any voice from bench.py works, e.g. "supertonic3:M1" or "piper:en_GB-cori-high".
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parent))  # `python -I` drops it

import bench  # noqa: E402
from normalize import normalize  # noqa: E402

DEFAULT_VOICE = "kokoro-misaki:bm_george"


def markdown_to_text(md: str) -> str:
    md = re.sub(r"```.*?```", "", md, flags=re.S)           # code blocks
    md = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", md)            # images
    md = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", md)        # links -> text
    md = re.sub(r"^\s{0,3}#{1,6}\s*(.+?)\s*#*$", r"\1.", md, flags=re.M)  # headings
    md = re.sub(r"^\s*[-*+]\s+", "", md, flags=re.M)        # bullets
    md = re.sub(r"[*_`>]", "", md)
    return md


def paragraphs(text: str) -> list[str]:
    parts = [re.sub(r"\s+", " ", p).strip() for p in re.split(r"\n\s*\n", text)]
    return [p for p in parts if p]


def find_voice(spec: str) -> dict:
    engine, _, name = spec.partition(":")
    for v in bench.all_voices():
        if v["engine"] == engine and v["voice"] == name:
            return v
    raise SystemExit(f"unknown voice {spec!r}; see bench.all_voices()")


def narrate(text: str, tts, v: dict, speed: float, pause: float) -> tuple[np.ndarray, int]:
    pieces, sr = [], 24000
    for para in paragraphs(text):
        g = bench.generation_config(v, bench.load_reference())
        g.speed = speed
        audio = tts.generate(normalize(para), g)
        sr = audio.sample_rate
        pieces += [np.asarray(audio.samples, dtype=np.float32), np.zeros(int(pause * sr), np.float32)]
    return (np.concatenate(pieces) if pieces else np.zeros(0, np.float32)), sr


def write_mp3(samples: np.ndarray, sr: int, out: Path, bitrate: str) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
        sf.write(tmp.name, samples, sr, subtype="PCM_16")
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp.name,
                        "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", str(sr), "-ac", "1",
                        "-c:a", "libmp3lame", "-b:a", bitrate, str(out)], check=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input", type=Path, help="a .txt/.md file or a folder of them")
    ap.add_argument("-o", "--output", type=Path, required=True, help="output .mp3 (or folder for folder input)")
    ap.add_argument("--voice", default=DEFAULT_VOICE, help=f"engine:voice (default {DEFAULT_VOICE})")
    ap.add_argument("--speed", type=float, default=1.0, help="0.9 = 10%% slower")
    ap.add_argument("--pause", type=float, default=0.6, help="seconds of silence between paragraphs")
    ap.add_argument("--bitrate", default="96k")
    args = ap.parse_args()

    v = find_voice(args.voice)
    _, make = bench.engine_factory(v)
    tts = make()
    if args.input.is_dir():
        jobs = [(f, args.output / f.relative_to(args.input).with_suffix(".mp3"))
                for f in sorted(args.input.rglob("*")) if f.suffix in (".txt", ".md")]
    else:
        jobs = [(args.input, args.output)]
    for src, dst in jobs:
        text = src.read_text(encoding="utf-8")
        if src.suffix == ".md":
            text = markdown_to_text(text)
        samples, sr = narrate(text, tts, v, args.speed, args.pause)
        write_mp3(samples, sr, dst, args.bitrate)
        print(f"{dst}  ({len(samples) / sr:.1f}s)")


if __name__ == "__main__":
    main()
