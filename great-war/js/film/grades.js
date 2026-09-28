// Colour-grade presets. Each merges over post.defaultGrade.
export const GRADES = {
  night: { exposure: 1.1, contrast: 1.2, sat: 0.5, shadowTint: [0.52, 0.64, 0.95], highTint: [0.96, 0.96, 1.0], lift: [0.008, 0.012, 0.026], vignette: 0.55, bloom: 0.55, bloomTint: [0.85, 0.9, 1.0] },
  lamp: { exposure: 1.08, contrast: 1.18, sat: 0.6, shadowTint: [0.52, 0.66, 0.88], highTint: [1.05, 0.92, 0.75], lift: [0.01, 0.01, 0.02], vignette: 0.55, bloom: 0.6, bloomTint: [1.0, 0.8, 0.55] },
  day: { exposure: 1.0, contrast: 1.14, sat: 0.52, shadowTint: [0.66, 0.72, 0.84], highTint: [1.04, 0.98, 0.88], lift: [0.01, 0.01, 0.012], vignette: 0.42, bloom: 0.3 },
  overcast: { exposure: 1.02, contrast: 1.08, sat: 0.45, shadowTint: [0.7, 0.75, 0.82], highTint: [0.98, 0.98, 0.96], lift: [0.015, 0.015, 0.018], vignette: 0.45, bloom: 0.25 },
  dusk: { exposure: 1.05, contrast: 1.18, sat: 0.55, shadowTint: [0.56, 0.64, 0.8], highTint: [1.08, 0.92, 0.76], lift: [0.01, 0.011, 0.018], vignette: 0.5, bloom: 0.55, bloomTint: [1.0, 0.75, 0.55] },
  dawn: { exposure: 1.05, contrast: 1.12, sat: 0.48, shadowTint: [0.58, 0.64, 0.9], highTint: [1.08, 0.92, 0.82], lift: [0.012, 0.012, 0.02], vignette: 0.5, bloom: 0.45, bloomTint: [1.0, 0.85, 0.75] },
  fire: { exposure: 1.05, contrast: 1.22, sat: 0.66, shadowTint: [0.46, 0.47, 0.6], highTint: [1.15, 0.82, 0.55], lift: [0.012, 0.008, 0.008], vignette: 0.55, bloom: 0.7, bloomTint: [1.0, 0.7, 0.45] },
  snow: { exposure: 1.02, contrast: 1.1, sat: 0.42, shadowTint: [0.62, 0.7, 0.95], highTint: [0.98, 1.0, 1.04], lift: [0.02, 0.022, 0.03], vignette: 0.45, bloom: 0.4, bloomTint: [0.9, 0.95, 1.0] },
  gas: { exposure: 1.0, contrast: 1.12, sat: 0.55, shadowTint: [0.6, 0.66, 0.5], highTint: [1.02, 1.04, 0.78], lift: [0.012, 0.014, 0.006], vignette: 0.55, bloom: 0.4, bloomTint: [0.95, 1.0, 0.7] },
  desert: { exposure: 1.02, contrast: 1.16, sat: 0.52, shadowTint: [0.62, 0.62, 0.8], highTint: [1.1, 0.98, 0.82], lift: [0.012, 0.01, 0.01], vignette: 0.42, bloom: 0.4, bloomTint: [1.0, 0.9, 0.7] },
  sepia: { exposure: 1.02, contrast: 1.12, sat: 0.25, shadowTint: [0.62, 0.55, 0.5], highTint: [1.08, 0.98, 0.84], lift: [0.02, 0.016, 0.012], vignette: 0.6, bloom: 0.4, grain: 0.05, paper: 0.12, bloomTint: [1.0, 0.86, 0.7] },
  blood: { exposure: 1.0, contrast: 1.25, sat: 0.7, shadowTint: [0.5, 0.35, 0.4], highTint: [1.15, 0.8, 0.7], lift: [0.014, 0.004, 0.006], vignette: 0.6, bloom: 0.5, bloomTint: [1.0, 0.6, 0.5] },
};
