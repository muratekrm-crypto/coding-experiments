// G1 takeoff verification (adapted from the coordinator's takeoff.js): real aircraft.update +
// 2x fixedUpdate per 60 Hz frame with injected keys; hold ArrowDown from Vr until 10 m AGL.
// Runs C172 (URL spawn), then A320 and F/A-18 from sfo-28r in the same session.
engine.setPaused(true);
const inp = engine.input;
const runTakeoff = (vr) => {
  const ac = engine.aircraft, p = ac.player, s = p.state;
  let t = 0; const dt = 1 / 120;
  const frame = () => { ac.update(1 / 60, t); ac.fixedUpdate(dt, t); t += dt; ac.fixedUpdate(dt, t); t += dt; inp.endFrame(); };
  if (s.controls.parkingBrake) { inp.shift = true; inp.injectPress('Space'); frame(); inp.shift = false; }
  inp.shift = true; inp.injectDown('KeyW', true); frame(); inp.injectDown('KeyW', false); inp.shift = false;
  let rotated = false, released = false, liftKt = null, maxGnd = -99, relT = null, relAlt = 0, climb = null, rotKt = null;
  const log = [];
  for (let k = 0; k < 60 * 70 && !s.crashed; k++) {
    const kt = s.ias / 0.514444;
    if (!rotated && kt > vr) { inp.injectDown('ArrowDown', true); rotated = true; rotKt = kt; }
    if (rotated && !released && s.agl > 10) { inp.injectDown('ArrowDown', false); released = true; relT = t; relAlt = s.altitude; }
    frame();
    if (s.onGround) maxGnd = Math.max(maxGnd, s.pitch);
    if (rotated && liftKt === null && !s.onGround && s.agl > 0.3) liftKt = +(s.ias / 0.514444).toFixed(1);
    if (relT !== null && climb === null && t - relT >= 15) climb = Math.round(((s.altitude - relAlt) / 15) * 196.85);
    if (k % 120 === 0 && rotated) log.push(`${t.toFixed(0)}s ${kt.toFixed(0)}kt agl${s.agl.toFixed(0)} p${s.pitch.toFixed(1)} vs${(s.vs * 196.85).toFixed(0)}`);
    if (climb !== null) break;
  }
  inp.injectDown('ArrowDown', false);
  return { type: p.typeId, rotKt: rotKt && +rotKt.toFixed(1), liftKt, maxGroundPitch: +maxGnd.toFixed(1), climbFpm15s: climb, end: { agl: +s.agl.toFixed(0), kt: +(s.ias / 0.514444).toFixed(0), pitch: +s.pitch.toFixed(1), roll: +s.roll.toFixed(1), mode: s.fcsMode }, crashed: s.crashed, log: log.slice(0, 12) };
};
const only = engine.params.g1only;   // e.g. &g1only=c172 to run a single type
const res = [];
if (!only || only === 'c172') res.push(runTakeoff(57));
if (!only || only === 'a320') { await engine.startFlight({ aircraft: 'a320', spawn: 'sfo-28r' }); engine.setPaused(true); res.push(runTakeoff(147)); }
if (!only || only === 'f18') { await engine.startFlight({ aircraft: 'f18', spawn: 'sfo-28r' }); engine.setPaused(true); res.push(runTakeoff(150)); }
return JSON.stringify(res);
