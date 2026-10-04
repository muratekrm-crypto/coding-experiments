'use client';

import { MessagesSquare } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { PageHeader } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/misc';
import { PageSpinner } from '@/components/ui/spinner';
import { useMyChannels } from '@/lib/api/chat';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import {
  ChannelBrowserDialog,
  CreateChannelDialog,
  NewDirectMessageDialog,
} from './channel-dialogs';
import { lastChannel } from './storage';
import { pickLandingChannel } from './logic/channels';

/** /chat: go to the last visited conversation, else #general, else offer to start one. */
export function ChatLanding() {
  const t = useT();
  const router = useRouter();
  const { org, can } = useOrg();
  const channels = useMyChannels();
  const [dialog, setDialog] = useState<'browse' | 'create' | 'dm' | null>(null);
  const target = channels.data
    ? pickLandingChannel(channels.data, lastChannel(org.organizationId))
    : null;

  useEffect(() => {
    document.title = `${t('chat.title')} · ${org.name}`;
  }, [t, org.name]);

  useEffect(() => {
    if (target) router.replace(orgUrl(org.slug, orgRoutes.channel(target.id)));
  }, [target, router, org.slug]);

  if (channels.isLoading || target) return <PageSpinner label={t('chat.loading')} />;

  return (
    <>
      <PageHeader title={t('chat.title')} icon={<MessagesSquare className="h-4 w-4" />} />
      <EmptyState
        icon={<MessagesSquare className="h-10 w-10" />}
        title={channels.isError ? t('chat.loadFailed') : t('chat.landing.emptyTitle')}
        body={t('chat.landing.emptyBody')}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="primary" onClick={() => setDialog('browse')}>
              {t('chat.sidebar.browse')}
            </Button>
            {can('create', { kind: 'channelCollection', channelType: 'dm' }) ? (
              <Button onClick={() => setDialog('dm')}>{t('chat.sidebar.newMessage')}</Button>
            ) : null}
          </div>
        }
      />
      <ChannelBrowserDialog
        open={dialog === 'browse'}
        onOpenChange={(o) => setDialog(o ? 'browse' : null)}
        onCreate={() => setDialog('create')}
      />
      <CreateChannelDialog
        open={dialog === 'create'}
        onOpenChange={(o) => setDialog(o ? 'create' : null)}
      />
      <NewDirectMessageDialog
        open={dialog === 'dm'}
        onOpenChange={(o) => setDialog(o ? 'dm' : null)}
      />
    </>
  );
}
