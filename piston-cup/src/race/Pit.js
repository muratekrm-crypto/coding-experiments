// Pit stops. AI cars follow a PitPlan (path/speed targets read by Driver); the human drives in manually with an optional
// pit-lane speed limiter and gets serviced automatically when stopped in their stall.
// Layout comes from track.pit (see Track._buildPit): connector -> lane (pit wall on the track side) -> stalls on the infield side -> exit connector.
//
// Service (all times in s): tyres 5.5 s, fuel at 4.2 kg/s, repair 3 s per 25% damage; total ≈ 8–14 s like a real Cup stop.

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export const SERVICE = { tireTime: 5.5, fuelRate: 4.2, repairPer25: 3.0, minTime: 4.0 };

export class PitPlan {
  constructor(track, stall, driver) {
    this.track = track; this.stall = stall; this.driver = driver;
    this.phase = 'approach';          // approach -> lane -> stopping -> service -> exit -> done
    this.pending = true;              // armed (active) once the car is within ~600 m of the pit entry
    this.active = false; this.done = false;
    this.timer = 0; this.serviceTime = 0;
    this.limit = track.pit.speedLimit;
    this.stopN = track.pit.nLane + 2.0;
    this.rel = track.pit.rel;
  }

  relS(s) { return this.track.deltaS(0, s); }

  // lateral target for the path follower
  targetN(s, v) {
    const t = this.track, p = t.pit;
    const rel = this.relS(s);
    if (this.phase === 'approach') {
      // drift to the inside of the track before the entry connector
      return t.hw - 3.5;
    }
    const pc = t.pitCenterN(s);
    if (!Number.isNaN(pc)) return pc + (this.phase === 'exit' ? 1.5 : 2.0) * Math.min(1, Math.max(0, (rel - this.rel.entryStart) / 120 + 0.2));
    return this.stopN;
  }

  targetSpeed(s, v) {
    const rel = this.relS(s), r = this.rel;
    const lim = this.limit * 0.985;
    const dLimit = r.laneStart - rel;                                  // distance to the pit-limit line
    const vApproach = dLimit > 0 ? Math.sqrt(lim * lim + 2 * 6 * dLimit) : lim;   // brake so we cross the line at the limit
    switch (this.phase) {
      case 'approach': return vApproach;
      case 'lane': case 'stopping': {
        const dist = this.stopDist(s);
        return Math.min(vApproach, Math.sqrt(Math.max(0, 2 * 4.5 * Math.max(0, dist - 0.6))) + 0.4);
      }
      case 'service': return 0;
      case 'exit': return rel < r.laneEnd ? lim : 40 + (rel - r.laneEnd) * 0.25;
      default: return 99;
    }
  }

  stopDist(s) { return this.track.deltaS(s, this.stall.s) - 0.0; }   // + = stall ahead

  update(dt, car, race) {
    const v = car.vehicle, t = this.track, rel = this.relS(v.s), r = this.rel;
    if (this.pending) {
      if (rel >= r.entryStart - 600 && rel <= r.entryStart + 60) { this.pending = false; this.active = true; } else return;
    }
    car.inPit = rel >= r.entryStart + 40 && rel <= r.exitEnd - 40 && v.n > t.hw + 2;
    switch (this.phase) {
      case 'approach':
        if (rel >= r.entryStart - 5 && rel < r.laneEnd) this.phase = 'lane';
        break;
      case 'lane':
        if (this.stopDist(v.s) < 25) this.phase = 'stopping';
        if (this.stopDist(v.s) < -8) this.phase = 'exit';           // overshot – skip the stop (penalty-free for AI)
        break;
      case 'stopping':
        if (this.stopDist(v.s) < 1.2 && v.speed < 1.0 && Math.abs(v.n - this.stopN) < 4) {
          this.phase = 'service'; this.timer = 0; this.serviceTime = serviceDuration(v, race.opt); race._emit('pit-start', { car });
        } else if (this.stopDist(v.s) < -6) this.phase = 'exit';
        break;
      case 'service':
        this.timer += dt;
        v.input.brake = 1; v.input.throttle = 0;
        if (this.timer >= this.serviceTime) { applyService(v, race.opt); this.phase = 'exit'; race._emit('pit-end', { car }); }
        break;
      case 'exit':
        if (rel > r.exitEnd - 20) { this.phase = 'done'; this.active = false; this.done = true; car.inPit = false; }
        break;
      default: break;
    }
  }
}

export function serviceDuration(v, opt) {
  const fuelNeed = v.spec && v.spec.fuelCapacity ? Math.max(0, v.spec.fuelCapacity - (v.fuel ?? v.spec.fuelCapacity)) : 0;
  const dmg = v.damage ? Math.max(v.damage.front || 0, v.damage.rear || 0, v.damage.left || 0, v.damage.right || 0) : 0;
  const t = Math.max(SERVICE.tireTime, fuelNeed / SERVICE.fuelRate) + Math.ceil(dmg / 0.25) * SERVICE.repairPer25;
  return clamp(t, SERVICE.minTime, 30);
}

export function applyService(v, opt) {
  if (v.pitService) { v.pitService({ fuel: true, tires: true, repair: 0.75 }); return; }
  if (v.spec && v.spec.fuelCapacity) v.fuel = v.spec.fuelCapacity;
  if (v.refuel) v.refuel(1e9);
  if (v.changeTires) v.changeTires();
  if (v.repair) v.repair(0.75);
}

// Decide whether an AI car should pit now.
export function wantsPit(car, race) {
  const o = race.opt;
  if (!o.pits || car.out || car.finished || car.inPit || (car.pitPlan && car.pitPlan.active)) return false;
  const v = car.vehicle, spec = v.spec || {};
  const lapsLeft = o.laps - car.lapsCompleted;
  if (lapsLeft <= 2) return false;
  const fuelPct = spec.fuelCapacity ? v.fuel / spec.fuelCapacity : 1;
  let wear = 1; if (v.wheels) { let m = 1; for (const w of v.wheels) if (w.wear !== undefined) m = Math.min(m, 1 - w.wear); wear = m; } else if (v.tireWear !== undefined) wear = v.tireWear;
  const dmg = v.damage ? Math.max(v.damage.front || 0, v.damage.rear || 0, v.damage.left || 0, v.damage.right || 0) : 0;
  const lapFuel = car.fuelPerLap || spec.fuelPerLap || (spec.fuelCapacity ? spec.fuelCapacity / 60 : 1);
  if (car.pitReserve === undefined) car.pitReserve = 2.3 + Math.random() * 6;        // spread the stops over several laps
  const enough = (v.fuel ?? 1e9) > lapFuel * Math.min(lapsLeft + 0.5, car.pitReserve);     // must reach the next pit entry with a margin
  const caution = race.phase === 'yellow';
  const lowFuel = !enough && lapsLeft > 1;
  const lowTires = wear < (caution ? 0.55 : 0.28) && lapsLeft > 6;
  const hurt = dmg > 0.45;
  return lowFuel || lowTires || hurt || (caution && fuelPct < 0.45 && lapsLeft > 8);
}

// Player pit logic: limiter + stall detection + service. Returns state for the HUD.
export class PlayerPit {
  constructor(track, car, race) {
    this.track = track; this.car = car; this.race = race;
    this.stall = null; this.state = 'track'; this.timer = 0; this.serviceTime = 0; this.requested = false;
    this.limiter = true;
  }

  request() { this.requested = !this.requested; return this.requested; }

  update(dt) {
    const car = this.car, v = car.vehicle, t = this.track, p = t.pit, r = p.rel;
    const rel = t.deltaS(0, v.s);
    const inLaneZone = rel >= r.laneStart - 5 && rel <= r.laneEnd + 5 && v.n > t.hw + 2;
    const inConn = rel >= r.entryStart && rel <= r.exitEnd && v.n > t.hw + 1.5;
    car.inPit = inConn;
    car.pitLimiter = inConn && this.limiter && rel >= r.laneStart - 25 && rel <= r.laneEnd;
    const inp = v.input;
    if (!this.stall) this.stall = p.boxes[Math.min(p.boxes.length - 1, Math.max(0, (this.race.player.grid || 1) - 1))];
    if (car.pitLimiter && this.state !== 'service') {
      const lim = p.speedLimit * 0.99, over = v.speed - lim;
      if (over > 0) { inp.throttle = Math.min(inp.throttle, clamp(0.3 - over * 0.2, 0, 0.3)); if (over > 1.5) inp.brake = Math.max(inp.brake, clamp(over * 0.12, 0, 0.6)); }
      else if (over > -1.5) inp.throttle = Math.min(inp.throttle, 0.4);
    }
    const dist = t.deltaS(v.s, this.stall.s);
    this.stallDist = dist;
    switch (this.state) {
      case 'track':
        if (inLaneZone) this.state = 'lane';
        break;
      case 'lane':
        if (!inConn) { this.state = 'track'; break; }
        if (Math.abs(dist) < 3.2 && v.speed < 1.2 && v.n > p.nLane - 5 && v.n < p.nLane + p.laneWidth / 2 + 3) {
          this.state = 'service'; this.timer = 0; this.serviceTime = serviceDuration(v, this.race.opt); this.race._emit('pit-start', { car });
        }
        break;
      case 'service':
        this.timer += dt; inp.brake = 1; inp.throttle = 0; inp.steer = 0;
        if (this.timer >= this.serviceTime) { applyService(v, this.race.opt); this.state = 'leaving'; this.race._emit('pit-end', { car }); }
        break;
      case 'leaving':
        if (rel > r.laneEnd + 10 || !inConn) this.state = 'track';
        break;
      default: break;
    }
  }

  hud() { return { state: this.state, remaining: this.state === 'service' ? Math.max(0, this.serviceTime - this.timer) : 0, stallDist: this.stallDist, stall: this.stall ? this.stall.index + 1 : 0 }; }
}
