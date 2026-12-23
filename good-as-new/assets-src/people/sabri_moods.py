"""What Sabri Usta can do with himself: named poses, in degrees per bone.

In his face and spine x turns down or forward, y to his left, z tips towards his right. When the spine
moves, the hands must not slide off knee and glass, so the arms are worked out from where the hands are.
"""
import numpy as np

from lib import Skeleton
from lib.shape import rotation


def moods(s: Skeleton, rim: np.ndarray, mouth: np.ndarray) -> None:
    """`rim` is the middle of the rim of his glass as modelled, `mouth` his lips; metres."""
    # The glass stands on his knee. He has seen you; there is no hurry.
    calm = dict(_gaze(-11, 5), lid_r=-3, lid_l=-2, brow_r=-1, head=(0, 2, 0))
    s.pose('calm', **calm)
    s.pose('blink', lid_r=36, lid_l=33, under_r=-4, under_l=-4, brow_r=1.5, brow_l=1.5)
    s.pose('listening', **_gaze(-9, 1), lid_r=-7, lid_l=-5, brow_r=(-5, 0, 3), brow_l=(-3, 0, -3), neck=(2, 2, 2), head=(-3, 3, 9), jaw=(1, 0, 0))
    s.pose('doubting', **_gaze(-10, 17), lid_r=-6, lid_l=4, under_l=-8, under_r=-2, brow_r=(-6, 0, -5), brow_l=(5, 0, 9), neck=(-2, -3, 0),
           head=(3, -9, -6),
           jaw=(0, -3, 1.5), tache_l=(0, 0, 5), tache_r=(0, 0, 3))
    s.pose('half_smile', **_gaze(-10, 7), lid_r=-1, lid_l=0, under_r=-8, under_l=-10, brow_r=(-3, 0, -2), brow_l=(-4, 0, 3), head=(-2, 1, 5),
           tache_r=(0, 0, -2), tache_l=(0, 0, 13), **_swap('half'))
    s.pose('speaking', **_gaze(-11, 5), lid_r=-4, lid_l=-3, brow_r=(-3, 0, 0), brow_l=-2, head=(-2, 2, -2), jaw=5, tache_r=(-2, 0, -2),
           tache_l=(-2, 0, 2), **_swap('open'))
    s.pose('look_up', **_gaze(-8, 5), lid_r=-7, lid_l=-6, brow_r=-4, brow_l=-4, **steady(s, dict(chest=-3, neck=-8, head=(-9, 3, 0))))
    s.pose('breathe_in', **steady(s, dict(waist=-0.6, back=-1.6, chest=-1.8, neck=2.2, head=1.4, shoulder_r=(0, 0, 1.5), shoulder_l=(0, 0, -1.5))))
    # The glass in front of his moustache, still too hot.
    lifted = mouth + [0.01, -0.085, -0.115] - rim
    s.pose('glass_up', **_gaze(-3, 4), lid_r=1, lid_l=1, **steady(s, dict(neck=3, head=(5, 0, -2)), lift=lifted, about=rim, turn=rotation(x=9, y=16, z=6)))


def _gaze(x, y) -> dict:
    return dict(eye_r=(x, y, 0), eye_l=(x, y, 0))


def _swap(kind) -> dict:
    """Puts one of the spare mouths in and the closed one away."""
    return {f'mouth_{kind}': 100, 'mouth_closed': -100}


def steady(s: Skeleton, turns: dict, lift=(0, 0, 0), about=(0, 0, 0), turn=np.eye(3)) -> dict:
    """Adds the turns of both arms that keep the hands where they were modelled, or bring the right one
    along with the glass: `lift` further, and turned by `turn` about a place."""
    turns = {b: (t, 0, 0) if np.isscalar(t) else t for b, t in turns.items()}
    for k in 'rl':
        hand = s.bones[f'hand_{k}']
        place, way = hand['head'], hand['turn']
        if k == 'r':
            place, way = turn @ (place - about) + about + lift, turn @ way
        turns.update(_arm(s, turns, k, place, way))
    return turns


def _arm(s: Skeleton, turns: dict, k: str, place, way) -> dict:
    """Shoulder and elbow, turned as little as possible until the wrist is in its place."""
    arm, fore, hand = f'arm_{k}', f'fore_{k}', f'hand_{k}'

    def tried(x):
        return dict(turns, **{arm: tuple(x[:3]), fore: tuple(x[3:])})

    def miss(x):
        at, _ = _where(s, tried(x), hand)
        return np.concatenate([(at - place) * 1000, x * [0.02, 0.02, 0.02, 0.02, 0.2, 0.2]])
    x = np.zeros(6)
    for _ in range(60):
        now = miss(x)
        slope = np.stack([(miss(x + d) - now) / 0.1 for d in np.eye(6) * 0.1], 1)
        x = x + np.clip(np.linalg.solve(slope.T @ slope + np.eye(6) * 1e-4, -slope.T @ now), -10, 10)
    _, stands = _where(s, tried(x), hand)
    m = stands.T @ way
    wrist = np.degrees([np.arctan2(m[2, 1], m[2, 2]), np.arcsin(np.clip(-m[2, 0], -1, 1)), np.arctan2(m[1, 0], m[0, 0])])
    return {b: tuple(float(v) for v in np.round(t, 3)) for b, t in ((arm, x[:3]), (fore, x[3:]), (hand, wrist))}


def _where(s: Skeleton, turns: dict, name: str):
    """Head and directions of a bone in a pose."""
    bone = s.bones[name]
    own = rotation(*turns.get(name, (0, 0, 0)))
    if bone['parent'] is None:
        return bone['head'], bone['turn'] @ own
    up = s.bones[bone['parent']]
    at, m = _where(s, turns, bone['parent'])
    return at + m @ up['turn'].T @ (bone['head'] - up['head']), m @ up['turn'].T @ bone['turn'] @ own
