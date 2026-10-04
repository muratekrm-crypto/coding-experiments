import { EventEmitter } from 'node:events';
import type { ControlMessage, RealtimePublisher, services } from '@nexus/core';

/*
 * Process-local control bus. Control messages (session revoked, permissions changed)
 * are delivered to this process synchronously *and* published to Redis for the other
 * instances, so a logout takes effect in the instance that served it immediately —
 * without waiting for the pub/sub round trip — and everywhere else moments later.
 */
export class ControlBus extends EventEmitter<{ control: [ControlMessage] }> {
  dispatch(message: ControlMessage): void {
    this.emit('control', message);
  }
}

export function withLocalControl(inner: RealtimePublisher, bus: ControlBus): RealtimePublisher {
  return {
    publish: (topic, event) => inner.publish(topic, event),
    control: async (message) => {
      bus.dispatch(message);
      await inner.control(message);
    },
  };
}

/** Keeps the access-token validation cache consistent with revocations. */
export function bindValidator(
  bus: ControlBus,
  validator: services.sessions.SessionValidator,
): void {
  bus.on('control', (m) => {
    if (m.type === 'session.revoked') for (const id of m.sessionIds) validator.evict(id);
    else if (m.type === 'user.sessions_revoked')
      validator.evictUser(m.userId, m.exceptSessionId ?? null);
  });
}
