/** Reads from the walks of the pack what the feet of one person do in them. */
import type { Cast, Clip, Figure, Side } from './cast';
import { at, type Stride, type Tread } from './feet';
import type { Footing, Puppet } from './puppet';

/** The walk of a clip for the legs of this person. */
export function strideOf(cast: Cast, puppet: Puppet, figure: Figure, clip: Clip): Stride {
  const { fps } = cast;
  const { frames, speed = 1, stride = 1 } = clip;
  const rows: Record<Side, Footing[]> = { l: [], r: [] };
  for (let frame = 0; frame < frames; frame++) {
    puppet.begin(figure);
    puppet.play(clip, frame);
    puppet.settle();
    for (const side of ['l', 'r'] as const) rows[side].push(puppet.readFoot(side, { x: 0, z: 0, turn: 0, pitch: 0, toes: 0, lift: 0 }));
  }
  // Strides are as long as the legs; how fast they follow each other goes with the root of it.
  const perFrame = (speed * figure.legs) / fps;
  const treadOf = (side: Side): Tread => {
    const row = rows[side];
    const [first, last] = clip.contacts?.[side][0] ?? [0, frames / 2];
    const [down, up] = [first / frames, last / frames];
    const pick = (what: keyof Footing) => Float32Array.from(row, (foot) => foot[what]);
    const along = pick('z');
    const middle = (down + up) / 2;
    const place = (frame: number) => (along[((frame % frames) + frames) % frames] as number) + perFrame * frame;
    const [from, to] = [place(last), place(first + frames)];
    const steps = first + frames - last;
    const way = Float32Array.from({ length: steps + 1 }, (_, k) => Math.min(1, Math.max(0, (place(last + k) - from) / (to - from))));
    return { down, up, x: at(pick('x'), middle), z: at(along, middle), turn: at(pick('turn'), middle), pitch: pick('pitch'), toes: pick('toes'), lift: pick('lift'), way };
  };
  const { limbs, scale } = figure;
  const ball = (cast.rig.at[puppet.legs.l.toes] as number[])[2] as number - ((cast.rig.at[puppet.legs.l.end] as number[])[2] as number);
  const long = (limbs[puppet.legs.l.lower] as { length(): number }).length() + (limbs[puppet.legs.l.end] as { length(): number }).length();
  return { speed: speed * Math.sqrt(figure.legs), length: stride * figure.legs, ball: ball * (scale[puppet.legs.l.end] as { z: number }).z, behind: long * 0.62, l: treadOf('l'), r: treadOf('r') };
}
