/** An example of a page to set things on: the options that src/settings.ts knows. Task B10 makes the real one from it. */
import { useState } from 'preact/hooks';
import type { Settings, SettingValues } from '../../settings';
import { Page, Setting } from '../paper/page';
import { Button } from '../parts/button';
import { Choice, Toggle } from '../parts/choice';
import { KeyField } from '../parts/keyfield';
import { ScrollArea } from '../parts/scroll';
import { Slider } from '../parts/slider';
import { Tabs } from '../parts/tabs';
import type { ScreenView } from '../screens/stack';
import type { Ui } from '../ui';

const percent = (value: number) => `${Math.round(value * 100)} %`;

const ACTIONS: [id: string, name: string, code: string][] = [
  ['walk_ahead', 'Walk ahead', 'KeyW'],
  ['walk_back', 'Walk back', 'KeyS'],
  ['walk_left', 'Walk left', 'KeyA'],
  ['walk_right', 'Walk right', 'KeyD'],
  ['hurry', 'Hurry', 'ShiftLeft'],
  ['crouch', 'Crouch', 'KeyC'],
  ['use', 'Use, talk', 'KeyE'],
  ['put_down', 'Put down, throw', 'KeyQ'],
  ['glasses', 'Opera glasses', 'KeyV'],
  ['clipboard', 'Clipboard', 'Tab'],
  ['build', 'Build', 'KeyB'],
  ['take', 'Take, pour, scan', 'MouseLeft'],
];

type Part = 'reading' | 'sound' | 'hands';

export function SettingsPage({ ui, settings, close }: ScreenView & { ui: Ui; settings: Settings }) {
  const [part, setPart] = useState<Part>('reading');
  return (
    <Page title="Settings" leave="Back" onLeave={close}>
      <Tabs
        label="Parts of the settings"
        now={part}
        onChoose={(id: Part) => setPart(id)}
        tabs={[
          { id: 'reading', name: 'Picture and reading' },
          { id: 'sound', name: 'Sound' },
          { id: 'hands', name: 'Mouse and keys' },
        ]}
      />
      <ScrollArea key={part}>
        <div class="settings" data-first>
          {part === 'reading' && <Reading settings={settings} />}
          {part === 'sound' && <Sound settings={settings} />}
          {part === 'hands' && <Hands settings={settings} ui={ui} />}
        </div>
      </ScrollArea>
    </Page>
  );
}

/** A setting as state of a component. */
function useSetting<K extends keyof SettingValues>(settings: Settings, name: K): [SettingValues[K], (value: SettingValues[K]) => void] {
  const [value, setValue] = useState(settings.get(name));
  return [value, (next) => (settings.set(name, next), setValue(next))];
}

function Switch({ settings, name, label, about }: { settings: Settings; name: 'lessMotion' | 'headMovement' | 'toggleHolds' | 'colourSafe' | 'captions'; label: string; about?: string }) {
  const [on, setOn] = useSetting(settings, name);
  return (
    <Setting name={label} about={about}>
      <Toggle label={label} on={on} onChange={setOn} />
    </Setting>
  );
}

function Reading({ settings }: { settings: Settings }) {
  const [size, setSize] = useSetting(settings, 'textSize');
  const [view, setView] = useSetting(settings, 'fieldOfView');
  const [quality, setQuality] = useSetting(settings, 'quality');
  return (
    <>
      <Setting name="Text size" about="Everything on paper grows with it.">
        <Slider label="Text size" value={size} min={1} max={1.5} step={0.05} format={percent} onChange={setSize} />
      </Setting>
      <Setting name="Width of view" about="Wider shows more, and may help against dizziness.">
        <Slider label="Width of view" value={view} min={50} max={90} step={1} marks={8} format={(value) => `${value}°`} onChange={setView} />
      </Setting>
      <Setting name="Detail">
        <Choice
          label="Detail"
          now={quality}
          onChoose={setQuality}
          options={[{ id: 'auto', name: 'By itself' }, { id: 'low', name: 'Low' }, { id: 'medium', name: 'Medium' }, { id: 'high', name: 'High' }]}
        />
      </Setting>
      <Switch settings={settings} name="headMovement" label="Head movement" about="The view sways a little while walking." />
      <Switch settings={settings} name="lessMotion" label="Less motion on paper" about="Short fades instead of slides and stamps." />
      <Switch settings={settings} name="colourSafe" label="Marks for colour" about="Patterns wherever a colour means something." />
    </>
  );
}

const VOLUMES = [
  ['volume', 'Everything'],
  ['volumeMusic', 'Radio and music'],
  ['volumeEffects', 'Hands and goods'],
  ['volumeVoices', 'People'],
  ['volumeAmbience', 'Street and sea'],
] as const;

function Volume({ settings, name, label }: { settings: Settings; name: (typeof VOLUMES)[number][0]; label: string }) {
  const [value, setValue] = useSetting(settings, name);
  return (
    <Setting name={label}>
      <Slider label={label} value={value} min={0} max={1} step={0.05} format={percent} onChange={setValue} />
    </Setting>
  );
}

function Sound({ settings }: { settings: Settings }) {
  return (
    <>
      {VOLUMES.map(([name, label]) => (
        <Volume key={name} settings={settings} name={name} label={label} />
      ))}
      <Switch settings={settings} name="captions" label="Sounds in words" about="Says what one would hear, and from where." />
    </>
  );
}

function Hands({ settings, ui }: { settings: Settings; ui: Ui }) {
  const [speed, setSpeed] = useSetting(settings, 'mouseSpeed');
  const [keys, setKeys] = useSetting(settings, 'keys');
  const codeOf = (id: string, usual: string) => keys[id] ?? usual;
  const clashOf = (id: string, code: string) => {
    const other = ACTIONS.find(([otherId, , usual]) => otherId !== id && codeOf(otherId, usual) === code);
    return code && other ? `also: ${other[1]}` : null;
  };
  const putBack = async () => {
    const sure = await ui.ask({ title: 'Put all keys back?', text: 'They will be where they were on the first day.', yes: 'Put them back', no: 'Leave them' });
    if (!sure) return;
    setKeys({});
    ui.slip({ text: 'All keys are back in their places.', icon: 'wrench' });
  };
  return (
    <>
      <Setting name="Mouse speed">
        <Slider label="Mouse speed" value={speed} min={0.2} max={3} step={0.1} marks={14} format={(value) => value.toFixed(1)} onChange={setSpeed} />
      </Setting>
      <Switch settings={settings} name="toggleHolds" label="Press instead of hold" about="One press starts, another one ends." />
      <div class="settings-keys">
        {ACTIONS.map(([id, name, usual]) => (
          <Setting key={id} name={name}>
            <KeyField
              mouse
              action={name}
              code={codeOf(id, usual) || null}
              clash={clashOf(id, codeOf(id, usual))}
              onChange={(code) => setKeys({ ...keys, [id]: code ?? '' })}
            />
          </Setting>
        ))}
      </div>
      <p class="settings-end">
        <Button onPress={() => void putBack()} unless={Object.keys(keys).length === 0 && 'No key was moved'}>
          Put all keys back
        </Button>
      </p>
    </>
  );
}
