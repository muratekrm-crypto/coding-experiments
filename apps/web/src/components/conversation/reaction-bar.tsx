'use client';

import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { displayEmoji } from './emoji-data';
import { EmojiPickerButton } from './emoji-picker';

/** One reaction group, as returned by the chat / comments APIs. */
export interface ReactionGroup {
  emoji: string;
  count: number;
  /** First reactors (the API returns at most 20). */
  userIds: readonly string[];
  /** Whether the current user reacted with this emoji. */
  reacted: boolean;
}

export interface ReactionBarProps {
  reactions: readonly ReactionGroup[];
  /** Toggle the current user's reaction (`on` = add). */
  onToggle: (emoji: string, on: boolean) => void;
  /** False renders read-only counts (e.g. viewers, archived channels). Default true. */
  canReact?: boolean;
  /** Names for the "reacted by" tooltip; unknown ids are summarized as "others". */
  resolveName?: (userId: string) => string | undefined;
  /** Show the "add reaction" picker button (default true when there are reactions). */
  showAdd?: boolean;
  className?: string;
}

/**
 * Grouped reactions with counts. Each group is a toggle button (`aria-pressed` = reacted by
 * me) with an accessible name such as "👍 3 reactions, including you".
 */
export function ReactionBar({
  reactions,
  onToggle,
  canReact = true,
  resolveName,
  showAdd = true,
  className,
}: ReactionBarProps) {
  const t = useT();
  if (reactions.length === 0) return null;

  const reactedBy = (r: ReactionGroup): string => {
    const names = r.userIds.map((id) => resolveName?.(id)).filter((n): n is string => !!n);
    const others = Math.max(0, r.count - names.length);
    if (names.length === 0) return t('chat.reactions.count', { count: r.count });
    return others > 0
      ? t('chat.reactions.byOthers', { names: names.join(', '), count: others })
      : t('chat.reactions.by', { names: names.join(', ') });
  };

  return (
    <div
      role="group"
      aria-label={t('chat.reactions.group')}
      className={cn('flex flex-wrap items-center gap-1', className)}
    >
      {reactions.map((r) => {
        const emoji = displayEmoji(r.emoji);
        const label = r.reacted
          ? t('chat.reactions.labelMine', { emoji, count: r.count })
          : t('chat.reactions.label', { emoji, count: r.count });
        return (
          <button
            key={r.emoji}
            type="button"
            aria-pressed={r.reacted}
            aria-label={label}
            title={reactedBy(r)}
            disabled={!canReact}
            onClick={() => onToggle(r.emoji, !r.reacted)}
            className={cn(
              'inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs tabular-nums transition-colors',
              r.reacted
                ? 'border-accent bg-accent-soft font-semibold text-accent'
                : 'border-border bg-surface-2 text-fg-muted hover:border-border-strong',
              'disabled:cursor-default disabled:hover:border-border',
            )}
          >
            <span aria-hidden="true" className="text-sm leading-none">
              {emoji}
            </span>
            <span aria-hidden="true">{r.count}</span>
          </button>
        );
      })}
      {canReact && showAdd ? (
        <EmojiPickerButton
          label={t('chat.reactions.add')}
          onSelect={(emoji) => {
            const existing = reactions.find((r) => displayEmoji(r.emoji) === emoji);
            if (!existing?.reacted) onToggle(existing?.emoji ?? emoji, true);
          }}
          className="h-6 w-6 rounded-full"
        />
      ) : null}
    </div>
  );
}
