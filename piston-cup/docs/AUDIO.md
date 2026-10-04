# Audio – design, API and verification (owner: audio agent)

Everything is synthesised with WebAudio at run time: **no audio files, no network**. Source: `src/audio/`.

| file | role |
|---|---|
| `GameAudio.js` | public class (contract in ARCHITECTURE.md), graph, voice pool, camera modes, ambience, SFX player |
| `engineWorklet.js` | AudioWorklet processor `v8-voice`: one complete car voice (V8 + tyres + spatialiser). Written as a plain function; the module source is `fn.toString()` |
| `fallbackVoice.js` | oscillator/waveshaper engine voice used only when AudioWorklet cannot load |
| `sfx.js`, `crowd.js`, `dsp.js` | offline generators (impacts, scrape, gear, pit gun, flag, crowd bed / cheer / gasp) |
| `analysis.js` | FFT / STFT / click detector / WAV encoder – **dev & tests only**, never bundled into the game |
| `src/dev/audio.js`, `dev/audio.html` | verification page + live sandbox (sliders, camera modes, SFX buttons, fly-by, pack of 12) |
| `tools/audio-verify.mjs` | headless runner: `node build.mjs src/dev/audio.js && node tools/audio-verify.mjs [--only sweep,doppler] [--out DIR]` → prints results, writes WAVs + spectrogram PNGs |
| `tests/audio.test.mjs` | node regression test (runs the real worklet source in a shim): `node tests/run.mjs audio` |

## API (exactly the ARCHITECTURE.md contract, plus small extras)

```js
import { GameAudio } from './audio/GameAudio.js';
const audio = new GameAudio();                 // does nothing until start(); opts: {maxVoices=8, context?, forceFallback?}
await audio.start();                           // call from a user gesture; idempotent; resolves true/false, never throws/rejects
audio.setMuted(bool); audio.setVolumes({master, engine, ambience, sfx});          // 0..2, default master .85
audio.updateCar(id, {rpm, throttle, load, speed, pos, vel, isPlayer, skid, surface, spec?:{cylinders,idleRpm,maxRpm}, gear?});  // every frame, every car
audio.removeCar(id);                           // (cars not updated for 2 s are forgotten automatically)
audio.update(dt, {pos, vel, forward, up});     // listener = camera, once per frame AFTER the updateCar calls
audio.playSfx(name, {intensity 0..1, pos?, pitch?, duration? (horn)});            // returns null (or {stop()} for 'scrape')
audio.setCameraMode('chase'|'hood'|'bumper'|'tv');
audio.setZone('stands'|'infield'|'back');      // optional: crowd level/tone
audio.getStats(); audio.dispose();             // extras
```
SFX names: `impact-wall impact-car scrape gear pit-gun horn ui-click ui-confirm countdown-beep countdown-go flag crowd-cheer crowd-gasp`.
* `scrape` is *sustained*: call it every frame while scraping (it fades out ~0.1 s after the last call, or use the returned handle's `stop()`).
* `gear` field in `updateCar` is optional: without it up/down-shifts are inferred from sharp rpm drops/rises (upshift = ignition cut + clunk pop; downshift = throttle blip).
* `crowd-*` live on the *ambience* bus (follow `setVolumes().ambience`); everything else on `sfx`.
* Everything is wrapped in try/catch: without `AudioContext` (or in node) all calls are silent no-ops; without AudioWorklet (or if `addModule` fails) engine voices fall back to oscillators. On `file://` pages the blob-URL worklet load fails in Chromium, so a `data:` URL is tried next (verified).
* Resume handling: `visibilitychange` suspends/resumes the context; `pointerdown/keydown/touchend/focus` resume it if the browser suspended it (autoplay policy / iOS interruption).

## Engine model (`engineWorklet.js`)
All of it per voice, smoothed per block with linear interpolation inside the block (no zipper noise), every input NaN/Inf-sanitised.
The synthesis core runs at **sr/2** and is linearly up-sampled into the full-rate spatialiser (halves the cost).

1. **Crank phase** integrates `rpm/120` cycles/s (rpm smoothed by two 12 ms poles). Eight cylinder windows per 720°: firing frequency = `cyl/2 · rpm/60` = **rpm/15 Hz** for the V8 (66 Hz at idle, 600 Hz at 9000 rpm).
2. **Firing pulse** is a table lookup in *crank-angle* domain (so pulse width scales with rpm like a real exhaust event): a soft raised-cosine blow-down hump crossfaded with a sharp valve-opening spike by **load** (brighter/harder at WOT, dull at lift-off). Multiplicative combustion noise rides the pulse.
3. **Cylinder-to-cylinder irregularity = the V8 burble**: per-car gain/timing offsets, a cross-plane left/right-bank pattern (firing order 1-8-4-3-6-5-7-2), per-firing random amplitude (`lump`, large at idle, small at 7000+), random misfires on lift-off (`pSkip`).
4. **Exhaust**: dry pulse + parallel bank of nine 2-pole resonators fixed in Hz (78 Hz … 3.7 kHz: pipe/header/collector/megaphone modes; frequencies scale with per-car pipe length ±5 % and +3.5 % with load = gas temperature) → harmonics sweep through formants as rpm rises. Dry is weighted over wet (1.0 : 0.5): parallel resonators of the same sign cancel *between* adjacent modes, which carved ±25 dB notches into the harmonic ladder at some rpm (found and fixed by measurement). Then an open-pipe radiation tilt shelf (+4..+11 dB above 800 Hz).
5. **Intake roar** (noise through an rpm-tracking band-pass, AM at firing rate, level ∝ throttle) + low rumble; **valve tick** (noise bursts at each firing, ~3.8 kHz); **gear/accessory whine** (two rpm-locked phasors). `lod=0` voices skip valve/whine/tyres/upper modes/intake resonator.
6. **Load**: closed throttle = 17 % pulse amplitude, no saturation drive, 2.6 kHz tone; WOT = full amplitude, drive up to ×2.7 (soft saturation, level-compensated), 9.4 kHz tone.
7. **Rev limiter** (rpm ≥ 98.2 % of `maxRpm` and throttle > 50 %): ignition cut pattern at 13 Hz (84 % of firings dropped during the cut half, −11 dB, pitch dips 1.1 %), a pop at each cut.
8. **Overrun**: random Poisson pops (decaying noise through two "bark" resonators, independent of engine level, ~up to 9/s), misfire burble. **Upshift**: 80 ms ignition cut (−18 dB) + clunk pop. **Downshift**: main-thread throttle blip.
9. **Tyres** (per voice, so they Doppler/pan with the car): two high-Q resonators on noise (squeal at `600+5.5·speed+260·skid` Hz plus a 1.5× partial, random-walk detune and slow random AM), scrub noise, **dirt** (grass 0.85, sand 1.0, apron 0.12 from `surface`): low rumble + gravel pings and no squeal; road/tyre roar ∝ speed^1.4.
10. **Spatialiser**: 2.7 s delay line read at `delay` seconds (+ `drate` s/s integrated inside the processor, 12 ms smoothed, with slow error correction) = **physical Doppler for engine, resonances and noise alike**; per-ear taps with ITD (≤ 0.5 ms), two cascaded one-pole low-passes per ear (air absorption, head shadow of the far ear, rear sources darker), equal-power pan, fade-in/out (0.22 s sine) for voice hand-over.

### Main-thread geometry (`GameAudio._updateVoices`)
Retarded-time solution per car: with source velocity `Vs` and `D = listener − source`, `τ = (D·Vs + √((D·Vs)² + (c²−Vs²)|D|²))/(c²−Vs²)` (exact for constant velocity), emission point → listener unit vector `ĥ`, `dτ/dt = (Vl−Vs)·ĥ / (c − Vs·ĥ)` (this is what makes a car at 85 m/s sound 1.33× high on approach and 0.80× on recede). Pan/front come from the *emission* direction. Level = `(d0/dist)^roll` with a per-camera reference distance, air-absorption low-pass `21 kHz/(1+d/70 m)`.
**Voice management:** the player is always voiced, plus the nearest `maxVoices−1` cars within 520 m (22 % hysteresis so voices do not flap; nearest 4 get `lod=1`). `maxVoices+4` worklet nodes exist so releasing voices can finish their 0.45 s fade; a re-assigned voice is hard-reset only while silent.

### Camera modes
| mode | d0 / roll / Doppler | player bus | other cars |
|---|---|---|---|
| chase | 8 m / 1.0 / ×1 | flat | flat |
| hood | 3 m / 1.0 / ×1, +3.5 dB | cabin: +7 dB boom @92 Hz, +4.5 dB @215 Hz, low-shelf +5, high-shelf −6 @2.4 k, LP 4.3 kHz | muffled: LP 2.6 kHz, −7 dB @1.8 k, −2 dB |
| bumper | 5 m / 1.0 / ×1, +2.3 dB | raw: +3.5 dB @2.8 k, +2 dB @450, HF +1.5 | flat |
| tv | 30 m / **0.8** / **×1.35** (speed of sound 254 m/s) | broadcast tone: HP 90, LP 11 k, shelves | same |

Wind/road rumble scale with the *listener's* speed (hood 1.0, bumper .85, chase .45, tv 0).

### Ambience & SFX
* **Crowd bed**: 14 s stereo loop at 16 kHz generated at start (async, yields to the event loop): band-limited roar + ~730 voiced "syllables" (glottal pulse train → vowel formants) with wrapped seams; two copies at different rates/offsets so it never audibly loops; slow swell LFO; `setZone` changes level (1 / 0.62 / 0.36) and tone (6.5 / 4.6 / 3 kHz). `crowd-cheer` adds a temporary +80 % swell.
* **Wind**: pink noise → band-pass (260 Hz…1.8 kHz with speed) with turbulence flutter (multiplying LFOs, so zero wind stays silent) + hiss; **road/aero**: brown noise LP 110 Hz + tyre roar band.
* One-shots are pre-rendered to buffers (lazily or in the background pass after `start()`), with 3 variants for impacts and ±3 % random pitch; `impact-wall` = thud layer (sine sweep 125→40 Hz + concrete crack) + crunch layer (modal metal ring + decaying cloud of band-passed noise grains + debris tinkle); layer gains scale with `intensity` (thud ∝ I^0.8, crunch ∝ I^1.8). Positional one-shots get propagation delay, distance gain, air low-pass and stereo pan.
* UI/horn/flag: oscillator/buffer based (`horn` = two reedy PeriodicWave tones a major third apart).
* **Master**: gain → one compressor (−15 dB threshold, 6:1, 18 dB knee, 3 ms attack) → tanh soft clipper (hard ceiling ≈ −0.8 dBFS).

## Verification (all numbers from `tools/audio-verify.mjs`, headless Chromium 141, `OfflineAudioContext` 48 kHz through the real `GameAudio` graph, game loop simulated at 60 fps with `ctx.suspend`)
**60/60 checks pass** (+ `node tests/run.mjs audio`: 6/6). Selected measurements (clips + spectrogram PNGs are written to the scratchpad `audio-out/`):

| test | result |
|---|---|
| rpm sweep 1000→9000 (10 s) | fundamental tracks rpm/15 Hz: max error **0.93 %** over 104 windows (96→565 Hz); h2/h3/h4 median −0.5/−5.2/−11.1 dB re fundamental (min −7.8/−9.8/−18.3), SNR over the noise floor median 27.9/23.1/16.5 dB; no NaN/Inf; peak −8.1 dBFS; RMS −16.2 dBFS |
| click/zipper | sweep click ratio 10.5 vs 10.3 for constant-rpm renders (the pulses are the transients); max step 0.184 vs 0.185 |
| cruise 7000 rpm | f0 466.65 Hz vs 466.67 Hz (−0.003 %); harmonics 1–4 = −16.7/−16.7/−21.5/−31 dB |
| Doppler fly-by 85 m/s, 10 m offset | tracks the exact retarded-time shift within **0.74 %** (96 windows); approach 658 Hz / recede 399 Hz from a 497 Hz source → ratio **1.65** vs (c+v)/(c−v) = 1.66; level peaks at 3.05 s (geometry: 3.03 s), +27 dB over 100 m away; L/R +18 dB early, −17 dB late; clean |
| TV mode | ratio 1.96 (chase 1.65), follows the c/1.35 model within 0.74 % |
| wall impact | peak −2.8 dBFS, decays to −40 dB in 1.06 s, energy both < 150 Hz and in 1–6 kHz |
| tyre squeal ramp | 900–3 kHz band rises monotonically 15.3 dB with skid, tonal (peak/median 18.8); grass/sand: 15–17 dB less top-end vs rumble than asphalt, +9 dB low rumble |
| rev limiter 9000 rpm | stutter 13.3 Hz, depth 6.5 dB, pitch 596.5 Hz (+ −0.6 %) |
| lift-off | −7.8 dB and 890 Hz darker centroid than on-throttle; 6 pops in 2.3 s |
| upshift | −6 dB dip for ~80 ms and recovery, no clicks |
| camera modes | RMS chase −15.1 / hood −12.6 / bumper −12.6 / tv −15.9 dBFS; centroid 2465 / **1416** / 2641 / 2096 Hz (hood boomy) |
| 40 cars, 8 voiced, TV orbit | cap respected, peak −4.3 dBFS, click ratio 5.3 (no voice-swap pops) |
| robustness | no AudioContext → no-op; AudioWorklet missing → oscillator fallback (f0 error 0.46 %); NaN/garbage input → finite output; mute → −240 dBFS; double `start()` returns the same promise |
| every SFX | finite, audible, peak < −2.5 dBFS |

### CPU
* Worklet DSP in Chromium's V8 (steady state, `benchProcessor` in the page): **0.39 % of one core per full voice, 8 voices (4 full + 4 lite) 2.75 %**, 12 voices 4.5 %. (Before the sr/2 core + unrolled modes it was ≈ 4.7 %.)
* Main thread: 40 × `updateCar` + `update` = **0.12 ms/frame**, no per-frame allocations in the voice loop.
* Whole offline graph (compressor, 2 EQ chains, noise layers, crowd, 12 worklet nodes): ≈ 11 % in this *slow, shared 4-core sandbox VM* with nothing playing, of which the per-node costs are roughly compressor 1 %, 2 EQ chains 1.7 %, shaper 0.3 %, 6 noise layers + filters 1 %, idle worklets 0.65 %. A desktop core is several times faster; if budget gets tight drop a spare voice (`maxVoices`) or the hiss/roar layers.

## Known weaknesses / what to tune by ear
Nothing here could be listened to – it is verified numerically only. Likely tuning needed:
* `engineWorklet.js` constants: `MODE_F/Q/G` (exhaust formant set = overall "tone"), `wetW/dryW`, pulse tables (`SOFT/BRIGHT` widths), `tilt`, `fcT`, `kap` (roughness), `lump`/`pSkip` (idle lope), limiter pattern/rate (13 Hz) and depth, pop level (`* 0.27`), squeal level (`ya*10`).
* Engine is deliberately dry-dominant (strong h1–h4 ladder); real NASCAR rasp above 3 kHz is only moderately modelled. h4 dips to −31 dB at some rpm (e.g. 7000) by interaction with the modes.
* Level balance: engineGain 0.5, hood +3.5 dB, crowd 0.2, wind/road constants in `_updateAmbience`; the compressor may need a different threshold once the real mix (40 cars + crowd) is heard.
* Gear/shift inference from rpm is heuristic – pass `gear` in `updateCar` if the physics exposes it.
* Linear 2× up-sampling leaves faint images above ~15 kHz (attenuated by the air low-pass); no HRTF (ITD/ILD model only).
* Chromium blocks blob worklets on `file://` (handled via `data:`), other browsers untested here (Safari has no `AudioParam.value` issues expected, but `StereoPannerNode` is required for positional SFX pan).
