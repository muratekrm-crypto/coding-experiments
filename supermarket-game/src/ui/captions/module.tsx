/**
 * Sounds in words, for those who cannot hear them or play without sound. A few small lines under the clock, where neither
 * prompt nor coins nor paper lie. An arrow points to where a sound comes from, and turns while one turns round: up is
 * ahead, down is behind.
 */
import { signal } from '@preact/signals';
import { render } from 'preact';
import type { Ctx, Module } from '../../app';
import type { Caption } from '../../audio/captions';
import { Icon } from '../icons/icon';
import { Paper } from '../paper/paper';
import { createLines, FAR, sideOf, type Line } from './lines';
import './captions.css';

declare module '../../test/api' {
  interface TestApi {
    /** Every sound that was told in words since the start, and whether it got a line. */
    captions(): (Caption & { tick: number; isShown: boolean })[];
  }
}

/** Radians to each side within which something is ahead: no arrow is needed to find it. */
const AHEAD = 0.5;

export function createCaptionLines(): Module {
  const lines = createLines();
  const shown = signal<readonly Line[]>([]);
  let layer: HTMLElement | null = null;
  let last = 0;

  /** Where the eyes are, unless somebody else holds the camera. */
  const eyeOf = (ctx: Ctx) => ((ctx as Partial<Ctx>).view?.camera.scene ? null : ctx.player?.pose ?? null);

  /** One writes only what has changed: this is asked for every picture. */
  function turnArrows(ctx: Ctx): void {
    const eye = eyeOf(ctx);
    shown.peek().forEach((line, i) => {
      const element = layer?.children[i] as HTMLElement | undefined;
      const side = sideOf(line, eye);
      const isAside = side !== null && Math.abs(side) > AHEAD;
      const angle = isAside ? `${Math.round((side * 180) / Math.PI / 15) * 15}deg` : '';
      if (element && element.dataset['angle'] !== angle) {
        element.dataset['angle'] = angle;
        element.style.setProperty('--angle', angle || '0deg');
      }
    });
  }

  return {
    id: 'captions',
    init(ctx) {
      const { audio, ui, test, settings } = ctx as Partial<Ctx> & Pick<Ctx, 'settings' | 'test'>;
      if (!audio || !ui) return;
      const all: ReturnType<NonNullable<Ctx['test']>['captions']> = [];
      layer = document.createElement('div');
      layer.className = 'layer layer-captions';
      // Before the layers of the interface: whatever is opened lies on it.
      const pages = ctx.root.querySelector('.ui-pages');
      pages?.before(layer);
      render(<Shown lines={shown} />, layer);
      audio.onCaption((caption) => {
        const isShown = settings.get('captions') && lines.tell(caption);
        shown.value = lines.now;
        if (test) all.push({ ...caption, tick: ctx.sim.state.tick, isShown });
      });
      settings.watch('captions', (on) => {
        if (on) return;
        lines.clear();
        shown.value = lines.now;
      });
      if (test) test.captions = () => all;
      last = performance.now();
    },
    reset() {
      lines.clear();
      shown.value = lines.now;
    },
    frame(ctx, dt) {
      // They go away while the game is paused, too. Scripts let time pass themselves.
      const now = performance.now();
      const passed = ctx.test ? dt : Math.min(0.5, (now - last) / 1000);
      last = now;
      if (lines.pass(passed)) shown.value = lines.now;
      if (shown.peek().length > 0) turnArrows(ctx);
    },
  };
}

function Shown({ lines }: { lines: { value: readonly Line[] } }) {
  return lines.value.map(({ key, text, weight, distance }) => (
    <Paper key={key} class="caption" data-weight={weight}>
      <span class="caption-side"><Icon name="arrow" size={1} /></span>
      <span>{text}</span>
      {distance > FAR && !/\bfar\b/i.test(text) && <span class="caption-far"> far off</span>}
    </Paper>
  ));
}
