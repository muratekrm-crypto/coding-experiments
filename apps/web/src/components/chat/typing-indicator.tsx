'use client';

import { useT } from '@/lib/i18n/provider';
import { typingLabel } from './logic/typing';
import { useTypers } from './stores';

/**
 * "Ada is typing…" under the message list. The text sits in a polite live region whose content
 * only changes when the set of typers changes (signals refresh every few seconds without
 * re-announcing), so screen readers are not spammed.
 */
export function TypingIndicator({
  room,
  myUserId,
  resolveName,
}: {
  room: string;
  myUserId: string;
  resolveName: (userId: string) => string | null;
}) {
  const t = useT();
  const typers = useTypers(room).filter((id) => id !== myUserId);
  const label = typingLabel(typers.map((id) => resolveName(id) ?? t('chat.unknownUser')));
  const text =
    label.kind === 'one'
      ? t('chat.typing.one', { a: label.a })
      : label.kind === 'two'
        ? t('chat.typing.two', { a: label.a, b: label.b })
        : label.kind === 'many'
          ? t('chat.typing.many')
          : '';
  return (
    <div aria-live="polite" aria-atomic="true" className="h-5 truncate px-4 text-xs text-fg-muted">
      {text ? (
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-flex gap-0.5">
            <span className="h-1 w-1 animate-bounce rounded-full bg-fg-subtle [animation-delay:-0.2s]" />
            <span className="h-1 w-1 animate-bounce rounded-full bg-fg-subtle [animation-delay:-0.1s]" />
            <span className="h-1 w-1 animate-bounce rounded-full bg-fg-subtle" />
          </span>
          {text}
        </span>
      ) : null}
    </div>
  );
}
