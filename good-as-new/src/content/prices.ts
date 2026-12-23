/**
 * What things cost in Demirkuyu. The street knows these numbers by heart: Nurten sells the parts, and
 * everybody has an uncle who once paid too much.
 *
 * `part` is what you pay for it: original, copy, and used from Rıza. `fit` is how much work it is to
 * change, `set` to clean it or set it right, which is small unless it says otherwise.
 */
import type { PartPrice, Prices } from '../sim/job/types.ts';

const price = (original: number, copy: number, used: number, fit: PartPrice['fit'], more: Partial<PartPrice> = {}): PartPrice =>
  ({ part: { original, copy, used }, fit, set: 'small', ...more });

/** If one of these gives up, somebody can get hurt. */
const danger = { danger: true };

export const prices: Prices = {
  labour: { small: 50, medium: 125, large: 400 },
  /** Mending something for now: twenty minutes and a bit of something. */
  mend: 40,
  /** "Nothing wrong with it." You did look. */
  look: 10,

  kinds: {
    // Electrics
    battery: price(90, 60, 25, 'small'),
    clamp: price(12, 6, 2, 'small'),
    strap: price(10, 5, 2, 'small'),
    alternator: price(140, 90, 40, 'medium'),
    starter: price(130, 85, 40, 'medium'),
    fuses: price(20, 10, 4, 'small'),
    horn: price(15, 8, 3, 'small'),
    lamp: price(25, 12, 6, 'small'),

    // Spark
    distributor: price(110, 70, 30, 'medium'),
    dist_cap: price(22, 10, 4, 'small'),
    rotor: price(9, 5, 2, 'small'),
    points: price(14, 7, 2, 'small'),
    coil: price(45, 25, 10, 'small'),
    lead: price(12, 6, 2, 'small'),
    plug: price(8, 4, 1, 'small'),

    // Fuel and air
    air_filter: price(15, 8, 2, 'small'),
    air_box: price(25, 15, 5, 'small'),
    carburettor: price(180, 110, 50, 'medium', { set: 'medium' }),
    cable: price(12, 7, 3, 'small'),
    fuel_pump: price(60, 35, 15, 'small', danger),
    fuel_filter: price(10, 5, 1, 'small'),
    fuel_hose: price(9, 5, 2, 'small', danger),
    vac_pipe: price(6, 3, 1, 'small'),
    intake: price(90, 60, 25, 'medium'),
    tank: price(150, 100, 45, 'medium', danger),

    // Engine
    block: price(900, 700, 300, 'large'),
    head: price(320, 240, 120, 'large'),
    cover: price(30, 20, 8, 'small'),
    gasket: price(18, 9, 2, 'medium'),
    tappet: price(15, 9, 4, 'medium', { set: 'medium' }),
    valve: price(28, 16, 8, 'large'),
    cap: price(8, 4, 1, 'small'),
    dipstick: price(5, 3, 1, 'small'),
    oil_filter: price(12, 6, 1, 'small'),
    sump: price(55, 35, 15, 'medium'),
    drain_plug: price(4, 2, 1, 'small'),
    mount: price(24, 13, 5, 'medium'),

    // Belt and water
    belt: price(25, 12, 5, 'small'),
    fan: price(28, 16, 6, 'small'),
    water_pump: price(75, 45, 20, 'medium'),
    radiator: price(160, 105, 45, 'medium'),
    rad_cap: price(12, 6, 2, 'small'),
    hose: price(18, 9, 3, 'small'),
    thermostat: price(16, 8, 3, 'small'),
    housing: price(20, 12, 5, 'small'),
    bottle: price(10, 6, 2, 'small'),

    // Exhaust
    manifold: price(85, 55, 25, 'medium'),
    shield: price(14, 8, 3, 'small'),
    pipe: price(35, 20, 8, 'small'),
    silencer: price(60, 35, 12, 'small'),
    hanger: price(5, 2, 1, 'small'),

    // Driveline
    clutch: price(120, 75, 30, 'large'),
    gearbox: price(420, 320, 150, 'large'),
    propshaft: price(140, 100, 45, 'medium'),
    joint: price(26, 14, 6, 'medium', danger),
    diff: price(300, 220, 100, 'large'),

    // Wheels, brakes, steering
    wheel: price(55, 35, 15, 'small', danger),
    trim: price(12, 6, 2, 'small'),
    disc: price(45, 28, 12, 'small', danger),
    drum: price(40, 25, 10, 'small', danger),
    pads: price(30, 14, 5, 'small', danger),
    shoes: price(28, 14, 5, 'medium', danger),
    caliper: price(85, 55, 25, 'medium', danger),
    cylinder: price(24, 13, 5, 'medium', danger),
    brake_hose: price(16, 8, 3, 'small', danger),
    brake_master: price(80, 50, 20, 'medium', danger),
    bearing: price(32, 17, 7, 'medium', danger),
    damper: price(48, 28, 12, 'medium'),
    spring: price(42, 28, 12, 'medium', danger),
    ball_joint: price(30, 16, 7, 'medium', danger),
    track_rod: price(28, 15, 6, 'medium', danger),

    // Body
    panel: price(110, 75, 30, 'medium'),
    door: price(130, 90, 35, 'medium'),
    seat: price(95, 60, 25, 'small'),
    mat: price(10, 5, 2, 'small'),
    plate: price(8, 5, 2, 'small'),
    wiper: price(7, 4, 1, 'small'),
    jack: price(25, 15, 6, 'small'),
  },
};
