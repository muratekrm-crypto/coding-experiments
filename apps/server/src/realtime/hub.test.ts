import fc from 'fast-check';
import type { Redis } from 'ioredis';
import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { roomChannel } from './envelope';
import { RoomHub } from './hub';

const logger = pino({ level: 'silent' });

/**
 * Fake subscriber: like Redis on a single connection, commands take effect in the order they are
 * sent; only the replies are delayed (by the fast-check scheduler, in arbitrary order).
 */
function fakeSubscriber(delay: <T>(p: Promise<T>) => Promise<T>, failSubscribe = false) {
  const channels = new Set<string>();
  const log: string[] = [];
  const subscriber = {
    subscribe: (channel: string) => {
      log.push(`+${channel}`);
      if (failSubscribe) return delay(Promise.reject(new Error('NOPERM')));
      channels.add(channel);
      return delay(Promise.resolve(1));
    },
    unsubscribe: (channel: string) => {
      log.push(`-${channel}`);
      channels.delete(channel);
      return delay(Promise.resolve(0));
    },
  };
  return { channels, log, redis: subscriber as unknown as Redis };
}

const op = fc.record({
  join: fc.boolean(),
  room: fc.constantFrom('team:a', 'team:b', 'org:c'),
  member: fc.integer({ min: 1, max: 3 }),
});

async function convergenceProperty(params: { numRuns: number; seed?: number }) {
  const { numRuns } = params;
  await fc.assert(
    fc.asyncProperty(fc.scheduler(), fc.array(op, { maxLength: 30 }), async (s, ops) => {
      const { channels, redis } = fakeSubscriber((p) => s.schedule(p));
      const hub = new RoomHub<number>(redis, 'ns:', logger);
      const joins: Array<Promise<void>> = [];
      const ready: Array<{ room: string; member: number; ok: boolean }> = [];
      // Every operation is itself a scheduled task, so joins/leaves interleave arbitrarily with
      // the (delayed) Redis replies — the scenario where naive ref-counting goes wrong.
      const steps = ops.map((o) =>
        s.schedule(Promise.resolve()).then(() => {
          if (!o.join) {
            hub.leave(o.room, o.member);
            return;
          }
          joins.push(
            hub.join(o.room, o.member).then(() => {
              // Once a join resolves, a still-present member must be receiving messages.
              if (hub.get(o.room)?.has(o.member))
                ready.push({
                  room: o.room,
                  member: o.member,
                  ok: channels.has(roomChannel('ns:', o.room)),
                });
            }),
          );
        }),
      );
      await s.waitFor(Promise.all(steps));
      await s.waitFor(Promise.all(joins));
      await s.waitIdle();
      for (const room of ['team:a', 'team:b', 'org:c']) {
        const wanted = (hub.get(room)?.size ?? 0) > 0;
        expect(channels.has(roomChannel('ns:', room))).toBe(wanted);
      }
      expect(ready.filter((r) => !r.ok)).toEqual([]);
    }),
    { numRuns, ...(params.seed === undefined ? {} : { seed: params.seed }) },
  );
}

describe('RoomHub', () => {
  it('subscribes once per room and unsubscribes when the last member leaves', async () => {
    const { channels, log, redis } = fakeSubscriber((p) => p);
    const hub = new RoomHub<number>(redis, 'ns:', logger);
    await hub.join('team:a', 1);
    await hub.join('team:a', 2);
    expect(log).toEqual([`+${roomChannel('ns:', 'team:a')}`]);
    hub.leave('team:a', 1);
    expect(channels.has(roomChannel('ns:', 'team:a'))).toBe(true);
    hub.leave('team:a', 2);
    await new Promise((r) => setTimeout(r, 0));
    expect(channels.size).toBe(0);
    expect(hub.get('team:a')).toBeUndefined();
  });

  it('a failed subscription rejects the join and leaves no member behind', async () => {
    const { redis } = fakeSubscriber((p) => p, true);
    const hub = new RoomHub<number>(redis, 'ns:', logger);
    await expect(hub.join('team:a', 1)).rejects.toThrow('NOPERM');
    expect(hub.get('team:a')).toBeUndefined();
  });

  it('desired and actual subscriptions converge under any interleaving of joins and leaves (property)', async () => {
    await convergenceProperty({ numRuns: 200 });
  });

  it('regression: the interleaving found by seed 162685441 converges', async () => {
    await convergenceProperty({ numRuns: 200, seed: 162685441 });
  });

  it('regression: a stale join cannot evict a newer join of the same member', async () => {
    // join → leave → (first reconcile runs while the room is empty) → join again.
    const pending: Array<() => void> = [];
    const gate = <T>(p: Promise<T>) => new Promise<T>((resolve) => pending.push(() => resolve(p)));
    const { channels, redis } = fakeSubscriber(gate);
    const hub = new RoomHub<number>(redis, 'ns:', logger);
    const first = hub.join('team:a', 1);
    hub.leave('team:a', 1);
    await new Promise((r) => setTimeout(r, 0));
    const second = hub.join('team:a', 1);
    // Release every delayed Redis reply until both joins settle.
    let settled = false;
    const both = Promise.allSettled([first, second]).then((r) => {
      settled = true;
      return r;
    });
    for (let i = 0; i < 50 && !settled; i++) {
      pending.splice(0).forEach((release) => release());
      await new Promise((r) => setTimeout(r, 0));
    }
    const results = await both;
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'fulfilled']);
    expect(hub.get('team:a')?.has(1)).toBe(true);
    expect(channels.has(roomChannel('ns:', 'team:a'))).toBe(true);
  });
});
