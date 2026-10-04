'use client';

import { orgRoutes, orgUrl } from '@nexus/shared';
import Link from 'next/link';
import { Avatar } from '@/components/ui/avatar';
import type { Activity } from '@/lib/api/dashboards';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { activityHref, activitySentence, fieldList } from './activity-text';

/** Activity feed entries: actor (links to their profile), sentence, changed fields, time. */
export function ActivityList({ items }: { items: readonly Activity[] }) {
  const { t, formatRelative, formatDate } = useI18n();
  const { org } = useOrg();
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((a) => {
        const sentence = activitySentence(t, a);
        const href = activityHref(org.slug, a);
        const fields = Object.keys(a.changes);
        return (
          <li key={a.id} className="flex items-start gap-2 text-sm">
            {a.actor ? (
              <Link
                href={orgUrl(org.slug, orgRoutes.person(a.actor.id))}
                className="mt-0.5 shrink-0 rounded-full"
                aria-label={a.actor.name}
              >
                <Avatar
                  name={a.actor.name}
                  src={a.actor.avatarUrl}
                  id={a.actor.id}
                  size={22}
                  decorative
                />
              </Link>
            ) : (
              <span
                aria-hidden="true"
                className="mt-0.5 h-[22px] w-[22px] shrink-0 rounded-full bg-surface-2"
              />
            )}
            <span className="flex min-w-0 flex-1 flex-col">
              {href ? (
                <Link href={href} className="hover:underline">
                  {sentence}
                </Link>
              ) : (
                <span>{sentence}</span>
              )}
              {a.action === 'updated' && fields.length ? (
                <span className="truncate text-xs text-fg-muted">
                  {t('dashboards.activity.fields', { fields: fieldList(t, fields) })}
                </span>
              ) : null}
            </span>
            <time
              dateTime={a.createdAt}
              title={formatDate(a.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
              className="shrink-0 text-xs text-fg-subtle"
            >
              {formatRelative(a.createdAt)}
            </time>
          </li>
        );
      })}
    </ul>
  );
}
