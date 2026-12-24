/**
 * How much light reaches a point on goods that stand in a shelf, from the numbers of the row they stand in. Light comes
 * in through the gap between the board above and whatever stands before the point: that is an angle, and what a surface
 * gets of it depends on where it faces. No texture is read, and nothing has to be baked when a tin is taken.
 */
export const shelfShader = /* glsl */ `
/**
 * Share of the light through a gap that a surface receives. \`facing\`: x is how much it faces the front, y upwards.
 * Metres to the front edge of the board above and up to it, up to the top of what stands before the point, forward to that.
 */
float gapLight(vec2 facing, float deep, float up, float over, float gap) {
  // Lamps hang over the customer: the edge of the board above takes more of their light than of what comes from the street.
  vec2 high = normalize(vec2(max(deep, 0.0) + 0.022, max(up, 0.0015)));
  vec2 low = normalize(vec2(max(gap, 0.0025), over));
  // Most of it comes from above. What the floor and the board send back is less, and a top sees nothing of that.
  float side = max(high.y * (high.y < 0.0 ? 0.4 : 1.0) - low.y * (low.y < 0.0 ? 0.4 : 1.0), 0.0) / 1.4;
  float top = max((over > 0.0 ? low.x : 1.0) - high.x, 0.0) * step(low.y, high.y);
  return max(facing.x, 0.0) * side + 0.75 * max(facing.y, 0.0) * top;
}

/** As good as exp(-x) from 0 on, for a third of its price. */
float fading(float x) { return 1.0 / (1.0 + x + x * x * (0.5 + 0.2 * x)); }

/** \`normal\` in the frame of the package, \`shelf\` and \`beside\` as in the vertex shader, metres above its foot. */
float packageLight(vec3 normal, vec4 shelf, vec4 beside, float height) {
  float level = length(normal.xz);
  float ahead = normal.z / max(level, 0.001);
  float close = normal.x < 0.0 ? beside.x : beside.y;
  if (shelf.y > 5.0) {
    // No board above: in the open, or in a carton or basket whose rim is \`over\` above the point.
    float over = max(shelf.z, 0.0);
    float side = mix(1.0, 0.4, close) / (1.0 + over / 0.028);
    return mix(side, 1.0 / (1.0 + over / 0.16), clamp(normal.y, 0.0, 1.0));
  }
  // Between two tins that touch, less and less comes in the more the surface turns towards the other one.
  float across = mix(0.5 + 0.5 * ahead, max(ahead, 0.0) * (0.72 + 0.28 * max(ahead, 0.0)), close);
  float light = gapLight(vec2(level * across, normal.y), shelf.x, shelf.y, shelf.z, shelf.w);
  // Through a free place in front of its neighbour light falls on the corner of what is covered itself.
  float corner = normal.x < 0.0 ? mod(beside.w, 2.0) : step(1.5, beside.w);
  light = max(light, 0.55 * corner * level * smoothstep(0.35, 1.0, 0.707 * (abs(normal.x) / max(level, 0.001) + ahead)));
  // The sides of the shelf and what else stands on the board take their share, the more the deeper.
  light *= fading(max(shelf.x - 0.03, 0.0) * 4.2);
  // What stands on it, and where it stands itself.
  light *= 1.0 - 0.8 * beside.z * smoothstep(0.3, 0.9, normal.y);
  light *= 1.0 - 0.5 * fading(max(height, 0.0) * 200.0);
  // The look brightens corners, because light is thrown back and forth in them. Between goods in print there is less of that.
  light = clamp(light, 0.0, 1.0);
  light *= sqrt(light);
  // The board above is lit by the tops before it and throws that down again, so the second row and the last one are dim,
  // but never black. The lower the gap, the less of it comes in; between two boxes it goes out on the way down.
  float deep = max(shelf.x, 0.0);
  float up = max(shelf.y, 0.0);
  float bounce = 0.34 * up / (up + 0.45 * deep + 0.02) * fading(2.0 * deep);
  if (shelf.z > 0.0) bounce *= shelf.w / (max(shelf.w, 0.001) + shelf.z);
  light += bounce * (1.0 - light) * mix(0.6, 1.0, max(normal.y, 0.0));
  // A gap is not black where it begins either.
  return max(light, 0.17 * fading(deep * 14.3));
}

/**
 * What a polished point mirrors: the bright room, if the ray finds its way out between the goods before it and the board
 * above, or else the dark around it. That is why the front edge of a lid shines and its middle does not.
 */
float mirrorLight(vec3 ray, vec2 front, vec4 shelf) {
  float ahead = dot(ray.xz, front);
  if (shelf.y > 5.0) return mix(0.4, 1.0, smoothstep(-0.2, 0.5, ray.y));
  vec2 way = normalize(vec2(ahead, ray.y + 1e-4));
  vec2 high = normalize(vec2(max(shelf.x, 0.0) + 0.012, max(shelf.y, 0.0015)));
  vec2 low = normalize(vec2(max(shelf.w, 0.0025), shelf.z));
  float isOut = smoothstep(-0.05, 0.25, ahead) * (1.0 - smoothstep(high.y - 0.12, high.y + 0.12, way.y));
  isOut *= shelf.z > 0.0 ? smoothstep(low.y - 0.12, low.y + 0.12, way.y) : 1.0;
  // Lamps are above, the floor below is darker.
  return mix(0.8, 1.15 + 1.5 * smoothstep(0.1, 0.8, way.y), isOut);
}
`;
