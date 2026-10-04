'use client';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useT } from '@/lib/i18n/provider';

/**
 * Confirmation before moving issues to another team (used by the issue page's Team property
 * and the issue actions menu): the issue gets a new identifier, its status is mapped and
 * labels that only exist in the current team are removed.
 */
export function MoveTeamConfirm({
  open,
  onOpenChange,
  identifiers,
  teamName,
  pending = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Identifiers of the issues to move (one or more). */
  identifiers: readonly string[];
  teamName: string;
  pending?: boolean;
  onConfirm: () => void;
}) {
  const t = useT();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      destructive={false}
      title={
        identifiers.length > 1
          ? t('issues.detail.moveTeam.titleMany', { count: identifiers.length, team: teamName })
          : t('issues.detail.moveTeam.title', { identifier: identifiers[0] ?? '', team: teamName })
      }
      body={t('issues.detail.moveTeam.body', { team: teamName })}
      confirmLabel={t('issues.detail.moveTeam.confirm')}
      pending={pending}
      onConfirm={onConfirm}
    />
  );
}
