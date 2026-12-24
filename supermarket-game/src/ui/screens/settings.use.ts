/** What the parts of the page with the settings share. */
import { useEffect, useState } from 'preact/hooks';
import type { Settings, SettingValues } from '../../settings';

/** One step back inside of the page, if there is one: what Escape does first. */
export interface Back {
  step: (() => void) | null;
}

/** A setting as state of a component, whoever changes it. */
export function useSetting<K extends keyof SettingValues>(settings: Settings, name: K): [SettingValues[K], (value: SettingValues[K]) => void] {
  const [value, setValue] = useState(() => settings.get(name));
  useEffect(() => settings.watch(name, (next) => setValue(() => next)), [settings, name]);
  return [value, (next) => settings.set(name, next)];
}
