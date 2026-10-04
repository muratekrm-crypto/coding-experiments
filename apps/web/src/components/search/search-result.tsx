'use client';

import { ORG_ROLES, type OrgRole } from '@nexus/shared';
import {
  CircleDot,
  FileText,
  FolderKanban,
  Hash,
  MessageSquare,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import type { SearchHit, SearchType } from '@/lib/api/search';
import type { MessageKey, TranslateVars } from '@/lib/i18n';
import { useI18n } from '@/lib/i18n/provider';
import { Highlight } from './highlight';

export const SEARCH_TYPE_ICONS: Record<Exclude<SearchType, 'user'>, LucideIcon> = {
  issue: CircleDot,
  project: FolderKanban,
  document: FileText,
  team: Users,
  channel: Hash,
  message: MessageSquare,
};

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);

type T = (key: MessageKey, vars?: TranslateVars) => string;

/** Secondary line pieces per type (plain text, rendered as text). */
export function hitMeta(t: T, hit: SearchHit, formatRelative: (v: string) => string): string[] {
  const m = hit.meta;
  switch (hit.type) {
    case 'issue':
      return [str(m.stateName), str(m.teamKey)].filter((x): x is string => !!x);
    case 'document':
      return str(m.spaceName) ? [t('search.meta.inSpace', { space: str(m.spaceName)! })] : [];
    case 'team':
      return [str(m.key), m.visibility === 'private' ? t('search.meta.privateTeam') : null].filter(
        (x): x is string => !!x,
      );
    case 'user': {
      const role = str(m.role);
      return [
        role && (ORG_ROLES as readonly string[]).includes(role)
          ? t(`settings.roles.${role as OrgRole}`)
          : null,
        str(m.email),
      ].filter((x): x is string => !!x);
    }
    case 'channel':
      return [str(m.topic)].filter((x): x is string => !!x);
    case 'message': {
      const channel =
        str(m.channelName) && m.channelType !== 'dm' && m.channelType !== 'group_dm'
          ? `#${str(m.channelName)}`
          : t('search.meta.directMessage');
      return [
        t('search.meta.inChannel', { channel }),
        str(m.authorName) ? t('search.meta.by', { name: str(m.authorName)! }) : null,
        str(m.createdAt) ? formatRelative(str(m.createdAt)!) : null,
      ].filter((x): x is string => !!x);
    }
    default:
      return [];
  }
}

export function SearchHitIcon({ hit, size = 20 }: { hit: SearchHit; size?: number }) {
  if (hit.type === 'user') {
    return (
      <Avatar name={hit.title} src={str(hit.meta.avatarUrl)} id={hit.id} size={size} decorative />
    );
  }
  const Icon = SEARCH_TYPE_ICONS[hit.type];
  const color = hit.type === 'issue' ? str(hit.meta.stateColor) : null;
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center text-fg-muted"
      style={{
        width: size,
        height: size,
        color: color && /^#[0-9a-f]{6}$/i.test(color) ? color : undefined,
      }}
    >
      <Icon className="h-4 w-4" />
    </span>
  );
}

/** Title (highlighted) + snippet + meta line of one hit. */
export function SearchResultBody({ hit, compact = false }: { hit: SearchHit; compact?: boolean }) {
  const { t, formatRelative } = useI18n();
  const identifier = hit.type === 'issue' ? str(hit.meta.identifier) : null;
  const meta = hitMeta(t, hit, formatRelative);
  const titleHtml = str(hit.meta.titleHtml);
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="flex min-w-0 items-baseline gap-2">
        {identifier ? (
          <span className="shrink-0 font-mono text-xs text-fg-muted">{identifier}</span>
        ) : null}
        <Highlight
          html={titleHtml}
          fallback={hit.title}
          className="truncate text-sm font-medium text-fg"
        />
        {compact && meta.length ? (
          <span className="ml-auto shrink-0 truncate text-xs text-fg-subtle">{meta[0]}</span>
        ) : null}
      </span>
      {!compact && hit.snippet && hit.snippet !== titleHtml ? (
        <Highlight html={hit.snippet} className="line-clamp-2 text-sm text-fg-muted" />
      ) : null}
      {!compact && meta.length ? (
        <span className="truncate text-xs text-fg-subtle">{meta.join(' · ')}</span>
      ) : null}
    </span>
  );
}
