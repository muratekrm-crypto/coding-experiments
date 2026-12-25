"""How the cat holds itself. A pose is written as a few numbers one can read: where the hips are, how the back bends, where the
paws stand, a line the tail lies on. `stand()` turns them into joints, and bends the legs so that they reach."""
import numpy as np

from joints import INDEX, LINK, REST, TAIL, Pose, aim, length, two_bones
from rot import euler, rx, ry, rz, slerp, unit
from volume import curve

FORE = (length('arm_l', 'fore_l'), length('fore_l', 'paw_l'))
HIND = (length('thigh_l', 'shin_l'), length('shin_l', 'heel_l'))

#: Degrees are (nod, look aside, lean over). Metres are x, y, z. What is called l is on its left, r on its right.
STANDING = dict(
    hips=(0, 0.208, -0.104), hips_turn=(0, 0, 0), spine_1=(0, 0, 0), spine_2=(0, 0, 0), chest=(0, 0, 0),
    neck=(0.45,), neck_turn=(0, 0, 0), head=(0, 0, 0), head_shift=(0, 0, 0), jaw=(0,), tongue=(0, 0), ear_l=(0, 0, 0), ear_r=(0, 0, 0), lid=(1,),
    blade_l=(0, 0, 0), blade_r=(0, 0, 0),
    fore_l=(0.043, 0.014, 0.090), fore_r=(-0.043, 0.014, 0.090), fore_l_turn=(0, 0, 0), fore_r_turn=(0, 0, 0),
    fore_l_toes=(0, 0, 0), fore_r_toes=(0, 0, 0), elbow_l=(0.15, 0, -1), elbow_r=(-0.15, 0, -1),
    hind_l=(0.050, 0.014, -0.116), hind_r=(-0.050, 0.014, -0.116), hind_l_turn=(0, 0, 0), hind_r_turn=(0, 0, 0),
    hind_l_toes=(0, 0, 0), hind_r_toes=(0, 0, 0), knee_l=(0.25, 0, 1), knee_r=(-0.25, 0, 1),
    tail=((0, 0.230, -0.168), (0, 0.232, -0.215), (0.004, 0.215, -0.27), (0.01, 0.19, -0.32), (0.016, 0.172, -0.36), (0.02, 0.162, -0.41), (0.02, 0.165, -0.48)),
    #: how much of the shapes of SHAPES the skin takes on
    shape=(0, 0, 0, 0),
)


def mirrored(a):
    """The same the other way round."""
    out = {}
    for key, v in a.items():
        name = key
        for x, y in (('_l', '_r'), ('_r', '_l')):
            if key.endswith(x) or x + '_' in key:
                name = key.replace(x, y, 1)
                break
        if key == 'tail':
            v = tuple((-p[0], p[1], p[2]) for p in v)
        elif np.ndim(v) and (key.endswith('turn') or key.endswith('toes') or key in ('spine_1', 'spine_2', 'chest', 'head')):
            v = (v[0], -v[1], -v[2])
        elif np.ndim(v):
            v = (-v[0], v[1], v[2])
        out[name] = v
    return out


def stand(a):
    """From the numbers of a pose to its joints."""
    a = {**STANDING, **a}
    deg = lambda key: euler(a[key][0], a[key][1], a[key][2])
    o = Pose()
    o.p[0] = a['hips']
    o.r[0] = deg('hips_turn')
    for name in ('spine_1', 'spine_2', 'chest'):
        o.follow(name, deg(name))
    head = deg('head')
    o.follow('neck')
    o.r[INDEX['neck']] = slerp(o.turned('chest'), head, a['neck'][0]) @ deg('neck_turn')
    o.follow('head', shift=a['head_shift'])
    o.r[INDEX['head']] = head
    o.follow('jaw', rx(a['jaw'][0]))
    o.follow('tongue', rx(a['tongue'][1]), (0, 0, a['tongue'][0]))
    for s in 'lr':
        o.follow(f'ear_{s}', deg(f'ear_{s}'))
        for name in ('eye', 'lid', 'under'):
            o.follow(f'{name}_{s}')
        o.follow(f'blade_{s}', shift=a[f'blade_{s}'])
        o.follow(f'arm_{s}')
        side = o.turned('chest')[:, 0]
        limb(o, s, 'arm', 'fore', 'paw', 'toes', FORE, a[f'fore_{s}'], deg(f'fore_{s}_turn'), deg(f'fore_{s}_toes'), a[f'elbow_{s}'], -1)
        o.follow(f'thigh_{s}')
        limb(o, s, 'thigh', 'shin', 'heel', 'tips', HIND, a[f'hind_{s}'], deg(f'hind_{s}_turn'), deg(f'hind_{s}_toes'), a[f'knee_{s}'], 1)
    lay_tail(o, a['tail'])
    return o


def limb(o, s, one, two, three, four, bones, foot, foot_turn, toes_turn, pole, way):
    """Two long bones reach for the foot, which stands where it is told to."""
    one, two, three, four = (f'{n}_{s}' for n in (one, two, three, four))
    i, j, k, l = (INDEX[n] for n in (one, two, three, four))
    goal = np.asarray(foot, float) - foot_turn @ (REST[l] - REST[k])
    joint, end = two_bones(o.p[i], goal, *bones, pole)
    # the plane of the leg gives its left side
    side = np.cross(np.asarray(pole, float), goal - o.p[i]) * way
    rest = np.cross(np.array([0, 0, 1.0]) * way, REST[k] - REST[i]) * way
    o.r[i] = aim(one, two, joint - o.p[i], side, rest)
    o.p[j] = joint
    o.r[j] = aim(two, three, end - joint, side, rest)
    o.p[k] = end
    o.r[k] = foot_turn
    o.p[l] = end + foot_turn @ (REST[l] - REST[k])
    o.r[l] = toes_turn


def lay_tail(o, points):
    """Lays the tail along a line. It has its length, whatever the length of the line."""
    root = INDEX['tail_1']
    o.follow('tail_1')
    pts = np.array(points, float)
    pts = pts - pts[0] + o.p[root] if np.linalg.norm(pts[0] - o.p[root]) > 0.03 else np.concatenate([o.p[root][None], pts[1:]])
    line = curve(pts, 24)
    at = o.p[root].copy()
    seg = 0
    before = np.array([0, 0, -1.0])
    up = o.turned('hips')[:, 1]
    for i in range(TAIL):
        j = root + i
        o.p[j] = at
        nxt = None
        while seg < len(line):                       # the next place on the line that is one link away
            if np.linalg.norm(line[seg] - at) >= LINK:
                a, b = line[max(seg - 1, 0)], line[seg]
                lo, hi = 0.0, 1.0
                for _ in range(20):
                    m = (lo + hi) / 2
                    lo, hi = (m, hi) if np.linalg.norm(a + (b - a) * m - at) < LINK else (lo, m)
                nxt = a + (b - a) * hi
                break
            seg += 1
        way = unit(nxt - at) if nxt is not None else before
        z = -way
        x = unit(np.cross(up, z)) if abs(np.dot(up, z)) < 0.98 else unit(np.cross(up + [0, 0, 0.3], z))
        y = np.cross(z, x)
        o.r[j] = np.stack([x, y, z], 1)
        up = y
        at = at + way * LINK
        before = way


def degrees(m):
    """The three numbers `euler` would make this turn from."""
    return tuple(float(x) for x in np.degrees([np.arctan2(-m[1, 2], m[1, 1]), np.arctan2(-m[2, 0], m[0, 0]), np.arcsin(np.clip(m[1, 0], -1, 1))]))


def back(**turns):
    """The back, when one knows how each piece of it lies in the world."""
    out, before = {'hips_turn': turns['hips']}, euler(*turns['hips'])
    for name in ('spine_1', 'spine_2', 'chest'):
        now = euler(*turns[name])
        out[name] = degrees(before.T @ now)
        before = now
    return out


SITTING = dict(
    shape=(1, 0, 0, 0),
    hips=(0, 0.076, -0.080), hips_turn=(-46, 0, 0), spine_1=(-4, 0, 0), spine_2=(10, 0, 0), chest=(24, 0, 0),
    neck=(0.5,), head=(3, 0, 0), head_shift=(0, -0.004, 0.004),
    fore_l=(0.029, 0.014, 0.078), fore_r=(-0.029, 0.014, 0.078), fore_l_turn=(-6, 8, 0), fore_r_turn=(-6, -8, 0), fore_l_toes=(0, 8, 0), fore_r_toes=(0, -8, 0),
    hind_l=(0.066, 0.014, 0.036), hind_r=(-0.066, 0.014, 0.036), hind_l_turn=(-62, 12, 0), hind_r_turn=(-62, -12, 0),
    hind_l_toes=(0, 12, 0), hind_r_toes=(0, -12, 0), knee_l=(0.18, 1, 0.5), knee_r=(-0.18, 1, 0.5),
    tail=((0, 0.04, -0.140), (0.03, 0.022, -0.180), (0.09, 0.021, -0.160), (0.130, 0.021, -0.08), (0.128, 0.021, 0.02), (0.09, 0.021, 0.10), (0.03, 0.021, 0.13)),
)

LOAF = dict(
    shape=(0, 1, 0, 0),
    hips=(0, 0.075, -0.100), hips_turn=(-19, 0, 0), spine_1=(8, 0, 0), spine_2=(10, 0, 0), chest=(-1, 0, 0),
    neck=(0.35,), head=(4, 0, 0), head_shift=(0, -0.015, -0.011),
    blade_l=(0.002, 0.014, -0.004), blade_r=(-0.002, 0.014, -0.004),
    fore_l=(0.024, 0.016, 0.108), fore_r=(-0.026, 0.016, 0.100), fore_l_turn=(-74, -14, 0), fore_r_turn=(-74, 14, 0), fore_l_toes=(0, -14, 0), fore_r_toes=(0, 14, 0),
    elbow_l=(0.35, -0.4, -1), elbow_r=(-0.35, -0.4, -1),
    hind_l=(0.056, 0.014, 0.000), hind_r=(-0.056, 0.014, 0.000), hind_l_turn=(-62, 6, 0), hind_r_turn=(-62, -6, 0),
    hind_l_toes=(0, 6, 0), hind_r_toes=(0, -6, 0), knee_l=(0.1, 0.35, 1), knee_r=(-0.1, 0.35, 1),
    tail=((0, 0.09, -0.158), (0.02, 0.040, -0.200), (0.08, 0.021, -0.185), (0.112, 0.021, -0.11), (0.116, 0.021, -0.03), (0.112, 0.021, 0.05), (0.08, 0.021, 0.11)),
)

#: Asleep: a ring, its nose under its tail.
CURLED = dict(
    shape=(0, 0, 1, 0), lid=(0,),
    hips=(-0.098, 0.066, -0.030), **back(hips=(0, -14, 38), spine_1=(0, 22, 40), spine_2=(4, 62, 40), chest=(12, 102, 32)),
    neck=(0.35,), neck_turn=(58, 10, 0), head=(38, 176, -24), head_shift=(0, -0.006, -0.004),
    fore_l=(0.030, 0.018, -0.010), fore_r=(0.075, 0.016, -0.020), fore_l_turn=(-70, 215, 0), fore_r_turn=(-70, 190, 0), fore_l_toes=(-10, 215, 0), fore_r_toes=(-10, 190, 0),
    elbow_l=(-0.2, 0, 1), elbow_r=(1, 0, 0.4),
    hind_l=(0.006, 0.020, -0.075), hind_r=(0.014, 0.016, -0.108), hind_l_turn=(-70, 70, 0), hind_r_turn=(-70, 80, 0), hind_l_toes=(0, 70, 0), hind_r_toes=(0, 80, 0),
    knee_l=(0.3, 0.3, 1), knee_r=(0.3, 0.3, 1),
    tail=((-0.10, 0.08, -0.095), (-0.075, 0.034, -0.138), (-0.01, 0.022, -0.150), (0.06, 0.022, -0.134), (0.110, 0.022, -0.098), (0.132, 0.022, -0.040), (0.140, 0.022, 0.03)),
)

#: Ready to jump: the hind part low and full of it, the chest down, the eyes on the goal.
CROUCHED = dict(
    shape=(0, 0, 0, 1),
    hips=(0, 0.118, -0.096), hips_turn=(-12, 0, 0), spine_1=(2, 0, 0), spine_2=(4, 0, 0), chest=(2, 0, 0),
    neck=(0.5,), head=(-18, 0, 0), head_shift=(0, -0.006, 0.004), blade_l=(0, 0.018, 0), blade_r=(0, 0.018, 0),
    fore_l=(0.040, 0.014, 0.086), fore_r=(-0.036, 0.014, 0.096), elbow_l=(0.25, 0, -1), elbow_r=(-0.25, 0, -1),
    hind_l=(0.054, 0.014, -0.050), hind_r=(-0.054, 0.014, -0.060), hind_l_turn=(-34, 4, 0), hind_r_turn=(-34, -4, 0), knee_l=(0.25, 0.3, 1), knee_r=(-0.25, 0.3, 1),
    tail=((0, 0.12, -0.168), (0, 0.075, -0.205), (0.006, 0.040, -0.25), (0.012, 0.024, -0.30), (0.016, 0.022, -0.35), (0.026, 0.022, -0.40), (0.045, 0.024, -0.45)),
)

#: The skin has a shape of its own for these.
SHAPES = ('sit', 'loaf', 'curl', 'crouch')
ALL = {'stand': STANDING, 'sit': SITTING, 'loaf': LOAF, 'curl': CURLED, 'crouch': CROUCHED}
#: Every number of a pose has its place in one row.
WIDTH = {key: np.size(value) for key, value in STANDING.items()}


def whole(name):
    """All channels of a pose, as rows of numbers."""
    return {key: np.asarray(value, float).ravel() for key, value in {**STANDING, **ALL[name]}.items()}


def shaped(row):
    """The other way round: what stand() wants."""
    return {key: value.reshape(-1, 3) if key == 'tail' else value for key, value in row.items()}
