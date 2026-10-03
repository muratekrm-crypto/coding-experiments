import type { AppContext } from '../../context';
import type { DocSyncHandler } from '../../realtime/doc-sync';

/**
 * Collaborative editing engine (Yjs). Implemented by the documents module; the WebSocket
 * gateway calls it through the DocSyncHandler contract.
 */
export function createCollabService(_ctx: AppContext): DocSyncHandler {
  return {
    join: async () => undefined,
    handleSync: async () => undefined,
    handleAwareness: async () => undefined,
    leave: async () => undefined,
    close: async () => undefined,
  };
}
