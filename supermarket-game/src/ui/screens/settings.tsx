/**
 * Settings: one sheet beside the shop, which stays in sight so that one sees what one does. Everything acts at once and
 * is kept. Whoever adds a line here adds what it does to tests/ui/settings.effects.test.mjs: nothing stands on this page
 * that has no effect.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { settingsWords as words } from '../../data/text/settings';
import { DEFAULT_SETTINGS, type Settings, type SettingValues } from '../../settings';
import { Setting } from '../paper/page';
import { Paper } from '../paper/paper';
import { Button } from '../parts/button';
import { Choice, Toggle } from '../parts/choice';
import { ScrollArea } from '../parts/scroll';
import { Slider } from '../parts/slider';
import { Tabs } from '../parts/tabs';
import { after } from '../timers';
import { Keys } from './keys';
import './settings.css';
import { PARTS, type Part } from './settings.parts';
import { createTrial, type Some, type Trial, type VolumeName } from './settings.trial';
import { useSetting, type Back } from './settings.use';
import type { Screen } from './stack';

type Name = keyof SettingValues;

const partIds = Object.keys(PARTS) as Part[];

export interface SettingsOptions {
  part?: Part;
  /** The shop goes on beside it: at the title nobody is in a hurry. */
  goesOn?: boolean;
}

export function settingsScreen(ctx: Some, { part = 'picture', goesOn = false }: SettingsOptions = {}): Screen {
  const trial = createTrial(ctx, !goesOn);
  const back: Back = { step: null };
  return {
    id: 'settings', title: words.title, kind: 'hand', section: 'shop', walks: false, pauses: !goesOn,
    onClose: () => trial.open(null),
    onEscape() {
      const { step } = back;
      back.step = null;
      step?.();
      return step !== null;
    },
    view: ({ close }) => <SettingsPage ctx={ctx} trial={trial} first={part} back={back} close={close} />,
  };
}

interface PageProps {
  ctx: Some;
  trial: Trial;
  first: Part;
  back: Back;
  close(): void;
}

function SettingsPage({ ctx: { settings }, trial, first, back, close }: PageProps) {
  const [part, setPart] = useState(first);
  useEffect(() => trial.open(part), [part]);
  return (
    <>
      <Shop trial={trial} />
      <Paper class="settings-sheet">
        <header class="page-head">
          <h1 class="t-head">{words.title}</h1>
          <Button hotkey="Escape" onPress={close}>
            {words.back}
          </Button>
        </header>
        <div data-first>
          <Tabs label={words.label} now={part} onChoose={(id: Part) => setPart(id)} tabs={partIds.map((id) => ({ id, name: words.parts[id] }))} />
        </div>
        <ScrollArea key={part}>
          <div class={`settings settings-${part}`}>
            {part === 'picture' && <Picture settings={settings} trial={trial} />}
            {part === 'sound' && <Sound settings={settings} trial={trial} />}
            {part === 'mouse' && <Mouse settings={settings} />}
            {part === 'keys' && <Keys settings={settings} back={back} />}
            {part === 'comfort' && <Comfort settings={settings} trial={trial} />}
          </div>
        </ScrollArea>
        <Reset key={part} settings={settings} names={PARTS[part]} />
      </Paper>
    </>
  );
}

/** What the sheet leaves free of the shop. It can be pulled around, at the speed the mouse has. */
function Shop({ trial }: { trial: Trial }) {
  return (
    <div
      class="settings-shop"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        trial.hold(true);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) trial.turn(event.movementX, event.movementY);
      }}
      onContextMenu={(event) => event.preventDefault()}
    />
  );
}

/** How it was, for one part. Whoever did not mean it gets back what they had. */
function Reset({ settings, names }: { settings: Settings; names: readonly Name[] }) {
  const [, setChanges] = useState(0);
  const [mine, setMine] = useState<(() => void)[] | null>(null);
  /** Everything that is set by the button itself. */
  const isOurs = useRef(false);
  useEffect(() => {
    const ends = names.map((name) => settings.watch(name, () => {
      setChanges((count) => count + 1);
      if (!isOurs.current) setMine(null);
    }));
    return () => ends.forEach((end) => end());
  }, []);
  const put = (change: () => void) => {
    isOurs.current = true;
    change();
    isOurs.current = false;
  };
  const keep = <K extends Name>(name: K) => {
    const value = settings.get(name);
    return () => settings.set(name, value);
  };
  const isUsual = names.every((name) => JSON.stringify(settings.get(name)) === JSON.stringify(DEFAULT_SETTINGS[name]));
  return (
    <footer class="settings-end">
      {mine ? (
        <Button key="undo" look="quiet" first onPress={() => (put(() => mine.forEach((back) => back())), setMine(null))}>
          {words.undo}
        </Button>
      ) : (
        <Button
          key="reset" look="quiet" unless={isUsual && words.unchanged}
          onPress={() => {
            const before = names.map(keep);
            put(() => names.forEach((name) => settings.set(name, DEFAULT_SETTINGS[name])));
            setMine(before);
          }}
        >
          {words.reset}
        </Button>
      )}
    </footer>
  );
}

const percent = (value: number) => `${Math.round(value * 100)} %`;

interface LineProps<K extends Name> {
  settings: Settings;
  name: K;
  says: { readonly name: string; readonly about?: string };
}

type OnOff = { [K in Name]: SettingValues[K] extends boolean ? K : never }[Name];

function Switch({ settings, name, says, unless, onChange }: LineProps<OnOff> & { unless?: string | false; onChange?(on: boolean): void }) {
  const [on, setOn] = useSetting(settings, name);
  return (
    <Setting name={says.name} about={says.about}>
      <Toggle label={says.name} on={on && !unless} unless={unless} onChange={(next) => (setOn(next), onChange?.(next))} />
    </Setting>
  );
}

type Amount = { [K in Name]: SettingValues[K] extends number ? K : never }[Name];
/** Seconds without a step of the wheel or a key after which a slider counts as let go. */
const LET_GO = 0.35;

interface MeasureProps extends LineProps<Amount> {
  min: number;
  max: number;
  step: number;
  marks?: number;
  format?(value: number): string;
  onLetGo?(): void;
  /** It counts only when the slider is let go: the slider itself would run away from under the pointer. */
  waits?: boolean;
}

function Measure({ settings, name, says, format = percent, onLetGo, waits = false, ...ruler }: MeasureProps) {
  const [value, setValue] = useSetting(settings, name);
  const [pulled, setPulled] = useState<number | null>(null);
  const hand = useRef<{ isDown: boolean; hasMoved: boolean; stop?: () => void }>({ isDown: false, hasMoved: false });
  const { current: now } = hand;
  useEffect(() => () => now.stop?.(), []);
  const letGo = () => {
    now.isDown = false;
    if (!now.hasMoved) return;
    now.hasMoved = false;
    if (pulled !== null) setValue(pulled);
    setPulled(null);
    onLetGo?.();
  };
  return (
    <Setting name={says.name} about={says.about}>
      <div class="settings-ruler" onPointerDown={() => void (now.isDown = true)} onPointerUp={letGo} onLostPointerCapture={letGo}>
        <Slider
          label={says.name} value={pulled ?? value} format={format} {...ruler}
          onChange={(next) => {
            if (waits && now.isDown) setPulled(next);
            else setValue(next);
            now.hasMoved = true;
            now.stop?.();
            if (!now.isDown) now.stop = after(LET_GO, letGo);
          }}
        />
      </div>
    </Setting>
  );
}

/* ---------------------------------------------------------------- the parts */

interface PartProps {
  settings: Settings;
  trial: Trial;
}

const optionsOf = <Id extends string>(by: Readonly<Record<Id, string>>) => (Object.entries(by) as [Id, string][]).map(([id, name]) => ({ id, name }));

function Picture({ settings, trial }: PartProps) {
  const { picture } = words;
  const [quality, setQuality] = useSetting(settings, 'quality');
  const [isCalm] = useSetting(settings, 'lessMotion');
  const level = useLevel(trial);
  return (
    <>
      <Measure settings={settings} name="fieldOfView" says={picture.fieldOfView} min={50} max={90} step={1} marks={8} format={(value) => `${value}°`} />
      <Setting name={picture.quality.name} about={quality === 'auto' && level ? picture.quality.found[level] : picture.quality.about}>
        <Choice label={picture.quality.name} now={quality} onChoose={setQuality} options={optionsOf(picture.quality.by)} />
      </Setting>
      <Switch settings={settings} name="headMovement" says={picture.headMovement} unless={isCalm && picture.headMovement.unless} />
      {document.fullscreenEnabled && <FullScreen />}
    </>
  );
}

/** What the picture is drawn with just now: by itself, that can change while one looks. */
function useLevel(trial: Trial): Trial['level'] {
  const [level, setLevel] = useState(trial.level);
  useEffect(() => {
    let stop = () => {};
    const look = () => {
      setLevel(trial.level);
      stop = after(0.5, look);
    };
    look();
    return () => stop();
  }, []);
  return level;
}

/** Not kept: no page may begin with it. */
function FullScreen() {
  const [on, setOn] = useState(document.fullscreenElement !== null);
  useEffect(() => {
    const changed = () => setOn(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);
  const { name, about } = words.picture.fullScreen;
  const change = (wanted: boolean) => (wanted ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => undefined);
  return (
    <Setting name={name} about={about}>
      <Toggle label={name} on={on} onChange={(wanted) => void change(wanted)} />
    </Setting>
  );
}

function Sound({ settings, trial }: PartProps) {
  return PARTS.sound.map((name: VolumeName) => <Measure key={name} settings={settings} name={name} says={words.sound[name]} min={0} max={1} step={0.05} onLetGo={() => trial.letGo(name)} />);
}

function Mouse({ settings }: { settings: Settings }) {
  const { mouse } = words;
  return (
    <>
      <Measure settings={settings} name="mouseSpeed" says={mouse.mouseSpeed} min={0.2} max={3} step={0.1} marks={14} format={(value) => value.toFixed(1)} />
      <Switch settings={settings} name="invertLook" says={mouse.invertLook} />
      <Switch settings={settings} name="invertWheel" says={mouse.invertWheel} />
      <Switch settings={settings} name="toggleHolds" says={mouse.toggleHolds} />
      <Switch settings={settings} name="freeCursor" says={mouse.freeCursor} />
    </>
  );
}

function Comfort({ settings, trial }: PartProps) {
  const { comfort } = words;
  const [skin, setSkin] = useSetting(settings, 'skin');
  const [build, setBuild] = useSetting(settings, 'build');
  const [skins, builds] = useMemo(() => [optionsOf(comfort.skin.by), optionsOf(comfort.build.by)] as const, []);
  return (
    <>
      <Measure settings={settings} name="textSize" says={comfort.textSize} min={1} max={1.5} step={0.05} waits />
      <Switch settings={settings} name="captions" says={comfort.captions} onChange={(on) => on && trial.showWords()} />
      <Switch settings={settings} name="lessMotion" says={comfort.lessMotion} />
      <Setting name={comfort.skin.name} about={trial.level ? comfort.skin.about : undefined}>
        <Choice label={comfort.skin.name} now={skin} onChoose={setSkin} options={skins} />
      </Setting>
      <Setting name={comfort.build.name}>
        <Choice label={comfort.build.name} now={build} onChoose={setBuild} options={builds} />
      </Setting>
    </>
  );
}

