/** The papers of the town, the type, the inks of the sections and the 32 signs. */
import { florins } from '../money';
import { ICONS, Icon } from '../icons/icon';
import { Page } from '../paper/page';
import { Paper, Receipt, Rule } from '../paper/paper';
import { ScrollArea } from '../parts/scroll';
import type { ScreenView } from '../screens/stack';

export function PapersPage({ close }: ScreenView) {
  return (
    <div class="papers">
      <Paper shape="notice" stock="butter" class="papers-notice">
        <p class="t-dot">Tins at the back. Tea where they can see it.</p>
      </Paper>
      <Paper shape="plate" stock="bottle" class="papers-plate">
        <p class="t-title">Lantern Street</p>
      </Paper>
      <Paper shape="tag" stock="lamp" class="papers-tag">
        <span class="t-head t-price">{florins(120)}</span>
      </Paper>
      <Paper shape="tag" class="papers-tag2" style={{ '--ring': 'var(--sea)' }}>
        <span class="t-title t-price">{florins(95)}</span>
      </Paper>
      <Paper shape="slip" class="papers-slip">
        <p class="t-strong">Where has the tea gone?</p>
      </Paper>
      <Receipt class="t-machine papers-receipt" top="torn" bottom="cut" tear="sample">
        <p class="t-title" style={{ fontFamily: 'var(--face-shop)' }}>D. Quill · Provisions</p>
        <p>17 Lantern Street</p>
        <Rule weight="line" />
        <p class="papers-entry"><span>Garden Peas</span><span>0.80</span></p>
        <p class="papers-entry"><span>Breakfast Tea</span><span>1.60</span></p>
        <p class="papers-entry"><span>Plum Jam</span><span>1.20</span></p>
        <Rule weight="double" />
        <p class="papers-entry"><b>Total</b><b>{florins(360)}</b></p>
        <p class="papers-entry"><span>Cash</span><span>5.00</span></p>
        <p class="papers-entry"><span>Change</span><span>1.40</span></p>
      </Receipt>
      <Paper shape="ledger" class="papers-ledger">
        <p class="t-title">Week two</p>
        <p class="papers-entry"><span>Goods sold</span><span class="t-numbers">1,240.50</span></p>
        <p class="papers-entry"><span>Rent</span><span class="t-numbers">−85.00</span></p>
        <p class="papers-entry"><span>Light</span><span class="t-numbers">−21.70</span></p>
        <p class="papers-entry"><span class="t-strong">Left</span><span class="t-numbers t-strong">{florins(113_380)}</span></p>
      </Paper>
      <Paper shape="ticket" stock="coral" class="papers-ticket">
        <p class="t-strong">Lamp 3</p>
        <p class="t-title">Bus stop</p>
        <p>14 stamps</p>
      </Paper>
      <Paper shape="card" stock="ice" class="papers-card">
        <p class="t-title">Edda Lind</p>
        <Rule ink="berry" weight="line" />
        <p>Buys eggs on Fridays. Hates queues. Looks for something, does not say what.</p>
      </Paper>
      <button type="button" class="papers-leave button button-quiet" onClick={close}>
        Back
      </button>
    </div>
  );
}

const TYPES = [
  ['t-loud', 'Eye level'],
  ['t-head', 'Dust sheets'],
  ['t-title', 'Things that go off'],
  ['t-lead', 'Tins at the back, tea where they can see it.'],
  ['', 'One reads this for fourteen hours: ƒ1,234.50 for 12 cartons, 0123456789, façade, crème, Öre.'],
  ['t-small t-soft', 'Goes with what one reads: Fennimore, 80 bags, best before 14 Autumn.'],
  ['t-machine', 'What machines print: TUE 9 SPRING 19:04  ƒ171.70'],
  ['t-dot', 'Dot writes like this, and only Dot. ƒ2 for jam?'],
];

export function SignsPage({ close }: ScreenView) {
  return (
    <Page title="Type and signs" leave="Back" onLeave={close}>
      <ScrollArea reads>
        <div class="signs">
          <div class="signs-type">
            {TYPES.map(([name = '', words]) => (
              <p key={name} class={name}>{words}</p>
            ))}
          </div>
          <div class="signs-icons">
            {ICONS.map((name) => (
              <figure key={name}>
                <Icon name={name} size={3} />
                <Icon name={name} size={1.5} />
                <figcaption class="t-small t-soft">{name.replace('_', ' ')}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </ScrollArea>
    </Page>
  );
}
