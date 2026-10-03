import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import { registerGraphql } from '../graphql';
import { registerRealtimeGateway } from '../realtime/gateway';

/** Non-REST transports mounted on the API process: WebSocket gateway (/ws) and GraphQL (/graphql). */
export async function registerExtensions(app: FastifyInstance, ctx: AppContext): Promise<void> {
  await registerRealtimeGateway(app, ctx);
  await registerGraphql(app, ctx);
}
