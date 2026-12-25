/** The title over the living shop, and the page behind Escape. */
import type { ReadonlySignal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { startWords as words } from '../../data/text/start';
import type { ActionId } from '../../game/input/actions';
import type { SavedShop } from '../../save/library';
import { weekdayOf } from '../../shared/calendar';
import { Icon } from '../icons/icon';
import { florins } from '../money';
import { Paper } from '../paper/paper';
import { Button } from '../parts/button';
import { Key } from '../parts/key';
import { after } from '../timers';
import { canFill, useFullScreen } from './fullscreen';
import './start.css';

const DAYS = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const aboutShop = ({ newest: { day, money } }: SavedShop) => words.shop(`${DAYS[weekdayOf(day)]}, day ${day}`, florins(money));

/** Seconds until one is told that somebody is looking. */
const LOOKS = 0.5;

export interface StartProps {
  shops: ReadonlySignal<readonly SavedShop[]>;
  /** Whether it is known by now which shops there are. Until then nobody is offered a new one in place of their own. */
  isKnown: ReadonlySignal<boolean>;
  onNew(): void;
  onGoOn(shop: string): void;
  onSettings(): void;
}

/** Pixels: in less than that one would rather have the whole screen, and is told so first. */
const SMALL = { width: 900, height: 560 };

function useSmall(): boolean {
  const look = () => window.innerWidth < SMALL.width || window.innerHeight < SMALL.height;
  const [isSmall, setSmall] = useState(look);
  useEffect(() => {
    const changed = () => setSmall(look());
    window.addEventListener('resize', changed);
    return () => window.removeEventListener('resize', changed);
  }, []);
  return isSmall;
}

export function Start({ shops, isKnown, onNew, onGoOn, onSettings }: StartProps) {
  const [isList, setList] = useState(false);
  const [takesLong, setLong] = useState(false);
  const [isFull, fill] = useFullScreen();
  const isSmall = useSmall();
  useEffect(() => after(LOOKS, () => setLong(true)), []);
  if (!isKnown.value) {
    return (
      <div class="start">
        <h1 class="start-title">{words.title}</h1>
        <p class="start-under t-lead">{takesLong && <span class="start-comes">{words.looking}</span>}</p>
        <div class="start-row" />
      </div>
    );
  }
  const fullScreen = canFill() && !isFull && <Button key="full" onPress={() => fill(true)}>{words.fullScreen}</Button>;
  const [latest, ...others] = shops.value.toSorted((a, b) => b.newest.at - a.newest.at);
  return (
    <div class="start">
      <h1 class="start-title">{words.title}</h1>
      <p key="known" class="start-under start-comes t-lead">{latest ? aboutShop(latest) : words.under}</p>
      <div key="row" class="start-row start-comes">
        {latest && (
          <Button look="main" hotkey="Enter" first onPress={() => onGoOn(latest.id)}>
            {words.goOn}
          </Button>
        )}
        {latest && isSmall && fullScreen}
        <Button key={latest ? 'second' : 'only'} look={latest ? 'plain' : 'main'} hotkey={latest ? undefined : 'Enter'} first={!latest} onPress={onNew}>
          {words.fresh}
        </Button>
        {!latest && isSmall && fullScreen}
        {others.length > 0 && <Button onPress={() => setList(!isList)}>{words.others}</Button>}
        <Button onPress={onSettings}>{words.settings}</Button>
        {!isSmall && fullScreen}
      </div>
      {isList && (
        <ul class="start-list">
          {others.map((shop) => (
            <li key={shop.id}>
              <Button onPress={() => onGoOn(shop.id)}>{aboutShop(shop)}</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Escape */

const FORGOTTEN = ['clipboard', 'crouch', 'hurry', 'put_down', 'cursor'] as const;

export interface MenuProps {
  /** The key for it now; '' if it has none. */
  codeOf(action: ActionId): string;
  /** Why the glasses cannot be tried now. */
  busy: string | null;
  close(): void;
  onSettings(): void;
  onKeys(): void;
  onLeave(): void;
  /** Goes back and lifts them. */
  onGlasses(): void;
}

/** Escape in the shop: three ways to go on, and beside them the keys nobody finds alone. */
export function Menu({ codeOf, busy, close, onSettings, onKeys, onLeave, onGlasses }: MenuProps) {
  const { keys } = words;
  const code = codeOf('glasses');
  return (
    <Paper shape="slip" class="menu">
      <div class="menu-ways">
        <h2 class="t-title">{words.menu}</h2>
        <Button look="main" hotkey="Enter" first onPress={close}>
          {words.back}
        </Button>
        <Button onPress={onSettings}>{words.settings}</Button>
        <Button onPress={onLeave}>{words.leave}</Button>
      </div>
      <div class="menu-keys">
        <div class="menu-glasses">
          <Icon name="glasses" size={4.5} accent="lamp" />
          <h3 class="t-title">{keys.glasses.name}</h3>
          <Button class="menu-try" hotkey={code || undefined} unless={busy} onPress={onGlasses}>
            {keys.glasses.press}
          </Button>
          <p class="t-lead">{keys.glasses.about}</p>
          <p class="t-soft">{keys.glasses.how}</p>
        </div>
        <dl class="menu-list">
          {FORGOTTEN.filter((id) => codeOf(id)).map((id) => (
            <div key={id}>
              <dt><Key code={codeOf(id)} /></dt>
              <dd><b>{keys[id].name}</b> <span class="t-soft">{keys[id].about}</span></dd>
            </div>
          ))}
        </dl>
        <Button look="quiet" onPress={onKeys}>{keys.all}</Button>
      </div>
    </Paper>
  );
}
