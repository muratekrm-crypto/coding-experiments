import { WebhookDetail } from '@/components/settings/webhooks/webhook-detail';

export default async function WebhookSettingsPage({
  params,
}: {
  params: Promise<{ orgSlug: string; webhookId: string }>;
}) {
  const { webhookId } = await params;
  return <WebhookDetail key={webhookId} webhookId={webhookId} />;
}
