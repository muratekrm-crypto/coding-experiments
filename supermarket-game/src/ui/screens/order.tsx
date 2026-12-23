/** The clipboard: what there is of everything, and what shall stand on the pavement tomorrow. */
import { useMemo, useState } from 'preact/hooks';
import type { Ctx } from '../../app';
import { economy } from '../../data/economy';
import { lines, products } from '../../data/index';
import type { ProductId } from '../../data/types';
import { orderWords as words } from '../../data/text/order';
import { weekdayOf, type Weekday } from '../../shared/calendar';
import { cartonCostOf, previewOrder } from '../../sim/state/orders';
import { stockFigures } from '../../sim/state/stats';
import { cue } from '../cues';
import { florins } from '../money';
import { Paper } from '../paper/paper';
import { Button } from '../parts/button';
import { Stepper } from '../parts/stepper';
import { Table, type Column } from '../parts/table';
import './order.css';

interface Row {
  id: ProductId;
  name: string;
  line: string;
  shelf: number;
  back: number;
  sold: number;
  carton: number;
  cost: number;
  cartons: number;
}

const DAYS: Record<Weekday, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

function rowsOf({ sim: { state } }: Ctx): Row[] {
  const figures = stockFigures(state);
  const isMorning = state.clock.phase === 'morning';
  return state.orders.open.flatMap((line) =>
    products.all.filter((product) => product.line === line).map(({ id, name, carton }) => {
      const { onShelves = 0, inCartons = 0, soldToday = 0, soldYesterday = 0 } = figures[id] ?? {};
      return {
        id, name, carton, line: lines.get(line).name, shelf: onShelves, back: inCartons, sold: isMorning ? soldYesterday : soldToday,
        cost: cartonCostOf(state, id), cartons: state.orders.form[id] ?? 0,
      };
    }));
}

export function OrderClipboard({ ctx, close }: { ctx: Ctx; close(): void }) {
  // The state changes in place: a number that grows says that it has.
  const [turn, setTurn] = useState(0);
  const again = () => setTurn((before) => before + 1);
  const { state } = ctx.sim;
  const { clock, orders, money } = state;
  const rows = useMemo(() => rowsOf(ctx), [turn, ctx.sim]);
  const { cost, fee, cartons } = previewOrder(state);
  const total = cost + fee;
  const onTheWay = orders.underway.flatMap((order) => order.lines).reduce((sum, line) => sum + line.cartons, 0);
  const canRepeat = cartons === 0 && Object.keys(orders.last).length > 0;

  const columns = useMemo<Column<Row>[]>(() => [
    { id: 'goods', head: words.goods, value: ({ name }) => name, cell: ({ name }) => <span class="t-strong">{name}</span> },
    { id: 'shelf', head: words.shelf, hint: words.shelfHint, align: 'right', width: '5.6rem', value: ({ shelf }) => shelf, cell: ({ shelf }) => shelf || <span class="t-strong t-deep">{words.none}</span> },
    { id: 'back', head: words.back, hint: words.backHint, align: 'right', width: '5.6rem', value: ({ back }) => back, cell: ({ back }) => back || <span class="t-soft">–</span> },
    { id: 'sold', head: words.sold, hint: words.soldHint[clock.phase === 'morning' ? 'yesterday' : 'today'], align: 'right', width: '4rem', value: ({ sold }) => sold, cell: ({ sold }) => sold },
    {
      id: 'cost', head: words.carton, align: 'right', width: '7.6rem', value: ({ cost: cents }) => cents,
      cell: ({ carton, cost: cents }) => (
        <>
          <span class="t-small t-soft">{carton} for</span> {florins(cents)}
        </>
      ),
    },
    {
      id: 'cartons', head: words.order, align: 'right', width: '7.4rem', value: ({ cartons: many }) => many,
      cell: ({ id, name, cartons: many }) => (
        <Stepper
          inTable value={many} max={20} label={words.cartonsOf(name)}
          onChange={(next) => {
            const result = ctx.do({ type: 'order.write', product: id, cartons: next });
            if (!result.ok && result.reason === 'too_many') ctx.ui.slip(words.full);
            again();
          }}
        />
      ),
    },
  ], [ctx]);

  const send = () => {
    if (!ctx.do({ type: 'order.send' }).ok) return cue('refuse');
    close();
    ctx.ui.slip({ text: words.sent(cartons), icon: 'truck' });
  };

  return (
    <div class="clipboard">
      <div class="clipboard-board" aria-hidden="true">
        <div class="clipboard-clip" />
      </div>
      <Paper class="clipboard-sheet">
        <header class="clipboard-head">
          <h1 class="t-title">{words.title(DAYS[weekdayOf(clock.day + 1)])}</h1>
          <p>
            <span class="t-title t-price">{florins(money.cash)}</span> {words.till}
          </p>
        </header>
        <Table first label={words.goods} rows={rows} columns={columns} keyOf={({ id }) => id} groupOf={({ line }) => line} marked={({ cartons: many }) => many > 0} empty="" />
        <div class="clipboard-foot">
          <p class="t-small">
            {fee > 0 && words.fee(florins(fee), florins(economy.orders.minimumCents))}
            {fee === 0 && onTheWay > 0 && words.underway(onTheWay)}
          </p>
          <Button hotkey="Escape" onPress={close}>
            {words.away}
          </Button>
          {canRepeat ? (
            <Button key="again" onPress={() => (ctx.do({ type: 'order.repeat' }), again())}>
              {words.again}
            </Button>
          ) : (
            <Button key="send" look="main" hotkey="Enter" cost={total} icon="truck" unless={cartons === 0 ? words.nothing : total > money.cash && words.short(florins(total - money.cash))} onPress={send}>
              {words.send}
            </Button>
          )}
        </div>
      </Paper>
    </div>
  );
}
