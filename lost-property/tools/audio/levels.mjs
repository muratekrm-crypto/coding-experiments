// Loudness classes. All numbers hold after the gain in the manifest, at force 0.7 and all volumes at 1, before the reverberation.
// One-shots are measured over their loudest 200 ms, because the 3 s window of "short-term" would call every tap silence. Beds and loops are measured as a whole.
export const CLASSES = {
  //        target LUFS, window ±dB, measured over s, highest sample in dBFS
  loud: { lufs: -13, tol: 1.5, win: .2, top: -1.5 }, // stamp, bell, telephone
  hero: { lufs: -18.5, tol: 1.5, win: .2, top: -3 }, //  one thing one does on purpose
  hand: { lufs: -20, tol: 1.5, win: .2, top: -5.5 }, //  taking, putting, sliding
  soft: { lufs: -26, tol: 1.5, win: .2, top: -10 }, // pencil, breath
  tiny: { lufs: -36, tol: 2, win: .2, top: -20 }, //   hover
  loop: { lufs: -23, tol: 1.5, win: 0, top: -4 }, //   full speed of the hand
  far: { lufs: -31, tol: 1.5, win: .2, top: -12 }, //  single sounds of the room and the street
  bed: { lufs: -41.5, tol: 1.5, win: 0, top: -12 }, //   tone, rain, wind
};
/** A short dry click reaches its ceiling before its loudness. It may then be up to so many dB below the window, never above. */
export const SHORT = 8;
export const ceiling = (cls, more) => CLASSES[cls].top + Math.min(0, more / 2);
