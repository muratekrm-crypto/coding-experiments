'use client';

import type { Visibility } from '@nexus/shared';
import type { teamsContract } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { SettingsSection } from '@/components/settings/settings-nav';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { http, orgPath } from '@/lib/api/client';
import { dataKeys, useTeams } from '@/lib/api/org-data';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { adminKeys } from '../queries';
import { errorMessage, formErrors } from '../shared';
import { normalizeTeamKey, validateTeamKey } from '../lib/team-key';
import { teamContext } from './team-context';
import {
  TeamColorField,
  TeamKeyField,
  teamConflictField,
  VisibilityField,
} from './team-form-fields';

type Team = teamsContract.Team;

export function TeamGeneral({ team }: { team: Team }) {
  const t = useT();
  const { can } = useOrg();
  const ctx = teamContext(team);
  const editable = can('update', { kind: 'team', team: ctx });
  const canArchive = can('delete', { kind: 'team', team: ctx });
  return (
    <div className="flex flex-col gap-6">
      <SettingsSection title={t('admin.teams.tabs.general')}>
        <TeamGeneralForm key={team.updatedAt} team={team} editable={editable} />
      </SettingsSection>
      {canArchive ? (
        <SettingsSection title={t('settings.dangerZone')}>
          <ArchiveControls team={team} />
        </SettingsSection>
      ) : null}
    </div>
  );
}

function TeamGeneralForm({ team, editable }: { team: Team; editable: boolean }) {
  const t = useT();
  const queryClient = useQueryClient();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const allTeams = useTeams({ includeArchived: true });
  const [name, setName] = useState(team.name);
  const [key, setKey] = useState(team.key);
  const [description, setDescription] = useState(team.description ?? '');
  const [icon, setIcon] = useState(team.icon ?? '');
  const [color, setColor] = useState(team.color ?? '#6366f1');
  const [visibility, setVisibility] = useState<Visibility>(team.visibility);
  const keyProblem = validateTeamKey(
    key,
    (allTeams.data ?? []).filter((x) => x.id !== team.id).map((x) => x.key),
    team.key,
  );

  const save = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {};
      if (name.trim() !== team.name) body.name = name.trim();
      if (normalizeTeamKey(key) !== team.key) body.key = normalizeTeamKey(key);
      if ((description.trim() || null) !== team.description)
        body.description = description.trim() || null;
      if ((icon.trim() || null) !== team.icon) body.icon = icon.trim() || null;
      if (color !== team.color) body.color = color;
      if (visibility !== team.visibility) body.visibility = visibility;
      // Nothing changed: the API rejects empty updates, and there is nothing to save.
      if (Object.keys(body).length === 0) return Promise.resolve({ data: team });
      return http.patch<{ data: Team }>(orgPath(orgId, 'teams', team.id), body);
    },
    onSuccess: async (res) => {
      queryClient.setQueryData(adminKeys.team(orgId, team.id), res.data);
      await queryClient.invalidateQueries({ queryKey: dataKeys.teams(orgId) });
      toast.success(t('settings.saved'));
    },
  });
  const { fields, form } = formErrors(save.error, t);
  const conflict = teamConflictField(save.error);
  const keyChanged = normalizeTeamKey(key) !== team.key;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (keyProblem || !name.trim()) return;
    save.mutate();
  };

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="sm:col-span-2">
        <FormError message={conflict ? null : form} />
      </div>
      <Field
        label={t('admin.teams.name')}
        required
        error={fields.name ?? (conflict === 'name' ? save.error?.message : undefined)}
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          disabled={!editable}
        />
      </Field>
      <TeamKeyField
        value={key}
        onChange={setKey}
        disabled={!editable}
        problem={keyProblem}
        serverError={fields.key ?? (conflict === 'key' ? save.error?.message : undefined)}
        description={keyChanged ? t('admin.teams.keyChangeWarning') : t('admin.teams.keyHint')}
      />
      <Field
        label={t('admin.teams.description')}
        error={fields.description}
        className="sm:col-span-2"
      >
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={2000}
          rows={3}
          disabled={!editable}
        />
      </Field>
      <Field
        label={t('admin.teams.icon')}
        description={t('admin.teams.iconHint')}
        error={fields.icon}
      >
        <Input
          value={icon}
          onChange={(e) => setIcon(e.target.value)}
          maxLength={16}
          className="w-24"
          disabled={!editable}
        />
      </Field>
      <TeamColorField value={color} onChange={setColor} error={fields.color} disabled={!editable} />
      <div className="sm:col-span-2">
        <VisibilityField value={visibility} onChange={setVisibility} disabled={!editable} />
      </div>
      {editable ? (
        <div className="sm:col-span-2">
          <Button
            type="submit"
            variant="primary"
            loading={save.isPending}
            disabled={keyProblem !== null || !name.trim()}
          >
            {t('common.save')}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-fg-muted sm:col-span-2">{t('admin.common.readOnly')}</p>
      )}
    </form>
  );
}

function ArchiveControls({ team }: { team: Team }) {
  const t = useT();
  const queryClient = useQueryClient();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const [open, setOpen] = useState(false);
  const archived = !!team.archivedAt;
  const toggle = useMutation({
    mutationFn: () =>
      http.post<{ data: Team }>(
        orgPath(orgId, 'teams', team.id, archived ? 'unarchive' : 'archive'),
      ),
    onSuccess: async (res) => {
      setOpen(false);
      queryClient.setQueryData(adminKeys.team(orgId, team.id), res.data);
      await queryClient.invalidateQueries({ queryKey: dataKeys.teams(orgId) });
      toast.success(archived ? t('admin.teams.unarchived') : t('admin.teams.archivedToast'));
    },
  });
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">
            {archived ? t('admin.teams.unarchive') : t('admin.teams.archive')}
          </p>
          <p className="text-sm text-fg-muted">
            {archived ? t('admin.teams.unarchiveBody') : t('admin.teams.archiveBody')}
          </p>
        </div>
        <Button
          variant="outline"
          leftIcon={
            archived ? (
              <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Archive className="h-4 w-4" aria-hidden="true" />
            )
          }
          onClick={() => setOpen(true)}
        >
          {archived ? t('admin.teams.unarchive') : t('admin.teams.archive')}
        </Button>
      </div>
      <p className="text-xs text-fg-muted">{t('admin.teams.deleteUnsupported')}</p>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        destructive={false}
        title={`${archived ? t('admin.teams.unarchive') : t('admin.teams.archive')}: ${team.name}`}
        body={archived ? t('admin.teams.unarchiveBody') : t('admin.teams.archiveBody')}
        confirmLabel={archived ? t('admin.teams.unarchive') : t('admin.teams.archive')}
        pending={toggle.isPending}
        onConfirm={() => toggle.mutate()}
      >
        <FormError message={toggle.error ? errorMessage(toggle.error, t) : null} />
      </ConfirmDialog>
    </div>
  );
}
