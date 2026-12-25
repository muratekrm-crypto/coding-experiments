/** The clipboard: what there is of everything, what shall stand on the pavement tomorrow, and what else one could sell. */
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Ctx } from '../../app';
import { economy } from '../../data/economy';
import { lines, products } from '../../data/index';
import type { Line, LineId, ProductId } from '../../data/types';
import { dayNames } from '../../data/text/daysheet';
import { orderWords as words } from '../../data/text/order';
import { weekdayOf } from '../../shared/calendar';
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

/** More coupons than these do not fit under a list one still wants to read. The others hang there the next time. */
const COUPONS = 4;
/** Days ahead the wholesaler tells of. */
const AHEAD = 3;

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

const goodsOf = ({ id }: Line) => products.all.filter(({ line }) => line === id);

/** A line of goods as a coupon: what is in it, and what it costs once. */
function Coupon({ line, cash, isGone, isNew, onTake }: { line: Line; cash: number; isGone: boolean; isNew: boolean; onTake(): void }) {
  const goods = goodsOf(line).map(({ name }) => name).join(', ');
  return (
    <Paper shape="ticket" stock="butter" class={`coupon ${isGone ? 'coupon-gone' : isNew ? 'coupon-new' : ''}`}>
      <h3>{line.name}</h3>
      <p class="t-small">{goods}</p>
      <Button cost={line.fee} hint={goods} unless={line.fee > cash && words.short(florins(line.fee - cash))} onPress={onTake}>
        {words.takeOn}
      </Button>
    </Paper>
  );
}

/** `first`: the coupon one has just picked up. It is the first to be seen, however many there are. */
export function OrderClipboard({ ctx, close, first }: { ctx: Ctx; close(): void; first?: LineId | undefined }) {
  // The state changes in place: a number that grows says that it has.
  const [turn, setTurn] = useState(0);
  const again = () => setTurn((before) => before + 1);
  const sheet = useRef<HTMLDivElement>(null);
  /** How many goods the last line had that was taken on, and how many lines that makes. */
  const [taken, setTaken] = useState({ goods: 0, lines: 0 });
  // What was taken on stands at the end of the list, and one wants to order it at once.
  useLayoutEffect(() => {
    const group = taken.lines > 0 && [...(sheet.current?.querySelectorAll<HTMLElement>('.table-group') ?? [])].at(-1);
    const list = group && group.closest('.scroll-inside')?.parentElement;
    if (!group || !list) return;
    list.scrollTop = group.offsetTop;
    group.nextElementSibling?.querySelector<HTMLElement>('[tabindex="0"], input, button')?.focus({ preventScroll: true });
  }, [taken]);
  const { state } = ctx.sim;
  const { clock, orders, money } = state;
  const rows = useMemo(() => rowsOf(ctx), [turn, ctx.sim]);
  const { cost, fee, cartons } = previewOrder(state);
  const total = cost + fee;
  const onTheWay = orders.underway.flatMap((order) => order.lines).reduce((sum, line) => sum + line.cartons, 0);
  // What is torn off leaves its place empty: no other coupon comes up under a pointer that clicks twice.
  const [hung] = useState(() => orders.offered.toSorted((a, b) => Number(b === first) - Number(a === first)).slice(0, COUPONS));
  const offers = hung.map((id) => ({ line: lines.get(id), isGone: !orders.offered.includes(id) }));
  const soon = lines.all.filter(({ id, from }) => from !== null && from > clock.day && from <= clock.day + AHEAD && !orders.open.includes(id) && !orders.offered.includes(id));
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

  const takeOn = (line: Line) => {
    if (!ctx.do({ type: 'line.open', line: line.id }).ok) return cue('refuse');
    // It is torn off the board, and its goods come up in the list.
    cue('tear');
    again();
    setTaken((before) => ({ goods: goodsOf(line).length, lines: before.lines + 1 }));
  };

  return (
    <div ref={sheet} class="clipboard">
      <div class="clipboard-board" aria-hidden="true">
        <div class="clipboard-clip" />
      </div>
      <Paper class="clipboard-sheet">
        <header class="clipboard-head">
          <h1 class="t-title">{words.title(dayNames[weekdayOf(clock.day + 1)])}</h1>
          <p>
            <span class="t-title t-price">{florins(money.cash)}</span> {words.till}
          </p>
        </header>
        <Table first label={words.goods} rows={rows} columns={columns} keyOf={({ id }) => id} groupOf={({ line }) => line} marked={({ cartons: many }) => many > 0} empty="" />
        {offers.length + soon.length > 0 && (
          // A click beside a coupon leaves the focus where it is, in the list.
          <section class="clipboard-more" aria-label={words.more} onMouseDown={(event) => event.target === event.currentTarget && event.preventDefault()}>
            <p class="clipboard-soon t-small">
              <span>{offers.some(({ isGone }) => !isGone) && words.more}</span>
              {soon[0] && <span class="t-strong">{words.soon(dayNames[weekdayOf(soon[0].from ?? clock.day)], soon.filter(({ from }) => from === soon[0]?.from).map(({ name }) => name).join(', '))}</span>}
            </p>
            {offers.map(({ line, isGone }) => (
              <Coupon key={line.id} line={line} cash={money.cash} isGone={isGone} isNew={line.id === first} onTake={() => takeOn(line)} />
            ))}
          </section>
        )}
        <div class="clipboard-foot">
          <p class="t-small">
            {fee > 0 && words.fee(florins(fee), florins(economy.orders.minimumCents))}
            {fee === 0 && taken.goods > 0 && cartons === 0 ? words.taken(taken.goods) : fee === 0 && onTheWay > 0 && words.underway(onTheWay)}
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
