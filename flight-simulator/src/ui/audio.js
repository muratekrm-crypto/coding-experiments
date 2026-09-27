// Synthesised sound (no audio files): piston / turboprop drone with blade-pass buzz, jet whine and roar, wind rush
// rising with airspeed, stall horn, and tyre chirps on touchdown. Starts on the first key press or click.
let ctx = null, master = null, parts = null, muted = false;
function noiseBuffer(c) { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function start() {
  if (ctx) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { ctx = new AC(); } catch { ctx = null; return; }
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
  const nb = noiseBuffer(ctx), noise = () => { const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; s.start(); return s; };
  // engine tone: two detuned saws through a low-pass
  const e1 = ctx.createOscillator(), e2 = ctx.createOscillator(); e1.type = 'sawtooth'; e2.type = 'square';
  const eLP = ctx.createBiquadFilter(); eLP.type = 'lowpass'; eLP.frequency.value = 600; eLP.Q.value = 2;
  const eG = ctx.createGain(); eG.gain.value = 0; e1.connect(eLP); e2.connect(eLP); eLP.connect(eG); eG.connect(master); e1.start(); e2.start();
  // jet: whine (band-passed noise) + roar (low-passed noise)
  const jn = noise(), jBP = ctx.createBiquadFilter(); jBP.type = 'bandpass'; jBP.Q.value = 6; const jG = ctx.createGain(); jG.gain.value = 0; jn.connect(jBP); jBP.connect(jG); jG.connect(master);
  const rn = noise(), rLP = ctx.createBiquadFilter(); rLP.type = 'lowpass'; rLP.frequency.value = 300; const rG = ctx.createGain(); rG.gain.value = 0; rn.connect(rLP); rLP.connect(rG); rG.connect(master);
  // wind
  const wn = noise(), wBP = ctx.createBiquadFilter(); wBP.type = 'bandpass'; wBP.Q.value = 0.7; const wG = ctx.createGain(); wG.gain.value = 0; wn.connect(wBP); wBP.connect(wG); wG.connect(master);
  // stall horn
  const hO = ctx.createOscillator(); hO.type = 'square'; hO.frequency.value = 520; const hG = ctx.createGain(); hG.gain.value = 0; hO.connect(hG); hG.connect(master); hO.start();
  parts = { e1, e2, eLP, eG, jBP, jG, rLP, rG, wBP, wG, hG, nb };
}
addEventListener('keydown', start); addEventListener('pointerdown', start);
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export function isMuted() { return muted; }
/** P: flight state (or null to silence) */
export function updateAudio(P, camDist, cockpit) {
  if (!ctx || !parts) return; const t = ctx.currentTime, p = parts, k = 0.08;
  if (!P || P.crashed) { for (const g of [p.eG, p.jG, p.rG, p.wG, p.hG]) g.gain.setTargetAtTime(0, t, 0.2); return; }
  const near = cockpit ? 0.8 : Math.max(0.15, Math.min(1, 40 / Math.max(8, camDist)));
  if (P.isJet) {
    p.eG.gain.setTargetAtTime(0, t, k);
    p.jBP.frequency.setTargetAtTime(900 + P.rpm * 3600, t, k); p.jG.gain.setTargetAtTime((0.02 + P.rpm * 0.12) * near, t, k);
    p.rLP.frequency.setTargetAtTime(160 + P.rpm * 500 + (P.burner ? 400 : 0), t, k); p.rG.gain.setTargetAtTime((0.05 + P.rpm * 0.45 + (P.burner ? 0.4 : 0)) * near, t, k);
  } else {
    const f = 22 + P.rpm * 70 * (P.spec.engines[0].type === 'turboprop' ? 1.4 : 1);
    p.e1.frequency.setTargetAtTime(f, t, k); p.e2.frequency.setTargetAtTime(f * 0.501, t, k); p.eLP.frequency.setTargetAtTime(300 + P.rpm * 1400, t, k);
    p.eG.gain.setTargetAtTime((P.spec.perf.glider && P.rpm < 0.02 ? 0 : 0.05 + P.rpm * 0.22) * near, t, k);
    p.jG.gain.setTargetAtTime(P.spec.engines[0].type === 'turboprop' ? (0.02 + P.rpm * 0.05) * near : 0, t, k); p.jBP.frequency.setTargetAtTime(2400 + P.rpm * 1800, t, k);
    p.rG.gain.setTargetAtTime(0, t, k);
  }
  const V = P.tas; p.wBP.frequency.setTargetAtTime(300 + V * 12, t, k); p.wG.gain.setTargetAtTime(Math.min(0.5, V * V / 60000) * (cockpit ? 0.6 : 1), t, k);
  p.hG.gain.setTargetAtTime(P.stall && (t * 4 | 0) % 2 === 0 ? 0.08 : 0, t, 0.02);
}
export function chirp() {
  if (!ctx || !parts) return; const s = ctx.createBufferSource(); s.buffer = parts.nb; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 3;
  const gg = ctx.createGain(); gg.gain.setValueAtTime(0.25, ctx.currentTime); gg.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35); s.connect(f); f.connect(gg); gg.connect(master); s.start(); s.stop(ctx.currentTime + 0.4);
}
