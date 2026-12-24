"""Number plates for every car on the street: the pressed sheet, and every letter and digit there is as a
piece of its own. `src/world/car/plate.ts` sets them, always with the same gap between any two, as a press does.
The small digits are for the tin plate under the bonnet, where every car has its own number as well.

    python assets-src/build.py plates
"""
from cars.keklik import bright
from engines.e1 import printed
from lib import *

PACK = 'plates'
LIMIT = 6_000
HIGH = 0.062
SMALL = 0.0065
# No Turkish plate has a Q, a W or an X, and none of the letters with dots, hooks and hats.
LETTERS = '0123456789ABCDEFGHIJKLMNOPRSTUVYZ'


def build(pack: Pack) -> None:
    pack.add('sheet', bright.plate_sheet(), allow=('?floating',))
    for letter in LETTERS:
        pack.add(f'letter_{letter}', bright.plate_letters(letter, HIGH), allow=('?floating',))
    for digit in LETTERS[:10]:
        pack.add(f'digit_{digit}', printed(digit, SMALL), allow=('?floating', '?size'))
