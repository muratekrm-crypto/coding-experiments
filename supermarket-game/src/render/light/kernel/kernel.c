/*
 * The part of the light that has to be fast. Everything else is in TypeScript next to this folder.
 *
 *     node src/render/light/kernel/build.mjs      needs clang and wasm-ld, writes kernel/binary.ts
 *
 * The house is a grid of cells with faces between them, see ../scene.ts. Memory is handed out by ../kernel.ts.
 *
 * Light from everywhere is worked out with discrete ordinates: for each of a fixed set of directions it is carried through
 * the grid from cell to cell, stopped by faces, and picked up where surfaces send it back. No dice, so there is no noise.
 * What comes straight from the sun or a lamp is worked out with rays, because it has edges.
 *
 * "Light" is always what a white, matt surface would send back. There are six kinds per cell, one for surfaces that look
 * to +x, one for -x, then +y, -y, +z, -z; colours lie in the first three of four floats.
 */
#include <stdint.h>

typedef float v4 __attribute__((vector_size(16)));
#define EXPORT(name) __attribute__((export_name(#name)))
#define ABS(x) __builtin_fabsf(x)
#define FLOOR(x) __builtin_floorf(x)
#define SQRT(x) __builtin_sqrtf(x)

enum { SOLID, OPEN, OUTSIDE };
static const v4 NONE = { 0, 0, 0, 0 };

static float smooth(float share) {
  float t = share < 0 ? 0 : share > 1 ? 1 : share;
  return t * t * (3 - 2 * t);
}

static int nx, ny, nz, layer, count;
static float left, bottom, rear, cell, up;
static const uint8_t *kind;
static const float *pass; /* four per cell: through its lower face along x, y, z, and nothing */
static const uint8_t *ink; /* six per cell */
static const v4 *inks;
static v4 *light; /* six per cell: what arrives in this round */
static v4 *shine; /* what surfaces send back of the light of the last round */
static v4 *total;
static v4 *slab, *row; /* light on its way into the next slab of cells, and into the next row, six directions each */

EXPORT(house) void set_house(int sizeX, int sizeY, int sizeZ, float x, float y, float z, float width, float height, const uint8_t *kinds, const float *passes, const uint8_t *colours, const v4 *palette, v4 *lights, v4 *shines, v4 *totals, v4 *slabs, v4 *rows) {
  nx = sizeX; ny = sizeY; nz = sizeZ; layer = nx * ny; count = layer * nz;
  left = x; bottom = y; rear = z; cell = width; up = height;
  kind = kinds; pass = passes; ink = colours; inks = palette;
  light = lights; shine = shines; total = totals; slab = slabs; row = rows;
}

EXPORT(clear) void clear(void) {
  for (int i = 0; i < count * 6; i++) light[i] = shine[i] = total[i] = NONE;
}

/* Lets the ceilings of all rooms shine with this colour in the first round. */
EXPORT(ceiling) void set_ceiling(float red, float green, float blue) {
  for (int at = 0; at + nx < count; at++) if (kind[at] == OPEN && at / nx % ny == ny - 2) shine[at * 6 + 3] = (v4){ red, green, blue, 0 };
}

/*
 * The share of light that gets from a place along a direction of length 1 in `far` metres. Faces on the way take their
 * part. With `out` it is the way out: whoever leaves the house has made it, whoever leaves the grid has not.
 */
EXPORT(passage) float passage(float x, float y, float z, float dx, float dy, float dz, float far, int out) {
  float gx = (x - left) / cell, gy = (y - bottom) / up, gz = (z - rear) / cell;
  int i = (int)FLOOR(gx), j = (int)FLOOR(gy), k = (int)FLOOR(gz);
  float stepX = cell / (ABS(dx) + 1e-9f), stepY = up / (ABS(dy) + 1e-9f), stepZ = cell / (ABS(dz) + 1e-9f);
  float nextX = (dx > 0 ? i + 1 - gx : gx - i) * stepX, nextY = (dy > 0 ? j + 1 - gy : gy - j) * stepY, nextZ = (dz > 0 ? k + 1 - gz : gz - k) * stepZ;
  int at = k * layer + j * nx + i;
  float share = 1;
  for (;;) {
    if (nextX < nextY && nextX < nextZ) {
      if (nextX >= far) return share;
      i += dx > 0 ? 1 : -1;
      if (i < 0 || i >= nx) return 0;
      share *= pass[(dx > 0 ? at + 1 : at) * 4];
      at += dx > 0 ? 1 : -1;
      nextX += stepX;
    } else if (nextY < nextZ) {
      if (nextY >= far) return share;
      j += dy > 0 ? 1 : -1;
      if (j < 0 || j >= ny) return 0;
      share *= pass[(dy > 0 ? at + nx : at) * 4 + 1];
      at += dy > 0 ? nx : -nx;
      nextY += stepY;
    } else {
      if (nextZ >= far) return share;
      k += dz > 0 ? 1 : -1;
      if (k < 0 || k >= nz) return 0;
      share *= pass[(dz > 0 ? at + layer : at) * 4 + 2];
      at += dz > 0 ? layer : -layer;
      nextZ += stepZ;
    }
    if (share < 0.004f) return 0;
    if (out && kind[at] == OUTSIDE) return share;
  }
}

/* Light where the sun reaches a surface, seen from `points` times `points` places on each face. */
EXPORT(sun) void add_sun(float x, float y, float z, float red, float green, float blue, int points) {
  float sunward[3] = { x, y, z }, size[3] = { cell, up, cell }, start[3] = { left, bottom, rear };
  int steps[3] = { 1, nx, layer };
  v4 sun = { red, green, blue, 0 };
  for (int axis = 0; axis < 3; axis++) {
    float towards = sunward[axis];
    if (ABS(towards) < 1e-3f) continue;
    int side = axis * 2 + (towards > 0 ? 0 : 1), b = (axis + 1) % 3, c = (axis + 2) % 3;
    for (int k = 0, at = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++, at++) {
      if (kind[at] != OPEN || pass[(towards > 0 ? at : at + steps[axis]) * 4 + axis] == 1) continue;
      float corner[3] = { start[0] + i * cell, start[1] + j * up, start[2] + k * cell }, point[3];
      point[axis] = corner[axis] + (towards > 0 ? 0.02f : 0.98f) * size[axis];
      float seen = 0;
      for (int p = 0; p < points; p++) for (int q = 0; q < points; q++) {
        point[b] = corner[b] + (p + 0.5f) / points * size[b];
        point[c] = corner[c] + (q + 0.5f) / points * size[c];
        seen += passage(point[0], point[1], point[2], x, y, z, 1e9f, 1);
      }
      light[at * 6 + side] += sun * (seen * ABS(towards) / (points * points));
    }
  }
}

/*
 * Light of a shining point, asked for at up to four places in every cell so that shadows have soft edges. `above` is the
 * share of its light that goes up. With `out` it stands in the street and has to come in through a window.
 */
EXPORT(lamp) void add_lamp(float lx, float ly, float lz, float red, float green, float blue, float reach, float above, int places, int out) {
  static const float spots[4][3] = { { 0.25f, 0.25f, 0.25f }, { 0.75f, 0.75f, 0.25f }, { 0.75f, 0.25f, 0.75f }, { 0.25f, 0.75f, 0.75f } };
  v4 lamp = { red, green, blue, 0 };
  for (int k = 0, at = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++, at++) {
    if (kind[at] == SOLID || (out && kind[at] == OUTSIDE)) continue;
    float mx = lx - (left + (i + 0.5f) * cell), mz = lz - (rear + (k + 0.5f) * cell);
    if (mx * mx + mz * mz > (reach + 0.3f) * (reach + 0.3f)) continue;
    for (int p = 0; p < places; p++) {
      float x = left + (i + (places == 1 ? 0.5f : spots[p][0])) * cell, y = bottom + (j + (places == 1 ? 0.5f : spots[p][1])) * up, z = rear + (k + (places == 1 ? 0.5f : spots[p][2])) * cell;
      float dx = lx - x, dy = ly - y, dz = lz - z, far = dx * dx + dy * dy + dz * dz;
      if (far >= reach * reach) continue;
      float distance = SQRT(far) + 1e-6f, part = far / (reach * reach), ending = (1 - part * part) * (1 - part * part);
      dx /= distance; dy /= distance; dz /= distance;
      /* Up, to the side, and in a cone below the shade. */
      float side = smooth((dy + 0.35f) / 0.4f), down = smooth((dy - 0.35f) / 0.55f);
      down = above + (1 - above) * (0.16f * side + 0.84f * down);
      float share = ending * down / ((far > 0.3f ? far : 0.3f) * places);
      if (share < 1e-5f) continue;
      share *= passage(x, y, z, dx, dy, dz, distance, out);
      if (share == 0) continue;
      light[at * 6 + (dx > 0 ? 0 : 1)] += lamp * (share * ABS(dx));
      light[at * 6 + (dy > 0 ? 2 : 3)] += lamp * (share * ABS(dy));
      light[at * 6 + (dz > 0 ? 4 : 5)] += lamp * (share * ABS(dz));
    }
  }
}

/* Adds the light of this round, times three numbers, to all the light there is. `sum` gets how much it was. */
EXPORT(keep) void keep(float red, float green, float blue, v4 *sum) {
  v4 times = { red, green, blue, 0 }, all = NONE;
  for (int at = 0; at < count; at++) {
    if (kind[at] == SOLID) continue;
    for (int i = at * 6; i < at * 6 + 6; i++) {
      total[i] += light[i] * times;
      all += light[i];
    }
  }
  *sum = all;
}

/* The next round begins: surfaces send back what has arrived. */
EXPORT(turn) void turn(float share) {
  int steps[3] = { 1, nx, layer };
  for (int at = 0; at < count; at++) {
    if (kind[at] == SOLID) continue;
    for (int side = 0; side < 6; side++) {
      int axis = side >> 1, i = at * 6 + side;
      float open = pass[((side & 1) ? at + steps[axis] : at) * 4 + axis];
      shine[i] = open == 1 ? NONE : inks[ink[i]] * light[i] * ((1 - open) * share);
      light[i] = NONE;
    }
  }
}

/* Directions that are worked out together. Fetching a cell from memory takes longer than anything done with it. */
enum { WAYS = 6 };
static struct { float x, y, z, weight; v4 sky; } ways[WAYS];

EXPORT(way) void set_way(int number, float x, float y, float z, float weight, float red, float green, float blue) {
  ways[number].x = x; ways[number].y = y; ways[number].z = z; ways[number].weight = weight;
  ways[number].sky = (v4){ red, green, blue, 0 };
}

/*
 * Carries light through the house in six directions. `corner` says which way: bit 0 to -x, bit 1 down, bit 2 to -z. With
 * `isSky` the colours of the directions come in from outside, otherwise that is a place like any other, only without end.
 */
EXPORT(sweep) void sweep(int corner, int isSky) {
  v4 ax[WAYS], ay[WAYS], az[WAYS], wx[WAYS], wy[WAYS], wz[WAYS], here[WAYS], sky[WAYS];
  for (int w = 0; w < WAYS; w++) {
    float x = ways[w].x / cell, y = ways[w].y / up, z = ways[w].z / cell, sum = x + y + z;
    ax[w] = NONE + x / sum; ay[w] = NONE + y / sum; az[w] = NONE + z / sum;
    wx[w] = NONE + ways[w].x * ways[w].weight; wy[w] = NONE + ways[w].y * ways[w].weight; wz[w] = NONE + ways[w].z * ways[w].weight;
    sky[w] = ways[w].sky;
  }
  int toLeft = corner & 1, down = corner >> 1 & 1, toRear = corner >> 2 & 1;
  /* Light that travels to +x comes from surfaces that look to +x and meets those that look to -x. */
  int fromX = toLeft, fromY = 2 + down, fromZ = 4 + toRear, toX = 1 - toLeft, toY = 3 - down, toZ = 5 - toRear;
  int step = toLeft ? -1 : 1;
  const float *passX = pass + (toLeft ? 4 : 0), *passY = pass + 1 + (down ? 4 * nx : 0), *passZ = pass + 2 + (toRear ? 4 * layer : 0);
  for (int i = 0; i < layer * WAYS; i++) slab[i] = NONE;
  for (int kk = 0; kk < nz; kk++) {
    int k = toRear ? nz - 1 - kk : kk;
    for (int i = 0; i < nx * WAYS; i++) row[i] = NONE;
    for (int jj = 0; jj < ny; jj++) {
      int j = down ? ny - 1 - jj : jj, first = toLeft ? nx - 1 : 0;
      int at = k * layer + j * nx + first;
      v4 *beyond = slab + (j * nx + first) * WAYS, *below = row + first * WAYS;
      for (int w = 0; w < WAYS; w++) here[w] = NONE;
      for (int ii = 0; ii < nx; ii++, at += step, beyond += step * WAYS, below += step * WAYS) {
        if (kind[at] == SOLID) continue;
        if (isSky && kind[at] == OUTSIDE) {
          for (int w = 0; w < WAYS; w++) here[w] = below[w] = beyond[w] = sky[w];
          continue;
        }
        const v4 *sent = shine + at * 6;
        v4 *met = light + at * 6;
        v4 sentX = sent[fromX], sentY = sent[fromY], sentZ = sent[fromZ], metX = met[toX], metY = met[toY], metZ = met[toZ];
        v4 px = NONE + passX[at * 4], py = NONE + passY[at * 4], pz = NONE + passZ[at * 4];
        for (int w = 0; w < WAYS; w++) {
          v4 now = (here[w] * px + sentX) * ax[w] + (below[w] * py + sentY) * ay[w] + (beyond[w] * pz + sentZ) * az[w];
          metX += now * wx[w];
          metY += now * wy[w];
          metZ += now * wz[w];
          here[w] = below[w] = beyond[w] = now;
        }
        met[toX] = metX;
        met[toY] = metY;
        met[toZ] = metZ;
      }
    }
  }
}
