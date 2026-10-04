'use client';

import { useQueryClient } from '@tanstack/react-query';
import { UserMinus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import type { chatContract } from '@nexus/shared/contracts';
import { PresenceDot } from '@/components/conversation';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import {
  Badge,
  Skeleton,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { chatApi, chatKeys, storeChannel, useChannelMembers } from '@/lib/api/chat';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { channelCtx, isDirect, type Channel } from './logic/channels';
import { MemberPicker } from './member-picker';
import { usePresence } from './stores';
import { normalizeChannelName } from './channel-dialogs';

export type DetailsTab = 'about' | 'members' | 'settings';

function MemberRow({
  member,
  canRemove,
  onRemove,
}: {
  member: chatContract.ChannelMember;
  canRemove: boolean;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const { org } = useOrg();
  const presence = usePresence(org.organizationId, member.userId);
  return (
    <li className="flex items-center gap-2 px-3 py-2">
      <span className="relative inline-flex">
        <Avatar name={member.name} src={member.avatarUrl} id={member.userId} size={28} decorative />
        <PresenceDot status={presence} />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm">{member.name}</span>
      {member.role === 'admin' ? <Badge tone="accent">{t('chat.details.admin')}</Badge> : null}
      {canRemove ? (
        <IconButton
          size="icon-sm"
          label={t('chat.details.remove', { name: member.name })}
          onClick={onRemove}
          icon={<UserMinus className="h-4 w-4" />}
        />
      ) : null}
    </li>
  );
}

/** Channel details: about (rename / topic / description), members (add / remove), settings. */
export function ChannelDetailsDialog({
  channel,
  myUserId,
  open,
  onOpenChange,
  initialTab = 'about',
}: {
  channel: Channel;
  myUserId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: DetailsTab;
}) {
  const { t, formatDate } = useI18n();
  const qc = useQueryClient();
  const router = useRouter();
  const { org, can } = useOrg();
  const orgId = org.organizationId;
  const ctx = channelCtx(channel, myUserId);
  const resource = { kind: 'channel' as const, channel: ctx };
  const direct = isDirect(channel);
  const canUpdate = can('update', resource);
  const canAdminister = can('administer', resource);
  const canArchive = can('delete', resource);
  const canAdd =
    !direct &&
    !channel.archivedAt &&
    (canAdminister || (channel.type === 'public' && can('comment', resource)));
  const canRemove = !direct && !channel.archivedAt && canAdminister;
  const isMember = channel.membership !== null;

  const [tab, setTab] = useState<DetailsTab>(initialTab);
  const [name, setName] = useState(channel.name ?? '');
  const [topic, setTopic] = useState(channel.topic ?? '');
  const [description, setDescription] = useState(channel.description ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'leave' | 'archive' | null>(null);
  const [removing, setRemoving] = useState<chatContract.ChannelMember | null>(null);

  const members = useChannelMembers(channel.id, open && tab === 'members');
  const rows = useMemo(() => members.data?.pages.flatMap((p) => p.data) ?? [], [members.data]);
  const memberIds = useMemo(() => new Set(rows.map((m) => m.userId)), [rows]);

  const fail = (err: unknown) =>
    toast.error(err instanceof ApiError ? err.message : t('chat.actions.failed'));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const body: { name?: string | null; topic?: string | null; description?: string | null } = {
        topic: topic.trim() || null,
        description: description.trim() || null,
      };
      if (channel.type === 'group_dm') body.name = name.trim() || null;
      else if (!direct) body.name = name;
      const updated = await chatApi.update(orgId, channel.id, body);
      storeChannel(qc, orgId, updated);
      toast.success(t('chat.details.saved'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.unknownError'));
    } finally {
      setSaving(false);
    }
  };

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  const addMembers = () =>
    run('add', async () => {
      const added = await chatApi.addMembers(orgId, channel.id, adding);
      setAdding([]);
      toast.success(t('chat.details.added', { count: added.length }));
      void qc.invalidateQueries({ queryKey: chatKeys.channel(orgId, channel.id) });
    });

  const remove = (m: chatContract.ChannelMember) =>
    run(`remove:${m.userId}`, async () => {
      await chatApi.removeMember(orgId, channel.id, m.userId);
      setRemoving(null);
      toast.success(t('chat.details.removed', { name: m.name }));
      void qc.invalidateQueries({ queryKey: chatKeys.channel(orgId, channel.id) });
    });

  const toggleMute = (muted: boolean) =>
    run('mute', async () => {
      const updated = await chatApi.mute(orgId, channel.id, muted);
      storeChannel(qc, orgId, updated);
      toast.success(muted ? t('chat.details.mutedOn') : t('chat.details.mutedOff'));
    });

  const leave = () =>
    run('leave', async () => {
      await chatApi.leave(orgId, channel.id);
      setConfirm(null);
      onOpenChange(false);
      qc.setQueryData<Channel[]>(chatKeys.channels(orgId), (list) =>
        list?.filter((c) => c.id !== channel.id),
      );
      void qc.invalidateQueries({ queryKey: chatKeys.channel(orgId, channel.id) });
      toast.success(t('chat.details.left', { name: channel.name ?? '' }));
      router.push(orgUrl(org.slug, orgRoutes.chat()));
    });

  const setArchived = (archived: boolean) =>
    run('archive', async () => {
      const updated = await chatApi.archive(orgId, channel.id, archived);
      storeChannel(qc, orgId, updated);
      setConfirm(null);
      toast.success(archived ? t('chat.details.archivedNotice') : t('chat.details.unarchived'));
    });

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        title={direct ? t('chat.header.conversationDetails') : `#${channel.name ?? ''}`}
        description={channel.archivedAt ? t('chat.details.archivedNotice') : undefined}
      >
        <Tabs value={tab} onValueChange={(v) => setTab(v as DetailsTab)}>
          <TabsList label={t('chat.header.details')}>
            <TabsTrigger value="about">{t('chat.details.about')}</TabsTrigger>
            <TabsTrigger value="members">
              {direct ? t('chat.details.participants') : t('chat.details.members')}
            </TabsTrigger>
            {isMember || canArchive ? (
              <TabsTrigger value="settings">{t('chat.details.settings')}</TabsTrigger>
            ) : null}
          </TabsList>

          <TabsContent value="about" className="pt-4">
            {canUpdate && !channel.archivedAt && channel.type !== 'dm' ? (
              <form onSubmit={save} className="flex flex-col gap-4">
                <FormError message={error} />
                <Field
                  label={t('chat.details.name')}
                  description={channel.type === 'group_dm' ? undefined : t('chat.details.nameHint')}
                >
                  <Input
                    value={name}
                    maxLength={80}
                    onChange={(e) =>
                      setName(
                        channel.type === 'group_dm'
                          ? e.target.value
                          : normalizeChannelName(e.target.value),
                      )
                    }
                  />
                </Field>
                <Field label={t('chat.details.topic')}>
                  <Input value={topic} maxLength={250} onChange={(e) => setTopic(e.target.value)} />
                </Field>
                <Field label={t('chat.details.description')}>
                  <Textarea
                    value={description}
                    maxLength={1000}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </Field>
                <Button type="submit" variant="primary" loading={saving} className="self-end">
                  {t('chat.details.save')}
                </Button>
              </form>
            ) : (
              <div className="flex flex-col gap-3 text-sm">
                <dl className="flex flex-col gap-3">
                  {channel.topic ? (
                    <div>
                      <dt className="font-medium">{t('chat.details.topic')}</dt>
                      <dd className="text-fg-muted">{channel.topic}</dd>
                    </div>
                  ) : null}
                  {channel.description ? (
                    <div>
                      <dt className="font-medium">{t('chat.details.description')}</dt>
                      <dd className="whitespace-pre-wrap text-fg-muted">{channel.description}</dd>
                    </div>
                  ) : null}
                </dl>
                <p className="text-xs text-fg-muted">{formatDate(channel.createdAt)}</p>
                {!direct && !canUpdate ? (
                  <p className="text-xs text-fg-muted">{t('chat.details.readOnly')}</p>
                ) : null}
              </div>
            )}
          </TabsContent>

          <TabsContent value="members" className="flex flex-col gap-4 pt-4">
            {canAdd ? (
              <div className="flex flex-col gap-2">
                <MemberPicker
                  label={t('chat.details.addMembers')}
                  selected={adding}
                  onChange={setAdding}
                  exclude={memberIds}
                />
                <Button
                  variant="primary"
                  className="self-end"
                  disabled={adding.length === 0}
                  loading={busy === 'add'}
                  onClick={() => void addMembers()}
                >
                  {t('chat.details.add')}
                </Button>
              </div>
            ) : null}
            {members.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <ul
                className="divide-y divide-border rounded-md border border-border"
                aria-label={t('chat.details.members')}
              >
                {rows.map((m) => (
                  <MemberRow
                    key={m.userId}
                    member={m}
                    canRemove={canRemove && m.userId !== myUserId}
                    onRemove={() => setRemoving(m)}
                  />
                ))}
              </ul>
            )}
            {members.hasNextPage ? (
              <Button
                variant="secondary"
                loading={members.isFetchingNextPage}
                onClick={() => void members.fetchNextPage()}
              >
                {t('common.more')}
              </Button>
            ) : null}
          </TabsContent>

          <TabsContent value="settings" className="flex flex-col gap-5 pt-4">
            {isMember ? (
              <div className="flex items-start justify-between gap-4">
                <div>
                  <label htmlFor="chat-mute" className="text-sm font-medium">
                    {t('chat.details.mute')}
                  </label>
                  <p className="text-xs text-fg-muted">{t('chat.details.muteHint')}</p>
                </div>
                <Switch
                  id="chat-mute"
                  checked={channel.membership?.muted ?? false}
                  disabled={busy === 'mute'}
                  onCheckedChange={(v) => void toggleMute(v)}
                />
              </div>
            ) : null}
            {isMember && !direct ? (
              <Button variant="outline" className="self-start" onClick={() => setConfirm('leave')}>
                {t('chat.details.leave')}
              </Button>
            ) : null}
            {canArchive && !direct ? (
              channel.archivedAt ? (
                <Button
                  variant="secondary"
                  className="self-start"
                  loading={busy === 'archive'}
                  onClick={() => void setArchived(false)}
                >
                  {t('chat.details.unarchive')}
                </Button>
              ) : (
                <Button
                  variant="danger"
                  className="self-start"
                  onClick={() => setConfirm('archive')}
                >
                  {t('chat.details.archive')}
                </Button>
              )
            ) : null}
          </TabsContent>
        </Tabs>
      </Dialog>
      <ConfirmDialog
        open={confirm === 'leave'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={t('chat.details.leaveConfirm', { name: channel.name ?? '' })}
        body={t('chat.details.leaveBody')}
        confirmLabel={t('chat.details.leave')}
        destructive={false}
        pending={busy === 'leave'}
        onConfirm={() => void leave()}
      />
      <ConfirmDialog
        open={confirm === 'archive'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={t('chat.details.archiveConfirm', { name: channel.name ?? '' })}
        body={t('chat.details.archiveBody')}
        confirmLabel={t('chat.details.archive')}
        destructive={false}
        pending={busy === 'archive'}
        onConfirm={() => void setArchived(true)}
      />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={t('chat.details.removeConfirm', {
          name: removing?.name ?? '',
          channel: channel.name ?? '',
        })}
        body={
          channel.type === 'private'
            ? t('chat.details.removeBodyPrivate')
            : t('chat.details.removeBodyPublic')
        }
        confirmLabel={t('chat.details.removeAction')}
        destructive={false}
        pending={removing !== null && busy === `remove:${removing.userId}`}
        onConfirm={() => removing && void remove(removing)}
      />
    </>
  );
}
