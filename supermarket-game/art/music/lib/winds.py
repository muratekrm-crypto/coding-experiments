"""Single-line players: flute, clarinet, muted trumpet, solo strings.

Each recorded note is first ironed flat (its own vibrato and wobble taken out),
so that tuning, vibrato, swells and slurs belong to our player and not to the sample."""
from . import bank, dsp
from .config import SR, CACHE
from .note import Note, gain
from functools import lru_cache
import numpy as np

HOP = 0.005


@lru_cache(None)
def flat(path, member, onset, pitch, inst):
    """A sample with constant pitch and constant level after its attack.
    Returns (sound, attack end in samples); steady level is 1 (RMS)."""
    f = CACHE / "flat" / (bank.Zone(path, member, "").key + "_5.npz")
    if f.exists():
        d = np.load(f); return d["x"].astype(np.float64), int(d["att"])
    x = bank.tone(path, member, onset, inst); ref = float(dsp.hz(pitch)); x = dsp.eq(x, ("hp", ref * 0.6), ("hp", ref * 0.6))
    e = dsp.rms_env(x, 0.03, HOP); top = np.percentile(e, 80); end = len(e) - int(np.argmax(e[::-1] > 0.35 * top)) - 1
    x = x[: max(int(end * HOP * SR), int(0.5 * SR))]
    f0, q = dsp.f0_track(x, ref, HOP, 1.2); ok = (q > 0.75) & (np.abs(1200 * np.log2(f0 / ref)) < 110)
    i = np.arange(len(f0)); f0 = np.interp(i, i[ok], f0[ok]) if ok.sum() > 4 else np.full(len(f0), ref)
    a = int(i[ok][0]) if ok.any() else 0; f0[: a + 6] = np.median(f0[a + 6: a + 16]); f0 = dsp.smooth(f0, 7)
    r = np.interp(np.arange(len(x)), i * HOP * SR, f0 / ref); u = np.concatenate([[0], np.cumsum(r)[:-1]])
    y = dsp.warp(x, np.interp(np.arange(int(u[-1])), u, np.arange(len(x))))
    e = dsp.rms_env(y, 0.03, HOP); s = np.median(e[min(60, len(e) // 3): max(61, int(len(e) * .8))])
    att = int(np.argmax(e > 0.8 * s)); att = min(att, 70); g = np.clip(s / np.maximum(e, 1e-9), 0.4, 3.0)
    w = np.clip((np.arange(len(e)) - att - 6) / 24, 0, 1); g = np.exp(np.log(dsp.smooth(g, 5)) * w)
    y = y * dsp.upsample(g, len(y), HOP); y = y / np.sqrt(np.mean(y[int((att + 30) * HOP * SR):] ** 2))
    y = dsp.fade(y, 0.002, 0.05).astype(np.float32).astype(np.float64); f.parent.mkdir(exist_ok=True); np.savez(f, x=y.astype(np.float32), att=int(att * HOP * SR))
    return y, int(att * HOP * SR)


@lru_cache(None)
def speaks(path, member, onset, pitch, inst):
    """Seconds until a flat sample has come up to 7 dB below its steady level."""
    x, _ = flat(path, member, onset, pitch, inst); return float(np.argmax(dsp.rms_env(x[:SR], 0.015, 0.001) > 0.45)) * 0.001


@lru_cache(None)
def weight(path, member, onset, pitch, inst):
    """How much louder than its plain power the ear takes this note."""
    x, att = flat(path, member, onset, pitch, inst); x = x[att + 2000: att + 2000 + 2 * SR]; return float(np.sqrt(np.mean(dsp.eq(x, ("hp", 90, 0.5), ("hs", 1600, 0.7, 4)) ** 2) / np.mean(x ** 2)))


@lru_cache(64)
def endless(path, member, onset, pitch, inst, seconds):
    """The flat sample, made longer by crossing it with itself where both fit best."""
    x, att = flat(path, member, onset, pitch, inst); need = int(seconds * SR)
    while len(x) < need:
        a = att + int(0.35 * (len(x) - att)); f = int(0.25 * SR); tail = x[-f:]
        best, bi = -9, a
        for k in range(a, a + int(0.02 * SR) + 400, 3):
            c = float(np.dot(tail, x[k: k + f]))
            if c > best:
                best, bi = c, k
        w = np.arange(f) / f; mix = tail * np.cos(w * np.pi / 2) + x[bi: bi + f] * np.sin(w * np.pi / 2)
        lv = np.sqrt(np.mean(mix ** 2)) + 1e-9; k = dsp.rms_env(mix, .03, HOP); mix = mix * np.clip(1 / dsp.upsample(np.maximum(k, .2), f, HOP), .6, 1.6) if lv > 0 else mix
        x = np.concatenate([x[:-f], mix, x[bi + f:]])
    return x, att


class Wind:
    """A blown (or bowed) single line."""

    def __init__(self, inst, vib=(5.2, 14, 1.0), delay=0.32, glide=0.045, cross=0.055, attack=0.02, release=0.09,
                 bright=(1800, -7, 1), scoop=0, span=17, seed=1, layers=None, swell=1.6, breath_end=0.16, rise=0.028):
        self.inst, self.vib, self.delay, self.glide, self.cross = inst, vib, delay, glide, cross
        self.attack, self.release, self.bright, self.scoop, self.span = attack, release, bright, scoop, span
        self.rng = np.random.default_rng(seed); self.layers = layers; self.swell = swell; self.breath_end = breath_end; self.rise = rise
        self.stretch = 0.0; self.used = []

    def zone(self, p, v):
        Z = bank.zones(self.inst); L = sorted(set(z.layer for z in Z))
        want = L[min(len(L) - 1, int(np.interp(v, [0.3, 0.8], [0, len(L) - 0.01])))] if self.layers is None else self.layers
        C = [z for z in Z if z.layer == want] or Z; C = C if min(abs(z.pitch - p) for z in C) < 3.05 else Z
        z = min(C, key=lambda z: (abs(z.pitch - p) + (0.6 if z.rr > 1 else 0), z.rr))
        self.stretch = max(self.stretch, abs(z.pitch - p)); bank.used(z); return z

    def _wander(self, n, sd, sec):
        """Slow unsteadiness, n points at HOP."""
        k = max(2, int(n * HOP / sec) + 3); y = self.rng.standard_normal(k)
        return sd * np.interp(np.arange(n) * HOP / sec, np.arange(k), dsp.smooth(y, 3))

    def play(self, notes, total):
        out = np.zeros(int(total * SR) + SR); lev = np.zeros(int(total / HOP) + 400); notes = sorted(notes, key=lambda n: n.t)
        rate0, depth0, amd = self.vib
        ph, phr = [], {}                                             # one mouth, one colour per phrase
        for n in notes:
            ph.append(n)
            if n.last or n is notes[-1]:
                m = sum(q.v * q.d for q in ph) / sum(q.d for q in ph); phr.update({id(q): m for q in ph}); ph = []
        for k, n in enumerate(notes):
            prev = notes[k - 1] if k else None; nxt = notes[k + 1] if k + 1 < len(notes) else None
            tied_in = n.slur and prev is not None; tied_out = nxt is not None and nxt.slur
            z = self.zone(n.p, phr[id(n)]); cr = self.cross
            pre = cr * 0.6 if tied_in else self.rise * 0.7           # a slurred note grows out of the one before, a tongued one starts a hair early
            tail = cr * 0.7 if tied_out else (self.breath_end if n.last else self.release)
            if nxt is not None and not tied_out:                     # never sound into the next tongued note
                tail = min(tail, max(0.03, nxt.t - n.t - n.d + 0.012))
            L = n.d + pre + tail; m = int(L / HOP) + 2; t = np.arange(m) * HOP - pre
            x, att = endless(z.path, z.member, z.onset, z.pitch, self.inst, L * 2 ** (abs(n.p - z.pitch) / 12) * 1.02 + 0.4)
            # pitch in cents around the written note
            c = self._wander(m, 2.2, 0.35)
            dl = self.delay * (0.8 + 0.4 * self.rng.random()); dl = min(dl, n.d * 0.55); room = np.clip((n.d - 0.28) / 0.5, 0, 1)
            sh = np.clip((t - dl) / 0.35, 0, 1) ** 1.3 * room * np.clip((n.d + 0.05 - t) / 0.15, 0.0, 1)
            vp = 2 * np.pi * np.cumsum(rate0 * (1 + self._wander(m, 0.05, 0.4))) * HOP + self.rng.random() * 1.0 - 1.2
            vibr = np.sin(vp) * sh; c = c + depth0 * vibr * (0.75 + 0.5 * n.v)
            if tied_in:                                              # fingers change, the air does not
                s = np.clip((t + self.glide * 0.55) / self.glide, 0, 1); s = s * s * (3 - 2 * s)
                c = c + (prev.p - n.p) * 100 * (1 - s) * min(1, 2.2 / max(1, abs(prev.p - n.p)))
            elif n.glide:
                s = np.clip(t / 0.11, 0, 1); c = c - n.glide * 100 * (1 - s) ** 2
            elif self.scoop or "^" in n.marks:
                dpt = self.scoop + (45 if "^" in n.marks else 0); c = c - dpt * np.exp(-np.maximum(t, 0) / 0.045)
            if tied_out:
                s = np.clip((t - n.d + self.glide * 0.45) / self.glide, 0, 1); s = s * s * (3 - 2 * s)
                c = c + (nxt.p - n.p) * 100 * s * min(1, 2.2 / max(1, abs(nxt.p - n.p)))
            elif n.last:
                c = c - 9 * np.clip((t - n.d) / max(tail, 0.05), 0, 1)
            # level in dB
            g = np.zeros(m); ln = max(n.d, 0.05); arch = np.sin(np.pi * np.clip(t / ln, 0, 1) ** 0.75)
            g += self.swell * arch * np.clip((n.d - 0.35) / 0.8, 0, 1); g += amd * vibr + self._wander(m, 0.35, 0.3)
            if n.v2 is not None:
                g += 20 * np.log10(gain(n.v2, self.span) / gain(n.v, self.span)) * np.clip(t / ln, 0, 1)
            if n.last:
                g -= 3.0 * np.clip((t - ln * 0.6) / (ln * 0.4 + .01), 0, 1)
            if ">" in n.marks:
                g += 2.5 * np.exp(-np.maximum(t, 0) / 0.09)
            a = pre + cr * 0.4 if tied_in else self.attack * (1.5 - 0.8 * n.v)
            env = np.clip((t + pre) / max(a, 1e-3), 0, 1); env = np.sin(env * np.pi / 2) if tied_in else env ** 0.8
            off = np.clip((n.d + tail - t) / tail, 0, 1); env = env * (np.sin(off * np.pi / 2) if tied_out else off ** 1.6)
            even = [weight(q.path, q.member, q.onset, q.pitch, self.inst) for q in bank.zones(self.inst) if q.layer == z.layer]
            even = (np.median(even) / weight(z.path, z.member, z.onset, z.pitch, self.inst)) ** 0.9
            amp = env * 10 ** (g / 20) * gain(n.v, self.span) * even
            N = int(L * SR); ts = np.arange(N) / SR; tg = np.arange(m) * HOP
            rate = 2 ** ((n.p - z.pitch + np.interp(ts, tg, c) / 100) / 12)
            # slurred notes skip the tongue, tongued ones keep the recorded attack
            start = att + int((0.03 + 0.12 * self.rng.random()) * SR) if tied_in else max(0, int((speaks(z.path, z.member, z.onset, z.pitch, self.inst) - self.rise) * SR))
            y = dsp.warp(x, start + np.concatenate([[0], np.cumsum(rate)[:-1]]))
            if not tied_in:                                          # some notes bloom late: a short one gets a little more breath
                y = y * np.clip(1 / np.sqrt(np.mean(y[int(self.rise * SR): int((self.rise + max(0.08, n.d * .8)) * SR)] ** 2) + 1e-9), 0.8, 2.6)
            y = y * np.interp(ts, tg, amp)
            dsp.add(out, y, (n.t - pre) * SR)
            i = int((n.t - pre) / HOP); lev[i:i + m] = np.maximum(lev[i:i + m], n.v)
        f, lo, hi = self.bright                                      # soft is dark, loud is bright
        lp = dsp.eq0(out, ("hs", f, 0.6, lo)); w = np.clip((dsp.smooth(lev, 21) - 0.35) / 0.45, 0, 1)
        return lp + (out - lp) * np.interp(np.arange(len(out)), np.arange(len(lev)) * HOP * SR, w)
