// The look's arithmetic, apart from the devices: the optional aim smoothing,
// Steady Hands' reticle with its edge and slow pan, and the speed limiter. Pure
// functions of numbers, so the rules tests can hold them to their words
// (tests/rules/comfort.test.ts).
//
// By default the look is exactly proportional to the mouse's movement and to
// the stick's deflection: no smoothing and no acceleration (docs/SPEC.md,
// "Hands": "No aim smoothing or acceleration unless the player turns it on").

/** Aim smoothing's time constant, seconds: what is still owed of a movement shrinks by e every this long. */
export const SMOOTH_TAU = 0.04;

/**
 * Aim smoothing (off by default): a movement is not applied at once but paid out over the next frames,
 * `owed * (1 - e^(-dt / SMOOTH_TAU))` a frame. Frame-rate independent (two frames of dt/2 pay what one of
 * dt pays) and lossless (the whole movement arrives; only later). Adds `move` to `owed` and returns what
 * is applied this frame; `owed` keeps the rest.
 */
export function smoothPay(owed: { x: number; y: number }, moveX: number, moveY: number, dt: number, out: { x: number; y: number }): void {
  owed.x += moveX;
  owed.y += moveY;
  const k = dt > 0 ? 1 - Math.exp(-dt / SMOOTH_TAU) : 0;
  out.x = owed.x * k;
  out.y = owed.y * k;
  owed.x -= out.x;
  owed.y -= out.y;
  // the last few millionths of a radian are paid at once, so the debt ends
  if (Math.abs(owed.x) < 1e-7 && Math.abs(owed.y) < 1e-7) {
    out.x += owed.x;
    out.y += owed.y;
    owed.x = 0;
    owed.y = 0;
  }
}

/**
 * Steady Hands' reticle goes this far from the middle of the view toward its edge (a share of the half
 * width and half height on screen): close to the edge, with the ring and the name tag under it still
 * whole inside the view.
 */
export const STEADY_EDGE = 0.85;
/** Pushed on past the edge, the view turns by this share of the push... */
export const PAN_SHARE = 0.35;
/** ...and never faster than this, radians a second (about 20 degrees a second). */
export const PAN_MAX = 0.35;

/** How far the reticle may go from the middle, radians across and up, for the view's half-extents as tangents. */
export function steadyLimits(tanH: number, tanV: number): { x: number; y: number } {
  return { x: Math.atan(STEADY_EDGE * tanH), y: Math.atan(STEADY_EDGE * tanV) };
}

/**
 * One frame of Steady Hands. The view holds still and the reticle (angles from the middle of the view,
 * right and up) moves by (dx, dy). It stops at the edge (steadyLimits); a push on past it turns the view,
 * by PAN_SHARE of the push and at most PAN_MAX a second. `pan` gets the view's turn this frame, radians
 * (yaw to the right, pitch up).
 */
export function steadyStep(ret: { x: number; y: number }, dx: number, dy: number, tanH: number, tanV: number, dt: number, pan: { yaw: number; pitch: number }): void {
  const lim = steadyLimits(tanH, tanV);
  const cap = PAN_MAX * Math.max(0, dt);
  const one = (at: number, by: number, edge: number): [number, number] => {
    let v = at + by;
    let over = 0;
    if (v > edge) {
      over = Math.max(0, v - Math.max(at, edge));
      v = edge;
    } else if (v < -edge) {
      over = Math.min(0, v - Math.min(at, -edge));
      v = -edge;
    }
    const turn = Math.max(-cap, Math.min(cap, over * PAN_SHARE));
    return [v, turn];
  };
  const [x, yaw] = one(ret.x, dx, lim.x);
  const [y, pitch] = one(ret.y, dy, lim.y);
  ret.x = x;
  ret.y = y;
  pan.yaw = yaw;
  pan.pitch = pitch;
}

/**
 * Let go of Steady Hands and the view turns to where the reticle was while the reticle comes home, so the
 * aim does not jump. The turn eases out by this time constant, seconds...
 */
export const GLIDE_TAU = 0.2;
/**
 * ...and never runs faster than this, radians a second (about 69 degrees a second). The reticle can sit
 * 33 degrees out at the default field of view, and an uncapped glide would swing the view at up to about
 * 165 degrees a second, too fast for the players Steady Hands is there for.
 */
export const GLIDE_MAX = 1.2;

/**
 * One frame of the glide home: the reticle (angles from the middle of the view, right and up) moves toward
 * the middle by `1 - e^(-dt / GLIDE_TAU)` of the way, at most GLIDE_MAX * dt along its path, and `turn`
 * gets the view's turn this frame (yaw to the right, pitch up), the same angles. Within 1e-4 rad of the
 * middle the rest goes at once, so the glide ends.
 */
export function glideStep(ret: { x: number; y: number }, dt: number, turn: { yaw: number; pitch: number }): void {
  const k = dt > 0 ? 1 - Math.exp(-dt / GLIDE_TAU) : 0;
  let mx = ret.x * k;
  let my = ret.y * k;
  const m = Math.sqrt(mx * mx + my * my);
  const cap = GLIDE_MAX * Math.max(0, dt);
  if (m > cap) {
    mx *= cap / m;
    my *= cap / m;
  }
  ret.x -= mx;
  ret.y -= my;
  if (Math.abs(ret.x) < 1e-4 && Math.abs(ret.y) < 1e-4) {
    mx += ret.x;
    my += ret.y;
    ret.x = 0;
    ret.y = 0;
  }
  turn.yaw = mx;
  turn.pitch = my;
}

/**
 * The speed limiter (a share of what the upgrades allow, 0.3 to 1). On foot the walk is first held to one
 * full push (as the rules hold it), then scaled, so a diagonal is limited as much as a straight walk. On
 * the Glazier the throttle is scaled and the steering is not: the limit is on speed, not on turning.
 */
export function limitMove(mf: number, ms: number, limit: number, riding: boolean, out: { mf: number; ms: number }): void {
  if (riding) {
    out.mf = mf * limit;
    out.ms = ms;
    return;
  }
  const mag = Math.sqrt(mf * mf + ms * ms);
  if (limit < 1 && mag > 1) {
    mf /= mag;
    ms /= mag;
  }
  out.mf = mf * limit;
  out.ms = ms * limit;
}
