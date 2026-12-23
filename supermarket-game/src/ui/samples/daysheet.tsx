/** An example of something the till prints: the day sheet, line by line, then torn off. Task B10 makes the real one from it. */
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { plural } from '../../shared/text';
import { florins, Sum } from '../money';
import { Paper, Receipt, Rule } from '../paper/paper';
import { tearOff } from '../motion';
import { usePrinter } from '../paper/printer';
import { Button } from '../parts/button';
import { Stamp } from '../parts/stamp';
import type { ScreenView } from '../screens/stack';

function Entry({ name, children, strong }: { name: string; children: ComponentChildren; strong?: boolean }) {
  return (
    <p class={`sheet-entry ${strong ? 't-strong' : ''}`}>
      <span>{name}</span>
      <span>{children}</span>
    </p>
  );
}

/** What moved, what it did: yesterday, today. */
function Change({ what, how, looks, sold }: { what: string; how: string; looks: [number, number]; sold: [number, number] }) {
  return (
    <div class="sheet-change">
      <p>
        <span class="t-strong">{what}</span> {how}
      </p>
      <p class="sheet-numbers">
        <span>looks</span>
        <span>{looks[0]}</span>
        <span class="t-strong">{looks[1]}</span>
        <span>sold</span>
        <span>{sold[0]}</span>
        <span class="t-strong">{sold[1]}</span>
      </p>
    </div>
  );
}

const LINES: ComponentChildren[] = [
  <p class="sheet-place">
    <span class="t-title">Quill&rsquo;s Corner Shop</span>
    <br />
    12 Lantern Street, Ternsea
  </p>,
  <Entry name="Tue 9 Spring">19:04</Entry>,
  <Rule weight="line" />,
  <Entry name={plural(24, 'customer')}>{florins(9_840)}</Entry>,
  <Entry name="Goods">{florins(-5_220)}</Entry>,
  <Entry name="Light and fridge">{florins(-310)}</Entry>,
  <Rule weight="double" />,
  <Entry name="In the till" strong>{florins(17_170)}</Entry>,
  <Entry name="Left without">jam (3), eggs (2)</Entry>,
  <Rule />,
  <h3 class="sheet-title">Small changes</h3>,
  <Change what="Tea" how="to eye level" looks={[3, 19]} sold={[1, 6]} />,
  <Change what="Biscuits" how="next to the tea" looks={[5, 14]} sold={[2, 7]} />,
  <Rule />,
  <Entry name="Seen, never bought">Wine Vinegar</Entry>,
  <Entry name="Darkest corner">behind the door</Entry>,
];

export function DaySheet({ close }: ScreenView) {
  const roll = useRef<HTMLDivElement>(null);
  const { printed, done, hurry } = usePrinter(LINES.length);
  return (
    <div class="daysheet" onClick={hurry}>
      <div ref={roll} class="daysheet-roll">
        <Receipt class="t-machine" bottom={done ? 'cut' : null} tear="daysheet">
          {LINES.slice(0, printed)}
          {done && (
            <span class="daysheet-stamp">
              <Stamp lands tilt={-9} below="tea + biscuits">Pair found</Stamp>
            </span>
          )}
        </Receipt>
      </div>
      <div class="daysheet-side">
        <div>
          <p class="t-lead">Tuesday brought</p>
          <Sum cents={4_310} room={17} />
          <p>after goods and light.</p>
        </div>
        <Paper shape="notice" stock="butter" class="daysheet-note">
          <p class="t-dot">Told you. Nobody bends for tea.</p>
        </Paper>
        {done ? (
          <Button key="end" look="main" hotkey="Enter" first onPress={() => tearOff(roll.current, close)}>
            Tear it off
          </Button>
        ) : (
          <Button key="hurry" hotkey="Space" first onPress={hurry}>
            Print faster
          </Button>
        )}
      </div>
    </div>
  );
}
