// Fake animated `engine.aircraft` used only to develop/screenshot HUD, cameras and audio while
// the real aircraft manager (agent G1) is not yet available. Matches the §9 contract shape.
// Flies a smooth circuit so every HUD/camera/audio path gets exercised (banking, climbing,
// varying throttle); individual fields can be overridden live via `--eval` for specific shots
// (e.g. `sim.fake.state.controls.gearPos = 1`).
import * as THREE from 'three';
import { AIRCRAFT_DEFS, AIRCRAFT_LIST } from '../src/aircraft/defs/index.js';
import { ORDER } from '../src/core/engine.js';
import { headingOf, KT } from '../src/core/geo.js';

const D2R = Math.PI / 180;
const AXIS_X = new THREE.Vector3(1, 0, 0), AXIS_Y = new THREE.Vector3(0, 1, 0), AXIS_Z = new THREE.Vector3(0, 0, 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function makeState() {
  return {
    position: new THREE.Vector3(), quaternion: new THREE.Quaternion(),
    velocity: new THREE.Vector3(), angularVelocity: new THREE.Vector3(),
    ias: 0, tas: 0, gs: 0, mach: 0, vs: 0, altitude: 0, agl: 0,
    heading: 0, pitch: 0, roll: 0, aoa: 0, beta: 0, gLoad: 1,
    onGround: false, crashed: false, stall: false, overspeed: false,
    accel: new THREE.Vector3(0, 9.81, 0), groundType: '', stallWarning: 0,
    controls: {
      pitch: 0, roll: 0, yaw: 0, throttle: 0.65, flaps: 0, flapsPos: 0, gear: 0, gearPos: 0, brakes: 0, parkingBrake: 0,
      spoilers: 0, trim: 0, autopilot: { on: false, altitude: 0, heading: 0 },
    },
    engine: { running: true, rpm: 2100, n1: 60, thrust: 0.6, power: 0.6, afterburner: false },
    surfaces: { aileron: 0, elevator: 0, rudder: 0, flaps: 0, spoilers: 0, steer: 0 },
    lights: { nav: true, beacon: true, strobe: true, landing: false, taxi: false },
    wheels: [{ name: 'nose', compression: 0.5, onGround: false, spin: 0 }, { name: 'mainL', compression: 0.5, onGround: false, spin: 0 }, { name: 'mainR', compression: 0.5, onGround: false, spin: 0 }],
    fuel: 0.8, warnings: { stall: false, pullUp: false, overspeed: false, gear: false },
  };
}

export function createFakeAircraft(engine, initialType = 'c172') {
  const pose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
  const state = makeState();
  const center = new THREE.Vector3(0, 0, 0);
  let t = 0;
  const qYaw = new THREE.Quaternion(), qPitch = new THREE.Quaternion(), qRoll = new THREE.Quaternion();

  const player = { typeId: initialType, def: AIRCRAFT_DEFS[initialType], state, pose, model: null };

  // A crude placeholder shape (no real G2 model in this sandbox) so chase/orbit/flyby views have
  // something to frame. Sized roughly per aircraft geometry.
  const placeholder = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.55, metalness: 0.1 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.6 });
  function buildPlaceholder() {
    placeholder.clear();
    const g = player.def.geometry;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(g.fuselageWidth * 0.42, g.length * 0.72, 4, 8), bodyMat);
    body.rotation.x = Math.PI / 2; body.position.z = (g.noseZ + g.tailZ) / 2 * -0.15;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(g.span, g.length * 0.02, g.wing.rootChord), wingMat);
    wing.position.set(0, g.wing.rootY * 0.3, g.wing.leadingEdgeZ + g.wing.rootChord * 0.5);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(g.htail.span, g.length * 0.015, g.htail.rootChord), wingMat);
    tail.position.set(0, g.htail.y, g.htail.z);
    placeholder.add(body, wing, tail);
    placeholder.scale.setScalar(1);
  }
  buildPlaceholder();
  engine.scene.add(placeholder);

  const manager = {
    types: AIRCRAFT_LIST.map((id) => ({ id, name: AIRCRAFT_DEFS[id].name, short: AIRCRAFT_DEFS[id].short })),
    player,
    spawn(typeId, spawnInfo) {
      if (typeId && AIRCRAFT_DEFS[typeId] && typeId !== player.typeId) { player.typeId = typeId; player.def = AIRCRAFT_DEFS[typeId]; buildPlaceholder(); }
      t = 0;
      if (spawnInfo?.position) center.set(spawnInfo.position.x, 0, spawnInfo.position.z);
      engine.events.emit('spawn', { aircraft: player.typeId, spawn: spawnInfo, silent: false });
    },
    reset() { manager.spawn(player.typeId, { position: state.position.clone() }); },
    setAssist(name, on) { console.log(`[H-fake] setAssist(${name}, ${on})`); },
    getEyePosition(out) {
      const eye = player.def.geometry.eye;
      return out.set(eye[0], eye[1], eye[2]).applyQuaternion(pose.quaternion).add(pose.position);
    },
    // system hooks
    name: 'aircraft', order: ORDER.AIRCRAFT,
    update(dt) {
      t += dt;
      const def = player.def;
      const jet = def.category !== 'piston';
      const radius = jet ? 2400 : 950;
      const omega = jet ? 0.038 : 0.08;
      const angle = t * omega;
      const alt = (jet ? 900 : 320) + Math.sin(t * 0.055) * 110;
      const prevX = state.position.x, prevZ = state.position.z, prevAlt = state.position.y || alt;
      const x = center.x + Math.sin(angle) * radius, z = center.z - Math.cos(angle) * radius;
      const dx = x - prevX, dz = z - prevZ;
      if (Math.hypot(dx, dz) > 1e-4) state.heading = headingOf(dx, dz);
      state.vs = (alt - prevAlt) / Math.max(dt, 1e-4);
      state.position.set(x, alt, z);
      state.roll = 14 + Math.sin(t * 0.22) * 9;
      state.pitch = Math.sin(t * 0.15) * 2 + clamp(state.vs * 0.02, -6, 6);
      state.aoa = 3.2 + Math.sin(t * 0.4) * 1.2;
      state.beta = Math.sin(t * 0.5) * 0.4;
      state.gLoad = 1 + Math.sin(t * 0.8) * 0.12;
      state.accel.set(Math.sin(t * 0.8) * 0.6, 9.81 * state.gLoad, Math.sin(t * 0.35) * 0.4);
      state.altitude = alt; state.agl = Math.max(0, alt - 2); state.onGround = false;

      const tasKt = def.perf.cruiseKt || (jet ? 260 : 105);
      state.tas = tasKt * KT * (0.94 + Math.sin(t * 0.1) * 0.04);
      state.ias = state.tas * 0.985; state.gs = state.tas; state.mach = state.tas / 343;

      const c = state.controls;
      c.throttle = clamp((jet ? 0.72 : 0.65) + Math.sin(t * 0.2) * 0.1, 0, 1);
      const eng = state.engine;
      eng.running = true;
      if (def.category === 'piston') { eng.rpm = 1950 + c.throttle * 700; eng.n1 = null; eng.power = c.throttle; }
      else { eng.n1 = 52 + c.throttle * 42; eng.rpm = null; eng.thrust = c.throttle; }
      eng.afterburner = def.category === 'fighter' && c.throttle > 0.93;

      qYaw.setFromAxisAngle(AXIS_Y, -state.heading * D2R);
      qPitch.setFromAxisAngle(AXIS_X, state.pitch * D2R);
      qRoll.setFromAxisAngle(AXIS_Z, -state.roll * D2R);
      state.quaternion.copy(qYaw).multiply(qPitch).multiply(qRoll);
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(state.quaternion).multiplyScalar(state.tas);
      state.velocity.set(fwd.x, state.vs, fwd.z);

      pose.position.copy(state.position);
      pose.quaternion.copy(state.quaternion);
      placeholder.position.copy(state.position);
      placeholder.quaternion.copy(state.quaternion);
    },
  };
  return manager;
}
