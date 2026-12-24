/**
 * The lens and the film: a real camera, close to small things.
 *
 * Focus has a rule instead of a mood. Everything within `BAND` of the distance in focus is as sharp
 * as the picture can be: leaning in, that is the whole engine bay; walking, all of the room one can
 * reach. Only what lies beyond falls off, and it does so quickly. Things in front blur last, so the
 * player's hands stay sharp and nothing that is searched for ever hides in blur.
 */

/** Share of its own distance by which a thing may be nearer or farther than the focus and still be sharp. */
export const BAND = 0.36;

export const FINISH = /* glsl */ `
#ifdef BLURRED
  /** 0 as sharp as it gets, 1 only the blurred picture. */
  float soft(vec2 uv) {
    float m = metres(textureLod(uDepth, uv, 0.0).r);
    float beyond = (m - uLens.z) / max(m, 0.02);
    return max(smoothstep(${BAND.toFixed(2)}, ${(BAND + 0.12).toFixed(2)}, beyond), smoothstep(0.40, 0.22, m));
  }
#endif

vec3 lookFinish(vec3 plain, vec2 uv) {
  vec2 mid = uv - 0.5;
  vec3 c = textureLod(uFrom, uv, 0.0).rgb;
  #ifdef BLURRED
    c = mix(c, textureLod(uBlurred, uv, 0.0).rgb, soft(uv));
  #endif
  c = released(c);
  // Light that goes through the film comes back from its rear side, reddish and a little wider.
  vec3 glow = textureLod(uBloomFrom, uv, 0.0).rgb;
  c += glow * vec3(1.0, 0.78, 0.60) * uLens4.x;
  float far = length(mid * vec2(uSize.x / uSize.y, 1.0)) / length(vec2(uSize.x / uSize.y, 1.0)) * 2.0;
  c *= 1.0 - uLens4.y * smoothstep(0.25, 1.15, far);
  // Lamps on a set are never quite the same for two frames running. Hardly to be seen, but it breathes.
  c *= 1.0 + 0.010 * (noise(vec2(floor(uClock * 12.0), 3.0)) - 0.5);
  vec3 place = clamp(log2(c * uFilm3.x + 1.0) * uFilm3.y, 0.0, 1.0);
  return textureLod(uFilm, (place * (uFilm3.z - 1.0) + 0.5) / uFilm3.z, 0.0).rgb;
}
`;
