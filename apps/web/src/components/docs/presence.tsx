'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { Tooltip } from '@/components/ui/misc';
import { initials } from '@/components/ui/avatar';
import { useT } from '@/lib/i18n/provider';
import type { YjsDocProvider } from '@/lib/realtime/yjs-provider';
import { readableTextColor } from '@/lib/utils/color';

export interface Collaborator {
  clientId: number;
  userId?: string;
  name: string;
  color: string;
}

/** Remote collaborators from a provider's awareness (one entry per user, newest client). */
class AwarenessStore {
  list: Collaborator[] = [];
  constructor(private readonly provider: YjsDocProvider) {
    this.list = this.compute();
  }
  subscribe = (fn: () => void) => {
    this.list = this.compute();
    const onChange = () => {
      this.list = this.compute();
      fn();
    };
    this.provider.awareness.on('change', onChange);
    return () => this.provider.awareness.off('change', onChange);
  };
  getSnapshot = () => this.list;
  private compute(): Collaborator[] {
    const self = this.provider.doc.clientID;
    const byUser = new Map<string, Collaborator>();
    for (const [clientId, state] of this.provider.awareness.getStates()) {
      if (clientId === self) continue;
      const user = (state as { user?: { id?: string; name?: string; color?: string } }).user;
      if (!user?.name) continue;
      const key = user.id ?? `client:${clientId}`;
      byUser.set(key, {
        clientId,
        userId: user.id,
        name: user.name,
        color: typeof user.color === 'string' ? user.color : '#4f4fc4',
      });
    }
    return [...byUser.values()].sort((a, b) => a.name.localeCompare(b.name));
  }
}

const stores = new WeakMap<YjsDocProvider, AwarenessStore>();
const EMPTY: Collaborator[] = [];
const noop = () => () => undefined;

function storeFor(provider: YjsDocProvider): AwarenessStore {
  let store = stores.get(provider);
  if (!store) {
    store = new AwarenessStore(provider);
    stores.set(provider, store);
  }
  return store;
}

export function useCollaborators(provider: YjsDocProvider | null): Collaborator[] {
  const store = useMemo(() => (provider ? storeFor(provider) : null), [provider]);
  return useSyncExternalStore(
    store ? store.subscribe : noop,
    store ? store.getSnapshot : () => EMPTY,
    () => EMPTY,
  );
}

/** Avatars of the other people on the page (colors match their carets). */
export function PresenceAvatars({ provider }: { provider: YjsDocProvider | null }) {
  const t = useT();
  const people = useCollaborators(provider);
  if (people.length === 0) return null;
  const shown = people.slice(0, 4);
  return (
    <ul
      aria-label={t('docs.presence.label', { count: people.length })}
      className="flex items-center -space-x-1.5"
      data-testid="presence"
    >
      {shown.map((p) => (
        <li key={p.clientId}>
          <Tooltip content={t('docs.presence.viewing', { name: p.name })}>
            <span
              role="img"
              aria-label={t('docs.presence.viewing', { name: p.name })}
              tabIndex={0}
              style={{ backgroundColor: p.color, color: readableTextColor(p.color) }}
              className="inline-flex h-7 w-7 select-none items-center justify-center rounded-full border-2 border-bg text-[11px] font-semibold"
            >
              {initials(p.name)}
            </span>
          </Tooltip>
        </li>
      ))}
      {people.length > shown.length ? (
        <li>
          <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full border-2 border-bg bg-surface-2 px-1 text-[11px] font-semibold text-fg-muted">
            +{people.length - shown.length}
          </span>
        </li>
      ) : null}
    </ul>
  );
}
