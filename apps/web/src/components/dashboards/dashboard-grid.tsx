'use client';

import { GripVertical, MoveDiagonal2, Settings2, Trash2 } from 'lucide-react';
import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { IconButton } from '@/components/ui/button';
import type { Widget } from '@/lib/api/dashboards';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { moveBy, moveTo, readingOrder, resizeBy, resizeTo, type GridItem } from './grid';
import { GAP_PX, ROW_PX, applyGrid, pixelHeight, toGrid, widgetTitle } from './widget-model';
import { WidgetBody } from './widgets';

type Mode = 'move' | 'resize';

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * 12-column dashboard grid. In edit mode every widget has a move handle and a resize handle:
 * drag them with a pointer, or focus them and use the arrow keys (Shift+arrows on the move
 * handle resizes). Every keyboard change is announced through `onAnnounce`.
 * On narrow screens widgets stack in reading order.
 */
export function DashboardGrid({
  widgets,
  editing,
  onChange,
  onAnnounce,
  onConfigure,
  onRemove,
}: {
  widgets: Widget[];
  editing: boolean;
  onChange: (widgets: Widget[]) => void;
  onAnnounce: (message: string) => void;
  onConfigure: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const { t } = useI18n();
  const helpId = useId();
  const resizeHelpId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    id: string;
    mode: Mode;
    startX: number;
    startY: number;
    start: GridItem[];
    item: GridItem;
  } | null>(null);
  const [dragging, setDragging] = useState<{ id: string; order: string[] } | null>(null);

  // DOM order follows reading order, except during a pointer drag: moving the dragged node in
  // the DOM would drop its pointer capture, so the order from the drag start is kept until drop.
  const ordered = (
    dragging?.order ?? readingOrder(widgets.map((w) => ({ ...w, ...w.layout }))).map((w) => w.id)
  )
    .map((id) => widgets.find((w) => w.id === id))
    .filter((w): w is Widget => !!w);

  const refocus = (id: string, mode: Mode) =>
    requestAnimationFrame(() =>
      containerRef.current
        ?.querySelector<HTMLElement>(`[data-${mode}-handle="${id}"]`)
        ?.focus({ preventScroll: false }),
    );

  const applyKeyboard = (id: string, mode: Mode, dx: number, dy: number) => {
    const items = toGrid(widgets);
    const before = items.find((i) => i.id === id)!;
    const next = mode === 'move' ? moveBy(items, id, dx, dy) : resizeBy(items, id, dx, dy);
    const after = next.find((i) => i.id === id)!;
    const widget = widgets.find((w) => w.id === id)!;
    const title = widgetTitle(t, widget);
    const changed = next.some((n, i) => {
      const o = items[i]!;
      return n.x !== o.x || n.y !== o.y || n.w !== o.w || n.h !== o.h;
    });
    if (!changed) {
      onAnnounce(t('dashboards.edit.blocked', { title }));
      return;
    }
    onChange(applyGrid(widgets, next));
    onAnnounce(
      mode === 'resize'
        ? t('dashboards.edit.resized', { title, width: after.w, height: after.h })
        : t('dashboards.edit.moved', { title, column: after.x + 1, row: after.y + 1 }),
    );
    if (before.x !== after.x || before.y !== after.y || mode === 'move') refocus(id, mode);
  };

  const onHandleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, id: string, mode: Mode) => {
    const delta = ARROWS[e.key];
    if (!delta || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const resize = mode === 'resize' || e.shiftKey;
    applyKeyboard(id, resize ? 'resize' : 'move', delta[0], delta[1]);
  };

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>, id: string, mode: Mode) => {
    if (e.button !== 0 || !containerRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const start = toGrid(widgets);
    drag.current = {
      id,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      start,
      item: start.find((i) => i.id === id)!,
    };
    setDragging({ id, order: readingOrder(start).map((i) => i.id) });
  };

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    const el = containerRef.current;
    if (!d || !el) return;
    const rect = el.getBoundingClientRect();
    const colWidth = (rect.width + GAP_PX) / 12;
    const dx = Math.round((e.clientX - d.startX) / colWidth);
    const dy = Math.round((e.clientY - d.startY) / (ROW_PX + GAP_PX));
    const next =
      d.mode === 'move'
        ? moveTo(d.start, d.id, d.item.x + dx, d.item.y + dy)
        : resizeTo(d.start, d.id, d.item.w + dx, d.item.h + dy);
    const updated = applyGrid(widgets, next);
    if (updated.some((w, i) => w !== widgets[i])) onChange(updated);
  };

  const onPointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setDragging(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
    const w = widgets.find((x) => x.id === d.id);
    if (w) {
      const title = widgetTitle(t, w);
      onAnnounce(
        d.mode === 'resize'
          ? t('dashboards.edit.resized', { title, width: w.layout.w, height: w.layout.h })
          : t('dashboards.edit.moved', { title, column: w.layout.x + 1, row: w.layout.y + 1 }),
      );
    }
  };

  return (
    <>
      {editing ? (
        <>
          <p id={helpId} className="sr-only">
            {t('dashboards.edit.moveHelp')}
          </p>
          <p id={resizeHelpId} className="sr-only">
            {t('dashboards.edit.resizeHelp')}
          </p>
        </>
      ) : null}
      <div
        ref={containerRef}
        className="flex flex-col gap-3 md:grid md:grid-cols-12 md:gap-3"
        style={{ gridAutoRows: `${ROW_PX}px` }}
      >
        {ordered.map((w) => {
          const title = widgetTitle(t, w);
          const style = {
            '--gx': w.layout.x + 1,
            '--gw': w.layout.w,
            '--gy': w.layout.y + 1,
            '--gh': w.layout.h,
            '--wh': `${pixelHeight(w.layout.h)}px`,
          } as CSSProperties;
          const headingId = `widget-${w.id}`;
          return (
            <section
              key={w.id}
              aria-labelledby={headingId}
              data-widget-id={w.id}
              data-layout={`${w.layout.x},${w.layout.y},${w.layout.w},${w.layout.h}`}
              style={style}
              className={cn(
                'relative flex h-[var(--wh)] min-h-0 min-w-0 flex-col rounded-xl border border-border bg-surface',
                'md:h-auto md:[grid-column:var(--gx)/span_var(--gw)] md:[grid-row:var(--gy)/span_var(--gh)]',
                editing && 'border-dashed border-border-strong',
                dragging?.id === w.id && 'z-10 shadow-card ring-2 ring-accent',
              )}
            >
              <header className="flex min-h-10 items-center gap-1 border-b border-border px-2 py-1.5">
                {editing ? (
                  <IconButton
                    size="icon-sm"
                    label={t('dashboards.edit.move', { title })}
                    icon={<GripVertical className="h-4 w-4" />}
                    data-move-handle={w.id}
                    aria-describedby={helpId}
                    className="cursor-grab touch-none active:cursor-grabbing"
                    onKeyDown={(e) => onHandleKeyDown(e, w.id, 'move')}
                    onPointerDown={(e) => onPointerDown(e, w.id, 'move')}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerUp}
                    onLostPointerCapture={onPointerUp}
                  />
                ) : null}
                <h2 id={headingId} className="min-w-0 flex-1 truncate px-1 text-sm font-semibold">
                  {title}
                </h2>
                {editing ? (
                  <>
                    <IconButton
                      size="icon-sm"
                      label={t('dashboards.edit.configure', { title })}
                      icon={<Settings2 className="h-4 w-4" />}
                      onClick={() => onConfigure(w.id)}
                    />
                    <IconButton
                      size="icon-sm"
                      label={t('dashboards.edit.remove', { title })}
                      icon={<Trash2 className="h-4 w-4" />}
                      onClick={() => onRemove(w.id)}
                    />
                  </>
                ) : null}
              </header>
              <div className={cn('min-h-0 flex-1 overflow-auto p-3', editing && 'pb-8')}>
                <WidgetBody widget={w} />
              </div>
              {editing ? (
                <IconButton
                  size="icon-sm"
                  label={t('dashboards.edit.resize', { title })}
                  icon={<MoveDiagonal2 className="h-4 w-4" />}
                  data-resize-handle={w.id}
                  aria-describedby={resizeHelpId}
                  className="absolute bottom-0.5 right-0.5 cursor-nwse-resize touch-none bg-surface"
                  onKeyDown={(e) => onHandleKeyDown(e, w.id, 'resize')}
                  onPointerDown={(e) => onPointerDown(e, w.id, 'resize')}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  onLostPointerCapture={onPointerUp}
                />
              ) : null}
            </section>
          );
        })}
      </div>
    </>
  );
}
