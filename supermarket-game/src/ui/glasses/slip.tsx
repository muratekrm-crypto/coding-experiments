/** What is written down through the glasses: about a slot one points at, and about somebody whose eyes one has borrowed. */
import type { Counts, SlotSlip } from '../../game/glasses/report';
import { Icon } from '../icons/icon';
import { Paper } from '../paper/paper';

const ROWS: [keyof Counts, string][] = [['seen', 'Seen'], ['taken', 'Picked up'], ['sold', 'Bought']];

/** How it goes, large; why; and what to do about it. Below the line where a ticket is torn, the numbers for whoever wants to know more. */
export function SeenSlip({ slip: { name, title, why, remedy, better, today, yesterday, isWell, isToday } }: { slip: SlotSlip }) {
  return (
    <Paper shape="ticket" class="seen-slip">
      <p class="t-strong t-soft">{name}</p>
      <p class="t-title seen-title" data-well={isWell || undefined}>{title}</p>
      {why && <p class="t-lead t-strong seen-why">{why}</p>}
      {remedy && (
        <p class="seen-remedy" data-way={better === null ? undefined : remedy.endsWith('higher') ? 'up' : 'down'}>
          <Icon name="arrow" size={1.15} />
          <span class="only-heard">What would help most: </span>
          <span class="t-lead t-strong">{remedy}</span>
        </p>
      )}
      <hr class="seen-tear" />
      <table class="seen-counts t-numbers">
        <thead>
          <tr>
            <td />
            <th scope="col">{isToday ? 'Today' : 'Yesterday'}</th>
            {yesterday && <th scope="col" class="t-soft">{isToday ? 'Yesterday' : 'Before'}</th>}
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([key, label]) => (
            <tr key={key}>
              <th scope="row">{label}</th>
              <td class="t-price seen-count">{today[key]}</td>
              {yesterday && <td class="t-soft">{yesterday[key]}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </Paper>
  );
}

export const FreeSlip = () => (
  <Paper shape="ticket" class="seen-slip">
    <p class="t-strong">Nothing stands here</p>
  </Paper>
);

export interface Wanted {
  name: string;
  state: 'open' | 'got' | 'missed';
}

/** The list in the pocket of whoever one has become. */
export function ListSlip({ who, list }: { who: string; list: readonly Wanted[] }) {
  return (
    <Paper shape="slip" class="borrowed-list">
      <p class="t-title">{who}</p>
      <ul>
        {list.map(({ name, state }) => (
          <li key={name} data-state={state}>
            <span class="borrowed-box">{state === 'got' && <Icon name="tick" size={0.95} />}{state === 'missed' && <Icon name="cross" size={0.8} />}</span>
            {name}
            {state !== 'open' && <span class="only-heard">{state === 'got' ? ' (found)' : ' (not found)'}</span>}
          </li>
        ))}
      </ul>
    </Paper>
  );
}
