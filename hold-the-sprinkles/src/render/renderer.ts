// The renderer: one WebGL 2 context, the donut, the near field of real
// sprinkles, the Pass, the diner backdrop, effects, and the tool in the hand.
// It reads the simulation and the camera view each frame and decides nothing.

import { Color, Group, Matrix4, Mesh, PerspectiveCamera, Scene, Texture, Vector2, Vector3, Vector4, WebGLRenderer, type Camera, type IUniform, type InstancedMesh, type Material, type Object3D, type ShaderMaterial } from 'three';
import { coldTimeline } from '../content/coldopen.ts';
import { DAYLIGHT } from '../content/daylight.ts';
import { TITLE_SHOT } from '../content/title.ts';
import { FEEDBACK } from '../content/feedback.ts';
import { PASS_PROPS } from '../content/pass.ts';
import { TOOL_BRUSH, TOOL_RIDE, TOOL_SCRAPER, TOOL_TUNING, TOOL_VAC } from '../content/tools.ts';
import { PLATES, PLATE_DONUT, type PlateDef } from '../content/plates.ts';
import { ZONES } from '../content/zones.ts';
import type { Settings } from '../platform/settings.ts';
import { saw } from '../platform/sights.ts';
import { wrapPi } from '../sim/dmath.ts';
import { zipAnchor } from '../sim/travel.ts';
import { RIDE_RIGHT, RIDE_UP } from './zipride.ts';
import type { GustPlan } from '../sim/fan.ts';
import { DU, DV, EYE_HEIGHT, GU, GU_MASK, GU_SHIFT, R_MAJOR, R_TUBE, TOTAL_SPRINKLES, V_MAX, ringAt, slotHash, slotU, slotV, surfDist, surfaceFrame, surfacePoint, surfaceStand, tileAt, tileOfCell, uvOfPoint } from '../sim/geom.ts';
import type { PlaceKind } from '../sim/place.ts';
import { starsFree } from '../sim/stars.ts';
import { BTN_USE, SRC_FAN, SRC_FLIES, SRC_FLIES_PARKED, SRC_POSTS, SRC_VAC, type Sim, type SimEvent } from '../sim/state.ts';
import { popcount16 } from '../sim/hash.ts';
import { candySlot } from '../sim/worldgen.ts';
import { makeBackdrop, type Backdrop } from './backdrop.ts';
import { CustomerClock } from './customer.ts';
import { Beacons } from './beacons.ts';
import { CAST_DECK, CAST_DRIVER, CAST_GLAZIER, CAST_PLAYER, CAST_PROPS, CastMap } from './castmap.ts';
import { linearRgb } from './build.ts';
import { DaylightClock, lightShare, stageAt } from './daylight.ts';
import { PostFx, type PostQuality } from './post.ts';
import { ViewShake, shakeAngle } from './shake.ts';
import { roomHarmonics, type Harmonics } from './harmonics.ts';
import { FILL_DIR, KEY_DIR } from './rig.ts';
import { nightOf } from './diner.ts';
import { Room, STEPS, type RoomQuality } from './room.ts';
import { TableSeven, type SevenQuality } from './seven.ts';
import { SPOT, SpotlightClock } from './spotlight.ts';
import { AFAR_FIELD, afarAt, afarTitle, type Afar } from './afar.ts';
import { kindOn, served } from './bits.ts';
import { makeDonut, type DonutMesh, type DonutUniforms } from './donut.ts';
import { Highlight, SprinkleField, makePlateAssets, makeToppingAssets, pieceAsset, setCandyFizz, setToppingColours, type FieldQuality, type ToppingAssets } from './field.ts';
import { Effects, FLAG_MOUTH, POST_FLIGHT, POST_MOUTHS, POUR_PIECES_PER_FRAME, SWARM_FLIGHT, SWARM_MOUTH, VAC_FLIGHT, WIND_ALPHA, WIND_ALPHA_CALM, pourWidth } from './fx.ts';
import { BLAST_RATE, BURST_RATE, BURST_SIZE, POP_FX_RANGE, Rate, RateCap, SPARKS_PER_POP, SPARK_RATE, SPARK_WIDTH, blastAzimuth, inBlast, type Planned } from './pops.ts';
import { Hand, type HandMotion } from './hand.ts';
import { UnderLight } from './under.ts';
import { Juice } from './juice.ts';
import { SIGHT_FRAME, Sheens } from './sheen.ts';
import { zoneAhead } from './sight.ts';
import { GlossTrail } from './trail.ts';
import { LaneGuide } from './lanes.ts';
import { MARK_K, MARK_K_HC, MARK_OF, MARK_WIDTH, MARK_WIDTH_HC } from './marks.ts';
import { CHUTE_MOUTH, PLACED_INLET_MOUTH, RAIL_CHECK, buildPass, makePassMeshes, newPassLive, railPlace } from './pass.ts';
import { PhotoBooth, type BoothOrders, type Photo } from './photos.ts';
import { POST_MOUTH, Placed, standAt } from './placed.ts';
import { FindsView, type FindsFrame } from './finds.ts';
import { Making } from './making.ts';
import { MomentsView, type DripView, type FlyPose, type MomentsFrame } from './moments.ts';
import { EndingView } from './ending.ts';
import { ColdOpenView, coldCamera, type ColdView } from './coldopen.ts';
import { newPose, type ViewShape } from './shots.ts';
import { titleCamera } from './titleshot.ts';
import { PartyView } from './party.ts';
import { PutBy } from './putby.ts';
import { CrewView } from './crewview.ts';
import { SignAtlas } from './signs.ts';
import { finishGrain } from './surface.ts';
import { stragglerPhase, stragglerSwell } from './straggler.ts';
import { GlazierView, type GlazierPose } from './vehicles.ts';
import { SwarmView } from './swarm.ts';
import { TunnelView, type RideFrame } from './tunnel.ts';
import { WorldTextures } from './worldtex.ts';

export type PresetId = 'low' | 'medium' | 'high' | 'test';

export interface QualityPreset {
  field: FieldQuality;
  /** Contact shadows and fine glaze detail in the frosting shader, 0..1. */
  detail: number;
  /** Highest device pixel ratio rendered at. */
  maxPixelRatio: number;
  /** Samples along the long side of a pixel's footprint where sprinkles are painted one by one (1..4). */
  aniso: number;
  /** The frame after it is drawn (post.ts): Low has none (no full-screen pass at all). */
  post: PostQuality;
  /** The diner's picture (room.ts) and Table 7's (seven.ts): how large they are and how finely drawn. The room is the same on every preset. */
  room: RoomQuality;
  seven: SevenQuality;
}

const ROOM_FINE: RoomQuality = { size: 384, capture: 608, taps: 28 };
const ROOM_PLAIN: RoomQuality = { size: 256, capture: 448, taps: 16 };
const SEVEN_FINE: SevenQuality = { width: 512, height: 352, taps: 32 };
const SEVEN_PLAIN: SevenQuality = { width: 320, height: 224, taps: 20 };

// The near field reaches `radius`, handing its pieces to the frosting over the last `fade` metres (field.ts).
// High's reach is 15 m: every tile any part of which lies within it is drawn, and in the densest zone that
// keeps the live instances under the brief's 150,000 (tests/e2e/field.spec.ts measures it).
export const PRESETS: Record<PresetId, QualityPreset> = {
  high: { field: { radius: 15, fade: 4, lod0: 4, lod1: 8 }, detail: 1, maxPixelRatio: 2, aniso: 3, post: { bloomLevels: 5 }, room: ROOM_FINE, seven: SEVEN_FINE },
  medium: { field: { radius: 13, fade: 3.5, lod0: 3.5, lod1: 7.5 }, detail: 0.7, maxPixelRatio: 1.5, aniso: 3, post: { bloomLevels: 4 }, room: ROOM_FINE, seven: SEVEN_FINE },
  low: { field: { radius: 8.5, fade: 2.5, lod0: 3, lod1: 6 }, detail: 0.35, maxPixelRatio: 1, aniso: 2, post: { bloomLevels: 0 }, room: ROOM_PLAIN, seven: SEVEN_PLAIN },
  // Software rendering in automated tests: small but still honest (the painted band takes over sooner). No post
  // pass, which in software adds about an eighth to a long browser test (the ending's: 3.0 min without it, 3.4
  // with it, 2.6 before the look had one).
  // The screens and tests/e2e/look.spec.ts ask for High, post pass and all.
  test: { field: { radius: 4.5, fade: 1.5, lod0: 2.5, lod1: 3.5 }, detail: 0.5, maxPixelRatio: 1, aniso: 2, post: { bloomLevels: 0 }, room: ROOM_PLAIN, seven: SEVEN_PLAIN },
};

/** For tests: the near field drawn round another point (surface u, v), with other radii (renderer.holdField). */
export type FieldHold = Partial<FieldQuality> & { at?: [number, number] };

/** Where the eye is and where it looks. Position is interpolated between ticks; angles are live. */
/** Photo mode's camera (app/photomode.ts): where it is and what it sees. */
export interface PhotoView {
  /** Its foot on the frosting, and its height over it. */
  readonly u: number;
  readonly v: number;
  readonly h: number;
  readonly yaw: number;
  readonly pitch: number;
  /** Field of view across, degrees. */
  readonly hfov: number;
  /** The figure at the Glazier's wheel is in the picture. */
  readonly driver: boolean;
}

export interface View {
  u: number;
  v: number;
  /** Height of the eye above the glaze, metres. */
  eye: number;
  yaw: number;
  pitch: number;
  /** For the tool in the hand: ground speed and look rates. */
  speed: number;
  yawRate: number;
  pitchRate: number;
  /** The aim's heading (with Steady Hands it is not the camera's). */
  aimYaw: number;
  /** 0 in first person, 1 behind the Glazier (between while climbing on or off). */
  third: number;
  /** How far behind the driver the third-person camera sits, metres. */
  orbit: number;
  /** On the Glazier: the first-person eye is in its seat. */
  riding: boolean;
  /** The Glazier's heading, interpolated between ticks. */
  rideYaw: number;
  /** A trip under way: 0 none, 1 by tube, 2 by zipline; how far along (0..1), and where it ends. */
  trip: number;
  tripT: number;
  tripU: number;
  tripV: number;
  /** The dowsing fork: held (1) or not (0), how warm it is (0..1), and whether it ticked this frame. */
  fork: number;
  forkHeat: number;
  forkTick: boolean;
  /** How far the world is into its next tick (0..1). */
  sub: number;
  /** The small moments: the drip on its way and the housefly (app/moments.ts). */
  drip: DripView;
  fly: FlyPose;
  /**
   * The ending's clock (app/ending.ts): seconds since the bell ended the shift, less what the hand held off for; -1 before it,
   * Infinity for an ending not staged here. And the seconds since the bell itself.
   */
  ending: number;
  sinceBell: number;
  /** The last ticket hangs on the rail at the Pass. */
  lastTicket: boolean;
  /** The Fan Remote, aimed (in hand, or from the Glazier's seat): where a gust would land now (sim/fan.ts planGust); null when it is not aimed. */
  fan: GustPlan | null;
  /** A new shift's cold open, playing (app/coldopen.ts): it holds the camera until control begins. Null otherwise. */
  cold: ColdView | null;
  /** The title is up: seconds since it came up; its own camera shows the whole donut (render/titleshot.ts). -1 at work. */
  title: number;
  /** Where the time cards before the donut begin on the title: how far under the middle of the picture, as a share of half its height. */
  titleCards: number;
  /** Something stands before the view (a menu, the clock-in or break card, the title, the cold open): a light that passes once waits for it (sheen.ts). */
  covered: boolean;
  /**
   * Photo mode (app/photomode.ts): its camera is the eye, with its own field of view. Nothing is aimed at or marked and
   * nothing is in the hand; the near field, the shadows and the levels of detail go by where it is. Null otherwise.
   */
  photo: PhotoView | null;
}

/** Third person: the camera orbits a point this high over the seat, keeps this elevation range and stays this far off the glaze. */
const THIRD_LOOK_H = 1.45;
const THIRD_PITCH_MIN = -1.25;
const THIRD_PITCH_MAX = 0.12;
const THIRD_MIN_H = 0.6;

export interface RenderStats {
  calls: number;
  triangles: number;
  instances: number;
  fieldDraws: number;
  rebuilds: number;
  uploads: number;
  texels: number;
  /** CPU time spent preparing and submitting the frame, milliseconds. */
  cpuMs: number;
  /** The post pass (post.ts): full-screen passes this frame, the pixels they wrote (in whole frames), and its targets' bytes. */
  postPasses: number;
  postFrames: number;
  postBytes: number;
  /** The tilt-shift's level at the top and bottom of the frame (post.ts, TILT); 0 when it is off. */
  postTilt: number;
}

/**
 * The page's WebGL 2 context, asked for with the attributes three.js asks for when it makes one itself, or null when
 * the browser will not start one. Made here rather than by three.js so that a browser without WebGL 2 leaves nothing
 * in the console: the page says why in plain words instead (main.ts; job M7-1).
 */
export function openContext(canvas: HTMLCanvasElement, antialias: boolean): WebGL2RenderingContext | null {
  return canvas.getContext('webgl2', {
    alpha: true,
    depth: true,
    stencil: false,
    antialias,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: false,
  });
}

/**
 * Everything three.js uploaded from under `root` (geometries, instanced meshes, materials and the textures they
 * name), disposed once each. Called while the context is lost, when the browser ignores the deletes: three.js
 * makes its records again when the context comes back, and what it remembered of the old one would otherwise be
 * deleted again in the new context later (Chrome warns "object does not belong to this context").
 */
function letGo(root: Object3D, seen: Set<object>): void {
  const drop = (x: { dispose(): void } | null | undefined): void => {
    if (!x || seen.has(x)) return;
    seen.add(x);
    x.dispose();
  };
  const texture = (v: unknown): void => {
    if (v instanceof Texture) drop(v);
    else if (Array.isArray(v)) for (const e of v) if (e instanceof Texture) drop(e);
  };
  root.traverse((o) => {
    const m = o as Partial<Mesh>;
    if (m.geometry) drop(m.geometry);
    if ((o as InstancedMesh).isInstancedMesh) drop(o as InstancedMesh);
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    for (const mat of mats) {
      for (const v of Object.values(mat)) texture(v);
      const uniforms = (mat as ShaderMaterial).uniforms;
      if (uniforms) for (const k of Object.keys(uniforms)) texture(uniforms[k].value);
      drop(mat);
    }
  });
}

/** Horizontal field of view at a 16:9 reference -> vertical field of view (Hor+ on wide screens). */
export function verticalFov(hfovDeg: number, aspect: number): number {
  const t = Math.tan((hfovDeg * Math.PI) / 360);
  let tv = (t * 9) / 16;
  // On screens narrower than 4:3, hold the 4:3 horizontal view instead so the sides are not cut away.
  if (aspect < 4 / 3) tv = (tv * (4 / 3)) / aspect;
  return (Math.atan(tv) * 360) / Math.PI;
}

function lightRig(): Record<string, IUniform> {
  const v3 = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  const col = (hex: string, k: number): Vector3 => {
    const [r, g, b] = linearRgb(hex);
    return new Vector3(r * k, g * k, b * k);
  };
  // the morning light to begin with; the renderer follows progress from there (render/daylight.ts)
  const day = DAYLIGHT[0];
  return {
    uCamPos: { value: v3(0, 0, 0) },
    uTime: { value: 0 },
    uKeyDir: { value: v3(...KEY_DIR).normalize() },
    uKeyCol: { value: col(...day.key) },
    uFillDir: { value: v3(...FILL_DIR).normalize() },
    uFillCol: { value: col(...day.fill) },
    uSkyCol: { value: col(...day.sky) },
    // the light the room throws back, and the room as a rough surface reflects it (render/harmonics.ts)
    uRoomLight: { value: new Float32Array(12) },
    uRoomShine: { value: new Float32Array(27) },
    uFogCol: { value: col(...day.fog) },
    uFogDensity: { value: day.fogDensity },
    uExposure: { value: day.exposure },
    uBrightness: { value: 1 },
    uPost: { value: 0 },
    uHalo: { value: 1 },
    uHaloFrom: { value: 1 },
    uNeon: { value: col('#FF4FA3', day.neon) },
    uShade: { value: new Vector4(0, 0, 0, 1) },
    uShadeK: { value: 0 },
    uSpot: { value: new Vector4(0, 0, 0, SPOT.wide) },
    uSpotK: { value: 0 },
    uSpotLevels: { value: v3(SPOT.dim, SPOT.room, SPOT.lift) },
  };
}

const _p = new Float64Array(3);
const _f = new Float64Array(9);
const _q = new Float64Array(3);
const _s = new Float64Array(3);
const _g = new Float64Array(9);
const _uv = new Float64Array(2);

/** Turn `v` toward (x, y, z) by the share k, and make it a unit vector again. */
function toward(v: Vector3, x: number, y: number, z: number, k: number): void {
  v.set(v.x + (x - v.x) * k, v.y + (y - v.y) * k, v.z + (z - v.z) * k).normalize();
}

/** Cell coordinates for the frosting shader's uniforms. */
function cellX(u: number): number {
  const cx = u / DU;
  return cx - Math.floor(cx / GU) * GU;
}
function cellY(v: number): number {
  return (v + V_MAX) / DV;
}

/** The neon's colour in the rig (linear). */
const NEON_PINK = linearRgb('#FF4FA3');
/** Steps a second (room.ts STEPS) in which the diner is drawn in the light it is about to ease into: done before any of it shows. */
const ROOM_STEPS_PER_S = 24;

const _v3 = new Vector3();
const _v4 = new Vector3();
const _buf = new Vector2();

/** The eye in the Glazier's seat: this far behind the player's spot (over the seat) and this high, metres. */
const SEAT_BACK = 0.2;
const SEAT_EYE = 1.42;

/** Pulled pieces drawn per display frame at most, for the vac and for all the posts together; the rest are one puff of dust each (fx.ts puff). */
export const VAC_PIECES_PER_FRAME = 8;
const POST_PIECES_PER_FRAME = 3;
/** Posts farther than this from the player draw no pulled pieces, metres. */
const POST_FX_RANGE = 45;
/** Between one shader compiled ahead and the next (compileAhead), and between looks at whether it is done, milliseconds: two frames or so. */
const COMPILE_PAUSE = 32;
/** Pieces drawn flying up into each cloud of the swarm per display frame at most; the rest are one puff a frame. */
const SWARM_PIECES_PER_FRAME = 4;
/**
 * A gust: wind streaks a second along its front, and pieces blown off per
 * display frame at most (the rest are not drawn); nothing is drawn for a gust
 * farther than this from the eye, metres. The spread of the blown pieces about
 * its heading, radians either way.
 */
const WIND_RATE = 640;
/** The vac's streaks of air a second (not with reduced motion), and a frame at the most. */
const AIR_RATE = 95;
const AIR_PER_FRAME = 8;
/** Wind streaks started in one display frame at most. */
export const WIND_PER_FRAME = 24;
/** Pieces a second a gust throws up in front of the camera, and the most in one display frame. */
const GUST_PIECES_RATE = 1100;
export const GUST_PIECES_PER_FRAME = 48;
const GUST_FX_RANGE = 70;
const GUST_SPREAD = 0.35;
/**
 * The Fan Remote's swath on the glaze: how strong it is drawn while the fan
 * comes round and once it is ready, and while a gust lands; the fan's reach
 * round the feet when the remote points beyond it.
 */
const GUST_FOOT_COOLING = MARK_OF.cooling;
const GUST_FOOT_READY = MARK_OF.ready;
const GUST_FOOT_LANDING = MARK_OF.landing;
const GUST_REACH_RING = MARK_OF.reach;
/**
 * The ceiling fan: its lazy turn and the most a gust adds (radians a second),
 * how fast that dies away (per second), and the speeds between which its blades
 * blur into a disc (lower with reduced flashing: never three passes a second sharp).
 */
const FAN_IDLE = 0.5;
const FAN_GUST = 14;
const FAN_DECAY = 0.45;
/** How high the camera is over the glaze when the modelled pieces begin to give way to painted ones, and when the last has, metres. */
const FIELD_HEIGHT = [8, 18];
const FAN_BLUR = [2.2, 4.4];
const FAN_BLUR_CALM = [1.0, 2.2];
/** Sparks are this bright with reduced flashing (1 without), and a little narrower; there are no bursts. */
const CALM_SPARKS = 0.35;
/**
 * The straggler glow (the stragglerGlow perk, and every tile at Last Call): its colour; how far the
 * pieces go to lit, how strong the halo on the glaze about each piece, and the tint on the tile from far
 * off. Its slow swell, held steady with reduced flashing, is in straggler.ts.
 */
const STRAGGLER_GLOW = '#FFC23D';
const STRAGGLER_PIECE = 0.8;
const STRAGGLER_HALO = 0.9;
const STRAGGLER_FAR = 0.5;
const CALM_SPARK_WIDTH = 0.7;

/** The locker's lamp: lit this long in every period (seconds); well under three flashes a second. */
const LAMP_PERIOD = 1.2;
const LAMP_LIT = 0.7;

export class GameRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly gl: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(50, 16 / 9, 0.06, 1600);
  readonly shared: Record<string, IUniform>;
  readonly tex: WorldTextures;
  readonly field: SprinkleField;
  readonly highlight: Highlight;
  readonly fx: Effects;
  readonly hand: Hand;
  readonly placed: Placed;
  readonly finds: FindsView;
  /** The small moments: the mug and its drip, the housefly. */
  readonly moments: MomentsView;
  /** The ending: the giant hand that takes the plate, and the room while the plate is up. */
  readonly ending: EndingView;
  /** The machines', the crew's and the giant's models that wait for their turn to be made (making.ts). */
  private readonly making = new Making();
  /** The photo booth, while the menus' pictures are being taken (photos.ts). */
  private booth: PhotoBooth | null = null;
  /** The plaques earned on the board at the Pass, and the Staff Party's decorations. */
  readonly party: PartyView;
  /** A new shift's cold open: the order printing on the rail and its stamp. */
  readonly coldOpen: ColdOpenView;
  /** The ride down a tube: the pipe the rider is in. */
  readonly tunnel: TunnelView;
  private readonly rideFrame: RideFrame = { t: 0, yaw: 0, pitch: 0, du: 0, dv: 0, from: 1, to: 1, calm: false };
  /** The title's and the cold open's camera, and the shape of the view they are set up for. */
  private readonly pose = newPose();
  private readonly shape: ViewShape = { tanH: 1, tanV: 1 };
  /** The size of the candy drawn larger than life behind the title and in the cold open (afar.ts); none at work. */
  private readonly afar: Afar = { level: -1, turn: 0 };
  /** Where the camera stood when the title's benchmark last timed a picture (for tests). */
  readonly timedFrom = new Vector3();
  /** The view last drawn: the title's is timed as a view at work (timePicture). */
  private shown: View | null = null;
  /** The tool in the hand, out of the way of the giant's. */
  private readonly putBy = new PutBy();
  /** The tool in the hand was drawn in the last frame (for tests). */
  handDrawn = false;
  /** The key light's colour before the mug dims it. */
  private readonly keyBase: Vector3;
  /** Last Call: a column of light over every unfinished tile. */
  readonly beacons: Beacons;
  /** Time of day: the light follows the share of the donut removed (content/daylight.ts). */
  readonly daylight = new DaylightClock();
  /** The customer at Table 7: when they lift the mug, whether it is on the table, whether they are at it. */
  readonly customer = new CustomerClock();
  /** The diner: its picture, which the backdrop shows and everything shiny reflects (render/room.ts), ... */
  readonly room: Room;
  /** The customer at Table 7, as drawn over it (render/seven.ts), ... */
  readonly seven: TableSeven;
  /** ... and the light it throws on things, in numbers (render/harmonics.ts): what uRoomLight and uRoomShine hold. */
  private readonly harmonics: Harmonics;
  /** For tests: the steps of the diner's picture made when a frame was last painted by hand (repaint). */
  private roomPainted = -1;
  private readonly clearCol = new Color();
  /** The glaze as lit, under the player and under the Pass: what a shiny thing shows where it looks down (under.ts). */
  private readonly under = new UnderLight();
  /** The light narrowed to a spotlight on the last sprinkle (render/spotlight.ts). */
  readonly spot = new SpotlightClock();
  readonly glazier: GlazierView;
  readonly crew: CrewView;
  /** The trained flies. */
  readonly swarm: SwarmView;
  readonly lanes = new LaneGuide();
  readonly atlas = new SignAtlas();
  /** What the checks hanging on the Pass rail show; redrawn when the rules' rail changes. */
  private readonly passLive = newPassLive();
  /** How far along the rail each of its checks hangs (for their shadows). */
  private readonly railAt = Array.from({ length: this.passLive.rail.length + 1 }, (_, i) => railPlace(i, this.passLive.rail.length + 1).y);
  readonly stats: RenderStats = { calls: 0, triangles: 0, instances: 0, fieldDraws: 0, rebuilds: 0, uploads: 0, texels: 0, cpuMs: 0, postPasses: 0, postFrames: 0, postBytes: 0, postTilt: 0 };
  /** Bloom, the tilt-shift and the tone curve after the frame is drawn (not on Low or the test preset). */
  readonly post: PostFx;
  /** The bloom setting, 0 to 1.5. */
  private bloom = 1;
  /** Feedback counters for tests: the aim outline was shown this frame, and on how many sprinkles. */
  outlined = 0;
  /** The Supply Locker's lamp is lit this frame. */
  lampLit = false;
  /** The eye behind the Glazier (view.third above 0): over which spot, and the square of its height less the square of a standing player's. */
  private readonly eyeBack = { u: 0, v: 0, over: 0 };
  /** For tests: how far the camera sits from the eye this frame, metres (0 in the seat, several behind the Glazier). */
  camAway = 0;
  /** Where the fan's gust would land on screen this frame (fanPointOnScreen). */
  private readonly seePoint = { x: 0, y: 0, aspect: 1 };
  /**
   * For tests: where in its swell the straggler glow is this frame (0 at its faintest, 0.5 at its fullest) and
   * the share it is down by (straggler.ts).
   */
  glowPhase = 0;
  glowSwell = 0;

  /** The plate on screen, what its pieces are drawn with, and the same of every plate that has been there. */
  private plate: PlateDef = PLATES[PLATE_DONUT];
  private assets: ToppingAssets[];
  private readonly plateAssets = new Map<string, ToppingAssets[]>();
  private readonly ground: DonutMesh;
  private readonly donut: DonutUniforms;
  private readonly donutGroup: Group;
  /** For tests (null in play): the light held at a time of day, as the share removed that brings it. */
  private dayHeld: number | null = null;
  /** For tests (null in play): the near field drawn round another point, or with other radii. */
  private fieldHeld: FieldHold | null = null;
  private readonly backdrop: Backdrop;
  private passMeshes: Mesh[] = [];
  private lamp: { on: Mesh; off: Mesh } | null = null;
  /** The locker has not been opened yet: its lamp calls for attention. */
  private lockerCall = false;
  private reduceFlashing = false;
  private presetId: PresetId = 'high';
  private hfov = 80;
  /** The field of view across the camera has now: the player's own, or photo mode's. */
  private hfovNow = 80;
  private renderScale = 0;
  /** While the render scale is on Automatic: the share of the preset's own resolution it draws at, percent (app/autoquality.ts). */
  private autoScale = 100;
  private width = 1;
  private height = 1;
  private reducedMotion = false;
  /** The feedback table's new sights in the world: leaps, wipes, waves, the trail, the skitter, confetti, the inlets' counters (juice.ts). */
  readonly juice: Juice;
  /** Every shake of the view, scaled by the Screen shake setting (shake.ts). */
  readonly shake = new ViewShake();
  private readonly shakeAt = { up: 0, right: 0 };
  private highContrast = false;
  private colourBlind = false;
  private patternsHeldOff = false;
  private largerHeldOff = false;
  private time = 0;
  private pulse = 0;
  /** Sprinkles in the pouch by topping, as far as the plucks seen tell (colours of the pour). */
  private readonly pouchMix = new Float64Array(16);
  /** Sprinkles of the current pour run already drawn. */
  private pourSeen = 0;
  /** The shift whose rules the chalkboard last showed. */
  private boardFor: Sim | null = null;
  /** The shift drawn last, whether the view was off the glaze in a hop then, and the trip it was on (0 none). */
  private viewFor: Sim | null = null;
  private viewHop = false;
  private viewTrip = 0;
  private readonly camMatrix = new Matrix4();
  /** Where the camera is this frame (the eye, or behind the Glazier, or on the zipline). */
  private readonly camAt = new Vector3();
  private readonly right = new Vector3();
  private readonly up = new Vector3();
  private readonly fwd = new Vector3();
  /** The camera's heading along the glaze (turnTo). */
  private readonly flat = [0, 0, 0];
  private readonly eyeIs = { at: this.camAt, fwd: this.fwd };
  private readonly ids = new Uint32Array(8);
  private readonly onePixel = new Uint8Array(4);
  /** Popping candy: the pieces that popped since the last frame, those near enough to draw, and the caps on what they get. */
  private readonly popsNew: number[] = [];
  private readonly popsNear: number[] = [];
  private readonly sparkCap = new RateCap(SPARK_RATE);
  private readonly burstCap = new RateCap(BURST_RATE);
  private readonly blastRate = new Rate(BLAST_RATE);
  private readonly planned: Planned[] = [];
  /** Per entry of the frame's removals (sim.fx): 1 + the near pop whose blast took it, 255 for a pop too far to draw, 0 for none. */
  private readonly blastOf = new Uint8Array(4096);
  private lost = false;
  /** The shadows of what stands on the glaze (castmap.ts). */
  private readonly casts = new CastMap();
  private readonly feet = new Matrix4();
  /** What the frame hands to its parts, made once and filled again every frame (nothing is made per frame here: job M7-10). */
  private readonly glazierPose: GlazierPose = { u: 0, v: 0, yaw: 0, deckWidth: 0, fill: 0, topping: 0, safe: false, driver: false, speed: 0, calm: 0, shake: 0, steady: false, time: 0, see: null };
  private readonly findsFrame: FindsFrame = { cam: this.camAt, fwd: this.fwd, up: this.up, reduceFlashing: false, reducedMotion: false, casts: this.casts };
  private readonly momentsFrame: MomentsFrame = { playerU: 0, playerV: 0, time: 0 };
  private readonly handMotion: HandMotion = {
    speed: 0,
    yawRate: 0,
    pitchRate: 0,
    calm: 0,
    tool: 0,
    feet: this.feet,
    bladeAhead: TOOL_TUNING.bladeAhead,
    bladeWidth: 0,
    loaded: 0,
    pushing: 0,
    resting: false,
    away: 0,
    pulling: 0,
    fork: 0,
    forkHeat: 0,
    forkTick: false,
    forkLean: 0,
    viewTan: 1,
    aim: new Vector3(),
    aimed: false,
  };
  /** Per inlet, the mouth slot its pulled pieces fly to (1..8), or -1: only posts near the player have one. */
  private readonly postSlot: number[] = [];
  /** Placing something: the tool in the hand rests out of view. */
  private placing = false;
  /** The ceiling fan: how much of a gust's spin is left (0..1), and the heading of the last gust (for pieces it took as it ended). */
  private fanBoost = 0;
  /** Streaks of air the vac's pull has earned and not drawn yet. */
  private airOwed = 0;
  /** On the zipline: which way is up across the cable, and the anchor the ride left. */
  private readonly zipUp = new Vector3(0, 1, 0);
  private zipFrom = 0;
  private gustYaw = 0;
  /** The gust on its way: where it touched down, its heading and how far it gets (a bounce starts it again from the edge). */
  private readonly gustLeg = { u: 0, v: 0, yaw: 0, run: 0 };
  /**
   * For tests: the Fan Remote's swath as drawn this frame (0 none, 1 where a
   * gust would land, 2 a gust landing), where it touches down, its heading and
   * length (metres), how far it is washed in (0..1), and whether the reach
   * ring is drawn instead (1).
   */
  readonly gustFoot = { shown: 0, u: 0, v: 0, yaw: 0, len: 0, fill: 0, reach: 0 };
  /** Wind streaks owed to the next frame (they are emitted at a rate, not per frame). */
  private windOwed = 0;
  /** Blown pieces owed to the display (they are thrown by display time, up to a frame's cap). */
  private piecesOwed = 0;
  /** The renderer's own random source (as the effects have theirs): it never touches the game's. */
  private seed = 0x9e3779b9;
  /** For tests: the ceiling fan's speed (radians a second) and whether its blades are blurred this frame. */
  fanSpin = FAN_IDLE;
  fanBlurred = 0;

  /** `context`: the canvas's WebGL 2 context (openContext); made by three.js when it is not given. */
  constructor(canvas: HTMLCanvasElement, opts: { antialias: boolean; context?: WebGL2RenderingContext }) {
    this.canvas = canvas;
    this.gl = new WebGLRenderer({ canvas, context: opts.context, antialias: opts.antialias, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false });
    this.gl.info.autoReset = false;
    this.gl.autoClear = false;
    this.gl.setClearColor(new Color('#EAD4B6'), 1);
    this.shared = lightRig();
    this.room = new Room(this.gl);
    this.seven = new TableSeven(this.gl);
    Object.assign(this.shared, this.room.uniforms, this.seven.uniforms, this.casts.uniforms);
    this.harmonics = { reflect: this.shared.uRoomShine.value as Float32Array, light: this.shared.uRoomLight.value as Float32Array };
    this.post = new PostFx(this.gl, this.shared, opts.antialias);
    this.tex = new WorldTextures(this.gl);
    // the toppings' colours, for what the ants carry
    this.shared.uPalette = { value: this.tex.palette };
    // the straggler glow: where (the tile flags), how strong on the pieces and on the glaze, and its colour
    this.shared.uTileData = { value: this.tex.tileData };
    this.shared.uFieldAt = { value: new Vector4(0, 0, 0, 0) };
    this.shared.uStraggler = { value: new Vector3(0, 0, 0) };
    this.shared.uStragglerCol = { value: new Vector3(...linearRgb(STRAGGLER_GLOW)) };
    this.shared.uUnder = this.under.here;
    this.shared.uUnderHand = this.under.hand;
    this.shared.uUnderPass = this.under.pass;
    // the Fan Remote's swath, on the glaze and on the pieces lying in it (glsl.ts, GUST)
    this.shared.uGust = { value: new Vector4(0, 0, 3, 30) };
    this.shared.uGustDir = { value: new Vector4(1, 0, 0, 0) };
    this.shared.uGustK = { value: new Vector4(-1, 0, 0, 0) };
    // the aim marks, the vac's cone (on the glaze, and on the pieces far off that hide it), and the ring of the tool in the hand where it runs over pieces (marks.ts)
    this.shared.uMark = { value: new Vector2(MARK_K, MARK_WIDTH) };
    this.shared.uCone = { value: new Vector4(0, 0, 1, 0) };
    this.shared.uConeDir = { value: new Vector4(1, 0, 0.3, 0) };
    this.shared.uRimAt = { value: new Vector4(0, 0, 0, 0) };
    // the feedback table's light over the glaze and the pieces (sheen.ts, trail.ts)
    const sheens = new Sheens();
    const trail = new GlossTrail();
    Object.assign(this.shared, Juice.uniforms(sheens, trail));
    this.assets = makeToppingAssets(this.shared, false);
    this.plateAssets.set(this.plate.id, this.assets);
    const donut = makeDonut(this.shared, this.tex, false);
    this.ground = donut;
    this.donut = donut.uniforms;
    this.donutGroup = donut.group;
    this.field = new SprinkleField(this.assets, this.tex, PRESETS.high.field);
    this.highlight = new Highlight(this.assets, false);
    this.fx = new Effects(this.assets, this.shared, false);
    this.juice = new Juice(this.fx, sheens, trail, this.shared, false);
    this.hand = new Hand(this.shared, false);
    this.placed = new Placed(this.shared, false, this.making);
    this.finds = new FindsView(this.shared, false);
    this.moments = new MomentsView(this.shared, this.donut, false, this.making);
    this.ending = new EndingView(this.shared, false, this.making);
    this.party = new PartyView(this.shared, false, this.making);
    this.coldOpen = new ColdOpenView(this.shared);
    this.tunnel = new TunnelView(this.shared);
    this.keyBase = (this.shared.uKeyCol.value as Vector3).clone();
    this.glazier = new GlazierView(this.shared, false, this.making);
    this.crew = new CrewView(this.shared, false, this.making);
    this.swarm = new SwarmView(this.shared, this.fx.uCamRight, this.fx.uCamUp, false, this.making);
    this.backdrop = makeBackdrop(this.shared, false);
    this.beacons = new Beacons(this.shared, linearRgb(STRAGGLER_GLOW), false);

    // Draw order: near things first so the costly frosting shader is skipped where it is hidden, and the room behind
    // everything last. three.js sorts by the order of the group a mesh is in before the mesh's own, and what is in
    // none comes first of all: so the donut and the room are in groups too (until job M7-26 they were drawn first).
    this.field.group.renderOrder = 1;
    this.highlight.group.renderOrder = 2;
    donut.group.renderOrder = 3;
    this.fx.group.renderOrder = 4;
    const behind = new Group();
    behind.renderOrder = 5;
    behind.add(this.backdrop.mesh);
    this.scene.add(donut.group, this.field.group, this.highlight.group, this.fx.group, this.juice.counters.mesh, behind, this.placed.group, this.finds.group, this.moments.group, this.ending.group, this.party.group, this.coldOpen.group, this.glazier.group, this.crew.group, this.swarm.mesh, this.beacons.mesh);
    this.scene.matrixAutoUpdate = false;
    this.scene.matrixWorldAutoUpdate = false;
    this.camera.matrixAutoUpdate = false;

    // The context lost (a driver reset, the GPU switched, too many contexts in the browser): asked back
    // (preventDefault), and until it comes back nothing is drawn (frame), while everything else goes on
    // (job M7-1). What three.js holds of the old context is let go now, while the deletes are ignored.
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (this.lost) return;
      this.lost = true;
      this.compiled = false;
      const seen = new Set<object>();
      letGo(this.scene, seen);
      letGo(this.hand.scene, seen);
      letGo(this.tunnel.scene, seen);
      this.post.dispose();
      this.room.letGo();
      this.seven.letGo();
      this.casts.letGo();
      this.booth?.letGo();
    });
  }

  /** The context is lost: nothing is drawn until restore(). */
  get isLost(): boolean {
    return this.lost;
  }

  /**
   * Another plate is on screen (content/plates.ts): the ground, the pieces wherever they are drawn, and what is coloured
   * after either. What only that plate needs is made the first time it is served and kept: a shift on the donut makes nothing
   * of the bagel's, and going from one to the other and back makes nothing twice. (The rules know nothing of it.)
   */
  private serve(plate: PlateDef): void {
    if (plate === this.plate) return;
    this.plate = plate;
    const known = this.plateAssets.get(plate.id);
    this.assets = known ?? makePlateAssets(plate.toppings, this.shared, false, this.plateAssets.get(PLATES[PLATE_DONUT].id)!);
    this.plateAssets.set(plate.id, this.assets);
    this.field.serve(this.assets);
    this.highlight.serve(this.assets);
    this.fx.serve(this.assets);
    this.tex.serve(plate);
    this.under.serve(plate);
    this.ground.serve(plate);
    this.applyToppingLook();
    const at = PLATES.indexOf(plate);
    this.placed.serve(at);
    this.tunnel.serve(at);
    // the menus' photographs that show any of the last plate's pieces are taken again
    served.plate = at;
    if (this.photoOrders !== null && this.photosOfPieces.size > 0) {
      const again = new Map(this.booth?.rest);
      for (const id of this.photosOfPieces) again.set(id, this.photos.get(id)!);
      this.photograph(again, this.photoOrders);
    }
    // (its shaders are compiled as the others were, those that no picture has asked for before that)
    if (known === undefined && this.compiled) {
      this.compiled = false;
      void this.compileAhead();
    }
  }

  /** Put a game on screen: its plate, its world's textures, the near field, the Pass with its signs; and nothing of the last game's (settle). */
  setWorld(sim: Sim): void {
    this.serve(PLATES[sim.s.plate]);
    this.tex.setWorld(sim);
    // a shift loaded or begun starts in its own time of day at once
    this.daylight.snap(this.dayHeld ?? lightShare(sim));
    this.spot.snap(sim, sim.s.p.u, sim.s.p.v);
    this.applySpot();
    this.applyDaylight();
    this.beacons.reset();
    this.field.reset();
    this.moments.reset();
    this.ending.reset();
    this.customer.reset();
    this.party.reset();
    this.finds.reset();
    this.popsNew.length = 0;
    this.sparkCap.reset();
    this.burstCap.reset();
    for (const m of this.passMeshes) {
      this.scene.remove(m);
      m.geometry.dispose();
    }
    this.atlas.clear();
    // a game loaded after its ending has the last ticket up already (app/ending.ts)
    this.passLive.orderHidden = false;
    this.syncLive(sim, sim.s.endTick >= 0, false);
    const model = buildPass(sim.world, this.atlas, this.passLive);
    const pass = makePassMeshes(model, this.shared, this.atlas, false);
    this.passMeshes = pass.all;
    this.lamp = { on: pass.lampOn, off: pass.lampOff };
    for (const m of this.passMeshes) {
      m.renderOrder = 0;
      this.scene.add(m);
    }
    this.lanes.reset();
    this.atlas.redraw();
    this.settle(sim);
  }

  /**
   * Another game is on screen: nothing the last one set off goes on in it (job M7-18), neither what was in the air,
   * on the glaze or shaking the view, nor what the hand was doing or about to put down, nor the way there of the
   * busbots, the flies and the figure at the wheel, nor the colours in the pouch and the spin a gust gave the
   * ceiling fan. A game saved in the middle of a pour or a gust goes on with its own.
   */
  private settle(sim: Sim): void {
    const s = sim.s;
    this.fx.clear();
    this.juice.clear();
    this.shake.clear();
    this.hand.reset(s.p.tool);
    this.putBy.reset();
    this.setGhost(null, 0, 0, false, 0);
    this.crew.reset();
    this.glazier.hide();
    this.tunnel.end();
    // the flies are at their places before the first frame: what they finish in its first tick leaps to them there
    this.swarm.update(sim, s.p.u, s.p.v, s.p.aimYaw, 0, this.reducedMotion);
    this.pulse = 0;
    this.zipFrom = 0;
    this.pouchMix.fill(0);
    // what went down before the save is not poured again
    this.pourSeen = s.pourInlet >= 0 ? s.pourRunN : 0;
    // the swath from where the gust is now to where it will stop, the fan that sent it still spun up
    this.fanBoost = s.gust !== null ? 1 : 0;
    if (s.gust !== null) this.setGustLeg(s.gust.u, s.gust.v, s.gust.yaw, s.gust.left);
  }

  /** The title's light, there at once: the time of day of the shift it shows, and closing time for a donut nobody has touched (content/title.ts). */
  private lightTitle(sim: Sim, spotMoved: boolean): void {
    const share = this.dayHeld ?? (sim.s.remaining === TOTAL_SPRINKLES ? TITLE_SHOT.untouched : lightShare(sim));
    const there = stageAt(share) === this.daylight.stage && this.daylight.eased >= 1;
    if (!there) this.daylight.snap(share);
    if (!there || spotMoved) this.applyDaylight();
  }

  /** Copy the time of day's light into the shaders' uniforms (the key light is dimmed per frame by the mug). */
  private applyDaylight(): void {
    const l = this.daylight.now;
    this.keyBase.set(...l.key);
    (this.shared.uFillCol.value as Vector3).set(...l.fill);
    (this.shared.uSkyCol.value as Vector3).set(...l.sky);
    // under the spotlight the fog and the sky beyond go down with the room
    const room = 1 + (SPOT.room - 1) * this.spot.share;
    (this.shared.uFogCol.value as Vector3).set(...l.fog).multiplyScalar(room);
    this.shared.uFogDensity.value = l.fogDensity;
    roomHarmonics(l, this.harmonics);
    this.room.setLight(this.daylight.from, this.daylight.to, this.daylight.eased, this.daylight.turn);
    this.shared.uExposure.value = l.exposure;
    const [r, g, b] = NEON_PINK;
    (this.shared.uNeon.value as Vector3).set(r * l.neon, g * l.neon, b * l.neon);
    this.shared.uHaloFrom.value = 0.95 - 0.45 * nightOf(l);
    this.gl.setClearColor(this.clearCol.setRGB(l.clear[0] * room, l.clear[1] * room, l.clear[2] * room), 1);
    this.under.light(l);
  }

  /** The spotlight's circle and how far the light has narrowed (render/spotlight.ts). */
  private applySpot(): void {
    surfacePoint(this.spot.at.u, this.spot.at.v, 0, _p);
    (this.shared.uSpot.value as Vector4).set(_p[0], _p[1], _p[2], this.spot.radius);
    this.shared.uSpotK.value = this.spot.share;
  }

  /**
   * The context came back (three.js has made its own records again): what it does not manage is made again from
   * what the simulation holds now. The world's textures are filled from the rules' state; the post pass's targets
   * for the preset, the render scale and the window; the clear colour three.js forgot; the signs' canvases, which a
   * browser may have emptied with the context. The near field keeps its pieces (three.js sends them again), so the
   * picture comes back as it was. False when there was nothing to restore, or the context is already lost again.
   */
  restore(sim: Sim): boolean {
    if (!this.lost || this.gl.getContext().isContextLost()) return false;
    this.resize(this.width, this.height);
    this.tex.restore(sim);
    this.applyDaylight();
    this.redrawSigns();
    this.lost = false;
    return true;
  }

  /** For tests: every shader is compiled (compileAhead). */
  compiled = false;

  /** Pictures the booth still has to take. */
  get photosLeft(): number {
    return this.booth?.left ?? 0;
  }

  /** Every photograph the booth has been asked for, on whose orders, and which of them show pieces of what is on the plate. */
  private readonly photos = new Map<string, Photo>();
  private photoOrders: BoothOrders | null = null;
  private readonly photosOfPieces = new Set<string>();

  /** Photograph these for the menus (photos.ts), in place of what the booth still had to do. */
  photograph(photos: Iterable<[string, Photo]>, orders: BoothOrders): void {
    this.booth?.close();
    this.photoOrders = orders;
    for (const [id, photo] of photos) this.photos.set(id, photo);
    this.booth = new PhotoBooth(this.gl, this.shared, photos, orders, this.photosOfPieces);
  }

  /**
   * Compile the shaders of everything that has not come on screen yet, one after another. Left to its first showing,
   * each holds the picture up for as long as the graphics driver takes, and that would be at the first pluck, the
   * first gust, the first fly (D467). Browsers with KHR_parallel_shader_compile compile beside the picture and say when
   * they are done; in one without it each still holds a frame up, but here, with a pause between them. A context
   * lost on the way ends it, and it starts again when the picture is back.
   */
  async compileAhead(): Promise<void> {
    const gl = this.gl;
    // the programs three.js has made: a context that came back has a list of its own
    const made = gl.info.programs!;
    const over = (): boolean => this.lost || gl.info.programs !== made;
    const ready = (): boolean => made.every((p) => (p as unknown as { isReady: () => boolean }).isReady());
    const kinds = new Map<Material, [Mesh, Camera, Scene]>();
    // (the near field takes up a kind of piece's material when some are near)
    for (const a of this.assets) kinds.set(a.material, [new Mesh(a.lods[0], a.material), this.camera, this.scene]);
    // (the diner's picture is drawn outside the frame: with the first one here, and again whenever its light changes)
    for (const m of [...this.room.drawsWith(), ...this.seven.drawsWith()]) kinds.set(m.material as Material, [m, this.camera, this.scene]);
    kinds.set(this.casts.mesh.material as Material, [this.casts.mesh, this.casts.camera, this.casts.scene]);
    for (const [scene, camera] of [[this.scene, this.camera], [this.hand.scene, this.hand.camera], [this.tunnel.scene, this.camera]] as const) {
      scene.traverse((o) => {
        const m = o as Mesh;
        if (m.isMesh) kinds.set(m.material as Material, [m, camera, scene]);
      });
    }
    for (const [mesh, camera, scene] of kinds.values()) {
      if (over()) return;
      const n = made.length;
      gl.compile(mesh, camera, scene);
      // (most materials share a program that is there already)
      if (made.length > n) {
        do await new Promise((r) => setTimeout(r, COMPILE_PAUSE));
        while (!over() && !ready());
        if (over()) return;
        // what three.js asks a program at its first use (its errors, where its inputs are) waits for the driver too
        for (let i = n; i < made.length; i++) made[i].getUniforms();
      }
    }
    if (!over()) this.compiled = true;
  }

  /** The title is gone: the detail of the surfaces, still being made if the title was up for a few frames only, is finished now. */
  begin(): void {
    finishGrain();
    this.making.begin();
  }

  /** Redraw the text on signs (fonts arrived, or the language changed). */
  redrawSigns(): void {
    this.atlas.redraw();
    this.juice.counters.redraw();
    this.party.redraw();
  }

  /** Copy what the Pass shows from the rules (the rail, the chalkboard); true when any of it changed. */
  private syncLive(sim: Sim, lastTicket: boolean, cold: boolean): boolean {
    const rail = this.syncRail(sim);
    const last = this.passLive.last !== lastTicket;
    this.passLive.last = lastTicket;
    // the cold open prints the order where it hangs (coldopen.ts): its place on the rail is empty meanwhile
    const order = this.passLive.orderHidden !== cold;
    this.passLive.orderHidden = cold;
    return this.syncBoard(sim) || rail || last || order;
  }

  /** The chalkboard: stars free to spend and the rules in force, in the table's order. */
  private syncBoard(sim: Sim): boolean {
    const board = this.passLive.perks;
    const perks = sim.s.perks;
    let changed = false;
    const free = starsFree(sim.s);
    if (board.free !== free) {
      board.free = free;
      changed = true;
    }
    let n = 0;
    let rules = false;
    for (let i = 0; i < perks.length; i++) {
      if (perks[i] !== 1) continue;
      if (board.held[n] !== i) {
        board.held[n] = i;
        rules = true;
      }
      n++;
    }
    if (board.held.length !== n) {
      board.held.length = n;
      rules = true;
    }
    // a rule chalked up or rubbed out on this shift's board (not the board first drawn for a shift)
    if (rules && sim === this.boardFor) saw('chalk');
    this.boardFor = sim;
    return changed || rules;
  }

  /** The tickets on the rail, one per place; true when a place changed. */
  private syncRail(sim: Sim): boolean {
    const rail = sim.s.rail;
    const live = this.passLive.rail;
    let changed = false;
    for (let i = 0; i < live.length; i++) {
      const rt = i < rail.length ? rail[i] : null;
      const cur = live[i];
      if (rt === null) {
        if (cur !== null) {
          live[i] = null;
          changed = true;
        }
      } else if (cur === null || cur.k !== rt.k || cur.at !== rt.at || cur.tip !== rt.tip) {
        live[i] = { k: rt.k, at: rt.at, tip: rt.tip, count: rt.count, zone: rt.zone, variant: rt.variant };
        changed = true;
      }
    }
    return changed;
  }

  /** `auto`: what the preset Automatic stands for; `autoScale`: the share of its resolution while that is Automatic too, percent. */
  applySettings(s: Settings, auto: PresetId, autoScale = 100): void {
    const id: PresetId = s.preset === 'auto' ? auto : s.preset;
    if (id !== this.presetId) {
      this.presetId = id;
      this.field.setQuality(this.fieldQuality());
    }
    this.donut.uDetail.value = PRESETS[id].detail;
    this.donut.uAniso.value = PRESETS[id].aniso;
    this.hfov = s.fov;
    this.renderScale = s.renderScale;
    this.autoScale = autoScale;
    this.reducedMotion = s.reducedMotion;
    this.juice.reducedMotion = s.reducedMotion;
    this.juice.calm = s.reduceFlashing;
    this.shake.setPercent(s.shake);
    this.shake.calm = s.reduceFlashing;
    this.reduceFlashing = s.reduceFlashing;
    this.highContrast = s.highContrastReticle;
    (this.shared.uMark.value as Vector2).set(this.highContrast ? MARK_K_HC : MARK_K, this.highContrast ? MARK_WIDTH_HC : MARK_WIDTH);
    this.shared.uBrightness.value = 0.6 + (s.brightness / 100) * 0.4;
    // the bloom setting: the post pass's bloom, and on every preset the glow drawn round the lamps and the neon
    this.bloom = s.bloom / 100;
    this.shared.uHalo.value = this.bloom;
    this.colourBlind = s.colourBlind;
    this.applyToppingLook();
    setCandyFizz(this.assets, s.reduceFlashing);
    this.fx.uSparkGain.value = s.reduceFlashing ? CALM_SPARKS : 1;
    this.fx.uWindA.value = s.reduceFlashing ? WIND_ALPHA_CALM : WIND_ALPHA;
    this.resize(this.width, this.height);
  }

  get preset(): PresetId {
    return this.presetId;
  }

  /** The toppings' colours, near and painted: the colour-blind palette and its patterns, or the display colours. */
  private applyToppingLook(): void {
    const patterns = this.colourBlind && !this.patternsHeldOff;
    this.tex.setPalette(this.colourBlind, patterns);
    setToppingColours(this.assets, this.plate.toppings, this.colourBlind, patterns);
  }

  /** For tests: draw the colour-blind palette without its patterns (true), or as the settings say (false). */
  holdPatternsOff(off: boolean): void {
    this.patternsHeldOff = off;
    this.applyToppingLook();
  }

  /** For tests: leave out the candy drawn far larger than life (afar.ts) (true), or draw it (false). */
  holdLargerOff(off: boolean): void {
    this.largerHeldOff = off;
  }

  /** For tests: the variants drawn with a pattern, on the instanced pieces and in the painted field's palette. */
  patternsDrawn(): { near: number; painted: number } {
    let near = 0;
    for (let i = 0; i < this.plate.toppings.length; i++) for (const p of this.assets[i].uniforms.uVarPattern.value as number[]) if (p > 0) near++;
    return { near, painted: this.tex.patternsInPalette() };
  }

  /** The near field's radii: the preset's, or what a test holds. */
  private fieldQuality(): FieldQuality {
    const h = this.fieldHeld;
    const q = PRESETS[this.presetId].field;
    return h ? { radius: h.radius ?? q.radius, fade: h.fade ?? q.fade, lod0: h.lod0 ?? q.lod0, lod1: h.lod1 ?? q.lod1 } : q;
  }

  /**
   * For tests: draw the near field round another point (surface u, v) and with other radii, the camera where it
   * is, or round the player with the preset's radii again (null). With it a patch far off can be drawn as models,
   * to set beside the same patch drawn by the frosting shader.
   */
  holdField(hold: FieldHold | null): void {
    this.fieldHeld = hold;
    this.field.setQuality(this.fieldQuality());
  }

  /** For tests: draw the light of a time of day (an index into DAYLIGHT), whatever the progress, or follow the progress again (null). */
  holdDaylight(stage: number | null): void {
    this.dayHeld = stage === null ? null : stage <= 0 ? 0 : DAYLIGHT[Math.min(stage, DAYLIGHT.length - 1) - 1].until;
    if (this.dayHeld !== null) {
      this.daylight.snap(this.dayHeld);
      this.applyDaylight();
    }
  }

  /**
   * The milliseconds `n` more draws of the last frame's picture take, made to finish: a pixel read back waits for
   * them (and one read before them, for all that was under way). Called right after frame(), so the picture left on
   * the canvas is that frame's again. It tells what the picture costs whatever the display's rhythm is
   * (app/autoquality.ts).
   *
   * Behind the title it is the view at work that is timed, from the player's eyes with the tool in the hand: the
   * graphics are chosen for that one. The title's own picture is drawn over it before anybody sees it.
   */
  timePicture(n: number): number {
    if (this.lost) return 0;
    const view = this.shown;
    if (!view || view.title < 0) return this.timeDraws(n);
    const title = view.title;
    view.title = -1;
    this.lookFrom(view);
    this.handDrawn = true;
    this.timedFrom.copy(this.camAt);
    // (once for whatever has to be made for this view: a shader, a buffer's first way to the graphics chip)
    this.drawPicture();
    const ms = this.timeDraws(n);
    view.title = title;
    this.lookFrom(view);
    this.handDrawn = false;
    this.drawPicture();
    return ms;
  }

  /** What the camera's place decides in the picture, for a view of the world as the last frame left it: the camera, the near field or none, the haze, the room's rays. */
  private lookFrom(view: View): void {
    this.placeCamera(view);
    this.seeField(view);
    this.seeThrough(view);
    this.seeRoom();
  }

  /** The near field: from high over the glaze its modelled pieces are less than a pixel and only glitter, so they go over into the painted ones as the camera rises, the farthest first. */
  private seeField(view: View): void {
    const eye = this.shared.uCamPos.value as Vector3;
    const out = Math.sqrt(eye.x * eye.x + eye.z * eye.z) - R_MAJOR;
    const height = Math.sqrt(out * out + eye.y * eye.y) - R_TUBE;
    const staged = (view.cold !== null || view.title >= 0) && !this.largerHeldOff;
    const [from, to] = staged ? AFAR_FIELD : FIELD_HEIGHT;
    const near = this.fieldHeld?.at ? 1 : Math.min(1, Math.max(0, (to - height) / (to - from)));
    this.field.group.visible = near > 0;
    (this.shared.uFieldAt.value as Vector4).set(this.field.atU / DU, (this.field.atV + V_MAX) / DV, this.field.bandFrom * near, this.field.bandTo * near);
    // candy larger than life, only where the camera is not the player's (afar.ts)
    const afar = this.afar;
    const pixel = (2 * Math.tan((this.camera.fov * Math.PI) / 360)) / this.height;
    if (!staged) afar.level = -1;
    else if (view.cold !== null) afarAt(height, pixel, afar);
    else afarTitle(Math.sqrt(eye.x * eye.x + eye.y * eye.y + eye.z * eye.z), pixel, afar);
    (this.donut.uAfar.value as Vector4).set(afar.level < 0 ? 0 : 1, Math.max(0, afar.level), afar.turn, 0);
  }

  /** The diner's haze: a camera out over the counter looks through less of it (shots.ts). */
  private seeThrough(view: View): void {
    this.shared.uFogDensity.value = this.daylight.now.fogDensity * (view.cold !== null || view.title >= 0 ? this.pose.haze : 1);
  }

  /** The rays into the room behind everything (backdrop.ts). */
  private seeRoom(): void {
    this.backdrop.uCamRight.value.copy(this.right);
    this.backdrop.uCamUp.value.copy(this.up);
    this.backdrop.uCamFwd.value.copy(this.fwd);
    const tv = Math.tan((this.camera.fov * Math.PI) / 360);
    this.backdrop.uTan.value.set(tv * this.camera.aspect, tv);
  }

  private timeDraws(n: number): number {
    const ctx = this.gl.getContext();
    const wait = (): void => ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, this.onePixel);
    wait();
    const t0 = performance.now();
    for (let i = 0; i < n; i++) this.drawPicture();
    wait();
    return performance.now() - t0;
  }

  /**
   * For tests: the last frame's picture painted now, after frames that were advanced without painting (tests/e2e/
   * paint.ts). What the game draws for itself in such frames (the diner's picture, table 7's, the shadows on the
   * glaze) was not painted either, so it is drawn again.
   */
  repaint(): void {
    if (this.lost) return;
    if (this.room.stats.steps !== this.roomPainted) this.room.stale();
    this.room.ready(STEPS);
    this.roomPainted = this.room.stats.steps;
    this.seven.stale();
    this.readySeven();
    this.casts.stale();
    this.casts.draw(this.gl);
    this.timeDraws(1);
  }

  /** Table 7 as the eye sees it now, as the room stands to the plate (render/ending.ts turns and lifts it). */
  private readySeven(): void {
    const b = this.backdrop;
    _v3.copy(this.shared.uCamPos.value as Vector3).applyMatrix3(b.uRoomRot.value);
    _v3.y += b.uRoomLift.value;
    _v4.copy(this.fwd).applyMatrix3(b.uRoomRot.value);
    this.seven.ready(_v3, _v4, this.customer, this.daylight);
  }

  /**
   * For tests: what the last frame's scene costs to draw, in software rendering the work of the rasteriser too:
   * the scene drawn `n` times as the last frame drew it (made to finish each time by reading a pixel back), and
   * again without the donut's frosting and without the near field. Median milliseconds of each; the frosting's own
   * cost is all less noDonut, the near field's all less noField.
   */
  costProbe(n: number): { all: number; noDonut: number; noField: number } {
    const gl = this.gl;
    const ctx = gl.getContext();
    const px = new Uint8Array(4);
    const kids = this.scene.children;
    const was = kids.map((k) => k.visible);
    const time = (hide: unknown): number => {
      kids.forEach((k, i) => (k.visible = was[i] && k !== hide));
      const ms: number[] = [];
      for (let i = 0; i < n; i++) {
        const t0 = performance.now();
        this.drawWorld(gl);
        ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px);
        ms.push(performance.now() - t0);
      }
      ms.sort((a, b) => a - b);
      return ms[ms.length >> 1];
    };
    const out = { all: time(null), noDonut: time(this.donutGroup), noField: time(this.field.group) };
    kids.forEach((k, i) => (k.visible = was[i]));
    return out;
  }

  /** For tests: hold the tilt-shift off whatever the settings say (true), or let them decide again (false). */
  holdTiltOff(off: boolean): void {
    this.post.tiltHeldOff = off;
    this.resize(this.width, this.height);
  }

  setPreset(id: PresetId): void {
    this.presetId = id;
    this.field.setQuality(this.fieldQuality());
    this.donut.uDetail.value = PRESETS[id].detail;
    this.donut.uAniso.value = PRESETS[id].aniso;
    this.resize(this.width, this.height);
  }

  /** The render scale in use, percent: the player's own, or what Automatic has come to. */
  get scaleInUse(): number {
    return this.renderScale > 0 ? this.renderScale : this.autoScale;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
    const ratio = this.renderScale > 0 ? (dpr * this.renderScale) / 100 : (Math.min(dpr, PRESETS[this.presetId].maxPixelRatio) * this.autoScale) / 100;
    this.gl.setPixelRatio(ratio);
    this.gl.setSize(this.width, this.height, false);
    const buf = this.gl.getDrawingBufferSize(_buf);
    // reduced motion takes the tilt-shift away (docs/SPEC.md, the comfort options)
    this.post.configure(PRESETS[this.presetId].post, buf.x, buf.y, this.bloom * 100, this.reduceFlashing, !this.reducedMotion);
    this.room.configure(PRESETS[this.presetId].room);
    this.seven.configure(PRESETS[this.presetId].seven);
    const aspect = this.width / this.height;
    this.camera.aspect = aspect;
    this.camera.fov = verticalFov(this.hfovNow, aspect);
    this.camera.updateProjectionMatrix();
    this.hand.setAspect(aspect);
  }

  /** Effects for events the simulation reported this frame. */
  onEvent(sim: Sim, ev: SimEvent): void {
    this.juice.event(sim, ev);
    this.placed.event(sim, ev);
    // the feedback table's shake, for the rows that matter most (a milestone's comes with its ceremony: game.ts)
    const shake = FEEDBACK[ev.t].shake;
    if (shake > 0 && ev.t !== 'milestone') this.shake.tier(shake);
    if (ev.t === 'blocked') this.hand.dull();
    if (ev.t === 'pluck') {
      const zone = sim.world.tileZone[tileOfCell(ev.cell)];
      const topping = ZONES[zone - 1].topping;
      // a piece of popping candy flies as itself; what is poured later is counted with its zone's topping
      let held = 0;
      if (ev.index === 0) {
        // the tweezers go to the first of them, and bring it up off the glaze with them (hand.ts)
        const h = slotHash(ev.cell, ev.slot);
        const pu = slotU(ev.cell, ev.slot, h);
        const pv = slotV(ev.cell, ev.slot, h);
        surfacePoint(pu, pv, this.plate.toppings[topping].thickness * 0.5, _p);
        surfaceFrame(pu, pv, _f);
        held = this.hand.pluck(sim.d.pluckRate, _p[0], _p[1], _p[2], _v3.set(_f[6], _f[7], _f[8]), this.reducedMotion);
      }
      this.fx.pluck(pieceAsset(sim.world, ev.cell, ev.slot), (ev.cell << 4) | ev.slot, ev.index * 0.035, held);
      saw('flyer');
      this.pouchMix[topping]++;
      this.pulse = 1;
    } else if (ev.t === 'stroke') {
      this.hand.stroke(sim.d.brushRate);
    } else if (ev.t === 'bell') {
      // the service bell rung by hand, ending nothing: the hand presses it
      this.hand.press();
    } else if (ev.t === 'find') {
      this.finds.pickUp(ev.find);
    } else if (ev.t === 'drip') {
      this.moments.landed(ev.tiles);
    } else if (ev.t === 'pop') {
      this.popsNew.push(ev.cell);
    } else if (ev.t === 'gust') {
      // the remote clicks, and the diner's ceiling fan spins up
      this.hand.click();
      this.fanBoost = 1;
      this.gustYaw = ev.yaw;
      this.setGustLeg(ev.u, ev.v, ev.yaw, ev.run);
    } else if (ev.t === 'gustBounce') {
      this.gustYaw = ev.yaw;
      this.setGustLeg(ev.u, ev.v, ev.yaw, sim.s.gust?.left ?? 0);
    } else if (ev.t === 'pourStart') {
      this.pourSeen = 0;
    } else if (ev.t === 'pourEnd') {
      // the last pieces of a run that ended between two frames
      this.aimFunnel(sim, ev.inlet);
      this.pourPieces(sim, ev.n - this.pourSeen);
      this.pourSeen = 0;
      if (sim.s.pouchN === 0) this.pouchMix.fill(0);
    }
  }

  /**
   * While placing: the see-through model at (u, v), tinted when the spot is
   * refused, and a ring on the glaze showing how far it will reach.
   */
  /**
   * Whether the Supply Locker still calls for attention (it has not been opened
   * once). Its lamp then blinks slowly, or glows steadily with reduced flashing;
   * afterwards it is off.
   */
  setLockerCall(on: boolean): void {
    this.lockerCall = on;
  }

  setGhost(kind: PlaceKind | null, u: number, v: number, ok: boolean, radius: number, placing = kind !== null): void {
    this.placing = placing;
    this.placed.setGhost(kind, u, v, ok);
    const ring = this.donut.uRing2.value as Vector4;
    if (!kind) {
      ring.w = 0;
      return;
    }
    ring.set(cellX(u), cellY(v), radius, 0.95);
    // darker than the glaze so the line reads on every frosting colour
    const col = this.donut.uRing2Col.value as Vector3;
    if (ok) col.set(0.03, 0.36, 0.33);
    else col.set(0.75, 0.03, 0.06);
  }

  /** Point the pour stream at an inlet's mouth. */
  private aimFunnel(sim: Sim, inlet: number): void {
    const inl = sim.s.inlets[inlet];
    if (!inl) return;
    surfacePoint(inl.u, inl.v, inl.kind === 0 ? CHUTE_MOUTH : inl.kind === 2 ? POST_MOUTH : PLACED_INLET_MOUTH, _p);
    surfaceFrame(inl.u, inl.v, _f);
    (this.fx.uFunnel.value as Vector3).set(_p[0], _p[1], _p[2]);
    (this.fx.uFunnelN.value as Vector3).set(_f[6], _f[7], _f[8]);
  }

  /**
   * Popping candy that went since the last frame: sparks out of each piece and
   * a burst where it sat (none with reduced flashing), and some of the
   * sprinkles its blast took blown up and away from it. Every kind is held to
   * its rate (pops.ts); past it, fewer and larger sparks stand for more. Pops
   * too far from the eye draw nothing, but what their blasts took is still
   * marked so the vac and the posts do not pull it in.
   */
  private candyPops(sim: Sim, view: View, dt: number): void {
    const w = sim.world;
    const f = sim.fx;
    const near = this.popsNear;
    near.length = 0;
    const mark = this.blastOf;
    mark.fill(0, 0, f.n);
    const all = this.popsNew;
    if (all.length > 0) {
      for (const cell of all) {
        const u = ((cell & GU_MASK) + 0.5) * DU;
        const v = -V_MAX + ((cell >>> GU_SHIFT) + 0.5) * DV;
        if (surfDist(view.u, view.v, u, v) <= POP_FX_RANGE && near.length < 254) near.push(cell);
      }
      for (let i = 0; i < f.n; i++) {
        const cell = f.cells[i];
        for (let k = 0; k < near.length; k++) {
          if (inBlast(near[k], cell)) {
            mark[i] = k + 1;
            break;
          }
        }
        if (mark[i] !== 0) continue;
        for (const pop of all) {
          if (inBlast(pop, cell)) {
            mark[i] = 255;
            break;
          }
        }
      }
      all.length = 0;
    }
    const calm = this.reduceFlashing;
    this.sparkCap.add(near, SPARKS_PER_POP);
    if (!calm) this.burstCap.add(near, 1);
    const out = this.planned;
    this.sparkCap.take(dt, out);
    if (out.length > 0) saw('spark');
    for (let i = 0; i < out.length; i++) {
      this.fx.spark((out[i].cell << 4) | candySlot(w, out[i].cell), SPARK_WIDTH * out[i].scale * (calm ? CALM_SPARK_WIDTH : 1), (i / Math.max(1, out.length)) * 0.016);
    }
    // with reduced flashing no burst plays, not even one that was waiting when it was switched on
    if (calm) this.burstCap.reset();
    else {
      this.burstCap.take(dt, out);
      for (const b of out) this.fx.burst((b.cell << 4) | candySlot(w, b.cell), BURST_SIZE * b.scale);
    }
    // pieces blown off: an even sample of what the near blasts took, as many as the rate allows
    if (near.length === 0) return;
    let pieces = 0;
    for (let i = 0; i < f.n; i++) {
      const k = mark[i];
      if (k === 0 || k === 255) continue;
      let m = f.masks[i];
      while (m !== 0) {
        m &= m - 1;
        pieces++;
      }
    }
    const n = this.blastRate.take(pieces, dt);
    if (n === 0) return;
    const every = pieces / n;
    let seen = 0;
    let next = 0;
    for (let i = 0; i < f.n && next < n; i++) {
      const k = mark[i];
      if (k === 0 || k === 255) continue;
      const cell = f.cells[i];
      const pop = near[k - 1];
      let m = f.masks[i];
      while (m !== 0 && next < n) {
        const bit = m & -m;
        m ^= bit;
        if (seen++ < Math.floor(next * every)) continue;
        const slot = 31 - Math.clz32(bit);
        const az = blastAzimuth(pop, cell) + (cell === pop ? next * 2.4 : (((cell * 7 + slot * 13) % 17) / 17 - 0.5) * 0.6);
        this.fx.blast(pieceAsset(w, cell, slot), (cell << 4) | slot, az, (next / n) * 0.016);
        next++;
      }
    }
  }

  /**
   * Pieces pulled off the glaze since the last frame by the vac (into its
   * nozzle) and by the suction posts near the player (into their intakes), a few
   * a frame, nearest first for the vac. The buffer is cleared by the caller.
   */
  private pulls(sim: Sim, view: View): void {
    const to = this.fx.uSuckTo.value as Vector3[];
    const inl = sim.s.inlets;
    this.postSlot.length = inl.length;
    let posts = 0;
    for (let i = 0; i < inl.length; i++) {
      this.postSlot[i] = -1;
      if (inl[i].kind !== 2 || posts >= POST_MOUTHS) continue;
      if (surfDist(view.u, view.v, inl[i].u, inl[i].v) > POST_FX_RANGE) continue;
      posts++;
      this.postSlot[i] = posts;
      surfacePoint(inl[i].u, inl[i].v, 0.03, _p);
      to[posts].set(_p[0], _p[1], _p[2]);
    }
    const f = sim.fx;
    // the swarm: every piece it took tells its cloud where it is working; a few a frame fly up into it
    to[SWARM_MOUTH].copy(this.swarm.centre[0]);
    to[FLAG_MOUTH].copy(this.swarm.centre[1]);
    let flies = 0;
    let parked = 0;
    // what is over a cap is one puff of sugar dust a frame for each, standing for all of it (fx.ts puff)
    let swarmRest = 0;
    let swarmRestId = -1;
    const parkedNear = sim.s.flag !== null && surfDist(view.u, view.v, sim.s.flag.u, sim.s.flag.v) < POST_FX_RANGE;
    for (let i = 0; i < f.n; i++) {
      const src = f.src[i];
      if (src !== SRC_FLIES && src !== SRC_FLIES_PARKED) continue;
      const cell = f.cells[i];
      const mine = src === SRC_FLIES;
      this.swarm.took(mine ? 0 : 1, cell);
      if (this.blastOf[i] !== 0 || (!mine && !parkedNear)) continue;
      if (mine ? flies >= SWARM_PIECES_PER_FRAME : parked >= SWARM_PIECES_PER_FRAME) {
        swarmRest += popcount16(f.masks[i]);
        swarmRestId = (cell << 4) | (31 - Math.clz32(f.masks[i] & -f.masks[i]));
        continue;
      }
      const m = f.masks[i];
      const slot = 31 - Math.clz32(m & -m);
      this.fx.pull(pieceAsset(sim.world, cell, slot), (cell << 4) | slot, mine ? SWARM_MOUTH : FLAG_MOUTH, SWARM_FLIGHT, (mine ? flies : parked) / SWARM_PIECES_PER_FRAME / 60);
      if (mine) flies++;
      else parked++;
    }
    let vac = 0;
    let post = 0;
    for (let i = 0; i < f.n && (vac < VAC_PIECES_PER_FRAME || post < POST_PIECES_PER_FRAME); i++) {
      // what a candy blast took was blown off, not pulled in (a chain the vac or a post set off)
      if (this.blastOf[i] !== 0) continue;
      const isVac = f.src[i] === SRC_VAC;
      if (isVac ? vac >= VAC_PIECES_PER_FRAME : f.src[i] !== SRC_POSTS || post >= POST_PIECES_PER_FRAME) continue;
      const cell = f.cells[i];
      const mouth = isVac ? 0 : this.postFor(sim, cell);
      if (mouth < 0) continue;
      let m = f.masks[i];
      while (m !== 0) {
        const bit = m & -m;
        m ^= bit;
        const slot = 31 - Math.clz32(bit);
        const topping = pieceAsset(sim.world, cell, slot);
        if (isVac) {
          this.fx.pull(topping, (cell << 4) | slot, 0, VAC_FLIGHT, vac / VAC_PIECES_PER_FRAME / 60);
          if (++vac >= VAC_PIECES_PER_FRAME) break;
        } else {
          this.fx.pull(topping, (cell << 4) | slot, mouth, POST_FLIGHT, post / POST_PIECES_PER_FRAME / 60);
          if (++post >= POST_PIECES_PER_FRAME) break;
        }
      }
    }
    this.fx.puff(swarmRestId, swarmRest);
    if (vac > 0) saw('skid');
    if (vac < VAC_PIECES_PER_FRAME && post < POST_PIECES_PER_FRAME) return;
    // the vac's and the near posts' pieces past their caps: a puff for each, standing for the rest
    let vacAll = 0;
    let postAll = 0;
    let vacId = -1;
    let postId = -1;
    for (let i = 0; i < f.n; i++) {
      if (this.blastOf[i] !== 0) continue;
      const src = f.src[i];
      if (src === SRC_VAC) {
        vacAll += popcount16(f.masks[i]);
        vacId = (f.cells[i] << 4) | (31 - Math.clz32(f.masks[i] & -f.masks[i]));
      } else if (src === SRC_POSTS && post >= POST_PIECES_PER_FRAME && this.postFor(sim, f.cells[i]) >= 0) {
        postAll += popcount16(f.masks[i]);
        postId = (f.cells[i] << 4) | (31 - Math.clz32(f.masks[i] & -f.masks[i]));
      }
    }
    if (vac >= VAC_PIECES_PER_FRAME) this.fx.puff(vacId, vacAll - vac);
    if (post >= POST_PIECES_PER_FRAME) this.fx.puff(postId, postAll - post);
  }

  /** The vac at work: streaks of air and sugar dust set off from here and there in its cone, toward the nozzle. */
  private drawAir(cone: Vector4, dir: Vector4): void {
    const n = Math.min(AIR_PER_FRAME, Math.floor(this.airOwed));
    this.airOwed -= n;
    for (let k = 0; k < n; k++) {
      // (evenly over the cone's ground, but few from close by the nozzle, where they all come together)
      const r = cone.z * (0.35 + 0.65 * Math.sqrt(this.rnd()));
      const a = Math.atan2(dir.y, dir.x) + (this.rnd() * 2 - 1) * dir.z * 0.92;
      const v = cone.y * DV - V_MAX + (r * Math.sin(a)) / R_TUBE;
      if (Math.abs(v) < V_MAX) this.fx.air(cone.x * DU + (r * Math.cos(a)) / ringAt(v), v);
    }
  }

  /**
   * A gust on its way: pale streaks of air race along its front, and the
   * pieces it took since the last frame are blown off along its heading, a few
   * a frame. Nothing is drawn for a gust far from the eye.
   */
  private gustFx(sim: Sim, view: View, dt: number): void {
    const g = sim.s.gust;
    if (g !== null) {
      this.gustYaw = g.yaw;
      if (surfDist(view.u, view.v, g.u, g.v) < GUST_FX_RANGE) {
        this.windOwed += dt * WIND_RATE;
        const n = Math.min(WIND_PER_FRAME, Math.floor(this.windOwed));
        this.windOwed -= n;
        const c = Math.cos(g.yaw);
        const sn = Math.sin(g.yaw);
        const ring = ringAt(g.v);
        // the front moves this fast, metres a second
        const speed = g.step * 60;
        for (let k = 0; k < n; k++) {
          // most at the front, some trailing over the strip it has just bared
          const r = this.rnd();
          const back = -2.5 * this.rnd() - 4 * r * r * r;
          const side = (this.rnd() - 0.5) * g.wid;
          const u = g.u + (back * c - side * sn) / ring;
          const v = g.v + (back * sn + side * c) / R_TUBE;
          if (Math.abs(v) >= V_MAX) continue;
          this.fx.wind(u, v, g.yaw + (this.rnd() - 0.5) * 0.08, speed * (0.9 + 0.45 * this.rnd()), 1.6 + 2.2 * this.rnd());
        }
      }
    } else {
      this.windOwed = 0;
    }
    const f = sim.fx;
    // by display time, so a slow frame throws as many a second as a fast one (up to the frame's cap)
    this.piecesOwed = Math.min(GUST_PIECES_PER_FRAME, this.piecesOwed + dt * GUST_PIECES_RATE);
    const most = Math.floor(this.piecesOwed);
    // the cells the gust cleared this tick, in the order it swept them (one edge of the strip first):
    // take every k-th, so the spray comes off the whole width
    let cells = 0;
    for (let i = 0; i < f.n; i++) if (f.src[i] === SRC_FAN && this.blastOf[i] === 0) cells++;
    const every = Math.max(1, Math.floor(cells / Math.max(1, most)));
    const perCell = Math.max(1, Math.ceil(most / Math.max(1, cells)));
    let blown = 0;
    let seen = 0;
    for (let i = 0; i < f.n && blown < most; i++) {
      if (f.src[i] !== SRC_FAN || this.blastOf[i] !== 0) continue;
      if (seen++ % every !== 0) continue;
      const cell = f.cells[i];
      const cu = ((cell & GU_MASK) + 0.5) * DU;
      const cv = -V_MAX + ((cell >>> GU_SHIFT) + 0.5) * DV;
      if (surfDist(view.u, view.v, cu, cv) > GUST_FX_RANGE * 0.6) continue;
      let m = f.masks[i];
      let fromCell = 0;
      while (m !== 0 && blown < most && fromCell++ < perCell) {
        const bit = m & -m;
        m ^= bit;
        const slot = 31 - Math.clz32(bit);
        this.fx.gusted(pieceAsset(sim.world, cell, slot), (cell << 4) | slot, this.gustYaw + (this.rnd() * 2 - 1) * GUST_SPREAD, (blown / Math.max(1, most)) * dt);
        blown++;
      }
    }
    this.piecesOwed -= blown;
    // nothing left to throw: owe nothing (a later gust starts from its own frame)
    if (blown < most) this.piecesOwed = 0;
  }

  private setGustLeg(u: number, v: number, yaw: number, run: number): void {
    saw('swath');
    const leg = this.gustLeg;
    leg.u = u;
    leg.v = v;
    leg.yaw = yaw;
    leg.run = run;
  }

  /**
   * Where the Fan Remote's gust would land, on screen, for the staff figure to give way round (D215 left the
   * point hidden behind the driver's head): the point on the glaze the rules found under the aim, projected
   * by this frame's camera. Null when the fan is not aimed, the aim finds no glaze, or the point is behind
   * the camera.
   */
  private fanPointOnScreen(view: View): { x: number; y: number; aspect: number } | null {
    const plan = view.fan;
    if (plan === null || plan.why === 'aim' || view.third <= 0) return null;
    surfacePoint(plan.tu, plan.tv, 0, _p);
    _v3.set(_p[0], _p[1], _p[2]).applyMatrix4(this.camera.matrixWorldInverse);
    if (_v3.z >= -this.camera.near) return null;
    _v3.applyMatrix4(this.camera.projectionMatrix);
    const see = this.seePoint;
    see.x = _v3.x;
    see.y = _v3.y;
    see.aspect = this.camera.aspect;
    return see;
  }

  /**
   * The Fan Remote's swath on the glaze. While a gust blows: where it lands,
   * its front, and the ground still ahead of it. Before one, while the remote
   * is aimed (view.fan): where it would land, washed in from where it touches
   * down as far as the fan has come round, stronger once it is ready; a point
   * beyond the reach (or no glaze at all) shows the reach round the feet
   * instead. Nothing on it flashes or moves but the gust's own front.
   */
  private gustFootprint(sim: Sim, view: View): void {
    const gust = this.shared.uGust.value as Vector4;
    const dir = this.shared.uGustDir.value as Vector4;
    const front = this.shared.uGustK.value as Vector4;
    const reach = this.donut.uGustReach.value as Vector4;
    const foot = this.gustFoot;
    const g = sim.s.gust;
    const plan = view.fan;
    // a gust's swath drawn last frame and gone now: it has died away
    if (g === null && foot.shown === 2) saw('swathFade');
    dir.z = 0;
    reach.w = 0;
    foot.shown = 0;
    foot.reach = 0;
    if (g !== null) {
      const leg = this.gustLeg;
      const c = Math.cos(leg.yaw);
      const sn = Math.sin(leg.yaw);
      // how far the front has come from where this leg started, metres
      const along = wrapPi(g.u - leg.u) * ringAt(0.5 * (g.v + leg.v)) * c + (g.v - leg.v) * R_TUBE * sn;
      gust.set(cellX(leg.u), cellY(leg.v), g.wid / 2, leg.run);
      dir.set(c, sn, GUST_FOOT_LANDING, 1);
      front.x = Math.max(0, along);
      this.setFoot(2, leg.u, leg.v, leg.yaw, leg.run, 1);
    } else if (plan !== null && plan.why === '') {
      const fill = sim.d.fanCooldown > 0 ? Math.min(1, Math.max(0, 1 - sim.s.fanCd / sim.d.fanCooldown)) : 1;
      gust.set(cellX(plan.tu), cellY(plan.tv), sim.d.gustWidth / 2, plan.len);
      dir.set(Math.cos(plan.yaw), Math.sin(plan.yaw), fill >= 1 ? GUST_FOOT_READY : GUST_FOOT_COOLING, fill);
      front.x = -1;
      this.setFoot(1, plan.tu, plan.tv, plan.yaw, plan.len, fill);
    } else if (plan !== null && (plan.why === 'far' || plan.why === 'aim')) {
      reach.set(cellX(view.u), cellY(view.v), TOOL_TUNING.gustReach, GUST_REACH_RING);
      foot.reach = 1;
    }
  }

  /** Photo mode: no swath and no reach on the glaze (the gust's front stands still, and comes back as it was). */
  private noFootprint(): void {
    (this.shared.uGustDir.value as Vector4).z = 0;
    (this.donut.uGustReach.value as Vector4).w = 0;
  }

  private setFoot(shown: number, u: number, v: number, yaw: number, len: number, fill: number): void {
    const foot = this.gustFoot;
    foot.shown = shown;
    foot.u = u;
    foot.v = v;
    foot.yaw = yaw;
    foot.len = len;
    foot.fill = fill;
  }

  private rnd(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /** The ceiling fan turns lazily; a gust spins it up and it slows back over a few seconds. */
  private turnFan(dt: number): void {
    this.fanBoost *= Math.exp(-dt * FAN_DECAY);
    if (this.fanBoost < 1e-3) this.fanBoost = 0;
    const spin = FAN_IDLE + FAN_GUST * this.fanBoost;
    const range = this.reduceFlashing ? FAN_BLUR_CALM : FAN_BLUR;
    const b0 = range[0];
    const b1 = range[1];
    const blur = Math.min(1, Math.max(0, (spin - b0) / (b1 - b0)));
    this.fanSpin = spin;
    this.fanBlurred = blur;
    const a = this.backdrop.uFanAngle;
    a.value = (a.value + spin * dt) % (2 * Math.PI);
    this.backdrop.uFanBlur.value = blur * blur * (3 - 2 * blur);
  }

  /** The mouth slot of the post that pulled from this cell: the one working its tile, else the nearest in range; -1 for none. */
  private postFor(sim: Sim, cell: number): number {
    const tile = tileOfCell(cell);
    const inl = sim.s.inlets;
    const target = sim.inletTarget;
    const cu = ((cell & GU_MASK) + 0.5) * DU;
    const cv = -V_MAX + ((cell >>> GU_SHIFT) + 0.5) * DV;
    let best = -1;
    let bestD = sim.d.postRadius + 1;
    for (let i = 0; i < inl.length; i++) {
      const slot = this.postSlot[i];
      if (slot < 0) continue;
      if (i < target.length && target[i] === tile) return slot;
      const d = surfDist(cu, cv, inl[i].u, inl[i].v);
      if (d < bestD) {
        bestD = d;
        best = slot;
      }
    }
    return best;
  }

  /** Draw n poured sprinkles, at most a few a frame; a faster pour makes a wider stream instead (the pieces stand for all n). */
  private pourPieces(sim: Sim, n: number): void {
    if (n <= 0) return;
    saw('stream');
    const pieces = Math.min(n, POUR_PIECES_PER_FRAME);
    const width = pourWidth(sim.d.pourRate);
    this.fx.stream(n, width);
    let total = 0;
    for (let i = 0; i < this.pouchMix.length; i++) total += this.pouchMix[i];
    for (let k = 0; k < pieces; k++) {
      // colours in proportion to what went into the pouch
      let topping = 0;
      if (total > 0) {
        let pick = ((k + 0.5) / pieces) * total;
        for (let i = 0; i < this.pouchMix.length; i++) {
          pick -= this.pouchMix[i];
          if (pick < 0) {
            topping = i;
            break;
          }
        }
      }
      this.fx.pour(topping, width, (k / pieces) * (1 / 60));
    }
    // what was poured leaves the mix
    if (total > 0) {
      const keep = Math.max(0, 1 - n / Math.max(1, sim.s.pouchN + n));
      for (let i = 0; i < this.pouchMix.length; i++) this.pouchMix[i] *= keep;
    }
  }

  /**
   * A colour wave waits until its zone is in sight (sheen.ts): while one does, a few rays a frame through the picture, in
   * turn over the whole of it, and the zone each one meets.
   */
  private lookForZone(sim: Sim, covered: boolean): void {
    const sheens = this.juice.sheens;
    sheens.held = covered;
    for (let n = 0; n < SIGHT_FRAME; n++) {
      const k = sheens.looksFor();
      if (k < 0) return;
      const tan = Math.tan((this.camera.fov * Math.PI) / 360) * 0.92;
      const x = (((k % 6) + 0.5) / 3 - 1) * tan * this.camera.aspect;
      const y = (((k / 6) | 0) + 0.5) / 2 - 1;
      _v3.copy(this.fwd).addScaledVector(this.right, x).addScaledVector(this.up, y * tan).normalize();
      sheens.sight(zoneAhead(this.camAt, _v3, sim.world.tileZone));
    }
  }

  /** Where the eye is for `view` and which way it looks (kept by the renderer: read at once). */
  eyeOf(view: View): { at: Vector3; fwd: Vector3 } {
    this.placeCamera(view);
    return this.eyeIs;
  }

  /** Photo mode is over: the player's own field of view again, for what reads it before the next frame is drawn. */
  ownFov(): void {
    this.setFov(this.hfov);
  }

  /** The field of view across: the player's own, or photo mode's. */
  private setFov(hfov: number): void {
    if (this.hfovNow === hfov) return;
    this.hfovNow = hfov;
    this.camera.fov = verticalFov(hfov, this.camera.aspect);
    this.camera.updateProjectionMatrix();
  }

  /** Photo mode's camera, over its own foot on the frosting: no shake, and nothing of the player's. */
  private photoCamera(ph: PhotoView): void {
    this.setFov(ph.hfov);
    surfaceStand(ph.u, ph.v, ph.h, _p, _f);
    this.turnTo(ph.yaw, ph.pitch);
    this.camAt.set(_p[0], _p[1], _p[2]);
    this.camAway = 0;
    this.setCamera();
  }

  /** The camera's right, forward and up for a heading and an elevation in the frame `_f`. */
  private turnTo(yaw: number, pitch: number): void {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    // flat forward f = cy Tu + sy Tv, right r = sy Tu - cy Tv, up N
    const fx = cy * _f[0] + sy * _f[3];
    const fy = cy * _f[1] + sy * _f[4];
    const fz = cy * _f[2] + sy * _f[5];
    this.flat[0] = fx;
    this.flat[1] = fy;
    this.flat[2] = fz;
    this.right.set(sy * _f[0] - cy * _f[3], sy * _f[1] - cy * _f[4], sy * _f[2] - cy * _f[5]);
    this.fwd.set(cp * fx + sp * _f[6], cp * fy + sp * _f[7], cp * fz + sp * _f[8]);
    this.up.set(-sp * fx + cp * _f[6], -sp * fy + cp * _f[7], -sp * fz + cp * _f[8]);
  }

  private placeCamera(view: View): void {
    if (view.photo) {
      this.photoCamera(view.photo);
      return;
    }
    this.setFov(this.hfov);
    if (view.cold || view.title >= 0) {
      this.stagedCamera(view);
      return;
    }
    if (view.riding) {
      // seated on the Glazier: over the seat, a little behind where the player stands, and lower
      const c = Math.cos(view.rideYaw);
      const sn = Math.sin(view.rideYaw);
      surfacePoint(view.u - (SEAT_BACK * c) / ringAt(view.v), view.v - (SEAT_BACK * sn) / R_TUBE, SEAT_EYE, _p);
    } else {
      surfacePoint(view.u, view.v, view.eye, _p);
    }
    surfaceFrame(view.u, view.v, _f);
    this.turnTo(view.yaw, view.pitch);
    const at = this.camAt.set(_p[0], _p[1], _p[2]);
    if (view.third > 0) {
      // Behind the Glazier: the camera orbits a point over the seat, back
      // along the way it looks, its elevation held where it stays above the glaze.
      surfacePoint(view.u, view.v, THIRD_LOOK_H, _q);
      const op = Math.min(THIRD_PITCH_MAX, Math.max(THIRD_PITCH_MIN, view.pitch));
      const ocp = Math.cos(op);
      const osp = Math.sin(op);
      const [fx, fy, fz] = this.flat;
      const dx = ocp * fx + osp * _f[6];
      const dy = ocp * fy + osp * _f[7];
      const dz = ocp * fz + osp * _f[8];
      let x = _q[0] - dx * view.orbit;
      let y = _q[1] - dy * view.orbit;
      let z = _q[2] - dz * view.orbit;
      // never under the frosting: lift it along the normal below the camera
      uvOfPoint(x, y, z, _uv);
      surfacePoint(_uv[0], _uv[1], 0, _s);
      surfaceFrame(_uv[0], _uv[1], _g);
      const h = (x - _s[0]) * _g[6] + (y - _s[1]) * _g[7] + (z - _s[2]) * _g[8];
      if (h < THIRD_MIN_H) {
        x += _g[6] * (THIRD_MIN_H - h);
        y += _g[7] * (THIRD_MIN_H - h);
        z += _g[8] * (THIRD_MIN_H - h);
      }
      const k = view.third * view.third * (3 - 2 * view.third);
      at.set(_p[0] + (x - _p[0]) * k, _p[1] + (y - _p[1]) * k, _p[2] + (z - _p[2]) * k);
      uvOfPoint(at.x, at.y, at.z, _uv);
      surfacePoint(_uv[0], _uv[1], 0, _s);
      this.eyeBack.u = _uv[0];
      this.eyeBack.v = _uv[1];
      this.eyeBack.over = (at.x - _s[0]) ** 2 + (at.y - _s[1]) ** 2 + (at.z - _s[2]) ** 2 - EYE_HEIGHT * EYE_HEIGHT;
    }
    this.camAway = Math.hypot(at.x - _p[0], at.y - _p[1], at.z - _p[2]);
    if (view.trip === 2) this.zipCamera(view);
    // a shake of the view turns the camera a few pixels' worth (shake.ts; nothing at 0%)
    this.turnForShake();
    this.setCamera();
  }

  /**
   * The shake's offset this frame (pixels of a view SHAKE_LINES tall along the view's up and right) as a turn
   * of the camera: every depth moves by the same pixels on screen (shake.ts, shakeAngle).
   */
  private turnForShake(): void {
    const sk = this.shakeAt;
    if (sk.up === 0 && sk.right === 0) return;
    const k = Math.tan(shakeAngle(1, this.camera.fov));
    const w = this.fwd;
    w.addScaledVector(this.right, sk.right * k).addScaledVector(this.up, sk.up * k).normalize();
    const u = this.up;
    u.addScaledVector(w, -u.dot(w)).normalize();
    this.right.crossVectors(w, u).normalize();
  }

  /**
   * The camera is not the player's: a new shift's cold open holds it (at the ticket, lifting to show the donut, and down
   * to the player's eyes), or the title does (the whole donut, the customer behind it).
   */
  private stagedCamera(view: View): void {
    const q = this.pose;
    const shape = this.shape;
    shape.tanV = Math.tan((this.camera.fov * Math.PI) / 360);
    shape.tanH = shape.tanV * this.camera.aspect;
    const c = view.cold;
    // the stamp's jolt reaches the view through the shake setting (shake.ts)
    if (c) coldCamera(c.t, coldTimeline(c.reduced), c.reduced, this.shake.scale(c.jolt), q, shape);
    else titleCamera(view.title, this.reducedMotion, shape, q, view.titleCards);
    this.right.set(q.right[0], q.right[1], q.right[2]);
    this.up.set(q.up[0], q.up[1], q.up[2]);
    this.fwd.set(q.fwd[0], q.fwd[1], q.fwd[2]);
    if (c) this.turnForShake();
    this.camAt.set(q.pos[0], q.pos[1], q.pos[2]);
    this.camAway = 0;
    this.setCamera();
  }

  /** The camera's matrices from where it is and which way it looks (camAt, fwd, up, right). */
  private setCamera(): void {
    const at = this.camAt;
    const r = this.right;
    const u = this.up;
    const w = this.fwd;
    this.camMatrix.set(r.x, u.x, -w.x, at.x, r.y, u.y, -w.y, at.y, r.z, u.z, -w.z, at.z, 0, 0, 0, 1);
    this.camera.matrix.copy(this.camMatrix);
    this.camera.matrixWorld.copy(this.camMatrix);
    this.camera.matrixWorldInverse.copy(this.camMatrix).invert();
    (this.shared.uCamPos.value as Vector3).copy(at);
  }

  /**
   * On the zipline: from the eye over one anchor, straight across the hole to
   * the eye over the other, facing along the cable with the donut's axis up;
   * the view turns onto the cable at the start and back to the player's own
   * at the end. (With reduced motion the trip is a fade; the HUD covers it.)
   */
  private zipCamera(view: View): void {
    const t = view.tripT;
    surfacePoint(view.tripU, view.tripV, view.eye, _q);
    const a = this.camAt;
    const ex = _q[0] - a.x;
    const ey = _q[1] - a.y;
    const ez = _q[2] - a.z;
    const len = Math.hypot(ex, ey, ez) || 1;
    // eased travel: speeds up off the anchor, slows down onto the other
    const e = t * t * (3 - 2 * t);
    const cx = ex / len;
    const cyy = ey / len;
    const cz = ez / len;
    // the cable's frame: forward along it, up the axis of the donut, right between
    let ux = 0;
    let uy = 1;
    let uz = 0;
    const dot = ux * cx + uy * cyy + uz * cz;
    ux -= dot * cx;
    uy -= dot * cyy;
    uz -= dot * cz;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul;
    uy /= ul;
    uz /= ul;
    // how much of the cable's frame is used: turn onto it, ride, turn off it
    const k = Math.min(1, t / 0.15, (1 - t) / 0.15);
    const kk = k * k * (3 - 2 * k);
    if (t > 0.5) {
      // the second half eases toward the arrival's own view
      surfaceFrame(view.tripU, view.tripV, _g);
      const cy = Math.cos(view.yaw);
      const sy = Math.sin(view.yaw);
      const cp = Math.cos(view.pitch);
      const sp = Math.sin(view.pitch);
      const fx = cy * _g[0] + sy * _g[3];
      const fy = cy * _g[1] + sy * _g[4];
      const fz = cy * _g[2] + sy * _g[5];
      this.fwd.set(cp * fx + sp * _g[6], cp * fy + sp * _g[7], cp * fz + sp * _g[8]);
      this.up.set(-sp * fx + cp * _g[6], -sp * fy + cp * _g[7], -sp * fz + cp * _g[8]);
    }
    toward(this.fwd, cx, cyy, cz, kk);
    toward(this.up, ux, uy, uz, kk);
    // keep the frame square
    const w = this.fwd;
    const u = this.up;
    const d2 = u.dot(w);
    u.addScaledVector(w, -d2).normalize();
    this.right.crossVectors(w, u).normalize();
    // the rider hangs under the cable, a little to its left, so that the trolley runs ahead at the upper right of the view (zipride.ts)
    const off = Math.min(1, t / 0.08, (1 - t) / 0.08);
    const hang = off * off * (3 - 2 * off);
    a.set(a.x + ex * e - (ux * RIDE_UP + (cyy * uz - cz * uy) * RIDE_RIGHT) * hang, a.y + ey * e - (uy * RIDE_UP + (cz * ux - cx * uz) * RIDE_RIGHT) * hang, a.z + ez * e - (uz * RIDE_UP + (cx * uy - cyy * ux) * RIDE_RIGHT) * hang);
    this.zipUp.set(ux, uy, uz);
    this.zipFrom = Math.abs(wrapPi(view.tripU - zipAnchor(0).u)) < 0.5 ? 1 : 0;
  }

  /** The view's own share of the feedback table: it rises with a hop and settles, it goes into a ride and comes out of it. */
  private viewSights(sim: Sim, view: View): void {
    const hop = sim.s.p.hop > 0;
    if (sim === this.viewFor) {
      if (hop && !this.viewHop) saw('hop');
      else if (!hop && this.viewHop) saw('land');
      if (view.trip !== 0 && this.viewTrip === 0) saw('ride');
      else if (view.trip === 0 && this.viewTrip !== 0) saw('arrive');
    }
    this.viewFor = sim;
    this.viewHop = hop;
    this.viewTrip = view.trip;
  }

  /** The pipe round the rider, from the first frame of a ride down a tube to its last (tunnel.ts). The rules leave the player where the ride began until it is over. */
  private rideDown(sim: Sim, view: View): void {
    if (view.trip !== 1) {
      this.tunnel.end();
      return;
    }
    const p = sim.s.p;
    const zone = sim.world.tileZone;
    const f = this.rideFrame;
    f.t = view.tripT;
    f.yaw = view.yaw;
    f.pitch = view.pitch;
    f.du = wrapPi(view.tripU - p.u) * ringAt(p.v);
    f.dv = (view.tripV - p.v) * R_TUBE;
    f.from = zone[tileAt(p.u, p.v)];
    f.to = zone[tileAt(view.tripU, view.tripV)];
    f.calm = this.reduceFlashing;
    this.tunnel.ride(f, this.camera, this.canvas.height);
  }

  /**
   * Draw one frame. dt is the display frame time in seconds. While the context is lost everything but the drawing
   * goes on (the effects age, the queues drain), so the picture that comes back is the world's as it is then.
   */
  frame(sim: Sim, view: View, dt: number): void {
    const t0 = performance.now();
    this.time += dt;
    this.shared.uTime.value = this.time % 3600;
    this.shake.update(dt, this.shakeAt);
    this.shown = view;
    this.placeCamera(view);
    this.viewSights(sim, view);
    this.rideDown(sim, view);

    if (this.lamp) {
      const lit = this.lockerCall && (this.reduceFlashing || this.time % LAMP_PERIOD < LAMP_LIT);
      this.lamp.on.visible = lit;
      this.lamp.off.visible = !lit;
      this.lampLit = lit;
    }

    // past the middle of the hole, the zipline's rider has the pieces round the far anchor made ready
    const over = view.trip === 2 && view.tripT > 0.5;
    const held = this.fieldHeld?.at;
    const ph = view.photo;
    // who looks: the player, or photo mode's camera
    const eyeU = ph ? ph.u : view.u;
    const eyeV = ph ? ph.v : view.v;
    const midU = held ? held[0] : over ? view.tripU : eyeU;
    const midV = held ? held[1] : over ? view.tripV : eyeV;
    // (the levels of detail go by how far the eye is, the field itself by where the player is)
    const back = !held && !over && !ph && view.third > 0 && view.cold === null && view.title < 0 ? this.eyeBack : null;
    this.field.update(sim, midU, midV, back ? back.u : midU, back ? back.v : midV, back ? back.over : ph && !held ? ph.h * ph.h - EYE_HEIGHT * EYE_HEIGHT : 0);
    this.seeField(view);
    // the world's textures are sent again whole when the context comes back (restore)
    if (!this.lost) this.tex.sync(sim);
    // stragglers glow where the tile flags say, swelling slowly
    const swell = stragglerSwell(this.time, this.reduceFlashing);
    this.glowPhase = stragglerPhase(this.time);
    this.glowSwell = swell;
    (this.shared.uStraggler.value as Vector3).set(STRAGGLER_PIECE * (1 - swell), STRAGGLER_HALO * (1 - swell), STRAGGLER_FAR * (1 - swell));
    if (this.syncLive(sim, view.lastTicket, view.cold !== null)) this.atlas.redraw();
    this.coldOpen.update(view.cold);

    const staged = view.cold !== null || view.title >= 0;
    // The aim: an outline on the sprinkles the next pluck will take, and a faint ring on the glaze.
    // nothing is aimed at while the title, the cold open or photo mode holds the camera
    const aim = sim.aim;
    const aimOk = aim.ok && !staged && !ph;
    this.pulse = Math.max(0, this.pulse - dt * 6);
    const idle = this.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(this.time * 5.2);
    const pulse = Math.max(this.pulse, idle * 0.4);
    let n = 0;
    let topping = -1;
    if (aimOk && aim.n > 0) {
      for (let i = 0; i < aim.n && i < 8; i++) {
        const cell = aim.cells[i];
        const tp = pieceAsset(sim.world, cell, aim.slots[i]);
        if (topping < 0) topping = tp;
        if (tp !== topping) continue;
        this.ids[n++] = (cell << 4) | aim.slots[i];
      }
    }
    this.highlight.set(Math.max(0, topping), this.ids, n, pulse, this.highContrast);
    this.outlined = n;
    // The tool's footprint on the glaze, before and while it acts: the tweezers'
    // catch ring, the brush's disc at the aim, the scraper's blade ahead of the feet.
    const p = sim.s.p;
    const tool = p.tool;
    const ring = this.donut.uRing.value as Vector4;
    const rimAt = this.shared.uRimAt.value as Vector4;
    rimAt.w = 0;
    if (aimOk && tool !== TOOL_SCRAPER) {
      const brush = tool === TOOL_BRUSH;
      const r = brush ? sim.d.brushRadius : sim.d.snapRadius + (sim.d.multiPluck > 1 ? 0.09 : 0);
      ring.set(cellX(aim.u), cellY(aim.v), r, brush ? MARK_OF.brush : n > 0 ? MARK_OF.piece : MARK_OF.tweezers);
      surfacePoint(aim.u, aim.v, 0, _p);
      rimAt.set(_p[0], _p[1], _p[2], r);
    } else {
      ring.w = 0;
    }
    const strip = this.donut.uStrip.value as Vector4;
    const stripDir = this.donut.uStripDir.value as Vector4;
    const guide = this.donut.uGuide.value as Vector4;
    const guideS = this.donut.uGuideS.value as Vector4;
    const scraping = tool === TOOL_SCRAPER && !ph;
    // (a tube takes the Glazier along: there it stands until the pipe hides it, and again as soon as the pipe opens)
    const riding = tool === TOOL_RIDE && view.trip !== 2;
    if (scraping) {
      const c = Math.cos(p.yaw);
      const sn = Math.sin(p.yaw);
      const ahead = TOOL_TUNING.bladeAhead;
      strip.set(cellX(view.u + (ahead * c) / ringAt(view.v)), cellY(view.v + (ahead * sn) / R_TUBE), sim.d.bladeWidth / 2, 0.07);
      stripDir.set(c, sn, MARK_OF.strip, p.load > 0 ? 1 : 0);
    } else if (riding) {
      // the deck's footprint: what it clears, under and just around the deck
      const c = Math.cos(view.rideYaw);
      const sn = Math.sin(view.rideYaw);
      const ahead = TOOL_TUNING.deckAhead;
      strip.set(cellX(view.u + (ahead * c) / ringAt(view.v)), cellY(view.v + (ahead * sn) / R_TUBE), sim.d.deckWidth / 2, TOOL_TUNING.deckDepth / 2);
      stripDir.set(c, sn, ph ? 0 : MARK_OF.deck, sim.s.hopperN >= sim.d.hopperCap ? 0 : 1);
    } else {
      stripDir.z = 0;
    }
    // the vac's cone: from the nozzle (vacNozzle ahead of the feet, along the aim) out to its range
    const cone = this.shared.uCone.value as Vector4;
    const coneDir = this.shared.uConeDir.value as Vector4;
    const vacking = tool === TOOL_VAC && view.trip === 0 && !this.placing && !ph;
    const pulling = vacking && (p.prevButtons & BTN_USE) !== 0;
    if (vacking) {
      const c = Math.cos(view.aimYaw);
      const sn = Math.sin(view.aimYaw);
      const noz = TOOL_TUNING.vacNozzle;
      cone.set(cellX(view.u + (noz * c) / ringAt(view.v)), cellY(view.v + (noz * sn) / R_TUBE), sim.d.vacRange, pulling ? MARK_OF.pull : MARK_OF.cone);
      coneDir.set(c, sn, (sim.d.vacCone * Math.PI) / 180, pulling && !this.reducedMotion ? 1.3 : 0);
    } else {
      cone.w = 0;
    }
    if (ph) this.noFootprint();
    else this.gustFootprint(sim, view);
    if (riding) {
      const g = this.glazierPose;
      g.u = view.u;
      g.v = view.v;
      g.yaw = view.rideYaw;
      g.deckWidth = sim.d.deckWidth;
      g.fill = sim.d.hopperCap > 0 ? sim.s.hopperN / sim.d.hopperCap : 0;
      g.topping = kindOn(sim.s.plate, ZONES[sim.world.tileZone[tileAt(view.u, view.v)] - 1].topping);
      g.safe = this.colourBlind;
      g.driver = ph ? ph.driver : view.third > 0.35;
      g.speed = Math.abs(p.rideV);
      g.calm = this.reducedMotion ? 1 : 0;
      g.shake = this.shake.factor;
      g.steady = this.reduceFlashing;
      g.time = this.time;
      g.see = ph ? null : this.fanPointOnScreen(view);
      this.glazier.update(g);
    } else {
      this.glazier.hide();
    }
    if (!ph) this.lanes.update(view.u, view.v, p.yaw, scraping && (p.prevButtons & BTN_USE) !== 0 && view.speed > 0.5, sim.d.bladeWidth / 2);
    const g = scraping ? this.lanes.guide(view.u, view.v) : null;
    if (g) {
      guide.set(cellX(g.u), cellY(g.v), g.cos, g.sin);
      guideS.set(MARK_OF.guide, 0, cellX(view.u), cellY(view.v));
    } else {
      guideS.x = 0;
    }

    // What the player placed, the ant trails, the finds, the busbots, and the shadows of all that stands on the glaze
    // (their picture has its middle where the near field has its own: the shaders look both up from there).
    const casts = this.casts;
    casts.begin(midU, midV);
    this.castStill(sim, view, riding);
    this.placed.calm = this.reducedMotion;
    this.placed.safe = this.colourBlind;
    this.placed.update(sim, dt);
    this.placed.casts(sim, casts);
    this.findsFrame.reduceFlashing = this.reduceFlashing;
    this.findsFrame.reducedMotion = this.reducedMotion;
    this.finds.update(sim, dt, this.findsFrame);
    this.crew.update(sim, dt, casts, eyeU, eyeV, this.reducedMotion, this.placed.fed);
    this.crew.rideZip(view.trip === 2 ? this.camAt : null, this.zipUp, this.zipFrom, this.time);
    // the small moments: the mug and its drip, the housefly and its shadow; the light dims while the mug is overhead
    const mf = this.momentsFrame;
    mf.playerU = view.u;
    mf.playerV = view.v;
    mf.time = this.time;
    this.moments.update(view.drip, view.fly, dt, mf);
    const flyShadow = this.moments.flyShadow(view.fly);
    if (flyShadow > 0) casts.box(view.fly.u, view.fly.v, 1, 0, 0, 0, flyShadow, flyShadow, flyShadow, view.fly.h, view.fly.h + 0.05, 0.9);
    const spotFrom = this.spot.k;
    const spotMoved = this.spot.update(sim, view.u, view.v, dt);
    if (spotFrom === 0 && this.spot.k > 0) saw('spotlight');
    if (spotMoved) this.applySpot();
    if (view.title >= 0) this.lightTitle(sim, spotMoved);
    else if (this.daylight.update(this.dayHeld ?? lightShare(sim), dt) || spotMoved) this.applyDaylight();
    this.seeThrough(view);
    this.under.update(sim.world, eyeU, eyeV);
    this.beacons.update(sim, dt, this.reduceFlashing);
    (this.shared.uKeyCol.value as Vector3).copy(this.keyBase).multiplyScalar(1 - this.moments.dim);

    // Effects: the pouch sits at the hip, a little to the right.
    surfaceFrame(view.u, view.v, _f);
    surfacePoint(view.u, view.v, Math.max(0.3, view.eye - 0.95), _p);
    (this.fx.uPouch.value as Vector3).set(_p[0], _p[1], _p[2]).addScaledVector(this.right, 0.2).addScaledVector(this.fwd, 0.15);
    // The pour: one piece per sprinkle that went down since the last frame. The
    // stream comes into view from the bottom edge, where the pouch is held out.
    surfacePoint(view.u, view.v, view.eye, _p);
    (this.fx.uPourFrom.value as Vector3).set(_p[0], _p[1], _p[2]).addScaledVector(this.fwd, 0.55).addScaledVector(this.up, -0.27).addScaledVector(this.right, 0.1);
    if (sim.s.pourInlet >= 0) {
      this.aimFunnel(sim, sim.s.pourInlet);
      this.pourPieces(sim, sim.s.pourRunN - this.pourSeen);
      this.pourSeen = sim.s.pourRunN;
    }
    this.candyPops(sim, view, dt);
    this.lookForZone(sim, view.covered);
    this.juice.frame(sim, view.u, view.v, view.yaw, dt, this.blastOf, this.swarm, this.crew);
    this.swarm.update(sim, view.u, view.v, view.aimYaw, dt, this.reducedMotion);
    this.pulls(sim, view);
    this.airOwed = pulling && !this.reducedMotion ? this.airOwed + dt * AIR_RATE : 0;
    if (this.airOwed >= 1) this.drawAir(cone, coneDir);
    this.gustFx(sim, view, dt);
    this.turnFan(dt);
    (this.fx.uCamRight.value as Vector3).copy(this.right);
    (this.fx.uCamUp.value as Vector3).copy(this.up);
    this.fx.update(dt);

    // The ending: the giant hand at the rim, and the room seen from the plate while it is up.
    const handWas = this.ending.seen.hand;
    this.ending.update(view.ending, this.camAt, this.fwd, this.up, this.reducedMotion);
    if (!handWas && this.ending.seen.hand) saw('endingHand');
    this.party.update(sim, view.sinceBell, dt, this.reducedMotion);
    // The customer at Table 7: the mug leaves the table while the small moment has it, the customer leans in
    // while the giant hand is out for the plate, and now and then (not with reduced motion) lifts the mug.
    this.customer.update(dt, this.moments.seen.mug, this.ending.seen.hand, this.reducedMotion);
    this.backdrop.uRoomRot.value.copy(this.ending.roomRot);
    this.backdrop.uRoomLift.value = this.ending.roomLift;
    this.backdrop.uRoomDrop.value = this.ending.roomDrop;

    this.seeRoom();

    standAt(view.u, view.v, p.yaw, this.feet);
    const hm = this.handMotion;
    hm.speed = view.speed;
    hm.yawRate = view.yawRate;
    hm.pitchRate = view.pitchRate;
    hm.calm = this.reducedMotion ? 1 : 0;
    hm.tool = tool;
    hm.bladeWidth = sim.d.bladeWidth;
    hm.loaded = p.load > 0 ? 1 : 0;
    hm.pushing = tool === TOOL_SCRAPER && (p.prevButtons & BTN_USE) !== 0 && view.speed > 0.05 ? 1 : 0;
    hm.resting = this.placing;
    // the cold open puts the tweezers in the hand: away until then, then coming up into view
    // (and at the ending the tool makes room for the giant's hand: putby.ts)
    const by = this.putBy.update(view.ending, tool, (p.prevButtons & BTN_USE) !== 0, this.reducedMotion);
    hm.away = view.cold ? 1 - view.cold.hand : by;
    hm.pulling = pulling ? 1 : 0;
    hm.fork = view.fork;
    hm.forkHeat = view.forkHeat;
    hm.forkTick = view.forkTick;
    // with the needle, the fork leans toward what it feels
    hm.forkLean = sim.d.forkNeedle >= 1 && (sim.fork.target >= 0 || sim.fork.candy >= 0) ? sim.fork.bearing : 0;
    hm.viewTan = Math.tan((this.camera.fov * Math.PI) / 360);
    hm.aimed = aimOk;
    if (aimOk) {
      surfacePoint(aim.u, aim.v, 0.01, _p);
      hm.aim.set(_p[0], _p[1], _p[2]);
    }
    this.hand.update(dt, this.camMatrix, hm);
    this.making.step();
    if (tool === TOOL_VAC) {
      // The vac's mouth is drawn by the hand camera, whose field of view is fixed:
      // pulled pieces fly to the point on the main camera's ray through the same spot on screen.
      const k = Math.tan((this.camera.fov * Math.PI) / 360) / Math.tan((this.hand.camera.fov * Math.PI) / 360);
      const m = this.hand.mouth;
      (this.fx.uSuckTo.value as Vector3[])[0].copy(_v3.set(m.x * k, m.y * k, m.z).applyMatrix4(this.camMatrix));
    }

    // nothing is drawn into a lost context
    if (this.lost) {
      this.handDrawn = false;
      return;
    }
    if (this.booth) {
      this.booth.step();
      if (this.booth.done) {
        this.booth.close();
        this.booth = null;
      }
    }
    const gl = this.gl;
    // The diner's picture, while its light changes, and Table 7's, when the player has walked a step or the customer
    // moves: drawn once and kept, and counted with the frame that draws them.
    gl.info.reset();
    this.room.ready(Math.ceil(dt * ROOM_STEPS_PER_S));
    this.readySeven();
    this.casts.draw(gl);
    // The tool in the hand, over the finished frame and tone-mapped in its own shaders (as on Low): the
    // tilt-shift never softens it, and its colours do not bleed into the softened margins. Not while riding
    // (the hand tools are put away; the fork is held out from the seat in first person) or on the zipline.
    this.handDrawn = !ph && view.trip !== 2 && (tool !== TOOL_RIDE || (view.fork > 0 && view.third === 0)) && (!staged || (view.cold !== null && view.cold.hand > 0)) && hm.away < 1;
    this.drawPicture();

    const st = this.stats;
    st.calls = gl.info.render.calls;
    st.triangles = gl.info.render.triangles;
    st.instances = this.field.instances;
    st.fieldDraws = this.field.draws;
    st.rebuilds = this.field.rebuilds;
    st.uploads = this.tex.uploads;
    st.texels = this.tex.texels;
    st.postPasses = this.post.stats.passes;
    st.postFrames = this.post.stats.frames;
    st.postBytes = this.post.stats.bytes;
    st.postTilt = this.post.stats.tilt;
    st.cpuMs = performance.now() - t0;
  }

  /**
   * The world as it is set up now, into the post pass's target in linear light, or straight to the screen on Low
   * (post.ts). The pipe of a ride comes first, nearer than all the world; while it hides everything there is no more to
   * draw.
   */
  private drawWorld(gl: WebGLRenderer): void {
    this.post.begin(gl);
    gl.clear(true, true, false);
    if (this.tunnel.shown) gl.render(this.tunnel.scene, this.camera);
    if (!this.tunnel.whole) gl.render(this.scene, this.camera);
    this.post.end(gl);
  }

  /** The shadows of the Pass, of the machine the player rides and of the player (castmap.ts): first, as they are what is nearest. */
  private castStill(sim: Sim, view: View, riding: boolean): void {
    const casts = this.casts;
    if (riding) {
      const c = Math.cos(view.rideYaw);
      const s = Math.sin(view.rideYaw);
      casts.shape(view.u, view.v, view.rideYaw, CAST_GLAZIER);
      casts.box(view.u, view.v, c, s, CAST_DECK.x, 0, CAST_DECK.hl, sim.d.deckWidth / 2, CAST_DECK.r, CAST_DECK.z0, CAST_DECK.z1, 1);
      if (!view.photo || view.photo.driver) casts.shape(view.u, view.v, view.rideYaw, CAST_DRIVER);
    } else if (!view.photo && view.trip === 0 && !view.cold && view.title < 0) casts.shape(view.u, view.v, view.yaw, CAST_PLAYER, 1, 0.75);
    for (let i = 0; i < PASS_PROPS.length; i++) {
      const p = PASS_PROPS[i];
      casts.shape(p.x / R_MAJOR, p.y / R_TUBE, p.facing, CAST_PROPS[p.id]);
      if (p.id !== 'rail') continue;
      // the checks that hang there now: the order that started it all, and a ticket in each place that has one
      const live = this.passLive;
      for (let k = 0; k <= live.rail.length; k++) {
        if (k === 0 ? live.orderHidden && !live.last : live.rail[k - 1] === null) continue;
        casts.box(p.x / R_MAJOR, p.y / R_TUBE, Math.cos(p.facing), Math.sin(p.facing), RAIL_CHECK.x, this.railAt[k], 0.01, RAIL_CHECK.w / 2, 0.01, RAIL_CHECK.z - RAIL_CHECK.h / 2, RAIL_CHECK.z + RAIL_CHECK.h / 2, 0.9);
      }
    }
  }

  /** Draw the scene as it is set up now, and the tool in the hand over it (handDrawn). */
  private drawPicture(): void {
    const gl = this.gl;
    this.drawWorld(gl);
    if (this.handDrawn) {
      gl.clearDepth();
      gl.render(this.hand.scene, this.hand.camera);
    }
  }

  dispose(): void {
    this.post.dispose();
    this.room.letGo();
    this.seven.letGo();
    this.casts.letGo();
    this.placed.dispose();
    this.finds.dispose();
    this.moments.dispose();
    this.ending.dispose();
    this.coldOpen.dispose();
    this.tunnel.dispose();
    this.party.dispose();
    this.glazier.dispose();
    this.crew.dispose();
    this.swarm.dispose();
    this.tex.dispose();
    this.gl.dispose();
  }
}
