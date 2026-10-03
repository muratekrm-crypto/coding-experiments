import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';

/** GraphQL endpoint mounted at /graphql (implemented by the graphql module). */
export async function registerGraphql(_app: FastifyInstance, _ctx: AppContext): Promise<void> {}
