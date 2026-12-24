/** All keys that do something in this build, in groups as one needs them. A new one is pressed; if it is taken, the two can be swapped. */
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { settingsWords } from '../../data/text/settings';
import { ACTIONS, actionsNow, rebind, whoHas, type ActionId, type KeyGroup } from '../../game/input/actions';
import type { Settings } from '../../settings';
import { keyName } from '../keys';
import { Button } from '../parts/button';
import { Key } from '../parts/key';
import { KeyField } from '../parts/keyfield';
import { useSetting, type Back } from './settings.use';

const words = settingsWords.keys;
const GROUPS = Object.keys(words.groups) as KeyGroup[];
const isMoney = (id: ActionId) => id.startsWith('money_');

/** A key somebody has chosen that does something else already. */
interface Clash {
  action: ActionId;
  code: string;
  other: ActionId;
}

export function Keys({ settings, back }: { settings: Settings; back: Back }) {
  const [chosen, setChosen] = useSetting(settings, 'keys');
  const [isFlipped] = useSetting(settings, 'invertWheel');
  const [clash, setClash] = useState<Clash | null>(null);
  const codeOf = (action: ActionId) => chosen[action] ?? ACTIONS[action].key;
  const leave = () => {
    back.step = null;
    setClash(null);
  };
  const choose = (action: ActionId, code: string) => {
    if (code === codeOf(action)) return leave();
    const other = code ? whoHas(code, action, chosen) : null;
    if (!other) {
      setChosen(rebind(chosen, action, code));
      return leave();
    }
    back.step = () => setClash(null);
    setClash({ action, code, other });
  };
  /** Which way the wheel does the same. */
  const wayOf = (id: ActionId) => (id !== 'more' && id !== 'less' ? null : (id === 'more') !== isFlipped ? 'up' : 'down');
  const line = (id: ActionId) => {
    const way = wayOf(id);
    return (
      <Line key={id} name={ACTIONS[id].name} isAsking={clash?.action === id} isWide={way !== null}>
        {way && <span class="keys-wheel t-soft"><Key code="MouseWheel" /> {words.wheel[way]}</span>}
        <KeyField mouse action={ACTIONS[id].name} code={codeOf(id) || null} onChange={(code) => choose(id, code ?? '')} />
        {clash?.action === id && (
          <Swap
            clash={clash} hasOwn={codeOf(id) !== ''} onLeave={leave}
            onSwap={() => {
              setChosen(rebind(chosen, id, clash.code, clash.other));
              leave();
            }}
          />
        )}
      </Line>
    );
  };
  return (
    <>
      <p class="keys-how">{words.how} <span class="t-soft">{words.none}</span></p>
      {GROUPS.map((group) => {
        const ids = actionsNow.filter((id) => ACTIONS[id].group === group);
        return (
          <section key={group} class="keys-group">
            <h2 class="t-lead t-strong">{words.groups[group]}</h2>
            <div class="keys-lines">
              {ids.filter((id) => !isMoney(id)).map(line)}
              {group === 'out' && <Line name={words.menu}><Key code="Escape" /></Line>}
            </div>
            {group === 'till' && (
              <>
                <p class="keys-how t-soft">{words.money}</p>
                <div class="keys-lines">{ids.filter(isMoney).map(line)}</div>
              </>
            )}
          </section>
        );
      })}
    </>
  );
}

/** The focus goes to the question and comes back to the key. */
function Line({ name, isAsking = false, isWide = false, children }: { name: string; isAsking?: boolean; isWide?: boolean; children: ComponentChildren }) {
  const element = useRef<HTMLDivElement>(null);
  const was = useRef(isAsking);
  useLayoutEffect(() => {
    if (was.current && !isAsking) element.current?.querySelector<HTMLElement>('.key-field')?.focus();
    was.current = isAsking;
  }, [isAsking]);
  return (
    <div ref={element} class="keys-line" data-wide={isAsking || isWide || undefined}>
      <span class="setting-name">{name}</span>
      {children}
    </div>
  );
}

function Swap({ clash: { code, other }, hasOwn, onSwap, onLeave }: { clash: Clash; hasOwn: boolean; onSwap(): void; onLeave(): void }) {
  const element = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    element.current?.querySelector('button')?.focus();
    element.current?.scrollIntoView({ block: 'nearest' });
  }, [code]);
  return (
    <div ref={element} class="keys-swap" role="alert">
      <p class="t-strong">{words.taken(keyName(code), ACTIONS[other].name)}</p>
      <div>
        <Button onPress={onSwap}>{hasOwn ? words.swap : words.take}</Button>
        <Button look="quiet" onPress={onLeave}>{words.leave}</Button>
      </div>
    </div>
  );
}
