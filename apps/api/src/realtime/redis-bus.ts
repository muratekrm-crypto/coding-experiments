import {
  CONTROL_CHANNEL,
  REALTIME_CHANNEL_PREFIX,
  type ControlMessage,
  type Logger,
} from '@nexus/core';
import type { RealtimeEvent } from '@nexus/shared';
import type { Redis } from 'ioredis';
import type { ControlBus } from './bus.js';

/*
 * Redis pub/sub fan-out between API instances. Each instance subscribes only to topics
 * that at least one of its local connections follows (reference-counted SUBSCRIBE), so
 * traffic scales with interest, not with the total event volume. Control messages
 * arrive on one shared channel and are re-dispatched onto the local ControlBus.
 */

export type TopicListener = (topic: string, event: RealtimeEvent) => void;
export type RawListener = (channel: string, payload: string) => void;

export class RedisBus {
  private readonly refs = new Map<string, number>();
  private readonly raw = new Map<string, Set<RawListener>>();
  private onEvent: TopicListener = () => undefined;

  constructor(
    private readonly sub: Redis,
    private readonly pub: Redis,
    private readonly control: ControlBus,
    private readonly logger: Logger,
  ) {
    sub.on('message', (channel: string, message: string) => this.dispatch(channel, message));
  }

  async start(onEvent: TopicListener): Promise<void> {
    this.onEvent = onEvent;
    await this.sub.subscribe(CONTROL_CHANNEL);
  }

  private dispatch(channel: string, message: string): void {
    if (channel === CONTROL_CHANNEL) {
      try {
        this.control.dispatch(JSON.parse(message) as ControlMessage);
      } catch (err) {
        this.logger.warn({ err: { message: (err as Error).message } }, 'bad control message');
      }
      return;
    }
    const rawListeners = this.raw.get(channel);
    if (rawListeners) {
      for (const l of rawListeners) l(channel, message);
      return;
    }
    if (!channel.startsWith(REALTIME_CHANNEL_PREFIX)) return;
    try {
      this.onEvent(
        channel.slice(REALTIME_CHANNEL_PREFIX.length),
        JSON.parse(message) as RealtimeEvent,
      );
    } catch (err) {
      this.logger.warn(
        { err: { message: (err as Error).message }, channel },
        'bad realtime message',
      );
    }
  }

  async subscribeTopic(topic: string): Promise<void> {
    const n = this.refs.get(topic) ?? 0;
    this.refs.set(topic, n + 1);
    if (n === 0) await this.sub.subscribe(`${REALTIME_CHANNEL_PREFIX}${topic}`);
  }

  async unsubscribeTopic(topic: string): Promise<void> {
    const n = this.refs.get(topic) ?? 0;
    if (n <= 1) {
      this.refs.delete(topic);
      if (n === 1) await this.sub.unsubscribe(`${REALTIME_CHANNEL_PREFIX}${topic}`);
    } else this.refs.set(topic, n - 1);
  }

  /** Raw channels (collaborative editing fan-out uses its own framing). */
  async subscribeRaw(channel: string, listener: RawListener): Promise<void> {
    let set = this.raw.get(channel);
    if (!set) {
      set = new Set();
      this.raw.set(channel, set);
      await this.sub.subscribe(channel);
    }
    set.add(listener);
  }

  async unsubscribeRaw(channel: string, listener: RawListener): Promise<void> {
    const set = this.raw.get(channel);
    if (!set) return;
    set.delete(listener);
    if (set.size === 0) {
      this.raw.delete(channel);
      await this.sub.unsubscribe(channel);
    }
  }

  async publishRaw(channel: string, payload: string): Promise<void> {
    await this.pub.publish(channel, payload);
  }

  /** Publishes an event to a topic for every instance (including this one). */
  async publishTopic(topic: string, event: RealtimeEvent): Promise<void> {
    await this.pub.publish(`${REALTIME_CHANNEL_PREFIX}${topic}`, JSON.stringify(event));
  }

  subscribedTopics(): number {
    return this.refs.size;
  }

  async close(): Promise<void> {
    await Promise.allSettled([this.sub.quit(), this.pub.quit()]);
  }
}
