/** Mouse, trackpad and keyboard of the page, put together. Tests bring their own (tests/game/lab.ts). */
import type { Ctx } from '../app';
import { createInput, type Input } from './input/input';
import { listen, type Mouse } from './input/listen';
import { createFreeLook, type FreeLook } from './input/look';
import { createPointer, type Pointer, type PointerMode } from './input/pointer';
import { createWheel, type Wheel } from './input/wheel';

export interface Devices {
  input: Input;
  wheel: Wheel;
  look: FreeLook;
  mouse: Mouse;
  pointer: Pick<Pointer, 'mode' | 'toggle' | 'give' | 'prefer' | 'askAhead'>;
}

/** `onLost`: the browser has taken the pointer lock away. */
export type MakeDevices = (ctx: Ctx, onChange: (mode: PointerMode) => void, onLost: () => void) => Devices;

export const devicesOfPage: MakeDevices = (ctx, onChange, onLost) => {
  const [input, wheel, look] = [createInput(), createWheel(), createFreeLook()];
  const pointer = createPointer(ctx.root, document, { onChange, onLost, later: (call, ms) => void setTimeout(call, ms) });
  return { input, wheel, look, pointer, mouse: listen(ctx.root, { input, wheel, pointer, look }) };
};

/** Where there is no page: nobody moves, nobody presses. */
export const noDevices: MakeDevices = () => ({
  input: createInput(), wheel: createWheel(), look: createFreeLook(),
  mouse: { x: 0, y: 0, width: 1600, height: 900, take: () => ({ right: 0, down: 0 }) },
  pointer: { mode: 'locked', toggle: () => undefined, give: () => undefined, prefer: () => undefined, askAhead: () => undefined },
});
