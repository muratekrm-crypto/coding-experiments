/** The little one has to know while working: hour and day, money, one note, what the hands carry. What does not change fades. */
import { useSignal, type ReadonlySignal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { formatMoney } from '../../shared/money';
import { Icon } from '../icons/icon';
import { florins } from '../money';
import { roll } from '../motion';
import { Key } from '../parts/key';
import { Meter } from '../parts/meter';
import { Paper } from '../paper/paper';
import { after } from '../timers';
import type { Hud } from '../ui';

const SECONDS = { clock: 6, money: 5, note: 14, carried: Infinity };

export interface HudTime {
  /** "14:20" */
  time: string;
  /** "Tuesday" */
  weekday: string;
  /** "Day 9, spring" */
  day: string;
  /** Another number wakes the plate: the hour struck, the shop opened. */
  news: number;
}

interface HudLayerProps {
  hud: Hud;
  time: ReadonlySignal<HudTime>;
  /** Another number with every other shop: its money is counted from nothing, or the difference would look like paid. */
  shop: ReadonlySignal<number>;
  woken: ReadonlySignal<number>;
  /** A page has the mouse and the keys, so nobody asks what the hands carry. */
  isAway: boolean;
}

export function HudLayer({ hud, time, shop, woken, isAway }: HudLayerProps) {
  return (
    <div class="layer layer-hud" hidden={!hud.shown.value} data-away={isAway || undefined}>
      <div class="hud-top">
        <Clock time={time} woken={woken} stays={hud.counted.value !== null} />
        <Money key={shop.value} cents={hud.counted.value ?? hud.money.value} woken={woken} stays={hud.counted.value !== null} />
      </div>
      <Note note={hud.note.value} woken={woken} />
      <CarriedThing thing={hud.carried.value} woken={woken} />
    </div>
  );
}

/** Shows its children for a while after every change of `because`, then lets them fade, unless it `stays`. */
function Fading({ because, seconds, woken, stays = false, class: name, children }: { because: unknown; seconds: number; woken: ReadonlySignal<number>; stays?: boolean; class: string; children: ComponentChildren }) {
  const quiet = useSignal(false);
  const wakes = woken.value;
  useEffect(() => {
    quiet.value = false;
    return stays ? undefined : after(seconds, () => (quiet.value = true));
  }, [because, seconds, wakes, quiet, stays]);
  return (
    <div class={`hud-part ${name}`} data-quiet={quiet.value || undefined}>
      {children}
    </div>
  );
}

function Clock({ time, woken, stays }: { time: ReadonlySignal<HudTime>; woken: ReadonlySignal<number>; stays: boolean }) {
  const { time: now, weekday, day, news } = time.value;
  return (
    <Fading because={news} seconds={SECONDS.clock} woken={woken} stays={stays} class="hud-clock">
      <Paper shape="plate" stock="navy">
        <span class="hud-hour t-price">{now}</span>
        <span class="hud-day" data-long={day.includes(',') || undefined}>
          <span class="t-strong">{weekday}</span>
          <span class="t-small t-soft">{day}</span>
        </span>
      </Paper>
    </Fading>
  );
}

function Money({ cents, woken, stays }: { cents: number | null; woken: ReadonlySignal<number>; stays: boolean }) {
  const before = useRef(cents);
  const wasCounting = useRef(stays);
  const number = useRef<HTMLSpanElement>(null);
  const change = useSignal(0);
  useEffect(() => {
    const [was, is] = [before.current, cents];
    const isOther = wasCounting.current !== stays;
    [before.current, wasCounting.current] = [cents, stays];
    // Back to the money of the morning, and later on to that of now: nothing was paid.
    if (isOther) return void (change.value = 0);
    if (was === null || is === null || was === is) return;
    change.value = is - was;
    roll(number.current, is > was);
    return after(2.2, () => (change.value = 0));
  }, [cents, change, stays]);
  if (cents === null) return null;
  return (
    <Fading because={cents} seconds={SECONDS.money} woken={woken} stays={stays} class="hud-money">
      <Paper shape="tag" stock="lamp" aria-label={`Money: ${florins(cents)}`}>
        <span ref={number} class="t-price">
          <span class="hud-florin">ƒ</span>
          {formatMoney(cents)}
        </span>
      </Paper>
      {change.value !== 0 && (
        <span key={change.value} class="hud-change t-strong t-numbers" data-way={change.value > 0 ? 'in' : 'out'}>
          <Paper>{florins(change.value, { sign: true })}</Paper>
        </span>
      )}
    </Fading>
  );
}

function Note({ note, woken }: { note: Hud['note']['value']; woken: ReadonlySignal<number> }) {
  if (!note) return null;
  const { by, text, key, done, of } = note;
  return (
    <Fading key={text} because={done} seconds={SECONDS.note} woken={woken} class="hud-note">
      {by === 'dot' ? (
        <Paper shape="notice" stock="butter">
          <p class="t-dot">{text}</p>
          {key && <Key code={key} />}
        </Paper>
      ) : (
        <Paper shape="card">
          <p class="hud-goal">
            <span class="t-strong">{text}</span>
            {of !== undefined && (
              <span class="t-title t-price">
                {done ?? 0}
                <span class="t-soft hud-of"> of {of}</span>
              </span>
            )}
          </p>
          {of !== undefined && <Meter label={`${done ?? 0} of ${of}`} value={(done ?? 0) / of} width={14} height={0.55} />}
        </Paper>
      )}
    </Fading>
  );
}

function CarriedThing({ thing, woken }: { thing: Hud['carried']['value']; woken: ReadonlySignal<number> }) {
  if (!thing) return null;
  return (
    <Fading key={thing.name} because={thing.detail} seconds={SECONDS.carried} woken={woken} class="hud-carried">
      <Paper shape="card">
        <Icon name={thing.icon} size={2} />
        <span>
          <span class="t-strong">{thing.name}</span>
          {thing.detail && <span class="t-soft t-numbers hud-detail">{thing.detail}</span>}
        </span>
      </Paper>
    </Fading>
  );
}
