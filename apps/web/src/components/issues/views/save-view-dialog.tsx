'use client';

import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useCreateView } from '@/lib/api/views';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import type { ViewConfig } from '../view-state';

/** "Save as view": name + sharing; creates the view and opens it. */
export function SaveViewDialog({
  open,
  onOpenChange,
  config,
  teamId,
  projectId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config: ViewConfig;
  teamId?: string | null;
  projectId?: string | null;
}) {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const create = useCreateView();
  const [name, setName] = useState('');
  const [shared, setShared] = useState(false);
  const sharedId = useId();
  const errors = create.error instanceof ApiError ? create.error.fieldErrors() : {};
  const submit = () => {
    if (!name.trim()) return;
    create.mutate(
      { name: name.trim(), teamId: teamId ?? null, projectId: projectId ?? null, shared, config },
      {
        onSuccess: (view) => {
          toast.success(t('issues.views.saved', { name: view.name }));
          onOpenChange(false);
          setName('');
          router.push(orgUrl(org.slug, orgRoutes.view(view.id)));
        },
      },
    );
  };
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('issues.views.saveTitle')}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            loading={create.isPending}
            disabled={!name.trim()}
            onClick={submit}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label={t('issues.views.name')} error={errors.name ?? null} required>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus />
        </Field>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={sharedId} className="text-sm">
            {teamId ? t('issues.views.shared') : t('issues.views.sharedOrg')}
          </label>
          <Switch id={sharedId} checked={shared} onCheckedChange={setShared} />
        </div>
        <FormError
          message={
            create.error instanceof ApiError && !Object.keys(errors).length
              ? create.error.message
              : null
          }
        />
      </form>
    </Dialog>
  );
}
