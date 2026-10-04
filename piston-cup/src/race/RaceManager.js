// Race rules + bookkeeping: grid, rolling start, lap counting/timing, standings, flags & cautions, wrecks, finish, results.
// Pure logic (no three.js). The game feeds it Vehicle objects (see docs/ARCHITECTURE.md) and calls update(dt) once per frame
// AFTER the physics step. Phases: 'grid' -> 'pace' -> 'green' -> ('yellow' -> 'pace' -> 'green')* -> 'white' -> 'checkered' -> 'finished'.
import { Driver } from '../ai/Driver.js';
import { RacingLine } from '../ai/RacingLine.js';
import { TIEBREAKER_IDS } from '../data/roster.js';
import { BODY } from '../data/dims.js';
import { PitPlan, PlayerPit, wantsPit } from './Pit.js';

const PACE_SPEED = 30;          // m/s (~67 mph) behind the pace car
const FIELD_GAP_ROWS = 12;

export class RaceManager {
  constructor({ track, physics, roster, playerId, options = {}, createVehicle, onEvent }) {
    this.track = track; this.physics = physics;
    this.opt = Object.assign({ laps: 10, difficulty: 'pro', start: 'rolling', mode: 'race', cautions: true, pits: true, opponents: 35, preset: 'field', playerGrid: null }, options);
    this.onEvent = onEvent || (() => {});
    this.time = 0; this.raceTime = 0;
    this.phase = 'grid'; this.phaseTime = 0; this.flag = 'grid';
    this.cars = []; this.standings = [];
    this.leaderLaps = 0; this.checkered = false; this.finishCount = 0;
    this.restartPending = false; this.cautionTime = 0; this.cautionCount = 0;
    this.createVehicle = createVehicle;
    this.line = new RacingLine(track);
    this._buildField(roster, playerId);
    this.playerPit = this.opt.mode === 'timetrial' && !this.opt.pits ? null : new PlayerPit(track, this.player, this);
    this._row = [];
    this.results = null;
  }

  // ------------------------------------------------------------------ field & grid
  _buildField(roster, playerId) {
    const o = this.opt;
    let picks;
    const player = roster.find((r) => r.id === playerId) || roster[0];
    if (o.mode === 'timetrial') picks = [player];
    else if (o.opponentIds && o.opponentIds.length) {
      picks = [player, ...o.opponentIds.map((id) => roster.find((r) => r.id === id)).filter((r) => r && r.id !== player.id)];
    } else if (o.preset === 'tiebreaker') {
      const ids = TIEBREAKER_IDS.slice(); if (!ids.includes(player.id)) ids[ids.length - 1] = player.id;
      picks = ids.map((id) => roster.find((r) => r.id === id)).filter(Boolean);
    } else {
      const others = roster.filter((r) => r.id !== player.id);
      // always include the featured contenders first, then fill by roster order up to `opponents`
      others.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
      picks = [player, ...others.slice(0, Math.max(0, Math.min(o.opponents, others.length)))];
    }
    // create cars
    const cars = picks.map((r, i) => {
      const vehicle = this.createVehicle(r);
      const isPlayer = r.id === player.id;
      return {
        id: r.id, racer: r, vehicle, isPlayer, driver: null,
        lapsCompleted: 0, dist: 0, prevS: 0, position: 0, bestLap: Infinity, lastLap: 0, lapStart: 0, lapTimes: [],
        finished: false, finishTime: 0, finishOrder: 0, out: false, outReason: '', inPit: false,
        stopped: 0, wreck: null, gapAhead: 0, gapLeader: 0, lapsDown: 0, qualTime: 0, resets: 0,
      };
    });
    // AI drivers + grid order (qualifying = estimated lap time with a little noise; film grid for the tie-breaker preset)
    for (const c of cars) {
      if (!c.isPlayer) {
        c.vehicle.softContact = true;      // AI-vs-AI contact is softened by the physics (human contact stays fully physical)
        c.vehicle.assists = Object.assign(c.vehicle.assists || {}, { abs: true, tcs: true, stability: true, steerAssist: false, autoShift: true });
        c.driver = new Driver({ racer: c.racer, vehicle: c.vehicle, track: this.track, line: this.line, est: c.vehicle, difficulty: o.difficulty, seed: 17, length: (BODY[c.racer.archetype] || BODY.stock).length });
        c.qualTime = c.driver.profile.lapTime() / c.driver.paceScale * (1 + (Math.random() - 0.5) * 0.004);
      } else {
        c.qualTime = 1e9;
      }
    }
    let order;
    if (o.preset === 'tiebreaker' && o.mode !== 'timetrial') {
      order = cars.slice().sort((a, b) => TIEBREAKER_IDS.indexOf(a.id) - TIEBREAKER_IDS.indexOf(b.id));
      for (let i = 0; i < order.length; i++) if (order[i].isPlayer && TIEBREAKER_IDS.indexOf(order[i].id) < 0) order[i] = cars.find((c) => c.isPlayer);
    } else {
      const ai = cars.filter((c) => !c.isPlayer).sort((a, b) => a.qualTime - b.qualTime);
      const p = cars.find((c) => c.isPlayer);
      let pos = o.playerGrid; if (pos == null) pos = Math.min(ai.length + 1, Math.max(1, Math.round((ai.length + 1) * 0.55)));
      order = ai.slice(); order.splice(clampInt(pos - 1, 0, ai.length), 0, p);
    }
    order.forEach((c, i) => { c.grid = i + 1; c.position = i + 1; });
    this.cars = order;
    this.player = cars.find((c) => c.isPlayer);
    this._placeOnGrid();
  }

  _placeOnGrid() {
    const t = this.track, rolling = this.opt.start === 'rolling';
    const n = this.cars.length;
    const rowStart = rolling ? (n > 6 ? 300 : 150) : (n > 6 ? 150 : 60);
    this.cars.forEach((c, i) => {
      const row = Math.floor(i / 2), inside = i % 2 === 0;
      const s = -(rowStart + row * FIELD_GAP_ROWS) - (inside ? 0 : 5);
      const lane = inside ? 3.6 : -3.6;
      const sw = t.wrapS(s);
      c.vehicle.placeOnTrack(sw, n === 1 ? 0 : lane, rolling ? PACE_SPEED : 0);
      c.prevS = sw; c.dist = s;
      c.lapsCompleted = 0;
      if (c.driver) {
        // keep the formation lane after the green flag (lane is relative to the fast line)
        const rel = Math.max(-14, Math.min(1.5, lane - this.line.nAt(sw + 14)));
        c.driver.nSmooth = lane; c.driver.setLane(rel);
      }
    });
    this.time = 0;
  }

  // ------------------------------------------------------------------ control
  startCountdown() {
    if (this.opt.start === 'rolling' && this.opt.mode !== 'timetrial') { this.begin(); return; }   // field is already rolling behind the pace car
    this.phase = 'grid'; this.phaseTime = 0; this.flag = 'grid'; this._emit('phase', 'grid');
  }
  begin() { // leave the grid: rolling start behind the pace car
    this.phase = 'pace'; this.phaseTime = 0; this.flag = 'pace';
    if (this.opt.mode === 'timetrial') { this._green(true); return; }
    this._emit('phase', 'pace');
  }

  _green(silent) {
    this.phase = 'green'; this.flag = 'green'; this.phaseTime = 0; this.restartPending = false;
    for (const c of this.cars) { if (c.lapsCompleted === 0 && c.lapStart === 0) c.lapStart = this.raceTime; }
    if (!silent) this._emit('green');
  }

  _emit(type, payload) { try { this.onEvent(type, payload); } catch (e) { /* UI errors must not break the sim */ } }

  // ------------------------------------------------------------------ per-frame update (after physics)
  update(dt) {
    dt = Math.min(dt, 0.1);
    this.time += dt; this.phaseTime += dt;
    const L = this.track.length;
    const racing = this.phase === 'green' || this.phase === 'white' || this.phase === 'checkered';
    if (racing) this.started = true;
    if (this.started && this.phase !== 'finished') this.raceTime += dt;        // the clock keeps running under yellow

    // --- progress, laps, timing
    for (const c of this.cars) {
      if (c.out) continue;
      const v = c.vehicle;
      const ds = this.track.deltaS(c.prevS, v.s);
      if (Math.abs(ds) < 80) c.dist += ds; else c.dist = this._resync(c, v);
      c.prevS = v.s;
      // lateral velocity along the track (smoothed) – the AI predicts neighbours' lane changes with it
      const nd = c.prevN === undefined ? 0 : (v.n - c.prevN) / Math.max(dt, 1e-4);
      c.nDot = c.nDot === undefined ? 0 : c.nDot + (Math.max(-12, Math.min(12, nd)) - c.nDot) * 0.25; c.prevN = v.n;
      const laps = Math.floor(c.dist / L);
      if (laps > c.lapsCompleted && racing && this.phase !== 'grid') {
        c.lapsCompleted = laps;
        const lt = this.raceTime - c.lapStart; c.lapStart = this.raceTime;
        if (c.fuelAtLap !== undefined && v.fuel < c.fuelAtLap) c.fuelPerLap = c.fuelAtLap - v.fuel;   // measured consumption (handles any fuel setting)
        c.fuelAtLap = v.fuel;
        if (c.lapsCompleted >= 1) {
          c.lastLap = lt; c.lapTimes.push(lt);
          if (lt < c.bestLap && lt > 5) { c.bestLap = lt; if (c.isPlayer) this._emit('bestlap', { time: lt, lap: c.lapsCompleted }); }
          if (c.isPlayer) this._emit('lap', { lap: c.lapsCompleted, time: lt });
        }
      } else if (laps > c.lapsCompleted) c.lapsCompleted = laps; // pace laps don't count
    }

    // --- pit stops
    if (racing || this.phase === 'yellow') {
      for (const c of this.cars) {
        if (c.out || c.finished) continue;
        if (c.driver) {
          if (!c.pitPlan && this.opt.mode !== 'timetrial' && wantsPit(c, this)) {
            const stall = this.track.pit.boxes[(c.grid - 1) % this.track.pit.boxes.length];
            c.pitPlan = new PitPlan(this.track, stall, c.driver); c.driver.pit = c.pitPlan;
          }
          if (c.pitPlan) { c.pitPlan.update(dt, c, this); if (c.pitPlan.done) { c.pitPlan = null; c.driver.pit = null; } }
        }
      }
    }
    if (this.playerPit && !this.player.out && this.phase !== 'grid' && this.phase !== 'pace') this.playerPit.update(dt);

    // --- phase machine
    switch (this.phase) {
      case 'pace': this._paceStep(dt); break;
      case 'green': case 'white': this._greenStep(dt); break;
      case 'yellow': this._yellowStep(dt); break;
      case 'checkered': this._finishStep(dt); break;
      default: break;
    }
    this._standings();
    this._applyDriverContext(dt);
  }

  _resync(c, v) { const L = this.track.length; const base = Math.floor(c.dist / L) * L; let d = base + v.s; if (d - c.dist > L / 2) d -= L; else if (c.dist - d > L / 2) d += L; return d; }

  _paceStep(dt) {
    const lead = this._leader();
    // green when the leader crosses the start/finish line after the field is rolling & bunched
    const rolling = this.cars.filter((c) => !c.out);
    if (!lead) return;
    if (this.opt.mode === 'timetrial') { this._green(true); return; }
    if (lead.dist >= 0 && (this.phaseTime > 4 || this.restartPending)) {
      // laps under pace don't count: after the flag the first line crossing starts lap 1 for everybody
      for (const c of rolling) { c.lapsCompleted = Math.max(0, Math.floor(c.dist / this.track.length)); if (c.lapsCompleted === 0) c.lapStart = this.raceTime; }
      this._green();
    }
  }

  _greenStep(dt) {
    if (this.opt.mode === 'timetrial') return;
    const lead = this._leader();
    if (!lead) return;
    // white flag on the last lap, checkered when the leader completes the distance
    if (this.phase === 'green' && lead.lapsCompleted >= this.opt.laps - 1 && this.opt.laps < 1e8) { this.phase = 'white'; this.flag = 'white'; this._emit('white'); }
    if (lead.lapsCompleted >= this.opt.laps && this.opt.laps < 1e8) { this._checkered(); return; }
    // incidents
    if (this.opt.cautions) {
      for (const c of this.cars) {
        if (c.out || c.finished || c.inPit) continue;
        this._watch(c, dt);
        if (c.wreck && !c.wreck.reported) { c.wreck.reported = true; this._emit('crash', { car: c }); if (this.phase === 'green' || this.phase === 'white') this._caution(c); }
      }
    }
  }

  _watch(c, dt) {
    const v = c.vehicle; const q = v.quaternion;
    const upY = 1 - 2 * (q.x * q.x + q.z * q.z);
    const slow = v.speed < 5 && this.phaseTime > 8;
    c.stopped = slow ? c.stopped + dt : Math.max(0, c.stopped - dt * 2);
    const d = v.damage ? Math.max(v.damage.front || 0, v.damage.rear || 0, v.damage.left || 0, v.damage.right || 0) : 0;
    if (!c.wreck && (upY < 0.3 || c.stopped > 6 || d > 0.95)) c.wreck = { t: this.time, reported: false, reason: upY < 0.3 ? 'flipped' : c.stopped > 6 ? 'stopped' : 'damage' };
    if (c.wreck && upY > 0.7 && v.speed > 12 && c.stopped < 1) c.wreck = null;   // drove away
  }

  _caution(cause) {
    this.phase = 'yellow'; this.flag = 'yellow'; this.phaseTime = 0; this.cautionCount++; this.restartPending = false;
    this._emit('caution', { car: cause });
  }

  _yellowStep(dt) {
    // keep watching for stopped/flipped cars under yellow, tow wrecked AI cars away after a delay; player can recover with R
    for (const c of this.cars) { if (!c.out && !c.finished && !c.inPit) this._watch(c, dt); }
    let wrecks = 0;
    for (const c of this.cars) {
      if (c.out || !c.wreck) continue;
      if (c.isPlayer) { if (this.time - c.wreck.t > 22) { this.recover(c); this._emit('towed', { car: c }); } else wrecks++; continue; }   // player: recover with R, or get towed back after 22 s
      if (this.time - c.wreck.t > 14) this._retire(c, 'wrecked');
      else wrecks++;
    }
    // bunch check: biggest gap between consecutive running cars
    const run = this.standings.filter((c) => !c.out && !c.inPit);
    let maxGap = 0; for (let i = 1; i < run.length; i++) maxGap = Math.max(maxGap, run[i - 1].dist - run[i].dist);
    if (this.phaseTime > 35 && wrecks === 0 && (maxGap < 90 || this.phaseTime > 100)) {
      this.phase = 'pace'; this.flag = 'pace'; this.restartPending = true; this.phaseTime = 0; this._emit('restart');
    }
  }

  _checkered() {
    this.phase = 'checkered'; this.flag = 'checkered'; this.checkered = true; this.phaseTime = 0;
    for (const c of this.cars) c.flagLap = c.lapsCompleted;      // everyone finishes on their next line crossing
    this._standings();
    this._finish(this.standings[0]);                              // the leader has just completed the distance
    this._emit('checkered');
  }

  _finishStep(dt) {
    for (const c of this.standings) {
      if (c.out || c.finished) continue;
      if (c.lapsCompleted > c.flagLap) this._finish(c);
    }
    const pending = this.standings.filter((c) => !c.out && !c.finished).length;
    if (pending === 0 || this.phaseTime > 75 || (this.player.finished && this.phaseTime > 25)) this._over();
  }

  _finish(c) {
    if (c.finished) return;
    c.finished = true; c.finishTime = this.raceTime; c.finishOrder = ++this.finishCount;
    if (c.finishOrder === 1) this.leaderFinishedLaps = c.lapsCompleted;
    if (c.isPlayer) this._emit('finish', { car: c, position: c.finishOrder });
  }

  _over() {
    if (this.phase === 'finished') return;
    this.phase = 'finished'; this.flag = 'finished';
    const rows = this.standings.map((c, i) => ({ id: c.id, number: c.racer.number, driver: c.racer.driver, sponsor: c.racer.sponsor, color: c.racer.colors.primary, position: i + 1, laps: c.lapsCompleted, bestLap: c.bestLap === Infinity ? null : c.bestLap, finishTime: c.finished ? c.finishTime : null, isPlayer: c.isPlayer, out: c.out, outReason: c.outReason, gap: c.gapLeader }));
    this.results = rows;
    this._emit('raceover', rows);
  }

  _retire(c, reason) {
    c.out = true; c.outReason = reason; c.inPit = false;
    try { this.physics.remove(c.vehicle); } catch (e) { /* ignore */ }
    this._emit('retire', { car: c, reason });
  }

  // human requests recovery (R key): put the car back on the track surface moving
  recover(c = this.player) {
    const v = c.vehicle, L = this.track.length;
    const s = v.s; const speed = this.phase === 'grid' ? 0 : Math.min(30, PACE_SPEED);
    v.placeOnTrack(this.track.wrapS(s), -4, speed);
    c.wreck = null; c.stopped = 0; c.resets++;
    c.prevS = v.s; c.dist = this._resync(c, v);
    this._emit('recover', { car: c });
  }

  // ------------------------------------------------------------------ standings
  _leader() { let best = null; for (const c of this.cars) { if (c.out) continue; if (!best || c.dist > best.dist) best = c; } return best; }

  _standings() {
    const arr = this.standings.length === this.cars.length ? this.standings : (this.standings = this.cars.slice());
    arr.sort((a, b) => {
      if (a.out !== b.out) return a.out ? 1 : -1;
      if (a.finished && b.finished) return a.finishOrder - b.finishOrder;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.dist - a.dist;
    });
    const lead = arr[0];
    for (let i = 0; i < arr.length; i++) {
      const c = arr[i]; c.position = i + 1;
      const ahead = i > 0 ? arr[i - 1] : null;
      const sp = Math.max(30, c.vehicle.speed);
      c.gapAhead = ahead ? Math.max(0, (ahead.dist - c.dist) / sp) : 0;
      c.gapLeader = lead ? Math.max(0, (lead.dist - c.dist) / sp) : 0;
      c.lapsDown = lead ? Math.max(0, Math.floor((lead.dist - c.dist) / this.track.length + 0.0001)) : 0;
    }
  }

  _applyDriverContext(dt) {
    const mode = this.phase === 'checkered' || this.phase === 'finished' ? 'finished' : (this.phase === 'white' ? 'green' : this.phase);
    const ctx = this._ctx || (this._ctx = { others: [], mode: 'grid', paceSpeed: PACE_SPEED, rank: 0 });
    // others list: reuse objects
    ctx.others.length = 0;
    for (const c of this.cars) ctx.others.push(c);
    ctx.mode = mode === 'pace' || mode === 'yellow' || mode === 'grid' || mode === 'finished' ? mode : 'green';
    ctx.paceSpeed = PACE_SPEED;
    ctx.sinceGreen = (this.phase === 'green' || this.phase === 'white') ? this.phaseTime : 0;
    let rank = 0;
    for (const c of this.standings) {
      if (c.out) continue;
      if (c.driver) {
        ctx.rank = rank;
        if (this.phase === 'grid') { c.vehicle.input.throttle = 0; c.vehicle.input.brake = 1; c.vehicle.input.steer = 0; }
        else c.driver.update(dt, ctx);
        c.vehicle.speedForCtx = c.vehicle.speed;
      }
      rank++;
    }
    // adapt: Driver reads others[i].vehicle.s etc.
    // player pace control (rolling start / yellow): limit speed, hold brakes on the grid
    const p = this.player;
    if (p && !p.out) {
      const inp = p.vehicle.input;
      if (this.phase === 'grid') { inp.throttle = 0; inp.brake = 1; inp.handbrake = 0; }
      else if ((this.phase === 'pace' || this.phase === 'yellow') && this.opt.mode !== 'timetrial') {
        const v = p.vehicle.speed, vmax = PACE_SPEED * 1.03;
        if (v > vmax) { inp.throttle = 0; inp.brake = Math.max(inp.brake, Math.min(0.5, (v - vmax) * 0.15)); }
        else if (v > vmax - 2) inp.throttle = Math.min(inp.throttle, 0.35);
      }
    }
  }

  // ------------------------------------------------------------------ HUD state (reuses one object)
  hudState(out = this._hud || (this._hud = { player: {}, race: {}, standings: [], cars: [] })) {
    const p = this.player, v = p.vehicle, o = out.player;
    o.speedKph = v.speedKph ?? v.speed * 3.6; o.rpm = v.rpm; o.maxRpm = v.spec?.maxRpm ?? 9000; o.redlineRpm = v.spec?.redlineRpm ?? 8800;
    o.gear = v.gear; o.throttle = v.input.throttle; o.brake = v.input.brake; o.steer = v.input.steer;
    o.fuelPct = v.spec && v.spec.fuelCapacity ? clamp01(v.fuel / v.spec.fuelCapacity) : 1;
    o.tireWear = v.wheelWear || (o.tireWear = [1, 1, 1, 1]); o.tireTemp = v.wheelTemps || (o.tireTemp = [80, 80, 80, 80]);
    if (v.wheels) { o.tireWear = o.tireWear.length === 4 ? o.tireWear : [1, 1, 1, 1]; for (let i = 0; i < 4; i++) { o.tireWear[i] = v.wheels[i].wear !== undefined ? 1 - v.wheels[i].wear : (v.tireWear ?? 1); o.tireTemp[i] = v.wheels[i].tempC ?? 80; } }
    o.damage = v.damage || (o.damage = { front: 0, rear: 0, left: 0, right: 0 }); o.drafting = v.drafting || 0; o.latG = v.latG || 0; o.longG = v.longG || 0;
    o.lap = Math.min(this.opt.laps, p.lapsCompleted + 1); o.bestLap = p.bestLap === Infinity ? 0 : p.bestLap; o.lastLap = p.lastLap;
    o.curLap = this.phase === 'grid' ? 0 : Math.max(0, this.raceTime - p.lapStart);
    o.position = p.position; o.total = this.cars.filter((c) => !c.out).length;
    const si = this.standings.indexOf(p);
    const ahead = si > 0 ? this.standings[si - 1] : null, behind = si >= 0 && si < this.standings.length - 1 ? this.standings[si + 1] : null;
    o.gapAhead = ahead ? p.gapAhead : 0; o.gapBehind = behind ? behind.gapAhead : 0;
    o.inPit = p.inPit; o.pitLimit = 55 * 1.609; o.pitLimiterOn = !!p.pitLimiter;
    const r = out.race; r.lap = Math.min(this.opt.laps, Math.max(1, (this._leader()?.lapsCompleted ?? 0) + 1)); r.laps = this.opt.laps; r.flag = this.flag; r.elapsed = this.raceTime; r.mode = this.opt.mode;
    // standings rows (reused objects)
    const rows = out.standings; const n = this.standings.length; while (rows.length < n) rows.push({}); rows.length = n;
    for (let i = 0; i < n; i++) {
      const c = this.standings[i], row = rows[i];
      row.id = c.id; row.number = c.racer.number; row.name = c.racer.driver; row.sponsor = c.racer.short; row.color = c.racer.colors.primary; row.position = i + 1;
      row.gap = i === 0 ? 0 : c.gapLeader; row.lapsDown = c.lapsDown; row.lastLap = c.lastLap; row.isPlayer = c.isPlayer; row.inPit = c.inPit; row.retired = c.out;
    }
    const cs = out.cars; while (cs.length < n) cs.push({}); cs.length = n;
    for (let i = 0; i < n; i++) { const c = this.cars[i]; cs[i].s = c.vehicle.s; cs[i].color = c.racer.colors.primary; cs[i].isPlayer = c.isPlayer; cs[i].out = c.out; cs[i].number = c.racer.number; }
    return out;
  }
}

function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
function clampInt(x, a, b) { return Math.max(a, Math.min(b, x | 0)); }
