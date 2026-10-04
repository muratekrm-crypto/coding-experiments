'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { ApiError } from '@/lib/api/client';
import { useCreateSpace } from '@/lib/api/docs';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { IconPicker } from './icon-picker';

/** Create a space: name, icon, description and visibility (public | private). */
export function CreateSpaceDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const create = useCreateSpace();
  const radioName = useId();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const reset = () => {
    setName('');
    setIcon(null);
    setDescription('');
    setVisibility('public');
    setErrors({});
    setFormError(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrors({ name: t('common.required') });
      return;
    }
    create.mutate(
      {
        name: name.trim(),
        icon,
        description: description.trim() || null,
        visibility,
      },
      {
        onSuccess: (space) => {
          onOpenChange(false);
          reset();
          router.push(orgUrl(org.slug, orgRoutes.space(space.id)));
        },
        onError: (err) => {
          if (err instanceof ApiError) {
            setErrors(err.fieldErrors());
            setFormError(err.message);
          } else setFormError(t('common.unknownError'));
        },
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
      title={t('docs.spaces.createTitle')}
    >
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <FormError message={formError} />
        <div className="flex items-end gap-2">
          <IconPicker
            value={icon}
            onChange={setIcon}
            label={t('docs.icon.choose')}
            trigger={
              <Button
                variant="outline"
                size="icon"
                aria-label={icon ? t('docs.icon.change') : t('docs.icon.add')}
                className="h-9 w-9 text-lg"
              >
                <span aria-hidden="true">{icon ?? '📁'}</span>
              </Button>
            }
          />
          <Field label={t('docs.spaces.name')} error={errors.name} required className="flex-1">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              autoFocus
            />
          </Field>
        </div>
        <Field label={t('docs.spaces.description')} error={errors.description}>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={500}
          />
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">{t('docs.spaces.visibility')}</legend>
          {(['public', 'private'] as const).map((v) => (
            <label
              key={v}
              className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-2 text-sm has-[:checked]:border-accent"
            >
              <input
                type="radio"
                name={radioName}
                value={v}
                checked={visibility === v}
                onChange={() => setVisibility(v)}
                className="mt-1"
              />
              <span>
                <span className="block font-medium">{t(`docs.spaces.${v}`)}</span>
                <span className="block text-xs text-fg-muted">{t(`docs.spaces.${v}Help`)}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={create.isPending}>
            {t('docs.spaces.create')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
