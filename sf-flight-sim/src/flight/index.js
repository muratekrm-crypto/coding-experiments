// Placeholder flight module — replaced by the flight agent. Contract: see CONTRACTS.md.
import * as THREE from 'three';

export const AIRCRAFT = {
  c172: { id: 'c172', name: 'Cessna 172 Skyhawk' },
};

export function createInput(ctx) {
  const controls = { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: 0, flaps: 0, gearDown: true, parkingBrake: false };
  return { controls, bindings: [], update() {}, reset() {} };
}

export function createFlightSim({ config, world, bus }) {
  const state = {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    velocity: new THREE.Vector3(),
    angularVelocity: new THREE.Vector3(),
    airspeed: 0, groundSpeed: 0, verticalSpeed: 0, altitudeMSL: 0, altitudeAGL: 0,
    heading: 0, pitch: 0, roll: 0, aoa: 0, sideslip: 0, gForce: 1,
    throttle: 0, engineRpm: 0, flaps: 0, flapsDetent: 0, gearDown: true, gearPosition: 1, brake: 0,
    surfaces: { elevator: 0, aileron: 0, rudder: 0 },
    onGround: true, stall: false, crashed: false, crashReason: null, lightsOn: true,
    config,
  };
  return {
    state,
    reset(spawn) {
      state.position.set(spawn.x, (spawn.onGround ? world.groundAt(spawn.x, spawn.z).height + 1.2 : spawn.alt), spawn.z);
      state.heading = spawn.heading;
      state.quaternion.setFromEuler(new THREE.Euler(0, -spawn.heading * Math.PI / 180, 0, 'YXZ'));
      state.crashed = false;
    },
    update(dt, controls) {},
  };
}
