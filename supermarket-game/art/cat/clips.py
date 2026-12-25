"""What the cat does, written as keys on the channels of poses.py. Between two keys a channel runs smoothly and never past
them, so a thing that stands still stays exactly where it is. The game bends the legs, looks about, breathes and blinks by itself."""
import numpy as np
from scipy.interpolate import PchipInterpolator

from poses import ALL, WIDTH, shaped, whole
from rot import ry
from volume import ramp

#: Channels that turn with the cat when it stands elsewhere: places, and directions.
PLACES, WAYS = ('hips', 'fore_l', 'fore_r', 'hind_l', 'hind_r', 'tail'), ('elbow_l', 'elbow_r', 'knee_l', 'knee_r')
TURNS = ('hips_turn', 'head', 'fore_l_turn', 'fore_r_turn', 'hind_l_turn', 'hind_r_turn', 'fore_l_toes', 'fore_r_toes', 'hind_l_toes', 'hind_r_toes')
FEET = ('hind_l', 'fore_l', 'hind_r', 'fore_r')


def moved(row, at=(0, 0, 0), yaw=0.0):
    """The same channels for a cat that stands at another place and looks `yaw` degrees further to its left."""
    turn, out = ry(yaw), {}
    for key, value in row.items():
        value = np.asarray(value, float)
        if key in PLACES:
            value = ((value.reshape(-1, 3) @ turn.T) + at).ravel()
        elif key in WAYS:
            value = turn @ value
        elif key in TURNS:
            value = value + [0, yaw, 0]
        out[key] = value
    return out


class Clip:
    def __init__(self, seconds, start, end, is_over=False):
        #: `is_over`: goes over whatever else the cat does, and says only how much is added to it
        self.seconds, self.start, self.end, self.is_over = seconds, start, end, is_over
        self.keys, self.notes = {}, []
        #: Where it is afterwards: place and degrees, seen from where it was.
        self.leads = None

    def at(self, t, _=None, **channels):
        for key, value in {**(_ or {}), **channels}.items():
            self.keys.setdefault(key, []).append((t, np.atleast_1d(np.asarray(value, float)).ravel()))
        return self

    def say(self, t, what):
        self.notes.append((t, what))
        return self

    def now(self, key):
        """The latest value so far."""
        return self.keys[key][-1][1] if key in self.keys else self.start[key]

    def step(self, foot, t0, t1, to, toes=None, high=0.030, tilt=26):
        """A paw leaves the ground, goes over and stands again."""
        a, b = self.now(foot), np.asarray(to, float)
        yaw_a = self.now(f'{foot}_turn')
        yaw_b = yaw_a if toes is None else np.asarray(toes, float)
        mid = (a + b) / 2 + [0, high, 0]
        self.at(t0, {foot: a, f'{foot}_turn': yaw_a, f'{foot}_toes': self.now(f'{foot}_toes')})
        self.at(t0 + (t1 - t0) * 0.45, {foot: mid, f'{foot}_turn': (yaw_a + yaw_b) / 2 + [tilt, 0, 0], f'{foot}_toes': (yaw_a + yaw_b) / 2 * [0, 1, 0] + [tilt * 1.6, 0, 0]})
        self.at(t1, {foot: b, f'{foot}_turn': yaw_b, f'{foot}_toes': yaw_b * [0, 1, 0]})
        return self

    def tracks(self):
        """Channel: times, values. A channel nobody has touched stays with the pose it begins with."""
        out = {}
        for key in WIDTH:
            keys = {round(t, 4): v for t, v in sorted(self.keys.get(key, []), key=lambda k: k[0])}
            first, last = (np.zeros(WIDTH[key]),) * 2 if self.is_over else (self.start[key], self.end[key])
            keys.setdefault(0.0, first)
            keys.setdefault(round(self.seconds, 4), last)
            keys = sorted(keys.items())
            values = np.array([v for _, v in keys])
            if self.is_over and not np.abs(values).any():
                continue
            if np.abs(values - values[0]).max() < 1e-6:
                keys, values = keys[:1], values[:1]
            out[key] = np.array([t for t, _ in keys]), values
        return out

    def row(self, t):
        """All channels at one time."""
        out = {}
        for key, (times, values) in self.tracks().items():
            out[key] = values[0] if len(times) == 1 else PchipInterpolator(times, values)(np.clip(t, times[0], times[-1]))
        return out


def walk(clip, t0, t1, path, cycles, stance, high=0.026, lift=0.27, order=FEET):
    """Four paws in turn along `path(share)` → (place, yaw). The body follows, `stance` says how it stands."""
    span = (t1 - t0) / cycles
    for k in range(9 * int(np.ceil(cycles)) + 1):
        s = k / (9 * int(np.ceil(cycles)))
        at, yaw = path(s)
        row = moved(stance, at, yaw)
        t = t0 + s * (t1 - t0)
        sway = np.sin(2 * np.pi * (t - t0) / span)
        side = ry(yaw) @ np.array([1.0, 0, 0])
        hips = row['hips'] + side * 0.006 * sway + [0, 0.003 * np.cos(4 * np.pi * (t - t0) / span), 0]
        clip.at(t, {key: row[key] for key in ('elbow_l', 'elbow_r', 'knee_l', 'knee_r', 'tail', 'head')})
        clip.at(t, hips=hips, hips_turn=row['hips_turn'] + [0, 5 * sway, 2 * sway], spine_2=stance['spine_2'] + [0, -5 * sway, -1 * sway], chest=stance['chest'] + [0, -5 * sway, -1 * sway])
    for i, foot in enumerate(order):
        n = 0
        while True:
            a = t0 + (n + i / 4) * span
            b = a + lift * span
            if b > t1 + 1e-6:
                break
            # it stands for the middle of the time until its next turn
            s = min((b - t0 + 0.5 * (1 - lift) * span) / (t1 - t0), 1.0)
            at, yaw = path(s)
            row = moved(stance, at, yaw)
            clip.step(foot, a, b, row[foot], row[f'{foot}_turn'], high)
            clip.say(b, 'paw')
            n += 1
    return clip


STAND, SIT, LOAF, CURL, CROUCH = (whole(name) for name in ('stand', 'sit', 'loaf', 'curl', 'crouch'))
#: On its feet, but not stretched: how it stands about on a narrow board.
EASY = {**STAND, 'hips': np.array([0, 0.196, -0.088]), 'hips_turn': np.array([4.0, 0, 0]), 'spine_2': np.array([-3.0, 0, 0]), 'head': np.array([10.0, 0, 0]),
        'hind_l': np.array([0.046, 0.014, -0.090]), 'hind_r': np.array([-0.046, 0.014, -0.090]), 'fore_l': np.array([0.038, 0.014, 0.088]), 'fore_r': np.array([-0.038, 0.014, 0.088]),
        'tail': np.array([(0, 0.215, -0.152), (0, 0.226, -0.195), (0.004, 0.258, -0.228), (0.008, 0.300, -0.245), (0.010, 0.345, -0.250), (0.004, 0.385, -0.240), (-0.010, 0.415, -0.215)]).ravel()}

#: A tail does not fold: from round the paws it first swings out behind on the ground, then it hangs in a bow, then it is up. And back.
BEHIND = np.array([(0, 0.06, -0.150), (0.004, 0.030, -0.195), (0.02, 0.022, -0.235), (0.06, 0.021, -0.245), (0.10, 0.021, -0.225), (0.130, 0.021, -0.185), (0.150, 0.021, -0.14)]).ravel()
BOW = np.array([(0, 0.135, -0.150), (0.003, 0.112, -0.193), (0.010, 0.096, -0.240), (0.020, 0.094, -0.287), (0.028, 0.108, -0.330), (0.030, 0.134, -0.366), (0.026, 0.166, -0.392)]).ravel()


def get_up(clip, t, seconds=0.62, head=None):
    """From sitting to standing: it leans forward and the hind part comes up."""
    clip.at(t, {key: SIT[key] for key in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'tail', 'shape', 'hind_l', 'hind_r', 'hind_l_turn', 'hind_r_turn', 'knee_l', 'knee_r', 'neck')})
    clip.at(t + seconds * 0.45, hips=(0, 0.122, -0.070), hips_turn=(-20, 0, 0), chest=(14, 0, 0), spine_2=(3, 0, 0), shape=(0.45, 0, 0, 0),
            hind_l_turn=(-36, 6, 0), hind_r_turn=(-36, -6, 0))
    clip.at(t + seconds * 0.40, tail=BEHIND).at(t + seconds * 0.75, tail=BOW).at(t + seconds * 1.25, tail=EASY['tail'])
    clip.at(t + seconds, {key: EASY[key] for key in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'shape', 'hind_l_turn', 'hind_r_turn', 'knee_l', 'knee_r', 'neck')}, head=EASY['head'] if head is None else head)
    clip.step('hind_l', t + seconds * 0.55, t + seconds, EASY['hind_l'], (0, 0, 0), 0.012, 10)
    clip.step('hind_r', t + seconds * 0.75, t + seconds * 1.2, EASY['hind_r'], (0, 0, 0), 0.012, 10)
    return clip


def sit_down(clip, t, seconds=0.85):
    """The hind part sinks, the paws come close, the tail goes round them."""
    half = {key: EASY[key] * 0.45 + SIT[key] * 0.55 for key in EASY}
    clip.at(t, {key: EASY[key] for key in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'tail', 'shape', 'head', 'neck', 'knee_l', 'knee_r', 'elbow_l', 'elbow_r', 'hind_l_turn', 'hind_r_turn')})
    clip.at(t + seconds * 0.5, {key: half[key] for key in ('hips', 'hips_turn', 'chest', 'shape')})
    clip.at(t + seconds, {key: SIT[key] for key in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'shape', 'head', 'neck', 'knee_l', 'knee_r', 'elbow_l', 'elbow_r')})
    clip.step('hind_r', t + seconds * 0.10, t + seconds * 0.42, SIT['hind_r'], SIT['hind_r_turn'], 0.010, 0)
    clip.step('hind_l', t + seconds * 0.30, t + seconds * 0.66, SIT['hind_l'], SIT['hind_l_turn'], 0.010, 0)
    clip.step('fore_r', t + seconds * 0.60, t + seconds * 0.88, SIT['fore_r'], SIT['fore_r_turn'], 0.014, 12)
    clip.step('fore_l', t + seconds * 0.85, t + seconds * 1.12, SIT['fore_l'], SIT['fore_l_turn'], 0.014, 12)
    # the tail sinks behind it, then comes round
    clip.at(t + seconds * 0.42, tail=BOW).at(t + seconds * 0.80, tail=BEHIND).at(t + seconds + 0.55, tail=SIT['tail'])
    return clip


def jump_up():
    """From the pavement to the board, along the wall and over its end. From inside one sees nothing of it before the ears come up."""
    ground, far, yaw = -0.52, -0.52, 0.0
    turn = lambda row, at=(0, 0, 0), more=0.0: moved({**STAND, **{k: np.asarray(v, float).ravel() for k, v in row.items()}}, at, yaw + more)
    some = lambda row, *keys: {k: row[k] for k in keys}
    start = turn({**EASY, 'head': (-30, 0, 0)}, (0, ground, far))
    clip = Clip(3.4, start, SIT)
    low = turn({**CROUCH, 'head': (-38, 0, 0), 'neck': (0.6,)}, (0, ground, far))
    body = ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'neck', 'head', 'tail', 'shape')
    clip.at(0.35, {k: start[k] for k in body})
    clip.at(0.70, some(low, *body, 'head_shift', 'blade_l', 'blade_r'))
    for foot, t in (('hind_l', 0.42), ('hind_r', 0.52), ('fore_r', 0.58)):
        clip.step(foot, t, t + 0.12, low[foot], low[f'{foot}_turn'], 0.010, 0)
    # it treads from one hind paw to the other
    side = ry(yaw) @ [1.0, 0, 0]
    for k, t in enumerate((0.82, 0.93, 1.04)):
        m = 1 if k % 2 else -1
        clip.at(t, hips=low['hips'] + side * 0.010 * m + [0, -0.004, 0], hips_turn=low['hips_turn'] + [0, 4 * m, 3 * m])
    clip.at(1.12, hips=low['hips'] + [0, -0.012, 0], hips_turn=low['hips_turn'], head=low['head'], shape=(0, 0, 0, 1), blade_l=(0, 0.018, 0), blade_r=(0, 0.018, 0), head_shift=low['head_shift'])
    for foot in FEET:
        clip.at(1.12, {foot: low[foot], f'{foot}_turn': low[f'{foot}_turn'], f'{foot}_toes': low[f'{foot}_toes']})
    clip.say(1.18, 'leap')
    line = lambda *points: np.array(points)
    # stretched, the hind paws still on the ground
    long = turn(dict(hips=(0, ground + 0.245, far + 0.02), hips_turn=(-66, 0, 0), spine_1=(-3, 0, 0), spine_2=(-3, 0, 0), chest=(0, 0, 0), head=(-34, 0, 0),
                     fore_l=(0.036, ground + 0.44, far + 0.30), fore_r=(-0.036, ground + 0.41, far + 0.30), fore_l_turn=(-10, 0, 0), fore_r_turn=(-10, 0, 0), fore_l_toes=(20, 0, 0), fore_r_toes=(20, 0, 0),
                     hind_l=(0.054, ground + 0.016, far - 0.050), hind_r=(-0.054, ground + 0.016, far - 0.060), hind_l_turn=(30, 0, 0), hind_r_turn=(30, 0, 0),
                     tail=line((0, ground + 0.18, far - 0.07), (0, ground + 0.14, far - 0.10), (0, ground + 0.11, far - 0.14), (0, ground + 0.09, far - 0.18), (0, ground + 0.09, far - 0.23), (0, ground + 0.10, far - 0.28), (0, ground + 0.12, far - 0.32))))
    clip.at(1.26, {k: v for k, v in long.items() if k not in ('shape', 'neck_turn', 'jaw', 'tongue', 'ear_l', 'ear_r', 'lid')}, shape=(0, 0, 0, 0))
    # in the air: the paws are over the edge, the hind legs trail
    over = turn(dict(hips=(0, 0.055, -0.335), hips_turn=(-44, 0, 0), spine_1=(3, 0, 0), spine_2=(5, 0, 0), chest=(6, 0, 0), head=(-6, 0, 0),
                     fore_l=(0.036, 0.125, -0.060), fore_r=(-0.036, 0.145, -0.080), fore_l_turn=(-14, 0, 0), fore_r_turn=(-10, 0, 0), fore_l_toes=(14, 0, 0), fore_r_toes=(24, 0, 0),
                     hind_l=(0.046, -0.105, -0.420), hind_r=(-0.046, -0.125, -0.430), hind_l_turn=(52, 0, 0), hind_r_turn=(56, 0, 0), hind_l_toes=(66, 0, 0), hind_r_toes=(70, 0, 0),
                     tail=line((0, 0.015, -0.38), (0, -0.015, -0.41), (0, -0.055, -0.45), (0, -0.095, -0.48), (0, -0.135, -0.50), (0, -0.175, -0.52), (0, -0.205, -0.55))))
    clip.at(1.40, {k: v for k, v in over.items() if k in long and k not in ('shape', 'neck_turn', 'jaw', 'tongue', 'ear_l', 'ear_r', 'lid')})
    clip.say(1.52, 'paws')
    # front paws stand, hind paws come up between them
    touch = turn(dict(hips=(0, 0.150, -0.170), hips_turn=(-6, 0, 0), spine_1=(8, 0, 0), spine_2=(8, 0, 0), chest=(4, 0, 0), head=(6, 0, 0), blade_l=(0, 0.022, 0), blade_r=(0, 0.022, 0),
                      fore_l=(0.036, 0.014, 0.060), fore_r=(-0.036, 0.014, 0.040), hind_l=(0.046, 0.055, -0.190), hind_r=(-0.046, 0.045, -0.205), hind_l_turn=(24, 0, 0), hind_r_turn=(30, 0, 0), hind_l_toes=(50, 0, 0), hind_r_toes=(54, 0, 0),
                      tail=line((0, 0.15, -0.235), (0, 0.13, -0.27), (0, 0.09, -0.31), (0, 0.04, -0.34), (0, 0.0, -0.37), (0, -0.04, -0.39), (0, -0.07, -0.42))))
    clip.at(1.52, {k: v for k, v in touch.items() if k in long and k not in ('shape', 'neck_turn', 'jaw', 'tongue', 'ear_l', 'ear_r', 'lid')})
    clip.say(1.62, 'land')
    down = turn(dict(hips=(0, 0.150, -0.085), hips_turn=(10, 0, 0), spine_1=(4, 0, 0), spine_2=(-2, 0, 0), chest=(-8, 0, 0), head=(12, 0, 0), blade_l=(0, 0.030, 0), blade_r=(0, 0.030, 0),
                     fore_l=(0.036, 0.014, 0.060), fore_r=(-0.036, 0.014, 0.040), hind_l=(0.046, 0.014, -0.075), hind_r=(-0.046, 0.014, -0.095),
                     tail=line((0, 0.165, -0.150), (0, 0.19, -0.19), (0.01, 0.235, -0.22), (0.02, 0.285, -0.235), (0.03, 0.33, -0.235), (0.03, 0.37, -0.22), (0.02, 0.40, -0.20))))
    clip.at(1.64, {k: v for k, v in down.items() if k in long and k not in ('shape', 'neck_turn', 'jaw', 'tongue', 'ear_l', 'ear_r', 'lid')})
    up = turn(EASY)
    clip.at(1.90, {k: up[k] for k in body if k != 'shape'}, blade_l=(0, 0, 0), blade_r=(0, 0, 0))
    # the tail keeps the balance
    swing = up['tail'].reshape(-1, 3) + np.outer([0, 0.02, 0.05, 0.08, 0.10, 0.11, 0.11], ry(yaw) @ [-1.0, -0.1, 0])
    clip.at(1.90, tail=swing)
    clip.at(2.25, {k: up[k] for k in body if k != 'shape'}, chest=(0, -6, 0), head=(12, 24, 0))
    for foot, t in (('fore_r', 2.06), ('hind_l', 2.20)):
        clip.step(foot, t, t + 0.20, EASY[foot], (0, 0, 0), 0.016, 12)
    clip.say(2.26, 'paw').say(2.40, 'paw')
    sit_down(clip, 2.45, 0.85)
    clip.seconds = 3.85
    return clip


def jump_down():
    """It looks over the edge, lets itself down on its front paws and is on the pavement."""
    ground, yaw, out = -0.52, -68.0, 0.52
    end = moved(SIT, ry(yaw) @ np.array([0, 0, out]) + [0, ground, 0], yaw)
    clip = Clip(4.0, SIT, end)
    turn = lambda row: moved({**STAND, **{k: np.asarray(v, float).ravel() for k, v in row.items()}}, (0, 0, 0), yaw)
    get_up(clip, 0.15, 0.6)
    walk(clip, 0.90, 1.62, lambda s: (tuple(ry(yaw * s) @ np.array([0, 0, 0.045 * s])), yaw * s), 1.25, {**EASY, 'head': np.array([26.0, 0, 0])}, high=0.022, order=('fore_r', 'hind_l', 'fore_l', 'hind_r'))
    skip = ('shape', 'neck_turn', 'jaw', 'tongue', 'ear_l', 'ear_r', 'lid', 'neck')
    line = lambda *points: np.array(points)
    lean = turn(dict(hips=(0, 0.150, -0.030), hips_turn=(18, 0, 0), spine_1=(4, 0, 0), spine_2=(6, 0, 0), chest=(12, 0, 0), head=(34, 0, 0), blade_l=(0, 0.024, 0), blade_r=(0, 0.024, 0),
                     fore_l=(0.034, 0.014, 0.118), fore_r=(-0.034, 0.014, 0.106), hind_l=(0.046, 0.014, -0.050), hind_r=(-0.046, 0.014, -0.060),
                     tail=line((0, 0.185, -0.095), (0, 0.22, -0.12), (0, 0.26, -0.14), (0.01, 0.30, -0.15), (0.02, 0.35, -0.15), (0.02, 0.39, -0.14), (0.01, 0.42, -0.12))))
    clip.at(2.00, {k: v for k, v in lean.items() if k not in skip})
    clip.at(2.12, {k: v for k, v in lean.items() if k not in skip})
    clip.say(2.18, 'leap')
    off = turn(dict(hips=(0, 0.172, 0.075), hips_turn=(20, 0, 0), spine_1=(0, 0, 0), spine_2=(-2, 0, 0), chest=(4, 0, 0), head=(26, 0, 0), blade_l=(0, 0.004, 0), blade_r=(0, 0.004, 0),
                    fore_l=(0.034, 0.030, 0.265), fore_r=(-0.034, 0.020, 0.275), fore_l_turn=(20, 0, 0), fore_r_turn=(20, 0, 0),
                    hind_l=(0.046, 0.014, -0.045), hind_r=(-0.046, 0.014, -0.055), hind_l_turn=(30, 0, 0), hind_r_turn=(30, 0, 0), hind_l_toes=(-20, 0, 0), hind_r_toes=(-20, 0, 0),
                    tail=line((0, 0.205, 0.01), (0, 0.24, -0.02), (0, 0.275, -0.045), (0.01, 0.31, -0.06), (0.02, 0.35, -0.07), (0.02, 0.39, -0.07), (0.01, 0.42, -0.06))))
    clip.at(2.22, {k: v for k, v in off.items() if k not in skip})
    fall = turn(dict(hips=(0, 0.118, 0.205), hips_turn=(44, 0, 0), spine_1=(-4, 0, 0), spine_2=(-6, 0, 0), chest=(4, 0, 0), head=(20, 0, 0), blade_l=(0, -0.010, 0), blade_r=(0, -0.010, 0),
                     fore_l=(0.034, -0.200, 0.380), fore_r=(-0.034, -0.220, 0.390), fore_l_turn=(30, 0, 0), fore_r_turn=(30, 0, 0), fore_l_toes=(10, 0, 0), fore_r_toes=(10, 0, 0),
                     hind_l=(0.046, 0.045, 0.075), hind_r=(-0.046, 0.040, 0.065), hind_l_turn=(66, 0, 0), hind_r_turn=(66, 0, 0), hind_l_toes=(30, 0, 0), hind_r_toes=(30, 0, 0),
                     tail=line((0, 0.175, 0.15), (0, 0.21, 0.13), (0, 0.245, 0.11), (0, 0.275, 0.08), (0, 0.305, 0.05), (0, 0.335, 0.02), (0, 0.365, -0.01))))
    clip.at(2.33, {k: v for k, v in fall.items() if k not in skip})
    clip.say(2.46, 'paws')
    hit = turn(dict(hips=(0, -0.215, 0.375), hips_turn=(42, 0, 0), spine_1=(6, 0, 0), spine_2=(8, 0, 0), chest=(-20, 0, 0), head=(8, 0, 0), blade_l=(0, 0.030, 0), blade_r=(0, 0.030, 0),
                    fore_l=(0.036, ground + 0.014, 0.500), fore_r=(-0.036, ground + 0.014, 0.520), hind_l=(0.050, -0.330, 0.340), hind_r=(-0.050, -0.320, 0.330), hind_l_turn=(-6, 0, 0), hind_r_turn=(-6, 0, 0), hind_l_toes=(20, 0, 0), hind_r_toes=(20, 0, 0),
                    tail=line((0, -0.17, 0.33), (0, -0.13, 0.31), (0, -0.09, 0.30), (0, -0.05, 0.28), (0, -0.01, 0.26), (0, 0.03, 0.24), (0, 0.06, 0.21))))
    # the hind paws go out over the edge before they go down
    clear = turn(dict(hind_l=(0.048, 0.020, 0.270), hind_r=(-0.048, 0.015, 0.265), hips=(0, -0.010, 0.300), hips_turn=(46, 0, 0)))
    clip.at(2.40, {k: clear[k] for k in ('hind_l', 'hind_r', 'hips', 'hips_turn')})
    clip.at(2.46, {k: v for k, v in hit.items() if k not in skip})
    clip.say(2.58, 'land')
    stand = moved(EASY, ry(yaw) @ np.array([0, 0, out]) + [0, ground, 0], yaw)
    low = {**stand, 'hips': stand['hips'] + [0, -0.045, 0], 'hips_turn': stand['hips_turn'] + [2, 0, 0]}
    clip.at(2.60, {k: low[k] for k in ('hips', 'hips_turn', 'hind_l', 'hind_r', 'hind_l_turn', 'hind_r_turn', 'hind_l_toes', 'hind_r_toes', 'spine_1', 'spine_2', 'chest', 'head', 'tail', 'fore_l', 'fore_r', 'knee_l', 'knee_r', 'elbow_l', 'elbow_r')})
    clip.at(2.88, {k: stand[k] for k in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'head', 'tail')}, blade_l=(0, 0, 0), blade_r=(0, 0, 0))
    other = Clip(1.6, EASY, SIT)
    sit_down(other, 0.15, 0.85)
    for key, keys in other.keys.items():
        for t, value in keys:
            clip.at(2.95 + t, moved({key: value}, ry(yaw) @ np.array([0, 0, out]) + [0, ground, 0], yaw))
    clip.seconds = 4.6
    clip.leads = [*np.round(ry(yaw) @ np.array([0, 0, out]) + [0, ground, 0], 5).tolist(), yaw]
    return clip


def settle():
    """Once round itself, and down on the belly, as if there had ever been grass on that board."""
    clip = Clip(8.0, SIT, moved(LOAF, yaw=360))
    get_up(clip, 0.2, 0.7, head=(34, 10, 0))
    nose_down = {**EASY, 'head': np.array([34.0, 40.0, -6.0]), 'chest': np.array([4.0, 13, 0]), 'spine_2': np.array([-2.0, 12, 0]), 'spine_1': np.array([0.0, 9, 0])}
    nose_down['hips_turn'] = nose_down['hips_turn'] + [0, -14, 0]

    def path(s):
        """On our board it has to keep away from the glass, and that is on its left."""
        out = 0.076 * ramp(s, 0.0, 0.13) * (1 - ramp(s, 0.82, 1.0))
        return (-out, 0.0, 0.0), 360 * s ** 0.95

    walk(clip, 1.15, 5.35, path, 4.25, nose_down, high=0.024)
    lay_down(clip, 5.6, 1.7, 360.0)
    clip.seconds = 7.9
    return clip


def lay_down(clip, t, seconds, yaw=0.0):
    """Front first, then the rest, and the paws disappear in the fur."""
    easy, loaf = moved(EASY, yaw=yaw), moved(LOAF, yaw=yaw)
    body = ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'neck', 'head', 'tail', 'shape', 'knee_l', 'knee_r', 'elbow_l', 'elbow_r', 'blade_l', 'blade_r', 'head_shift')
    clip.at(t, {k: easy[k] for k in body})
    kneel = {**easy, 'hips': easy['hips'] + [0, -0.020, 0], 'hips_turn': easy['hips_turn'] + [20, 0, 0], 'chest': np.array([-8.0, 0, 0]), 'blade_l': np.array([0, 0.034, 0]), 'blade_r': np.array([0, 0.034, 0])}
    clip.at(t + seconds * 0.40, {k: kneel[k] for k in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'blade_l', 'blade_r', 'shape')})
    clip.step('fore_l', t + 0.02 * seconds, t + seconds * 0.25, loaf['fore_l'], loaf['fore_l_turn'], 0.016, 0)
    clip.step('fore_r', t + 0.16 * seconds, t + seconds * 0.38, loaf['fore_r'], loaf['fore_r_turn'], 0.016, 0)
    clip.step('hind_r', t + 0.40 * seconds, t + seconds * 0.62, loaf['hind_r'], loaf['hind_r_turn'], 0.010, 0)
    clip.step('hind_l', t + 0.54 * seconds, t + seconds * 0.76, loaf['hind_l'], loaf['hind_l_turn'], 0.010, 0)
    clip.at(t + seconds * 0.95, {k: loaf[k] for k in body if k != 'tail'})
    behind = np.array([(0, 0.075, -0.165), (0.004, 0.040, -0.205), (0.02, 0.022, -0.245), (0.06, 0.021, -0.262), (0.10, 0.021, -0.245), (0.135, 0.021, -0.205), (0.150, 0.021, -0.155)])
    clip.at(t + seconds * 0.72, tail=(behind @ ry(yaw).T)).at(t + seconds + 0.45, tail=loaf['tail'])
    return clip


def rest():
    """The front paws go forward until it lies."""
    clip = Clip(2.6, SIT, LOAF)
    clip.at(0.15, {k: SIT[k] for k in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'shape', 'blade_l', 'blade_r')})
    clip.step('fore_r', 0.10, 0.42, (-0.034, 0.014, 0.128), (-14, 0, 0), 0.014, 8)
    clip.step('fore_l', 0.50, 0.85, (0.030, 0.014, 0.140), (-30, 0, 0), 0.014, 8)
    clip.at(1.0, hips=(0, 0.074, -0.086), hips_turn=(-26, 0, 0), chest=(8, 0, 0), spine_2=(6, 0, 0), shape=(0.5, 0.4, 0, 0), blade_l=(0, 0.022, 0), blade_r=(0, 0.022, 0))
    clip.step('fore_r', 1.15, 1.65, LOAF['fore_r'], LOAF['fore_r_turn'], 0.006, 0)
    clip.step('fore_l', 1.45, 1.95, LOAF['fore_l'], LOAF['fore_l_turn'], 0.006, 0)
    clip.at(1.8, {k: LOAF[k] for k in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'shape', 'blade_l', 'blade_r')})
    return clip


def rise():
    clip = Clip(1.9, LOAF, SIT)
    clip.at(0.15, {k: LOAF[k] for k in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'shape', 'blade_l', 'blade_r')})
    clip.step('fore_l', 0.10, 0.45, (0.032, 0.014, 0.112), (0, 0, 0), 0.010, 6)
    clip.step('fore_r', 0.30, 0.62, (-0.032, 0.014, 0.104), (0, 0, 0), 0.010, 6)
    clip.at(0.80, hips=(0, 0.074, -0.088), hips_turn=(-28, 0, 0), chest=(12, 0, 0), spine_2=(6, 0, 0), shape=(0.6, 0.3, 0, 0), blade_l=(0, 0.012, 0), blade_r=(0, 0.012, 0))
    clip.at(1.25, {k: SIT[k] for k in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'shape', 'blade_l', 'blade_r')})
    clip.step('fore_l', 1.05, 1.35, SIT['fore_l'], SIT['fore_l_turn'], 0.014, 10)
    clip.step('fore_r', 1.38, 1.68, SIT['fore_r'], SIT['fore_r_turn'], 0.014, 10)
    return clip


def curl_up():
    """The head goes round to the tail, and the rest follows it over onto one side."""
    clip = Clip(3.4, LOAF, CURL)
    clip.at(0.10, {k: LOAF[k] for k in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'shape', 'head', 'neck_turn')})
    clip.at(0.80, chest=(-4, 22, 4), spine_2=(2, 16, 4), spine_1=(2, 10, 4), hips=(-0.022, 0.074, -0.086), hips_turn=(-4, -2, 6), head=(18, 78, 0), neck_turn=(10, 6, 0), lid=(0.75,), shape=(0, 0.8, 0.1, 0))
    clip.at(1.80, hips=CURL['hips'] * 0.62 + LOAF['hips'] * 0.38, hips_turn=CURL['hips_turn'] * 0.62, spine_1=CURL['spine_1'] * 0.7, spine_2=CURL['spine_2'] * 0.7, chest=CURL['chest'] * 0.7, head=(30, 135, -8), neck_turn=(34, 8, 0), lid=(0.5,), shape=(0, 0.25, 0.65, 0))
    clip.at(2.55, {k: CURL[k] for k in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'shape')}, head=CURL['head'] + [-6, 0, 0], neck_turn=CURL['neck_turn'] - [8, 0, 0], lid=(0.3,))
    for foot, t in (('fore_r', 0.55), ('fore_l', 0.85), ('hind_r', 1.10), ('hind_l', 1.35)):
        clip.step(foot, t, t + 0.75, CURL[foot], CURL[f'{foot}_turn'], 0.012, 0)
    clip.at(1.2, tail=LOAF['tail']).at(2.0, tail=LOAF['tail'] * 0.4 + CURL['tail'] * 0.6).at(2.9, tail=CURL['tail'])
    return clip


def uncurl():
    clip = Clip(2.6, CURL, LOAF)
    clip.at(0.15, lid=(0,)).at(0.55, lid=(0.55,), head=(16, 150, -12), neck_turn=(30, 8, 0))
    clip.at(1.10, hips=CURL['hips'] * 0.62 + LOAF['hips'] * 0.38, hips_turn=CURL['hips_turn'] * 0.62, spine_1=CURL['spine_1'] * 0.7, spine_2=CURL['spine_2'] * 0.7, chest=CURL['chest'] * 0.7, head=(4, 96, -4), neck_turn=(6, 6, 0), shape=(0, 0.25, 0.65, 0))
    clip.at(2.0, {k: LOAF[k] for k in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'shape', 'neck_turn')}, head=(2, 14, 0), lid=(0.8,))
    for foot, t in (('hind_l', 0.55), ('hind_r', 0.80), ('fore_l', 1.05), ('fore_r', 1.30)):
        clip.step(foot, t, t + 0.70, LOAF[foot], LOAF[f'{foot}_turn'], 0.012, 0)
    clip.at(0.6, tail=CURL['tail']).at(1.4, tail=LOAF['tail'] * 0.55 + CURL['tail'] * 0.45).at(2.3, tail=LOAF['tail'])
    return clip


def stretch():
    """After a long sleep: up, the front paws far out, the hind part high, and a yawn in it. Then it sits."""
    clip = Clip(6.0, LOAF, SIT)
    body = ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'neck', 'head', 'shape', 'blade_l', 'blade_r', 'elbow_l', 'elbow_r', 'knee_l', 'knee_r', 'head_shift')
    clip.at(0.15, {k: LOAF[k] for k in body})
    clip.step('fore_l', 0.05, 0.35, (0.038, 0.014, 0.118), (0, 0, 0), 0.010, 6)
    clip.step('fore_r', 0.25, 0.55, (-0.038, 0.014, 0.112), (0, 0, 0), 0.010, 6)
    clip.step('hind_l', 0.45, 0.75, (0.048, 0.014, -0.100), (0, 0, 0), 0.010, 0)
    clip.step('hind_r', 0.62, 0.92, (-0.048, 0.014, -0.112), (0, 0, 0), 0.010, 0)
    clip.at(1.05, {k: EASY[k] for k in body if k != 'hips'}, hips=(0, 0.200, -0.095))
    clip.at(0.10, tail=LOAF['tail']).at(0.55, tail=BEHIND).at(0.85, tail=BOW).at(1.25, tail=EASY['tail'])
    clip.step('fore_l', 1.10, 1.40, (0.042, 0.014, 0.170), (-20, 0, 0), 0.012, 6)
    clip.step('fore_r', 1.32, 1.62, (-0.042, 0.014, 0.176), (-20, 0, 0), 0.012, 6)
    up = np.array([(0, 0.24, -0.185), (0, 0.27, -0.215), (0, 0.31, -0.235), (0.006, 0.35, -0.245), (0.01, 0.39, -0.24), (0.006, 0.425, -0.225), (-0.006, 0.45, -0.195)])
    bow = dict(hips=(0, 0.222, -0.128), hips_turn=(36, 0, 0), spine_1=(-3, 0, 0), spine_2=(-6, 0, 0), chest=(-14, 0, 0), blade_l=(0, 0.034, 0.010), blade_r=(0, 0.034, 0.010))
    clip.at(1.95, bow, head=(-14, 0, 0), tail=up)
    clip.at(2.95, bow, hips=(0, 0.224, -0.136), head=(-20, 0, 0), tail=up + [0, 0.008, 0])
    # the yawn
    clip.at(1.75, jaw=(0,), lid=(0.8,)).at(2.35, jaw=(40,), lid=(0,), tongue=(0.010, -8)).at(2.80, jaw=(44,), lid=(0,), tongue=(0.012, -10), ear_l=(-16, 0, -8), ear_r=(-16, 0, 8)).at(3.25, jaw=(0,), tongue=(0, 0), lid=(0.5,), ear_l=(0, 0, 0), ear_r=(0, 0, 0))
    clip.say(2.05, 'yawn')
    clip.at(3.60, {k: EASY[k] for k in body}, tail=EASY['tail'])
    clip.step('fore_l', 3.10, 3.42, EASY['fore_l'], (0, 0, 0), 0.014, 8)
    clip.step('fore_r', 3.30, 3.62, EASY['fore_r'], (0, 0, 0), 0.014, 8)
    sit_down(clip, 3.9, 0.9)
    clip.seconds = 5.6
    return clip


def wash():
    """It licks a paw and wipes over the ear with it."""
    clip = Clip(12.0, SIT, SIT)
    mouth = np.array([-0.014, 0.212, 0.196])
    lick, near = dict(head=(20, -9, 5), head_shift=(0, -0.006, 0.004)), dict(chest=(24, -4, 1), spine_2=(10, -3, 0))
    clip.at(0.15, {k: SIT[k] for k in ('head', 'head_shift', 'chest', 'spine_2', 'hips', 'fore_r', 'fore_r_turn', 'fore_r_toes', 'elbow_r', 'neck_turn', 'lid')})
    paw = dict(fore_r=mouth, fore_r_turn=(-100, 12, 0), fore_r_toes=(-62, 12, 0), elbow_r=(-0.5, -0.7, -0.6))
    clip.at(0.75, lick, **near, **paw, hips=(0.006, 0.076, -0.080), lid=(0.35,))
    t = 0.85

    def licks(t, count):
        for _ in range(count):
            clip.at(t, tongue=(0, 0), jaw=(3,), head=(24, -9, 5), fore_r=mouth).at(t + 0.10, tongue=(0.017, 16), jaw=(11,), head=(25, -9, 5))
            clip.at(t + 0.24, tongue=(0.018, -22), jaw=(9,), head=(14, -9, 5), fore_r=mouth + [0, -0.004, 0]).at(t + 0.33, tongue=(0, 0), jaw=(3,), head=(16, -9, 5))
            clip.say(t + 0.08, 'lick')
            t += 0.40
        return t

    def wipe(t, high):
        """Up beside the ear, over it, and forward down across the eye."""
        clip.at(t, tongue=(0, 0), jaw=(0,), head=(18, -9, 5), neck_turn=(0, 0, 0), ear_r=(0, 0, 0), fore_r=mouth, lid=(0.35,), fore_r_turn=(-100, 12, 0), fore_r_toes=(-62, 12, 0))
        clip.at(t + 0.24, fore_r=(-0.118, 0.262, 0.135), fore_r_turn=(-150, 10, 0), fore_r_toes=(-120, 10, 0), elbow_r=(-1, -0.4, 0.1), head=(24, 0, 16), head_shift=(0.006, -0.002, 0.002))
        clip.at(t + 0.42, fore_r=(-0.120, 0.302 + high, 0.104), fore_r_turn=(-168, 0, -8), fore_r_toes=(-150, 0, -8), head=(30, 4, 26), head_shift=(0.010, 0, 0), ear_r=(0, 0, 0), lid=(0,))
        clip.at(t + 0.58, fore_r=(-0.122, 0.297 + high * 0.5, 0.150), fore_r_turn=(-156, -10, -8), fore_r_toes=(-134, -10, -8), head=(28, 6, 22), head_shift=(0.010, 0, -0.002), ear_r=(34, 0, 14), lid=(0,))
        clip.at(t + 0.72, fore_r=(-0.094, 0.256, 0.198), fore_r_turn=(-136, -4, 0), fore_r_toes=(-106, -4, 0), head=(20, 2, 10), head_shift=(0.008, 0, -0.004), ear_r=(8, 0, 4), elbow_r=(-0.8, -0.6, -0.2))
        clip.at(t + 0.84, fore_r=(-0.050, 0.216, 0.214), fore_r_turn=(-116, 6, 0), fore_r_toes=(-80, 6, 0), head=(17, -5, 6), ear_r=(0, 0, 0), elbow_r=(-0.6, -0.7, -0.5))
        clip.at(t + 0.96, fore_r=mouth, fore_r_turn=(-100, 12, 0), fore_r_toes=(-62, 12, 0), elbow_r=(-0.5, -0.7, -0.6), head=(20, -9, 5), head_shift=(0, -0.006, 0.004), lid=(0.35,))
        clip.say(t + 0.5, 'wipe')
        return t + 1.0

    t = licks(t, 5)
    t = wipe(t + 0.05, 0.0)
    t = licks(t, 2)
    t = wipe(t + 0.05, 0.012)
    t = licks(t, 3)
    t = wipe(t + 0.05, 0.020)
    t = licks(t, 1)
    # the paw is forgotten for a moment, then goes down
    clip.at(t + 0.15, tongue=(0, 0), jaw=(0,), head=(4, 6, 0), lid=(1,)).at(t + 0.75, head=(3, 10, 0), fore_r=mouth + [0, -0.030, -0.010], fore_r_turn=(-96, 8, 0), fore_r_toes=(-40, 8, 0))
    clip.at(t + 0.80, chest=near['chest'], spine_2=near['spine_2'])
    clip.at(t + 1.25, fore_r=SIT['fore_r'], fore_r_turn=SIT['fore_r_turn'], fore_r_toes=SIT['fore_r_toes'], elbow_r=SIT['elbow_r'], chest=SIT['chest'], spine_2=SIT['spine_2'], hips=SIT['hips'])
    clip.say(t + 1.25, 'paw')
    clip.seconds = round(t + 1.7, 2)
    return clip


def scratch():
    """Behind the left ear, with all it has."""
    clip = Clip(4.0, SIT, SIT)
    clip.at(0.10, {k: SIT[k] for k in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'head', 'neck_turn', 'lid', 'hind_l', 'hind_l_turn', 'hind_l_toes', 'knee_l', 'shape')})
    ear = np.array([0.098, 0.268, 0.052])
    pose = dict(hips=(-0.010, 0.074, -0.076), hips_turn=(-44, -6, 9), spine_1=(-2, 4, -3), spine_2=(10, 8, -4), chest=(24, 10, -6), neck_turn=(0, 0, -4), head=(16, 30, -34), lid=(0.15,), shape=(0.8, 0, 0, 0), knee_l=(1, 0.5, 0.25))
    clip.at(0.62, pose, hind_l=ear, hind_l_turn=(-150, 60, 0), hind_l_toes=(-150, 60, 0))
    t, k = 0.70, 0
    while t < 2.55:
        m = 1 if k % 2 else -1
        clip.at(t, hind_l=ear + [0.004 * m, 0.016 * m, 0.008 * m], hind_l_turn=(-150 - 10 * m, 60, 0), hind_l_toes=(-150 - 26 * m, 60, 0), head=np.array([16, 30, -34]) + [1.2 * m, 0, 2.0 * m], ear_l=(-10 + 6 * m, 0, -6))
        if m > 0:
            clip.say(t, 'scratch')
        t, k = t + 0.075, k + 1
    clip.at(t + 0.1, pose, hind_l=ear + [0.012, -0.03, 0.02], hind_l_turn=(-130, 50, 0), hind_l_toes=(-120, 50, 0), ear_l=(0, 0, 0))
    clip.at(t + 0.65, {k: SIT[k] for k in ('hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'neck_turn', 'hind_l', 'hind_l_turn', 'hind_l_toes', 'knee_l', 'shape')}, head=(6, 8, -4), lid=(0.8,))
    # and it shakes its head once
    for i, a in enumerate((-16, 15, -12, 9, -5)):
        clip.at(t + 0.85 + 0.075 * i, head=(4, a * 0.5, a), ear_l=(-6, 0, -a * 0.8), ear_r=(-6, 0, -a * 0.8))
    clip.at(t + 1.35, head=SIT['head'], ear_l=(0, 0, 0), ear_r=(0, 0, 0))
    clip.say(t + 0.66, 'paw').say(t + 0.86, 'shake')
    clip.seconds = round(t + 1.5, 2)
    return clip


def yawn():
    """Goes over whatever pose it is in."""
    clip = Clip(2.7, None, None, True)
    clip.at(0.25, head=(4, 0, 0), jaw=(0,)).at(0.95, head=(-20, 0, 3), jaw=(34,), tongue=(0.008, -6), lid=(-0.9,), ear_l=(-14, 0, -10), ear_r=(-14, 0, 10))
    clip.at(1.55, head=(-24, 0, 4), jaw=(46,), tongue=(0.013, -12), lid=(-1,), ear_l=(-20, 0, -14), ear_r=(-20, 0, 14)).at(1.95, head=(-8, 0, 1), jaw=(4,), tongue=(0, 0), lid=(-1,), ear_l=(-4, 0, 0), ear_r=(-4, 0, 0))
    clip.at(2.25, head=(2, 0, 0), jaw=(0,), lid=(-0.5,))
    return clip.say(0.7, 'yawn')


def smack():
    """The tongue goes over the nose, once."""
    clip = Clip(0.8, None, None, True)
    clip.at(0.15, tongue=(0, 0), jaw=(0,)).at(0.32, tongue=(0.017, -28), jaw=(8,), head=(-2, 0, 0)).at(0.48, tongue=(0.018, -46), jaw=(7,), head=(-3, 0, 0)).at(0.66, tongue=(0, 0), jaw=(0,), head=(0, 0, 0))
    return clip.say(0.34, 'lick')


CLIPS = {make.__name__: make() for make in (jump_up, jump_down, settle, rest, rise, curl_up, uncurl, stretch, wash, scratch, yawn, smack)}


def pose_at(clip, t, over=None):
    """Channels for stand(). A clip that goes over others needs one to go over."""
    row = clip.row(t)
    if clip.is_over:
        row = {key: value + row.get(key, 0) for key, value in whole(over or 'sit').items()}
    return shaped(row)
