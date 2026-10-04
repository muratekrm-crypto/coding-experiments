import { Suspense } from 'react';
import { ChannelScreen } from '@/components/chat/channel-screen';
import { PageSpinner } from '@/components/ui/spinner';

/**
 * /[orgSlug]/chat/[channelId]?thread=&message= — matches `orgRoutes.channel()`. The screen is a
 * client component (search params drive the thread panel and deep-link highlighting).
 */
export default async function ChannelPage({ params }: { params: Promise<{ channelId: string }> }) {
  const { channelId } = await params;
  return (
    <Suspense fallback={<PageSpinner />}>
      <ChannelScreen key={channelId} channelId={channelId} />
    </Suspense>
  );
}
