"""How the picture of clay lies on a face, and how shade does.

A picture that is laid on from six sides breaks where one side ends and the next begins, along the edges
of triangles, and a cheek looks folded out of paper. So a head gets one picture without a break: flat on
the face and drawn together behind the neck, where a collar and hair are.
"""
import numpy as np

from hands.sculpt import CM
from lib import Shape, style
from people.kit.head import flushed

MIDDLE = np.array([0.0, -3.0, 0.5])                                # of the head, in its own cm
ROUND = 8.5                                                       # cm: how far the skin is from there
# The picture is made for a hand, with whole thumbprints and marks of a tool as long as a cheek. Around this
# place in it, in metres, there are none: here every face has its middle. From close by the game lays the same
# picture over it once more, 3.7 times as large (`CLOSE_UP`). It repeats itself every 0.3 m, the second one does not,
# and this is where both are calm.
CALM = np.array([0.5484, 0.6117])


def _share(age: float) -> float:
    """How much of the picture there is on so much skin."""
    return float(np.interp(age, [15, 70], [0.14, 0.22]))


def softened(shape: Shape, age: float) -> Shape:
    """Hands and lids are small enough for six sides, if all of them come from the calm place and as large as on the
    face. What somebody wears on a wrist keeps its own."""
    laid = shape.copy()
    laid.v = laid.v - laid.v.mean(0)
    laid.project(seed=1)
    clay = np.isin(shape.surface, [i for i, one in enumerate(style.surfaces) if one[0] == 'clay'])[shape.face_of_corner]
    shape.uv = np.where(clay[:, None], CALM + (laid.uv - laid.uv.mean(0)) * _share(age), shape.uv)
    return shape


def knuckles(shape: Shape, limb, flush: float) -> Shape:
    """Redder where fingers bend and at their ends. `limb` is what the hand was made by."""
    p, out = shape.v / CM, np.zeros(len(shape.v))
    for name, joints in limb.hand.joints.items():
        for i, r in ((0, 1.5), (1, 1.25), (len(joints) - 1, 1.3)) if name != 'forearm' else ():
            out = np.maximum(out, 1 - (np.linalg.norm(p - limb.place(joints[i]), axis=1) / (r * limb.scale)) ** 2)
    shape.point['wet'] = np.maximum(shape.point['wet'], flushed(np.clip(out * 1.4 * flush, 0, 1)))
    return shape


def grain(p: np.ndarray, age: float) -> np.ndarray:
    """Where in the picture of clay each point lies, metres; `p` in the head's own cm. Clay that was smoothed when
    it was wet has few marks, large and soft; with the years come more. Never the whole picture, though: a thumbprint
    on a bald head looks like the rings in wood. What makes a face old are its creases, and those are modelled."""
    d = p - MIDDLE
    far = np.maximum(np.linalg.norm(d, axis=1), 1e-6)
    d = d / far[:, None]
    turn = np.arccos(np.clip(-d[:, 2], -1, 1))
    flat = np.linalg.norm(d[:, :2], axis=1)
    # Noses and ears stand out from the ball: along them it goes on, or the picture would be drawn into threads.
    out = turn / np.maximum(flat, 1e-6) * ROUND + 0.8 * (far - ROUND) / (flat + 0.08)
    return CALM + d[:, :2] * out[:, None] * CM * _share(age)


def evened(value: np.ndarray, points: np.ndarray, index: np.ndarray, times: int) -> np.ndarray:
    """Shade that is measured at a corner and changes too fast for the next one shows the triangle between them.
    `points` says which rows are the same place."""
    _, same = np.unique(np.round(points, 6), axis=0, return_inverse=True)
    same = same.reshape(-1)
    n = int(same.max()) + 1
    one = np.bincount(same, value, n) / np.bincount(same, minlength=n)
    t = same[index.reshape(-1, 3)]
    a, b = np.concatenate([t[:, 0], t[:, 1], t[:, 2]]), np.concatenate([t[:, 1], t[:, 2], t[:, 0]])
    count = np.maximum(np.bincount(a, minlength=n) + np.bincount(b, minlength=n), 1)
    for _ in range(times):
        one = 0.4 * one + 0.6 * (np.bincount(a, one[b], n) + np.bincount(b, one[a], n)) / count
    return one[same]
