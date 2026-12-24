"""What the game does with a clip for one person, and strips: one person in consecutive moments, to judge movement."""
import copy

import numpy as np

import body
from person import Person, express, ground, paint, stoop
from rot import ry


GRIP = np.array([-0.030, -0.088, 0.0])         # middle of a closed left hand, in the axes of the hand
HEEL = -0.052                                  # where the heel touches the floor, behind the ankle
TIPTOE = 0.060                                 # so far a body rises over its toes when an arm is too short
STEEP = 0.93                                   # and no foot stands steeper on its toes than this


def fit(person, clip, shift=(0, 0, 0)):
    """What the game does with a clip for one person: habitual posture, feet that stand, hands that must stay on the body,
    hands that go to a place in the room. shift: how far the real place is from the one the clip was made for.
    Returns the clip with the turns and the way of the pelvis of this person."""
    own = copy.copy(clip)
    own.world = express(person.resting, stoop(person.posture, clip.world)).copy()
    keep_feet(person, clip, own)
    if clip.meta.get('touch'):
        keep_touch(person, clip, own)
    if clip.meta.get('goals'):
        keep_goals(person, clip, own, np.asarray(shift, float))
    return own


def soft(k):
    k = np.clip(k, 0, 1)
    return k * k * (3 - 2 * k)


def ankles(person, clip):
    """Where the feet of this body go: where those of the average go, scaled by the length of the legs. A foot that rolls
    over its heel or the joint of its toes does so by its own size. Broad hips set the feet apart, to the side of each foot."""
    from rig import Build
    rig, b = body.RIG, person.build
    J = rig.index
    pos0 = Build(rig).pose(clip.world, clip.pelvis)
    out = {}
    for s in 'lr':
        f = J[f'foot_{s}']
        W = clip.world[:, f]
        flat = np.stack([W[:, :, 0], np.broadcast_to([0.0, 1, 0], W[:, :, 0].shape), np.cross(W[:, :, 0], [0.0, 1, 0])], -1)
        pivot = np.where(W[:, 1, 2:] < 0, rig.offset[J[f'ball_{s}']], [0, 0.004 - b.ankle, HEEL])
        rolled = np.einsum('fab,fb->fa', flat - W, pivot * (b.scale[f] - b.leg))
        goal = pos0[:, f] * b.leg + rolled + W[:, :, 0] * rig.offset[J[f'thigh_{s}'], 0] * (b.scale[J['pelvis'], 0] - b.leg)
        goal[:, 1] += b.ankle * (b.sole - b.leg)
        out[s] = goal
    return out


def bend_leg(person, pos, out, s, goal):
    """The ankle goes to goal, the knee keeps to its side; pos: where the joints are now."""
    from act import two_bones
    from rot import between
    rig, b = body.RIG, person.build
    J = rig.index
    h, k, f = J[f'thigh_{s}'], J[f'calf_{s}'], J[f'foot_{s}']
    knee = pos[:, k] - 0.5 * (pos[:, h] + pos[:, f]) + 0.01 * np.cross(out[:, f, :, 0], [0.0, 1, 0])
    e1, e2, _ = two_bones(np.linalg.norm(rig.offset[k] * b.scale[h]), np.linalg.norm(rig.offset[f] * b.scale[k]), goal - pos[:, h], knee)
    out[:, h] = between(pos[:, k] - pos[:, h], e1) @ out[:, h]
    out[:, k] = between(pos[:, f] - pos[:, k], e2) @ out[:, k]


def keep_feet(person, clip, own):
    """What stands still for one body stands still for all: the feet go to their places and the legs follow."""
    pos = person.build.pose(own.world, own.pelvis)
    for s, goal in ankles(person, clip).items():
        bend_leg(person, pos, own.world, s, goal)


def tiptoe(person, own, lift):
    """The body rises (metres, per frame) over the joints of its toes, which stay where they are."""
    from rot import axis_angle
    J, b = body.RIG.index, person.build
    pos = b.pose(own.world, own.pelvis)
    for s in 'lr':
        over = pos[:, J[f'foot_{s}']] - pos[:, J[f'ball_{s}']]
        lift = np.minimum(lift, np.linalg.norm(over, axis=1) * STEEP - over[:, 1])
    lift = np.maximum(lift, 0)
    goals = {}
    for s in 'lr':
        f = J[f'foot_{s}']
        side = own.world[:, f, :, 0].copy()
        ahead = np.cross(side, [0.0, 1, 0])
        over = pos[:, f] - pos[:, J[f'ball_{s}']]
        up, back = over[:, 1], -np.sum(over * ahead, 1)
        p = np.arcsin(np.clip((up + lift) / np.hypot(up, back), -1, 1)) - np.arctan2(up, back)
        own.world[:, f] = axis_angle(side, p) @ own.world[:, f]
        goals[s] = ahead * (up * np.sin(p) + back * (1 - np.cos(p)))[:, None] + [0, 1, 0] * lift[:, None]
    own.pelvis = own.pelvis + (goals['l'] + goals['r']) / 2 / b.leg
    now = b.pose(own.world, own.pelvis)
    for s, way in goals.items():
        bend_leg(person, now, own.world, s, pos[:, J[f'foot_{s}']] + way)


def bend_arm(person, own, s, goal, H, elbow, k):
    """Two-bone inverse kinematics: the wrist goes to goal, the hand turns to H, the elbow keeps to its side.
    k: how much of it, per frame."""
    from act import limb, two_bones
    from rot import inv, slerp, twist
    rig, b = body.RIG, person.build
    J = rig.index
    h, u, e = J[f'hand_{s}'], J[f'upperarm_{s}'], J[f'lowerarm_{s}']
    out = own.world
    pos = b.pose(out, own.pelvis)
    e1, e2, _ = two_bones(np.linalg.norm(rig.offset[e] * b.scale[u]), np.linalg.norm(rig.offset[h] * b.scale[e]), goal - pos[:, u], elbow)
    hinge = np.cross(e2, e1)
    U, L = limb(e1, hinge), limb(e2, hinge)
    _, _, tw = twist(inv(L) @ H, np.array([0, 1.0, 0]))
    L = L @ ry(np.degrees(tw) * 0.55)
    old = out[:, h].copy()
    for i, r in ((u, U), (e, L), (h, H)):
        out[:, i] = slerp(out[:, i].copy(), r, k)
    for name in ('fingers_01', 'fingers_02', 'thumb'):
        i = J[f'{name}_{s}']
        out[:, i] = out[:, h] @ inv(old) @ out[:, i]


def keep_touch(person, clip, own):
    """Hands that rest on the own body (or carry with both arms) go where that place is on this body."""
    from rot import inv
    from rig import Build
    rig, b = body.RIG, person.build
    J = rig.index
    out = own.world
    pos0 = Build(rig).pose(clip.world, clip.pelvis)
    n = len(out)
    f = np.arange(n)
    for t in clip.meta['touch']:
        s = t['hand']
        j, h, u, e = J[t['joint']], J[f'hand_{s}'], J[f'upperarm_{s}'], J[f'lowerarm_{s}']
        k = np.ones(n) if clip.loop and t['first'] == 0 and t['last'] == n - 1 else soft(np.minimum((f - t['first'] + 6) / 6, (t['last'] - f + 6) / 6))
        pos = b.pose(out, own.pelvis)
        q = np.einsum('fba,fb->fa', clip.world[:, j], pos0[:, h] - pos0[:, j])
        g = np.array([b.scale[j, i] if 'xyz'[i] in t['grow'] else 1.0 for i in range(3)])
        goal = pos[:, j] + np.einsum('fab,fb->fa', out[:, j], q * g)
        turn = out[:, j] @ inv(clip.world[:, j])
        elbow = np.einsum('fab,fb->fa', turn, pos0[:, e] - 0.5 * (pos0[:, u] + pos0[:, h]))
        bend_arm(person, own, s, goal, turn @ clip.world[:, h], elbow, k)


def keep_goals(person, clip, own, shift):
    """Hands that take or set down something go to its place in the room, whoever does it. Who is too short for it goes on tiptoe."""
    from rig import Build
    rig, b = body.RIG, person.build
    J = rig.index
    pos0, pos = Build(rig).pose(clip.world, clip.pelvis), b.pose(own.world, own.pelvis)
    floor = person_floor(person)
    f = np.arange(len(pos))
    todo, lift = [], np.zeros(len(pos))
    for t in clip.meta['goals']:
        s = t['hand']
        m = np.array([1.0 if s == 'l' else -1.0, 1, 1])
        h, u, e = J[f'hand_{s}'], J[f'upperarm_{s}'], J[f'lowerarm_{s}']
        a, f0, f1, d = t['frames']
        k = soft(np.minimum((f - a) / max(f0 - a, 1), (d - f) / max(d - f1, 1)))
        H = clip.world[:, h]
        grip = pos0[:, h] + np.einsum('fab,b->fa', H, GRIP * m) + shift + [0, floor, 0]
        goal = grip - np.einsum('fab,b->fa', H, GRIP * m * b.scale[h])
        todo.append((s, goal, H, pos0[:, e] - 0.5 * (pos0[:, u] + pos0[:, h]), k))
        long = np.linalg.norm(rig.offset[e] * b.scale[u]) + np.linalg.norm(rig.offset[h] * b.scale[e])
        x, y, z = (goal - pos[:, u]).T
        short = y - np.sqrt(np.maximum(long * long - x * x - z * z, 0.1 * long * long))
        lift = np.maximum(lift, k * np.clip(short, 0, TIPTOE * b.scale[J['foot_l'], 2]))
    if lift.max() > 0:
        tiptoe(person, own, lift)
    for s, goal, H, elbow, k in todo:
        bend_arm(person, own, s, goal, H, elbow, k)


def shape_at(person, own, f):
    """The person in a frame of a fitted clip."""
    from rig import deform
    m = person.build.matrices(own.world[f][None], own.pelvis[f][None])[0]
    return [(name, p, look) + deform(m, p.v, p.n, k, w) for name, p, look, k, w in person.parts], m


def mouth_at(clip, f, rest):
    """'rest' in a clip is the resting mouth of that person."""
    cell = 'rest'
    for at, c in clip.meta.get('mouth', []):
        if at <= f:
            cell = c
    return rest if cell == 'rest' else cell


def strip(stage, person, clip, frames, yaw=90, props=None, rest='rest', wide=8.8, high=1.95):
    """Puts somebody on a stage in several moments side by side. yaw 90: seen from their right, walking to the right.
    props: see carried() in props.py."""
    stage.clear()
    own, floor = fit(person, clip), person_floor(person)
    for i, f in enumerate(frames):
        at = ((i - (len(frames) - 1) / 2) * wide / len(frames), -floor, 0)
        paint(stage, shape_at(person, own, f)[0], at, mouth_at(clip, f, rest), yaw)
        if props:
            props(stage, person, own, f, at, yaw)
    stage.camera((0, high * 0.47, 9.0), (0, high * 0.47, 0), ortho=wide)


_floor = {}


def person_floor(person):
    """Height of the soles of this build when it stands (the build's feet may be thicker)."""
    key = person.recipe['id']
    if key not in _floor:
        rig = body.RIG
        w = np.broadcast_to(np.eye(3), (len(rig), 3, 3))
        _floor[key] = ground(person.shape(w, rig.at[0]))
    return _floor[key]
