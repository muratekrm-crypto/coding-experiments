'use client';

import type { SpaceDto } from '@nexus/shared/schemas';
import { useState } from 'react';
import { toast } from 'sonner';
import { useDocActions } from '@/lib/api/hooks/docs';
import { errorMessage } from '@/lib/errors';
import { useI18n } from '@/lib/i18n';
import { Button } from '../ui/button';
import { useConfirm } from '../ui/confirm';
import { Dialog, DialogContent, DialogFooter } from '../ui/dialog';
import { Field, FormError, Input, Textarea } from '../ui/field';

type Visibility = SpaceDto['visibility'];

function VisibilityChoice({
  value,
  onChange,
}: {
  value: Visibility;
  onChange: (v: Visibility) => void;
}) {
  const { t } = useI18n();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-[13px] font-medium">{t('docs.visibility')}</legend>
      {(['PUBLIC', 'PRIVATE'] as const).map((v) => (
        <label key={v} className="flex cursor-pointer items-start gap-2 text-sm">
          <input
            type="radio"
            name="space-visibility"
            value={v}
            checked={value === v}
            onChange={() => onChange(v)}
            className="mt-0.5 accent-accent"
          />
          <span className="flex flex-col font-medium">
            {t(`docs.visibilityValues.${v}`)}
            <span className="text-xs font-normal text-subtle">
              {t(`docs.visibilityHints.${v}`)}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** New space: name, optional description and who can see it. */
export function CreateSpaceDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (space: SpaceDto) => void;
}) {
  const { t } = useI18n();
  const { createSpace } = useDocActions();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('PUBLIC');
  const reset = () => {
    setName('');
    setDescription('');
    setVisibility('PUBLIC');
    createSpace.reset();
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent title={t('docs.newSpace')}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            createSpace.mutate(
              {
                name: name.trim(),
                ...(description.trim() ? { description: description.trim() } : {}),
                visibility,
              },
              {
                onSuccess: (space) => {
                  reset();
                  onOpenChange(false);
                  onCreated?.(space);
                },
              },
            );
          }}
        >
          <FormError message={createSpace.error ? errorMessage(createSpace.error, t) : null} />
          <Field label={t('docs.spaceName')} required>
            {(p) => (
              <Input
                {...p}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={120}
                data-autofocus
              />
            )}
          </Field>
          <Field label={t('docs.spaceDescription')} hint={t('common.optional')}>
            {(p) => (
              <Textarea
                {...p}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
                rows={2}
              />
            )}
          </Field>
          <VisibilityChoice value={visibility} onChange={setVisibility} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={createSpace.isPending}
              disabled={!name.trim()}
            >
              {t('common.create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Rename, describe, re-scope or archive a space (space and org admins). */
export function SpaceSettingsDialog({
  space,
  open,
  onOpenChange,
}: {
  space: SpaceDto;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const { updateSpace, archiveSpace } = useDocActions();
  const [name, setName] = useState(space.name);
  const [description, setDescription] = useState(space.description ?? '');
  const [visibility, setVisibility] = useState<Visibility>(space.visibility);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={t('docs.spaceSettings')}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            updateSpace.mutate(
              {
                id: space.id,
                name: name.trim(),
                description: description.trim() || null,
                visibility,
              },
              {
                onSuccess: () => {
                  toast.success(t('common.saved'));
                  onOpenChange(false);
                },
              },
            );
          }}
        >
          <FormError message={updateSpace.error ? errorMessage(updateSpace.error, t) : null} />
          <Field label={t('docs.spaceName')} required>
            {(p) => (
              <Input
                {...p}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={120}
                data-autofocus
              />
            )}
          </Field>
          <Field label={t('docs.spaceDescription')} hint={t('common.optional')}>
            {(p) => (
              <Textarea
                {...p}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
                rows={2}
              />
            )}
          </Field>
          <VisibilityChoice value={visibility} onChange={setVisibility} />
          <DialogFooter>
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              loading={archiveSpace.isPending}
              onClick={async () => {
                const ok = await confirm({
                  title: t('docs.archiveSpaceTitle', { name: space.name }),
                  description: t('docs.archiveSpaceBody'),
                  confirmLabel: t('docs.archiveSpace'),
                  danger: true,
                });
                if (!ok) return;
                archiveSpace.mutate(
                  { id: space.id, archived: true },
                  {
                    onSuccess: () => {
                      toast.success(t('docs.spaceArchived'));
                      onOpenChange(false);
                    },
                    onError: (err) => toast.error(errorMessage(err, t)),
                  },
                );
              }}
            >
              {t('docs.archiveSpace')}
            </Button>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={updateSpace.isPending}
              disabled={!name.trim()}
            >
              {t('common.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
