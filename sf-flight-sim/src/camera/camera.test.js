import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { CameraDirector, CAMERA_MODES, CLEAR_TAU, TREE_CLEAR } from './director.js';
import { VISTAS } from './vistas.js';
import { SpringVec3, springScalar } from './spring.js';

// hilly fake world: terrain everywhere (no water), sea level elsewhere
const hill = (x, z) => 40 + 35 * Math.sin(x / 90) * Math.cos(z / 110);
const world = {
  groundAt: (x, z, out = {}) => Object.assign(out, { height: hill(x, z), type: 'ground', friction: 0.8 }),
  heightAt: (x, z) => hill(x, z),
};
const info = { cockpitEye: [-0.3, 0.5, -1.5], cockpitFov: 64, cockpitPitch: -0.1, chase: { distance: 15, height: 3.5 }, radius: 6 };

function makeTarget() {
  return { position: new THREE.Vector3(0, 60, 0), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(0, 0, -50), info, vs: { gForce: 1, onGround: false } };
}

function fly(director, T, frames, fn, after) {
  const e = new THREE.Euler();
  for (let i = 0; i < frames; i++) {
    const t = i / 60;
    fn?.(t, T, e);
    director.update(1 / 60, T);
    after?.(t);
  }
}

describe('CameraDirector', () => {
  it('never puts the camera below the ground in any mode, at any attitude', () => {
    for (const mode of [...CAMERA_MODES, 'replay']) {
      const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1e5);
      const replay = {
        active: true,
        elapsed: 0,
        duration: 12,
        startAt: 0,
        endAt: 12,
        poseAt: (t, out) => {
          out.position.set(t * 50, hill(t * 50, 0) + 3, 0);
          out.quaternion.identity();
          out.velocity.set(50, 0, 0);
          return out;
        },
      };
      const d = new CameraDirector({ camera, world, getReplay: () => replay });
      d.setMode(mode);
      const T = makeTarget();
      let worst = Infinity;
      fly(d, T, 720, (t, T2, e) => {
        // skim the hills 3 m above the terrain while rolling, pitching and yawing hard
        const x = Math.sin(t * 0.7) * 400;
        const z = -t * 60;
        T2.position.set(x, hill(x, z) + 3, z);
        e.set(Math.sin(t * 1.3) * 1.2, t * 0.8, Math.sin(t * 2.1) * 3, 'YXZ');
        T2.quaternion.setFromEuler(e);
        T2.velocity.set(Math.cos(t * 0.7) * 280, 0, -60);
        replay.elapsed = t % 12;
      }, () => {
        const p = camera.position;
        worst = Math.min(worst, p.y - hill(p.x, p.z));
      });
      expect(worst, `mode ${mode}`).toBeGreaterThanOrEqual(-1e-6);
    }
  });

  it('never goes below the water surface over the Bay (seabed far below)', () => {
    const sea = {
      groundAt: (x, z, out = {}) => Object.assign(out, { height: 0, type: 'water', friction: 0.8 }),
      heightAt: () => -12, // seabed
    };
    for (const mode of CAMERA_MODES) {
      const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1e5);
      const d = new CameraDirector({ camera, world: sea });
      d.setMode(mode);
      const T = makeTarget();
      let worst = Infinity;
      fly(d, T, 600, (t, T2, e) => {
        // skimming the water at 2 m in a steep descending, rolling turn
        T2.position.set(Math.sin(t) * 300, 2 + Math.abs(Math.sin(t * 3)) * 2, -t * 70);
        e.set(-0.4 + Math.sin(t * 2) * 0.6, t * 0.5, Math.sin(t * 1.7) * 1.4, 'YXZ');
        T2.quaternion.setFromEuler(e);
        T2.velocity.set(Math.cos(t) * 300, -8, -70);
      }, () => {
        if (mode !== 'cockpit') worst = Math.min(worst, camera.position.y);
      });
      if (mode !== 'cockpit') expect(worst, `mode ${mode}`).toBeGreaterThan(0.3);
    }
  });

  it('snaps (no swoop) after a teleport such as a reset or spawn change', () => {
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1e5);
    const d = new CameraDirector({ camera, world });
    d.setMode('chase');
    const T = makeTarget();
    fly(d, T, 120, (t, T2) => T2.position.set(0, 200, -t * 50));
    // teleport 6 km away without telling the director
    T.position.set(6000, 300, 6000);
    d.update(1 / 60, T);
    const dist = camera.position.distanceTo(T.position);
    expect(dist).toBeLessThan(info.chase.distance * 2.5);
    expect(dist).toBeGreaterThan(info.chase.distance * 0.4);
  });

  it('snaps immediately when requested (aircraft change)', () => {
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1e5);
    const d = new CameraDirector({ camera, world });
    const T = makeTarget();
    fly(d, T, 60);
    T.position.set(30, 200, 20); // small jump: below the teleport threshold
    d.requestSnap();
    d.update(1 / 60, T);
    expect(camera.position.distanceTo(T.position)).toBeLessThan(info.chase.distance * 1.5);
  });

  it('chase camera sits behind and above, looking at the aircraft', () => {
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1e5);
    const d = new CameraDirector({ camera, world: null });
    const T = makeTarget();
    T.position.set(0, 500, 0);
    fly(d, T, 120);
    expect(camera.position.z).toBeGreaterThan(T.position.z + 8); // behind (nose points -Z)
    expect(camera.position.y).toBeGreaterThan(T.position.y);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const toAc = T.position.clone().sub(camera.position).normalize();
    expect(fwd.dot(toAc)).toBeGreaterThan(0.95);
  });

  it('mouse orbit eases back behind the aircraft after release', () => {
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1e5);
    const d = new CameraDirector({ camera, world: null });
    const T = makeTarget();
    T.position.set(0, 500, 0);
    T.velocity.set(0, 0, 0);
    d.dragging = true;
    d.look(400, 0);
    fly(d, T, 30);
    expect(Math.abs(d.lookYaw)).toBeGreaterThan(1);
    d.dragging = false;
    fly(d, T, 600);
    expect(Math.abs(d.lookYaw)).toBeLessThan(0.05);
  });

  it('cockpit camera uses the eye point, near 0.05 and moves rigidly with the aircraft', () => {
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1e5);
    const d = new CameraDirector({ camera, world });
    d.setMode('cockpit');
    const T = makeTarget();
    T.position.set(100, 300, 100);
    T.velocity.set(0, 0, 0);
    fly(d, T, 10);
    expect(camera.near).toBeCloseTo(0.05);
    const eye = new THREE.Vector3(...info.cockpitEye).add(T.position);
    expect(camera.position.distanceTo(eye)).toBeLessThan(0.05);
  });

  it('tower camera picks the SFO tower cab near SFO and frames the aircraft with a long lens', () => {
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1e5);
    const flat = { groundAt: (x, z, o = {}) => Object.assign(o, { height: 0, type: 'ground' }), heightAt: () => 0 };
    const d = new CameraDirector({ camera, world: flat, getAirports: () => ({ towerCab: { x: 1200, y: 67, z: -300 } }) });
    d.setMode('tower');
    const T = makeTarget();
    T.position.set(1930, 10, 862);
    fly(d, T, 30);
    expect(camera.position.x).toBeCloseTo(1200, 0);
    expect(camera.position.y).toBeCloseTo(67, 0);
    expect(camera.fov).toBeLessThan(30);
  });
});

describe('fixed cameras and Karl the Fog', () => {
  const flat = { groundAt: (x, z, o = {}) => Object.assign(o, { height: 0, type: 'ground' }), heightAt: () => 0 };
  const landsEnd = VISTAS.find((v) => v.name === 'Lands End');
  /** fake env: a marine layer `top` m deep inside `inside(x, z)`, haze-clear air elsewhere */
  const fogEnv = (inside, top = 150) => {
    const marineDensityAt = (x, y, z) => (inside(x, z) && y < top ? 1 : 0);
    return { marineDensityAt, visibilityAt: (x, y, z) => (marineDensityAt(x, y, z) > 0 ? 150 : 40000) };
  };
  const tauOf = (d, p) => d.opticalDepth(new THREE.Vector3(d.fixed.x, d.fixed.y, d.fixed.z), p);

  it('the tower view never picks a vista standing in the fog (QA v3: Lands End, solid grey)', () => {
    const env = fogEnv((x, z) => Math.hypot(x - landsEnd.x, z - landsEnd.z) < 2500);
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1e5);
    const d = new CameraDirector({ camera, world: flat, getEnv: () => env });
    d.setMode('tower');
    const T = makeTarget();
    T.position.set(landsEnd.x + 900, 320, landsEnd.z - 900); // Lands End is the nearest vista
    T.velocity.set(0, 0, -120);
    // without the env the nearest vista wins — that is the one standing in the fog
    const blind = new CameraDirector({ camera: new THREE.PerspectiveCamera(), world: flat });
    expect(blind.pickTowerAnchor(T, info).name).toBe('Lands End');
    fly(d, T, 10);
    expect(d.fixed.name).not.toBe('Lands End');
    expect(env.marineDensityAt(camera.position.x, camera.position.y, camera.position.z)).toBe(0);
    expect(tauOf(d, T.position)).toBeLessThan(CLEAR_TAU);
  });

  it('a crest a few metres in front of a vista never fills the long-lens frame (QA v3 retest: Hawk Hill)', () => {
    const T = makeTarget();
    T.position.set(landsEnd.x + 900, 120, landsEnd.z - 900);
    // the ground rises 10 m high just 10–25 m in front of the Lands End camera, toward the aircraft
    const dir = new THREE.Vector2(T.position.x - landsEnd.x, T.position.z - landsEnd.z).normalize();
    const crest = (x, z) => {
      const along = (x - landsEnd.x) * dir.x + (z - landsEnd.z) * dir.y;
      const across = -(x - landsEnd.x) * dir.y + (z - landsEnd.z) * dir.x;
      return along > 10 && along < 25 && Math.abs(across) < 40 ? 10 : 0;
    };
    const hilly = { groundAt: (x, z, o = {}) => Object.assign(o, { height: crest(x, z), type: 'ground' }), heightAt: crest };
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1e5);
    const d = new CameraDirector({ camera, world: hilly });
    d.setMode('tower');
    fly(d, T, 5);
    // fine-grained line of sight from the chosen camera to the aircraft
    const c = camera.position;
    let minClear = Infinity;
    for (let i = 1; i < 1000; i++) {
      const t = i / 1000;
      const x = c.x + (T.position.x - c.x) * t;
      const z = c.z + (T.position.z - c.z) * t;
      minClear = Math.min(minClear, c.y + (T.position.y - c.y) * t - crest(x, z));
    }
    expect(minClear).toBeGreaterThan(1);
  });

  it('fixed cameras on vegetated land stand above the tree crowns; buildings in the way are avoided', () => {
    // QA v3 retest: the Hawk Hill camera 16 m up stood inside the city's procedural tree crowns
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1e5);
    const d = new CameraDirector({ camera, world: flat });
    d.setMode('tower');
    const T = makeTarget();
    T.position.set(landsEnd.x + 900, 300, landsEnd.z - 900);
    fly(d, T, 3);
    expect(d.fixed.name).toBe('Lands End');
    expect(camera.position.y).toBeGreaterThanOrEqual(TREE_CLEAR - 1e-6);
    // the same vista on bare ground (pavement) keeps its real eye height
    const paved = { groundAt: (x, z, o = {}) => Object.assign(o, { height: 0, type: 'apron' }), heightAt: () => 0 };
    const d2 = new CameraDirector({ camera: new THREE.PerspectiveCamera(), world: paved });
    expect(d2.pickTowerAnchor(T, info).y).toBeCloseTo(landsEnd.above, 6);
    // a building standing on the sight line from Lands End: another vantage point is used
    const mid = { x: (landsEnd.x + T.position.x) / 2, z: (landsEnd.z + T.position.z) / 2 };
    const city = { ...flat, collide: (x, y, z, r) => (Math.hypot(x - mid.x, z - mid.z) < 60 + r && y < 400 ? { name: 'building' } : null) };
    const d3 = new CameraDirector({ camera: new THREE.PerspectiveCamera(), world: city });
    const a = d3.pickTowerAnchor(T, info);
    expect(a.name).not.toBe('Lands End');
    expect(d3.blocked(new THREE.Vector3(a.x, a.y, a.z), T.position)).toBe(false);
  });

  it('when every vantage point on the ground is fogged, the observer rises above the layer', () => {
    const env = fogEnv(() => true, 200);
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1e5);
    const d = new CameraDirector({ camera, world: flat, getEnv: () => env });
    d.setMode('tower');
    const T = makeTarget();
    T.position.set(landsEnd.x + 900, 420, landsEnd.z - 900);
    fly(d, T, 10);
    expect(camera.position.y).toBeGreaterThan(200);
    expect(tauOf(d, T.position)).toBeLessThan(CLEAR_TAU);
    // looking at the aircraft
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    expect(fwd.dot(T.position.clone().sub(camera.position).normalize())).toBeGreaterThan(0.999);
  });

  it('an aircraft flying inside the fog does not make the tower view cut every re-check', () => {
    const env = fogEnv(() => true, 600);
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1e5);
    const d = new CameraDirector({ camera, world: flat, getEnv: () => env });
    d.setMode('tower');
    const T = makeTarget();
    T.velocity.set(0, 0, -60);
    let cuts = 0;
    let last = null;
    for (let i = 0; i < 60 * 12; i++) {
      T.position.set(landsEnd.x + 900, 300, landsEnd.z - 900 - i);
      d.update(1 / 60, T);
      if (last && d.fixed !== last) cuts++;
      last = d.fixed;
    }
    expect(cuts).toBeLessThanOrEqual(1);
  });

  it('replay long-lens tower shots avoid the fog too', () => {
    const env = fogEnv(() => true, 120);
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1e5);
    const replay = {
      active: true,
      elapsed: 0,
      duration: 40,
      startAt: 0,
      endAt: 40,
      poseAt: (t, out) => {
        out.position.set(t * 120, 300, 0);
        out.quaternion.setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0));
        out.velocity.set(120, 0, 0);
        return out;
      },
    };
    const d = new CameraDirector({ camera, world: flat, getEnv: () => env, getReplay: () => replay });
    d.setMode('replay');
    const T = makeTarget();
    let towerShots = 0;
    for (let i = 0; i < 60 * 36; i++) {
      replay.elapsed = i / 60;
      replay.poseAt(replay.elapsed, T);
      d.update(1 / 60, T);
      if (d.shot?.type === 'tower' && d.fixed?.name === 'replay-tower') {
        towerShots++;
        expect(env.marineDensityAt(d.fixed.x, d.fixed.y, d.fixed.z), 'tower spot out of the fog').toBe(0);
      }
    }
    expect(towerShots).toBeGreaterThan(0);
  });
});

describe('fixed long-lens cameras keep fast aircraft in frame (QA v3 r2)', () => {
  const sea = { groundAt: (x, z, o = {}) => Object.assign(o, { height: 0, type: 'water' }), heightAt: () => -20, collide: () => null };
  const hornet = { ...info, radius: 9 };
  /** worst |NDC| of the aircraft over the frames, skipping the frame of each cut */
  const worstOffset = (d, camera, frames, step) => {
    let worst = 0;
    let last = d.fixed;
    for (let i = 0; i < frames; i++) {
      const p = step(i);
      if (d.fixed !== last) {
        last = d.fixed;
        continue;
      }
      const q = p.clone().project(camera);
      worst = Math.max(worst, Math.abs(q.x), Math.abs(q.y), q.z > 1 ? 9 : 0);
    }
    return worst;
  };

  it.each([150, 220])('tower view: a Hornet crossing 1 km from the cab at %i m/s stays within ±0.8 of the frame', (v) => {
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1.5e5);
    const d = new CameraDirector({ camera, world: sea, getAirports: () => ({ towerCab: { x: 0, y: 60, z: 0 } }) });
    d.setMode('tower');
    const T = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(v, 0, 0), info: hornet, vs: {} };
    const worst = worstOffset(d, camera, 600, (i) => {
      T.position.set(v * (i / 60 - 5), 150, -1000);
      d.update(1 / 60, T);
      return T.position;
    });
    expect(d.fixed.name).toBe('SFO tower');
    expect(worst).toBeLessThan(0.8);
  });

  it('tower view: a 6 g turn, a zoom climb and a dead stop (crash) stay in frame too', () => {
    for (const path of ['turn', 'stop']) {
      const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1.5e5);
      const d = new CameraDirector({ camera, world: sea, getAirports: () => ({ towerCab: { x: 0, y: 60, z: 0 } }) });
      d.setMode('tower');
      const T = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(), info: hornet, vs: {} };
      const v = 220;
      const R = (v * v) / (6 * 9.81);
      const worst = worstOffset(d, camera, 720, (i) => {
        const t = i / 60;
        if (path === 'turn') {
          const a = (v / R) * t;
          T.position.set(R * Math.sin(a), 300, -900 + R - R * Math.cos(a));
          T.velocity.set(v * Math.cos(a), 0, v * Math.sin(a));
        } else {
          T.position.set(-v * 4 + v * Math.min(t, 4), 150, -1000);
          T.velocity.set(t < 4 ? v : 0, 0, 0);
        }
        d.update(1 / 60, T);
        return T.position;
      });
      expect(worst, path).toBeLessThan(0.8);
    }
  });

  it.each([150, 220])('replay tower and flyby shots keep a %i m/s pass in frame', (v) => {
    const replay = {
      active: true,
      elapsed: 0,
      duration: 30,
      startAt: 0,
      endAt: 30,
      poseAt: (t, out) => {
        out.position.set(v * t, 300, 0);
        out.quaternion.setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0));
        out.velocity.set(v, 0, 0);
        return out;
      },
    };
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1.5e5);
    const d = new CameraDirector({ camera, world: sea, getReplay: () => replay });
    d.setMode('replay');
    const T = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(), info: hornet, vs: {} };
    const worst = {};
    let shot = null;
    for (let i = 0; i < 30 * 60; i++) {
      replay.elapsed = i / 60;
      replay.poseAt(replay.elapsed, T);
      d.update(1 / 60, T);
      if (d.shot !== shot) {
        shot = d.shot;
        continue;
      }
      const q = T.position.clone().project(camera);
      worst[shot.type] = Math.max(worst[shot.type] ?? 0, Math.abs(q.x), Math.abs(q.y), q.z > 1 ? 9 : 0);
    }
    expect(worst.tower, 'tower shot').toBeLessThan(0.8);
    expect(worst.flyby, 'flyby shot').toBeLessThan(0.8);
  });

  it('a cut onto a moving aircraft starts the pan already moving (no lag after the cut)', () => {
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1.5e5);
    const d = new CameraDirector({ camera, world: sea, getAirports: () => ({ towerCab: { x: 0, y: 60, z: 0 } }) });
    d.setMode('tower');
    const T = { position: new THREE.Vector3(0, 150, -1000), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(220, 0, 0), info: hornet, vs: {} };
    d.update(1 / 60, T); // the cut
    let worst = 0;
    for (let i = 1; i < 30; i++) {
      T.position.x = 220 * (i / 60);
      d.update(1 / 60, T);
      const q = T.position.clone().project(camera);
      worst = Math.max(worst, Math.abs(q.x));
    }
    expect(worst).toBeLessThan(0.05);
  });
});

describe('tower anchors', () => {
  const flat = { groundAt: (x, z, o = {}) => Object.assign(o, { height: 0, type: 'runway' }), heightAt: () => 0 };

  it('the vista in use rises when its crest comes into the line of sight (QA v3 r2: Twin Peaks stayed blocked)', () => {
    const V = VISTAS.find((v) => v.name === 'Twin Peaks');
    // bare ground with a 10 m crest 30–60 m west of the vista
    const crest = (x) => (x < V.x - 30 && x > V.x - 60 ? 10 : 0);
    const world = { heightAt: (x) => crest(x), groundAt: (x, z, o = {}) => Object.assign(o, { height: crest(x), type: 'runway' }), collide: () => null };
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1.5e5);
    const d = new CameraDirector({ camera, world });
    d.setMode('tower');
    const T = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(-60, 0, 0), info, vs: {} };
    // the aircraft 2 km west descends from 1000 m to 60 m: the crest ends up in the way
    for (let i = 0; i <= 40 * 30; i++) {
      T.position.set(V.x - 2000, Math.max(60, 1000 - (i / 30) * 30), V.z);
      d.update(1 / 30, T);
    }
    expect(d.fixed.name).toBe('Twin Peaks');
    expect(camera.position.y).toBeGreaterThan(V.above + 1);
    expect(d.blocked(camera.position.clone(), T.position)).toBe(false);
  });

  it('the SFO cab camera sees out of its own tower (its obstacle volume around the cab is ignored)', () => {
    const cab = { x: -424.3, y: 63.2, z: 599.3 };
    const towerHit = { name: 'airport-tower', label: 'SFO control tower' };
    // the tower: a 9 m radius column up to the roof at 67.4 m with antennas to 76 m
    const world = { ...flat, collide: (x, y, z, r) => (Math.hypot(x - cab.x, z - cab.z) < 9 + r && y - r < 76 ? towerHit : null) };
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1.5e5);
    const d = new CameraDirector({ camera, world, getAirports: () => ({ towerCab: cab }) });
    d.setMode('tower');
    const T = { position: new THREE.Vector3(1930, 30, 862), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(-70, 0, 0), info, vs: {} };
    for (let i = 0; i < 10; i++) d.update(1 / 60, T);
    expect(d.fixed.name).toBe('SFO tower');
    expect(camera.position.y).toBeCloseTo(cab.y, 3);
    // another obstacle on the line of sight still blocks the cab
    const hangar = { x: (cab.x + T.position.x) / 2, z: (cab.z + T.position.z) / 2 };
    const world2 = { ...flat, collide: (x, y, z, r) => world.collide(x, y, z, r) ?? (Math.hypot(x - hangar.x, z - hangar.z) < 80 + r && y < 200 ? { name: 'building' } : null) };
    const d2 = new CameraDirector({ camera: new THREE.PerspectiveCamera(), world: world2, getAirports: () => ({ towerCab: cab }) });
    expect(d2.pickTowerAnchor(T, info).name).not.toBe('SFO tower');
  });
});

describe('crash under Karl the Fog (QA v3 r2: solid grey after a bridge hit)', () => {
  const sea = { groundAt: (x, z, o = {}) => Object.assign(o, { height: 0, type: 'water' }), heightAt: () => -20, collide: () => null };
  const TOP = 140;
  const env = { marineDensityAt: (x, y) => (y < TOP ? 1 : y < TOP + 20 ? (TOP + 20 - y) / 20 : 0), visibilityAt: (x, y) => (y < TOP + 10 ? 150 : 40000) };
  it.each(['chase', 'orbit', 'tower', 'flyby'])('%s watches a wreck sunk under the marine layer from above the fog', (mode) => {
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1.5e5);
    const d = new CameraDirector({ camera, world: sea, getEnv: () => env });
    d.setMode(mode);
    // the wreck fell from the bridge tower (190 m) into the water and sank
    const T = { position: new THREE.Vector3(-8791, 190, -22042), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(), info, vs: { crashed: true } };
    for (let i = 0; i < 60 * 8; i++) {
      T.position.y = Math.max(0, 190 - 0.5 * 9.81 * (i / 60) ** 2);
      d.update(1 / 60, T);
    }
    expect(T.position.y).toBe(0);
    const c = camera.position;
    expect(env.marineDensityAt(c.x, c.y, c.z), `${mode} camera out of the fog`).toBeLessThan(0.25);
    // looking at the fog top right above the wreck (not at the grey water inside the layer)
    const focus = d.focusT.position;
    expect(d.fogFocus).toBe(true);
    expect(Math.hypot(focus.x - T.position.x, focus.z - T.position.z)).toBeLessThan(1e-6);
    expect(focus.y).toBeGreaterThan(TOP + 10);
    expect(focus.y).toBeLessThan(TOP + 40);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const aim = focus.clone().sub(c).normalize();
    expect(fwd.dot(aim)).toBeGreaterThan(0.95);
  });

  it('the cockpit view and live flight in the fog are left alone', () => {
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1.5e5);
    const d = new CameraDirector({ camera, world: sea, getEnv: () => env });
    d.setMode('chase');
    const T = { position: new THREE.Vector3(0, 60, 0), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(0, 0, -60), info, vs: { crashed: false } };
    for (let i = 0; i < 120; i++) d.update(1 / 60, T);
    expect(camera.position.y).toBeLessThan(TOP); // flying in the fog: the camera stays with the aircraft
  });
});

describe('springs', () => {
  it('critically damped scalar spring converges without overshoot', () => {
    const s = { x: 0, v: 0 };
    let max = 0;
    for (let i = 0; i < 600; i++) max = Math.max(max, springScalar(s, 1, 6, 1 / 60));
    expect(s.x).toBeCloseTo(1, 3);
    expect(max).toBeLessThanOrEqual(1 + 1e-6);
  });

  it('is stable for huge time steps', () => {
    const v = new SpringVec3();
    v.step(new THREE.Vector3(100, 0, 0), 20, 5);
    expect(Number.isFinite(v.value.x)).toBe(true);
    expect(v.value.x).toBeLessThanOrEqual(100);
  });
});

describe('camera cuts', () => {
  it('a flyby re-placement cuts the lens too (no zoom-in after the cut)', () => {
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1e5);
    const flat = { groundAt: (x, z, o = {}) => Object.assign(o, { height: 0, type: 'ground' }), heightAt: () => 0 };
    const d = new CameraDirector({ camera, world: flat });
    d.setMode('flyby');
    const T = makeTarget();
    T.position.set(0, 50, 0);
    T.velocity.set(0, 0, -140);
    let cuts = 0;
    let last = null;
    for (let i = 0; i < 600; i++) {
      T.position.z -= 140 / 60;
      d.update(1 / 60, T);
      if (last && d.fixed !== last) {
        cuts++;
        // right after the cut the lens already frames the aircraft (it is not still wide)
        const dist = camera.position.distanceTo(T.position);
        const want = (2 * Math.atan((info.radius * 2.4) / dist) * 180) / Math.PI;
        expect(Math.abs(camera.fov - Math.min(Math.max(want, 5), 62))).toBeLessThan(1.5);
      }
      last = d.fixed;
    }
    expect(cuts).toBeGreaterThan(1);
  });
});
