import type { GroupBy, Widget, WidgetInput, WidgetType } from '@/lib/api/dashboards';
import type { MessageKey, TranslateVars } from '@/lib/i18n';
import type { GridItem } from './grid';

/** Widget helpers shared by the grid, the frame and the add/configure dialog. */
export const DEFAULT_SIZES: Record<WidgetType, { w: number; h: number }> = {
  issue_count: { w: 4, h: 4 },
  throughput: { w: 8, h: 4 },
  project_progress: { w: 6, h: 4 },
  my_issues: { w: 6, h: 5 },
  recent_activity: { w: 6, h: 5 },
};

/** Grid rows are this many px tall on wide screens; widgets span h rows (plus gaps). */
export const ROW_PX = 72;
export const GAP_PX = 12;

export function pixelHeight(rows: number): number {
  return rows * ROW_PX + (rows - 1) * GAP_PX;
}

type T = (key: MessageKey, vars?: TranslateVars) => string;

export function widgetTitle(t: T, w: Pick<Widget, 'type' | 'title' | 'config'>): string {
  if (w.title) return w.title;
  const base = t(`dashboards.types.${w.type}`);
  if (w.type === 'issue_count') {
    const groupBy = (w.config as { groupBy?: GroupBy | null }).groupBy;
    if (groupBy)
      return `${base} · ${t('dashboards.widget.byGroup', { group: t(`dashboards.groupBy.${groupBy}`) })}`;
  }
  return base;
}

export function toGrid(widgets: readonly Widget[]): GridItem[] {
  return widgets.map((w) => ({ id: w.id, ...w.layout }));
}

/** Copy grid positions back onto the widgets (same order as `widgets`). */
export function applyGrid(widgets: readonly Widget[], items: readonly GridItem[]): Widget[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  return widgets.map((w) => {
    const g = byId.get(w.id);
    return g &&
      (g.x !== w.layout.x || g.y !== w.layout.y || g.w !== w.layout.w || g.h !== w.layout.h)
      ? { ...w, layout: { x: g.x, y: g.y, w: g.w, h: g.h } }
      : w;
  });
}

/** Request body form of a stored widget. */
export function toInput(w: Widget): WidgetInput {
  return {
    id: w.id,
    type: w.type,
    ...(w.title ? { title: w.title } : {}),
    config: w.config,
    layout: w.layout,
  } as WidgetInput;
}

export function newWidgetId(): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '')
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `w_${random}`.slice(0, 64);
}

export function sameLayout(a: readonly Widget[], b: readonly Widget[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((w, i) => JSON.stringify(w) === JSON.stringify(b[i]));
}
