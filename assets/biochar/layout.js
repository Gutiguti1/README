/*
 * World layout. The island is 40 x 40 units, centred on the origin, grass top at y = 0.
 * The default camera looks from (+x, +z), so on screen:
 *   back  (-x, -z)  Processing        right (+x, -z)  Biochar reactor
 *   left  (-x, +z)  Cropland          front (+x, +z)  Biochar returns to soil
 */

export const HALF = 20;
export const WATER_Y = -3.8;

/** Render layer for fine detail and glows: the main camera draws it, the water reflection skips it. */
export const DETAIL_LAYER = 1;

export const CORN = { x0: -17, x1: -2.2, z0: 2.4, z1: 18.6 };
export const FIELD = { x0: 2, x1: 19.2, z0: 2.2, z1: 19.2, split: 10 };

export const BARN = { x: -10, z: -11.5, radius: 4, wall: 1.4, length: 10 };
export const BALES = [
  { x: -8.3, z: -3.6, r: 0.3 },
  { x: -6.1, z: -4.5, r: -0.25 },
];
export const HARVEST_PILE = { x: -11.7, z: -3.2, r: 1.5 };
export const CONVEYOR = { from: [-6.9, 3.55, -10.5], to: [4.55, 2.85, -10.5] };

export const PAD = { x0: 3.2, x1: 17.4, z0: -13.3, z1: -7.3, top: 0.1 };
export const HOPPER = { x: 5.2, z: -10.5 };
export const KILN = { x0: 7.2, x1: 15.2, y: 2.1, z: -10.5, r: 1.45 };
export const CHAR_CONVEYOR = { from: [15.4, 0.8, -9.2], to: [15.4, 1.8, -5.9] };
export const CHAR_PILE = { x: 15.4, z: -4.8, r: 1.45 };
export const SACKS = [
  { x: 12.6, z: -5.8, r: 0.15 },
  { x: 11.1, z: -4.4, r: -0.3 },
];
export const TROUGH = { x: 7.2, z: -4.5, w: 3.4, d: 2.2 };

const inRect = (x, z, r, pad = 0) =>
  x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad;
const inCircle = (x, z, c, r) => (x - c.x) ** 2 + (z - c.z) ** 2 < r * r;

/** Where loose grass tufts are allowed to grow. */
export function grassAllowed(x, z) {
  if (inRect(x, z, CORN, 0.25)) return false;
  if (inRect(x, z, FIELD, 0.2)) return false;
  if (inRect(x, z, PAD, 0.1)) return false;
  // barn footprint + concrete apron
  if (x > BARN.x - 4.25 && x < BARN.x + 4.25 && z > BARN.z - 5.2 && z < BARN.z + 6.8) return false;
  if (
    Math.abs(x - TROUGH.x) < TROUGH.w / 2 + 0.15 &&
    Math.abs(z - TROUGH.z) < TROUGH.d / 2 + 0.15
  ) {
    return false;
  }
  if (inCircle(x, z, CHAR_PILE, CHAR_PILE.r + 0.2)) return false;
  if (inCircle(x, z, HARVEST_PILE, HARVEST_PILE.r)) return false;
  for (const s of SACKS) if (inCircle(x, z, s, 0.75)) return false;
  for (const b of BALES) if (inCircle(x, z, b, 0.9)) return false;
  return true;
}
