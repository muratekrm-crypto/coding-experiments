import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';

/** WebSocket gateway mounted at /ws (implemented by the realtime module). */
export async function registerRealtimeGateway(
  _app: FastifyInstance,
  _ctx: AppContext,
): Promise<void> {}
