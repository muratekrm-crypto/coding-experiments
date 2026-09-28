#!/usr/bin/env python3
"""Build the sfsim sound bank from the FlightGear sound sets (GPL-2.0) -> audio/*.mp3 + audio/manifest.json.

  python3 tools/H/make_audio.py            (needs numpy, scipy, imageio-ffmpeg: `pip install imageio-ffmpeg`)

Loops are cut from the most stable part of each recording, made seamless with an equal-power crossfade and
encoded TWICE back to back ([L L]).  MP3 adds encoder delay/padding that browsers may or may not trim, so the
runtime (src/audio/bank.js) decodes the file at its native rate and copies one exact period
[N/2, 3N/2) out of the decoded buffer: that span is periodic whatever the delay, so the loop is gapless.
The manifest stores N ('samples') and the sample rate for that.
"""
import json
import os
import subprocess
import sys
import tempfile
import wave
from math import gcd

import numpy as np
from scipy.signal import resample_poly

try:
    import imageio_ffmpeg
    FF = imageio_ffmpeg.get_ffmpeg_exe()
except Exception:  # pragma: no cover
    FF = 'ffmpeg'

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'audio')
C172 = '/home/user/c172p-team/c172p/Sounds'
A320 = '/home/user/fg/A320-family/Sounds'
F16 = '/home/user/fg/f16/Sounds'
FGD = '/home/user/fg/fgdata/Sounds'
CFM = A320 + '/SASA/CFM56B'
TIMI = F16 + '/Timi'
GEED = F16 + '/GEED'

# name: (source(s), loop?, options).  loop seconds 'sec'; 'rate' target Hz; 'br' kbps; 'gain' dB; 'start' s.
BANK = {
    # ---- common ------------------------------------------------------------------------------------------
    'wind':          (FGD + '/wind1.wav', True, dict(sec=5.0)),
    'wind-rush':     (A320 + '/SASA/wind_cockpit.wav', True, dict(sec=2.4, xf=0.4)),
    'rumble':        (C172 + '/tires-rolling-asphalt.wav', True, dict(sec=3.0)),
    'rumble-heavy':  (A320 + '/SASA/Roll.wav', True, dict(sec=3.5)),
    'touchdown':     (F16 + '/touchdown.wav', False, dict()),
    'touchdown-heavy': (A320 + '/SASA/Touch-Main.wav', False, dict()),
    'gear-transit':  (F16 + '/gear-transit.wav', True, dict(sec=3.0)),
    'gear-lock':     (F16 + '/gear-lock.wav', False, dict()),
    'flaps-motor':   (C172 + '/flaps-motor.wav', True, dict(sec=2.5)),
    'flaps-hyd':     (A320 + '/SASA/A320_flapmotor.wav', True, dict(sec=2.5)),
    'trim':          (C172 + '/trim.wav', True, dict(sec=0.9, xf=0.12)),
    'airbrake':      (F16 + '/air-brakes.wav', True, dict(sec=1.8, xf=0.3)),
    'stall-horn':    (C172 + '/stall2.wav', True, dict(sec=1.5, xf=0.15)),
    'stall-buffet':  (F16 + '/stall-buffet.wav', True, dict(sec=0.6, xf=0.1)),
    'stall-voice':   ([A320 + '/Cockpit/cricket.wav', A320 + '/Cockpit/stall_voice.wav'], False, dict(concat=True)),
    'crash':         (C172 + '/crash.wav', False, dict()),
    'explode':       (F16 + '/Effects/aircraft-explode.wav', False, dict()),
    'splash':        (F16 + '/Effects/aircraft-water-crash.wav', False, dict()),
    'click':         (C172 + '/click.wav', False, dict(br=64)),
    'switch':        (C172 + '/click2.wav', False, dict(br=64)),
    'lever':         (C172 + '/lever.wav', False, dict(br=64, maxlen=0.9)),
    'ap-off':        (C172 + '/kap140-disengage.wav', False, dict(maxlen=1.2)),
    'ap-off-a320':   (A320 + '/Cockpit/cavalry-charge-once.wav', False, dict()),
    # ---- C172P (Lycoming O-320) ----------------------------------------------------------------------------
    'c172-idle':     (C172 + '/engine-idle.wav', True, dict(sec=4.0)),
    'c172-engine':   (C172 + '/engine.wav', True, dict(sec=4.0)),
    'c172-crank':    (C172 + '/engine-crank.wav', True, dict(sec=0.3, xf=0.05)),
    'c172-start':    (C172 + '/engine-start.wav', False, dict()),
    'c172-cut':      (C172 + '/engine-cut.wav', False, dict(maxlen=2.5)),
    # ---- A320 (CFM56-5B, SASA recordings) -------------------------------------------------------------------
    'a320-c-idle':     (CFM + '/cockpit/cfm-idle.wav', True, dict(sec=4.0)),
    'a320-c-idle2':    (CFM + '/cockpit/cfm-idle2.wav', True, dict(sec=4.0)),
    'a320-c-lowspool': (CFM + '/cockpit/cfm-lowspool.wav', True, dict(sec=4.0)),
    'a320-c-hum':      (CFM + '/cockpit/cfm-hum.wav', True, dict(sec=4.0)),
    'a320-c-comb':     (CFM + '/cockpit/cfm-comb.wav', True, dict(sec=4.0)),
    'a320-c-comb2':    (CFM + '/cockpit/cfm-comb-full.wav', True, dict(sec=4.0)),
    'a320-c-buzz':     (CFM + '/cockpit/cfm-buzz.wav', True, dict(sec=4.0)),
    'a320-x-idle':     (CFM + '/external/cfm-idle.wav', True, dict(sec=4.0)),
    'a320-x-idlerear': (CFM + '/external/cfm-idleRear.wav', True, dict(sec=4.0)),
    'a320-x-spool':    (CFM + '/external/cfm-spool.wav', True, dict(sec=3.5)),
    'a320-x-rumble':   (CFM + '/external/cfm-rumble.wav', True, dict(sec=4.0)),
    'a320-x-rumbledist': (CFM + '/external/cfm-rumbleDist.wav', True, dict(sec=4.0)),
    'a320-x-buzz':     (CFM + '/external/cfm-buzz.wav', True, dict(sec=2.4, xf=0.3)),
    'a320-x-buzzdist': (CFM + '/external/cfm-buzzDist.wav', True, dict(sec=3.5)),
    'gpws-2500':     (A320 + '/GPWS/2500.wav', False, dict()),
    'gpws-1000':     (A320 + '/GPWS/1000.wav', False, dict()),
    'gpws-500':      (A320 + '/GPWS/500.wav', False, dict()),
    'gpws-400':      (A320 + '/GPWS/400.wav', False, dict()),
    'gpws-300':      (A320 + '/GPWS/300.wav', False, dict()),
    'gpws-200':      (A320 + '/GPWS/200.wav', False, dict()),
    'gpws-100':      (A320 + '/GPWS/100.wav', False, dict()),
    'gpws-50':       (A320 + '/GPWS/50.wav', False, dict()),
    'gpws-40':       (A320 + '/GPWS/40.wav', False, dict()),
    'gpws-30':       (A320 + '/GPWS/30.wav', False, dict()),
    'gpws-20':       (A320 + '/GPWS/20.wav', False, dict()),
    'gpws-10':       (A320 + '/GPWS/10.wav', False, dict()),
    'gpws-retard':   (A320 + '/GPWS/retard.wav', False, dict()),
    # ---- F-16 (F110/F100; Timi cockpit set is stereo L/R) -----------------------------------------------------
    'f16-c-idlelow':  ([TIMI + '/F-16_In_Idle_Low-left.wav', TIMI + '/F-16_In_Idle_Low-right.wav'], True, dict(sec=4.0, br=96)),
    'f16-c-idlehigh': ([TIMI + '/F-16_In_Idle_High-left.wav', TIMI + '/F-16_In_Idle_High-right.wav'], True, dict(sec=4.0, br=96)),
    'f16-c-n88low':   ([TIMI + '/F-16_In_N2_88_Low-left.wav', TIMI + '/F-16_In_N2_88_Low-right.wav'], True, dict(sec=4.0, br=96)),
    'f16-c-n88high':  ([TIMI + '/F-16_In_N2_88_High-left.wav', TIMI + '/F-16_In_N2_88_High-right.wav'], True, dict(sec=4.0, br=96)),
    'f16-c-n100low':  ([TIMI + '/F-16_In_N100_Low-left.wav', TIMI + '/F-16_In_N100_Low-right.wav'], True, dict(sec=4.0, br=96)),
    'f16-c-n100high': ([TIMI + '/F-16_In_N100_High-left.wav', TIMI + '/F-16_In_N100_High-right.wav'], True, dict(sec=4.0, br=96)),
    'f16-c-ab':       ([TIMI + '/F-16_In_Afterburner-left.wav', TIMI + '/F-16_In_Afterburner-right.wav'], True, dict(sec=4.0, br=96)),
    'f16-x-idle':     (GEED + '/exterior_ground_idle_loop_mono.wav', True, dict(sec=4.0)),
    'f16-x-mil':      (GEED + '/mil_exterior.wav', True, dict(sec=3.0)),
    'f16-x-milaft':   (GEED + '/full_mil_aft_mono.wav', True, dict(sec=2.8, xf=0.35)),
    'f16-x-ab':       (GEED + '/afterburner_exterior.wav', True, dict(sec=4.0)),
    'f16-x-fan':      (F16 + '/turbojet_fan.wav', True, dict(sec=4.0)),
    'f16-x-roar':     (F16 + '/engine/roar-medium.wav', True, dict(sec=3.5)),
    'f16-x-whine':    (F16 + '/FGUK/f16-whine.wav', True, dict(sec=4.0)),
}


def read_wav(path):
    with wave.open(path) as w:
        sr, ch, sw, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()
        raw = w.readframes(n)
    if sw == 1:
        x = (np.frombuffer(raw, np.uint8).astype(np.float32) - 128) / 128
    elif sw == 2:
        x = np.frombuffer(raw, '<i2').astype(np.float32) / 32768
    elif sw == 3:
        b = np.frombuffer(raw, np.uint8).reshape(-1, 3)
        x = ((b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int32) << 16)) << 8 >> 8).astype(np.float32) / 8388608
    else:
        x = np.frombuffer(raw, '<i4').astype(np.float32) / 2147483648
    return x.reshape(-1, ch).T.copy(), sr


def resample(x, sr, target):
    if sr == target:
        return x
    g = gcd(sr, target)
    return resample_poly(x, target // g, sr // g, axis=-1).astype(np.float32)


def load(src, rate):
    if isinstance(src, list):
        parts = []
        for p in src:
            x, sr = read_wav(p)
            parts.append(resample(x.mean(axis=0, keepdims=True), sr, rate))
        return parts
    x, sr = read_wav(src)
    return resample(x, sr, rate)


def stable_start(m, sr, length):
    """Start index of the window (of `length` samples) whose short-term loudness is the most stable."""
    hop = max(1, sr // 20)
    frames = len(m) // hop
    if frames < 3 or length >= len(m):
        return 0
    rms = np.sqrt(np.array([np.mean(m[i * hop:(i + 1) * hop] ** 2) + 1e-12 for i in range(frames)]))
    db = 20 * np.log10(rms)
    wf = max(1, length // hop)
    lo, hi = int(frames * 0.08), frames - wf - int(frames * 0.05)
    if hi <= lo:
        return max(0, (len(m) - length) // 2)
    med = np.median(db[lo:hi + wf])
    best, bi = 1e9, lo
    for i in range(lo, hi):
        seg = db[i:i + wf]
        score = np.std(seg) + 0.25 * abs(np.mean(seg) - med)
        if score < best:
            best, bi = score, i
    return bi * hop


def make_loop(x, sr, sec, xf, start=None):
    n = int(round(sec * sr))
    X = int(round(xf * sr))
    total = x.shape[1]
    if n + X > total:
        n = total - X
    s = stable_start(x.mean(axis=0), sr, n + X) if start is None else int(start * sr)
    s = min(s, total - n - X)
    seg = x[:, s:s + n + X]
    L = seg[:, :n].copy()
    t = np.linspace(0, 1, X, endpoint=False, dtype=np.float32)
    w_in, w_out = np.sin(t * np.pi / 2), np.cos(t * np.pi / 2)
    L[:, :X] = seg[:, :X] * w_in + seg[:, n:n + X] * w_out
    return L


def trim_oneshot(x, sr, maxlen=None):
    m = np.abs(x).max(axis=0)
    thr = max(1e-3, m.max() * 0.01)
    idx = np.nonzero(m > thr)[0]
    if len(idx):
        a = max(0, idx[0] - int(0.004 * sr))
        b = min(x.shape[1], idx[-1] + int(0.03 * sr))
        x = x[:, a:b]
    if maxlen:
        n = int(maxlen * sr)
        if x.shape[1] > n:
            f = int(0.25 * sr)
            x = x[:, :n].copy()
            x[:, -f:] *= np.linspace(1, 0, f, dtype=np.float32)
    f = min(int(0.003 * sr), x.shape[1] // 4)
    if f > 1:
        x[:, :f] *= np.linspace(0, 1, f, dtype=np.float32)
    return x


def encode(x, sr, path, br):
    x = np.clip(x, -1, 1)
    pcm = (x.T * 32767).astype('<i2').tobytes()
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tf:
        tmp = tf.name
    try:
        with wave.open(tmp, 'wb') as w:
            w.setnchannels(x.shape[0]); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm)
        cmd = [FF, '-hide_banner', '-loglevel', 'error', '-y', '-i', tmp, '-c:a', 'libmp3lame', '-b:a', f'{br}k']
        if x.shape[0] == 2:
            cmd += ['-joint_stereo', '1']
        subprocess.run(cmd + [path], check=True)
    finally:
        os.unlink(tmp)


def main():
    os.makedirs(OUT, exist_ok=True)
    only = set(sys.argv[1:])
    man_path = os.path.join(OUT, 'manifest.json')
    manifest = {}
    if only and os.path.exists(man_path):
        manifest = json.load(open(man_path))['sounds']
    total = 0
    for name, (src, loop, o) in BANK.items():
        if only and name not in only:
            continue
        srcs = src if isinstance(src, list) else [src]
        with wave.open(srcs[0]) as w:
            sr0 = w.getframerate()
        rate = o.get('rate') or (min(sr0, 32000) if loop else min(sr0, 44100))
        if rate not in (8000, 11025, 16000, 22050, 24000, 32000, 44100, 48000):
            rate = 32000
        if isinstance(src, list) and o.get('concat'):
            parts = load(src, rate)
            gap = np.zeros((1, int(0.06 * rate)), np.float32)
            x = np.concatenate([parts[0], gap, parts[1]], axis=1)
        elif isinstance(src, list):
            parts = load(src, rate)
            n = min(p.shape[1] for p in parts)
            x = np.concatenate([p[:, :n] for p in parts], axis=0)
        else:
            x = load(src, rate)
            if x.shape[0] > 1:
                x = x.mean(axis=0, keepdims=True)
        if o.get('gain'):
            x = x * (10 ** (o['gain'] / 20))
        entry = {'file': f'audio/{name}.mp3', 'rate': rate, 'channels': int(x.shape[0]), 'loop': loop}
        if loop:
            L = make_loop(x, rate, o.get('sec', 4.0), o.get('xf', 0.25), o.get('start'))
            entry['samples'] = int(L.shape[1])
            data = np.concatenate([L, L], axis=1)
            rms = float(np.sqrt(np.mean(L ** 2)))
        else:
            data = trim_oneshot(x, rate, o.get('maxlen'))
            entry['duration'] = round(data.shape[1] / rate, 3)
            rms = float(np.sqrt(np.mean(data ** 2)))
        entry['rmsDb'] = round(20 * np.log10(rms + 1e-9), 1)
        br = o.get('br') or (64 if rate >= 32000 else 48)
        if x.shape[0] == 2:
            br = max(br, 96)
        path = os.path.join(OUT, f'{name}.mp3')
        encode(data, rate, path, br)
        entry['bytes'] = os.path.getsize(path)
        total += entry['bytes']
        manifest[name] = entry
        print(f"{name:18s} {'loop' if loop else 'once'} {rate:5d} Hz ch{entry['channels']} {entry.get('samples', 0) / rate if loop else entry['duration']:5.2f}s {entry['rmsDb']:6.1f} dB {entry['bytes'] / 1024:6.1f} KB")
    json.dump({'version': 1, 'note': 'generated by tools/H/make_audio.py - FlightGear sounds, GPL-2.0', 'sounds': manifest},
              open(man_path, 'w'), indent=1)
    print(f'total {sum(e["bytes"] for e in manifest.values()) / 1048576:.2f} MB in {len(manifest)} files')


if __name__ == '__main__':
    main()
