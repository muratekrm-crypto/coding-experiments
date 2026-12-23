/** The title over the living shop, the page behind Escape, and how loud everything is. */
import type { ReadonlySignal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { startWords as words } from '../../data/text/start';
import type { SavedShop } from '../../save/library';
import type { Settings, SettingValues } from '../../settings';
import { weekdayOf } from '../../shared/calendar';
import { florins } from '../money';
import { Setting } from '../paper/page';
import { Paper } from '../paper/paper';
import { Button } from '../parts/button';
import { Toggle } from '../parts/choice';
import { Slider } from '../parts/slider';
import './start.css';

const DAYS = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const aboutShop = ({ newest: { day, money } }: SavedShop) => words.shop(`${DAYS[weekdayOf(day)]}, day ${day}`, florins(money));

export interface StartProps {
  shops: ReadonlySignal<readonly SavedShop[]>;
  onNew(): void;
  onGoOn(shop: string): void;
  onSound(): void;
}

export function Start({ shops, onNew, onGoOn, onSound }: StartProps) {
  const [isList, setList] = useState(false);
  const [latest, ...others] = shops.value.toSorted((a, b) => b.newest.at - a.newest.at);
  return (
    <div class="start">
      <h1 class="start-title">{words.title}</h1>
      <p class="start-under t-lead">{latest ? aboutShop(latest) : words.under}</p>
      <div class="start-row">
        {latest && (
          <Button look="main" hotkey="Enter" first onPress={() => onGoOn(latest.id)}>
            {words.goOn}
          </Button>
        )}
        <Button key={latest ? 'second' : 'only'} look={latest ? 'plain' : 'main'} hotkey={latest ? undefined : 'Enter'} first={!latest} onPress={onNew}>
          {words.fresh}
        </Button>
        {others.length > 0 && <Button onPress={() => setList(!isList)}>{words.others}</Button>}
        <Button onPress={onSound}>{words.sound}</Button>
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

type Loud = keyof typeof words.loud;
const LOUD = Object.keys(words.loud) as Loud[];
const percent = (value: number) => `${Math.round(value * 100)} %`;

export function Sound({ settings, close }: { settings: Settings; close(): void }) {
  const [now, setNow] = useState(() => Object.fromEntries(LOUD.map((name) => [name, settings.get(name)])) as Pick<SettingValues, Loud>);
  const [captions, setCaptions] = useState(settings.get('captions'));
  return (
    <Paper shape="slip" class="sound">
      <h2 class="t-title">{words.sound}</h2>
      {LOUD.map((name) => (
        <Setting key={name} name={words.loud[name]}>
          <Slider
            label={words.loud[name]} value={now[name]} min={0} max={1} step={0.05} format={percent}
            onChange={(value) => (settings.set(name, value), setNow({ ...now, [name]: value }))}
          />
        </Setting>
      ))}
      <Setting name={words.captions}>
        <Toggle label={words.captions} on={captions} onChange={(on) => (settings.set('captions', on), setCaptions(on))} />
      </Setting>
      <div class="sound-end">
        <Button look="main" hotkey="Enter" first onPress={close}>
          {words.done}
        </Button>
      </div>
    </Paper>
  );
}

/** Escape in the shop. */
export function Menu({ close, onSound, onLeave }: { close(): void; onSound(): void; onLeave(): void }) {
  return (
    <Paper shape="slip" class="menu">
      <h2 class="t-title">{words.menu}</h2>
      <Button look="main" hotkey="Enter" first onPress={close}>
        {words.back}
      </Button>
      <Button onPress={onSound}>{words.sound}</Button>
      <Button onPress={onLeave}>{words.leave}</Button>
    </Paper>
  );
}
