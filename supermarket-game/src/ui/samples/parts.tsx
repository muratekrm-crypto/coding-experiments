/** Every part in every state, on one sheet, as a printer would lay out his type samples. */
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { florins } from '../money';
import { Page } from '../paper/page';
import { Button, IconButton } from '../parts/button';
import { Choice, Toggle } from '../parts/choice';
import { SearchField, TextField } from '../parts/field';
import { Key } from '../parts/key';
import { KeyField } from '../parts/keyfield';
import { List } from '../parts/list';
import { Meter } from '../parts/meter';
import { Progress } from '../parts/progress';
import { ScrollArea } from '../parts/scroll';
import { Slider } from '../parts/slider';
import { Stamp } from '../parts/stamp';
import { Stepper } from '../parts/stepper';
import { Table } from '../parts/table';
import { Tabs } from '../parts/tabs';
import type { ScreenView } from '../screens/stack';
import type { Ui } from '../ui';

function Group({ name, children }: { name: string; children: ComponentChildren }) {
  return (
    <section class="parts-group">
      <h2 class="t-title t-deep">{name}</h2>
      {children}
    </section>
  );
}

const Row = ({ children }: { children: ComponentChildren }) => <div class="parts-row">{children}</div>;
const nothing = () => {};

const SHOPS = [
  { id: 'one', name: 'D. Quill · Provisions', detail: 'Day 23, summer. Five lamps', after: florins(84_120) },
  { id: 'two', name: 'The other one', detail: 'Day 4, spring. One lamp', after: florins(6_045) },
  { id: 'three', name: 'Only tins', detail: 'Day 12, spring. Two lamps', after: florins(-1_210) },
];

export function PartsPage({ ui, close }: ScreenView & { ui: Ui }) {
  const [cartons, setCartons] = useState(3);
  const [price, setPrice] = useState(120);
  const [on, setOn] = useState(true);
  const [loud, setLoud] = useState(0.6);
  const [kind, setKind] = useState<'easy' | 'usual' | 'hard'>('usual');
  const [part, setPart] = useState<'day' | 'week' | 'year'>('week');
  const [name, setName] = useState('D. Quill · Provisions');
  const [word, setWord] = useState('');
  const [key, setKey] = useState<string | null>('KeyC');
  const [shop, setShop] = useState('one');
  const [stamps, setStamps] = useState(1);

  const ask = async () => {
    const yes = await ui.ask({
      title: 'Tear up this order?', text: 'Five cartons for ƒ52.20. The wholesaler never hears of it.', yes: 'Tear it up', no: 'Keep it', icon: 'truck', section: 'orders',
    });
    ui.slip(yes ? 'The order is in the bin.' : 'The order stays as it is.');
  };

  return (
    <Page title="Parts" leave="Back" onLeave={close}>
      <ScrollArea>
        <div class="parts">
          <Group name="Buttons">
            <Button look="main" cost={4_250} hotkey="Enter" onPress={() => ui.slip({ text: 'Ordered.', icon: 'truck' })}>
              Order for
            </Button>
            <Button look="main" cost={50_000} unless={`${florins(37_140)} short`} onPress={nothing}>
              Knock down the wall for
            </Button>
            <Button look="main" busy onPress={nothing}>
              Sending the order
            </Button>
            <Row>
              <Button onPress={() => void ask()}>Tear it up</Button>
              <Button icon="clipboard" hotkey="KeyL" hint="Everything you ordered last time, once more." onPress={() => ui.slip('Same as last time.')}>
                Same again
              </Button>
              <Button unless="Only in the evening" onPress={nothing}>
                Go to bed
              </Button>
            </Row>
            <Row>
              <Button look="quiet" onPress={() => ui.slip('Nothing more to say.')}>
                Read more
              </Button>
              <Button look="quiet" unless="Nobody has written" onPress={nothing}>
                Open letters
              </Button>
              <IconButton icon="wrench" label="Repair" onPress={() => ui.slip('Repaired.')} />
              <IconButton icon="lamp" label="Light" pressed={on} onPress={() => setOn(!on)} />
              <IconButton icon="lock" label="Lock up" unless="Somebody is still inside" onPress={nothing} />
            </Row>
          </Group>

          <Group name="Numbers">
            <Row>
              <Stepper label="Cartons" value={cartons} max={12} onChange={setCartons} />
              <Stepper label="Price" value={price} min={5} max={995} step={5} format={(cents) => florins(cents)} onChange={setPrice} />
              <Stepper label="Shelves" value={2} unless="Not while the shop is open" onChange={nothing} />
            </Row>
            <Slider label="Radio" value={loud} min={0} max={1} step={0.05} format={(value) => `${Math.round(value * 100)} %`} onChange={setLoud} />
            <Slider label="Sea" value={0.3} min={0} max={1} step={0.05} format={(value) => `${Math.round(value * 100)} %`} unless="Everything is switched off" onChange={nothing} />
            <Row>
              <Meter label="Full" value={1} width={6} hand="a" />
              <Meter label="Two thirds, more than yesterday" value={0.66} mark={0.4} width={6} hand="b" />
              <Meter label="Nearly empty" value={0.08} width={6} hand="c" />
              <Meter label="Empty" value={0} width={6} hand="d" />
            </Row>
            <Progress label="Reading the ledger" value={loud} />
          </Group>

          <Group name="Choices">
            <Tabs label="How long" now={part} onChoose={(id: typeof part) => setPart(id)} tabs={[{ id: 'day', name: 'Day' }, { id: 'week', name: 'Week', count: 7 }, { id: 'year', name: 'Year', count: 56 }]} />
            <Row>
              <Toggle label="Sign" words={['Closed', 'Open']} on={on} onChange={setOn} />
              <Toggle label="Captions" on={!on} onChange={(next) => setOn(!next)} />
              <Toggle label="Glasses" on={false} unless="Dot still has them" onChange={nothing} />
            </Row>
            <Choice
              down
              label="How hard"
              now={kind}
              onChoose={(id: typeof kind) => setKind(id)}
              options={[
                { id: 'easy', name: 'Easygoing', detail: 'Longer days, patient people, a mild rent.' },
                { id: 'usual', name: 'Shopkeeper', detail: 'As it was meant.' },
                { id: 'hard', name: 'Cut-throat', detail: 'Bulkhead does not sleep.' },
              ]}
            />
          </Group>

          <Group name="Writing and keys">
            <TextField label="Name of the shop" value={name} max={18} onChange={setName} wrong={name.trim() ? null : 'It needs a name.'} />
            <SearchField label="Find a person" value={word} onChange={setWord} />
            <Row>
              <KeyField action="Crouch" code={key} onChange={setKey} mouse />
              <KeyField action="Build" code="KeyB" clash="also: Bow" onChange={nothing} />
              <KeyField action="Whistle" code={null} onChange={nothing} />
            </Row>
            <Row>
              <Key code="KeyE" />
              <Key code="Space" />
              <Key code="ArrowUp" />
              <Key code="MouseLeft" />
              <Key code="MouseRight" />
              <Key code="MouseWheel" />
            </Row>
          </Group>

          <Group name="Lists">
            <List label="Shops" items={SHOPS} now={shop} onPick={setShop} onOpen={() => ui.slip('Opened.')} empty="No shop yet." />
            <List label="Letters" items={[]} now={null} onPick={nothing} empty="No post today. The postman waved." />
          </Group>

          <Group name="Stamps and tables">
            <Row>
              <Stamp key={stamps} lands={stamps > 1}>Pair found</Stamp>
              <Stamp ink="bottle" tilt={4} below="9 SPRING">Paid</Stamp>
              <Button onPress={() => setStamps(stamps + 1)}>Stamp it</Button>
            </Row>
            <div class="parts-table">
              <Table
                label="Lines on the slate"
                rows={[]}
                keyOf={String}
                columns={[{ id: 'who', head: 'On the slate', cell: String }, { id: 'sum', head: 'Owes', align: 'right', width: '5rem', cell: String }]}
                empty="Everybody has paid. Enjoy it."
              />
            </div>
          </Group>
        </div>
      </ScrollArea>
    </Page>
  );
}
