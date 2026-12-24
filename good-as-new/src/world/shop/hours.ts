/**
 * The light of an hour, and what the weather makes of it. The states themselves are in
 * `render/daylight.ts`; here stands only when they are.
 */
import { DAYLIGHT, mixDaylight } from '../render/daylight.ts';
import type { Daylight } from '../render/daylight.ts';
import type { Look } from '../../sim/index.ts';

/** The first two hours are gold and hardly change; the way to noon is slow, and so is the evening. */
const HOURS: readonly (readonly [hour: number, light: Daylight])[] = [
  [5.4, DAYLIGHT.lamp], [6.8, DAYLIGHT.morning], [8.4, DAYLIGHT.morning],
  [11.4, mixDaylight(DAYLIGHT.morning, DAYLIGHT.noon, 0.32)], [13, DAYLIGHT.noon], [15.2, DAYLIGHT.noon],
  [19, DAYLIGHT.evening], [21, DAYLIGHT.evening], [22.6, DAYLIGHT.lamp],
];

export interface Weather {
  readonly look: Look;
  /** 0 is nothing of it, 1 all there is. */
  readonly much: number;
}

/** From here on somebody has switched on the lamps. */
export const isDark = ({ inside }: Daylight): boolean => inside.fire.strength > 0.1 || inside.tubes.strength > 0.1;

function clear(hour: number): Daylight {
  const next = HOURS.findIndex(([at]) => at > hour);
  if (next <= 0) return DAYLIGHT.lamp;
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
