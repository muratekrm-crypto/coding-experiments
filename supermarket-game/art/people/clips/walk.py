"""Walking, from numbers. The body goes at an even speed over feet that stay where they touch the ground: heel, flat,
ball, toe. Weight sinks after each contact and rises over the standing leg; hips, back, arms and head follow late."""
import numpy as np
from scipy.interpolate import PchipInterpolator

from act import FPS, RIG, SIDES, STAND, Act, Clip, solve
from volume import ramp

EASY = dict(speed=1.20, steps=1.86, stance=0.62, wide=0.000, toe=8, strike=-19, off=44, lift=0.060, bounce=0.020, sink=0.020, sway=0.018, surge=0.006,
            hip_yaw=6, hip_list=3.2, hip_bend=2, back=(2.0, 6.5, 0.45), arm=18, arm_mid=2, arm_out=8, elbow=(13, 15), roll=16, hang=1.0, head=1.2, nod=1.2, knee=0.0, quick=0.0)
STYLES = {
    'easy': {},
    'brisk': dict(speed=1.62, steps=2.12, stance=0.585, strike=-23, off=52, lift=0.070, bounce=0.023, sink=0.024, sway=0.013, hip_yaw=8, hip_list=3.0, hip_bend=4, back=(5.5, 9.0, 0.4),
                  arm=26, arm_mid=5, arm_out=6, elbow=(46, 22), roll=24, head=-1.5, nod=0.8),
    'old': dict(speed=0.66, steps=1.56, stance=0.705, wide=0.012, toe=14, strike=-7, off=24, lift=0.030, bounce=0.011, sink=0.026, sway=0.027, surge=0.004, hip_yaw=4, hip_list=2.0, hip_bend=4,
                back=(8, 4.0, 0.7), arm=9, arm_mid=3, arm_out=8, elbow=(26, 9), roll=12, head=3.0, nod=1.8, knee=0.006),
    'heavy': dict(speed=0.98, steps=1.66, stance=0.655, wide=0.034, toe=17, strike=-14, off=36, lift=0.050, bounce=0.027, sink=0.028, sway=0.046, surge=0.010, hip_yaw=7, hip_list=4.6, hip_bend=-2,
                  back=(-3.5, 7.0, 1.05), arm=15, arm_mid=0, arm_out=15, elbow=(20, 14), roll=26, head=2.0, nod=2.0, quick=0.35),
}


BALL = RIG.offset[RIG['ball_l']] * [0, 1, 1]       # what the foot turns about when the heel lifts
HEEL = np.array([0, -0.086, -0.052])               # and when the toes lift


def wave(p, at, k=1):
    """1 when the phase is `at`."""
    return np.cos(2 * np.pi * k * (p - at))


def cycle(style='easy', **more):
    """Channels of one full cycle (two steps), the left foot touching down in frame 0."""
    q = {**EASY, **STYLES[style], **more}
    n = 2 * int(round(FPS / q['steps']))
    T = n / FPS
    stride = q['speed'] * T
    p = np.arange(n) / n
    d = q['stance']
    c = {k: np.repeat(np.asarray(v, float).reshape(1, -1), n, 0) for k, v in STAND.items()}
    contacts = {}
    reach = stride * d
    front = 0.52 * reach - 0.030        # where the ankle is at touch-down, measured from under the hip
    for s, m in SIDES:
        u = (p - (0.0 if s == 'l' else 0.5)) % 1.0
        # the angle of the foot while it carries weight
        pitch = PchipInterpolator([0, 0.10 * d, 0.16 * d, 0.50 * d, 0.76 * d, d], [q['strike'], q['strike'] * 0.10, 0, 0, q['off'] * 0.36, q['off']])
        z_st = lambda x: front - stride * x
        # the swing takes over place and speed of the stance at both ends
        h = 1e-3

        def flat(x):                    # ankle in stance, with the roll over heel and ball
            a = pitch(x)
            piv = np.where(np.asarray(a)[..., None] > 0, BALL, HEEL)
            r = np.radians(a)
            y = piv[..., 1] - (np.cos(r) * piv[..., 1] - np.sin(r) * piv[..., 2])
            zz = piv[..., 2] - (np.sin(r) * piv[..., 1] + np.cos(r) * piv[..., 2])
            return z_st(np.asarray(x)) + zz, y
        z0, y0 = flat(d)
        z0b, y0b = flat(d - h)
        z1, y1 = flat(0.0)
        z1b, y1b = flat(h)
        L = 1 - d
        w = (u - d) / L
        w = np.clip(w, 0, 1)
        H00, H10, H01, H11 = 2 * w ** 3 - 3 * w ** 2 + 1, w ** 3 - 2 * w ** 2 + w, -2 * w ** 3 + 3 * w ** 2, w ** 3 - w ** 2
        vz0, vy0, vz1, vy1 = (z0 - z0b) / h * L, (y0 - y0b) / h * L, (z1b - z1) / h * L, (y1b - y1) / h * L
        z_sw = H00 * z0 + H10 * vz0 + H01 * z1 + H11 * vz1
        y_sw = H00 * y0 + H10 * vy0 * 0.8 + H01 * y1 + H11 * vy1 + q['lift'] * np.sin(np.pi * w) ** 1.5 * (1 - 0.35 * w)
        p_sw = PchipInterpolator([0, 0.18, 0.55, 0.86, 1], [q['off'], q['off'] * 0.86, 4, q['strike'] * 0.95, q['strike']])(w)
        on = u < d
        zs, ys = flat(np.minimum(u, d))
        ang = np.where(on, pitch(np.minimum(u, d)), p_sw)
        z, y = np.where(on, zs, z_sw), np.where(on, ys, y_sw)
        # channels want the place of the pivot, not of the ankle
        r = np.radians(ang)
        pv = np.where(ang[:, None] > 0, BALL, HEEL)
        dy = pv[:, 1] - (np.cos(r) * pv[:, 1] - np.sin(r) * pv[:, 2])
        dz = pv[:, 2] - (np.sin(r) * pv[:, 1] + np.cos(r) * pv[:, 2])
        base = RIG.at[RIG[f'foot_{s}'], 2]
        swing_in = -0.010 * np.sin(np.pi * w) * (~on)
        c[f'{s}_foot'] = np.stack([m * (q['wide'] + swing_in), z - dz - base * 0, np.where(on, 0, np.maximum(y - dy, 0)), np.full(n, m * q['toe']), ang], 1)
        k = np.flatnonzero(on)
        first = k[0] if s == 'l' else n // 2
        contacts[s] = [[int(first), int((first + round(d * n) - 1))]]
        # arms swing against the legs, elbows and hands follow late
        a = wave(u, 0.47)
        late, later = wave(u, 0.53), wave(u, 0.59)
        c[f'{s}_arm'] = np.stack([q['arm_mid'] + q['arm'] * a, np.full(n, q['arm_out']) + 1.5 * wave(u, 0.2, 2), np.full(n, -8.0) - 4 * a], 1)
        c[f'{s}_elbow'] = (q['elbow'][0] + q['elbow'][1] * (0.5 + 0.5 * late) ** 1.3)[:, None]
        c[f'{s}_roll'] = (q['roll'] + 8 * late)[:, None]
        c[f'{s}_wrist'] = np.stack([4 + 9 * later * q['hang'], 3 * later * q['hang']], 1)
        c[f'{s}_curl'] = (0.30 + 0.06 * later)[:, None]
        c[f'{s}_shrug'] = np.stack([1.2 * wave(u, 0.10), 5 * a * q['arm'] / 21], 1)
    # weight: down just after a contact, up over the standing leg
    lag = 0.085 - 0.02 * q['quick']
    b = -wave(p, lag, 2) + q['quick'] * -0.30 * wave(p, lag * 0.8, 4)
    c['hips'] = np.stack([q['sway'] * wave(p, 0.30) + 0.12 * q['sway'] * wave(p, 0.27, 3), -q['sink'] - q['knee'] + q['bounce'] * b, q['surge'] * wave(p, 0.42, 2) + 0.004], 1)
    c['turn_hips'] = np.stack([q['hip_bend'] + 0.9 * wave(p, 0.02, 2), -q['hip_yaw'] * wave(p, 0.985), q['hip_list'] * wave(p, 0.24)], 1)
    bend, turn, sideways = q['back']
    c['back'] = np.stack([bend + 1.1 * wave(p, 0.10, 2), (turn + q['hip_yaw']) * wave(p, 0.03), -q['hip_list'] * (1 + sideways) * wave(p, 0.26)], 1)
    c['look'] = np.stack([1.0 * wave(p, 0.03), q['head'] + q['nod'] * wave(p, 0.14, 2), 0.35 * q['hip_list'] * wave(p, 0.33)], 1)
    return c, dict(frames=n, seconds=T, stride=stride, speed=stride / T, contacts=contacts, q=q)


def reach_check(c):
    """Lowers the hips where a leg would be too short, softly and round the loop."""
    J = RIG.index
    for _ in range(4):
        W, pelvis = solve(c, {'l': 'world', 'r': 'world'})
        short = np.zeros(len(pelvis))
        for s, m in SIDES:
            hip = pelvis + np.einsum('fab,b->fa', W[:, 0], RIG.offset[J[f'thigh_{s}']])
            foot = c[f'{s}_foot']
            r = np.radians(foot[:, 4])
            pv = np.where(foot[:, 4:5] > 0, BALL, HEEL)
            y = RIG.at[J[f'foot_{s}'], 1] + foot[:, 2] + pv[:, 1] - (np.cos(r) * pv[:, 1] - np.sin(r) * pv[:, 2])
            z = RIG.at[J[f'foot_{s}'], 2] + foot[:, 1] + pv[:, 2] - (np.sin(r) * pv[:, 1] + np.cos(r) * pv[:, 2])
            x = RIG.at[J[f'foot_{s}'], 0] + foot[:, 0]
            full = 0.992 * (np.linalg.norm(RIG.offset[J[f'calf_{s}']]) + np.linalg.norm(RIG.offset[J[f'foot_{s}']]))
            flat_ = np.hypot(x - hip[:, 0], z - hip[:, 2])
            top = y + np.sqrt(np.maximum(full ** 2 - flat_ ** 2, 0.2))
            short = np.maximum(short, hip[:, 1] - top)
        if short.max() < 5e-4:
            break
        k = np.exp(-0.5 * (np.arange(-4, 5) / 1.8) ** 2)
        k /= k.sum()
        n = len(short)
        s2 = np.maximum(short, np.convolve(np.tile(short, 3), k, 'same')[n:2 * n])
        c['hips'][:, 1] -= s2
    return c


def walk(name, style, about, dress=None, **more):
    """dress: function that changes the channels (what the arms carry)."""
    c, info = cycle(style, **more)
    space = {'l': 'world', 'r': 'world'}
    a = Act(name, info['seconds'], loop=True)
    a.about, a.stride, a.speed, a.contacts = about, info['stride'], info['speed'], info['contacts']
    if dress:
        dress(c, np.arange(info['frames']) / info['frames'], a)
        space = a.space
    reach_check(c)
    W, pelvis = solve(c, space)
    a.frames = info['frames']
    clip = Clip(a, W, pelvis)
    clip.channels = c
    return clip


def drift(clip, build=None):
    """Greatest slip in metres of the point that carries the foot, while it is on the ground."""
    from rig import Build
    b = build or Build(RIG)
    pos = b.pose(clip.world, clip.pelvis)
    v = clip.meta.get('speed', 0.0) * b.leg / FPS
    worst = 0.0
    n = clip.meta['frames']
    for s, m in SIDES:
        f, g = RIG[f'foot_{s}'], RIG[f'ball_{s}']
        for a, e in clip.meta['contacts'][s]:
            k = np.arange(a, e + 1)
            i = k % n
            lin = clip.world[i]
            heel = pos[i, f] + np.einsum('fab,b->fa', lin[:, f], np.array(HEEL) * b.scale[f])
            ball = pos[i, g] + np.einsum('fab,b->fa', lin[:, g], np.array([0, -0.026, 0.0]) * b.scale[g])
            heel[:, 2] += v * (k - a)
            ball[:, 2] += v * (k - a)
            ang = np.degrees(np.arctan2(-lin[:, f, 1, 2], lin[:, f, 1, 1]))
            on_heel, on_ball = ang < 1.5, ang > -1.5
            for p, on in ((heel, on_heel), (ball, on_ball)):
                q = p[on][:, [0, 2]]
                if len(q) > 1:
                    worst = max(worst, float(np.max(np.linalg.norm(q - q.mean(0), axis=1))))
    return worst
