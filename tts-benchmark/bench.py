#!/usr/bin/env python3
"""Benchmark open-source TTS engines for English WWII narration.

Everything runs on CPU, and every model comes from a GitHub release
(see fetch_models.sh). Subcommands:

  prep     trim the zero-shot reference voice and transcribe it
  synth    synthesise the test passages for each engine/voice (sherpa-onnx;
           "kokoro-misaki" runs the same Kokoro weights with onnxruntime + misaki)
  eval     transcribe with NVIDIA Parakeet TDT 0.6B v2, score with UTMOS22
  rescore  recompute WER/term hits from the stored transcripts
  report   aggregate metrics per voice into results/<round>.{csv,json,md}
  samples  export loudness-normalised MP3s for listening

Examples:
  python -I bench.py synth --round screen --passages p1_war_begins
  python -I bench.py synth --round final --normalize --voices "kokoro-misaki:af_heart" "piper:*"
  python -I bench.py eval --round final && python -I bench.py report --round final
"""

from __future__ import annotations

import argparse
import csv
import fnmatch
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))  # `python -I` leaves the script directory off sys.path

from normalize import normalize  # noqa: E402

MODELS = Path(os.environ.get("TTS_MODELS", "/home/user/tts-work/models"))
WORK = Path(os.environ.get("TTS_WORK", "/home/user/tts-work/runs"))
THREADS = int(os.environ.get("TTS_THREADS", "4"))
PASSAGES = HERE / "texts" / "passages.json"
RESULTS = HERE / "results"


def pkg(name: str) -> Path:
    """Release archives extract to <MODELS>/<name>/<name>/."""
    return MODELS / name / name


# --------------------------------------------------------------------------
# Voices
# --------------------------------------------------------------------------

# Speaker ids of the English voices in kokoro-multi-lang-v1_0 (sid == index).
KOKORO_EN = [
    "af_alloy", "af_aoede", "af_bella", "af_heart", "af_jessica", "af_kore",
    "af_nicole", "af_nova", "af_river", "af_sarah", "af_sky", "am_adam",
    "am_echo", "am_eric", "am_fenrir", "am_liam", "am_michael", "am_onyx",
    "am_puck", "am_santa", "bf_alice", "bf_emma", "bf_isabella", "bf_lily",
    "bm_daniel", "bm_fable", "bm_george", "bm_lewis",
]
# voice.bin rows are the style files sorted by name.
SUPERTONIC = [f"F{i}" for i in range(1, 6)] + [f"M{i}" for i in range(1, 6)]
KITTEN = [
    "expr-voice-2-m", "expr-voice-2-f", "expr-voice-3-m", "expr-voice-3-f",
    "expr-voice-4-m", "expr-voice-4-f", "expr-voice-5-m", "expr-voice-5-f",
]
PIPER = [
    ("en_US-ryan-high", "M", "US"),
    ("en_US-lessac-high", "F", "US"),
    ("en_GB-alan-medium", "M", "UK"),
    ("en_GB-cori-high", "F", "UK"),
]


def kokoro_voice(engine: str, name: str) -> dict:
    return dict(engine=engine, voice=name, sid=KOKORO_EN.index(name),
                gender="F" if name[1] == "f" else "M",
                accent="US" if name[0] == "a" else "UK")


def all_voices() -> list[dict]:
    voices = [kokoro_voice("kokoro", n) for n in KOKORO_EN]
    voices += [kokoro_voice("kokoro-misaki", n) for n in KOKORO_EN]
    voices += [kokoro_voice("kokoro-int8", n) for n in ("af_heart", "bm_george")]
    voices += [dict(engine="supertonic3", voice=n, sid=i, gender=n[0], accent="?")
               for i, n in enumerate(SUPERTONIC)]
    voices += [dict(engine="kitten-mini", voice=n, sid=i, gender=n[-1].upper(), accent="US")
               for i, n in enumerate(KITTEN)]
    voices += [dict(engine="piper", voice=n, sid=0, gender=g, accent=a) for n, g, a in PIPER]
    voices += [dict(engine="matcha", voice="ljspeech", sid=0, gender="F", accent="US")]
    voices += [dict(engine=e, voice="bria", sid=0, gender="F", accent="?")
               for e in ("pocket-int8", "pocket-fp32", "zipvoice")]
    return voices


def select_voices(patterns: list[str] | None) -> list[dict]:
    voices = all_voices()
    if not patterns:
        return voices
    return [v for v in voices
            if any(fnmatch.fnmatch(f"{v['engine']}:{v['voice']}", p) for p in patterns)]


def voice_dir(round_name: str, v: dict) -> Path:
    return WORK / round_name / f"{v['engine']}__{v['voice']}"


# --------------------------------------------------------------------------
# Engines (sherpa-onnx)
# --------------------------------------------------------------------------

def tts_config(v: dict):
    """Return (cache_key, OfflineTtsConfig) for a voice."""
    import sherpa_onnx as so

    e = v["engine"]
    common = dict(num_threads=THREADS, provider="cpu", debug=False)
    if e in ("kokoro", "kokoro-int8"):
        d = pkg("kokoro-multi-lang-v1_0" if e == "kokoro" else "kokoro-int8-multi-lang-v1_0")
        uk = v["accent"] == "UK"
        # sherpa-onnx 1.13.8 phonemises English with espeak-ng whenever a
        # language is set, and the model metadata always sets one, so the
        # lexicon below is effectively unused (see engine "kokoro-misaki").
        model = so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(
            model=str(d / ("model.onnx" if e == "kokoro" else "model.int8.onnx")),
            voices=str(d / "voices.bin"),
            tokens=str(d / "tokens.txt"),
            data_dir=str(d / "espeak-ng-data"),
            lexicon=str(d / ("lexicon-gb-en.txt" if uk else "lexicon-us-en.txt")),
            lang="en-gb-x-rp" if uk else "en-us",  # espeak-ng voice names
        ), **common)
        key = (e, uk)
    elif e == "kitten-mini":
        d = pkg("kitten-mini-en-v0_8")
        model = so.OfflineTtsModelConfig(kitten=so.OfflineTtsKittenModelConfig(
            model=str(d / "model.onnx"),
            voices=str(d / "voices.bin"),
            tokens=str(d / "tokens.txt"),
            data_dir=str(d / "espeak-ng-data"),
        ), **common)
        key = (e,)
    elif e == "piper":
        d = pkg(f"vits-piper-{v['voice']}")
        model = so.OfflineTtsModelConfig(vits=so.OfflineTtsVitsModelConfig(
            model=str(d / f"{v['voice']}.onnx"),
            tokens=str(d / "tokens.txt"),
            data_dir=str(d / "espeak-ng-data"),
        ), **common)
        key = (e, v["voice"])
    elif e == "matcha":
        d = pkg("matcha-icefall-en_US-ljspeech")
        model = so.OfflineTtsModelConfig(matcha=so.OfflineTtsMatchaModelConfig(
            acoustic_model=str(d / "model-steps-3.onnx"),
            vocoder=str(MODELS / "vocos-22khz-univ" / "vocos-22khz-univ.onnx"),
            tokens=str(d / "tokens.txt"),
            data_dir=str(d / "espeak-ng-data"),
        ), **common)
        key = (e,)
    elif e == "supertonic3":
        d = pkg("sherpa-onnx-supertonic-3-tts-int8-2026-05-11")
        model = so.OfflineTtsModelConfig(supertonic=so.OfflineTtsSupertonicModelConfig(
            duration_predictor=str(d / "duration_predictor.int8.onnx"),
            text_encoder=str(d / "text_encoder.int8.onnx"),
            vector_estimator=str(d / "vector_estimator.int8.onnx"),
            vocoder=str(d / "vocoder.int8.onnx"),
            tts_json=str(d / "tts.json"),
            unicode_indexer=str(d / "unicode_indexer.bin"),
            voice_style=str(d / "voice.bin"),
        ), **common)
        key = (e,)
    elif e in ("pocket-int8", "pocket-fp32"):
        q = ".int8" if e == "pocket-int8" else ""
        d = pkg(f"sherpa-onnx-pocket-tts{'-int8' if q else ''}-2026-01-26")
        model = so.OfflineTtsModelConfig(pocket=so.OfflineTtsPocketModelConfig(
            lm_flow=str(d / f"lm_flow{q}.onnx"),
            lm_main=str(d / f"lm_main{q}.onnx"),
            encoder=str(d / "encoder.onnx"),
            decoder=str(d / f"decoder{q}.onnx"),
            text_conditioner=str(d / "text_conditioner.onnx"),
            vocab_json=str(d / "vocab.json"),
            token_scores_json=str(d / "token_scores.json"),
        ), **common)
        key = (e,)
    elif e == "zipvoice":
        d = pkg("sherpa-onnx-zipvoice-distill-int8-zh-en-emilia")
        model = so.OfflineTtsModelConfig(zipvoice=so.OfflineTtsZipvoiceModelConfig(
            tokens=str(d / "tokens.txt"),
            encoder=str(d / "encoder.int8.onnx"),
            decoder=str(d / "decoder.int8.onnx"),
            data_dir=str(d / "espeak-ng-data"),
            lexicon=str(d / "lexicon.txt"),
            vocoder=str(MODELS / "vocos_24khz" / "vocos_24khz.onnx"),
        ), **common)
        key = (e,)
    else:
        raise ValueError(f"unknown engine {e}")
    return key, so.OfflineTtsConfig(model=model)


def load_tokens(path: Path) -> dict[str, int]:
    vocab = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        sym, _, idx = line.rpartition(" ")
        if idx.isdigit():
            vocab[sym if sym else " "] = int(idx)
    return vocab


def chunk_phonemes(phonemes: str, limit: int = 500) -> list[str]:
    """Pack sentences into chunks below Kokoro's 510-token context."""
    import re

    chunks, cur = [], ""
    for sent in re.split(r"(?<=[.!?])\s+", phonemes.strip()):
        while len(sent) > limit:  # very long sentence: cut at the last comma/space
            cut = max(sent.rfind(", ", 0, limit), sent.rfind(" ", 0, limit))
            cut = cut if cut > 0 else limit
            chunks.append(sent[:cut + 1].strip())
            sent = sent[cut + 1:].strip()
        if cur and len(cur) + 1 + len(sent) > limit:
            chunks.append(cur)
            cur = sent
        else:
            cur = f"{cur} {sent}".strip()
    if cur:
        chunks.append(cur)
    return chunks


class KokoroMisaki:
    """Kokoro v1.0 with its official G2P (misaki + espeak-ng fallback), i.e. the
    text pipeline of hexgrad/kokoro, running the same ONNX weights as "kokoro"."""

    sample_rate = 24000

    def __init__(self, british: bool):
        import onnxruntime as ort
        from misaki import en, espeak

        d = pkg("kokoro-multi-lang-v1_0")
        self.g2p = en.G2P(trf=False, british=british, fallback=espeak.EspeakFallback(british=british))
        self.vocab = load_tokens(d / "tokens.txt")
        self.voices = np.fromfile(d / "voices.bin", dtype=np.float32).reshape(-1, 510, 1, 256)
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = THREADS
        self.sess = ort.InferenceSession(str(d / "model.onnx"), opts, providers=["CPUExecutionProvider"])

    def generate(self, text: str, g):
        from types import SimpleNamespace

        phonemes, _ = self.g2p(text)
        pieces = []
        for chunk in chunk_phonemes(phonemes):
            ids = [self.vocab[c] for c in chunk if c in self.vocab]
            if not ids:
                continue
            style = self.voices[g.sid, min(len(ids) - 1, 509)]  # hexgrad: pack[len(ps) - 1]
            audio = self.sess.run(None, {
                "tokens": np.array([[0, *ids, 0]], dtype=np.int64),
                "style": style.astype(np.float32),
                "speed": np.array([g.speed], dtype=np.float32),
            })[0]
            # each chunk carries its own lead-in/out silence; cap it so pauses at
            # chunk joins match the model's pauses between sentences
            pieces.append(trim_edges(np.asarray(audio, dtype=np.float32).reshape(-1), self.sample_rate))
        samples = np.concatenate(pieces) if pieces else np.zeros(0, np.float32)
        return SimpleNamespace(samples=samples, sample_rate=self.sample_rate)


def engine_factory(v: dict):
    """Return (cache_key, constructor) for the engine that speaks voice v."""
    if v["engine"] == "kokoro-misaki":
        uk = v["accent"] == "UK"
        return ("kokoro-misaki", uk), lambda: KokoroMisaki(british=uk)

    import sherpa_onnx as so

    key, cfg = tts_config(v)

    def make():
        if not cfg.validate():
            raise SystemExit(f"invalid config for {v}")
        return so.OfflineTts(cfg)

    return key, make


def generation_config(v: dict, ref: dict | None):
    import sherpa_onnx as so

    g = so.GenerationConfig()
    g.sid = v["sid"]
    g.speed = 1.0
    e = v["engine"]
    if e == "supertonic3":
        g.num_steps = 8  # value used by the upstream example
        g.extra = {"lang": "en"}
    elif e.startswith("pocket") or e == "zipvoice":
        g.reference_audio = ref["samples"]
        g.reference_sample_rate = ref["sample_rate"]
        if e == "zipvoice":
            g.reference_text = ref["text"]
            g.num_steps = 4
        else:
            g.num_steps = 5
            g.extra = {"seed": "42"}
    return g


def load_reference() -> dict | None:
    wav, txt = WORK / "refs" / "bria_ref.wav", WORK / "refs" / "bria_ref.txt"
    if not wav.exists():
        return None
    x, sr = sf.read(wav, dtype="float32")
    return dict(samples=x, sample_rate=sr, text=txt.read_text().strip())


# --------------------------------------------------------------------------
# Evaluation helpers
# --------------------------------------------------------------------------

def load_passages(ids: list[str] | None = None) -> list[dict]:
    passages = json.loads(PASSAGES.read_text())
    return [p for p in passages if not ids or p["id"] in ids]


def resample(x: np.ndarray, sr: int, target: int = 16000) -> np.ndarray:
    if sr == target:
        return x.astype(np.float32)
    from math import gcd
    from scipy.signal import resample_poly

    g = gcd(sr, target)
    return resample_poly(x, target // g, sr // g).astype(np.float32)


def frame_db(x: np.ndarray, sr: int, hop_s: float = 0.02) -> np.ndarray:
    hop = int(sr * hop_s)
    n = len(x) // hop
    frames = x[: n * hop].reshape(n, hop)
    return 20 * np.log10(np.sqrt(np.mean(frames ** 2, axis=1)) + 1e-9)


def pause_stats(x: np.ndarray, sr: int) -> dict:
    """Speech span (leading/trailing silence trimmed) and longest inner pause."""
    db = frame_db(x, sr)
    if db.size == 0:
        return dict(speech_seconds=0.0, longest_pause=0.0)
    voiced = db > max(db.max() - 40.0, -60.0)
    idx = np.flatnonzero(voiced)
    if idx.size == 0:
        return dict(speech_seconds=0.0, longest_pause=0.0)
    inner = ~voiced[idx[0]: idx[-1] + 1]
    longest = run = 0
    for silent in inner:
        run = run + 1 if silent else 0
        longest = max(longest, run)
    return dict(speech_seconds=(idx[-1] - idx[0] + 1) * 0.02, longest_pause=longest * 0.02)


def trim_edges(x: np.ndarray, sr: int, keep: float = 0.3) -> np.ndarray:
    """Keep at most `keep` seconds of silence before and after the speech."""
    db = frame_db(x, sr, 0.01)
    voiced = np.flatnonzero(db > max(db.max(initial=-120.0) - 40.0, -60.0))
    if voiced.size == 0:
        return x
    hop = int(sr * 0.01)
    start = max(0, voiced[0] * hop - int(keep * sr))
    end = min(len(x), (voiced[-1] + 1) * hop + int(keep * sr))
    return x[start:end]


def quietest_point(x: np.ndarray, sr: int, lo: float, hi: float) -> int:
    db = frame_db(x, sr)
    a, b = int(lo / 0.02), min(int(hi / 0.02), len(db))
    if b <= a:
        return len(x)
    return int((a + int(np.argmin(db[a:b]))) * 0.02 * sr)


def split_for_mos(x16: np.ndarray, target_s: float = 10.0) -> list[np.ndarray]:
    """Cut long audio into ~10 s pieces at the quietest nearby frame (UTMOS is
    trained on utterance-length clips)."""
    sr, chunks, start = 16000, [], 0
    while len(x16) - start > (target_s + 4) * sr:
        cut = start + quietest_point(x16[start:], sr, target_s - 2, target_s + 2)
        chunks.append(x16[start:cut])
        start = cut
    chunks.append(x16[start:])
    return [c for c in chunks if len(c) > sr // 2]


MONTHS_LC = ("january|february|march|april|may|june|july|august|september|"
             "october|november|december")


class TextScorer:
    """Word error rate and key-term hits between a reference and an ASR transcript."""

    def __init__(self):
        from whisper_normalizer.english import EnglishTextNormalizer

        self._norm = EnglishTextNormalizer()

    def norm(self, text: str) -> str:
        # Whisper's normaliser expands "'s" to "is"; keep possessives as one word,
        # and treat "7th"/"7" and "V E"/"VE" as the same reading.
        text = re.sub(r"['’]s\b", "s", text)
        text = self._norm(text)
        text = re.sub(r"\b(\d+)(?:st|nd|rd|th)\b", r"\1", text)
        # the ASR writes "the sixth of June" as "6 June"
        text = re.sub(rf"\bthe (\d+) of ({MONTHS_LC})\b", r"\1 \2", text)
        return re.sub(r"\bv e\b", "ve", text)

    def term_hits(self, groups: list[list[str]], hyp_norm: str) -> list[bool]:
        padded = f" {hyp_norm} "
        squashed = hyp_norm.replace(" ", "")
        hits = []
        for variants in groups:
            ok = False
            for t in variants:
                tn = self.norm(t)
                if f" {tn} " in padded or (len(tn) > 5 and tn.replace(" ", "") in squashed):
                    ok = True
                    break
            hits.append(ok)
        return hits

    def score(self, ref_text: str, hyp: str, terms: list[list[str]]) -> dict:
        import jiwer

        ref_n, hyp_n = self.norm(ref_text), self.norm(hyp)
        w = jiwer.process_words(ref_n, hyp_n)
        hits = self.term_hits(terms, hyp_n)
        return dict(
            ref_words=w.hits + w.substitutions + w.deletions,
            sub=w.substitutions, dele=w.deletions, ins=w.insertions,
            wer=round(w.wer, 4),
            terms_total=len(hits), terms_hit=int(sum(hits)),
            terms_missed=[g[0] for g, h in zip(terms, hits) if not h],
        )


class Scorer(TextScorer):
    def __init__(self):
        import sherpa_onnx as so
        import torch
        from speechmos.utmos22.strong.model import UTMOS22Strong

        super().__init__()
        torch.set_num_threads(THREADS)
        d = pkg("sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8")
        self.asr = so.OfflineRecognizer.from_transducer(
            encoder=str(d / "encoder.int8.onnx"),
            decoder=str(d / "decoder.int8.onnx"),
            joiner=str(d / "joiner.int8.onnx"),
            tokens=str(d / "tokens.txt"),
            num_threads=THREADS,
            model_type="nemo_transducer",
            decoding_method="greedy_search",
        )
        self.mos = UTMOS22Strong()
        state = torch.load(MODELS / "utmos22" / "utmos22_strong_step7459_v1.pt",
                           map_location="cpu", weights_only=True)
        self.mos.load_state_dict(state)
        self.mos.eval()
        self.torch = torch

    def transcribe(self, x16: np.ndarray) -> str:
        s = self.asr.create_stream()
        s.accept_waveform(16000, x16)
        self.asr.decode_stream(s)
        return s.result.text.strip()

    def utmos(self, x16: np.ndarray) -> float:
        scores, weights = [], []
        with self.torch.inference_mode():
            for c in split_for_mos(x16):
                t = self.torch.from_numpy(np.ascontiguousarray(c)).unsqueeze(0)
                scores.append(float(self.mos(t, 16000).item()))
                weights.append(len(c))
        return float(np.average(scores, weights=weights))


# --------------------------------------------------------------------------
# Commands
# --------------------------------------------------------------------------

def cmd_prep(args):
    """Cut the bundled English reference voice to <=10 s and transcribe it."""
    src = pkg("sherpa-onnx-pocket-tts-int8-2026-01-26") / "test_wavs" / "bria.wav"
    x, sr = sf.read(src, dtype="float32")
    if x.ndim > 1:
        x = x[:, 0]
    cut = quietest_point(x, sr, 7.0, 9.8)
    ref = x[:cut]
    out = WORK / "refs"
    out.mkdir(parents=True, exist_ok=True)
    sf.write(out / "bria_ref.wav", ref, sr, subtype="PCM_16")
    scorer = Scorer()
    text = scorer.transcribe(resample(ref, sr))
    (out / "bria_ref.txt").write_text(text + "\n")
    print(f"reference: {len(ref) / sr:.2f}s  text: {text}")


def cmd_synth(args):
    passages = load_passages(args.passages)
    voices = select_voices(args.voices)
    ref = load_reference()
    cache: dict = {}
    for v in voices:
        if (v["engine"].startswith("pocket") or v["engine"] == "zipvoice") and ref is None:
            raise SystemExit("run `bench.py prep` first (zero-shot reference missing)")
        vdir = voice_dir(args.round, v)
        vdir.mkdir(parents=True, exist_ok=True)
        meta_path = vdir / "meta.json"
        meta = json.loads(meta_path.read_text()) if meta_path.exists() else {"voice": v, "passages": {}}
        todo = [p for p in passages if "seconds" not in meta["passages"].get(p["id"], {})]
        if not todo:
            continue
        key, make = engine_factory(v)
        if key not in cache:
            cache.clear()
            t0 = time.perf_counter()
            tts = make()
            load_s = time.perf_counter() - t0
            tts.generate("This is a short warm up sentence.", generation_config(v, ref))
            cache[key] = (tts, load_s)
        tts, load_s = cache[key]
        meta["load_seconds"] = round(load_s, 3)
        for p in todo:
            text = normalize(p["text"]) if args.normalize else p["text"]
            g = generation_config(v, ref)
            g.speed = args.speed
            t0 = time.perf_counter()
            audio = tts.generate(text, g)
            dt = time.perf_counter() - t0
            x = np.asarray(audio.samples, dtype=np.float32)
            if x.size == 0:
                meta["passages"][p["id"]] = {"error": "empty audio"}
                continue
            sf.write(vdir / f"{p['id']}.wav", x, audio.sample_rate, subtype="PCM_16")
            sec = x.size / audio.sample_rate
            meta["passages"][p["id"]] = dict(seconds=round(sec, 3), synth_seconds=round(dt, 3),
                                             sample_rate=audio.sample_rate, text=text)
            print(f"{v['engine']:>12}:{v['voice']:<16} {p['id']:<18} {sec:6.1f}s audio  RTF {dt / sec:.3f}",
                  flush=True)
        meta_path.write_text(json.dumps(meta, indent=1))


def cmd_eval(args):
    passages = {p["id"]: p for p in load_passages()}
    scorer = Scorer()
    for vdir in sorted((WORK / args.round).iterdir()):
        meta_path = vdir / "meta.json"
        if not meta_path.exists():
            continue
        meta = json.loads(meta_path.read_text())
        ev_path = vdir / "eval.json"
        ev = json.loads(ev_path.read_text()) if ev_path.exists() else {}
        for pid, m in meta["passages"].items():
            if pid in ev or "error" in m:
                continue
            t0 = time.perf_counter()
            x, sr = sf.read(vdir / f"{pid}.wav", dtype="float32")
            x16 = resample(x, sr)
            hyp = scorer.transcribe(x16)
            ev[pid] = dict(
                hyp=hyp,
                # score against the exact text that was synthesised (raw or normalised)
                **scorer.score(m.get("text", passages[pid]["text"]), hyp, passages[pid]["terms"]),
                utmos=round(scorer.utmos(x16), 4),
                **{k: round(val, 3) for k, val in pause_stats(x, sr).items()},
            )
            print(f"{vdir.name:<34} {pid:<18} WER {ev[pid]['wer']:6.3f}  UTMOS {ev[pid]['utmos']:.3f}"
                  f"  ({time.perf_counter() - t0:.1f}s)", flush=True)
            ev_path.write_text(json.dumps(ev, indent=1))


def cmd_rescore(args):
    """Recompute WER and term hits from the stored transcripts (no ASR rerun)."""
    passages = {p["id"]: p for p in load_passages()}
    ts = TextScorer()
    for vdir in sorted((WORK / args.round).iterdir()):
        meta_path, ev_path = vdir / "meta.json", vdir / "eval.json"
        if not (meta_path.exists() and ev_path.exists()):
            continue
        meta, ev = json.loads(meta_path.read_text()), json.loads(ev_path.read_text())
        for pid, e in ev.items():
            ref = meta["passages"][pid].get("text", passages[pid]["text"])
            e.update(ts.score(ref, e["hyp"], passages[pid]["terms"]))
        ev_path.write_text(json.dumps(ev, indent=1))


def summarise(vdir: Path, passages: dict) -> dict | None:
    meta_path, ev_path = vdir / "meta.json", vdir / "eval.json"
    if not (meta_path.exists() and ev_path.exists()):
        return None
    meta, ev = json.loads(meta_path.read_text()), json.loads(ev_path.read_text())
    done = [pid for pid in meta["passages"] if pid in ev]
    if not done:
        return None
    m = {pid: meta["passages"][pid] for pid in done}
    e = {pid: ev[pid] for pid in done}
    secs = np.array([m[p]["seconds"] for p in done])
    raw_words = sum(len(passages[p]["text"].split()) for p in done)
    errors = sum(e[p]["sub"] + e[p]["dele"] + e[p]["ins"] for p in done)
    ref_words = sum(e[p]["ref_words"] for p in done)
    names = [p for p in done if p in ("p2_people_places", "p3_foreign_terms", "p7_remembrance")]
    v = meta["voice"]
    row = dict(
        engine=v["engine"], voice=v["voice"], gender=v["gender"], accent=v["accent"],
        passages=len(done),
        utmos=round(float(np.average([e[p]["utmos"] for p in done], weights=secs)), 3),
        utmos_min=round(min(e[p]["utmos"] for p in done), 3),
        wer=round(errors / max(ref_words, 1), 4),
        wer_max=round(max(e[p]["wer"] for p in done), 4),
        names_acc=round(sum(e[p]["terms_hit"] for p in names) / max(sum(e[p]["terms_total"] for p in names), 1), 3)
        if names else None,
        numbers_acc=round(e["p4_numbers"]["terms_hit"] / e["p4_numbers"]["terms_total"], 3)
        if "p4_numbers" in e else None,
        terms_acc=round(sum(e[p]["terms_hit"] for p in done) / max(sum(e[p]["terms_total"] for p in done), 1), 3),
        rtf=round(sum(m[p]["synth_seconds"] for p in done) / secs.sum(), 4),
        wpm=round(raw_words / max(sum(e[p]["speech_seconds"] for p in done), 1e-6) * 60, 1),
        longest_pause=round(max(e[p]["longest_pause"] for p in done), 2),
        audio_seconds=round(float(secs.sum()), 1),
        sample_rate=m[done[0]]["sample_rate"],
        missed=sorted({t for p in done for t in e[p]["terms_missed"]}),
    )
    return row


def cmd_report(args):
    passages = {p["id"]: p for p in load_passages()}
    rows = [r for vdir in sorted((WORK / args.round).iterdir()) if (r := summarise(vdir, passages))]
    rows.sort(key=lambda r: -r["utmos"])
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / f"{args.round}.json").write_text(json.dumps(rows, indent=1))
    cols = [c for c in rows[0] if c != "missed"]
    with open(RESULTS / f"{args.round}.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols + ["missed"])
        w.writeheader()
        for r in rows:
            w.writerow({**r, "missed": "; ".join(r["missed"])})
    head = ["engine", "voice", "gender", "accent", "utmos", "wer", "names_acc", "numbers_acc", "rtf", "wpm",
            "longest_pause"]
    lines = ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    for r in rows:
        cells = []
        for c in head:
            val = r[c]
            if c == "wer" and val is not None:
                val = f"{val * 100:.1f}%"
            elif c in ("names_acc", "numbers_acc") and val is not None:
                val = f"{val * 100:.0f}%"
            cells.append("-" if val is None else str(val))
        lines.append("| " + " | ".join(cells) + " |")
    (RESULTS / f"{args.round}.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))


def cmd_samples(args):
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    for v in select_voices(args.voices):
        vdir = voice_dir(args.round, v)
        for wav in sorted(vdir.glob("*.wav")):
            if args.passages and wav.stem not in args.passages:
                continue
            mp3 = out / f"{v['engine']}__{v['voice']}__{wav.stem}.mp3"
            subprocess.run(
                ["ffmpeg", "-loglevel", "error", "-y", "-i", str(wav),
                 "-af", "loudnorm=I=-18:TP=-1.5:LRA=11", "-ac", "1", "-ar", "24000",
                 "-c:a", "libmp3lame", "-b:a", args.bitrate, str(mp3)],
                check=True)
            print(mp3)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("prep")
    for name in ("synth", "eval", "rescore", "report", "samples"):
        p = sub.add_parser(name)
        p.add_argument("--round", required=True)
        if name in ("synth", "samples"):
            p.add_argument("--voices", nargs="*", help='glob patterns like "kokoro:am_*"')
            p.add_argument("--passages", nargs="*")
        if name == "synth":
            p.add_argument("--normalize", action="store_true",
                           help="spell out numbers/dates/abbreviations first (normalize.py)")
            p.add_argument("--speed", type=float, default=1.0, help="speaking-rate factor (>1 faster)")
        if name == "samples":
            p.add_argument("--out", required=True)
            p.add_argument("--bitrate", default="64k")
    args = ap.parse_args()
    {"prep": cmd_prep, "synth": cmd_synth, "eval": cmd_eval, "rescore": cmd_rescore,
     "report": cmd_report, "samples": cmd_samples}[args.cmd](args)


if __name__ == "__main__":
    main()
