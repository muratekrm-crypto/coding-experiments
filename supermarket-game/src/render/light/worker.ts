/** The desk in a thread of its own, so that no picture has to wait for it. */
import { createDesk, type Order } from './desk';

const desk = createDesk((answer) => postMessage(answer, { transfer: answer.colours.map(({ buffer }) => buffer) }));

addEventListener('message', ({ data }: MessageEvent<Order>) => desk.take(data));
