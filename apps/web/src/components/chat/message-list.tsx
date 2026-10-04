'use client';

import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils/cn';
import type { MessageRow } from './logic/rows';

export interface MessageListHandle {
  scrollToEnd: () => void;
  scrollToKey: (key: string, align?: 'start' | 'center' | 'end') => void;
  focusLast: () => void;
}

export interface MessageListProps {
  rows: readonly MessageRow[];
  /** Accessible name of the feed ("Messages in #general"). */
  label: string;
  hasOlder: boolean;
  hasNewer: boolean;
  loadingOlder: boolean;
  loadingNewer: boolean;
  onLoadOlder: () => void;
  onLoadNewer: () => void;
  /** Shown at the very top once the beginning of history is loaded (or always, e.g. thread root). */
  header?: ReactNode;
  headerAlways?: boolean;
  renderRow: (row: MessageRow, ctx: { tabbable: boolean; index: number }) => ReactNode;
  onAtBottomChange?: (atBottom: boolean) => void;
  /** Called with the index range of rows currently rendered in view. */
  onRangeChange?: (range: { start: number; end: number }) => void;
  /** Start at this row instead of the bottom (deep links). */
  initialKey?: string | null;
  className?: string;
  busyLabel: string;
}

type Item =
  | { kind: 'top'; key: string }
  | { kind: 'row'; key: string; row: MessageRow; rowIndex: number }
  | { kind: 'bottom'; key: string };

const AT_BOTTOM_PX = 48;
const LOAD_MARGIN_PX = 600;

/**
 * Virtualized, bottom-anchored message feed with bidirectional paging.
 *
 * - The virtualizer is end-anchored: prepending older pages keeps the visible message in place,
 *   appends follow the bottom only when the reader is already there.
 * - Rows are `article`s in a `feed`; one of them is tabbable (roving tabindex) and arrow /
 *   Page keys move between messages, Home / End jump to the first / last loaded message.
 */
export const MessageList = forwardRef<MessageListHandle, MessageListProps>(function MessageList(
  {
    rows,
    label,
    hasOlder,
    hasNewer,
    loadingOlder,
    loadingNewer,
    onLoadOlder,
    onLoadNewer,
    header,
    headerAlways = false,
    renderRow,
    onAtBottomChange,
    onRangeChange,
    initialKey,
    className,
    busyLabel,
  },
  ref,
) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);

  const showHeader = header !== undefined && (headerAlways || !hasOlder);
  const items: Item[] = [];
  if (hasOlder) items.push({ kind: 'top', key: '__older' });
  if (showHeader) items.push({ kind: 'top', key: '__header' });
  rows.forEach((row, rowIndex) => items.push({ kind: 'row', key: row.key, row, rowIndex }));
  if (hasNewer) items.push({ kind: 'bottom', key: '__newer' });

  const indexOfKey = (key: string | null | undefined) =>
    key ? items.findIndex((i) => i.key === key) : -1;
  const focusIndex = indexOfKey(focusKey);
  const tabbableKey = focusIndex >= 0 ? focusKey : (rows.at(-1)?.key ?? null);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    getItemKey: (i) => items[i]!.key,
    estimateSize: (i) => {
      const item = items[i]!;
      if (item.kind !== 'row') return item.key === '__header' ? 120 : 40;
      return (
        (item.row.showHeader ? 60 : 28) +
        (item.row.dayBreak ? 36 : 0) +
        (item.row.unreadBreak ? 24 : 0)
      );
    },
    overscan: 8,
    // Start at the bottom (the browser clamps the offset); deep links reposition afterwards.
    initialOffset: () => (initialKey ? 0 : Number.MAX_SAFE_INTEGER),
    anchorTo: 'end',
    followOnAppend: true,
    scrollEndThreshold: AT_BOTTOM_PX,
    rangeExtractor: (range) => {
      const base = defaultRangeExtractor(range);
      // Keep the focused message mounted so keyboard focus survives scrolling.
      if (focusIndex >= 0 && !base.includes(focusIndex))
        return [...base, focusIndex].sort((a, b) => a - b);
      return base;
    },
  });

  // Initial position: the deep-linked message, else the bottom.
  const positioned = useRef(false);
  useLayoutEffect(() => {
    if (positioned.current || rows.length === 0) return;
    positioned.current = true;
    const target = indexOfKey(initialKey);
    const el = scrollRef.current;
    const go = () => {
      if (target >= 0) virtualizer.scrollToIndex(target, { align: 'center' });
      else if (el) el.scrollTop = el.scrollHeight;
    };
    go();
    // Row heights are measured over the next frames: keep the position until they settle,
    // unless the reader starts scrolling.
    let frames = 0;
    let raf = 0;
    let cancelled = false;
    const stop = () => {
      cancelled = true;
    };
    el?.addEventListener('wheel', stop, { passive: true, once: true });
    el?.addEventListener('touchstart', stop, { passive: true, once: true });
    const tick = () => {
      if (cancelled || frames++ > 20) return;
      go();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      // (Also runs on StrictMode's simulated remount, which resets the scroll position.)
      positioned.current = false;
      cancelAnimationFrame(raf);
      el?.removeEventListener('wheel', stop);
      el?.removeEventListener('touchstart', stop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- first non-empty render only
  }, [rows.length > 0]);

  const atBottom = useRef(true);
  const check = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const bottom = distance <= AT_BOTTOM_PX;
    if (bottom !== atBottom.current) {
      atBottom.current = bottom;
      onAtBottomChange?.(bottom);
    }
    if (hasOlder && !loadingOlder && el.scrollTop < LOAD_MARGIN_PX) onLoadOlder();
    if (hasNewer && !loadingNewer && distance < LOAD_MARGIN_PX) onLoadNewer();
  }, [hasOlder, hasNewer, loadingOlder, loadingNewer, onLoadOlder, onLoadNewer, onAtBottomChange]);

  // Content shorter than the viewport never scrolls: page until it fills (or history ends).
  useEffect(() => {
    if (positioned.current) check();
  }, [check, rows.length]);

  const virtualItems = virtualizer.getVirtualItems();
  const firstVisible = virtualItems.find((v) => items[v.index]?.kind === 'row');
  const lastVisible = [...virtualItems].reverse().find((v) => items[v.index]?.kind === 'row');
  const rangeStart = firstVisible
    ? (items[firstVisible.index] as Extract<Item, { kind: 'row' }>).rowIndex
    : -1;
  const rangeEnd = lastVisible
    ? (items[lastVisible.index] as Extract<Item, { kind: 'row' }>).rowIndex
    : -1;
  useEffect(() => {
    onRangeChange?.({ start: rangeStart, end: rangeEnd });
  }, [rangeStart, rangeEnd, onRangeChange]);

  const focusItem = useCallback(
    (index: number) => {
      const item = items[index];
      if (!item || item.kind !== 'row') return;
      setFocusKey(item.key);
      virtualizer.scrollToIndex(index, { align: 'auto' });
      requestAnimationFrame(() => {
        const el = scrollRef.current?.querySelector<HTMLElement>(
          `[data-row-key="${CSS.escape(item.key)}"] article`,
        );
        el?.focus({ preventScroll: true });
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- items is derived from rows
    [rows, virtualizer],
  );

  useImperativeHandle(
    ref,
    () => ({
      scrollToEnd: () => virtualizer.scrollToEnd(),
      scrollToKey: (key, align = 'center') => {
        const i = indexOfKey(key);
        if (i >= 0) virtualizer.scrollToIndex(i, { align });
      },
      focusLast: () => {
        const last = items.findLastIndex((i) => i.kind === 'row');
        if (last >= 0) focusItem(last);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- items is derived from rows
    [rows, virtualizer, focusItem],
  );

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.tagName !== 'ARTICLE') return;
    const key = target.closest<HTMLElement>('[data-row-key]')?.dataset.rowKey;
    const index = indexOfKey(key);
    if (index < 0) return;
    const rowIdx = items.map((it, i) => (it.kind === 'row' ? i : -1)).filter((i) => i >= 0);
    const pos = rowIdx.indexOf(index);
    let next: number | undefined;
    switch (e.key) {
      case 'ArrowUp':
      case 'PageUp':
        next = rowIdx[pos - 1];
        if (next === undefined && hasOlder) onLoadOlder();
        break;
      case 'ArrowDown':
      case 'PageDown':
        next = rowIdx[pos + 1];
        break;
      case 'Home':
        next = rowIdx[0];
        break;
      case 'End':
        next = rowIdx.at(-1);
        break;
      default:
        return;
    }
    e.preventDefault();
    if (next !== undefined) focusItem(next);
  };

  return (
    <div
      ref={scrollRef}
      onScroll={check}
      className={cn('relative min-h-0 flex-1 overflow-y-auto overscroll-contain', className)}
    >
      <div
        role="feed"
        aria-label={label}
        aria-busy={loadingOlder || loadingNewer}
        onKeyDown={onKeyDown}
        onFocus={(e) => {
          const target = e.target as HTMLElement;
          if (target.tagName !== 'ARTICLE') return;
          const key = target.closest<HTMLElement>('[data-row-key]')?.dataset.rowKey;
          if (key) setFocusKey(key);
        }}
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualItems.map((v) => {
          const item = items[v.index]!;
          return (
            <div
              key={v.key}
              ref={virtualizer.measureElement}
              data-index={v.index}
              data-row-key={item.key}
              className="absolute left-0 top-0 w-full"
              style={{ transform: `translateY(${v.start}px)` }}
            >
              {item.kind === 'row' ? (
                renderRow(item.row, { tabbable: item.key === tabbableKey, index: item.rowIndex })
              ) : item.key === '__header' ? (
                header
              ) : (
                <div className="flex h-10 items-center justify-center text-fg-muted">
                  <Spinner />
                  <span className="sr-only">{busyLabel}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
});
