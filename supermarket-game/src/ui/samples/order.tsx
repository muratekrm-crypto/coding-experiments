/** A full page as an example: tomorrow's order on the Curlew, with twelve lines of made-up numbers. */
import { useMemo, useState } from 'preact/hooks';
import { plural } from '../../shared/text';
import { Icon } from '../icons/icon';
import { florins, Sum } from '../money';
import { Curlew } from '../paper/curlew';
import { Paper, Rule } from '../paper/paper';
import { Button } from '../parts/button';
import { SearchField } from '../parts/field';
import { Meter } from '../parts/meter';
import { Stepper } from '../parts/stepper';
import { Table, type Column } from '../parts/table';
import { Tabs, type Tab } from '../parts/tabs';
import type { ScreenView } from '../screens/stack';
import type { Section } from '../tokens';
import type { Ui } from '../ui';

export const CURLEW_TABS = [
  { id: 'orders', name: 'Orders', section: 'orders' },
  { id: 'prices', name: 'Prices', section: 'prices' },
  { id: 'money', name: 'Money', section: 'money' },
  { id: 'people', name: 'People', section: 'people' },
  { id: 'town', name: 'Town', section: 'town' },
  { id: 'notebook', name: 'Notebook', section: 'notebook' },
  { id: 'plan', name: 'Plan', section: 'plan' },
  { id: 'staff', name: 'Staff', section: 'staff' },
] as const satisfies (Tab<string> & { section: Section })[];

interface Line {
  id: string;
  name: string;
  brand: string;
  size: string;
  line: string;
  shelf: number;
  room: number;
  back: number;
  sold: number;
  /** What tomorrow will do to it, in words. */
  news?: string;
  carton: number;
  cost: number;
  cartons: number;
}

const row = (line: string, name: string, brand: string, size: string, [shelf, room, back, sold]: number[], carton: number, cost: number, cartons: number, news?: string): Line => ({
  id: name, name, brand, size, line, shelf: shelf ?? 0, room: room ?? 0, back: back ?? 0, sold: sold ?? 0, carton, cost, cartons, ...(news && { news }),
});

const LINES: Line[] = [
  row('Garden tins', 'Garden Peas', 'Vob', '400 g', [31, 40, 12, 9], 12, 660, 0),
  row('Garden tins', 'Sweetcorn', 'Vob', '340 g', [14, 40, 0, 6], 12, 720, 1),
  row('Garden tins', 'Chopped Tomatoes', 'Vob', '400 g', [22, 40, 24, 8], 12, 600, 0, 'Rain: more soup'),
  row('Garden tins', 'Butter Beans', 'Vob', '400 g', [36, 40, 0, 3], 12, 720, 0),
  row('The cupboard', 'Breakfast Tea', 'Fennimore', '80 bags', [4, 30, 0, 14], 12, 1320, 2, 'Rain: more tea'),
  row('The cupboard', 'Butter Biscuits', 'Dunkerby', '250 g', [7, 15, 0, 11], 12, 900, 1, 'Goes with tea'),
  row('The cupboard', 'Sugar', 'Millrace', '1 kg', [12, 16, 8, 4], 8, 520, 0),
  row('The cupboard', 'Plum Jam', 'Bramble End', '450 g', [0, 40, 0, 5], 12, 960, 1),
  row('Baking', 'Plain Flour', 'Millrace', '1 kg', [9, 16, 0, 2], 8, 440, 0),
  row('Baking', 'Rolled Oats', 'Millrace', '500 g', [18, 24, 0, 6], 10, 550, 0),
  row('Baking', 'Baking Powder', 'Millrace', '6 sachets', [20, 24, 0, 1], 16, 480, 0),
  row('Baking', 'Sea Salt', 'Millrace', '500 g', [11, 24, 16, 2], 16, 560, 0),
];

const MONEY = 12_860;
const isLow = ({ shelf, back, sold }: Line) => shelf + back <= sold;

/** The same page with another number of lines: a table has to look right with four and with sixty. */
export function linesFor(count: number): Line[] {
  const months = ['', ' No. 2', ' No. 3', ' No. 4', ' No. 5'];
  return Array.from({ length: count }, (_, i) => {
    const line = LINES[i % LINES.length] as Line;
    const more = months[Math.floor(i / LINES.length)] ?? '';
    return { ...line, id: `${line.id}${more}`, name: `${line.name}${more}`, line: `${line.line}${more}` };
  });
}

type Filter = 'all' | 'low' | 'order';

export function OrderPage({ ui, close, lines = LINES }: ScreenView & { ui: Ui; lines?: Line[] }) {
  const [rows, setRows] = useState(lines);
  const [filter, setFilter] = useState<Filter>('all');
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);

  const columns = useMemo<Column<Line>[]>(() => {
    const set = (id: string, cartons: number) => setRows((all) => all.map((line) => (line.id === id ? { ...line, cartons } : line)));
    return [
      {
        id: 'goods', head: 'Goods', value: ({ name }) => name,
        cell: ({ name, brand, size }) => (
          <>
            <span class="t-strong">{name}</span> <span class="t-small t-soft">{`${brand}, ${size}`}</span>
          </>
        ),
      },
      {
        id: 'shelf', head: 'On shelf', hint: 'Units on the shelves, and how full they are', align: 'right', width: 'var(--col-shelf, 7.5rem)', value: ({ shelf, room }) => shelf / room,
        cell: ({ id, shelf, room }) => (
          <span class="order-shelf">
            <Meter value={shelf / room} hand={id} width={3.5} label={`${shelf} of ${room}`} />
            {shelf === 0 ? <span class="t-strong t-deep">none</span> : shelf}
          </span>
        ),
      },
      { id: 'back', head: 'In back', align: 'right', width: 'var(--col-back, 4.7rem)', value: ({ back }) => back, cell: ({ back }) => back || <span class="t-soft">–</span> },
      { id: 'sold', head: 'Sold', hint: 'Units sold yesterday', align: 'right', width: 'var(--col-back, 4rem)', value: ({ sold }) => sold, cell: ({ sold }) => sold },
      { id: 'news', head: 'Tomorrow', width: 'var(--col-news, 8.5rem)', cell: ({ news }) => news && <span class="t-small">{news}</span> },
      {
        id: 'cost', head: 'Carton', align: 'right', width: 'var(--col-cost, 7.5rem)', value: ({ cost }) => cost,
        cell: ({ carton, cost }) => (
          <>
            <span class="t-small t-soft">{carton} for</span> {florins(cost)}
          </>
        ),
      },
      {
        id: 'cartons', head: 'Order', align: 'right', width: 'var(--col-order, 8.2rem)', value: ({ cartons }) => cartons,
        cell: ({ id, name, cartons }) => <Stepper inTable value={cartons} max={20} label={`Cartons of ${name}`} onChange={(next) => set(id, next)} />,
      },
    ];
  }, []);

  const wanted = rows.filter(({ cartons }) => cartons > 0);
  const total = wanted.reduce((sum, { cartons, cost }) => sum + cartons * cost, 0);
  const count = wanted.reduce((sum, { cartons }) => sum + cartons, 0);
  const short = total - MONEY;
  const shown = rows
    .filter((line) => (filter === 'low' ? isLow(line) : filter === 'order' ? line.cartons > 0 : true))
    .filter(({ name, brand }) => `${name} ${brand}`.toLowerCase().includes(word.trim().toLowerCase()));

  const order = () => {
    setBusy(true);
    setTimeout(() => {
      setBusy(false);
      ui.slip({ text: `${plural(count, 'carton')} ordered. On the pavement tomorrow morning.`, icon: 'truck' });
    }, 900);
  };

  return (
    <Curlew tabs={CURLEW_TABS} now="orders" onChoose={() => ui.slip('Only the orders are filled in here.')} onLeave={close} status="MONDAY 17:42 · TILL CLOSED" imprint="Ternsea Wholesale, Quay 3, Ternsea. Order form 12">
      <div class="order">
        <header class="order-head">
          <h1 class="t-head">Order for Tuesday</h1>
          <p class="order-weather">
            <Icon name="rain" size={3} accent="sea" />
            <span>
              <span class="t-strong">Rain all day.</span>
              <br />
              People buy tea and soup, and stay longer.
            </span>
          </p>
        </header>
        <div class="order-tools">
          <Tabs
            label="Which goods"
            now={filter}
            onChoose={(id: Filter) => setFilter(id)}
            tabs={[
              { id: 'all', name: 'All goods', count: rows.length },
              { id: 'low', name: 'Running out', count: rows.filter(isLow).length },
              { id: 'order', name: 'In this order', count: wanted.length },
            ]}
          />
          <SearchField label="Find goods" value={word} onChange={setWord} />
        </div>
        <Table
          first
          label="Goods to order"
          rows={shown}
          columns={columns}
          keyOf={({ id }) => id}
          groupOf={({ line }) => line}
          marked={({ cartons }) => cartons > 0}
          empty={word ? `Nothing here is called “${word}”.` : 'Nothing is running out. A quiet evening.'}
        />
        <Paper shape="ticket" stock="butter" class="order-ticket">
          <h2 class="t-title">{count === 0 ? 'Nothing yet' : plural(count, 'carton')}</h2>
          <ul class="order-list t-machine t-small">
            {wanted.map(({ id, name, cartons, cost }) => (
              <li key={id}>
                <span>{cartons}</span>
                <span>{name}</span>
                <span>{florins(cartons * cost).slice(1)}</span>
              </li>
            ))}
          </ul>
          <div class="order-sum">
            <Rule weight="double" />
            <Sum cents={total} room={15.5} />
            <p class="t-small">{short > 0 ? `The till holds ${florins(MONEY)}.` : `Leaves ${florins(-short)} in the till.`}</p>
          </div>
          <Button
            look="main"
            hotkey="Enter"
            busy={busy}
            unless={count === 0 ? 'Set a number first' : short > 0 && `${florins(short)} short`}
            onPress={order}
          >
            Send the order
          </Button>
          <p class="t-small">On the pavement tomorrow morning.</p>
        </Paper>
      </div>
    </Curlew>
  );
}
