'use client';

import { orgRoutes, orgUrl, suggestTeamKey, type Visibility } from '@nexus/shared';
import type { teamsContract } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { http, orgPath } from '@/lib/api/client';
import { dataKeys, useTeams } from '@/lib/api/org-data';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { formErrors } from '../shared';
import { normalizeTeamKey, validateTeamKey } from '../lib/team-key';
import {
  TeamColorField,
  TeamKeyField,
  teamConflictField,
  VisibilityField,
} from './team-form-fields';

const DEFAULT_COLOR = '#6366f1';

export function CreateTeamDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <CreateTeamDialogInner
      // Remount per opening so the form starts empty every time.
      key={open ? 'open' : 'closed'}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
}

function CreateTeamDialogInner({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const allTeams = useTeams({ includeArchived: true });
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [keyTouched, setKeyTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('');
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [visibility, setVisibility] = useState<Visibility>('public');

  const effectiveKey = keyTouched ? key : name.trim() ? suggestTeamKey(name) : '';
  const keyProblem = validateTeamKey(
    effectiveKey,
    (allTeams.data ?? []).map((team) => team.key),
  );

  const create = useMutation({
    mutationFn: () =>
      http.post<{ data: teamsContract.Team }>(orgPath(orgId, 'teams'), {
        name: name.trim(),
        key: normalizeTeamKey(effectiveKey),
        description: description.trim() || null,
        icon: icon.trim() || null,
        color,
        visibility,
      }),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: dataKeys.teams(orgId) });
      toast.success(t('admin.teams.created', { name: res.data.name }));
      onOpenChange(false);
      router.push(orgUrl(org.slug, orgRoutes.settings(`teams/${res.data.id}`)));
    },
  });
  const { fields, form } = formErrors(create.error, t);
  const conflict = teamConflictField(create.error);
  const showKeyProblem = (keyTouched || name.trim().length > 0) && keyProblem !== null;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (keyProblem) {
      setKeyTouched(true);
      setKey(effectiveKey);
      return;
    }
    create.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t('admin.teams.create')}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={conflict ? null : form} />
        <Field
          label={t('admin.teams.name')}
          required
          error={fields.name ?? (conflict === 'name' ? create.error?.message : undefined)}
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            autoFocus
            autoComplete="off"
          />
        </Field>
        <TeamKeyField
          value={effectiveKey}
          onChange={(k) => {
            setKeyTouched(true);
            setKey(k);
          }}
          problem={showKeyProblem ? keyProblem : null}
          serverError={fields.key ?? (conflict === 'key' ? create.error?.message : undefined)}
        />
        <Field label={t('admin.teams.description')} error={fields.description}>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={2000}
            rows={2}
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
          />
        </Field>
        <TeamColorField value={color} onChange={setColor} error={fields.color} />
        <VisibilityField value={visibility} onChange={setVisibility} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={create.isPending}
            disabled={!name.trim() || keyProblem !== null}
          >
            {t('admin.teams.create')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
