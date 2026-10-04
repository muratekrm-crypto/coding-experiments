'use client';

import { Avatar } from '@/components/ui/avatar';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';

export interface ChipUser {
  id: string;
  name: string;
  avatarUrl?: string | null;
}

/** Avatar + name. `status` adds a presence dot (with a text alternative, not color alone). */
export function UserChip({
  user,
  size = 20,
  status,
  className,
}: {
  user: ChipUser;
  size?: number;
  status?: 'online' | 'idle' | 'offline';
  className?: string;
}) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5', className)}>
      <span className="relative inline-flex shrink-0">
        <Avatar name={user.name} src={user.avatarUrl} id={user.id} size={size} decorative />
        {status ? <PresenceDot status={status} /> : null}
      </span>
      <span className="truncate">{user.name}</span>
    </span>
  );
}

/**
 * Presence indicator: filled dot = online, hollow ring = idle, no dot = offline. The shape
 * differs per state and a visually hidden label carries the meaning.
 */
export function PresenceDot({
  status,
  className,
}: {
  status: 'online' | 'idle' | 'offline';
  className?: string;
}) {
  const t = useT();
  if (status === 'offline') return <span className="sr-only">{t('chat.presence.offline')}</span>;
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'absolute -bottom-0.5 -right-0.5 block h-2.5 w-2.5 rounded-full border-2 border-bg-subtle',
          status === 'online' ? 'bg-success' : 'bg-bg-subtle ring-2 ring-inset ring-warning',
          className,
        )}
      />
      <span className="sr-only">{t(`chat.presence.${status}`)}</span>
    </>
  );
}

/** Overlapping avatars (e.g. thread participants) with a "+N" overflow. */
export function AvatarStack({
  users,
  max = 3,
  size = 20,
  className,
}: {
  users: readonly ChipUser[];
  max?: number;
  size?: number;
  className?: string;
}) {
  const shown = users.slice(0, max);
  const extra = users.length - shown.length;
  return (
    <span
      className={cn('inline-flex items-center', className)}
      aria-label={users.map((u) => u.name).join(', ')}
      role="img"
    >
      {shown.map((u, i) => (
        <span key={u.id} className={cn('rounded-full ring-2 ring-bg', i > 0 && '-ml-1.5')}>
          <Avatar name={u.name} src={u.avatarUrl} id={u.id} size={size} decorative />
        </span>
      ))}
      {extra > 0 ? (
        <span
          aria-hidden="true"
          className="-ml-1.5 inline-flex items-center justify-center rounded-full bg-surface-2 text-[10px] font-medium text-fg-muted ring-2 ring-bg"
          style={{ width: size, height: size }}
        >
          +{extra}
        </span>
      ) : null}
    </span>
  );
}
