/**
 * The renderer. One `Stage` holds the scene and everything that lights and draws it; the rest of
 * the game puts objects in it, tells it the light and the camera, and calls `draw` once a frame.
 */
import {
  Color, IcosahedronGeometry, InstancedMesh, Mesh, PerspectiveCamera, Scene, SkinnedMesh, Vector2, Vector3, WebGLRenderer,
} from 'three';
import type { Object3D, WebGLArrayRenderTarget } from 'three';
import { Book } from './book.ts';
import { DAYLIGHT, between, shining, sunDirection } from './daylight.ts';
import type { Daylight } from './daylight.ts';
import { Lens } from './lens.ts';
import { PUPPET_FILM } from '../looks/look.ts';
import type { Look } from './look.ts';
import { Materials } from './materials.ts';
import type { SceneMaterial } from './materials.ts';
import { cells } from './merge.ts';
import { Mirrors, MIRROR_LEVELS, MIRRORED } from './mirrors.ts';
import { Pictures } from './pictures.ts';
import { GLOWS_IN_ORDER, Place, evenVolume } from './place.ts';
import { AutoScale, QUALITY } from './quality.ts';
import type { Quality, QualityName } from './quality.ts';
import type { Regions } from './regions.ts';
import { Screen } from './screen.ts';
import { Shades } from './shades.ts';
import { CASTS, CASTS_STILL, Shadows } from './shadows.ts';
import { sharedUniforms } from './shared.ts';

export interface StageOptions {
  quality?: QualityName;
  look?: Look;
  /** Follow the speed of the machine. Tests leave it off, so their pictures stay the same. */
  autoScale?: boolean;
}

/** How an object takes part, for `Stage.join`. */
export interface Part {
  /** Throws shadows. Default true. */
  casts?: boolean;
  /**
   * Stays where it is until `touch()`. The sun's map then draws it once, and the hand lamp's only
   * draws what the beam can reach of it. For the building and everything merged. Default false.
   */
  still?: boolean;
  /** Is seen in reflections. For still things only. Default false. */
  mirrored?: boolean;
}

/** The lamp in the player's hand. */
export interface HandLamp {
  on: boolean;
  at: Vector3;
  /** The way it shines. */
  to: Vector3;
  colour: string;
  strength: number;
  /** Half the opening of the beam, radians. */
  angle: number;
  reach: number;
}

/** Metres. Smaller cells fit a beam better, but each is a call of its own. */
const CELL = 2;

const isBig = (object: Object3D): object is Mesh => object instanceof Mesh && !(object instanceof SkinnedMesh)
  && !(object instanceof InstancedMesh) && (object.geometry.index?.count ?? 0) > 6000;

/** A cell of a big still mesh. Only shadow maps can see it. */
class Cell extends Mesh {}

function throwInCells(mesh: Mesh): void {
  for (const geometry of cells(mesh.geometry, CELL)) {
    const cell = new Cell(geometry, mesh.material);
    cell.layers.set(CASTS_STILL);
    mesh.add(cell);
    mesh.geometry.addEventListener('dispose', () => geometry.dispose());
  }
}

function dropCells(object: Object3D): void {
  const old: Cell[] = [];
  object.traverse((child) => {
    if (child instanceof Cell) old.push(child);
  });
  for (const cell of old) {
    cell.removeFromParent();
    cell.geometry.dispose();
  }
}

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(60, 1, 0.05, 120);
  readonly materials: Materials;
  readonly pictures: Pictures;
  readonly shades: Shades;
  readonly shadows: Shadows;
  readonly lens: Lens;
  readonly book = new Book();
  readonly lamp: HandLamp = {
    on: false, at: new Vector3(0, 1.5, 0), to: new Vector3(0, -0.5, -1).normalize(),
    colour: '#ffdca8', strength: 4.2, angle: 0.62, reach: 9,
  };
  readonly #shared = sharedUniforms(this.book);
  readonly #screen: Screen;
  readonly #mirrors: Mirrors;
  readonly #sky: Mesh;
  #room: Place;
  #outside: Place;
  #light: Daylight = DAYLIGHT.noon;
  #look: Look;
  #qualityName: QualityName;
  #quality: Quality;
  #crafts: WebGLArrayRenderTarget | null = null;
  #loading = 0;
  readonly #autoScale: boolean;
  #auto: AutoScale;
  #width = 0;
  #height = 0;
  #density = 1;
  #clock = 0;
  /** How far the eye is open right now. 0: it has not seen anything yet. */
  #eye = 0;
  /** Where the lamp was when its shadows were drawn. */
  readonly #lampWas = { at: new Vector3(), to: new Vector3(), angle: 0, reach: 0 };
  #sunStale = true;
  #lampStale = true;
  #mirrorsStale = true;
  /** What can be seen from where. Without it everything in front of the camera is drawn. */
  regions: Regions | null = null;
  /** Set to false while nothing that throws a shadow moves. */
  moving = true;

  constructor(canvas: HTMLCanvasElement, options: StageOptions = {}) {
    this.#look = options.look ?? PUPPET_FILM;
    this.#qualityName = options.quality ?? 'high';
    this.#quality = QUALITY[this.#qualityName];
    this.#autoScale = options.autoScale ?? false;
    this.#auto = new AutoScale(this.#quality.smallest);
    this.renderer = new WebGLRenderer({ canvas, antialias: false, depth: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.scene.matrixWorldAutoUpdate = false;

    this.#screen = new Screen(this.renderer);
    this.pictures = new Pictures(this.renderer, this.#screen);
    this.materials = new Materials(this.book, this.#shared, this.#quality);
    this.materials.applyLook(this.#look);
    this.shades = new Shades(this.#shared);
    this.shades.limit = this.#quality.shades;
    this.shadows = new Shadows(this.renderer, this.#shared, this.#quality.sunMap, this.#quality.lampMap);
    this.lens = new Lens(this.#screen, this.#shared, this.#look, this.#quality);
    this.#mirrors = new Mirrors(this.renderer, this.#screen, this.#shared, this.#quality.mirror);

    this.#outside = new Place('street', { low: [-60, -1, -60], high: [60, 40, 60], mirrorAt: [0, 1.7, 0], openAir: true }, evenVolume({
      door: { level: 0.62, from: [0, 0.8, 0] }, bounce: { level: 0.35, from: [0, -0.5, 0] },
      tubes: { level: 0.2, from: [0, -0.2, 0] }, fire: { level: 0.4, from: [0, 0.7, 0] },
    }));
    this.#room = this.#outside;
    this.#enter();

    this.#sky = new Mesh(new IcosahedronGeometry(1, 3), this.materials.sky());
    this.#sky.frustumCulled = false;
    this.#sky.renderOrder = -1;
    this.#sky.layers.enable(MIRRORED);
    this.scene.add(this.#sky);
    this.light = this.#light;
  }

  /** Loads the pictures of the look. Draw nothing before this is done. */
  async load(): Promise<void> {
    const turn = ++this.#loading;
    const { craft, anisotropy } = this.#quality;
    const { target, facts } = await this.pictures.crafts(this.#look.pictures, craft, anisotropy);
    if (turn !== this.#loading) {
      target.dispose(); // Look or quality changed again meanwhile, and that load will bring its own.
      return;
    }
    this.#crafts?.dispose();
    this.#crafts = target;
    this.#shared.uCraft.value = target.texture;
    this.#shared.uGrimeLayer.value = facts.get('grime')?.layer ?? 0;
    this.book.setPalette(this.#look.palette ?? {});
    this.book.setCrafts(this.#look.crafts, (picture) => {
      const known = facts.get(picture);
      if (known === undefined) throw new Error(`Look "${this.#look.name}" has no picture "${picture}" in ${this.#look.pictures}`);
      return known;
    });
    this.#mirrorsStale = true;
  }

  // ---- What is where ---------------------------------------------------------------------------

  /** Puts an object into the scene and says how it takes part. Works through all its children. */
  join(object: Object3D, { casts = true, still = false, mirrored = false }: Part = {}): void {
    dropCells(object); // It may have been here before, taking part in another way.
    const big: Mesh[] = [];
    object.traverse((child) => {
      const inCells = casts && still && isBig(child);
      if (inCells) big.push(child);
      if (casts && !still) child.layers.enable(CASTS);
      else child.layers.disable(CASTS);
      if (casts && still && !inCells) child.layers.enable(CASTS_STILL);
      else child.layers.disable(CASTS_STILL);
      if (mirrored) child.layers.enable(MIRRORED);
      else child.layers.disable(MIRRORED);
    });
    for (const mesh of big) throwInCells(mesh);
    this.scene.add(object);
    this.#sunStale = this.#lampStale = true;
    this.#mirrorsStale ||= mirrored;
  }

  /** The place you are in or next to: its box, baked light and reflections. */
  get room(): Place {
    return this.#room;
  }

  set room(place: Place) {
    this.#room = place;
    this.#enter();
    this.#mirrors.ask(place);
  }

  /**
   * What lies around `room`. At first an endless street in even light. Sitting in a car, `room` is
   * its cabin and this is the shop or the street.
   */
  get outside(): Place {
    return this.#outside;
  }

  set outside(place: Place) {
    if (this.#room === this.#outside) this.#room = place;
    this.#outside = place;
    this.#enter();
    this.#mirrors.ask(place);
  }

  #enter(): void {
    const u = this.#shared;
    const { room, outside } = this;
    if (room === outside) {
      // Nowhere is inside: an empty box far away.
      u.uRoomLow.value.setScalar(1e6);
      u.uRoomHigh.value.setScalar(1e6);
    } else {
      u.uRoomLow.value.copy(room.low);
      u.uRoomHigh.value.copy(room.high);
    }
    u.uFade.value = room.fade;
    this.#open();
    u.uVolumeIn.value = room.volume.texture;
    u.uVolumeLowIn.value.copy(room.volume.low);
    u.uVolumeSizeIn.value.copy(room.volume.size);
    u.uVolumeReachIn.value.copy(room.volume.reach);
    u.uVolumeOut.value = outside.volume.texture;
    u.uVolumeLowOut.value.copy(outside.volume.low);
    u.uVolumeSizeOut.value.copy(outside.volume.size);
    u.uVolumeReachOut.value.copy(outside.volume.reach);
    this.#shine();
    this.#showMirrors();
  }

  /** Where daylight gets into the room. A shutter may move, so this is looked up every frame. */
  #open(): void {
    const { opening } = this.#room;
    const u = this.#shared;
    if (opening === null) u.uOpening.value.set(0, 0, 0, 0);
    else {
      u.uOpening.value.set(opening.left, opening.bottom, opening.right, opening.top);
      u.uOpeningAt.value = opening.z;
    }
  }

  /** The strengths of baked light depend on whether a place lies under the sky. */
  #shine(): void {
    const u = this.#shared;
    const light = this.#light;
    const of = (place: Place) => (place.openAir ? light.outside : light.inside);
    GLOWS_IN_ORDER.forEach((name, i) => {
      u.uGlowIn.value[i]?.set(...shining(of(this.#room)[name]));
      u.uGlowOut.value[i]?.set(...shining(of(this.#outside)[name]));
    });
    u.uRain.value = this.#outside.openAir ? light.wet : 0;
  }

  #showMirrors(): void {
    const u = this.#shared;
    const { room, outside } = this;
    u.uMirrorIn.value = room.mirror?.texture ?? null;
    u.uMirrorOut.value = outside.mirror?.texture ?? null;
    u.uMirrorAtIn.value.copy(room.mirrorAt);
    u.uMirrorAtOut.value.copy(outside.mirrorAt);
    room.mirrorBox.forEach((corner, i) => u.uMirrorBoxIn.value[i]?.copy(corner));
    outside.mirrorBox.forEach((corner, i) => u.uMirrorBoxOut.value[i]?.copy(corner));
    u.uMirrorKnown.value.set(room.mirrorKnown, outside.mirrorKnown, MIRROR_LEVELS - 1, MIRROR_LEVELS - 1);
  }

  /** Tells the renderer that still things changed: reflections and shadows are made anew. */
  touch(): void {
    this.#sunStale = this.#lampStale = this.#mirrorsStale = true;
  }

  // ---- Light -----------------------------------------------------------------------------------

  get light(): Daylight {
    return this.#light;
  }

  set light(light: Daylight) {
    this.#light = light;
    const u = this.#shared;
    this.#shine();
    u.uSunTo.value.set(...sunDirection(light.sun));
    u.uSunColour.value.set(...shining(light.sun));
    u.uSkyTop.value.set(...shining(light.sky.top));
    u.uSkyRim.value.set(...shining(light.sky.rim));
    u.uSkyGround.value.set(...shining(light.sky.ground));
    u.uSkyHaze.value = light.sky.haze;
    u.uClouds.value = light.sky.clouds;
    u.uLeaves.value = light.sun.leaves ?? 0;
    u.uAirColour.value.set(...shining(light.air));
    u.uAirDensity.value = light.air.density;
    this.lens.grade = this.#look.grade?.(light.grade) ?? light.grade;
    this.#sunStale = this.#mirrorsStale = true;
  }

  // ---- Look, quality, size ---------------------------------------------------------------------

  get look(): Look {
    return this.#look;
  }

  async setLook(look: Look): Promise<void> {
    this.#look = look;
    this.materials.applyLook(look);
    this.lens.look = look;
    this.lens.grade = look.grade?.(this.#light.grade) ?? this.#light.grade;
    await this.load();
  }

  get quality(): QualityName {
    return this.#qualityName;
  }

  async setQuality(name: QualityName): Promise<void> {
    if (name === this.#qualityName) return;
    const before = this.#quality;
    const quality = QUALITY[name];
    this.#qualityName = name;
    this.#quality = quality;
    this.#auto = new AutoScale(quality.smallest);
    this.materials.applyQuality(quality);
    this.shades.limit = quality.shades;
    this.shadows.resize(quality.sunMap, quality.lampMap);
    this.#mirrors.resize(quality.mirror);
    this.lens.quality = quality;
    this.#fit();
    this.touch();
    if (before.craft !== quality.craft || before.anisotropy !== quality.anisotropy) await this.load();
  }

  /** Size of the canvas on the page, and how many device pixels one of its pixels has. */
  resize(width: number, height: number, density = 1): void {
    this.#width = width;
    this.#height = height;
    this.#density = density;
    this.#fit();
  }

  #fit(): void {
    if (this.#width === 0) return;
    const density = Math.min(this.#density, this.#quality.density);
    const [width, height] = [Math.round(this.#width * density), Math.round(this.#height * density)];
    const size = this.renderer.getSize(new Vector2());
    if (size.x !== width || size.y !== height) this.renderer.setSize(width, height, false);
    this.lens.resize(Math.round(width * this.#auto.scale), Math.round(height * this.#auto.scale));
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  // ---- Every frame -----------------------------------------------------------------------------

  /** `dt` in seconds; 0 draws the same moment again. */
  draw(dt: number): void {
    if (this.#crafts === null) return;
    this.#clock += dt;
    this.#shared.uClock.value = this.#clock;
    if (this.#autoScale) {
      const before = this.#auto.scale;
      if (this.#auto.update(dt) !== before) this.#fit();
    }
    this.scene.updateMatrixWorld();
    this.camera.updateMatrixWorld();
    this.#adapt(dt);
    this.#open();
    this.shades.update(this.camera.position);
    this.#drawShadows();
    this.#drawMirrors(1);
    this.#drawScene();
  }

  /** Finishes everything that is normally spread over several frames. For loading screens and tests. */
  settle(): void {
    this.scene.updateMatrixWorld();
    this.shades.update(this.camera.position);
    this.#drawShadows();
    // Twice, so that chrome is seen in chrome.
    for (let i = 0; i < 2; i++) {
      this.#askMirrors();
      this.#drawMirrors(12);
    }
  }

  /** Gets the eye used to the light where the camera is, at once. After a cut. */
  blink(): void {
    this.#eye = 0;
  }

  #adapt(dt: number): void {
    const { exposure } = this.#light;
    const of = (place: Place) => (place.openAir ? exposure.outside : exposure.inside);
    const wanted = between(of(this.#outside), of(this.#room), this.#room.share(this.camera.position));
    // Out of the dark it takes a moment, into the dark a while.
    const pace = wanted < this.#eye ? 3.2 : 1.3;
    this.#eye = this.#eye === 0 ? wanted : between(this.#eye, wanted, 1 - Math.exp(-dt * pace));
    this.#shared.uExposure.value = this.#eye;
  }

  #drawShadows(): void {
    const { lamp } = this;
    const u = this.#shared;
    if (this.#sunStale || (this.moving && this.#light.sun.strength > 0)) {
      this.shadows.drawSun(this.scene, u.uSunTo.value, this.#sunStale);
      this.#sunStale = false;
    }
    const held = this.#lampWas;
    const lampMoved = !held.at.equals(lamp.at) || !held.to.equals(lamp.to) || held.angle !== lamp.angle || held.reach !== lamp.reach;
    if (lamp.on && (this.moving || lampMoved || this.#lampStale)) {
      this.shadows.drawLamp(this.scene, lamp.at, lamp.to, lamp.angle, Math.min(lamp.reach, this.#quality.lampShadows));
      held.at.copy(lamp.at);
      held.to.copy(lamp.to);
      held.angle = lamp.angle;
      held.reach = lamp.reach;
      this.#lampStale = false;
    }
    const strength = lamp.on ? lamp.strength : 0;
    u.uLampColour.value.set(...shining({ colour: lamp.colour, strength }));
    u.uLampAt.value.copy(lamp.at);
    u.uLampTo.value.copy(lamp.to);
    u.uLampCone.value.set(Math.cos(lamp.angle * 0.4), Math.cos(lamp.angle), lamp.reach);
  }

  #askMirrors(): void {
    this.#mirrors.ask(this.#room);
    if (this.#room !== this.#outside) this.#mirrors.ask(this.#outside);
    this.#mirrorsStale = false;
  }

  #drawMirrors(faces: number): void {
    if (this.#mirrorsStale) this.#askMirrors();
    if (!this.#mirrors.busy) return;
    // The hand lamp moves too fast to be part of a picture that is taken now and then.
    const lamp = this.#shared.uLampColour.value.clone();
    this.#shared.uLampColour.value.set(0, 0, 0);
    if (this.#mirrors.work(this.scene, faces)) this.#showMirrors();
    this.#shared.uLampColour.value.copy(lamp);
  }

  #drawScene(): void {
    const { renderer, camera, lens } = this;
    this.regions?.update(camera);
    renderer.setClearColor(new Color(0, 0, 0), 1);
    renderer.setRenderTarget(lens.target);
    renderer.render(this.scene, camera);
    lens.develop(camera.near, camera.far);
  }

  dispose(): void {
    this.#loading++;
    for (const place of new Set([this.#room, this.#outside])) place.dispose();
    this.#sky.geometry.dispose();
    (this.#sky.material as SceneMaterial).dispose();
    this.materials.dispose();
    this.shadows.dispose();
    this.#mirrors.dispose();
    this.lens.dispose();
    this.pictures.dispose();
    this.#screen.dispose();
    this.#crafts?.dispose();
    this.book.dispose();
    this.renderer.dispose();
  }
}
