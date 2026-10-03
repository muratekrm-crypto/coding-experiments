'use client';

import { ASSIGNABLE_ORG_ROLES, type AssignableOrgRole } from '@nexus/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import { ApiError, http, orgPath } from '@/lib/api/client';
import { useT } from '@/lib/i18n/provider';
import { orgKeys, useOrg } from '@/lib/org/org-provider';

export function InviteDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const t = useT();
  const { org } = useOrg();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AssignableOrgRole>('member');
  const roles = ASSIGNABLE_ORG_ROLES.filter(
    (r) => org.role === 'owner' || org.role === 'admin' || r !== 'admin',
  );
  const invite = useMutation({
    mutationFn: () => http.post(orgPath(org.organizationId, 'invitations'), { email, role }),
    onSuccess: () => {
      toast.success(t('settings.inviteSent', { email }));
      setEmail('');
      void queryClient.invalidateQueries({ queryKey: orgKeys.invitations(org.organizationId) });
      onOpenChange(false);
    },
  });
  const err = invite.error instanceof ApiError ? invite.error : null;
  const fields = err?.fieldErrors() ?? {};
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    invite.mutate();
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t('settings.inviteMember')}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={err && !Object.keys(fields).length ? err.message : null} />
        <Field label={t('settings.email')} required error={fields.email}>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </Field>
        <Field label={t('settings.role')} description={t(`settings.roleDescriptions.${role}`)}>
          <Select
            value={role}
            onValueChange={setRole}
            options={roles.map((r) => ({ value: r, label: t(`settings.roles.${r}`) }))}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={invite.isPending} disabled={!email}>
            {t('settings.invite')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
