/**
 * The light of an hour, and what the weather makes of it. The states themselves are in
 * `render/daylight.ts`; here stands only when they are.
 */
import { DAYLIGHT, mixDaylight } from '../render/daylight.ts';
import type { Daylight } from '../render/daylight.ts';
import type { Look } from '../../sim/index.ts';

/** In the state `lamp` somebody works by a hand lamp and has everything else switched off. A night in which the lamps burn is this. */
const { tubes, fire } = DAYLIGHT.evening.inside;
const NIGHT: Daylight = {
  ...DAYLIGHT.lamp, inside: { ...DAYLIGHT.lamp.inside, tubes, fire }, exposure: { ...DAYLIGHT.lamp.exposure, inside: DAYLIGHT.evening.exposure.inside },
};

/** The first two hours are gold and hardly change, and the way to noon is slow. Then the sun goes behind our own roofs. */
const HOURS: readonly (readonly [hour: number, light: Daylight])[] = [
  [5.4, NIGHT], [6.8, DAYLIGHT.morning], [8.4, DAYLIGHT.morning],
  [11.4, mixDaylight(DAYLIGHT.morning, DAYLIGHT.noon, 0.32)], [13, DAYLIGHT.noon], [14.4, DAYLIGHT.noon],
  [16.6, DAYLIGHT.afternoon], [17.3, DAYLIGHT.afternoon], [19, DAYLIGHT.evening], [21, DAYLIGHT.evening], [22.6, NIGHT],
];

export interface Weather {
  readonly look: Look;
  /** 0 is nothing of it, 1 all there is. */
  readonly much: number;
}

/** So little comes in by the door and the roof that somebody has switched on the lamps. */
export const isDark = ({ inside: { door, bounce } }: Daylight): boolean => door.strength + bounce.strength / 2 < 7;

function clear(hour: number): Daylight {
  const next = HOURS.findIndex(([at]) => at > hour);
  if (next <= 0) return NIGHT;
  const [from, a] = HOURS[next - 1]!;
  const [to, b] = HOURS[next]!;
  return a === b ? a : mixDaylight(a, b, (hour - from) / (to - from));
}

export function lightAt(minute: number, { look, much }: Weather = { look: 'sun', much: 0 }): Daylight {
  const hour = (minute / 60) % 24;
  const light = clear(hour);
  if (look === 'sun' || much <= 0) return light;
  // No cloud makes a night any lighter.
  const day = Math.min(1, Math.max(0, Math.min((hour - 5.6) / 1.4, (20 - hour) / 3)));
  const under = mixDaylight(light, DAYLIGHT[look === 'grey' ? 'rain' : look], much * day);
  return { ...under, wet: look === 'grey' ? 0 : Math.max(under.wet, look === 'rain' ? much : 0) };
}
