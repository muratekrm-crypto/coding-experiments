'use client';

import Link from 'next/link';
import { memo, useMemo } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { RichTextView } from '@/components/editor';
import { cn } from '@/lib/utils/cn';
import { bodyToDoc, type MentionResolver } from './logic/body';

/**
 * Renders a plain-text message body (Markdown-like subset + `<@id>` mention tokens) through the
 * safe RichTextView. Mentions link to the person; mentions of the current user are highlighted
 * (with a visually hidden "(you)" so the highlight is not conveyed by color alone).
 */
export const MessageBody = memo(function MessageBody({
  body,
  myUserId,
  resolveName,
  orgSlug,
  youLabel,
  className,
}: {
  body: string;
  myUserId: string;
  resolveName: MentionResolver;
  orgSlug: string;
  youLabel: string;
  className?: string;
}) {
  const doc = useMemo(() => bodyToDoc(body, resolveName), [body, resolveName]);
  return (
    <RichTextView
      doc={doc}
      className={cn('break-words [&>*+*]:mt-1! [&_pre]:my-1', className)}
      renderMention={(attrs) => {
        const me = attrs.id === myUserId;
        return (
          <Link
            href={orgUrl(orgSlug, orgRoutes.person(attrs.id))}
            className={cn(
              'mention no-underline!',
              me && 'bg-warning-soft! text-warning! ring-1 ring-warning/40',
            )}
            data-kind="user"
            data-mention-me={me || undefined}
          >
            @{attrs.label}
            {me ? <span className="sr-only"> ({youLabel})</span> : null}
          </Link>
        );
      }}
    />
  );
});
