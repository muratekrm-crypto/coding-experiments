// Placeholder flight module — replaced by the flight agent. Contract: CONTRACTS.md "Flight model".
import * as THREE from 'three';

export const AIRCRAFT = { c172: { id: 'c172', name: 'Cessna 172S Skyhawk', gearHeight: 1.2 } };

export function createInput() {
  const controls = { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: 0, flapsDetent: 0, gearDown: true, parkingBrake: false, speedbrake: 0, lightsOn: true, trim: 0 };
  return { controls, bindings: [], update() {}, reset() {}, setAxisOverride() {}, trigger() {} };
}

export function createFlightSim({ config, world }) {
  const state = {
    position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(),
    angularVelocity: new THREE.Vector3(), airspeed: 0, ias: 0, groundSpeed: 0, verticalSpeed: 0,
    altitudeMSL: 0, altitudeAGL: 0, heading: 0, pitch: 0, roll: 0, aoa: 0, sideslip: 0, gForce: 1,
    throttle: 0, engineRpm: 0, flaps: 0, flapsDetent: 0, gearDown: true, gearPosition: 1, brake: 0,
    parkingBrake: false, surfaces: { elevator: 0, aileron: 0, rudder: 0 }, onGround: true, stall: false,
    stallWarning: false, crashed: false, crashReason: null, lightsOn: true, config,
  };
  return {
    state,
    reset(spawn) {
      const gh = spawn.onGround ? world.groundAt(spawn.x, spawn.z).height + (config.gearHeight ?? 1.2) : spawn.alt;
      state.position.set(spawn.x, gh, spawn.z);
      state.heading = spawn.heading;
      state.quaternion.setFromEuler(new THREE.Euler(0, (-spawn.heading * Math.PI) / 180, 0, 'YXZ'));
      state.crashed = false;
    },
    update() {},
  };
}
