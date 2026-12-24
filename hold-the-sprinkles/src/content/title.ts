// The picture behind the title (docs/SPEC.md, "Onboarding": "The game has a proper title screen"): the whole donut
// on its plate in the diner, and across the counter, waiting for it, the customer. The donut is the shift's own: a
// new one with every sprinkle on it, or the last shift's as far as it is, in its own time of day.
//
// render/titleshot.ts stands the camera there; ui/title.css keeps the words readable over it.

export const TITLE_SHOT = {
  /** Which side the camera stands on: this far round the donut's axis from right across from the customer, radians. */
  side: 0.42,
  /** How far the camera stands from the donut's axis, and how high over its middle, metres (at the reference view: 80 degrees across, 16:9). */
  out: 530,
  up: 165,
  /** Where the donut's near edge stands under the middle of the picture, as a share of half its height: on the upper edge of the time cards of empty slots. */
  foot: 0.66,
  /**
   * The card of a slot with a shift in it is taller: the donut stands on the upper edge of the tallest that is before it, and the camera so
   * much further off that what is behind the donut keeps its place over it; but never higher up than this.
   */
  footLeast: 0.05,
  /** The same in a narrow view, where the cards stand one under the other and reach higher. */
  footNarrow: 0.17,
  /** Where the donut's middle stands across the picture, -1 left .. 1 right: beside the menu where there is room for both, in the middle where there is not. */
  across: 0.27,
  /** A view narrower than this (width over height) has the donut in the middle. */
  besideFrom: 1.25,
  /** The donut fills the same share of any view up to this wide. In a wider one it is no taller than here, or the time cards would cover it. */
  widest: 1.65,
  /** The drift: the camera goes this far round the donut and back, radians, once in so many seconds. None with reduced motion. */
  drift: 0.035,
  driftSecs: 150,
  /** The share of the donut removed whose time of day an untouched donut stands in: closing time, the lamps on and the neon lit. */
  untouched: 1,
} as const;
