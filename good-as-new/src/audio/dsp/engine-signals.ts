/**
 * From what the simulation gives off (architecture, section 3.1) to what the voices want. The
 * types are copies on purpose: nothing in this folder may lean on the simulation.
 */
import { clamp } from './core.ts';
import type { EngineParams } from './engine.ts';
import type { SquealParams } from './squeal.ts';

/** The part of `Signals` an engine can be heard from. */
export interface EngineSignals {
  readonly rpm: number;
  readonly crank: number;
  readonly cyl: readonly { readonly push: number }[];
  readonly throttle: number;
  readonly load: number;
  readonly noises: readonly { readonly kind: string; readonly loud: number; readonly rough: number }[];
}

/** What `Signals` doesn't carry but the machine knows. All optional; what's missing is healthy. */
export type EngineState = Partial<Pick<EngineParams,
  'character' | 'spark' | 'heat' | 'gap' | 'hole' | 'oil' | 'starter' | 'lash' | 'hood' | 'fan' | 'pops'>>;

export interface BeltState {
  readonly load?: number;
  readonly wet?: number;
}

/** `ahead` is how many seconds later this will be heard: `AudioGraph.latency`. */
export function engineParams(signals: EngineSignals, state: EngineState = {}, ahead = 0): Partial<EngineParams> {
  return {
    ...state,
    rpm: signals.rpm,
    crank: (signals.crank + (signals.rpm / 60) * ahead) % 2,
    push: signals.cyl.map(({ push }) => push),
    throttle: signals.throttle,
    load: Math.max(0, signals.load),
  };
}

export function squealParams(signals: EngineSignals, belt: BeltState = {}, ahead = 0): Partial<SquealParams> {
  let slip = 0;
  let rough = 0.3;
  for (const noise of signals.noises) {
    if (noise.kind !== 'squeal' || noise.loud <= slip) continue;
    slip = noise.loud;
    rough = noise.rough;
  }
  return {
    rpm: signals.rpm,
    crank: (signals.crank + (signals.rpm / 60) * ahead) % 2,
    slip: clamp(slip, 0, 1),
    rough: clamp(rough, 0, 1),
    load: belt.load ?? 0.4,
    wet: belt.wet ?? 0,
  };
}
