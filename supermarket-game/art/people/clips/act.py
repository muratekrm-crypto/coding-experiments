"""The acting bench. A clip is written as a few keys on readable channels (where the hands go, where the eyes look,
how the weight lies) and solved to rotations of the common skeleton: hands and feet by inverse kinematics, the
back spread over its joints, twist of the hand shared by the forearm.

Channels (metres and degrees; the person faces +z, the left is +x):
  hips (x, y, z)        shift of the pelvis from standing        turn_hips (bend, turn, lean)
  back (bend, turn, lean)   whole back, spread over three joints   look (yaw, pitch, tilt)  head against the world
  l_foot (x, z, lift, yaw, pitch)   pitch > 0 lifts the heel over the ball of the foot, < 0 the toes over the heel
  l_arm (forward, out, twist)  l_elbow  l_roll  l_wrist (flex, side)     arms by angles
  l_ik 0..1  l_at (x, y, z)  l_f fingers point to  l_p palm looks to  l_pole   arms by goals: the grip goes to `at`
  l_curl 0..1  l_curl2 (tips, follows curl if missing)  l_thumb 0..1     l_shrug (up, forward)
  jaw, lids 0 open 1 closed (negative: wide), brow up, frown"""
import numpy as np
from scipy.interpolate import PchipInterpolator

from rig import Rig, world_to_local
from rot import axis_angle, between, euler, inv, rx, ry, rz, slerp, twist, unit

FPS = 30
RIG = Rig()
SIDES = (('l', 1.0), ('r', -1.0))

STRAIGHT = 6.5                          # degrees that remain in the knee of a leg that carries

STAND = dict(
    hips=(0, -0.006, 0), turn_hips=(0, 0, 0), back=(1.5, 0, 0), look=(0, 0, 0),
    l_foot=(0.008, 0.0, 0, 9, 0), r_foot=(-0.008, 0.0, 0, -9, 0),
    l_arm=(3, 7, -8), r_arm=(3, 7, -8), l_elbow=15, r_elbow=15, l_roll=14, r_roll=14, l_wrist=(4, 0), r_wrist=(4, 0),
    l_ik=0, r_ik=0, l_at=(0.24, 0.80, 0.06), r_at=(-0.24, 0.80, 0.06), l_f=(0, -1, 0.1), r_f=(0, -1, 0.1), l_p=(-1, 0, 0), r_p=(1, 0, 0),
    l_pole=0, r_pole=0, l_curl=0.22, r_curl=0.22, l_curl2=-1, r_curl2=-1, l_thumb=0.25, r_thumb=0.25, l_shrug=(0, 0), r_shrug=(0, 0),
    jaw=0, lids=0, brow=0, frown=0, brow_l=0, brow_r=0)


def eased(times, values, at, loop=None):
    """Monotone curves through keys; flat where a value is held."""
    t, v = np.asarray(times, float), np.asarray(values, float)
    v = v.reshape(len(t), -1)
    if len(t) == 1:
        return np.repeat(v, len(at), 0)
    if loop:
        t = np.concatenate([t - loop, t, t + loop])
        v = np.concatenate([v, v, v])
        t, keep = np.unique(np.round(t, 5), return_index=True)
        v = v[keep]
        return PchipInterpolator(t, v)(at)
    # held before the first and after the last key, arriving softly
    t = np.concatenate([[t[0] - 1], t, [t[-1] + 1]])
    v = np.concatenate([v[:1], v, v[-1:]])
    return PchipInterpolator(t, v)(np.clip(at, t[0], t[-1]))


def settle(x, seconds, bounce=0.0, loop=False):
    """Lets a channel trail behind like something with weight. bounce 0 creeps in, 0.4 swings over and back."""
    if seconds <= 0:
        return x
    w = 2.0 / seconds
    z = 1.0 - bounce
    dt = 1 / FPS / 4
    y, v = x[0].copy(), np.zeros_like(x[0])
    out = np.empty_like(x)
    for lap in range(3 if loop else 1):
        for i in range(len(x)):
            goal = x[i]
            for _ in range(4):
                v = v + ((goal - y) * w * w - 2 * z * w * v) * dt
                y = y + v * dt
            out[i] = y
    return out


class Act:
    def __init__(self, name, seconds, loop=False, base=None, space=None):
        self.name, self.loop = name, loop
        self.frames = int(round(seconds * FPS)) + (0 if loop else 1)
        self.seconds = self.frames / FPS if loop else (self.frames - 1) / FPS
        self.t = np.arange(self.frames) / FPS
        self.base = {**STAND, **(base or {})}
        self.keys = {}
        self.trail = {}
        self.adds = {}
        self.space = {'l': 'world', 'r': 'world', **(space or {})}
        self.marks, self.mouth, self.touch, self.goals, self.contacts = [], [], [], [], {'l': None, 'r': None}
        self.about, self.stride, self.speed = '', 0.0, 0.0
        if not loop:
            for k in self.base:
                self.keys[k] = [(0.0, self.base[k])]

    # --- writing -------------------------------------------------------------------------------------

    def key(self, t, **values):
        for k, v in values.items():
            if k not in STAND:
                raise KeyError(k)
            l = [x for x in self.keys.get(k, []) if abs(x[0] - t) > 1e-6]
            l.append((t, self.base[k] if v is None else v))
            self.keys[k] = sorted(l, key=lambda x: x[0])
        return self

    def hold(self, a, b, *names):
        """Keeps the value of channels from a to b."""
        for k in names:
            v = eased(*zip(*self.keys[k]), np.array([a]), self.seconds if self.loop else None)[0]
            self.key(a, **{k: tuple(v) if len(v) > 1 else float(v[0])})
            self.key(b, **{k: tuple(v) if len(v) > 1 else float(v[0])})
        return self

    def home(self, t, *names):
        """Back to standing at time t."""
        for k in names or self.base:
            self.key(t, **{k: self.base[k]})
        return self

    def add(self, name, f):
        """Adds f(t) to a channel, for breath, tremble and swing."""
        self.adds.setdefault(name, []).append(f)
        return self

    def lag(self, **seconds):
        """seconds, or (seconds, bounce)."""
        self.trail.update(seconds)
        return self

    def mark(self, t, name):
        self.marks.append([int(round(t * FPS)), name])
        return self

    def say(self, *pairs):
        """(time, cell) pairs for the drawn mouth."""
        self.mouth += [[int(round(t * FPS)), c] for t, c in pairs]
        return self

    def hold_body(self, side, joint, a=None, b=None, grow='xyz'):
        """Tells the game that a hand stays with the body here, so that it fits every build."""
        self.touch.append(dict(hand=side, joint=joint, first=0 if a is None else int(round(a * FPS)), last=self.frames - 1 if b is None else int(round(b * FPS)), grow=grow))
        return self

    def reach(self, side, a, b, c, d):
        """From b to c this hand is at a place in the room (a shelf, a counter), not of the body: every build goes
        exactly there, and the game may move the place. From a to b it gets there, from c to d it comes back."""
        self.goals.append(dict(hand=side, frames=[int(round(t * FPS)) for t in (a, b, c, d)]))
        return self

    # --- solving --------------------------------------------------------------------------------------

    def channel(self, k):
        if k in self.keys:
            x = eased(*zip(*self.keys[k]), self.t, self.seconds if self.loop else None)
        else:
            x = np.repeat(np.asarray(self.base[k], float).reshape(1, -1), self.frames, 0)
        for f in self.adds.get(k, []):
            y = np.asarray(f(self.t), float)
            x = x + (y.reshape(self.frames, -1) if y.ndim < 2 else y)
        if k in self.trail:
            s = self.trail[k]
            x = settle(x, *(s if isinstance(s, tuple) else (s,)), loop=self.loop)
        return x

    def solve(self):
        return solve(upright({k: self.channel(k) for k in STAND}), self.space)


def solve(c, space):
    rig = RIG
    J = rig.index
    n = len(c['hips'])
    W = np.broadcast_to(rig.frame, (n,) + rig.frame.shape).copy()
    pelvis = rig.at[0] + c['hips']
    W[:, J['pelvis']] = euler(*c['turn_hips'].T)
    share = np.array([0.28, 0.36, 0.36])
    run = W[:, J['pelvis']]
    for k, name in enumerate(('spine_01', 'spine_02', 'spine_03')):
        run = run @ euler(*(c['back'] * share[k]).T)
        W[:, J[name]] = run
    W[:, J['belly']] = W[:, J['spine_01']]
    chest = W[:, J['spine_03']]
    # the head looks where it is told, against the world; the neck shares
    face = euler(c['look'][:, 1], c['look'][:, 0], c['look'][:, 2])
    W[:, J['neck']] = slerp(chest, face, np.full(n, 0.45))
    W[:, J['head']] = face
    pos = np.empty((n, len(rig), 3))

    def place(name):
        i = J[name]
        p = rig.parent[i]
        pos[:, i] = pelvis if p < 0 else pos[:, p] + np.einsum('fab,b->fa', W[:, p], rig.offset[i])
    for k in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck', 'head', 'belly'):
        place(k)
    for s, m in SIDES:
        up, fo = c[f'{s}_shrug'].T
        W[:, J[f'clavicle_{s}']] = chest @ euler(0 * up, -m * fo, m * up)
        place(f'clavicle_{s}')
        place(f'upperarm_{s}')
        arm(c, s, m, W, pos, chest, space[s], place)
        leg(c, s, m, W, pos, place)
    # face
    head = W[:, J['head']]
    W[:, J['jaw']] = head @ rx(c['jaw'][:, 0])
    for s, m in SIDES:
        W[:, J[f'lid_{s}']] = head @ rx(np.clip(c['lids'][:, 0], -0.5, 1) * 62)
        lift = c['brow'][:, 0] + c[f'brow_{s}'][:, 0]
        W[:, J[f'brow_{s}']] = head @ rz(-m * c['frown'][:, 0]) @ rx(-lift)
    return W, pelvis


def two_bones(a, b, d, pole):
    """Direction of the first and second bone so that they end at d. pole: where the joint between them points."""
    l = np.linalg.norm(d, axis=-1)
    lim = np.clip(l, abs(a - b) + 1e-4, (a + b) * 0.9985)
    u = d / np.maximum(l, 1e-9)[..., None]
    p = pole - u * np.sum(pole * u, -1, keepdims=True)
    p = unit(p)
    cos = np.clip((a * a + lim * lim - b * b) / (2 * a * lim), -1, 1)
    first = u * cos[..., None] + p * np.sqrt(1 - cos * cos)[..., None]
    second = unit(u * lim[..., None] - first * a)
    return first, second, lim / np.maximum(l, 1e-9)


def limb(down, hinge):
    """World rotation of a bone that runs along `down` and bends about `hinge` (its x axis)."""
    y = -down
    x = unit(hinge - y * np.sum(hinge * y, -1, keepdims=True))
    return np.stack([x, y, np.cross(x, y)], -1)


def arm(c, s, m, W, pos, chest, space, place):
    rig = RIG
    J = rig.index
    n = len(W)
    fwd, out, tw = c[f'{s}_arm'].T
    # by angles, against the chest
    U1 = chest @ euler(-fwd, 0 * fwd, m * out) @ ry(-m * tw)
    el = np.maximum(c[f'{s}_elbow'][:, 0], 2)
    L1 = U1 @ rx(-el)
    roll = c[f'{s}_roll'][:, 0]
    H1 = L1 @ ry(-m * roll) @ euler(-c[f'{s}_wrist'][:, 0], 0 * roll, m * c[f'{s}_wrist'][:, 1])
    k = np.clip(c[f'{s}_ik'][:, 0], 0, 1)
    a, b = np.linalg.norm(rig.offset[J[f'lowerarm_{s}']]), np.linalg.norm(rig.offset[J[f'hand_{s}']])
    if k.max() > 0:
        f, p = unit(c[f'{s}_f']), c[f'{s}_p']
        y = -f
        x = -m * p
        x = unit(x - y * np.sum(x * y, -1, keepdims=True))
        H2 = np.stack([x, y, np.cross(x, y)], -1)
        at = c[f'{s}_at']
        if space != 'world':
            i = J[space]
            H2 = W[:, i] @ H2
            at = pos[:, i] + np.einsum('fab,fb->fa', W[:, i], at - rig.at[i])
        grip = np.array([-0.030 * m, -0.088, 0.0])
        wrist = at - np.einsum('fab,b->fa', H2, grip)
        d = wrist - pos[:, J[f'upperarm_{s}']]
        ref = np.einsum('fab,b->fa', chest, unit(np.array([0.42 * m, -0.72, -0.55])))
        sw = np.radians(c[f'{s}_pole'][:, 0]) * m
        ref = np.einsum('fab,fb->fa', axis_angle(unit(d), -sw), ref)
        e1, e2, _ = two_bones(a, b, d, ref)
        hinge = np.cross(e2, e1)
        U2, L2 = limb(e1, hinge), limb(e2, hinge)
        U, L, H = slerp(U1, U2, k), slerp(L1, L2, k), slerp(H1, H2, k)
    else:
        U, L, H = U1, L1, H1
    # the forearm carries half of the turn of the hand
    _, _, t = twist(inv(L) @ H, np.array([0, 1.0, 0]))
    L = L @ ry(np.degrees(t) * 0.55)
    W[:, J[f'upperarm_{s}']], W[:, J[f'lowerarm_{s}']], W[:, J[f'hand_{s}']] = U, L, H
    place(f'lowerarm_{s}')
    place(f'hand_{s}')
    curl = c[f'{s}_curl'][:, 0]
    tips = np.where(c[f'{s}_curl2'][:, 0] < 0, curl, c[f'{s}_curl2'][:, 0])
    F1 = H @ rz(-m * curl * 78)
    W[:, J[f'fingers_01_{s}']] = F1
    W[:, J[f'fingers_02_{s}']] = F1 @ rz(-m * tips * 84)
    th = c[f'{s}_thumb'][:, 0]
    W[:, J[f'thumb_{s}']] = H @ euler(26 * th, 0 * th, -m * (4 + 44 * th))


def ankle_of(c, s):
    """Where the ankle is, and the turn and the roll of the foot."""
    x, z, lift, yaw, pitch = c[f'{s}_foot'].T
    F, P = ry(yaw), rx(pitch)
    at = RIG.at[RIG[f'foot_{s}']]
    # rolling over the heel or the joint of the toes (which stay flat) keeps that point where it is
    heel = np.array([0.0, 0.004 - at[1], -0.052])
    pivot = np.where((pitch > 0)[:, None], RIG.offset[RIG[f'ball_{s}']], heel)
    turned = pivot - np.einsum('fab,fb->fa', P, pivot)
    return at + np.stack([x, lift, z], -1) + np.einsum('fab,fb->fa', F, turned), F, P


def tops(c, bend):
    """How high the hips can be (metres above their keys) before one of the knees has less than `bend` degrees."""
    out = []
    for s, _ in SIDES:
        ankle, _, _ = ankle_of(c, s)
        hip = RIG.at[0] + c['hips'] + np.einsum('fab,b->fa', euler(*c['turn_hips'].T), RIG.offset[RIG[f'thigh_{s}']])
        a, b = (np.linalg.norm(RIG.offset[RIG[f'{n}_{s}']]) for n in ('calf', 'foot'))
        long = a * a + b * b + 2 * a * b * np.cos(np.radians(bend))
        flat = (ankle[:, 0] - hip[:, 0]) ** 2 + (ankle[:, 2] - hip[:, 2]) ** 2
        out.append(ankle[:, 1] + np.sqrt(np.maximum(long - flat, 0.2)) - hip[:, 1])
    return np.min(out, 0)


def upright(c):
    """Who stands, stands on a straight leg: hips that are nearly as high as the legs allow go there, deep bends stay."""
    room = tops(c, STRAIGHT)
    x = room - 0.009
    c['hips'] = c['hips'] + np.stack([0 * x, room - (x + np.hypot(x, 0.002)) / 2, 0 * x], 1)
    return c


def leg(c, s, m, W, pos, place):
    """The foot is where the keys say; hips and knee follow."""
    rig = RIG
    J = rig.index
    ankle, F, P = ankle_of(c, s)
    yaw, pitch, lift = c[f'{s}_foot'][:, 3], c[f'{s}_foot'][:, 4], c[f'{s}_foot'][:, 2]
    place(f'thigh_{s}')
    hip = pos[:, J[f'thigh_{s}']]
    t, k = rig.offset[J[f'calf_{s}']], rig.offset[J[f'foot_{s}']]
    a, b = np.linalg.norm(t), np.linalg.norm(k)
    face = np.degrees(np.arctan2(W[:, 0, 0, 2], W[:, 0, 2, 2]))
    knee = np.einsum('fab,b->fa', ry(0.65 * yaw + 0.35 * face), np.array([0.05 * m, 0.06, 1.0]))
    e1, e2, _ = two_bones(a, b, ankle - hip, knee)
    hinge = np.cross(e1, e2)
    hinge = np.where(np.linalg.norm(hinge, axis=1, keepdims=True) < 1e-5, np.cross(e1, knee), hinge)
    # our bones do not run straight down in rest: take that difference out
    T = limb(e1, hinge) @ inv(limb(unit(t)[None], np.array([[1.0, 0, 0]])))
    K = limb(e2, hinge) @ inv(limb(unit(k)[None], np.array([[1.0, 0, 0]])))
    W[:, J[f'thigh_{s}']], W[:, J[f'calf_{s}']] = T, K
    place(f'calf_{s}')
    place(f'foot_{s}')
    W[:, J[f'foot_{s}']] = F @ P
    # toes stay on the ground while the heel is up
    toe = np.clip(pitch, 0, 62)
    W[:, J[f'ball_{s}']] = F @ P @ rx(-toe * (1 - np.clip(lift / 0.05, 0, 1)))


def falls(push, loop, quick=9.0, damped=0.8, steps=6):
    """The angle of cloth that is pushed to at least `push` (radians, per frame) and otherwise falls back late."""
    n = len(push)
    rounds = 3 if loop else 1
    dt = 1 / FPS / steps
    a, v = max(push[0], 0.0), 0.0
    out = np.empty(n)
    for r in range(rounds):
        for i in range(n):
            out[i] = a
            to = push[(i + 1) % n] if loop else push[min(i + 1, n - 1)]
            for k in range(steps):
                v += (-quick * quick * a - 2 * damped * quick * v) * dt
                a += v * dt
                wall = push[i] + (to - push[i]) * (k + 1) / steps
                if a < wall:
                    a, v = wall, max(v, (to - push[i]) * FPS)
    return out


def hang(world, loop, slack=np.radians(5.0)):
    """Cloth round the legs. The front is pushed by a thigh that comes forward, the back by one that goes back, or by the heel
    of somebody who crouches, each side for itself; for the rest it hangs straight down. Nothing here depends on how the
    hips are turned or bent. slack: how far a leg swings inside the cloth before it touches it."""
    J = RIG.index
    ahead = unit(world[:, J['pelvis'], :, 2] * [1, 0, 1])
    left = np.cross([0.0, 1, 0], ahead)
    H = np.stack([left, np.broadcast_to([0.0, 1, 0], left.shape), ahead], -1)
    under = {}
    for s, _ in SIDES:
        heel = sum(world[:, J[f'{a}_{s}']] @ b for a, b in (('thigh', RIG.offset[J[f'calf_{s}']]), ('calf', RIG.offset[J[f'foot_{s}']]), ('foot', np.array([0, -0.03, -0.085]))))
        near = np.clip((0.58 - np.linalg.norm(heel, axis=1)) / 0.16, 0, 1)              # only a deep bend brings it under the cloth
        under[s] = near * np.arctan2(-np.sum(heel * ahead, 1), -heel[:, 1])
    for s, m in SIDES:
        d = -world[:, J[f'thigh_{s}'], :, 1]
        x, y, z = np.sum(d * left, 1) * m, d[:, 1], np.sum(d * ahead, 1)
        swing = np.arctan2(z, -y)
        wide = np.degrees(falls(0.8 * np.arctan2(x, np.hypot(y, z)), loop))
        heels = np.maximum(under[s], 0.8 * np.maximum(under['l'], under['r']))
        for name, way, push in (('front', 1, swing - slack), ('back', -1, np.maximum(-swing - slack, heels))):
            angle = np.degrees(falls(push, loop)) * way
            world[:, J[f'skirt_{name}_{s}']] = H @ rx(-angle) @ rz(m * wide)


class Clip:
    """A finished clip: local rotations (F, J, 3, 3), places of the pelvis, and what the game needs to know."""

    def __init__(self, act, world=None, pelvis=None, root=None):
        self.name, self.loop = act.name, act.loop
        if world is None:
            world, pelvis = act.solve()
        hang(world, act.loop)
        self.world, self.pelvis, self.root = world, pelvis, root
        self.local = world_to_local(RIG, world)
        self.meta = dict(frames=len(world), fps=FPS, loop=act.loop)
        for k in ('about', 'marks', 'mouth', 'touch', 'goals', 'stride', 'speed'):
            v = getattr(act, k)
            if v:
                self.meta[k] = round(v, 4) if isinstance(v, float) else v
        if act.contacts['l'] is not None:
            self.meta['contacts'] = act.contacts
