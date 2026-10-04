'use client';

import { Bot, GitCommitHorizontal, Plug, Settings2 } from 'lucide-react';
import Link from 'next/link';
import { memo, useId, useMemo } from 'react';
import { orgUrl } from '@nexus/shared';
import { RelativeTime } from '@/components/conversation';
import { Avatar } from '@/components/ui/avatar';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import {
  describeActivity,
  lineSegments,
  type Activity,
  type ActivityActor,
  type ActivityLine,
  type ActivityLookups,
} from './format';

function ActorIcon({ actor }: { actor: ActivityActor }) {
  const cls = 'h-5 w-5 shrink-0 rounded-full bg-surface-2 p-0.5 text-fg-muted';
  if (actor.user)
    return (
      <Avatar
        name={actor.user.name}
        src={actor.user.avatarUrl}
        id={actor.user.id}
        size={20}
        decorative
        className="shrink-0"
      />
    );
  if (actor.kind === 'automation') return <Bot aria-hidden="true" className={cls} />;
  if (actor.kind === 'integration') return <Plug aria-hidden="true" className={cls} />;
  return <Settings2 aria-hidden="true" className={cls} />;
}

function Segments({ line }: { line: ActivityLine }) {
  const t = useT();
  return (
    <>
      {lineSegments(line, t).map((s, i) =>
        typeof s === 'string' ? (
          <span key={i}>{s}</span>
        ) : s.external ? (
          <a
            key={i}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="font-medium text-fg underline-offset-2 hover:underline"
          >
            {s.label}
          </a>
        ) : (
          <Link
            key={i}
            href={s.href}
            className="font-medium text-fg underline-offset-2 hover:underline"
          >
            {s.label}
          </Link>
        ),
      )}
    </>
  );
}

/**
 * One history entry as a feed article: actor (avatar, or an icon for automation / system /
 * integrations), one sentence per change with links, relative time (absolute in the tooltip)
 * and pushed commits. `showEntity` prefixes the item the entry is about (aggregated feeds).
 */
export const ActivityEntry = memo(function ActivityEntry({
  entry,
  lookups,
  showEntity = false,
  position,
}: {
  entry: Activity;
  lookups: ActivityLookups;
  showEntity?: boolean;
  position?: { index: number; total: number };
}) {
  const t = useT();
  const { org } = useOrg();
  const labelId = useId();
  const d = useMemo(() => describeActivity(entry, { t, lookups }), [entry, t, lookups]);
  const [first, ...rest] = d.lines;
  const entity =
    showEntity && entry.entity ? (
      entry.entity.path ? (
        <Link
          href={orgUrl(org.slug, entry.entity.path)}
          className="mr-1 inline-flex max-w-[16rem] items-baseline gap-1 rounded border border-border px-1 font-medium text-fg hover:border-border-strong"
        >
          {entry.entity.identifier ? (
            // The space separates identifier and title in the link's accessible name (the
            // flex gap only separates them visually).
            <>
              <span className="shrink-0 whitespace-nowrap font-mono text-xs">
                {entry.entity.identifier}
              </span>{' '}
            </>
          ) : null}
          <span className="truncate">{entry.entity.title}</span>
        </Link>
      ) : (
        <span className="mr-1 font-medium text-fg">{entry.entity.title}</span>
      )
    ) : null;

  return (
    <article
      tabIndex={-1}
      aria-labelledby={labelId}
      aria-posinset={position?.index}
      aria-setsize={position?.total}
      data-activity-id={entry.id}
      className="flex gap-2.5 rounded-lg px-3 py-1.5 text-sm text-fg-muted outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <span className="mt-0.5 inline-flex w-7 shrink-0 justify-center">
        <ActorIcon actor={d.actor} />
      </span>
      <div className="min-w-0 flex-1">
        <p id={labelId} className="break-words">
          {entity}
          <span className="font-medium text-fg">{d.actor.name}</span>{' '}
          {first ? <Segments line={first} /> : null}
          <span aria-hidden="true"> · </span>
          <RelativeTime value={entry.createdAt} className="whitespace-nowrap text-xs" />
        </p>
        {rest.length > 0 ? (
          <ul className="mt-0.5 flex list-disc flex-col gap-0.5 pl-5">
            {rest.map((l, i) => (
              <li key={i}>
                <Segments line={l} />
              </li>
            ))}
          </ul>
        ) : null}
        {d.commits.length > 0 ? (
          <ul aria-label={t('activity.commits')} className="mt-1 flex flex-col gap-0.5 text-xs">
            {d.commits.map((c) => (
              <li key={c.sha} className="flex min-w-0 items-center gap-1.5">
                <GitCommitHorizontal aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                {c.href ? (
                  <a
                    href={c.href}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="font-mono text-fg hover:underline"
                  >
                    {c.sha.slice(0, 7)}
                  </a>
                ) : (
                  <code className="font-mono text-fg">{c.sha.slice(0, 7)}</code>
                )}
                <span className={cn('truncate', !c.message && 'sr-only')}>{c.message}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </article>
  );
});
