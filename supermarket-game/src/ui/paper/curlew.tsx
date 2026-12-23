/** The screen of the store computer: a card index with a coloured divider for each section, and the sheet of the one that is open. */
import type { ComponentChildren } from 'preact';
import { Button } from '../parts/button';
import { Tabs, type Tab } from '../parts/tabs';
import { Paper } from './paper';
import type { Section } from '../tokens';

export interface CurlewProps<Id extends string> {
  tabs: readonly (Tab<Id> & { section: Section })[];
  now: Id;
  onChoose(id: Id): void;
  onLeave(): void;
  /** What the machine has to say, in its own type: "TUE 1 APR · 7 CARTONS UNDERWAY". */
  status?: ComponentChildren;
  /** Small print in the margin, between the holes of the binder: whose form this is. */
  imprint: string;
  children: ComponentChildren;
}

export function Curlew<Id extends string>({ tabs, now, onChoose, onLeave, status, imprint, children }: CurlewProps<Id>) {
  const section = tabs.find(({ id }) => id === now)?.section ?? 'shop';
  return (
    <div class="curlew" data-section={section}>
      <Tabs look="dividers" label="Sections of the Curlew" tabs={tabs} now={now} onChoose={onChoose} />
      <div class="curlew-folder">
        <Paper class="curlew-sheet">
          <p class="curlew-imprint t-small">{imprint}</p>
          {children}
        </Paper>
      </div>
      <div class="curlew-foot t-machine">
        <span class="curlew-name">
          <Bird />
          Curlew
        </span>
        <span class="curlew-status">{status}</span>
        <Button look="quiet" hotkey="Escape" onPress={onLeave}>
          Leave
        </Button>
      </div>
    </div>
  );
}

/** The maker's mark: a wader with its long bill in the mud. */
function Bird() {
  return (
    <svg class="curlew-bird" viewBox="0 0 38 24" aria-hidden="true">
      <path d="M1 20C3.5 11.5 7.2 7 12 6.200c2.600-2.500 6.700-1.500 7.500 1.800 4.500.2 9.500 2 17.500 7.500-6 .8-10.500 2.300-15 1.900-2.800-.2-5.300-1.600-6.800-4.100-.9-1.500-1.100-3-1-4.300C9.500 9.800 5.200 12.500 1 20Z" />
      <path d="M21.5 16.5h1.400V22h3v1.300h-4.400ZM25.700 16.300h1.400V22h3v1.300h-4.400Z" />
    </svg>
  );
}
