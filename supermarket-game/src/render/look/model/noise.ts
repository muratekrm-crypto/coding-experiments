/** Unevenness worked out instead of read from a picture: it goes with the thing, and it never repeats. */
export const noise = /* glsl */ `
float dice(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

/** Lumps about as large as 1: in w how high, from -1 to 1, in xyz how that rises along each axis. */
vec4 lumps(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  vec3 u = f * f * (3.0 - 2.0 * f);
  vec3 du = 6.0 * f * (1.0 - f);
  float a = dice(i);
  float b = dice(i + vec3(1.0, 0.0, 0.0));
  float c = dice(i + vec3(0.0, 1.0, 0.0));
  float d = dice(i + vec3(1.0, 1.0, 0.0));
  float e = dice(i + vec3(0.0, 0.0, 1.0));
  float g = dice(i + vec3(1.0, 0.0, 1.0));
  float h = dice(i + vec3(0.0, 1.0, 1.0));
  float k = dice(i + vec3(1.0, 1.0, 1.0));
  vec3 one = vec3(b, c, e) - a;
  vec3 two = vec3(a - b - c + d, a - c - e + h, a - b - e + g);
  float three = -a + b + c - d + e - g - h + k;
  float value = a + dot(one, u) + two.x * u.x * u.y + two.y * u.y * u.z + two.z * u.z * u.x + three * u.x * u.y * u.z;
  vec3 rise = du * (one + vec3(
    two.x * u.y + two.z * u.z + three * u.y * u.z,
    two.y * u.z + two.x * u.x + three * u.z * u.x,
    two.z * u.x + two.y * u.y + three * u.x * u.y));
  return vec4(rise * 2.0, value * 2.0 - 1.0);
}
`;
