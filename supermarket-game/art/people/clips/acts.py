"""All clips. Right hands do things, left arms carry. One-shots begin and end in the common stand (or in the pose their
name says), so that the game can chain them. Heights fit the shop: boards at 0.14 to 1.66 m, counters 0.95 m high."""
import numpy as np

from act import FPS, RIG, STAND, Act, Clip, eased
from rot import inv, ry
from walk import walk, wave

TAU = 2 * np.pi
CLIPS = {}


def clip(f):
    CLIPS[f.__name__] = f
    return f


def breathe(a, every=3.0, deep=1.0):
    """Breath that fits into the loop."""
    n = max(1, round(a.seconds / every)) if a.loop else a.seconds / every
    w = TAU * n / a.seconds
    a.add('back', lambda t: np.stack([-0.7 * deep * np.sin(w * t), 0 * t, 0 * t], 1))
    for s in 'lr':
        a.add(f'{s}_shrug', lambda t: np.stack([1.3 * deep * np.sin(w * t - 0.4), 0.8 * deep * np.sin(w * t - 0.4)], 1))
        a.add(f'{s}_arm', lambda t: np.stack([0 * t, 0.7 * deep * np.sin(w * t - 0.6), 0 * t], 1))
    return a


def blink(a, *times):
    for t in times:
        k = np.round(t * FPS) / FPS
        a.key(max(k - 2 / FPS, 0), lids=0).key(k, lids=1).key(k + 1 / FPS, lids=1).key(k + 4 / FPS, lids=0)
    return a


# --- poses that clips start from ------------------------------------------------------------------------------

HOLD = dict(r_ik=1, r_at=(-0.085, 1.085, 0.315), r_f=(0.55, 0.10, 0.82), r_p=(0.80, 0.05, -0.55), r_pole=6, r_curl=0.50, r_thumb=0.55)
BASKET = dict(l_ik=1, l_at=(0.105, 1.085, 0.285), l_f=(-0.62, 0.22, 0.75), l_p=(-0.62, 0.42, -0.62), l_pole=4, l_curl=0.62, l_thumb=0.55, l_shrug=(1.5, 2), back=(1.0, 0, -1.6), hips=(0.006, -0.008, 0))
BOX = dict(l_ik=1, r_ik=1, l_at=(0.205, 0.950, 0.332), r_at=(-0.205, 0.950, 0.332), l_f=(-0.10, -0.10, 1.0), r_f=(0.10, -0.10, 1.0), l_p=(-0.80, 0.55, 0), r_p=(0.80, 0.55, 0),
           l_pole=12, r_pole=12, l_curl=0.26, r_curl=0.26, l_curl2=0.35, r_curl2=0.35, l_thumb=0.10, r_thumb=0.10, back=(-4.5, 0, 0), hips=(0, -0.012, 0.012), l_shrug=(-2, 3), r_shrug=(-2, 3), look=(0, 3, 0))


# --- standing ------------------------------------------------------------------------------------------------------

# Nobody stands like a post: the weight lies on the right leg, that hip is up, that shoulder is down, the arms differ.
EASE = dict(hips=(-0.038, -0.015, 0.0), turn_hips=(0, 4, -3.8), back=(1.5, -3, 6.6), look=(2, 0, 1.2),
            l_foot=(0.030, 0.036, 0, 22, 0), r_foot=(-0.002, -0.004, 0, -7, 0), l_arm=(6, 6, -6), r_arm=(-1, 11, -8),
            l_elbow=26, r_elbow=11, l_roll=28, r_roll=10, l_curl=0.32, r_curl=0.18, l_shrug=(1.5, 1), r_shrug=(-2.5, 0))


def ease(a, k=1.0):
    """The same stance, added to what a loop does (k negative: weight on the left leg)."""
    q = abs(k)
    a.add('hips', lambda t: np.tile([-0.038 * k, -0.010 * q, 0.0], (len(t), 1)))
    a.add('turn_hips', lambda t: np.tile([0, 4 * k, -3.8 * k], (len(t), 1)))
    a.add('back', lambda t: np.tile([0, -3 * k, 6.4 * k], (len(t), 1)))
    free, other = ('l', 'r') if k > 0 else ('r', 'l')
    m = 1 if free == 'l' else -1
    a.add(f'{free}_foot', lambda t: np.tile([m * 0.022 * q, 0.036 * q, 0, m * 13 * q, 0], (len(t), 1)))
    a.add(f'{free}_shrug', lambda t: np.tile([1.5 * q, 0], (len(t), 1)))
    a.add(f'{other}_shrug', lambda t: np.tile([-2.5 * q, 0], (len(t), 1)))
    return a


def by_wrist(wrist, f, p):
    """Goal of a hand from the place of its wrist. f: where the fingers point, p: where the palm looks."""
    f, p = np.array(f, float), np.array(p, float)
    f /= np.linalg.norm(f)
    p -= f * (p @ f)
    p /= np.linalg.norm(p)
    return dict(at=tuple(np.array(wrist, float) + 0.088 * f + 0.030 * p), f=tuple(f), p=tuple(p))


def side(s, **values):
    return {f'{s}_{k}': v for k, v in values.items()}


@clip
def idle_1():
    a = Act('idle_1', 6.0, loop=True, base=EASE)
    a.about = 'stands at ease on the right leg, one shoulder lower, breathes'
    breathe(a)
    a.add('hips', lambda t: np.stack([0.006 * np.sin(TAU * t / 6), -0.0015 * np.cos(TAU * t / 3), 0.004 * np.sin(TAU * t / 6 + 1)], 1))
    a.add('turn_hips', lambda t: np.stack([0 * t, 0.8 * np.sin(TAU * t / 6 + 0.6), 0.7 * np.sin(TAU * t / 6)], 1))
    a.key(0, look=(2, 0, 1.2)).key(1.6, look=(8, 1, 2.6)).key(2.6, look=(9, 1.5, 2.8)).key(3.6, look=(-5, -1, 0.4)).key(4.9, look=(-6, 0, 0.0))
    return blink(a, 0.9, 3.4)


@clip
def idle_2():
    a = Act('idle_2', 9.0, loop=True, base=EASE)
    a.about = 'changes from the right leg to the left and back, looks about a little'
    breathe(a, 3.0)
    to = dict(hips=(0.036, -0.016, 0.004), turn_hips=(1, -5, 3.8), back=(1.2, 4, -6.6))
    for t in (0, 2.6, 7.7):
        a.key(t, **{k: EASE[k] for k in to})
    a.key(3.0, hips=(-0.014, -0.004, -0.006), turn_hips=(1, 1, -1.0)).key(3.6, **to).key(5.4, hips=(0.040, -0.018, 0.0), turn_hips=(1, -6, 4.2), back=(1.6, 5, -7)).key(6.8, **to).key(7.2, hips=(0.010, -0.004, -0.006), turn_hips=(1, -1, 1.0))
    lf, rf = EASE['l_foot'], EASE['r_foot']
    a.key(2.4, l_foot=lf).key(2.72, l_foot=(0.018, 0.018, 0.014, 15, 6)).key(3.0, l_foot=(0.004, 0.0, 0, 8, 0)).key(7.3, l_foot=(0.004, 0.0, 0, 8, 0)).key(7.62, l_foot=(0.016, 0.018, 0.014, 15, 6)).key(7.9, l_foot=lf)
    a.key(3.3, r_foot=rf).key(3.6, r_foot=(-0.014, 0.014, 0.014, -14, 6)).key(3.95, r_foot=(-0.032, 0.032, 0, -21, 0)).key(6.5, r_foot=(-0.032, 0.032, 0, -21, 0)).key(6.8, r_foot=(-0.016, 0.014, 0.014, -14, 5)).key(7.1, r_foot=rf)
    a.key(0, look=(2, 0, 1.2)).key(1.2, look=(10, 1, 2.4)).key(2.4, look=(12, 2, 2.6)).key(3.3, look=(-8, 0, 0)).key(4.2, look=(-17, -1, -1.4)).key(6.1, look=(-19, 0, -1.8)).key(7.2, look=(0, 1, 0.4)).key(8.4, look=(2, 0, 1.2))
    for t in (0, 2.6, 7.9):
        a.key(t, l_arm=EASE['l_arm'], r_arm=EASE['r_arm'], l_elbow=EASE['l_elbow'], r_elbow=EASE['r_elbow'])
    a.key(3.9, l_arm=(-1, 11, -8), r_arm=(6, 6, -6), l_elbow=12, r_elbow=25).key(6.7, l_arm=(-1, 11, -8), r_arm=(6, 6, -6), l_elbow=12, r_elbow=25)
    a.lag(l_arm=0.22, r_arm=0.22, l_elbow=0.3, r_elbow=0.3)
    return blink(a, 1.0, 3.2, 6.9)


@clip
def idle_pocket():
    a = Act('idle_pocket', 8.0, loop=True, base={**EASE, 'look': (3, -1, 3.5)}, space={'l': 'pelvis', 'r': 'pelvis'})
    a.about = 'right hand in the pocket before the belly, left fist on the hip; hums and nods to it'
    breathe(a, 4.0)
    w = TAU / 8
    a.add('hips', lambda t: np.stack([0.008 * np.sin(w * t), 0.0015 * np.sin(2 * w * t), 0.003 * np.sin(w * t + 1)], 1))
    a.add('turn_hips', lambda t: np.stack([0 * t, 1.2 * np.sin(w * t + 0.6), 1.0 * np.sin(w * t)], 1))
    a.key(0, **side('r', ik=1, curl=0.10, curl2=0.12, thumb=0.10, pole=-8, **by_wrist((-0.056, 0.966, 0.168), (0.26, -0.90, -0.66), (0.34, 0.05, -0.94))))
    a.key(0, **side('l', ik=1, curl=0.62, curl2=0.66, thumb=0.45, pole=-46, **by_wrist((0.240, 1.000, 0.012), (-0.34, -0.50, 0.80), (-0.90, 0.40, -0.10))))
    # the head keeps time while the lips are pointed
    a.key(0, look=(3, -1, 3.5)).key(1.4, look=(-12, 0, 2)).key(2.2, look=(-13, 0, 1.6))
    for i in range(4):
        a.key(2.6 + 0.62 * i, look=(-11 + 5 * i, 4.5, 2 + 1.2 * i)).key(2.91 + 0.62 * i, look=(-10 + 5 * i, -1.5, 2.5 + 1.2 * i))
    a.key(5.6, look=(9, -2, 5)).key(6.6, look=(8, -1, 5)).key(7.5, look=(4, -1, 3.6))
    a.key(2.2, brow=0).key(2.8, brow=5).key(4.8, brow=5).key(5.4, brow=0)
    a.hold_body('r', 'belly').hold_body('l', 'pelvis')
    a.say((0, 'smile'), (2.3, 'whistle'), (5.1, 'smile'))
    return blink(a, 1.2, 5.3)


@clip
def idle_behind():
    a = Act('idle_behind', 9.0, loop=True, base={**EASE, 'back': (0.5, -3, 6.2), 'look': (0, 2, -1.5), 'l_shrug': (0, -5), 'r_shrug': (-2.5, -5)}, space={'l': 'pelvis', 'r': 'pelvis'})
    a.about = 'hands behind the back, one in the other; inspects what lies before him from left to right'
    breathe(a, 4.5)
    w = TAU / 9
    a.add('hips', lambda t: np.stack([0.007 * np.sin(w * t), 0 * t, 0.006 * np.sin(2 * w * t)], 1))
    a.add('turn_hips', lambda t: np.stack([0.5 * np.sin(2 * w * t), 1.5 * np.sin(w * t + 0.4), 0.8 * np.sin(w * t)], 1))
    a.key(0, **side('l', ik=1, curl=0.16, curl2=0.20, thumb=0.35, pole=26, **by_wrist((0.092, 0.985, -0.158), (-0.86, -0.42, -0.06), (-0.05, 0.0, -1))))
    a.key(0, **side('r', ik=1, curl=0.26, curl2=0.34, thumb=0.20, pole=26, **by_wrist((-0.074, 0.975, -0.196), (0.86, -0.42, -0.02), (0.05, 0.10, -1))))
    a.key(0, look=(0, 2, -1.5)).key(1.0, look=(20, 6, -3)).key(2.0, look=(22, 7, -3)).key(2.6, look=(6, 8, -1)).key(3.4, look=(5, 8, -1)).key(4.0, look=(-14, 7, 2)).key(5.6, look=(-16, 9, 4)).key(6.3, look=(-15, -3, 4)).key(7.4, look=(-12, -2, 3)).key(8.4, look=(-1, 2, -1))
    a.key(3.9, brow=0, frown=0, brow_l=0).key(4.6, brow=0, frown=4, brow_l=5).key(5.7, brow=0, frown=4, brow_l=5).key(6.4, brow=7, frown=0, brow_l=2).key(7.4, brow=3, brow_l=0).key(8.4, brow=0)
    a.hold_body('r', 'pelvis').hold_body('l', 'pelvis')
    a.say((0, 'rest'), (4.5, 'doubt'), (6.4, 'rest'))
    return blink(a, 0.8, 2.4, 3.8, 6.1)


@clip
def idle_3():
    a = Act('idle_3', 7.0, loop=True)
    a.about = 'rocks up on the toes once, a sigh, hands meet in front'
    breathe(a, 3.5, 0.8)
    a.key(0, hips=(0, -0.006, 0), back=(1.5, 0, 0), look=(0, 0, 0))
    a.key(1.0, hips=(0, -0.016, -0.006), l_foot=(0.008, 0, 0, 9, 0), r_foot=(-0.008, 0, 0, -9, 0))
    a.key(1.6, hips=(0, 0.040, 0.030), l_foot=(0.008, 0, 0, 9, 21), r_foot=(-0.008, 0, 0, -9, 21), back=(-1.5, 0, 0)).key(2.0, hips=(0, 0.041, 0.031), l_foot=(0.008, 0, 0, 9, 21), r_foot=(-0.008, 0, 0, -9, 21), back=(-1.0, 0, 0))
    a.key(2.5, hips=(0, -0.014, -0.008), l_foot=(0.008, 0, 0, 9, 0), r_foot=(-0.008, 0, 0, -9, 0), back=(3.5, 0, 0)).key(3.0, hips=(0, -0.006, 0))
    a.key(3.2, l_shrug=(0, 0), r_shrug=(0, 0)).key(3.9, l_shrug=(8, 0), r_shrug=(8, 0), back=(-2, 0, 0)).key(4.6, l_shrug=(-2, 0), r_shrug=(-2, 0), back=(4, 0, 0)).key(5.6, l_shrug=(0, 0), r_shrug=(0, 0), back=(1.5, 0, 0))
    a.key(1.5, look=(0, -3, 0)).key(2.6, look=(3, 4, 0)).key(3.9, look=(6, -5, 0)).key(4.7, look=(6, 5, 1.5)).key(6.4, look=(0, 0, 0))
    for s, m in (('l', 1), ('r', -1)):
        a.key(0, **{f'{s}_ik': 0, f'{s}_at': (m * 0.05, 0.90, 0.245), f'{s}_f': (-m * 0.72, -0.55, 0.42), f'{s}_p': (-m * 0.25, -0.1, -0.95), f'{s}_curl': 0.25})
        a.key(0.7, **{f'{s}_ik': 1, f'{s}_curl': 0.35}).key(5.7, **{f'{s}_ik': 1, f'{s}_curl': 0.35}).key(6.6, **{f'{s}_ik': 0, f'{s}_curl': 0.25})
    a.key(0.7, r_at=(-0.030, 0.905, 0.262)).key(5.7, r_at=(-0.030, 0.905, 0.262)).key(0.7, l_at=(0.030, 0.890, 0.235)).key(5.7, l_at=(0.030, 0.890, 0.235))
    a.hold_body('l', 'spine_01', 0.7, 5.7, 'z').hold_body('r', 'spine_01', 0.7, 5.7, 'z')
    a.space = {'l': 'spine_01', 'r': 'spine_01'}
    return blink(a, 1.2, 4.2, 6.0)


@clip
def look_around():
    a = Act('look_around', 3.6)
    a.about = 'searches left, then right; the head leads, the shoulders follow'
    breathe(a, 3.0, 0.6)
    a.key(0.10, look=(0, 0, 0)).key(0.48, look=(46, 5, 4)).key(0.62, look=(52, 0, 5)).key(1.30, look=(55, -2, 5)).key(1.60, look=(22, 8, 0)).key(1.98, look=(-46, 3, -4)).key(2.10, look=(-52, -1, -5)).key(2.85, look=(-54, -3, -5)).key(3.35, look=(-6, 1, 0)).key(3.6, look=(0, 0, 0))
    a.key(0.20, back=(1.5, 0, 0)).key(0.75, back=(2.5, 19, -2)).key(1.35, back=(2.5, 20, -2)).key(2.25, back=(3.5, -20, 2)).key(2.90, back=(3.5, -21, 2)).key(3.6, back=(1.5, 0, 0))
    a.key(0.25, hips=(0, -0.006, 0), turn_hips=(0, 0, 0)).key(0.85, hips=(-0.014, -0.010, 0), turn_hips=(0, 7, -1.6)).key(1.35, hips=(-0.014, -0.010, 0), turn_hips=(0, 7, -1.6)).key(2.35, hips=(0.018, -0.012, 0.004), turn_hips=(0, -7, 1.8)).key(2.9, hips=(0.018, -0.012, 0.004), turn_hips=(0, -7, 1.8)).key(3.6, hips=(0, -0.006, 0), turn_hips=(0, 0, 0))
    a.key(0.3, brow=0).key(0.7, brow=6).key(3.0, brow=6).key(3.4, brow=0)
    a.key(0.4, l_arm=(3, 7, -8), r_arm=(3, 7, -8)).key(1.0, l_arm=(-3, 9, -8), r_arm=(9, 8, -10)).key(1.5, l_arm=(-3, 9, -8), r_arm=(9, 8, -10)).key(2.5, l_arm=(9, 8, -10), r_arm=(-3, 9, -8)).key(3.0, l_arm=(9, 8, -10), r_arm=(-3, 9, -8)).key(3.6, l_arm=(3, 7, -8), r_arm=(3, 7, -8))
    a.lag(l_arm=0.18, r_arm=0.18)
    a.say((0, 'rest'), (0.7, 'doubt'), (3.2, 'rest'))
    return blink(a, 0.22, 1.62, 3.12)


# --- reaching: grab at the mark, then the thing is held before the chest (pose HOLD) ------------------------------------

def held(a, t0, t1):
    """The thing comes to the chest and is looked at."""
    a.key(t0, r_at=HOLD['r_at'], r_f=HOLD['r_f'], r_p=HOLD['r_p'], r_pole=HOLD['r_pole'], look=(-9, 24, -2), back=(3.0, 0, 0), brow=3)
    a.key(t1, r_at=HOLD['r_at'], r_f=HOLD['r_f'], r_p=HOLD['r_p'], r_pole=HOLD['r_pole'], look=(-9, 25, -3), back=(3.0, 0, 0))
    return a


@clip
def reach_high():
    a = Act('reach_high', 1.9)
    a.about = 'on tiptoe to the top board (1.66 m); the grip closes 1.76 m high, 0.46 m in front'
    a.key(0.12, look=(0, 0, 0)).key(0.36, look=(-6, -24, 0)).key(1.02, look=(-6, -25, 0))
    a.key(0.10, hips=(0, -0.006, 0), back=(1.5, 0, 0)).key(0.28, hips=(0.004, -0.032, -0.010), back=(5, 0, 0))
    a.key(0.62, hips=(0.018, 0.030, 0.058), back=(-6, 12, 7), turn_hips=(2, 5, -3)).key(0.92, hips=(0.018, 0.031, 0.060), back=(-6, 12, 7), turn_hips=(2, 5, -3))
    a.key(1.36, hips=(0, -0.018, 0.006), turn_hips=(0, 0, 0)).key(1.62, hips=(0, -0.006, 0))
    for s, m in (('l', 1), ('r', -1)):
        a.key(0.30, **{f'{s}_foot': (m * 0.008, 0, 0, m * 9, 0)}).key(0.62, **{f'{s}_foot': (m * 0.008, 0, 0, m * 9, 24 if s == 'r' else 17)}).key(0.94, **{f'{s}_foot': (m * 0.008, 0, 0, m * 9, 24 if s == 'r' else 17)}).key(1.28, **{f'{s}_foot': (m * 0.008, 0, 0, m * 9, 0)})
    a.key(0.0, r_ik=0, r_at=(-0.26, 0.86, 0.16), r_f=(0, -0.5, 0.8), r_p=(1, 0, 0)).key(0.24, r_ik=1, r_at=(-0.25, 1.02, 0.27), r_f=(0.05, 0.35, 0.94), r_p=(1, 0, 0), r_pole=0)
    a.key(0.52, r_at=(-0.200, 1.60, 0.36), r_f=(0.06, 0.72, 0.70), r_p=(0.95, -0.05, 0.05), r_pole=18).key(0.70, r_at=(-0.150, 1.765, 0.450), r_f=(0.10, 0.42, 0.90), r_p=(0.98, -0.08, 0)).key(0.84, r_at=(-0.145, 1.765, 0.460), r_f=(0.10, 0.40, 0.90), r_p=(0.98, -0.08, 0))
    a.key(0.98, r_at=(-0.145, 1.782, 0.425), r_f=(0.10, 0.45, 0.88), r_p=(0.98, -0.06, 0)).key(1.18, r_at=(-0.150, 1.46, 0.370), r_f=(0.30, 0.30, 0.88), r_p=(0.92, 0, -0.3), r_pole=12)
    a.key(0.30, r_curl=0.2, r_thumb=0.2).key(0.50, r_curl=0.03, r_thumb=0.0).key(0.72, r_curl=0.05, r_thumb=0.0).key(0.80, r_curl=0.46, r_thumb=0.50).key(1.9, r_curl=0.50, r_thumb=0.55)
    a.key(0.25, r_shrug=(0, 0)).key(0.62, r_shrug=(17, 6)).key(0.94, r_shrug=(17, 6)).key(1.35, r_shrug=(0, 2))
    a.key(0.28, l_arm=(3, 7, -8)).key(0.64, l_arm=(-10, 20, -8), l_elbow=26).key(0.96, l_arm=(-10, 20, -8), l_elbow=26).key(1.5, l_arm=(3, 7, -8), l_elbow=15)
    held(a, 1.42, 1.9)
    a.lag(l_arm=0.14)
    a.reach('r', 0.30, 0.68, 0.90, 1.30)
    a.mark(0.80, 'grab')
    return blink(a, 0.14, 1.22)


@clip
def reach_middle():
    a = Act('reach_middle', 1.5)
    a.about = 'to the boards between belly and eyes (0.90 and 1.28 m); the grip closes 1.16 m high, 0.55 m in front'
    a.key(0.08, look=(0, 0, 0)).key(0.28, look=(-8, 12, 0)).key(0.70, look=(-8, 13, 0))
    a.key(0.08, hips=(0, -0.006, 0), back=(1.5, 0, 0)).key(0.22, hips=(-0.004, -0.014, -0.014), back=(-0.5, -5, 0)).key(0.50, hips=(0.004, -0.018, 0.034), back=(10, 13, 2), turn_hips=(3, 5, 0)).key(0.68, hips=(0.004, -0.018, 0.034), back=(10, 13, 2), turn_hips=(3, 5, 0)).key(1.05, hips=(0, -0.008, 0), turn_hips=(0, 0, 0))
    a.key(0.0, r_ik=0, r_at=(-0.26, 0.84, 0.14), r_f=(0, -0.6, 0.8), r_p=(1, 0, 0)).key(0.20, r_ik=1, r_at=(-0.23, 0.99, 0.23), r_f=(0.05, 0.15, 1), r_p=(1, 0, 0), r_pole=2)
    a.key(0.46, r_at=(-0.135, 1.175, 0.510), r_f=(0.10, 0.05, 1), r_p=(0.97, -0.05, -0.1), r_pole=10).key(0.56, r_at=(-0.120, 1.160, 0.550), r_f=(0.10, 0.02, 1), r_p=(0.97, -0.05, -0.1)).key(0.64, r_at=(-0.120, 1.160, 0.552), r_f=(0.10, 0.02, 1), r_p=(0.97, -0.05, -0.1))
    a.key(0.76, r_at=(-0.118, 1.190, 0.515), r_f=(0.14, 0.06, 1), r_p=(0.95, 0, -0.15)).key(1.02, r_at=(-0.090, 1.120, 0.350))
    a.key(0.20, r_curl=0.2, r_thumb=0.2).key(0.38, r_curl=0.03, r_thumb=0.0).key(0.54, r_curl=0.06, r_thumb=0.02).key(0.61, r_curl=0.46, r_thumb=0.50).key(1.5, r_curl=0.50, r_thumb=0.55)
    a.key(0.2, r_shrug=(0, 0)).key(0.5, r_shrug=(3, 13)).key(0.7, r_shrug=(3, 13)).key(1.05, r_shrug=(0, 2))
    a.key(0.2, l_arm=(3, 7, -8)).key(0.52, l_arm=(-11, 10, -8)).key(0.74, l_arm=(-11, 10, -8)).key(1.25, l_arm=(3, 7, -8))
    held(a, 1.12, 1.5)
    a.lag(l_arm=0.14)
    a.reach('r', 0.22, 0.52, 0.70, 1.05)
    a.mark(0.61, 'grab')
    return blink(a, 0.10, 0.95)


@clip
def reach_low():
    a = Act('reach_low', 2.7)
    a.about = 'goes down on one knee to the lowest board (0.14 m); the grip closes 0.25 m high, 0.50 m in front'
    a.key(0.08, look=(0, 0, 0)).key(0.36, look=(-5, 38, 0)).key(0.95, look=(-8, 40, -2)).key(1.35, look=(-8, 40, -2))
    # the right foot goes back, then the body sinks between the feet
    a.key(0.12, r_foot=(-0.008, 0, 0, -9, 0)).key(0.30, r_foot=(-0.010, -0.150, 0.030, -8, 26)).key(0.46, r_foot=(-0.012, -0.290, 0, -6, 40)).key(0.90, r_foot=(-0.012, -0.290, 0, -4, 64)).key(1.45, r_foot=(-0.012, -0.290, 0, -4, 64)).key(1.98, r_foot=(-0.012, -0.290, 0, -6, 38)).key(2.18, r_foot=(-0.010, -0.140, 0.035, -8, 20)).key(2.36, r_foot=(-0.008, 0, 0, -9, 0))
    a.key(0.10, hips=(0, -0.006, 0), turn_hips=(0, 0, 0)).key(0.30, hips=(0.022, -0.030, -0.020), turn_hips=(3, -3, 2)).key(0.92, hips=(0.004, -0.440, -0.100), turn_hips=(17, -8, 0)).key(1.32, hips=(0.004, -0.440, -0.094), turn_hips=(18, -8, 0)).key(1.52, hips=(0.006, -0.415, -0.095), turn_hips=(16, -6, 0)).key(2.02, hips=(0.020, -0.050, -0.030), turn_hips=(5, -2, 1)).key(2.40, hips=(0, -0.010, 0), turn_hips=(0, 0, 0)).key(2.6, hips=(0, -0.006, 0))
    a.key(0.10, back=(1.5, 0, 0)).key(0.90, back=(34, 13, 0)).key(1.06, back=(46, 20, 2)).key(1.30, back=(46, 20, 2)).key(1.60, back=(27, 0, 0)).key(0.80, r_shrug=(0, 0)).key(1.06, r_shrug=(-5, 17)).key(1.30, r_shrug=(-5, 17)).key(1.60, r_shrug=(0, 0)).key(2.05, back=(12, 0, 0))
    a.key(0.0, r_ik=0, r_at=(-0.26, 0.84, 0.14), r_f=(0, -0.7, 0.7), r_p=(1, 0, 0)).key(0.55, r_ik=1, r_at=(-0.250, 0.700, 0.260), r_f=(0, -0.45, 0.9), r_p=(1, 0, 0), r_pole=6)
    a.key(0.94, r_at=(-0.150, 0.300, 0.455), r_f=(0.08, -0.30, 0.95), r_p=(0.98, 0, 0), r_pole=14).key(1.08, r_at=(-0.130, 0.250, 0.500), r_f=(0.08, -0.22, 0.97), r_p=(0.98, 0, 0)).key(1.20, r_at=(-0.130, 0.250, 0.502), r_f=(0.08, -0.22, 0.97), r_p=(0.98, 0, 0))
    a.key(1.38, r_at=(-0.130, 0.300, 0.455), r_f=(0.10, -0.15, 0.97), r_p=(0.97, 0, -0.1)).key(1.62, r_at=(-0.105, 0.640, 0.360), r_f=(0.35, 0, 0.90), r_p=(0.90, 0, -0.3)).key(2.05, r_at=(-0.088, 0.985, 0.325), r_pole=8)
    a.key(0.55, r_curl=0.2, r_thumb=0.2).key(0.92, r_curl=0.03, r_thumb=0.0).key(1.08, r_curl=0.05, r_thumb=0.0).key(1.16, r_curl=0.46, r_thumb=0.50).key(2.7, r_curl=0.50, r_thumb=0.55)
    # the left hand supports itself on the knee
    a.key(0.35, l_ik=0, l_at=(0.150, 0.640, 0.250), l_f=(-0.12, -0.35, 0.92), l_p=(0, -0.92, -0.38), l_pole=26, l_curl=0.22).key(0.80, l_ik=1, l_at=(0.118, 0.545, 0.300)).key(0.95, l_at=(0.118, 0.540, 0.305), l_curl=0.42).key(1.60, l_ik=1, l_at=(0.118, 0.560, 0.300), l_curl=0.42).key(2.10, l_ik=0, l_at=(0.160, 0.740, 0.250), l_curl=0.22)
    held(a, 2.35, 2.7)
    a.reach('r', 0.60, 1.02, 1.24, 1.70)
    a.mark(1.16, 'grab')
    a.say((0, 'rest'), (1.62, 'sour'), (2.2, 'rest'))
    return blink(a, 0.12, 1.42, 2.3)


# --- basket on the left arm ----------------------------------------------------------------------------------------------

@clip
def basket_stand():
    a = Act('basket_stand', 6.0, loop=True, base=BASKET, space={'l': 'spine_03'})
    a.about = 'stands with a basket in the crook of the left arm, weight on the right leg'
    breathe(a)
    ease(a, 0.8)
    a.add('hips', lambda t: np.stack([0.009 * np.sin(TAU * t / 6), 0 * t, 0.003 * np.sin(TAU * t / 6 + 1)], 1))
    a.add('turn_hips', lambda t: np.stack([0 * t, 0.8 * np.sin(TAU * t / 6 + 0.6), 1.1 * np.sin(TAU * t / 6)], 1))
    a.key(0, look=(0, 0, 0)).key(1.6, look=(-7, 2, 0.8)).key(2.8, look=(-8, 1.5, 1)).key(3.6, look=(9, 6, -0.6)).key(4.9, look=(9, 5, -0.8))
    a.hold_body('l', 'spine_02')
    return blink(a, 1.2, 3.5)


@clip
def put_in_basket():
    a = Act('put_in_basket', 1.3, base={**BASKET, **HOLD}, space={'l': 'spine_03'})
    a.about = 'lays what the right hand holds into the basket; starts in the pose the reaching clips end in'
    a.key(0, look=(-9, 25, -3), back=(3, 0, -1.6)).key(0.22, look=(20, 32, 2)).key(0.90, look=(22, 33, 2)).key(1.25, look=(0, 0, 0))
    a.key(0.10, back=(3, 0, -1.6)).key(0.45, back=(7, 13, -4)).key(0.85, back=(7, 13, -4)).key(1.3, back=(1.0, 0, -1.6))
    a.key(0.24, r_at=(0.055, 1.150, 0.360), r_f=(0.70, -0.05, 0.70), r_p=(0.55, -0.60, -0.55), r_pole=22).key(0.50, r_at=(0.190, 0.960, 0.265), r_f=(0.66, -0.62, 0.42), r_p=(0.20, -0.75, -0.62), r_pole=30).key(0.62, r_at=(0.195, 0.935, 0.262))
    a.key(0.84, r_at=(0.110, 1.120, 0.335), r_f=(0.70, 0.05, 0.70), r_p=(0.55, -0.60, -0.55), r_pole=20).key(1.02, r_at=(-0.130, 1.020, 0.300), r_f=(0.20, -0.45, 0.85), r_p=(0.95, 0, -0.2)).key(1.3, r_at=(-0.24, 0.80, 0.10), r_f=(0, -1, 0.1), r_p=(1, 0, 0), r_pole=0)
    a.key(0.88, r_ik=1).key(1.28, r_ik=0)
    a.key(0.56, r_curl=0.50, r_thumb=0.55).key(0.66, r_curl=0.06, r_thumb=0.05).key(0.85, r_curl=0.12, r_thumb=0.1).key(1.2, r_curl=0.22, r_thumb=0.25)
    a.key(0.60, l_shrug=(1.5, 2)).key(0.74, l_shrug=(-2.5, 2)).key(1.0, l_shrug=(1.5, 2))
    a.mark(0.62, 'drop')
    a.hold_body('l', 'spine_02').hold_body('r', 'spine_02', 0.35, 0.75)
    return blink(a, 0.12, 1.0)


@clip
def basket_walk():
    def dress(c, p, a):
        n = len(p)
        for k in ('l_ik', 'l_at', 'l_f', 'l_p', 'l_pole', 'l_curl', 'l_thumb'):
            c[k] = np.repeat(np.asarray(BASKET[k], float).reshape(1, -1), n, 0)
        c['l_at'] = c['l_at'] + np.stack([0.006 * wave(p, 0.30), 0.007 * wave(p, 0.16, 2), 0.010 * wave(p, 0.05)], 1)
        c['back'][:, 2] -= 2.4
        c['back'][:, 1] *= 0.75
        c['l_shrug'] = np.stack([1.5 + 0.8 * wave(p, 0.12, 2), np.full(n, 2.0)], 1)
        a.space = {'l': 'spine_03', 'r': 'world'}
        a.hold_body('l', 'spine_02')
    return walk('basket_walk', 'easy', 'walks with a basket in the crook of the left arm', dress, speed=1.10, steps=1.78)


# --- cartons ---------------------------------------------------------------------------------------------------------------

@clip
def carton_walk():
    def dress(c, p, a):
        n = len(p)
        for k, v in BOX.items():
            if k not in ('back', 'hips', 'look'):
                c[k] = np.repeat(np.asarray(v, float).reshape(1, -1), n, 0)
        for s in 'lr':
            c[f'{s}_at'] = c[f'{s}_at'] + np.stack([0.010 * wave(p, 0.32), 0.010 * wave(p, 0.17, 2), 0.004 * wave(p, 0.4, 2)], 1)
        c['back'][:, 0] -= 7.5
        c['back'][:, 1] *= 0.30
        c['turn_hips'][:, 1] *= 0.6
        c['look'][:, 1] += 3
        a.space = {'l': 'spine_01', 'r': 'spine_01'}
        a.hold_body('l', 'spine_01', grow='z').hold_body('r', 'spine_01', grow='z')
    return walk('carton_walk', 'easy', 'carries a carton (0.40 m wide) before the belly, steps short, leans back', dress, speed=0.95, steps=1.84, stance=0.64, wide=0.014, toe=12, bounce=0.021, sink=0.026, sway=0.026, straight=10.0, lift=0.048, strike=-13, off=34)


@clip
def carton_put():
    a = Act('carton_put', 2.0, base=BOX)
    a.about = 'sets a carton (held 0.10 m above its bottom) down on a counter 0.95 m high whose edge is 0.48 m in front, pats it, stands free'
    a.home(0, *STAND)
    a.key(0.15, hips=(0, -0.012, 0.012), back=(-4.5, 0, 0)).key(0.40, hips=(0, -0.022, 0.000), back=(-7, 0, 0)).key(0.88, hips=(0, -0.022, 0.078), back=(17, 0, 0)).key(1.02, hips=(0, -0.032, 0.080), back=(19, 0, 0)).key(1.30, hips=(0, -0.012, 0.040), back=(9, 0, 0)).key(2.0, hips=STAND['hips'], back=STAND['back'])
    a.key(0.1, look=(0, 3, 0)).key(0.35, look=(0, 26, 0)).key(1.1, look=(0, 30, 0)).key(1.55, look=(0, 12, 0)).key(1.95, look=(0, 0, 0))
    for s, m in (('l', 1), ('r', -1)):
        k = lambda t, y, z, x=0.205, **w: a.key(t, **{f'{s}_at': (m * x, y, z)}, **{f'{s}_{q}': v for q, v in w.items()})
        k(0.15, 0.950, 0.332)
        k(0.46, 1.115, 0.325)
        k(0.88, 1.105, 0.620)
        k(1.02, 1.050, 0.635)
        k(1.12, 1.050, 0.635, curl=0.26)
        k(1.24, 1.080, 0.590, 0.265, curl=0.05, f=(-m * 0.10, 0.05, 1), p=(-m * 0.95, -0.1, 0))
        if s == 'r':
            k(1.42, 1.310, 0.520, 0.09, f=(0.12, 0.05, 1), p=(0.1, -1, 0), curl=0.06)
            k(1.52, 1.258, 0.535, 0.08)
            k(1.60, 1.290, 0.525, 0.09)
            k(1.68, 1.258, 0.535, 0.08)
            k(1.98, 0.86, 0.16, 0.24, f=(0, -1, 0.1), p=(1, 0, 0), curl=0.22)
            a.key(1.66, r_ik=1).key(2.0, r_ik=0, r_curl2=-1, r_thumb=0.25, r_shrug=(0, 0), r_pole=0)
        else:
            k(1.60, 0.86, 0.18, 0.245, f=(0, -1, 0.15), p=(-1, 0, 0), curl=0.22)
            a.key(1.24, l_ik=1).key(1.72, l_ik=0, l_curl2=-1, l_thumb=0.25, l_shrug=(0, 0), l_pole=0)
    a.hold_body('l', 'spine_01', 0, 0.45, 'z').hold_body('r', 'spine_01', 0, 0.45, 'z')
    a.reach('l', 0.46, 0.96, 1.12, 1.45).reach('r', 0.46, 0.96, 1.12, 1.34).reach('r', 1.36, 1.50, 1.70, 1.92)
    a.mark(1.04, 'put').mark(1.52, 'pat').mark(1.68, 'pat')
    a.say((0, 'rest'), (0.45, 'sour'), (1.1, 'rest'), (1.5, 'smile'))
    return blink(a, 0.3, 1.36)


# --- with a broom ------------------------------------------------------------------------------------------------------------

BROOM = 1.15            # metres from the upper hand down the stick to the brush


@clip
def sweep():
    a = Act('sweep', 1.6, loop=True, base=dict(l_foot=(0.052, 0.070, 0, 20, 0), r_foot=(-0.058, -0.070, 0, -28, 0), lids=0.2))
    a.about = 'sweeps from the right to the left, lifts the broom and goes back; the weight goes from foot to foot, the feet stay'
    line = lambda *k, after=0.0: eased(*zip(*k), a.t + after, a.seconds)[:, 0]
    # the way of the brush: degrees from straight ahead, metres from the body, metres above the floor
    way = ((0.00, -42), (0.10, -38), (0.40, -6), (0.66, 18), (0.82, 23), (1.02, 10), (1.36, -38), (1.50, -44))
    far = ((0.00, 0.68), (0.40, 0.75), (0.66, 0.80), (0.82, 0.83), (1.10, 0.76), (1.42, 0.67))
    high = line((0.00, 0), (0.06, 0), (0.64, 0), (0.84, 0.095), (1.05, 0.085), (1.34, 0.070), (1.53, 0))
    about = lambda turn, r: np.stack([r * np.sin(np.radians(turn)), 0 * turn, r * np.cos(np.radians(turn)) - 0.03], 1)
    brush = about(line(*way), line(*far)) + high[:, None] * [0, 1, 0]
    # the upper hand is the pivot, the lower one does the work
    k = (line(*way) + 42) / 65
    top = np.stack([0.030 - 0.004 * k, 0 * k, 0.262 + 0.050 * k], 1)
    top[:, 1] = high + np.sqrt(BROOM ** 2 - np.sum((top - brush)[:, ::2] ** 2, 1))
    stick = (top - brush) / BROOM
    for s, m, at, f in (('l', 1, top, (-0.62, 0.10, 0.76)), ('r', -1, top - 0.25 * stick, (0.42, -0.22, 0.86))):
        f = f - stick * (stick @ f)[:, None]
        p = m * np.cross(f, stick)
        for i, t in enumerate(a.t):
            a.key(t, **side(s, at=tuple(at[i]), f=tuple(f[i]), p=tuple(p[i])))
        a.key(0, **side(s, ik=1, curl=0.84, curl2=0.80, thumb=0.72, pole=8 if s == 'r' else 14))
    # the weight goes over with the stroke, the shoulders go ahead of it
    a.key(0.02, hips=(-0.060, -0.016, -0.014)).key(0.34, hips=(-0.004, -0.034, 0.004)).key(0.70, hips=(0.058, -0.014, 0.014)).key(1.08, hips=(0.008, -0.026, 0.004)).key(1.48, hips=(-0.060, -0.016, -0.014))
    a.key(0.00, turn_hips=(8, -12, -2.8)).key(0.64, turn_hips=(8, 10, 2.8)).key(1.40, turn_hips=(7, -12, -2.8))
    a.key(0.04, back=(20, -11, 6)).key(0.56, back=(16, 14, -5)).key(0.74, back=(13, 15, -5)).key(1.40, back=(15, -15, 5))
    a.key(0.04, l_shrug=(3, -2), r_shrug=(-5, 16)).key(0.60, l_shrug=(5, -4), r_shrug=(-1, 14)).key(1.36, l_shrug=(3, 6), r_shrug=(-2, 8))
    # the heel of the foot that carries nothing comes up
    for s, keys in (('r', ((0.42, 0), (0.72, 13), (0.90, 11), (1.24, 0))), ('l', ((0.00, 8), (0.30, 0), (1.12, 0), (1.46, 10)))):
        for t, heel in keys:
            a.key(t, **{f'{s}_foot': (*a.base[f'{s}_foot'][:4], heel)})
    # the eyes are on the floor that comes next
    eyes = np.stack([line((0.02, -0.11), (0.34, 0), (0.70, 0.11), (1.08, 0.02), (1.48, -0.12)), 0 * k + 1.40, 0 * k + 0.20], 1)
    x, y, z = (about(line(*way, after=0.14) + 9, line(*far, after=0.14) + 0.22) - eyes).T
    for t, yaw, pitch in zip(a.t, np.degrees(np.arctan2(x, z)), np.degrees(np.arctan2(-y, np.hypot(x, z)))):
        a.key(t, look=(0.85 * yaw, pitch - 12, -0.08 * yaw))
    a.lag(look=0.08)
    breathe(a, 1.6, 0.5)
    f = 1 / FPS
    a.reach('l', -2 * f, -f, a.seconds, a.seconds + f).reach('r', -2 * f, -f, a.seconds, a.seconds + f)     # a broom is as long for everybody
    a.mark(0.02, 'stroke')
    return a


# --- at the till -----------------------------------------------------------------------------------------------------------------

@clip
def pay():
    a = Act('pay', 2.6)
    a.about = 'picks coins from the left palm and lays them on the counter (0.95 m high, 0.55 m in front)'
    a.key(0.05, look=(0, 0, 0)).key(0.35, look=(5, 30, 2)).key(1.35, look=(4, 31, 3)).key(1.62, look=(-5, 22, 0)).key(2.02, look=(-5, 20, 0)).key(2.35, look=(0, -1, 0)).key(2.6, look=(0, 0, 0))
    a.key(0.1, back=(1.5, 0, 0), hips=(0, -0.006, 0)).key(0.5, back=(6, 0, 0), hips=(0, -0.008, -0.004)).key(1.40, back=(6, 2, 0)).key(1.78, back=(14, 10, 0), hips=(0, -0.014, 0.024)).key(2.0, back=(14, 10, 0), hips=(0, -0.014, 0.024)).key(2.5, back=(1.5, 0, 0), hips=(0, -0.006, 0))
    a.key(0, l_ik=0, l_at=(0.15, 0.92, 0.22), l_f=(-0.4, -0.2, 0.9), l_p=(-0.6, 0.7, 0), l_curl=0.22).key(0.40, l_ik=1, l_at=(0.062, 1.085, 0.285), l_f=(-0.62, 0.05, 0.78), l_p=(-0.10, 0.98, -0.10), l_curl=0.26, l_pole=8).key(1.95, l_ik=1, l_at=(0.075, 1.075, 0.275), l_f=(-0.62, 0.02, 0.78), l_p=(-0.15, 0.98, -0.10), l_curl=0.30).key(2.5, l_ik=0, l_at=(0.22, 0.82, 0.10), l_f=(0, -1, 0.1), l_p=(-1, 0, 0), l_curl=0.22, l_pole=0)
    pick = dict(r_f=(0.62, -0.62, 0.45), r_p=(0.25, -0.62, -0.72))
    a.key(0, r_ik=0, r_at=(-0.22, 0.94, 0.24), **pick).key(0.46, r_ik=1, r_at=(-0.005, 1.195, 0.300), r_pole=22, **pick)
    for i, t in enumerate((0.62, 0.90, 1.18)):
        a.key(t, r_at=(0.018 - 0.012 * i, 1.140, 0.292 + 0.006 * i), r_curl=0.30, r_thumb=0.30).key(t + 0.08, r_curl=0.48, r_thumb=0.62).key(t + 0.15, r_at=(-0.012, 1.185, 0.306))
    a.key(1.38, r_at=(-0.025, 1.175, 0.330), r_curl=0.50, r_thumb=0.62)
    down = dict(r_f=(0.10, -0.32, 0.94), r_p=(0.10, -0.95, -0.25))
    a.key(1.72, r_at=(-0.080, 1.035, 0.535), r_pole=14, **down).key(1.84, r_at=(-0.080, 0.998, 0.550), r_curl=0.50, **down).key(1.94, r_at=(-0.080, 1.006, 0.550), r_curl=0.10, r_thumb=0.10).key(2.10, r_at=(-0.100, 1.070, 0.480), r_curl=0.14, r_thumb=0.15)
    a.key(2.12, r_ik=1).key(2.55, r_ik=0, r_at=(-0.23, 0.82, 0.12), r_f=(0, -1, 0.1), r_p=(1, 0, 0), r_curl=0.22, r_thumb=0.25, r_pole=0)
    a.key(1.5, r_shrug=(0, 0)).key(1.8, r_shrug=(0, 10)).key(2.0, r_shrug=(0, 10)).key(2.4, r_shrug=(0, 0))
    a.mark(0.70, 'clink').mark(0.98, 'clink').mark(1.26, 'clink').mark(1.88, 'coins')
    a.hold_body('l', 'spine_02', 0.4, 1.95, 'xz').hold_body('r', 'spine_02', 0.46, 1.38, 'xz')
    a.reach('r', 1.45, 1.78, 1.94, 2.25)
    a.say((0, 'rest'), (0.8, 'doubt'), (1.5, 'rest'), (2.2, 'smile'))
    return blink(a, 0.2, 1.45, 2.3)


@clip
def take_bag():
    a = Act('take_bag', 2.1)
    a.about = 'takes a bag by its handles from the counter (grip 1.20 m high); it hangs from the right hand at the end'
    a.key(0.05, look=(0, 0, 0)).key(0.30, look=(-10, 17, 0)).key(0.90, look=(-12, 17, 0)).key(1.25, look=(-3, 2, 0)).key(1.55, look=(0, 6, 0)).key(1.75, look=(0, 0, 0))
    a.key(0.1, back=(1.5, 0, 0), hips=(0, -0.006, 0)).key(0.50, back=(10, 10, 0), hips=(0, -0.014, 0.026)).key(0.68, back=(11, 10, 0), hips=(0, -0.020, 0.028)).key(0.95, back=(-1, 3, 2), hips=(0.010, -0.006, 0.0)).key(1.45, back=(1.0, -3, 4.5), hips=(0.020, -0.010, 0), turn_hips=(0, 0, 1.5)).key(2.1, back=(1.0, 0, 3.2), hips=(0.014, -0.008, 0), turn_hips=(0, 0, 1.0))
    a.key(0, r_ik=0, r_at=(-0.25, 0.86, 0.16), r_f=(0, -0.6, 0.8), r_p=(1, 0, 0)).key(0.24, r_ik=1, r_at=(-0.22, 1.06, 0.30), r_f=(0.05, 0, 1), r_p=(0.6, -0.8, 0), r_pole=8)
    a.key(0.52, r_at=(-0.130, 1.230, 0.500), r_f=(0.15, -0.20, 0.96), r_p=(0.30, -0.92, -0.2)).key(0.62, r_at=(-0.130, 1.200, 0.510), r_f=(0.15, -0.35, 0.92), r_p=(0.30, -0.9, -0.3)).key(0.70, r_at=(-0.130, 1.200, 0.510))
    a.key(0.92, r_at=(-0.165, 1.385, 0.380), r_f=(0.20, -0.45, 0.85), r_p=(0.35, -0.80, -0.4), r_pole=-16).key(1.12, r_at=(-0.290, 1.320, 0.150), r_f=(0.05, -0.70, 0.70), r_p=(0.80, -0.45, -0.4), r_pole=-20).key(1.42, r_at=(-0.302, 0.780, 0.070), r_f=(0.05, -0.98, 0.1), r_p=(0.95, 0, -0.3), r_pole=0).key(1.60, r_at=(-0.292, 0.698, 0.030), r_f=(0.02, -1, 0.0), r_p=(0.95, 0, -0.3)).key(1.80, r_at=(-0.290, 0.698, 0.072)).key(2.1, r_at=(-0.290, 0.700, 0.060), r_f=(0.02, -1, 0.02), r_p=(0.95, 0, -0.3))
    a.key(0.30, r_curl=0.15, r_thumb=0.1).key(0.54, r_curl=0.05, r_thumb=0).key(0.68, r_curl=0.85, r_thumb=0.7).key(2.1, r_curl=0.88, r_thumb=0.7)
    a.key(0.8, r_shrug=(0, 8)).key(1.1, r_shrug=(9, 2)).key(1.5, r_shrug=(-7, 0)).key(2.1, r_shrug=(-6, 0))
    a.key(0.9, l_arm=(3, 7, -8)).key(1.5, l_arm=(4, 13, -8)).key(2.1, l_arm=(3, 10, -8))
    a.reach('r', 0.24, 0.56, 0.72, 1.05)
    a.mark(0.68, 'grab')
    a.hold_body('r', 'pelvis', 1.5, None, 'x')
    a.say((0, 'rest'), (1.05, 'smile'))
    return blink(a, 0.15, 1.08)


# --- talking ------------------------------------------------------------------------------------------------------------------------

def babble(a, *cells, every=0.17):
    """Lips for when no sound drives them."""
    n = int(a.seconds / every)
    r = np.random.default_rng(sum(map(ord, a.name)))
    last = None
    for i in range(n):
        c = cells[int(r.integers(len(cells)))]
        if c == last:
            c = 'rest'
        a.say((i * every, c))
        last = c
    return a


@clip
def talk_1():
    a = Act('talk_1', 4.4, loop=True)
    a.about = 'talks easily, the right hand underlines a word now and then'
    breathe(a, 2.2, 0.8)
    ease(a)
    a.key(0, r_ik=1, r_at=(-0.200, 1.010, 0.285), r_f=(0.30, 0.20, 0.93), r_p=(0.70, 0.55, -0.30), r_curl=0.30, r_pole=4, r_thumb=0.2)
    a.key(0.35, r_at=(-0.185, 1.080, 0.300)).key(0.55, r_at=(-0.205, 0.995, 0.325), r_f=(0.20, 0.00, 0.98), r_p=(0.40, 0.88, -0.1), r_curl=0.18).key(1.05, r_at=(-0.225, 1.010, 0.320), r_f=(0.10, 0.02, 0.98), r_p=(0.30, 0.92, -0.1), r_curl=0.14)
    a.key(1.45, r_at=(-0.175, 1.090, 0.295), r_f=(0.45, 0.30, 0.85), r_p=(0.80, 0.30, -0.45), r_curl=0.35).key(1.65, r_at=(-0.190, 1.020, 0.310)).key(1.85, r_at=(-0.180, 1.075, 0.300)).key(2.05, r_at=(-0.190, 1.015, 0.312), r_curl=0.30)
    a.key(2.70, r_at=(-0.270, 1.040, 0.290), r_f=(-0.35, 0.10, 0.92), r_p=(0.10, 0.96, 0.05), r_curl=0.12).key(3.15, r_at=(-0.280, 1.030, 0.285)).key(3.80, r_at=(-0.205, 1.000, 0.285), r_f=(0.28, 0.18, 0.93), r_p=(0.70, 0.55, -0.30), r_curl=0.30)
    a.key(0, look=(3, 1, 1)).key(0.55, look=(2, 5, 1.5)).key(0.8, look=(2, 0, 1.5)).key(1.65, look=(-4, 4, -2)).key(1.95, look=(-4, 0, -2.5)).key(2.7, look=(-2, -3, -4)).key(3.3, look=(4, 1, -1))
    a.key(0, back=(2, 0, 0)).key(0.55, back=(4.5, 4, 0)).key(1.6, back=(3, 1, 0.5)).key(2.7, back=(0.5, -5, 1.5)).key(3.6, back=(2, 0, 0))
    a.key(0, brow=0).key(0.5, brow=5).key(1.2, brow=0).key(2.7, brow=8).key(3.3, brow=2)
    a.lag(r_f=0.10, r_p=0.10)
    return blink(babble(a, 'open_1', 'open_2', 'rest', 'oh', 'open_1', 'smile'), 0.9, 2.4, 3.9)


@clip
def talk_2():
    a = Act('talk_2', 5.0, loop=True)
    a.about = 'tells a story with both hands'
    breathe(a, 2.5, 0.8)
    for s, m in (('l', 1), ('r', -1)):
        k = lambda t, x, y, z, f=None, p=None, **w: a.key(t, **{f'{s}_at': (m * x, y, z)}, **({f'{s}_f': (m * f[0], f[1], f[2])} if f else {}), **({f'{s}_p': (m * p[0], p[1], p[2])} if p else {}), **{f'{s}_{q}': v for q, v in w.items()})
        o = 0.0 if s == 'r' else 0.05
        a.key(0, **{f'{s}_ik': 1, f'{s}_pole': 8, f'{s}_thumb': 0.15})
        k(0 + o, 0.170, 1.030, 0.300, (-0.35, 0.10, 0.93), (-0.75, 0.60, -0.2), curl=0.22)
        k(0.45 + o, 0.120, 1.110, 0.310, (-0.45, 0.25, 0.86), (-0.95, 0.05, -0.3), curl=0.25)
        k(0.70 + o, 0.150, 1.010, 0.330)
        k(1.25 + o, 0.330, 1.120, 0.250, (0.45, 0.25, 0.85), (-0.20, 0.92, 0.2), curl=0.08)
        k(1.85 + o, 0.345, 1.110, 0.250, (0.45, 0.22, 0.85), (-0.20, 0.92, 0.2), curl=0.08)
        k(2.35 + o, 0.110, 1.150, 0.290, (-0.40, 0.45, 0.80), (-0.95, 0.10, -0.3), curl=0.28)
        k(2.62 + o, 0.115, 1.040, 0.310)
        k(2.86 + o, 0.110, 1.120, 0.300)
        k(3.12 + o, 0.118, 1.035, 0.312)
        k(3.90 + o, 0.190, 1.010, 0.290, (-0.25, 0.05, 0.96), (-0.60, 0.75, -0.1), curl=0.2)
    a.key(0, look=(0, 1, 0)).key(0.7, look=(-3, 5, 0)).key(1.25, look=(4, -7, 3)).key(1.9, look=(5, -5, 4)).key(2.6, look=(-3, 6, -1)).key(2.85, look=(-3, 1, -1)).key(3.12, look=(-3, 6, -1)).key(3.9, look=(-5, 0, -2))
    a.key(0, back=(2.5, 0, 0), hips=(0, -0.008, 0)).key(0.7, back=(6, 0, 0), hips=(0, -0.012, 0.010)).key(1.25, back=(-3, 3, 0), hips=(0.008, -0.004, -0.010)).key(1.9, back=(-2.5, 3, 0)).key(2.7, back=(5, -2, 0), hips=(-0.006, -0.012, 0.008)).key(3.9, back=(3, 0, 0), hips=(0, -0.008, 0))
    a.key(0, brow=0).key(1.2, brow=11).key(1.9, brow=9).key(2.5, brow=0).key(3.2, brow=-3).key(4, brow=0)
    a.lag(l_f=0.10, r_f=0.10, l_p=0.10, r_p=0.10)
    return blink(babble(a, 'open_2', 'open_3', 'rest', 'oh', 'open_1', 'grin'), 1.0, 2.1, 4.1)


@clip
def talk_3():
    a = Act('talk_3', 4.8, loop=True, space={'l': 'spine_03', 'r': 'spine_03'})
    a.about = 'explains point by point: a finger taps the points into the other palm'
    breathe(a, 2.4, 0.7)
    ease(a, -0.8)
    a.key(0, l_ik=1, l_at=(0.052, 1.060, 0.275), l_f=(-0.66, 0.02, 0.75), l_p=(-0.20, 0.96, -0.15), l_curl=0.10, l_pole=8, l_thumb=0.0)
    a.key(0, r_ik=1, r_pole=20, r_curl=0.42, r_curl2=0.30, r_thumb=0.5)
    up, dn = (-0.030, 1.215, 0.315), (0.002, 1.135, 0.300)
    f0, f1 = (0.52, -0.38, 0.76), (0.50, -0.62, 0.60)
    a.key(0, r_at=up, r_f=f0, r_p=(0.35, -0.80, -0.45))
    for t in (0.42, 0.98, 1.54):
        a.key(t, r_at=dn, r_f=f1, r_p=(0.35, -0.70, -0.6)).key(t + 0.24, r_at=up, r_f=f0, r_p=(0.35, -0.80, -0.45))
    a.key(2.35, r_at=(-0.145, 1.235, 0.300), r_f=(0.10, 0.93, 0.35), r_p=(0.80, 0.10, 0.55), r_curl=0.55, r_curl2=0.75, r_pole=12).key(3.10, r_at=(-0.150, 1.245, 0.300), r_f=(0.05, 0.95, 0.30), r_p=(0.80, 0.10, 0.55), r_curl=0.55, r_curl2=0.75).key(3.9, r_at=up, r_f=f0, r_p=(0.35, -0.80, -0.45), r_curl=0.42, r_curl2=0.30, r_pole=20)
    a.key(0, look=(2, 14, 1)).key(0.42, look=(2, 20, 1)).key(1.0, look=(2, 21, 1)).key(1.6, look=(2, 21, 1)).key(2.1, look=(0, 2, -2)).key(2.7, look=(0, 6, -3)).key(2.95, look=(0, 0, -3)).key(3.4, look=(0, 3, -3)).key(4.2, look=(2, 14, 1))
    a.key(0, back=(5, 0, 0)).key(1.6, back=(7, 0, 0)).key(2.3, back=(2, 0, 0)).key(3.4, back=(3, 0, 0)).key(4.4, back=(5, 0, 0))
    a.key(0, brow=0).key(2.2, brow=9).key(3.3, brow=7).key(4, brow=0)
    a.hold_body('l', 'spine_02', grow='xz').hold_body('r', 'spine_02', grow='xz')
    a.lag(r_f=0.06, r_p=0.06)
    return blink(babble(a, 'open_1', 'rest', 'open_1', 'oh', 'doubt', 'open_2'), 0.7, 2.0, 3.8)


# --- small answers ---------------------------------------------------------------------------------------------------------------------

@clip
def nod():
    a = Act('nod', 1.1)
    a.about = 'yes: down, up, down, settles'
    a.key(0.06, look=(0, 0, 0)).key(0.16, look=(0, -6, 0)).key(0.34, look=(0, 20, 0)).key(0.52, look=(0, -2, 0)).key(0.70, look=(0, 14, 0)).key(0.92, look=(0, 0, 0))
    a.key(0.1, back=(1.5, 0, 0)).key(0.36, back=(4.4, 0, 0)).key(0.55, back=(1.8, 0, 0)).key(0.75, back=(3.4, 0, 0)).key(1.1, back=(1.5, 0, 0))
    a.key(0.12, lids=0).key(0.32, lids=0.75).key(0.42, lids=0.75).key(0.56, lids=0)
    a.key(0.1, brow=0).key(0.2, brow=5).key(0.8, brow=0)
    return a.say((0, 'rest'), (0.3, 'smile'))


@clip
def shrug():
    a = Act('shrug', 1.7)
    a.about = 'who knows: shoulders up, palms out, head to one side'
    a.key(0.08, l_shrug=(0, 0), r_shrug=(0, 0)).key(0.20, l_shrug=(-3, 0), r_shrug=(-3, 0)).key(0.46, l_shrug=(17, 3), r_shrug=(17, 3)).key(0.98, l_shrug=(16, 3), r_shrug=(16, 3)).key(1.24, l_shrug=(-2, 0), r_shrug=(-2, 0)).key(1.5, l_shrug=(0, 0), r_shrug=(0, 0))
    a.key(0.1, look=(0, 0, 0)).key(0.50, look=(4, 2, 11)).key(1.0, look=(5, 3, 12)).key(1.4, look=(0, 0, 0))
    a.key(0.1, back=(1.5, 0, 0), hips=(0, -0.006, 0)).key(0.48, back=(-1, 0, 0), hips=(0, -0.012, -0.006)).key(1.0, back=(-1, 0, 0)).key(1.4, back=(1.5, 0, 0), hips=(0, -0.006, 0))
    for s, m in (('l', 1), ('r', -1)):
        o = 0 if s == 'r' else 0.03
        a.key(0.08, **{f'{s}_arm': (3, 7, -8), f'{s}_elbow': 15, f'{s}_roll': 14}).key(0.50 + o, **{f'{s}_arm': (8, 15, -48), f'{s}_elbow': 88, f'{s}_roll': -78, f'{s}_wrist': (-24, 0), f'{s}_curl': 0.10, f'{s}_thumb': 0.0}).key(1.00 + o, **{f'{s}_arm': (8, 16, -50), f'{s}_elbow': 86, f'{s}_roll': -80, f'{s}_wrist': (-26, 0), f'{s}_curl': 0.10, f'{s}_thumb': 0.0}).key(1.52 + o, **{f'{s}_arm': (3, 7, -8), f'{s}_elbow': 15, f'{s}_roll': 14, f'{s}_wrist': (4, 0), f'{s}_curl': 0.22, f'{s}_thumb': 0.25})
    a.key(0.15, brow=0).key(0.45, brow=12).key(1.05, brow=11).key(1.35, brow=0)
    a.say((0, 'rest'), (0.3, 'doubt'), (1.3, 'rest'))
    return blink(a, 0.28, 1.22)


@clip
def laugh():
    a = Act('laugh', 3.0)
    a.about = 'a laugh from the belly: head back, shoulders shake, a hand on the stomach'
    a.key(0.05, look=(0, 0, 0)).key(0.18, look=(0, 8, 0)).key(0.45, look=(3, -20, 3)).key(1.15, look=(-3, -22, -3)).key(1.55, look=(2, 6, -3)).key(1.95, look=(3, 11, 2)).key(2.4, look=(0, 3, 1)).key(2.9, look=(0, 0, 0))
    a.key(0.05, back=(1.5, 0, 0), hips=(0, -0.006, 0)).key(0.18, back=(5, 0, 0), hips=(0, -0.018, 0.004)).key(0.48, back=(-12, 3, 0), hips=(0, -0.010, 0.034)).key(1.15, back=(-13, -3, 0), hips=(0, -0.012, 0.036)).key(1.60, back=(11, 0, 0), hips=(0, -0.034, -0.030)).key(2.0, back=(12, 0, 0), hips=(0, -0.034, -0.030)).key(2.7, back=(1.5, 0, 0), hips=(0, -0.006, 0))
    beat = lambda t: np.clip((t - 0.40) / 0.15, 0, 1) * np.clip((2.45 - t) / 0.7, 0, 1)
    shake = lambda t: np.abs(np.sin(TAU * 2.35 * (t - 0.40)))
    for s in 'lr':
        a.add(f'{s}_shrug', lambda t: np.stack([9 * beat(t) * shake(t), 0 * t], 1))
    a.add('back', lambda t: np.stack([-2.6 * beat(t) * (shake(t) - 0.5), 0 * t, 0 * t], 1))
    a.add('look', lambda t: np.stack([0 * t, -2.8 * beat(t) * (shake(t - 0.04) - 0.5), 0 * t], 1))
    a.add('hips', lambda t: np.stack([0 * t, 0.006 * beat(t) * (shake(t) - 0.5), 0 * t], 1))
    a.space = {'l': 'spine_01', 'r': 'spine_01'}
    a.key(0.05, r_ik=0, r_at=(-0.12, 0.98, 0.21), r_f=(0.85, -0.30, 0.42), r_p=(0.42, 0.1, -0.90), r_pole=22, r_curl=0.2).key(0.50, r_ik=1, r_at=(-0.045, 1.005, 0.172), r_curl=0.24).key(2.05, r_ik=1, r_at=(-0.045, 1.005, 0.172), r_curl=0.24).key(2.75, r_ik=0, r_curl=0.22)
    a.key(0.1, l_arm=(3, 7, -8), l_elbow=15).key(0.52, l_arm=(-6, 26, -6), l_elbow=36, l_curl=0.1).key(1.2, l_arm=(-7, 27, -6), l_elbow=38, l_curl=0.1).key(1.75, l_arm=(16, 9, -10), l_elbow=22).key(2.7, l_arm=(3, 7, -8), l_elbow=15, l_curl=0.22)
    a.lag(l_arm=0.14, l_elbow=0.18)
    a.key(0.15, lids=0).key(0.40, lids=0.92).key(1.50, lids=0.92).key(1.75, lids=0.45).key(2.2, lids=0.55).key(2.6, lids=0)
    a.key(0.1, brow=0).key(0.4, brow=10).key(1.4, brow=9).key(2.6, brow=0).key(0.1, jaw=0).key(0.45, jaw=9).key(1.4, jaw=9).key(2.0, jaw=2).key(2.6, jaw=0)
    a.hold_body('r', 'spine_01', 0.5, 2.05)
    a.say((0, 'smile'), (0.30, 'open_2'), (0.42, 'grin'), (1.62, 'grin'), (2.3, 'smile'))
    return a


@clip
def wait_folded():
    a = Act('wait_folded', 6.0, loop=True, space={'l': 'spine_03', 'r': 'spine_03'})
    a.about = 'arms folded, weight on one leg, a foot taps'
    breathe(a, 3.0)
    n = dict(l_ik=1, r_ik=1, l_at=(-0.007, 1.046, 0.162), l_f=(-0.94, -0.24, -0.15), l_p=(0.25, 0.10, -0.95), l_pole=-3, l_curl=0.30, l_thumb=0.2,
             r_at=(0.094, 1.167, 0.180), r_f=(1.0, 0.24, -0.115), r_p=(-0.20, 0.0, -0.98), r_pole=-29, r_curl=0.42, r_thumb=0.25,
             l_shrug=(2, 8), r_shrug=(2, 8), hips=(-0.036, -0.016, 0), turn_hips=(0, 4, -3.6), back=(0, -4, 5.2))
    a.key(0, **n)
    tap = [(0, 0)] + [x for t in (1.0, 1.4, 1.8, 2.2, 3.9, 4.3, 4.7) for x in ((t, 0), (t + 0.14, -15), (t + 0.26, 0))]
    for t, d in tap:
        a.key(t, l_foot=(0.030, 0.060, 0, 20, d))
    a.key(0, look=(0, 0, 0)).key(1.0, look=(24, -4, 3)).key(2.5, look=(26, -5, 3)).key(3.2, look=(-14, 4, -2)).key(4.8, look=(-16, 3, -3)).key(5.5, look=(0, 0, 0))
    a.key(0, frown=0).key(1.0, frown=-5).key(2.6, frown=-5).key(3.3, frown=0)
    a.hold_body('l', 'spine_02', grow='xz').hold_body('r', 'spine_02', grow='xz')
    a.say((0, 'rest'), (1.0, 'sour'), (3.0, 'rest'), (3.9, 'doubt'), (5.2, 'rest'))
    return blink(a, 0.8, 3.0, 5.2)


@clip
def look_at_watch():
    a = Act('look_at_watch', 2.4)
    a.about = 'lifts the left wrist, draws the sleeve back, looks, lets it fall'
    a.key(0.06, look=(0, 0, 0)).key(0.36, look=(10, 28, 4)).key(1.45, look=(10, 30, 4)).key(1.75, look=(-6, -8, 0)).key(2.1, look=(-4, 2, 0)).key(2.4, look=(0, 0, 0))
    a.key(0.1, back=(1.5, 0, 0)).key(0.45, back=(5, 3, 0)).key(1.45, back=(5, 3, 0)).key(1.8, back=(-1, 0, 0)).key(2.3, back=(1.5, 0, 0))
    a.key(0, l_ik=0, l_at=(0.20, 0.98, 0.24), l_f=(-0.6, 0.1, 0.8), l_p=(-0.2, -0.9, -0.2)).key(0.42, l_ik=1, l_at=(-0.030, 1.165, 0.300), l_f=(-0.96, 0.05, 0.25), l_p=(-0.05, -0.90, -0.42), l_pole=34, l_curl=0.42).key(1.45, l_ik=1, l_at=(-0.030, 1.170, 0.302), l_f=(-0.96, 0.05, 0.25), l_p=(-0.05, -0.90, -0.42), l_pole=34, l_curl=0.42).key(1.95, l_ik=0, l_at=(0.18, 0.92, 0.22), l_curl=0.22, l_pole=0)
    a.key(0.05, r_ik=0, r_at=(-0.18, 1.00, 0.28), r_f=(0.80, 0.2, 0.55), r_p=(0.3, -0.7, -0.6)).key(0.52, r_ik=1, r_at=(0.040, 1.225, 0.330), r_f=(0.86, -0.10, 0.02), r_p=(0.10, -0.80, -0.58), r_pole=26, r_curl=0.30, r_thumb=0.3).key(0.62, r_curl=0.48, r_thumb=0.6).key(0.86, r_at=(0.095, 1.215, 0.312), r_curl=0.48, r_thumb=0.6).key(1.10, r_at=(0.060, 1.235, 0.340), r_curl=0.25, r_thumb=0.2).key(1.30, r_ik=1).key(1.85, r_ik=0, r_at=(-0.20, 0.92, 0.24), r_curl=0.22, r_pole=0)
    a.key(0.9, brow=0).key(1.15, brow=10).key(1.6, brow=8).key(2.1, brow=0)
    a.key(1.55, l_shrug=(0, 0), r_shrug=(0, 0)).key(1.80, l_shrug=(6, 0), r_shrug=(6, 0)).key(2.1, l_shrug=(-1, 0), r_shrug=(-1, 0)).key(2.4, l_shrug=(0, 0), r_shrug=(0, 0))
    a.hold_body('l', 'spine_03', 0.42, 1.45, 'z').hold_body('r', 'spine_03', 0.52, 1.2, 'z')
    a.say((0, 'rest'), (1.1, 'oh'), (1.5, 'doubt'), (2.2, 'rest'))
    return blink(a, 0.2, 1.6)


@clip
def scratch_head():
    a = Act('scratch_head', 2.6, space={'r': 'head'})
    a.about = 'at a loss: scratches the back of the head'
    a.key(0.1, look=(0, 0, 0)).key(0.50, look=(6, 9, 7)).key(1.65, look=(7, 8, 8)).key(2.3, look=(0, 0, 0))
    a.key(0.1, back=(1.5, 0, 0), hips=(0, -0.006, 0)).key(0.55, back=(3, 0, -3), hips=(0.012, -0.010, 0)).key(1.65, back=(3, 0, -3), hips=(0.012, -0.010, 0)).key(2.3, back=(1.5, 0, 0), hips=(0, -0.006, 0))
    # the hand is led all the way: up past the shoulder, over the ear, and down the same way
    up = [(0.24, (-0.330, 1.170, 0.250), (0.05, 0.55, 0.83), (0.60, 0.40, -0.40), 14), (0.42, (-0.325, 1.480, 0.170), (0.22, 0.97, 0.05), (0.92, -0.18, 0.20), 40),
          (0.60, (-0.128, 1.700, -0.055), (0.66, 0.42, -0.62), (0.70, -0.62, 0.36), 62)]
    down = [(1.66, *up[2][1:]), (1.90, *up[1][1:]), (2.12, *up[0][1:])]
    a.key(0, r_ik=0, r_at=(-0.280, 0.900, 0.160), r_f=(0, -0.3, 0.95), r_p=(0.70, 0.60, 0.20), r_pole=0, r_curl=0.22)
    for t, at, f, p, pole in up + down:
        a.key(t, r_ik=1, r_at=at, r_f=f, r_p=p, r_pole=pole)
    a.key(0.42, r_curl=0.22, r_curl2=-1).key(0.60, r_curl=0.42, r_curl2=0.55, r_thumb=0.2)
    for i in range(4):
        a.key(0.70 + 0.24 * i, r_at=(-0.120, 1.716, -0.048), r_curl=0.30).key(0.82 + 0.24 * i, r_at=(-0.132, 1.692, -0.062), r_curl=0.50)
    a.key(2.12, r_curl=0.22, r_curl2=-1).key(2.45, r_ik=0, r_at=(-0.280, 0.900, 0.160), r_f=(0, -0.3, 0.95), r_p=(0.70, 0.60, 0.20), r_pole=0)
    a.key(0.3, r_shrug=(0, 0)).key(0.6, r_shrug=(13, 0)).key(1.65, r_shrug=(13, 0)).key(2.2, r_shrug=(0, 0))
    a.key(0.3, brow=0, brow_l=0, frown=0).key(0.6, brow=3, brow_l=7, frown=4).key(1.7, brow=3, brow_l=7, frown=4).key(2.2, brow=0, brow_l=0, frown=0)
    a.key(0.4, lids=0).key(0.6, lids=0.25).key(1.6, lids=0.25).key(1.9, lids=0)
    a.hold_body('r', 'head', 0.58, 1.66)
    a.say((0, 'rest'), (0.4, 'doubt'), (2.1, 'rest'))
    return a


@clip
def wave_hello():
    a = Act('wave_hello', 2.3)
    a.about = 'arm up, three waves from the elbow, a smile'
    a.key(0.06, look=(0, 0, 0)).key(0.40, look=(0, -3, -5)).key(1.6, look=(0, -3, -5)).key(2.1, look=(0, 0, 0))
    a.key(0.05, back=(1.5, 0, 0), hips=(0, -0.006, 0)).key(0.18, back=(3, 3, 0), hips=(0, -0.016, 0)).key(0.52, back=(-2, -4, 4), hips=(0.022, -0.004, 0.004), turn_hips=(0, 0, 2)).key(1.6, back=(-2, -4, 4), hips=(0.022, -0.004, 0.004), turn_hips=(0, 0, 2)).key(2.2, back=(1.5, 0, 0), hips=(0, -0.006, 0), turn_hips=(0, 0, 0))
    a.key(0, r_ik=0, r_at=(-0.32, 1.10, 0.22), r_f=(0, 0.6, 0.6), r_p=(0.3, 0, 1), r_pole=0, r_curl=0.22).key(0.22, r_ik=1, r_at=(-0.33, 1.28, 0.27), r_f=(-0.05, 0.92, 0.32), r_p=(0.15, -0.1, 1), r_pole=18)
    for i, x in enumerate((1, -1, 1, -1, 1, -1)):
        t = 0.50 + 0.19 * i
        a.key(t, r_at=(-0.355 - 0.052 * x, 1.665 - 0.008 * abs(x), 0.235), r_f=(-0.42 * x - 0.08, 0.90, 0.06), r_p=(0.12, 0.02, 1), r_curl=0.04 + 0.05 * (x < 0), r_thumb=0.0)
    a.key(1.62, r_ik=1).key(1.72, r_at=(-0.345, 1.55, 0.25), r_f=(0, 0.95, 0.2)).key(2.25, r_ik=0, r_at=(-0.29, 1.00, 0.22), r_f=(0, 0.1, 0.9), r_curl=0.22, r_thumb=0.25, r_pole=0)
    a.key(0.2, r_shrug=(0, 0)).key(0.55, r_shrug=(9, 0)).key(1.6, r_shrug=(9, 0)).key(2.1, r_shrug=(0, 0))
    a.key(0.2, l_arm=(3, 7, -8)).key(0.6, l_arm=(-2, 11, -8)).key(1.6, l_arm=(-2, 11, -8)).key(2.3, l_arm=(3, 7, -8))
    a.key(0.2, brow=0).key(0.5, brow=9).key(1.6, brow=6).key(2.1, brow=0)
    a.lag(r_f=0.08)
    a.say((0, 'rest'), (0.35, 'smile'), (0.55, 'grin'), (1.8, 'smile'))
    return blink(a, 0.25, 1.75)


# --- walking, stopping, turning ----------------------------------------------------------------------------------------------------------

@clip
def walk_easy():
    return walk('walk_easy', 'easy', 'an easy stroll')


@clip
def walk_brisk():
    return walk('walk_brisk', 'brisk', 'knows where it is going')


@clip
def walk_old():
    return walk('walk_old', 'old', 'short careful steps, feet hardly leave the ground')


@clip
def walk_heavy():
    return walk('walk_heavy', 'heavy', 'broad, rolling, sure of the ground')


@clip
def stop():
    """From the first frame of walk_easy (left foot touching down) to standing. The root track covers the way."""
    w = CLIPS['walk_easy']()
    c = w.channels
    v = w.meta['speed']
    a = Act('stop', 1.3)
    a.about = 'comes to a halt from the first frame of walk_easy; the body arrives a little later than the feet'
    lf, rf = c['l_foot'][0], c['r_foot'][0]
    way = lf[1] - 0.0
    T = 0.66
    u = np.clip(a.t / T, 0, 1)
    s = way * (3 * u ** 2 - 2 * u ** 3) + v * T * (u ** 3 - 2 * u ** 2 + u)
    # feet in the room, then minus the way of the body
    a.key(0, l_foot=tuple(lf)).key(0.10, l_foot=(lf[0], lf[1], 0, lf[3], 0)).key(1.3, l_foot=(0.008, lf[1], 0, 9, 0))
    r0 = rf[1]
    a.key(0, r_foot=tuple(rf)).key(0.07, r_foot=(rf[0], r0, 0.004, rf[3], 47)).key(0.24, r_foot=(rf[0], r0 + 0.38 * (way - r0), 0.075, rf[3], 26)).key(0.46, r_foot=(-0.010, way - 0.015, 0.030, -9, -4)).key(0.56, r_foot=(-0.008, way, 0, -9, 0)).key(1.3, r_foot=(-0.008, way, 0, -9, 0))
    for k in ('hips', 'turn_hips', 'back', 'look', 'l_arm', 'r_arm', 'l_wrist', 'r_wrist', 'l_shrug', 'r_shrug'):
        a.key(0, **{k: tuple(c[k][0])})
    for k in ('l_elbow', 'r_elbow', 'l_roll', 'r_roll', 'l_curl', 'r_curl'):
        a.key(0, **{k: float(c[k][0, 0])})
    a.key(0.16, hips=(0.012, -0.034, 0.010)).key(0.42, hips=(0.010, -0.010, 0.034)).key(0.68, hips=(0.0, -0.014, 0.020)).key(0.98, hips=(0, -0.006, -0.004)).key(1.3, hips=(0, -0.006, 0))
    a.key(0.42, back=(6, -3, -1)).key(0.70, back=(4.5, 0, 0)).key(1.0, back=(0.5, 0, 0)).key(1.3, back=(1.5, 0, 0))
    a.key(0.5, turn_hips=(1, 2, 0)).key(0.9, turn_hips=(0, 0, 0)).key(0.5, look=(0, 3, 0)).key(0.9, look=(0, 0, 0))
    a.key(0.36, l_arm=(12, 8, -8), r_arm=(-8, 8, -8)).key(0.72, l_arm=(-1, 8, -8), r_arm=(8, 8, -8)).key(1.02, l_arm=(5, 7, -8), r_arm=(1, 7, -8)).key(1.3, l_arm=(3, 7, -8), r_arm=(3, 7, -8))
    a.key(0.42, l_elbow=24, r_elbow=17).key(0.75, l_elbow=14, r_elbow=22).key(1.3, l_elbow=15, r_elbow=15)
    a.key(1.0, l_roll=14, r_roll=14, l_wrist=(4, 0), r_wrist=(4, 0), l_curl=0.22, r_curl=0.22, l_shrug=(0, 0), r_shrug=(0, 0))
    for k in 'lr':
        a.add(f'{k}_foot', lambda t: np.stack([0 * s, -s, 0 * s, 0 * s, 0 * s], 1))
    root = np.stack([0 * s, s, 0 * s], 1)
    a.contacts = {'l': [[0, a.frames - 1]], 'r': [[17, a.frames - 1]]}
    return Clip(a, root=root)


def turn_step(name, m, about):
    """A quarter turn on the spot in two steps. Written in the room, stored against the turning root."""
    a = Act(name, 1.2)
    a.about = about
    near, far = ('l', 'r') if m > 0 else ('r', 'l')
    J = RIG.index

    def foot(s, deg):
        """Offset of a planted foot when the whole stance is turned by deg."""
        base = RIG.at[J[f'foot_{s}']] * [1, 0, 1]
        q = 1 if s == 'l' else -1
        p = ry(deg) @ (base + [q * 0.008, 0, 0]) - base
        return p[0], p[2], deg + q * 9
    f0, f1 = foot(near, 0), foot(near, m * 90)
    a.key(0.10, **{f'{near}_foot': (f0[0], f0[1], 0, f0[2], 0)}).key(0.20, **{f'{near}_foot': (f0[0] + m * 0.010, f0[1], 0.018, f0[2] + m * 14, 16)}).key(0.36, **{f'{near}_foot': ((f0[0] + f1[0]) / 2 + m * 0.045, (f0[1] + f1[1]) / 2 + 0.02, 0.045, f0[2] + m * 58, 8)}).key(0.52, **{f'{near}_foot': (f1[0], f1[1], 0, f1[2], 0)}).key(1.2, **{f'{near}_foot': (f1[0], f1[1], 0, f1[2], 0)})
    g0, g1 = foot(far, 0), foot(far, m * 90)
    a.key(0.34, **{f'{far}_foot': (g0[0], g0[1], 0, g0[2], 0)}).key(0.52, **{f'{far}_foot': (g0[0], g0[1], 0, g0[2] + m * 22, 26)}).key(0.62, **{f'{far}_foot': (g0[0] * 0.7 + g1[0] * 0.3 - m * 0.02, g0[1] * 0.7 + g1[1] * 0.3, 0.045, g0[2] + m * 48, 22)}).key(0.76, **{f'{far}_foot': (g0[0] * 0.25 + g1[0] * 0.75, g0[1] * 0.25 + g1[1] * 0.75, 0.040, g0[2] + m * 80, 4)}).key(0.88, **{f'{far}_foot': (g1[0], g1[1], 0, g1[2], 0)}).key(1.2, **{f'{far}_foot': (g1[0], g1[1], 0, g1[2], 0)})
    a.key(0.02, look=(0, 0, 0)).key(0.30, look=(m * 52, 4, m * 2)).key(0.52, look=(m * 84, 1, 0)).key(0.70, look=(m * 90, 0, 0)).key(1.2, look=(m * 90, 0, 0))
    a.key(0.06, turn_hips=(0, 0, 0)).key(0.16, turn_hips=(0, -m * 2, 0)).key(0.50, turn_hips=(1.5, m * 40, 0)).key(0.84, turn_hips=(1, m * 86, 0)).key(1.0, turn_hips=(0, m * 91, 0)).key(1.2, turn_hips=(0, m * 90, 0))
    a.key(0.04, back=(1.5, 0, 0)).key(0.36, back=(3, m * 21, m * 2)).key(0.62, back=(3, m * 16, 0)).key(0.95, back=(1.5, -m * 3, 0)).key(1.2, back=(1.5, 0, 0))
    # weight first goes to the other leg
    a.key(0.02, hips=(0, -0.006, 0)).key(0.20, hips=(-m * 0.038, -0.016, 0.0)).key(0.38, hips=(-m * 0.030, -0.008, 0.004)).key(0.60, hips=(0.0, -0.013, -0.044)).key(0.78, hips=(0.0, -0.004, -0.034)).key(1.0, hips=(0, -0.012, 0.004)).key(1.2, hips=(0, -0.006, 0))
    a.key(0.1, l_arm=(3, 7, -8), r_arm=(3, 7, -8)).key(0.45, **{f'{near}_arm': (-7, 11, -8), f'{far}_arm': (14, 11, -8)}).key(0.85, **{f'{near}_arm': (6, 9, -8), f'{far}_arm': (0, 9, -8)}).key(1.2, l_arm=(3, 7, -8), r_arm=(3, 7, -8))
    a.lag(l_arm=0.10, r_arm=0.10)
    blink(a, 0.10)
    W, pelvis = a.solve()
    u = np.clip((a.t - 0.08) / 0.86, 0, 1)
    yaw = m * 90 * u * u * (3 - 2 * u)
    R = inv(ry(yaw))
    a.contacts = {near: [[0, 3], [16, a.frames - 1]], far: [[0, 10], [27, a.frames - 1]]}
    return Clip(a, R[:, None] @ W, np.einsum('fab,fb->fa', R, pelvis), root=np.stack([0 * yaw, 0 * yaw, yaw], 1))


@clip
def turn_left():
    return turn_step('turn_left', 1, 'a quarter turn to the left on the spot: eyes, shoulders, hips, feet')


@clip
def turn_right():
    return turn_step('turn_right', -1, 'a quarter turn to the right on the spot')


def make(name):
    r = CLIPS[name]()
    return r if isinstance(r, Clip) else Clip(r)
