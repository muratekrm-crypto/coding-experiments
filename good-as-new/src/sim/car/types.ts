/**
 * What a car is made of: `CarSpec` describes a model and never changes, `CarState` is one car as it is
 * right now and is plain JSON. Everything the running machine needs is in the state as well (`live`),
 * so a save in the middle of a running engine goes on exactly where it stopped.
 *
 * Units, unless a comment says otherwise: °C, bar above the air outside, volts, amperes, newtons,
 * newton metres, watts, km/h, km, litres per minute, mm. Shares and conditions run from 0 to 1.
 */
import type { Rng } from '../rng.ts';
import type { Observation } from './observe/types.ts';

export type CarId = string;
export type ModelId = string;
/** A place where a part belongs, such as `lead_2`. */
export type SlotId = string;
/** What sort of part it is, such as `lead`. */
export type KindId = string;
export type BoltId = string;
/** A piece of metal that carries sound. */
export type NodeId = string;
/** A stretch of surface that gets dirty, wet or greasy as one. */
export type RegionId = string;
export type MaterialId = string;
export type CauseId = string;
export type DriverId = string;
/** Whoever does something to a car: 'you', 'zeyno', 'cengiz', the owner. */
export type Who = string;

export type Fluid = 'coolant' | 'oil' | 'fuel' | 'brake';

// ---------------------------------------------------------------------------------------------
// The model
// ---------------------------------------------------------------------------------------------

/** What a place inside a car does to the things that sit there. */
export interface Surroundings {
  /** How much of each hot thing's temperature above the air arrives here. */
  heat: { engine?: number; top?: number; rad?: number; exhaust?: number };
  /** How much of the rain and spray outside gets here. */
  wet: number;
  /** How much of the engine's shaking arrives here. */
  shake: number;
  /** How much engine oil it lives in or is hit by. */
  oil: number;
  petrol: number;
  /** What presses from inside, and how much of it. */
  pressure?: { of: 'coolant' | 'oil' | 'fuel' | 'brake' | 'exhaust' | 'intake'; share: number };
  /** How hard something that ties two ends together is pulled here. */
  pull?: number;
}

/**
 * Where a patch can go: round a `tube`, on or in a `hole`, as a `link` between two ends, in a `joint`
 * between flanges, in a `gap` between things that touch or rub, over an electrical `contact`.
 */
export type PlaceKind = 'tube' | 'hole' | 'link' | 'joint' | 'gap' | 'contact';

export interface SlotSpec {
  name: string;
  kind: KindId;
  /** Where its sound enters the metal. */
  node: NodeId;
  /** Where its dirt and its leaks show. */
  region: RegionId;
  /** What has to be off before this comes off or goes on. */
  behind: readonly SlotId[];
  /** What covers it. As long as one of these is on, nobody can see it, touch it, or reach its bolts. */
  under: readonly SlotId[];
  around: Surroundings;
  places: readonly PlaceKind[];
  /** Runs out down to this level when the part is taken off. */
  spills?: { fluid: Fluid; to: number };
  /** These have to be loose before it can be moved to another setting. */
  frees?: readonly BoltId[];
  /** Turns with the engine, so nobody can take it off while that runs. */
  spins?: boolean;
  /** Nobody takes this out in a street like ours. */
  fixed?: boolean;
}

/** What a lamp and a careful eye can find on a part. The words are in `describe.ts`. */
export type Sign =
  | 'glazed' | 'frayed' | 'perished' | 'split' | 'cracked' | 'furred' | 'sooty' | 'corroded' | 'worn'
  | 'burnt' | 'holed' | 'clogged' | 'gone' | 'torn' | 'bent' | 'bulged' | 'greasy' | 'rusty';

/** One sort of part, the same in every model that has it. */
export interface KindSpec {
  name: string;
  /** What you see when one of its numbers is high. A number that is missing here can't be seen. */
  shows: { wear?: Sign; damage?: Sign; dirt?: Sign };
  /** Kilometres of ordinary use that wear it out. */
  life: number;
  /** How it can be set. `right` is what a good mechanic aims for. */
  adjust?: { right: number; low: number; high: number; unit: string };
  /** Bends or moves in use, which breaks everything that sets hard. */
  bends?: boolean;
  /** Can only be cleaned or set lying on the cloth. */
  bench?: boolean;
  /** Has to come off before anything can be poured in under it. */
  lid?: boolean;
  /** Millimetres it can be rocked by hand once its bearing or joint has gone. */
  rocks?: number;
}

export interface BoltSpec {
  /** The part you have to take hold of to see it. */
  slot: SlotId;
  /** Everything that comes loose with it. The first one is `slot`. */
  holds: readonly SlotId[];
  /** `self`: the part is its own bolt, like a plug. `hand`: needs no tool. */
  head: 'bolt' | 'nut' | 'screw' | 'clip' | 'hand' | 'self';
  /** Spanner size in mm, 0 when there is none. */
  size: number;
  /** What a torque wrench would show when it is right. A bolt's `turn` of 1 means this. */
  nm: number;
}

export interface NodeSpec {
  name: string;
  /** What somebody would say who only has ears to go by. */
  zone: string;
  /** Metres in the car's own space. The `node:` marks of a model win over this on screen. */
  at: readonly [number, number, number];
  /** How well it gives sound off to the air. Thin sheet does, thick iron doesn't. */
  air: number;
}

export interface RegionSpec {
  /** Where it is, the way one says it: 'behind the belt'. */
  where: string;
  /** Where drips land next, null for the ground. */
  below: RegionId | null;
}

export interface CylinderSpec {
  /** Where in the cycle it fires, in turns of the crank from 0 to 2. */
  fires: number;
  plug: SlotId;
  lead: SlotId;
  /** The tappets, and the valves under them. */
  inlet: SlotId;
  outlet: SlotId;
  inletValve: SlotId;
  outletValve: SlotId;
  /** The nuts that press its exhaust port shut. */
  nuts: readonly BoltId[];
}

export interface EngineSpec {
  cylinders: readonly CylinderSpec[];
  block: SlotId;
  head: SlotId;
  headGasket: SlotId;
  cover: SlotId;
  sump: SlotId;
  oilPump: { relief: number; perThousand: number };
  litres: number;
  /** Litres of air a second that a wide open throttle lets through. */
  throat: number;
  /** Joules a full, healthy charge gives the crank. */
  work: number;
  /** Joules it takes to squeeze a full charge. */
  squeeze: number;
  /** kg m² of everything that turns with the crank. */
  inertia: number;
  /** Nm: always, per thousand rpm, and for oil as thick as treacle. */
  drag: { rub: number; speed: number; thick: number };
  /** How far the throttle stands open with nobody on it. */
  idle: number;
  /** Everything the spark passes before it reaches the leads. */
  sparkPath: readonly SlotId[];
  /** Everything the petrol passes before it reaches the cylinders. */
  fuelPath: readonly SlotId[];
  carb: SlotId;
  choke: SlotId;
  throttle: SlotId;
  filter: SlotId;
  intake: SlotId;
  vacuum: SlotId;
  points: SlotId;
  timing: SlotId;
}

export interface BeltSpec {
  slot: SlotId;
  /** The part that is levered outward to tighten it. */
  arm: SlotId;
  /** Metres, of the pulley on the crank. */
  radius: number;
  /** Newtons in a belt that is set right. */
  right: number;
  /** What it turns: turns per turn of the crank, inertia in kg m², and the pull its bearing likes. */
  drives: readonly { slot: SlotId; ratio: number; inertia: number; bears: number }[];
}

export interface CoolingSpec {
  cap: SlotId;
  /** bar at which a good cap lets go. */
  opens: number;
  radiator: SlotId;
  hoses: readonly SlotId[];
  thermostat: SlotId;
  housing: SlotId;
  pump: SlotId;
  /** Turned by the pump's pulley, or by a motor of its own. */
  fan: { slot: SlotId; drive: 'belt' | 'motor' };
  /** W per K the radiator gives off in still air, and more in a wind of 10 m/s. */
  core: { still: number; wind: number };
}

export interface ElectricSpec {
  battery: SlotId;
  /** Ampere hours. */
  holds: number;
  clamps: readonly SlotId[];
  strap: SlotId;
  starter: SlotId;
  alternator: SlotId;
  /** Amperes the alternator gives at high speed. */
  gives: number;
  /** Amperes at 13 V. */
  takes: { ignition: number; lights: number; magnet: number };
}

export interface ExhaustSpec {
  manifold: SlotId;
  gasket: SlotId;
  silencer: SlotId;
  tail: NodeId;
}

export interface RoadSpec {
  /** kg with nobody in it. */
  mass: number;
  /** Turns of the crank per turn of the wheel, first gear first. */
  gears: readonly number[];
  /** Metres. */
  wheel: number;
  /** m², drag area. */
  drag: number;
  clutch: SlotId;
  /** Nm a good clutch carries. */
  carries: number;
}

export interface CarSpec {
  id: ModelId;
  name: string;
  slots: Record<SlotId, SlotSpec>;
  bolts: Record<BoltId, BoltSpec>;
  nodes: Record<NodeId, NodeSpec>;
  /** Where each fluid goes in, and how many litres of it. */
  fluids: Record<Fluid, { filler: SlotId; litres: number }>;
  /** Pairs of nodes and how much of a sound gets from one to the other. */
  links: readonly (readonly [NodeId, NodeId, number])[];
  regions: Record<RegionId, RegionSpec>;
  engine: EngineSpec;
  belt: BeltSpec;
  cooling: CoolingSpec;
  electric: ElectricSpec;
  exhaust: ExhaustSpec;
  road: RoadSpec;
}

// ---------------------------------------------------------------------------------------------
// Materials, causes, drivers
// ---------------------------------------------------------------------------------------------

export type Job = 'seal' | 'bind' | 'tension' | 'conduct' | 'insulate' | 'fill' | 'hush';
export type Limit = 'heat' | 'pressure' | 'water' | 'petrol' | 'oil' | 'shaking';

/** Something you can patch a car with. All ratings run from 0, useless, to 5, excellent. */
export interface Material {
  name: string;
  does: Record<Job, number>;
  stands: Record<Limit, number>;
  /** What it stands when something else ties it down, if that is more. */
  tied?: Partial<Record<Limit, number>>;
  /** 0: holds on dirt as well as on clean metal. 1: only on clean metal. */
  fussy: number;
  /** Only does its job from within, stirred into what flows there. */
  inside?: boolean;
  /** Hours until it is hard. */
  sets?: number;
  /** Sets hard, so anything that bends breaks it. */
  brittle?: boolean;
  /** 0: gives up little by little. 1: from one moment to the next. */
  sudden: number;
  /** How it gives up at each limit. */
  dies: Record<Limit, string>;
  /** What it does to its neighbourhood. */
  harms: {
    /** Dirt it leaves on the part. */
    smears?: number;
    /** Share of the radiator or the oilways it clogs when it goes with the flow. */
    clogs?: number;
    /** How fast it polishes a belt, per hour. */
    glazes?: number;
    /** What the part loses beside the patch when that lets go. */
    tears?: number;
    /** How much shaking it hands on to the part. */
    stiff?: number;
    /** How much it thickens oil it gets into. */
    thickens?: number;
  };
}

/** Breaks a car in one believable way, a little different each time. It only ever damages parts. */
export type Cause = (car: CarState, roll: Rng) => void;

/** One stretch of a journey. */
export interface Leg {
  road: 'stand' | 'town' | 'hill' | 'open';
  minutes: number;
  /** km/h, 0 standing. */
  speed: number;
  /** Metres up per metre forward. */
  slope: number;
}

/** How somebody lives with a car. */
export interface Driver {
  /** What a normal day looks like. Each trip starts with the key. */
  trips: readonly { legs: readonly Leg[]; restHours: number }[];
  /** kg on board. */
  cargo: number;
  /** 0 changes gear early, 1 wrings it out. */
  revs: number;
  /** 0 drives on whatever happens, 1 stops at the first wisp of steam. */
  heed: number;
  /** Looks under the bonnet in the morning and tops up what is low. */
  tops: boolean;
}

export interface Weather {
  /** °C by day and at the end of the night. */
  day: number;
  night: number;
  /** 0 dry, 1 cloudburst. */
  rain: number;
}

/** Everything the car module takes from `src/content`. */
export interface CarContent {
  cars: Record<ModelId, CarSpec>;
  kinds: Record<KindId, KindSpec>;
  materials: Record<MaterialId, Material>;
  causes: Record<CauseId, Cause>;
  drivers: Record<DriverId, Driver>;
  /** Puts what a test shows into a sentence or two. */
  describe: (seen: Observation) => string;
  /**
   * Minutes of work in each act, by the name of its command. What isn't listed takes no time. A way of
   * testing can have an entry of its own: `car.test.wipe`.
   */
  minutes: Record<string, number>;
}

// ---------------------------------------------------------------------------------------------
// One car
// ---------------------------------------------------------------------------------------------

export type Grade = 'original' | 'copy' | 'used';

export interface PartState {
  kind: KindId;
  grade: Grade;
  /** What use takes away: 0 new, 1 finished. */
  wear: number;
  /** Something broke: a crack, a hole, a burnt edge, a dry bearing. */
  damage: number;
  /** What sits on it or in it: soot, fur, scale. */
  dirt: number;
  /** How it is set, in the unit its kind names. */
  adjust: number;
  /** Off, it lies on the cloth and still knows its slot. */
  fitted: boolean;
  patch: PatchState | null;
}

export interface PatchState {
  material: MaterialId;
  place: PlaceKind;
  /** What ties it down, if anything. That has a life of its own. */
  tie: { material: MaterialId; life: number } | null;
  /** How well it was put on, and how clean the place was. */
  care: number;
  clean: number;
  /** 1 fresh, 0 gone. */
  life: number;
  hours: number;
  /** How much of its life each limit has taken. */
  spent: Record<Limit, number>;
}

export interface BoltState {
  /** 0 out, 1 just right, 1.4 the thread is gone. */
  turn: number;
  stripped: boolean;
  missing: boolean;
}

export interface FluidState {
  /** 1 is full. More than full is possible for a while. */
  level: number;
  /** Kilometres it has done. */
  age: number;
  /** Share of something that got in by itself and thins it: petrol in oil, water in petrol. */
  foreign: number;
  /** What somebody stirred in on purpose, 1 is a proper dose: molasses in the oil, an egg in the water. */
  stirred: Record<MaterialId, number>;
}

export interface Grime {
  oil: number;
  dust: number;
  soot: number;
  /** Dried coolant. */
  crust: number;
  /** Water, wherever it came from. */
  wet: number;
}

/** Something in the car that isn't part of it. */
export interface Stranger {
  what: string;
  where: RegionId;
  whose: Who | null;
}

export interface LogLine {
  day: number;
  minute: number;
  by: Who;
  /** The command, or what happened. */
  act: string;
  /** Slot, bolt, region or fluid. */
  on?: string;
  /** How far, how tight, how well. */
  much?: number;
  /** Material, cause, test, grade. */
  with?: string;
  /** What they said about it, word for word. */
  said?: string;
  /** How often in a row. */
  times?: number;
}

export interface Controls {
  key: 'off' | 'on' | 'start';
  /** Pedals: 0 up, 1 down. */
  throttle: number;
  clutch: number;
  brake: number;
  /** The knob: 0 in, 1 pulled out. */
  choke: number;
  /** 0 is neutral. */
  gear: number;
  handbrake: boolean;
  lights: boolean;
}

/** What somebody at the wheel is trying to do. Their hands and feet are the `controls`. */
export interface AtTheWheel {
  wish: 'nothing' | 'start' | 'idle' | 'rev' | 'drive' | 'stop';
  /** For `rev` turns a minute, for `drive` km/h. */
  aim: number;
  /** Seconds spent on this attempt, attempts so far, and what the foot has learned. */
  time: number;
  tries: number;
  foot: number;
}

export interface CylinderState {
  /** Share of a full charge it took in at its last breath. */
  fill: number;
  /** Joules the crank put into squeezing it, and joules its last burn gives the crank. */
  gas: number;
  work: number;
  /** Its last push: 0 dead, 1 healthy. */
  push: number;
  /** The same over the last few turns. */
  mean: number;
  /** How hard the last spark jumped where it shouldn't. */
  snap: number;
  /** Petrol on the plug. */
  soaked: number;
  /** Has given up for good, or so it seems. Somebody has been told. */
  dead: boolean;
}

export interface Mean {
  rpm: number;
  fill: number;
  /** Watts of petrol: what burns, what leaves as vapour without having burnt, what never became vapour. */
  fuel: number;
  raw: number;
  drips: number;
  /** 1 burns best, below is lean, above rich. */
  mixture: number;
  /** 0 all cylinders alike, 1 one of them does nothing. */
  uneven: number;
}

/** The machine in motion. Whatever one step needs from the step before is in here. */
export interface LiveState {
  /** Worked out 120 times a second: the car you stand at, or drive. All others only live by the clock. */
  awake: boolean;
  controls: Controls;
  wheel: AtTheWheel;
  /** What is around the car: rain from 0 to 1, metres up per metre, kg on board. */
  world: { rain: number; slope: number; cargo: number };
  /** Turns over by itself. */
  running: boolean;
  /** Below zero when the wheels turn it backwards. */
  rpm: number;
  /** Turns, 0 to 2, 0 is cylinder 1 firing. */
  crank: number;
  /** rpm per second, smoothed. */
  surge: number;
  cylinders: CylinderState[];
  /** Pressure behind the throttle, 0 vacuum, 1 the air outside. */
  manifold: number;
  /** Petrol the walls of the intake hand on with the air. 1 burns best once it has all turned to vapour. */
  film: number;
  /** Petrol in the carburettor. */
  bowl: number;
  /** Joules of petrol that left unburnt and wait in the exhaust. */
  unburnt: number;
  /** How loud the last of it went off. */
  pop: number;
  volts: number;
  /** Amperes from the alternator. */
  amps: number;
  /** Volts by which a battery that is being filled or emptied pretends to be fuller or emptier. */
  polar: number;
  /** The starter's magnet: 0 out, 1 in and the contacts shut. Once it lets go it falls all the way back. */
  magnet: number;
  drops: boolean;
  /** How often a second its contacts have shut lately. */
  clicks: number;
  /** Nm the starter gives the crank. */
  pull: number;
  /** Share of the crank's speed the belt loses. */
  slip: number;
  /** Turns of the crank pulley as the belt has seen them, 0 to 1000. */
  belt: number;
  /** bar in the cooling system. */
  water: number;
  /** Litres a minute that leave past the cap, as steam and spray. */
  vents: number;
  boiling: boolean;
  /** bar behind the oil pump. */
  oil: number;
  /** m/s */
  speed: number;
  /** Turns of the wheels, 0 to 1000. */
  rolled: number;
  /** What the engine does, over about a second. Everything slow lives from this. */
  mean: Mean;
  /** What still hangs in the air. */
  smell: { rubber: number; petrol: number; sweet: number; oil: number; exhaust: number };
  /** Seconds since things that change slowly were last looked at. */
  due: number;
  /** Kilometres at which general wear was last added up. */
  worn: number;
  dice: number;
}

export interface CarState {
  id: CarId;
  model: ModelId;
  owner: Who;
  colour: string;
  plate: string;
  odo: number;
  parts: Record<SlotId, PartState>;
  bolts: Record<BoltId, BoltState>;
  fluids: Record<Fluid, FluidState>;
  heat: {
    /** Water in the engine. */
    engine: number;
    /** Water in the radiator. */
    rad: number;
    exhaust: number;
    /** By how much the iron round the fire is hotter than the water. */
    soak: number;
    ambient: number;
  };
  battery: { charge: number; health: number };
  grime: Record<RegionId, Grime>;
  strangers: Stranger[];
  log: LogLine[];
  live: LiveState;
}
