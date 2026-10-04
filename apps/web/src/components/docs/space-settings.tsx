'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import {
  useSpaceAction,
  useSpaceMemberMutations,
  useSpaceMembers,
  useUpdateSpace,
  type Space,
} from '@/lib/api/docs';
import { useMembers } from '@/lib/api/org-data';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { IconPicker } from './icon-picker';

/** Space administration: details, visibility, members and roles, archive. */
export function SpaceSettings({ space }: { space: Space }) {
  return (
    <div className="flex flex-col gap-8">
      <SpaceDetailsForm key={space.updatedAt} space={space} />
      <SpaceMembers space={space} />
      <SpaceDanger space={space} />
    </div>
  );
}

function SpaceDetailsForm({ space }: { space: Space }) {
  const t = useT();
  const update = useUpdateSpace(space.id);
  const radioName = useId();
  const [name, setName] = useState(space.name);
  const [icon, setIcon] = useState<string | null>(space.icon);
  const [description, setDescription] = useState(space.description ?? '');
  const [visibility, setVisibility] = useState(space.visibility);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrors({ name: t('common.required') });
      return;
    }
    update.mutate(
      { name: name.trim(), icon, description: description.trim() || null, visibility },
      {
        onSuccess: () => {
          setErrors({});
          setFormError(null);
          toast.success(t('docs.space.saved'));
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
    <section aria-labelledby="space-details" className="flex flex-col gap-4">
      <h2 id="space-details" className="text-base font-semibold">
        {t('docs.space.details')}
      </h2>
      <form className="flex max-w-xl flex-col gap-4" onSubmit={submit} noValidate>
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
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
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
            <label key={v} className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                name={radioName}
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
        <div>
          <Button type="submit" variant="primary" loading={update.isPending}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </section>
  );
}

function SpaceMembers({ space }: { space: Space }) {
  const t = useT();
  const router = useRouter();
  const { org, can } = useOrg();
  const { user } = useAuth();
  const members = useSpaceMembers(space.id);
  const orgMembers = useMembers();
  const { add, setRole, remove } = useSpaceMemberMutations(space.id);
  const [newUser, setNewUser] = useState('');
  const [newRole, setNewRole] = useState<'member' | 'admin'>('member');
  const [removing, setRemoving] = useState<{ userId: string; name: string } | null>(null);
  const list = members.data ?? [];
  const inSpace = new Set(list.map((m) => m.userId));
  const candidates = (orgMembers.data ?? []).filter((m) => !inSpace.has(m.userId));
  const fail = (err: unknown) =>
    toast.error(err instanceof ApiError ? err.message : t('common.unknownError'));
  // Removing yourself is leaving the space: say what you lose and leave its pages afterwards.
  const leaving = removing !== null && removing.userId === user?.id;
  const keepsAccess = can('read', {
    kind: 'space',
    space: { visibility: space.visibility, spaceRole: null, archived: !!space.archivedAt },
    isCreator: false,
  });

  return (
    <section aria-labelledby="space-members" className="flex flex-col gap-3">
      <h2 id="space-members" className="text-base font-semibold">
        {t('docs.space.membersTitle')}
      </h2>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!newUser) return;
          add.mutate(
            { userId: newUser, role: newRole },
            {
              onSuccess: () => {
                setNewUser('');
                toast.success(t('docs.space.memberAdded'));
              },
              onError: fail,
            },
          );
        }}
      >
        <Field label={t('docs.space.addMember')} className="min-w-48 flex-1">
          <Select
            value={newUser}
            onValueChange={setNewUser}
            placeholder={t('docs.space.choosePerson')}
            options={candidates.map((m) => ({ value: m.userId, label: m.name }))}
          />
        </Field>
        <Field label={t('docs.space.role')} className="w-36">
          <Select
            value={newRole}
            onValueChange={setNewRole}
            options={[
              { value: 'member', label: t('docs.space.roles.member') },
              { value: 'admin', label: t('docs.space.roles.admin') },
            ]}
          />
        </Field>
        <Button type="submit" variant="primary" disabled={!newUser} loading={add.isPending}>
          {t('docs.space.add')}
        </Button>
      </form>
      {members.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {list.map((m) => (
            <li key={m.userId} className="flex flex-wrap items-center gap-3 px-3 py-2">
              <Avatar name={m.name} src={m.avatarUrl} id={m.userId} size={28} decorative />
              <span className="min-w-0 flex-1 truncate text-sm">
                {m.name}
                {m.userId === user?.id ? (
                  <span className="text-fg-subtle"> ({t('common.you')})</span>
                ) : null}
              </span>
              <div className="w-32">
                <Select
                  aria-label={t('docs.space.roleFor', { name: m.name })}
                  value={m.role}
                  onValueChange={(role) =>
                    setRole.mutate({ userId: m.userId, role }, { onError: fail })
                  }
                  options={[
                    { value: 'member', label: t('docs.space.roles.member') },
                    { value: 'admin', label: t('docs.space.roles.admin') },
                  ]}
                />
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="text-danger"
                aria-label={t('docs.space.removeNamed', { name: m.name })}
                onClick={() => setRemoving({ userId: m.userId, name: m.name })}
              >
                {t('docs.space.remove')}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => {
          if (!o) setRemoving(null);
        }}
        title={
          leaving
            ? t('docs.spaces.leaveTitle', { name: space.name })
            : t('docs.space.removeTitle', { name: removing?.name ?? '' })
        }
        body={
          leaving
            ? keepsAccess
              ? t('docs.spaces.leaveBody')
              : t('docs.spaces.leaveBodyPrivate')
            : t('docs.space.removeBody')
        }
        confirmLabel={leaving ? t('docs.spaces.leaveConfirm') : t('docs.space.remove')}
        destructive={!leaving}
        pending={remove.isPending}
        onConfirm={() => {
          if (!removing) return;
          const self = leaving;
          remove.mutate(removing.userId, {
            onSuccess: () => {
              setRemoving(null);
              if (!self) return;
              toast.success(t('docs.spaces.left'));
              router.push(orgUrl(org.slug, orgRoutes.docs()));
            },
            onError: fail,
          });
        }}
      />
    </section>
  );
}

function SpaceDanger({ space }: { space: Space }) {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const action = useSpaceAction(space.id);
  const [confirm, setConfirm] = useState(false);
  const archived = space.archivedAt !== null;
  return (
    <section aria-labelledby="space-danger" className="flex flex-col gap-3">
      <h2 id="space-danger" className="text-base font-semibold">
        {t('docs.space.archiveTitle')}
      </h2>
      <p className="text-sm text-fg-muted">{t('docs.space.archiveHelp')}</p>
      <div>
        <Button
          variant={archived ? 'secondary' : 'danger'}
          loading={action.isPending}
          onClick={() =>
            archived
              ? action.mutate('unarchive', {
                  onSuccess: () => toast.success(t('docs.space.unarchived')),
                })
              : setConfirm(true)
          }
        >
          {archived ? t('docs.space.unarchive') : t('docs.space.archive')}
        </Button>
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t('docs.space.archiveConfirmTitle', { name: space.name })}
        body={t('docs.space.archiveHelp')}
        confirmLabel={t('docs.space.archive')}
        confirmText={space.name}
        destructive={false}
        pending={action.isPending}
        onConfirm={() =>
          action.mutate('archive', {
            onSuccess: () => {
              setConfirm(false);
              toast.success(t('docs.space.archivedToast'));
              router.push(orgUrl(org.slug, orgRoutes.docs()));
            },
            onError: (err) =>
              toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
          })
        }
      />
    </section>
  );
}
