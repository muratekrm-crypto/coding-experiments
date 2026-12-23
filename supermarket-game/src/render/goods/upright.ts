/** Row 0 of a texture is its lower edge, so pictures come in upside down. On its own, because a worker reads it too. */
export const UPRIGHT = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const;
