/** The example pages, opened by name: `__sc.page('order')` or ?stage=interface&page=order. */
import type { Ctx } from '../../app';
import '../css/samples.css';
import type { Screen } from '../screens/stack';
import { DaySheetSample } from './daysheet';
import { hideHud, showHud } from './hud';
import { linesFor, OrderPage } from './order';
import { PapersPage, SignsPage } from './papers';
import { PartsPage } from './parts';
import { SettingsPage } from './settings';

type Make = (ctx: Ctx) => Omit<Screen, 'id'> | void;

const order = (lines?: number): Make => {
  const rows = lines === undefined ? undefined : linesFor(lines);
  return ({ ui }) => ({ title: 'Orders', section: 'orders', view: (props) => <OrderPage ui={ui} lines={rows} {...props} /> });
};

const PAGES = {
  order: order(),
  order_short: order(4),
  order_long: order(60),
  order_all: order(180),
  settings: ({ ui, settings }) => ({ title: 'Settings', section: 'shop', view: (props) => <SettingsPage ui={ui} settings={settings} {...props} /> }),
  daysheet: () => ({ title: 'Day sheet', section: 'money', kind: 'hand', pauses: false, walks: false, view: DaySheetSample }),
  parts: ({ ui }) => ({ title: 'Parts', section: 'orders', view: (props) => <PartsPage ui={ui} {...props} /> }),
  papers: () => ({ title: 'Papers', view: PapersPage }),
  signs: () => ({ title: 'Type and signs', section: 'town', view: SignsPage }),
  hud: ({ ui, root }) => showHud(ui, root, false),
  hud_night: ({ ui, root }) => showHud(ui, root, true),
} satisfies Record<string, Make>;

export type PageName = keyof typeof PAGES;

export function openPage(ctx: Ctx, name: PageName): void {
  ctx.ui.closeAll();
  hideHud(ctx.ui);
  const screen = (PAGES[name] as Make)(ctx);
  if (screen) ctx.ui.show({ id: name, ...screen });
}
