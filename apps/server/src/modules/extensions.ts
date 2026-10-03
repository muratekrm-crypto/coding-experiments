import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';

/**
 * Non-REST transports mounted on the API process: the WebSocket gateway (/ws) and GraphQL
 * (/graphql). Each registers itself here.
 */
export async function registerExtensions(_app: FastifyInstance, _ctx: AppContext): Promise<void> {
  // registerRealtimeGateway(app, ctx) and registerGraphql(app, ctx) are wired in by their modules.
}
