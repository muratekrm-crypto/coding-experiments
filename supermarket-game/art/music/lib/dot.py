"""Dot's two hands: the same for everything she plays. The left one is there a little before the right one, the tune sings,
the thumb keeps out of it, and a chord she cannot reach any more she rolls."""
from .player import Player


def player(*parts, lean=(.02, 0, 0, -.03), tune=0.0, left=0.0, rubato=26):
    """VOICES for a piece. lean: weight per beat of the bar. tune, left: a touch more or less for either hand."""
    P = dict(
        tune=Player("dot tune", lag=14, drift=13, jitter=6, arch=.09, rubato=rubato, accent=list(lean), contour=.006, spread=(8, 16), top=.05, touch=.97, unsteady=.026, loud=.05 + tune),
        inner=Player("dot thumb", lag=20, drift=12, jitter=7, arch=.03, rubato=rubato * .6, accent=[0, 0, -.01, -.02], spread=(8, 16), top=.01, unsteady=.026, loud=-.07),
        lower=Player("dot answers", lag=12, drift=13, jitter=6, arch=.08, rubato=rubato, accent=list(lean), contour=.006, spread=(8, 16), top=.05, touch=.97, unsteady=.026, loud=.05 + tune),
        left=Player("dot left", lag=-14, drift=13, jitter=7, arch=.03, accent=[.05, -.03, -.03, -.04], spread=(9, 20), top=.0, unsteady=.026, loud=-.03 + left))
    return {p: dict(player=P[p], inst=("upright", (), {}), desk={}) for p in parts}


def foot(trim=0.0):
    return dict(trim=trim)

