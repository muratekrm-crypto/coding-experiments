"""Pictures of people, many on one page, to judge them before they walk through the shop:

    python art/people/show.py faces   page.png all                     heads at eye height, from three sides
    python art/people/show.py figures page.png halloran,fenwick        whole, as they stand and wait, from four sides
    python art/people/show.py line    page.png all                     side by side, 8 m away, and once more as black shapes
    python art/people/show.py strip   page.png halloran,fenwick walk_easy reach_high@0,14,23:90:shelf+packet

`all` is everybody with a recipe; the path of a recipe that lies elsewhere (/tmp/somebody.json) works too. A strip is
clip@frames:yaw:props, and only the clip has to be there. yaw: 90 walks to the right, 0 looks at us; a shelf is open from
90 on. props: basket, bag, carton, packet, broom, counter, shelf.

Cycles draws, in the light of the game, as soon as a render slot is free. With --draft a picture takes seconds and needs
none, but has no shadows: for shapes. --yaws=-28,12,-80 turns people, --px 400 makes pictures of that height."""
import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, 'clips')]

import numpy as np  # noqa: E402
from PIL import Image, ImageDraw, ImageFont  # noqa: E402

import acts  # noqa: E402
import body  # noqa: E402
import props  # noqa: E402
from build import everybody  # noqa: E402
from look import INKS, Stage, slot  # noqa: E402
from person import Person, load, paint  # noqa: E402
from rot import ry  # noqa: E402
from sketch import Sketch  # noqa: E402
from strip import fit, person_floor, shape_at, strip  # noqa: E402

WIDEST = 1700           # pixels of a page
ABREAST = 8             # people in a row of the line-up
CARRIED = ('basket', 'bag', 'carton', 'packet', 'broom')


def waiting(person):
    """As somebody stands who has time: the first frame of their usual clip. And where the head is."""
    own = fit(person, acts.make(person.recipe.get('idle', 'idle_1')))
    head = person.build.pose(own.world[:1], own.pelvis[:1])[0][body.RIG['head']]
    return shape_at(person, own, 0)[0], person_floor(person), head


class Show:
    def __init__(self, people, ask):
        self.people, self.ask, self.pictures = people, ask, []
        self.file = os.path.splitext(ask.out)[0] + '.part.png'

    def stage(self, wide, high, px):
        """A picture that shows so many metres."""
        px = self.ask.px or px
        size = (round(px * wide / high), px)
        self.st = Sketch(size) if self.ask.draft else Stage(size, self.ask.samples, wall=-1.6)
        return self.st

    def yaws(self, usual):
        return [float(a) for a in self.ask.yaws.split(',')] if self.ask.yaws else usual

    def mouth(self, person):
        return self.ask.mouth or person.recipe.get('mouth', 'rest')

    def keep(self, *names, **how):
        """Takes the picture and writes under it whom it shows."""
        im = Image.open(self.st.shot(self.file, **how)).convert('RGB')
        os.remove(self.file)
        out = Image.new('RGB', (im.width, im.height + 20), INKED('milk'))
        out.paste(im)
        for i, name in enumerate(names):
            ImageDraw.Draw(out).text(((i + 0.5) * im.width / len(names), im.height + 10), name, INKED('ink'), ImageFont.load_default(12), 'mm')
        self.pictures.append(out)
        print(', '.join(names), flush=True)

    def page(self):
        w, h = max(i.width for i in self.pictures) + 6, max(i.height for i in self.pictures) + 6
        n = len(self.pictures)
        across = max(1, min(round((n * h / w) ** 0.5), WIDEST // w))
        out = Image.new('RGB', (across * w - 6, -(-n // across) * h - 6), INKED('milk'))
        for i, im in enumerate(self.pictures):
            out.paste(im, (i % across * w, i // across * h))
        out.save(self.ask.out)

    # --- what one can see ---------------------------------------------------------------------------------------

    def faces(self):
        yaws, step, high = self.yaws((-28, 12, -80)), 0.52, 0.66
        st = self.stage(step * len(yaws), high, 240)
        for p in self.people:
            st.clear()
            shape, floor, head = waiting(p)
            for i, y in enumerate(yaws):
                x, _, z = ry(y) @ [0, 0, head[2]]
                paint(st, shape, ((i - (len(yaws) - 1) / 2) * step - x, -floor, -z), self.mouth(p), y)
            middle = head[1] - floor + 0.085 * p.build.scale[body.RIG['head']][1]
            above = np.radians(self.ask.above)
            st.camera((0, middle + 0.02 + 4 * np.sin(above), 4 * np.cos(above)), (0, middle, 0), fov=2 * np.degrees(np.arctan(high / 8)))
            self.keep(p.recipe['name'])

    def figures(self):
        yaws, step, high = self.yaws((0, -40, -90, 180)), 0.90, 2.0
        st = self.stage(step * len(yaws), high, 300)
        for p in self.people:
            st.clear()
            shape, floor, _ = waiting(p)
            for i, y in enumerate(yaws):
                paint(st, shape, ((i - (len(yaws) - 1) / 2) * step, -floor, 0), self.mouth(p), y)
            st.camera((0, 1.2, 9), (0, 0.94, 0), ortho=step * len(yaws))
            self.keep(p.recipe['name'])

    def line(self):
        """230 pixels for two metres: what 8 m leave of somebody on a usual screen."""
        step, high = 0.85, 2.0
        for first in range(0, len(self.people), ABREAST):
            row = self.people[first:first + ABREAST]
            st = self.stage(step * len(row), high, 230)
            dark = Sketch(st.size if self.ask.draft else (round((self.ask.px or 230) * step * len(row) / high), self.ask.px or 230))
            for i, p in enumerate(row):
                shape, floor, _ = waiting(p)
                for s in {st, dark}:
                    paint(s, shape, ((i - (len(row) - 1) / 2) * step, -floor, 0), self.mouth(p), self.yaws((-12,))[0])
            for s, how in ((st, {}), (dark, dict(black=True))):
                s.camera((0, 1.2, 9), (0, 0.94, 0), ortho=step * len(row))
                self.st = s
                self.keep(*(p.recipe['name'] for p in row), **how)

    def strip(self):
        st = self.stage(8.8, 1.95, 220)
        for p in self.people:
            for words in self.ask.clips:
                what, yaw, things = (words.split(':') + ['', ''])[:3]
                name, _, frames = what.partition('@')
                clip = acts.make(name)
                n = clip.meta['frames']
                frames = [int(f) for f in frames.split(',')] if frames else [int(f) for f in np.linspace(0, n - 1, 9 if clip.loop else 8).round()[:8]]
                things = [x for x in things.split('+') if x]
                held = props.carried([x for x in things if x in CARRIED], counter=(0.95, 0.48 if 'carton' in things else 0.36) if 'counter' in things else None,
                                     shelf=0.44 if 'shelf' in things else None) if things else None
                strip(st, p, clip, frames, float(yaw or 90), held, self.mouth(p))
                self.keep(f'{p.recipe["name"]}: {name}')


def INKED(name):
    return tuple(int(INKS[name][i:i + 2], 16) for i in (0, 2, 4))


def main():
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument('what', choices=['faces', 'figures', 'line', 'strip'])
    ask.add_argument('out')
    ask.add_argument('who', help='recipes with commas between them, or: all')
    ask.add_argument('clips', nargs='*')
    ask.add_argument('--draft', action='store_true')
    ask.add_argument('--far', action='store_true', help='the light version, for whoever is more than 9 m away')
    ask.add_argument('--yaws')
    ask.add_argument('--mouth', help='one of the drawn mouths, see mouth.py')
    ask.add_argument('--lids', type=float, help='0 as they hang, 1 closed, whatever the clip says')
    ask.add_argument('--above', type=float, default=0, help='degrees from which one looks down on a face, 35 for a child')
    ask.add_argument('--px', type=int)
    ask.add_argument('--samples', type=int, default=16)
    a = ask.parse_args()
    people = [Person(load(name), a.far) for name in (everybody() if a.who == 'all' else a.who.split(','))]
    for p in people:
        p.lids = a.lids
    if not a.draft:
        slot()
    show = Show(people, a)
    getattr(show, a.what)()
    show.page()


if __name__ == '__main__':
    main()
