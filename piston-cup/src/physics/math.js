// Small scalar helpers shared by the physics modules (no allocations, no three.js).
export const GRAVITY = 9.81;
export const TAU = Math.PI * 2;
export const RPM = 60 / TAU;          // rad/s -> rpm
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const sign = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0);

// Quaternion (x,y,z,w) -> rotation matrix columns written into m (Float64Array(9)):
//   m[0..2] = body X axis (car LEFT) in world, m[3..5] = body Y (UP), m[6..8] = body Z (FORWARD).
export function quatToBasis(q, m) {
  const x = q.x, y = q.y, z = q.z, w = q.w;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, yy = y * y2, zz = z * z2, xy = x * y2, xz = x * z2, yz = y * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  m[0] = 1 - (yy + zz); m[1] = xy + wz; m[2] = xz - wy;
  m[3] = xy - wz; m[4] = 1 - (xx + zz); m[5] = yz + wx;
  m[6] = xz + wy; m[7] = yz - wx; m[8] = 1 - (xx + yy);
}

// Rotation matrix with orthonormal columns X (left), Y (up), Z (forward) -> quaternion (into q).
export function basisToQuat(lx, ly, lz, ux, uy, uz, fx, fy, fz, q) {
  // matrix element mRC (row, col): col0 = left, col1 = up, col2 = forward
  const m00 = lx, m10 = ly, m20 = lz, m01 = ux, m11 = uy, m21 = uz, m02 = fx, m12 = fy, m22 = fz;
  const tr = m00 + m11 + m22;
  if (tr > 0) {
    const s = 0.5 / Math.sqrt(tr + 1);
    q.w = 0.25 / s; q.x = (m21 - m12) * s; q.y = (m02 - m20) * s; q.z = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    q.w = (m21 - m12) / s; q.x = 0.25 * s; q.y = (m01 + m10) / s; q.z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    q.w = (m02 - m20) / s; q.x = (m01 + m10) / s; q.y = 0.25 * s; q.z = (m12 + m21) / s;
  } else {
    const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
    q.w = (m10 - m01) / s; q.x = (m02 + m20) / s; q.y = (m12 + m21) / s; q.z = 0.25 * s;
  }
  const n = 1 / Math.hypot(q.x, q.y, q.z, q.w);
  q.x *= n; q.y *= n; q.z *= n; q.w *= n;
  return q;
}
