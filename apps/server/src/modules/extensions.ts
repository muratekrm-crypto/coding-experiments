import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import { registerGraphql } from '../graphql';
import { registerRealtimeGateway } from '../realtime/gateway';
import { registerDevPreview } from './dev/preview';

/**
 * Non-REST surfaces mounted on the API process: WebSocket gateway (/ws), GraphQL (/graphql) and,
 * outside production, the HTML email previews (/dev/emails, /dev/email-templates).
 */
export async function registerExtensions(app: FastifyInstance, ctx: AppContext): Promise<void> {
  await registerRealtimeGateway(app, ctx);
  await registerGraphql(app, ctx);
  await registerDevPreview(app, ctx);
}
