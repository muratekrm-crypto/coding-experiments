// The interface's motion, sorted (docs/SPEC.md, "Motion": "Interface transitions 120 to 180 ms, ease-out. Counter
// digits roll in about 400 ms with a slight overshoot. Ticket printing 250 ms in six steps. Nothing in the interface
// loops forever except the two "blink until visited" hints."; job M6-20). Every animation the stylesheets run, with
// its class and its timing: tests/content/dinerlook.test.ts holds the stylesheets to it, tests/e2e/diner.spec.ts the
// page. Not a test file: both import it.

/** The interface's ease-out curve (--ease-out in src/ui/hud.css), as the stylesheets and the browser write it. */
export const OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** The brief's interface transitions: 120 to 180 ms, ease-out. */
export const UI_MS: [number, number] = [120, 180];

export type MotionKind = 'interface' | 'named' | 'loop';
export interface Motion {
  kind: MotionKind;
  /** What it is, in the brief's words where it has them. */
  why: string;
  /** Its timings as the stylesheets give them, duration (ms) and easing; none for a stand-in that takes the timing of the one it replaces. */
  timings: { ms: number; ease: string }[];
  /** Times it runs (Infinity: a loop). */
  runs?: number;
}

/**
 * Every animation in the stylesheets, sorted (job M6-20): an interface transition (120 to 180 ms, ease-out), a
 * timing the brief's feedback table or its Motion paragraph names, or one of the two loops the brief allows.
 */
export const MOTION: Record<string, Motion> = {
  'check-print': { kind: 'named', why: 'Ticket printing 250 ms in six steps', timings: [{ ms: 250, ease: 'steps(6, end)' }] },
  'slip-print': { kind: 'named', why: 'the sales slip prints as a ticket does: 250 ms in six steps', timings: [{ ms: 250, ease: 'steps(6, end)' }] },
  'check-spike': { kind: 'named', why: 'a ticket complete "is spiked on the check spindle"', timings: [{ ms: 700, ease: OUT }] },
  'check-stamp': { kind: 'named', why: 'the stamp on a spiked ticket, with the spike', timings: [{ ms: 160, ease: OUT }] },
  'check-drop': { kind: 'interface', why: 'a ticket taken off the rail drops away', timings: [{ ms: 180, ease: OUT }] },
  'check-fade': {
    kind: 'named',
    why: 'with reduced motion a ticket fades where it would be spiked (the spike\'s 700 ms) or dropped (the drop\'s 180 ms)',
    timings: [
      { ms: 700, ease: 'linear' },
      { ms: 180, ease: OUT },
    ],
  },
  'stamp-in': { kind: 'named', why: 'Purchase: "stamped PAID at a slight angle with a 140 ms overshoot" (12.7% of 1.1 s), then it lifts', timings: [{ ms: 1100, ease: 'linear' }] },
  'stamp-plain': { kind: 'named', why: 'the PAID stamp with reduced motion: there, then gone, in the stamp\'s time', timings: [] },
  'stat-flash': { kind: 'named', why: 'Purchase: "the stat it changed flashes its new value on the heads-up display for 2 s"', timings: [{ ms: 2000, ease: OUT }] },
  'stat-plain': { kind: 'named', why: 'the stat\'s 2 s with reduced motion, without the flash', timings: [{ ms: 2000, ease: 'linear' }] },
  'banner-drop': {
    kind: 'named',
    why: 'Milestone: "a ticket banner" drops under the counter and hangs there (Last Call\'s and the call home\'s longer)',
    timings: [{ ms: 4500, ease: OUT }],
  },
  'banner-fade': { kind: 'named', why: 'the banner with reduced motion, in the banner\'s time', timings: [] },
  'plaque-slide': { kind: 'named', why: 'a plaque earned: its card slides in, as a find\'s does', timings: [{ ms: 4500, ease: OUT }] },
  'plaque-fade': { kind: 'named', why: 'the plaque\'s card with reduced motion', timings: [] },
  'find-slide': { kind: 'named', why: 'Find collected: "its card slides in"', timings: [{ ms: 6000, ease: OUT }] },
  'find-fade': { kind: 'named', why: 'the find\'s card with reduced motion', timings: [] },
  'wheel-glow': { kind: 'named', why: 'Milestone: the counter\'s flip, with reduced motion a glow on still wheels (D139)', timings: [{ ms: 900, ease: 'ease-out' }] },
  'pouch-bounce': { kind: 'named', why: 'Pouch full: "the pouch icon swells, then bounces"', timings: [{ ms: 360, ease: OUT }] },
  'reticle-pulse': { kind: 'named', why: 'Pluck one sprinkle: "the reticle pulses" (inside the pluck\'s 180 ms)', timings: [{ ms: 170, ease: OUT }] },
  'photo-comes': { kind: 'interface', why: 'a photograph fades in where the drawn icon stood until then (D515)', timings: [{ ms: 150, ease: OUT }] },
  'pm-wink': { kind: 'interface', why: 'photo mode: the edges of the frame darken for a moment as a picture is taken; never with reduced flashing or reduced motion (S-3)', timings: [{ ms: 180, ease: OUT }] },
  'cold-skip-in': { kind: 'interface', why: 'the cold open\'s skip mark fades in after its first beat (D302)', timings: [{ ms: 150, ease: OUT }] },
  'tab-blink': { kind: 'loop', why: 'one of "the two blink until visited hints": a newly opened branch\'s tab (the other is the Supply Locker\'s lamp, D90)', timings: [{ ms: 1200, ease: 'steps(2, jump-none)' }], runs: Infinity },
};
