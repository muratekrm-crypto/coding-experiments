/** The ground of the street as rain knows it: an apron that falls to its drain, and a road that rises in the middle. Metres. */
export const GROUND = /* glsl */ `
float groundAt(float z) {
  if (z < 5.3) return 0.0;
  float drain = (z - 8.8) / 0.24;
  return (z < 8.8 ? -0.023 * (z - 5.3) / 3.5 : -0.023 + 0.043 * min(1.0, (z - 8.8) / 2.4)) - exp(-drain * drain) * 0.034;
}
`;
