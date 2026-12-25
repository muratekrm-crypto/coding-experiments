/** The example pages, opened by name: `__sc.page('order')` or ?stage=interface&page=order. */
import type { Ctx } from '../../app';
import '../css/samples.css';
import type { Sheet } from '../screens/daysheet.lines';
import type { Screen } from '../screens/stack';
import { DaySheetSample } from './daysheet';
import { hideHud, showHud } from './hud';
import { linesFor, OrderPage } from './order';
import { PapersPage, SignsPage } from './papers';
import { PartsPage } from './parts';
import { settingsScreen } from './settings';

type Make = (ctx: Ctx, sheet?: Sheet) => Omit<Screen, 'id'> | void;

const order = (lines?: number): Make => {
  const rows = lines === undefined ? undefined : linesFor(lines);
  return ({ ui }) => ({ title: 'Orders', section: 'orders', view: (props) => <OrderPage ui={ui} lines={rows} {...props} /> });
};

const PAGES = {
  order: order(),
  order_short: order(4),
  order_long: order(60),
  order_all: order(180),
  settings: (ctx) => settingsScreen(ctx),
  daysheet: (_, sheet) => ({ title: 'Day sheet', section: 'money', kind: 'hand', pauses: false, walks: false, view: (props) => <DaySheetSample sheet={sheet} {...props} /> }),
  parts: ({ ui }) => ({ title: 'Parts', section: 'orders', view: (props) => <PartsPage ui={ui} {...props} /> }),
  papers: () => ({ title: 'Papers', view: PapersPage }),
  signs: () => ({ title: 'Type and signs', section: 'town', view: SignsPage }),
  hud: ({ ui, root }) => showHud(ui, root, false),
  hud_night: ({ ui, root }) => showHud(ui, root, true),
} satisfies Record<string, Make>;

export type PageName = keyof typeof PAGES;

export function openPage(ctx: Ctx, name: PageName, sheet?: Sheet): void {
  ctx.ui.closeAll();
  hideHud(ctx.ui);
  const screen = (PAGES[name] as Make)(ctx, sheet);
  if (screen) ctx.ui.show({ ...screen, id: name });
}
